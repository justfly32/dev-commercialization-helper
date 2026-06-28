// =============================================================================
// 🔑 Toss Payments 빌링키 발급 API (정기결제)
// =============================================================================
//
// 【이 파일의 역할】
// 정기결제(구독)를 위해 Toss Payments의 빌링키를 발급받는 API 엔드포인트입니다.
// 사용자가 카드 정보를 매번 입력하지 않아도 자동으로 결제할 수 있게 해줍니다.
//
// 【빌링키(Billing Key) 개념】
//   빌링키는 "카드 정보를 Toss 서버에 안전하게 저장해두고, 키만으로 결제할 수
//   있게 해주는 토큰"입니다.
//
//   ┌─────────────────────────────────────────────────────────────┐
//   │  빌링키 = 카드 정보 대신 사용하는 영구적인 결제 토큰       │
//   │                                                             │
//   │  사용 예:                                                   │
//   │    - 매월 1일 자동 결제 (정기 구독)                         │
//   │    - 사용량 기반 과금 (월말에 일괄 청구)                    │
//   │    - 무료 체험 종료 후 자동 전환                            │
//   └─────────────────────────────────────────────────────────────┘
//
//   Stripe에서는 PaymentMethod ID + setup_intent로 동일한 기능을 구현합니다.
//   - Stripe: PaymentMethod ID 저장 → subscription.create 시 재사용
//   - Toss:  billingKey 저장 → POST /v1/billing/{billingKey} 로 결제
//
// 【빌링키 발급 흐름 (전체)】
//   ┌──────────┐   ① 인증 요청      ┌──────────────┐
//   │  사용자   │──────────────────→│  Toss SDK    │
//   │  브라우저 │←── 빌링키 인증창 ─│  (약관/카드)  │
//   └──────────┘                   └──────┬───────┘
//          │                              │ ② 카드 정보 입력
//          │                              │     및 인증
//          │                              ↓
//          │                       ┌──────────────┐
//          │←── success 콜백 ─────│  Toss SDK    │
//          │   (authKey 반환)     └──────────────┘
//          │
//          │   ③ POST /api/toss/billing        ┌──────────────┐
//          ├─────────────────────────────────→│  우리 서버   │
//          │   body: { customerKey,           │  (이 파일)   │
//          │          authKey }               └──────┬───────┘
//          │                                         │
//          │                                 ④ getBillingKey()
//          │                                  POST /v1/billing/
//          │                                  authorizations/issue
//          │                                         │
//          │                                         ↓
//          │                                  ┌──────────────┐
//          │                                  │  Toss API    │
//          │                                  │  Server      │
//          │                                  └──────────────┘
//          │                                         │
//          │←── ⑤ billingKey 반환 ──────────────────│
//          │       → DB에 billingKey 저장
//          │       → 이후 정기결제에 사용
//
// 【customerKey (사용자 식별자)】
//   customerKey는 우리 서비스의 사용자를 식별하는 고유 키입니다.
//   - 우리 서버에서 생성합니다 (보통 userId 또는 UUID 사용)
//   - 한 번 생성되면 영구적으로 사용합니다.
//   - Toss SDK 인증 요청 시 전달하여, 어떤 사용자의 빌링키인지 연결합니다.
//   - 형식 예: "cus_abc123" 또는 UUID v4
//
//   ⚠️ customerKey는 절대 변경되지 않아야 합니다.
//      변경하면 기존 빌링키와의 연결이 끊어집니다.
//
// 【authKey (1회용 인증키)】
//   authKey는 Toss SDK가 빌링키 발급 인증 성공 시 반환하는 1회용 키입니다.
//   - Toss SDK success 콜백에서 받습니다.
//   - 1회만 사용 가능합니다 (한 번 발급 요청하면 소멸)
//   - 유효 기간: 1시간
//   - 이 키를 우리 서버로 전달하면 → Toss API가 실제 billingKey를 발급합니다.
//
//   즉, authKey는 "티켓"과 같습니다:
//   - Toss가 "이 사용자가 카드 인증을 완료했음"을 증명하는 1회용 티켓
//   - 이 티켓을 Toss API에 제출하면 → 진짜 billingKey를 받을 수 있음
//
// 【billingKey 저장 후 정기결제】
//   billingKey를 DB에 저장한 후, 정기 결제가 필요할 때마다 아래 API를 호출합니다:
//
//   POST https://api.tosspayments.com/v1/billing/{billingKey}
//   body: { customerKey, amount, orderId, orderName }
//
//   이 API는 billingKey만 있으면 매번 새로운 결제를 생성할 수 있습니다.
//   사용자에게 카드 정보를 다시 요청할 필요가 없습니다.
//
//   정기결제는 보통 cron job이나 스케줄러(예: Vercel Cron Jobs)로 호출합니다:
//   ```ts
//   // 매월 1일 실행되는 스케줄러 (예시)
//   const res = await fetch(
//     `https://api.tosspayments.com/v1/billing/${savedBillingKey}`,
//     {
//       method: 'POST',
//       headers: { Authorization: getAuthorizationHeader() },
//       body: JSON.stringify({
//         customerKey: savedCustomerKey,
//         amount: 29900,
//         orderId: `sub_${Date.now()}`,
//         orderName: '프로 플랜 (월간)',
//       }),
//     },
//   );
//   ```
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';

import { getBillingKey } from '@/lib/toss/server';

