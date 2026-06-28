// =============================================================================
// 🏁 Toss Payments 성공 콜백 (app/api/toss/success/route.ts)
// =============================================================================
//
// 【Callback URL 패턴 — Toss vs Stripe】
//
// 💡 이 파일의 역할:
//   Toss 결제가 성공하면 Toss가 브라우저를 이 URL로 리다이렉트합니다.
//   이 라우트는 GET 파라미터(paymentKey, orderId, amount)를 받아서
//   Toss API로 결제 승인(confirm)을 요청하고,
//   성공 시 /dashboard?success=1로, 실패 시 /pricing?error=message로
//   최종 리다이렉트합니다.
//
// =============================================================================
// 🔄 Callback URL 패턴 비교: Toss vs Stripe
// =============================================================================
//
// 【Stripe Checkout 방식】
//   [사용자] ─→ [Stripe Checkout 페이지] ─→ [success_url: /dashboard]
//                                              ↑
//   Stripe가 직접 success_url로 리다이렉트합니다.
//   success_url에서 별도의 확인(confirm) 과정이 필요 없습니다.
//   웹훅으로 DB 업데이트를 보장합니다.
//
//   즉, 프론트엔드에서 해야 할 일:
//     success_url(/dashboard)에서 구독 상태만 확인하면 끝
//
// 【Toss 방식】
//   [사용자] ─→ [Toss 결제 창] ─→ [successUrl: /api/toss/success]
//                                       ↓
//                               서버에서 /api/toss/confirm POST 호출
//                                       ↓
//                               성공: /dashboard?success=1
//                               실패: /pricing?error=message
//
//   Toss는 결제 성공 후 successUrl로 리다이렉트할 때
//   결제가 확정(confirm)되지 않은 상태로 보냅니다.
//   따라서 우리 서버에서 Toss API로 confirm을 호출해야
//   결제가 최종 승인됩니다.
//
//   💡 Stripe와의 차이점:
//     - Stripe: Checkout Session 생성 시 이미 결제가 확정됨
//     - Toss: 결제 창에서 결제 완료 후에도 confirm이 필요함
//       → 이는 Toss가 "결제 승인"과 "결제 확정"을 분리했기 때문
//       → 가맹점이 재고 확인, 할인 적용 등을 confirm 전에 처리할 수 있음
//
// 【왜 서버에서 confirm을 호출해야 하나요?】
//   보안상의 이유로 paymentKey는 서버에서만 처리해야 합니다.
//   클라이언트에서 confirm을 호출하면 paymentKey가 노출되어
//   악의적인 사용자가 변조된 요청을 보낼 수 있습니다.
//
// =============================================================================
// 📡 API 통신 흐름
// =============================================================================
//
//   ┌──────────┐          ┌──────────────────┐          ┌──────────┐
//   │ 사용자    │          │ 우리 서버          │          │ Toss     │
//   │ (브라우저) │          │ /api/toss/success  │          │ 서버     │
//   └────┬─────┘          └────────┬─────────┘          └────┬─────┘
//        │                        │                         │
//        │ 1. Toss 결제 완료       │                         │
//        │←───────────────────────│─────────────────────────│
//        │                        │                         │
//        │ 2. GET /api/toss/success                         │
//        │   ?paymentKey=tviva...                           │
//        │   &orderId=order_...                             │
//        │   &amount=29000                                  │
//        ├───────────────────────→│                         │
//        │                        │                         │
//        │                        │ 3. POST /api/toss/confirm
//        │                        │   { paymentKey, orderId, amount }
//        │                        ├────────────────────────→│
//        │                        │                         │
//        │                        │ 4. 200 OK              │
//        │                        │   { confirmed: true }   │
//        │                        │←────────────────────────│
//        │                        │                         │
//        │ 5. 성공: /dashboard?success=1                    │
//        │    실패: /pricing?error=메시지                    │
//        │←───────────────────────│                         │
//        │                        │                         │
//        │                        │ 6. 웹훅 (비동기)        │
//        │                        │   POST /api/toss/webhook
//        │                        │   { eventType: 'PAYMENT_DONE' }
//        │                        │←────────────────────────│
//        │                        │                         │
//
// =============================================================================
// 🏗️ Toss Confirm API 명세
// =============================================================================
//
// 엔드포인트: POST https://api.tosspayments.com/v1/payments/confirm
// 인증: Basic Auth (TOSS_SECRET_KEY + ":" )
//   - Authorization: Basic base64(TOSS_SECRET_KEY + ":")
//   - TOSS_SECRET_KEY는 .env.local에 저장 (test_sk_... / live_sk_...)
//
// 요청 Body:
//   {
//     paymentKey: "tviva20250101...",   // Toss 결제 키
//     orderId: "order_1700000000_...",  // 우리가 생성한 주문 ID
//     amount: 29000                      // 결제 금액 (원)
//   }
//
// 성공 응답 (200 OK):
//   {
//     paymentKey: "tviva20250101...",
//     orderId: "order_1700000000_...",
//     status: "DONE",
//     totalAmount: 29000,
//     method: "KAKAO_PAY",
//     ...
//   }
//
// 실패 응답 (400/500):
//   {
//     code: "ALREADY_PROCESSED_PAYMENT",
//     message: "이미 처리된 결제입니다."
//   }
//
// 💡 Confirm 실패 주요 원인:
//   - ALREADY_PROCESSED_PAYMENT: 이미 confirm된 결제 (중복 요청)
//   - PROVIDER_ERROR: 카드사/간편결제사 오류
//   - EXCEED_MAX_CARD_INSTALLMENT_PLAN: 할부 한도 초과
//   - INVALID_REQUEST: 잘못된 요청 파라미터
//   - NOT_FOUND_PAYMENT: 존재하지 않는 paymentKey
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'

