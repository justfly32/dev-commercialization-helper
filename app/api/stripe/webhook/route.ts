// =============================================================================
// 📡 Stripe Webhook 수신 API
// =============================================================================
//
// 【웹훅(Webhook) 개념】
// 웹훅은 "이벤트가 발생하면 → 우리 서버로 HTTP 요청을 보내주는" Stripe의 알림 시스템입니다.
//
//   [Stripe 서버] ──POST──→ [우리 서버: /api/stripe/webhook]
//                          ↑ http://.../api/stripe/webhook
//
// 예를 들어:
//   - 사용자가 결제 완료 → Stripe가 우리 서버로 "checkout.session.completed" 이벤트 전송
//   - 구독 갱신 성공 → "customer.subscription.updated" 이벤트 전송
//   - 구독이 취소됨 → "customer.subscription.deleted" 이벤트 전송
//
// 💡 웹훅을 사용하는 이유:
//   사용자가 결제를 마치면 프론트엔드는 success_url로 리다이렉트됩니다.
//   하지만 success_url만으로는 DB 업데이트가 불안정합니다.
//   (사용자가 브라우저를 닫거나, 네트워크 오류 등)
//   웹훅은 Stripe 서버가 직접 보장된 전달을 해주므로 신뢰할 수 있습니다.
//
// 【Signature 검증이 필요한 이유】
//   Stripe 웹훅 엔드포인트는 공개된 URL입니다. 누구나 POST 요청을 보낼 수 있습니다.
//   따라서 "이 요청이 진짜 Stripe에서 온 것이 맞는지" 확인해야 합니다.
//
//   Stripe는 HTTP 헤더에 stripe-signature라는 서명을 포함해서 보냅니다.
//   이 서명은 WEBHOOK_SECRET(whsec_xxx)으로 HMAC-SHA256 암호화되어 있습니다.
//   우리 서버도 같은 SECRET으로 서명을 검증해서 진위 여부를 확인합니다.
//
//   → constructEvent() 함수가 이 검증을 자동으로 수행합니다.
//   → 검증 실패 시 StripeError가 throw되며, 400 Bad Request를 반환해야 합니다.
//
// 【Raw Body가 필요한 이유】
//   서명 검증은 "원본 요청 Body"를 기준으로 수행됩니다.
//   Next.js는 기본적으로 JSON.parse()를 해서 body를 객체로 변환하는데,
//   이렇게 변환하면 원본 문자열이 바뀌어 서명 검증이 실패합니다.
//
//   따라서:
//   ❌ await req.json() → 본문이 파싱되어 원본 손실 → 서명 검증 실패
//   ✅ await req.text()  → 원본 문자열 유지 → constructEvent(rawBody) 성공
//
//   그래서 webhook 라우트에서는 config = { api: { bodyParser: false } } 설정이
//   필요했지만, Next.js 15 App Router에서는 필요 없습니다.
//   (라우트 핸들러는 기본적으로 raw body에 접근할 수 있습니다)
//
// 【Stripe Dashboard에서 웹훅 설정】
//   1. Stripe Dashboard > Developers > Webhooks > Add endpoint
//   2. Endpoint URL: https://yourdomain.com/api/stripe/webhook
//   3. 이벤트 선택:
//      - checkout.session.completed
//      - customer.subscription.created
//      - customer.subscription.updated
//      - customer.subscription.deleted
//   4. Signing secret(whsec_xxx) 생성 → .env.local의 STRIPE_WEBHOOK_SECRET에 저장
//   5. Stripe CLI로 로컬 테스트: stripe listen --forward-to localhost:3000/api/stripe/webhook
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';

import { stripe } from '@/lib/stripe/server';

