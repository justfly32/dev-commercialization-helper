// =============================================================================
// 💳 Toss Payments 결제 승인 API
// =============================================================================
//
// 【이 파일의 역할】
// 프론트엔드에서 Toss SDK 결제가 완료된 후 → 우리 서버에서 최종 결제 승인을
// 수행하는 API 엔드포인트입니다.
//
// 【결제 승인 흐름 (전체)】
//   ┌──────────┐   ① 결제 요청     ┌──────────────┐
//   │  사용자   │──────────────────→│  Toss SDK    │
//   │  브라우저 │←── 결제창 오픈 ──│  (결제창)     │
//   └──────────┘                   └──────┬───────┘
//          │                              │ ② 카드 정보 입력
//          │                              │     및 결제
//          │                              ↓
//          │                       ┌──────────────┐
//          │←── success 콜백 ─────│  Toss SDK    │
//          │   (paymentKey 반환)  └──────────────┘
//          │
//          │   ③ POST /api/toss/confirm       ┌──────────────┐
//          ├─────────────────────────────────→│  우리 서버   │
//          │   body: { paymentKey,            │  (이 파일)   │
//          │          orderId, amount }       └──────┬───────┘
//          │                                         │
//          │                                 ④ paymentConfirm()
//          │                                  POST /v1/payments/confirm
//          │                                         │
//          │                                         ↓
//          │                                  ┌──────────────┐
//          │                                  │  Toss API    │
//          │                                  │  Server      │
//          │                                  └──────────────┘
//          │                                         │
//          │←── ⑤ 승인 결과 반환 ────────────────────│
//
// 【paymentKey란?】
//   paymentKey는 Toss Payments가 각 결제 건에 부여하는 고유 식별자입니다.
//   - Toss SDK의 success 콜백에서 반환됩니다.
//   - 형식: "pv_20250628_abc123def456" (pv_ = payment)
//   - 이 키로 결제 조회, 취소, 부분 취소 등 모든 후속 작업을 수행합니다.
//   - 결제 승인 시 반드시 paymentKey를 함께 보내야 합니다.
//
//   💡 Stripe의 PaymentIntent ID와 유사합니다.
//
// 【orderId의 역할】
//   orderId는 우리 서버가 생성하는 주문 식별자입니다.
//   - 멱등성(Idempotency) 키 역할을 합니다:
//     같은 orderId로 여러 번 요청해도 결제는 한 번만 승인됩니다.
//   - 즉, 사용자가 결제 버튼을 여러 번 누르거나 새로고침해도
//     중복 결제가 발생하지 않습니다.
//   - 형식: "order_20250628_001" 또는 UUID
//
//   💡 "결제 승인 요청"은 멱등성이 보장되어야 합니다.
//      네트워크 오류 등으로 재시도해도 안전해야 하기 때문입니다.
//
// 【amount의 중요성 (금액 검증)】
//   amount는 클라이언트에서 보낸 값이지만, Toss API에도 같은 값을 보내서
//   Toss 서버가 "클라이언트가 결제했던 원래 금액"과 "우리 서버가 승인 요청한
//   금액"이 일치하는지 검증합니다.
//
//   ⚠️ 보안상 프론트엔드에서 받은 amount를 DB에 저장된 값과 비교하거나,
//      세션에 저장된 금액과 재검증하는 것이 안전합니다.
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';

import { paymentConfirm } from '@/lib/toss/server';

/**
 * POST /api/toss/confirm
 *
 * Toss Payments 결제 승인을 요청합니다.
 * 프론트엔드에서 Toss SDK 결제 완료 후, 이 API를 호출하여 최종 승인합니다.
 *
 * @example (프론트엔드 호출 코드)
 * ```ts
 * // 1. Toss SDK 결제 요청
 * const tossResponse = await tossSDK.requestPayment({
 *   amount: 50000,
 *   orderId: 'order_20250628_001',
 *   orderName: '프로 플랜 (월간)',
 *   customerName: '홍길동',
 * });
 *
 * // 2. success 콜백에서 우리 서버로 승인 요청
 * const { paymentKey, orderId, amount } = tossResponse;
 * const res = await fetch('/api/toss/confirm', {
 *   method: 'POST',
 *   headers: { 'Content-Type': 'application/json' },
 *   body: JSON.stringify({ paymentKey, orderId, amount }),
 * });
 * const result = await res.json();
 * ```
 */