/**
 * =============================================================================
 * Toss API 응답 타입 정의
 * =============================================================================
 *
 * Toss Payments API가 반환하는 응답의 주요 필드입니다.
 * 실제로는 더 많은 필드가 있습니다 (영수증 정보, 카드사 정보 등).
 */
interface TossConfirmResponse {
  /** 결제 키 (고유 식별자) */
  paymentKey: string
  /** 주문 ID */
  orderId: string
  /** 결제 상태 (DONE, CANCELED, PARTIAL_CANCELED 등) */
  status: string
  /** 총 결제 금액 */
  totalAmount: number
  /** 결제 수단 (CARD, TOSS_PAY, KAKAO_PAY, NAVER_PAY 등) */
  method: string
  /** 결제 수단별 상세 정보 */
  card?: {
    company: string
    number: string
    installmentPlanMonths: number
  }
  /** 승인 일시 (ISO 8601) */
  approvedAt: string
}

interface TossErrorResponse {
  /** 오류 코드 */
  code: string
  /** 오류 메시지 */
  message: string
}

/**
 * =============================================================================
 * Toss Payments API로 결제 승인 요청 (Confirm)
 * =============================================================================
 *
 * Toss API에 POST /v1/payments/confirm을 호출하여 결제를 최종 승인합니다.
 *
 * @param paymentKey - Toss 결제 키
 * @param orderId - 주문 ID
 * @param amount - 결제 금액
 * @returns 성공 시 TossConfirmResponse, 실패 시 TossErrorResponse
 */
async function confirmPayment(
  paymentKey: string,
  orderId: string,
  amount: number,
): Promise<{ success: true; data: TossConfirmResponse } | { success: false; error: TossErrorResponse }> {
  // ── TOSS_SECRET_KEY 확인 ──
  // test_sk_... (테스트) 또는 live_sk_... (운영)
  const secretKey = process.env.TOSS_SECRET_KEY
  if (!secretKey) {
    console.error(
      '[Toss Success] TOSS_SECRET_KEY가 .env.local에 설정되지 않았습니다.',
    )
    return {
      success: false,
      error: {
        code: 'CONFIG_ERROR',
        message: '서버 설정 오류: TOSS_SECRET_KEY가 없습니다.',
      },
    }
  }

  try {
    /**
     * Toss API 호출
     *
     * 엔드포인트: POST https://api.tosspayments.com/v1/payments/confirm
     *
     * 💡 Basic Auth:
     *   Toss는 Basic 인증을 사용합니다.
     *   Authorization 헤더: "Basic " + base64(secretKey + ":")
     *   secretKey 뒤에 콜론(:)을 붙이는 것이 중요합니다.
     */
    const response = await fetch(
      'https://api.tosspayments.com/v1/payments/confirm',
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          paymentKey,
          orderId,
          amount,
        }),
      },
    )

    // ── 응답 처리 ──
    const data = await response.json()

    if (response.ok) {
      // ✅ 200 OK: 결제 승인 성공
      return { success: true, data: data as TossConfirmResponse }
    } else {
      // ❌ 4xx/5xx: 결제 승인 실패
      const errorData = data as TossErrorResponse
      console.error(
        `[Toss Success] ❌ Confirm 실패: code=${errorData.code}, ` +
          `message=${errorData.message}`,
      )
      return { success: false, error: errorData }
    }
  } catch (error) {
    // 네트워크 오류 등
    console.error('[Toss Success] Toss API 호출 중 오류:', error)
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'Toss API 연결 중 오류가 발생했습니다.',
      },
    }
  }
}