// =============================================================================
// 각 웹훅 이벤트의 처리 흐름
// =============================================================================
//
// 1. checkout.session.completed (결제 완료)
//    ┌──────────┐    ┌──────────────┐    ┌──────────────┐
//    │ 사용자가  │───→│  Checkout    │───→│  우리 DB에    │
//    │ 결제 완료 │    │  완료 웹훅   │    │  customer_id  │
//    └──────────┘    │  도착        │    │  저장         │
//                    └──────────────┘    └──────────────┘
//
// 2. customer.subscription.created (구독 생성)
//    ┌──────────────┐    ┌──────────────────────┐
//    │ 구독 생성    │───→│ profiles 테이블에     │
//    │ 웹훅 도착    │    │ 구독 상태 저장        │
//    └──────────────┘    │ (status, id, 날짜 등) │
//                        └──────────────────────┘
//
// 3. customer.subscription.updated (구독 갱신/변경)
//    ┌──────────────┐    ┌──────────────────────┐
//    │ 결제 성공     │───→│ 구독 상태 업데이트    │
//    │ 플랜 변경     │    │ (active/past_due 등) │
//    └──────────────┘    └──────────────────────┘
//
// 4. customer.subscription.deleted (구독 해지)
//    ┌──────────────┐    ┌──────────────────────┐
//    │ 구독 취소    │───→│ status = 'free'로    │
//    │ 웹훅 도착    │    │ 초기화               │
//    └──────────────┘    └──────────────────────┘
//

/**
 * Admin Supabase 클라이언트 (Service Role)
 *
 * 💡 일반 Supabase 클라이언트와의 차이점:
 *   - anon key: RLS(Row Level Security) 정책에 따라 접근 제한
 *   - service_role key: 모든 RLS 정책을 우회하고 모든 데이터 읽기/쓰기 가능
 *
 * 웹훅에서는 "누가 요청했는지"를 알 수 없으므로 (Stripe 서버가 보낸 요청)
 * 일반 클라이언트로는 DB 접근이 불가능합니다.
 * 따라서 service_role 키로 만든 admin 클라이언트를 사용합니다.
 *
 * 💡 사용 예시 (실제 연동 시 활성화):
 * ```ts
 * import { createAdminClient } from '@/lib/supabase/admin';
 * const supabaseAdmin = createAdminClient();
 * ```
 */

// =============================================================================
// 웹훅 핸들러 (객체)
// =============================================================================
//
// 각 이벤트 타입별로 처리 함수를 매핑해둔 핸들러 객체입니다.
// 아래 mainHandler 함수에서 이벤트 타입에 따라 적절한 핸들러를 찾아 실행합니다.
//
const webhookHandlers: Record<
  string,
  (event: Stripe.Event) => Promise<void>