export async function POST(req: NextRequest) {
  try {
    // =========================================================================
    // 1️⃣ 요청 Body 파싱
    // =========================================================================
    //
    // 프론트엔드에서 받은 결제 정보입니다:
    //   - paymentKey: Toss SDK success 콜백에서 받은 결제 키
    //   - orderId: 우리 서버가 생성한 주문 식별자 (멱등성 키)
    //   - amount: 결제 금액 (원화)
    //
    const body = await req.json();
    const { paymentKey, orderId, amount } = body;

    // 필수 값 검증
    if (!paymentKey || !orderId || !amount) {
      return NextResponse.json(
        {
          error:
            '필수 값이 누락되었습니다. ' +
            'paymentKey, orderId, amount는 필수입니다.',
        },
        { status: 400 },
      );
    }

    // 금액 검증 (Toss Payments는 최소 100원 이상)
    if (amount < 100) {
      return NextResponse.json(
        { error: '결제 금액은 최소 100원 이상이어야 합니다.' },
        { status: 400 },
      );
    }

    // =========================================================================
    // 2️⃣ Toss Payments 결제 승인 요청
    // =========================================================================
    //
    // lib/toss/server.ts의 paymentConfirm() 함수를 호출합니다.
    // Toss API(POST /v1/payments/confirm)로 결제 승인을 요청합니다.
    //
    // 💡 paymentConfirm 함수 내부에서:
    //    - Basic Auth 헤더 생성 (base64(secretKey + ':'))
    //    - Toss API로 POST 요청
    //    - 응답 검증 (에러 시 throw)
    //
    const result = await paymentConfirm(orderId, amount, paymentKey);

    // =========================================================================
    // 3️⃣ DB에 구독 상태 업데이트
    // =========================================================================
    //
    // 결제 승인이 완료되었으면, 우리 DB(profiles 테이블 등)에 구독 상태를
    // 업데이트해야 합니다.
    //
    // ⚠️ Service Role Key 사용:
    //   이 API는 사용자가 로그인한 상태에서 호출되므로, 일반적으로는
    //   Supabase의 쿠키 기반 세션(anon key)을 사용할 수 있습니다.
    //   하지만 아래의 경우 Service Role Key가 필요할 수 있습니다:
    //
    //   1. RLS 정책이 복잡해서 anon key로 접근 불가능한 경우
    //   2. 웹훅 등 인증 없는 요청에서도 DB 업데이트가 필요한 경우
    //
    //   💡 Service Role Key(supabase_admin) 사용 예시:
    //
    //   import { createAdminClient } from '@/lib/supabase/admin';
    //   const supabaseAdmin = createAdminClient();
    //
    //   // 현재 로그인한 사용자 ID 가져오기
    //   // (요청의 인증 세션에서 추출)
    //   const userId = req.headers.get('x-user-id');
    //
    //   await supabaseAdmin
    //     .from('profiles')
    //     .update({
    //       subscription_status: 'active',
    //       toss_payment_key: paymentKey,
    //       toss_order_id: orderId,
    //       updated_at: new Date().toISOString(),
    //     })
    //     .eq('id', userId);
    //
    //   또는 createServerClient로 쿠키 기반 세션 사용:
    //
    //   import { createServerClient } from '@/lib/supabase/server';
    //   const supabase = createServerClient();
    //   const { data: { user } } = await supabase.auth.getUser();
    //
    //   if (!user) {
    //     return NextResponse.json(
    //       { error: '로그인이 필요합니다.' },
    //       { status: 401 },
    //     );
    //   }
    //
    //   await supabase
    //     .from('profiles')
    //     .update({ ... })
    //     .eq('id', user.id);
    //
    // 👇 실제 DB 연동 코드는 아래에 작성하세요:
    //
    // const { data: { user } } = await supabase.auth.getUser();
    // if (!user) {
    //   return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    // }
    // await supabase.from('profiles').update({
    //   subscription_status: 'active',
    //   toss_payment_key: paymentKey,
    //   updated_at: new Date().toISOString(),
    // }).eq('id', user.id);

    console.log(
      `[Toss Confirm] ✅ 결제 승인 완료: ` +
        `paymentKey=${paymentKey}, orderId=${orderId}, amount=${amount}`,
    );

    // =========================================================================
    // 4️⃣ 성공 응답 반환
    // =========================================================================
    //
    // 프론트엔드로 결제 승인 결과를 반환합니다.
    // result 객체에는 paymentKey, orderId, status, totalAmount 등이 포함됩니다.
    //
    return NextResponse.json(result);
  } catch (error) {
    // =========================================================================
    // 5️⃣ 에러 처리
    // =========================================================================
    console.error('[Toss Confirm] ❌ 결제 승인 실패:', error);

    const message =
      error instanceof Error
        ? error.message
        : '결제 승인 중 알 수 없는 오류가 발생했습니다.';

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