/**
 * POST /api/toss/billing
 *
 * Toss Payments 빌링키를 발급받습니다.
 * 정기결제(구독) 기능을 사용하기 위해 최초 1회 호출합니다.
 *
 * @example (프론트엔드 호출 코드)
 * ```ts
 * // 1. Toss SDK로 빌링키 인증 요청
 * const tossResponse = await tossSDK.requestBillingAuth({
 *   customerKey: 'cus_abc123',
 *   successUrl: window.location.href,
 *   failUrl: window.location.href,
 * });
 *
 * // 2. success 콜백에서 우리 서버로 발급 요청
 * const { authKey } = tossResponse;
 * const res = await fetch('/api/toss/billing', {
 *   method: 'POST',
 *   headers: { 'Content-Type': 'application/json' },
 *   body: JSON.stringify({
 *     customerKey: 'cus_abc123',
 *     authKey,
 *   }),
 * });
 * const result = await res.json();
 * // result.billingKey를 DB에 저장
 * ```
 */
export async function POST(req: NextRequest) {
  try {
    // =========================================================================
    // 1️⃣ 요청 Body 파싱
    // =========================================================================
    //
    // 프론트엔드에서 받은 빌링키 발급 정보입니다:
    //   - customerKey: 사용자 식별자 (우리가 생성, 영구적)
    //   - authKey: 1회용 인증키 (Toss SDK success 콜백, 1시간 유효)
    //
    const body = await req.json();
    const { customerKey, authKey } = body;

    // 필수 값 검증
    if (!customerKey || !authKey) {
      return NextResponse.json(
        {
          error:
            '필수 값이 누락되었습니다. ' +
            'customerKey와 authKey는 필수입니다.',
        },
        { status: 400 },
      );
    }

    // customerKey 형식 검증 (최소 2자 이상)
    if (customerKey.length < 2) {
      return NextResponse.json(
        { error: 'customerKey는 최소 2자 이상이어야 합니다.' },
        { status: 400 },
      );
    }

    // =========================================================================
    // 2️⃣ Toss Payments 빌링키 발급 요청
    // =========================================================================
    //
    // lib/toss/server.ts의 getBillingKey() 함수를 호출합니다.
    // Toss API(POST /v1/billing/authorizations/issue)로 빌링키 발급을 요청합니다.
    //
    // 💡 getBillingKey 함수 내부에서:
    //    - Basic Auth 헤더 생성 (base64(secretKey + ':'))
    //    - Toss API로 POST 요청
    //    - 응답 검증 (에러 시 throw)
    //
    const result = await getBillingKey(customerKey, authKey);

    // =========================================================================
    // 3️⃣ billingKey를 DB에 저장
    // =========================================================================
    //
    // 발급받은 billingKey를 우리 DB(profiles 테이블 등)에 저장해야 합니다.
    // 이 키는 이후 정기결제에 계속 사용됩니다.
    //
    // 💡 Supabase Service Role Key(createAdminClient)를 사용해야 합니다.
    //    일반 클라이언트(anon key)는 RLS 정책에 의해 접근이 제한될 수 있습니다.
    //
    //   Service Role Key(supabase_admin) 사용 예시:
    //
    //   import { createAdminClient } from '@/lib/supabase/admin';
    //   const supabaseAdmin = createAdminClient();
    //
    //   // 현재 로그인한 사용자 ID 가져오기
    //   const userId = req.headers.get('x-user-id');
    //
    //   if (!userId) {
    //     return NextResponse.json(
    //       { error: '로그인이 필요합니다.' },
    //       { status: 401 },
    //     );
    //   }
    //
    //   // profiles 테이블에 billingKey 저장
    //   const { error } = await supabaseAdmin
    //     .from('profiles')
    //     .update({
    //       toss_billing_key: result.billingKey,
    //       toss_customer_key: customerKey,
    //       toss_card_company: result.card.company,
    //       toss_card_number: result.card.number.slice(-4), // 마지막 4자리만 저장
    //       updated_at: new Date().toISOString(),
    //     })
    //     .eq('id', userId);
    //
    //   if (error) {
    //     console.error('[Toss Billing] DB 저장 실패:', error.message);
    //     return NextResponse.json(
    //       { error: '빌링키 저장 중 오류가 발생했습니다.' },
    //       { status: 500 },
    //     );
    //   }
    //
    // 👇 실제 DB 연동 코드는 아래에 작성하세요:
    //
    // const { error } = await supabaseAdmin
    //   .from('profiles')
    //   .update({ toss_billing_key: result.billingKey })
    //   .eq('id', userId);
    //
    // if (error) throw error;

    console.log(
      `[Toss Billing] ✅ 빌링키 발급 완료: ` +
        `customerKey=${customerKey}, billingKey=${result.billingKey}`,
    );

    // =========================================================================
    // 4️⃣ 성공 응답 반환
    // =========================================================================
    //
    // 프론트엔드로 빌링키 발급 결과를 반환합니다.
    // result 객체에는 billingKey, customerKey, card 정보 등이 포함됩니다.
    //
    // ⚠️ 보안: billingKey 자체는 클라이언트에 꼭 필요한 경우에만 반환하세요.
    //    일반적으로는 "발급 성공"만 알리고, billingKey는 서버에서만 보관합니다.
    //
    return NextResponse.json({
      success: true,
      message: '빌링키가 성공적으로 발급되었습니다.',
      // 필요 시 billingKey 포함 (예: 클라이언트 사이드에서도 사용해야 하는 경우)
      // billingKey: result.billingKey,
      card: {
        company: result.card.company,
        number: result.card.number.slice(-4),
      },
    });
  } catch (error) {
    // =========================================================================
    // 5️⃣ 에러 처리
    // =========================================================================
    console.error('[Toss Billing] ❌ 빌링키 발급 실패:', error);

    const message =
      error instanceof Error
        ? error.message
        : '빌링키 발급 중 알 수 없는 오류가 발생했습니다.';

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