> = {
  // =========================================================================
  // 🟢 checkout.session.completed — 결제 세션 완료
  // =========================================================================
  //
  // 트리거: 사용자가 Checkout Session에서 결제를 성공적으로 마침
  //
  // 해야 할 일:
  //   1. Stripe Customer ID(stripe_customer_id)를 DB에 저장
  //   2. metadata.user_id를 보고 "누구의 결제인지" 식별
  //
  // 💡 이벤트 구조:
  //   event.data.object = CheckoutSession 객체
  //   ├── id: 'cs_test_xxx'
  //   ├── customer: 'cus_xxx'          ← Stripe Customer ID (이걸 저장!)
  //   ├── mode: 'subscription'
  //   ├── metadata: { user_id: 'abc' } ← 우리가 저장한 user_id
  //   └── subscription: 'sub_xxx'      ← 생성된 구독 ID
  //
  'checkout.session.completed': async (event) => {
    const session = event.data.object as Stripe.Checkout.Session;

    console.log(
      `[Webhook] checkout.session.completed 처리 중: session=${session.id}`,
    );

    // 메타데이터에서 user_id 추출
    const userId = session.metadata?.user_id;
    if (!userId) {
      console.warn(
        '[Webhook] metadata.user_id가 없습니다. ' +
          'Checkout Session 생성 시 metadata.user_id를 설정했는지 확인하세요.',
      );
      return;
    }

    // Stripe Customer ID 추출
    const customerId = session.customer as string;
    if (!customerId) {
      console.warn('[Webhook] customer 정보가 없습니다.');
      return;
    }

    // 💡 DB 업데이트 (실제 연동 시 활성화):
    //
    // const supabaseAdmin = createAdminClient();
    // const { error } = await supabaseAdmin
    //   .from('profiles')
    //   .update({
    //     stripe_customer_id: customerId,
    //     updated_at: new Date().toISOString(),
    //   })
    //   .eq('id', userId);
    //
    // if (error) {
    //   console.error('[Webhook] DB 업데이트 실패:', error.message);
    //   throw error; // Stripe가 웹훅을 재시도함
    // }

    console.log(
      `[Webhook] ✅ checkout.session.completed 완료: ` +
        `userId=${userId}, customerId=${customerId}`,
    );
  },

  // =========================================================================
  // 🟢 customer.subscription.created — 구독 생성
  // =========================================================================
  //
  // 트리거: 새 구독이 생성됨 (첫 결제 성공 직후)
  //
  // checkout.session.completed 직후에 이어서 발생합니다.
  // 구독의 상세 정보를 DB에 저장하는 시점입니다.
  //
  // 💡 이벤트 구조:
  //   event.data.object = Subscription 객체
  //   ├── id: 'sub_xxx'
  //   ├── customer: 'cus_xxx'         ← 연결된 Customer
  //   ├── status: 'active' | 'trialing' | 'past_due' | ...
  //   ├── current_period_start: 1700000000  ← 현재 결제 기간 시작 (Unix timestamp)
  //   ├── current_period_end: 1702592000    ← 현재 결제 기간 종료
  //   ├── cancel_at_period_end: false        ← 기간 종료 시 취소 예정?
  //   └── items.data[0].price.id: 'price_xxx' ← 현재 구독 중인 가격
  //
  'customer.subscription.created': async (event) => {
    const subscription = event.data.object as Stripe.Subscription;
    const customerId = subscription.customer as string;

    console.log(
      `[Webhook] customer.subscription.created: sub=${subscription.id}, ` +
        `status=${subscription.status}`,
    );

    // 💡 DB 업데이트 (실제 연동 시 활성화):
    //
    // 먼저 customerId로 userId를 찾습니다:
    // const supabaseAdmin = createAdminClient();
    // const { data: profile } = await supabaseAdmin
    //   .from('profiles')
    //   .select('id')
    //   .eq('stripe_customer_id', customerId)
    //   .single();
    //
    // if (!profile) {
    //   console.warn(`[Webhook] customerId=${customerId}에 해당하는 사용자 없음`);
    //   return;
    // }
    //
    // await supabaseAdmin
    //   .from('profiles')
    //   .update({
    //     subscription_status: subscription.status,        // 'active'
    //     subscription_id: subscription.id,                  // 'sub_xxx'
    //     price_id: subscription.items.data[0].price.id,    // 'price_xxx'
    //     current_period_end: new Date(
    //       subscription.current_period_end * 1000,
    //     ).toISOString(),                                    // 구독 만료일
    //     updated_at: new Date().toISOString(),
    //   })
    //   .eq('id', profile.id);

    console.log(
      `[Webhook] ✅ customer.subscription.created 완료: ` +
        `subscription=${subscription.id}, status=${subscription.status}`,
    );
  },

  // =========================================================================
  // 🟡 customer.subscription.updated — 구독 갱신/변경
  // =========================================================================
  //
  // 트리거: 아래 상황에서 모두 발생합니다:
  //   1. 매월/매년 자동 결제 성공 (갱신)
  //   2. 사용자가 플랜 변경 (업그레이드/다운그레이드)
  //   3. 결제 실패 시 (status → past_due)
  //   4. 구독 재개 (status → active)
  //   5. cancel_at_period_end 변경 (취소 예약/취소)
  //
  // 가장 자주 발생하는 웹훅이므로, status별로 적절히 처리해야 합니다:
  //
  //   - 'active'   → 정상, 최신 구독 상태만 업데이트
  //   - 'past_due' → 결제 실패, 사용자에게 알림 필요
  //   - 'canceled' → 구독 종료 (deleted와 유사)
  //   - 'incomplete' → 첫 결제 진행 중
  //   - 'incomplete_expired' → 첫 결제 실패로 구독 만료
  //
  'customer.subscription.updated': async (event) => {
    const subscription = event.data.object as Stripe.Subscription;
    const customerId = subscription.customer as string;

    console.log(
      `[Webhook] customer.subscription.updated: sub=${subscription.id}, ` +
        `status=${subscription.status}, ` +
        `cancel_at_period_end=${subscription.cancel_at_period_end}`,
    );

    // 💡 DB 업데이트 (실제 연동 시 활성화):
    //
    // const supabaseAdmin = createAdminClient();
    // const { data: profile } = await supabaseAdmin
    //   .from('profiles')
    //   .select('id')
    //   .eq('stripe_customer_id', customerId)
    //   .single();
    //
    // if (!profile) return;
    //
    // await supabaseAdmin
    //   .from('profiles')
    //   .update({
    //     subscription_status: subscription.status,
    //     price_id: subscription.items.data[0].price.id,
    //     current_period_end: new Date(
    //       subscription.current_period_end * 1000,
    //     ).toISOString(),
    //     cancel_at_period_end: subscription.cancel_at_period_end,
    //     updated_at: new Date().toISOString(),
    //   })
    //   .eq('id', profile.id);

    console.log(
      `[Webhook] ✅ customer.subscription.updated 완료: ` +
        `status=${subscription.status}`,
    );
  },

  // =========================================================================
  // 🔴 customer.subscription.deleted — 구독 삭제/해지
  // =========================================================================
  //
  // 트리거: 구독이 완전히 종료됨 (취소 후 기간 만료 or 즉시 취소)
  //
  // 해야 할 일:
  //   사용자의 구독 상태를 'free'로 초기화하여 무료 사용자로 전환
  //
  // ⚠️ 중요:
  //   cancel_at_period_end=true로 설정된 직후에는 deleted가 아니라
  //   updated 이벤트가 옵니다. deleted는 실제로 구독 기간이 끝나고
  //   구독이 완전히 삭제된 시점에 발생합니다.
  //
  'customer.subscription.deleted': async (event) => {
    const subscription = event.data.object as Stripe.Subscription;
    const customerId = subscription.customer as string;

    console.log(
      `[Webhook] customer.subscription.deleted: sub=${subscription.id}`,
    );

    // 💡 DB 업데이트 — 'free'로 초기화 (실제 연동 시 활성화):
    //
    // const supabaseAdmin = createAdminClient();
    // const { data: profile } = await supabaseAdmin
    //   .from('profiles')
    //   .select('id')
    //   .eq('stripe_customer_id', customerId)
    //   .single();
    //
    // if (!profile) return;
    //
    // await supabaseAdmin
    //   .from('profiles')
    //   .update({
    //     subscription_status: 'free',       // 무료 플랜으로 초기화
    //     subscription_id: null,              // 구독 ID 제거
    //     price_id: null,                     // 가격 정보 제거
    //     current_period_end: null,           // 만료일 제거
    //     cancel_at_period_end: false,
    //     updated_at: new Date().toISOString(),
    //   })
    //   .eq('id', profile.id);

    console.log(
      `[Webhook] ✅ customer.subscription.deleted 완료: ` +
        `사용자를 'free' 플랜으로 초기화했습니다.`,
    );
  },
};