// =============================================================================
// GET /api/toss/success — 결제 성공 콜백
// =============================================================================
//
// Toss 결제가 성공하면 Toss가 브라우저를 이 URL로 리다이렉트합니다.
//
// 💡 이 라우트가 GET인 이유:
//   Toss는 브라우저 리다이렉트로 successUrl을 호출합니다.
//   브라우저 리다이렉트는 기본적으로 GET 요청이므로,
//   이 라우트는 반드시 GET 메서드로 구현해야 합니다.
//
// 💡 리다이렉트 체인:
//   /api/toss/success (GET) ← Toss 리다이렉트
//     → /api/toss/confirm (POST) ← 서버에서 Toss API 호출
//     → /dashboard?success=1 (최종 리다이렉트)
//
//   사용자는 이 체인을 인지하지 못합니다.
//   브라우저가 자동으로 리다이렉트를 따라가므로,
//   사용자 입장에서는 "결제 완료 → 대시보드"만 보입니다.
// =============================================================================
export async function GET(req: NextRequest) {
  // =========================================================================
  // 1️⃣ Query 파라미터 추출
  // =========================================================================
  //
  // Toss가 successUrl로 리다이렉트할 때 GET 파라미터로 전달하는 값:
  //
  //   paymentKey (string, 필수):
  //     Toss 결제 키. 결제 건별로 고유한 식별자.
  //     "tviva"로 시작하는 Base64 인코딩 문자열.
  //     Toss API의 confirm, cancel, 조회 등에 사용.
  //
  //   orderId (string, 필수):
  //     우리 서비스에서 생성한 고유 주문 ID.
  //     Toss 결제 창을 띄울 때 우리가 전달한 값.
  //     중복되지 않아야 함 (Toss가 중복 결제 방지에 사용).
  //
  //   amount (number, 필수):
  //     결제 요청 금액 (원 단위).
  //     Toss가 이 금액과 실제 결제된 금액이 일치하는지 검증.
  //     금액이 다르면 confirm 실패 (변조 방지).
  //
  const { searchParams } = new URL(req.url)
  const paymentKey = searchParams.get('paymentKey')
  const orderId = searchParams.get('orderId')
  const amountParam = searchParams.get('amount')

  // =========================================================================
  // 2️⃣ 필수 파라미터 검증
  // =========================================================================
  //
  // 결제 성공 콜백에는 반드시 위 3개 값이 포함되어야 합니다.
  // 하나라도 없으면 유효하지 않은 요청으로 간주합니다.
  //
  if (!paymentKey || !orderId || !amountParam) {
    console.error(
      '[Toss Success] 필수 파라미터 누락: ' +
        `paymentKey=${!!paymentKey}, orderId=${!!orderId}, amount=${!!amountParam}`,
    )

    // 필수 파라미터가 없으면 에러 페이지로 리다이렉트
    const errorMessage = encodeURIComponent('유효하지 않은 결제 요청입니다.')
    return NextResponse.redirect(
      new URL(`/pricing?error=${errorMessage}`, req.url),
    )
  }

  const amount = parseInt(amountParam, 10)
  if (isNaN(amount) || amount <= 0) {
    console.error(
      `[Toss Success] 유효하지 않은 결제 금액: amountParam=${amountParam}`,
    )
    const errorMessage = encodeURIComponent(
      '유효하지 않은 결제 금액입니다.',
    )
    return NextResponse.redirect(
      new URL(`/pricing?error=${errorMessage}`, req.url),
    )
  }

  console.log(
    `[Toss Success] ✅ 결제 콜백 수신: ` +
      `paymentKey=${paymentKey?.slice(0, 12)}..., ` +
      `orderId=${orderId}, amount=${amount}`,
  )

  // =========================================================================
  // 3️⃣ Toss API로 결제 승인 (Confirm)
  // =========================================================================
  //
  // Toss가 successUrl로 리다이렉트한 시점에서는 아직 결제가 승인되지 않았습니다.
  // 우리 서버가 직접 Toss API에 confirm 요청을 보내서 결제를 최종 확정합니다.
  //
  // 💡 Confirm 전에 할 수 있는 추가 검증:
  //   1. 주문 ID(orderId)가 유효한지 DB에서 확인
  //   2. 결제 금액(amount)이 올바른 가격과 일치하는지 확인
  //   3. 사용자가 해당 상품을 구매할 권한이 있는지 확인
  //   4. 재고 확인, 쿠폰/할인 재검증 등
  //
  const result = await confirmPayment(paymentKey, orderId, amount)

  // =========================================================================
  // 4️⃣ 결과에 따른 리다이렉트
  // =========================================================================

  // ── 결제 승인 성공 ──
  if (result.success) {
    console.log(
      `[Toss Success] ✅ 결제 승인 완료: ` +
        `paymentKey=${result.data.paymentKey?.slice(0, 12)}..., ` +
        `status=${result.data.status}, method=${result.data.method}`,
    )

    // 사용자를 대시보드로 리다이렉트
    // success=1 파라미터로 결제 성공을 표시
    // 대시보드 페이지에서 이 파라미터를 확인하여
    // "결제가 완료되었습니다" 같은 성공 메시지를 표시할 수 있음
    return NextResponse.redirect(
      new URL('/dashboard?success=1', req.url),
    )
  }

  // ── 결제 승인 실패 ──
  // TypeScript가 분기 내에서 result 타입을 정확히 추론할 수 있도록
  // as 키워드로 실패 타입임을 명시합니다.
  const failure = result as { success: false; error: TossErrorResponse }
  console.error(
    `[Toss Success] ❌ 결제 승인 실패: code=${failure.error.code}, ` +
      `message=${failure.error.message}`,
  )

  // 사용자를 가격 페이지로 리다이렉트하고 에러 메시지 표시
  // error 파라미터에 한글 메시지를 URL-safe하게 인코딩하여 전달
  const errorMessage = encodeURIComponent(failure.error.message)
  return NextResponse.redirect(
    new URL(`/pricing?error=${errorMessage}`, req.url),
  )
}