// =============================================================================
// POST /api/stripe/webhook — 웹훅 엔드포인트
// =============================================================================
//
// Stripe가 이벤트를 보낼 때 호출하는 엔드포인트입니다.
// 반드시 POST 메서드여야 하며, Stripe Dashboard에 등록된 URL과 일치해야 합니다.
//
// 처리 흐름:
//   1. 원본 body(raw)를 문자열로 읽음
//   2. stripe-signature 헤더 추출
//   3. constructEvent()로 서명 검증 + 이벤트 객체 생성
//   4. 이벤트 타입에 따라 적절한 핸들러 함수 호출
//   5. 결과 응답 (200 OK 또는 400 Bad Request)
//
// 💡 응답 규칙:
//   - 200 OK → Stripe가 "전송 성공"으로 간주
//   - 400+ 에러 → Stripe가 일정 간격으로 재시도 (최대 3일)
//     따라서 에러 상황에서도 응답은 반드시 반환해야 함 (무응답 = 타임아웃 = 재시도)
//
export async function POST(req: NextRequest) {
  try {
    // =========================================================================
    // 1️⃣ Raw Body 읽기
    // =========================================================================
    //
    // constructEvent()는 원본 문자열로 서명을 검증하므로,
    // req.json()이 아닌 req.text()로 읽어야 합니다.
    //
    const rawBody = await req.text();

    // =========================================================================
    // 2️⃣ Signature 헤더 추출
    // =========================================================================
    //
    // Stripe가 보내는 HTTP 헤더:
    //   stripe-signature: t=1234567890,v1=abc123...,v0=...
    //
    // t: timestamp (재생 공격 방지)
    // v1: 현재 서명 버전
    // v0: 이전 버전 (하위 호환성)
    //
    const signature = req.headers.get('stripe-signature');
    if (!signature) {
      console.warn('[Webhook] stripe-signature 헤더가 없습니다.');
      return NextResponse.json(
        { error: 'No signature header' },
        { status: 400 },
      );
    }

    // =========================================================================
    // 3️⃣ 서명 검증 + 이벤트 객체 생성
    // =========================================================================
    //
    // constructEvent()는 아래를 자동으로 처리합니다:
    //   1. timestamp 확인 (5분 이상 지난 요청은 거부 = replay attack 방어)
    //   2. WEBHOOK_SECRET으로 서명 복호화
    //   3. 서명 일치 여부 확인
    //   4. 성공 → Stripe.Event 객체 반환 (타입 안전)
    //
    // ⚠️ 검증 실패 시 StripeError가 throw됩니다.
    //
    const event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );

    console.log(
      `[Webhook] ✅ 서명 검증 성공: type=${event.type}, id=${event.id}`,
    );

    // =========================================================================
    // 4️⃣ 이벤트 타입별 처리
    // =========================================================================
    //
    // webhookHandlers 객체에서 이벤트 타입에 맞는 핸들러를 찾아 실행합니다.
    //
    const handler = webhookHandlers[event.type];
    if (handler) {
      await handler(event);
    } else {
      // 처리하지 않는 이벤트 타입은 로그만 남기고 무시 (200 OK)
      console.log(
        `[Webhook] 처리하지 않는 이벤트 타입: ${event.type} (무시)`,
      );
    }

    // =========================================================================
    // 5️⃣ 성공 응답 (200 OK)
    // =========================================================================
    //
    // Stripe는 200 OK를 받으면 웹훅 전송을 성공으로 기록합니다.
    // 반드시 { received: true }를 포함한 JSON을 반환하는 것이 관례입니다.
    //
    return NextResponse.json({ received: true });
  } catch (error) {
    // =========================================================================
    // 6️⃣ 에러 처리
    // =========================================================================

    // Stripe 서명 검증 실패
    if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
      console.error('[Webhook] ❌ 서명 검증 실패:', error.message);
      return NextResponse.json(
        { error: '서명 검증에 실패했습니다.' },
        { status: 400 },
      );
    }

    // 기타 Stripe 에러
    if (error instanceof Stripe.errors.StripeError) {
      console.error('[Webhook] ❌ Stripe 에러:', error.message);
      return NextResponse.json(
        { error: `Stripe 오류: ${error.message}` },
        { status: 400 },
      );
    }

    // 일반 서버 에러
    console.error('[Webhook] ❌ 알 수 없는 에러:', error);
    return NextResponse.json(
      { error: '웹훅 처리 중 오류가 발생했습니다.' },
      { status: 500 },
    );
  }
}
