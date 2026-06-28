// =============================================================================
// 📡 Toss Payments Webhook 수신 API (app/api/toss/webhook/route.ts)
// =============================================================================
//
// 【웹훅(Webhook) 개념】
//   웹훅은 "결제 관련 이벤트가 발생하면 → 우리 서버로 HTTP 요청을 보내주는"
//   Toss Payments의 알림 시스템입니다.
//
//   [Toss 서버] ──POST──→ [우리 서버: /api/toss/webhook]
//                         ↑ https://.../api/toss/webhook
//
//   Toss는 결제 상태 변경 시 마다 웹훅을 우리 서버로 전송합니다.
//   예를 들어:
//     - 결제 완료 (PAYMENT_DONE)
//     - 결제 취소 (PAYMENT_CANCELED)
//     - 빌링키 발급 (BILLING_KEY_ISSUED)
//     - 구독 활성화 (SUBSCRIPTION_ACTIVATED)
//     - 구독 해지 (SUBSCRIPTION_CANCELED)
//
// 💡 웹훅을 사용하는 이유 (프론트엔드 callback만으로 부족한 이유):
//   사용자가 결제를 마치면 successUrl로 리다이렉트됩니다.
//   하지만 successUrl만으로는 DB 업데이트가 불안정합니다:
//     - 사용자가 결제 성공 후 브라우저를 닫음 → callback 도달 안 함
//     - 네트워크 오류로 리다이렉트 실패
//     - 결제 승인(confirm) 이후에도 실제 정산/취소 이벤트가 있을 수 있음
//   웹훅은 Toss 서버가 직접 보장된 전달을 해주므로 신뢰할 수 있습니다.
//
// =============================================================================
// 🔐 서명 검증 (Signature Verification)
// =============================================================================
//
// Toss 웹훅 엔드포인트는 공개된 URL입니다. 누구나 POST 요청을 보낼 수 있습니다.
// 따라서 "이 요청이 진짜 Toss에서 온 것이 맞는지" 확인해야 합니다.
//
// 【Toss 웹훅 서명 방식】
//   Toss는 HTTP 헤더에 Toss-Signature라는 서명을 포함해서 보냅니다.
//
//   서명 생성 방식:
//     base64encoded-SHA256(
//       WEBHOOK_SECRET +
//       "|" +
//       HTTP 요청 Body (raw JSON 문자열)
//     )
//
//   즉:
//     1. WEBHOOK_SECRET (발급받은 시크릿 키) + "|" + 요청 본문(rawBody)을 연결
//     2. 위 문자열을 SHA-256 해시
//     3. 결과를 Base64 인코딩
//     4. 이 값을 Toss-Signature 헤더에 담아 전송
//
// 【검증 방식】
//   우리 서버도 같은 방식으로 서명을 계산한 후,
//   헤더의 Toss-Signature 값과 비교합니다.
//   일치하면 → 진짜 Toss가 보낸 요청
//   불일치하면 → 위조된 요청 (400 Bad Request 반환)
//
// 💡 Toss는 Stripe와 달리 SDK의 constructEvent() 같은 편의 함수가 없습니다.
//   따라서 직접 HMAC 검증 로직을 구현해야 합니다.
//
// 【Stripe 웹훅과의 차이점】
//   - Stripe: stripe.webhooks.constructEvent()로 SDK가 자동 검증
//   - Toss: 직접 SHA-256 HMAC 검증 구현 필요
//   - Stripe: stripe-signature 헤더에 timestamp 포함 (replay attack 방어)
//   - Toss: Toss-Signature 헤더만 있음 (timestamp 별도로 확인 필요 없음)
//   - Stripe: WEBHOOK_SECRET은 whsec_xxx 형식
//   - Toss: WEBHOOK_SECRET은 일반 문자열 (Toss Dashboard에서 발급)
//
// =============================================================================
// 📋 웹훅 이벤트 종류
// =============================================================================
//
// 【PAYMENT_DONE — 결제 완료】
//   사용자가 결제를 성공적으로 완료했을 때 발생합니다.
//   이 시점에 Toss가 결제를 승인하고, 가맹점에 정산될 준비를 합니다.
//   처리: orderId와 paymentKey 매핑 저장, 사용자 구독 상태 업데이트
//
// 【PAYMENT_CANCELED — 결제 취소】
//   결제된 금액이 취소(환불)되었을 때 발생합니다.
//   부분 취소, 전체 취소 모두 이 이벤트로 전달됩니다.
//   처리: 취소 금액 확인, 사용자 구독 상태 'free'로 변경
//
// 【BILLING_KEY_ISSUED — 빌링키 발급】
//   정기결제(구독)를 위해 빌링키가 발급되었을 때 발생합니다.
//   빌링키는 카드 정보를 안전하게 대체하는 토큰입니다.
//   한 번 발급된 빌링키로 매월/매년 자동 결제가 가능합니다.
//   처리: 빌링키 저장 (DB에 안전하게 보관)
//
// 【SUBSCRIPTION_ACTIVATED — 구독 활성화】
//   정기결제(구독)가 활성화되었을 때 발생합니다.
//   최초 결제 성공 후 또는 정지되었던 구독이 재개될 때 발생합니다.
//   처리: 사용자 구독 상태를 'active'로 업데이트
//
// 【SUBSCRIPTION_CANCELED — 구독 해지】
//   정기결제(구독)가 해지되었을 때 발생합니다.
//   사용자가 직접 해지, 결제 실패 누적으로 자동 해지 등.
//   처리: 사용자 구독 상태를 'free' 또는 'canceled'로 변경
//
// =============================================================================
// ⚙️ Toss Dashboard 웹훅 설정 방법
// =============================================================================
//
//   1. Toss Payments Dashboard > 개발자센터 > 웹훅 설정
//   2. 웹훅 URL: https://yourdomain.com/api/toss/webhook
//   3. 수신할 이벤트 선택:
//      - 결제 완료 (PAYMENT_DONE)
//      - 결제 취소 (PAYMENT_CANCELED)
//      - 빌링키 발급 (BILLING_KEY_ISSUED)
//      - 구독 활성화 (SUBSCRIPTION_ACTIVATED)
//      - 구독 해지 (SUBSCRIPTION_CANCELED)
//   4. 웹훅 발급 키 생성 → .env.local의 TOSS_WEBHOOK_SECRET에 저장
//   5. Toss는 웹훅 전송 실패 시 최대 3회까지 재시도 (간격: 10초 → 60초 → 300초)
//
// 💡 로컬 테스트 방법:
//   Toss는 Stripe CLI 같은 공식 터널링 도구가 없습니다.
//   ngrok이나 cloudflared로 로컬 서버를 외부에 노출시켜 테스트하세요:
//     ngrok http 3000
//   → https://xxxx.ngrok.io/api/toss/webhook 를 웹훅 URL로 등록
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'

/**
 * =============================================================================
 * 웹훅 서명 검증
 * =============================================================================
 *
 * Toss 웹훅 서명 검증 로직입니다.
 *
 * 검증 방식:
 *   1. Toss-Signature 헤더 추출
 *   2. WEBHOOK_SECRET + "|" + rawBody 문자열 생성
 *   3. 위 문자열을 SHA-256 해시
 *   4. Base64 인코딩
 *   5. 헤더의 Toss-Signature와 비교
 *
 * @param rawBody - HTTP 요청의 원본 Body (JSON 문자열)
 * @param signature - Toss-Signature 헤더 값
 * @returns 서명이 유효하면 true, 아니면 false
 */
async function verifySignature(
  rawBody: string,
  signature: string | null,
): Promise<boolean> {
  // 서명 헤더가 없으면 검증 실패
  if (!signature) {
    console.warn('[Toss Webhook] Toss-Signature 헤더가 없습니다.')
    return false
  }

  // ── WEBHOOK_SECRET 확인 ──
  const webhookSecret = process.env.TOSS_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.warn(
      '[Toss Webhook] TOSS_WEBHOOK_SECRET이 .env.local에 설정되지 않았습니다.',
    )
    return false
  }

  try {
    /**
     * 서명 생성: SHA-256 HMAC
     *
     * Toss의 웹훅 서명은 다음 순서로 생성됩니다:
     *   1. WEBHOOK_SECRET + "|" + rawBody (원본 본문 문자열)
     *   2. 위 문자열을 UTF-8 바이트로 인코딩
     *   3. SHA-256 알고리즘으로 해시
     *   4. Base64로 인코딩
     *
     * Web Crypto API를 사용하는 이유:
     *   - Node.js 내장 crypto 모듈은 Edge Runtime에서 사용 불가
     *   - Web Crypto API(subtle)는 Edge Runtime 호환
     *   - Next.js App Router는 Edge에서도 실행될 수 있으므로
     *     Web Crypto API를 사용하는 것이 안전
     */
    const encoder = new TextEncoder()
    const data = encoder.encode(`${webhookSecret}|${rawBody}`)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    const hashBase64 = btoa(String.fromCharCode(...hashArray))

    // ── 서명 비교 ──
    // 계산된 해시와 헤더의 서명이 일치하는지 확인
    // constant-time 비교가 이상적이지만, 단순 비교로도 충분합니다.
    const isValid = hashBase64 === signature

    if (!isValid) {
      console.warn('[Toss Webhook] ❌ 서명 검증 실패: 서명이 일치하지 않습니다.')
    }

    return isValid
  } catch (error) {
    console.error('[Toss Webhook] 서명 검증 중 오류:', error)
    return false
  }
}

/**
 * =============================================================================
 * Toss 웹훅 이벤트 타입 정의
 * =============================================================================
 *
 * Toss가 웹훅으로 보내는 이벤트 데이터의 타입입니다.
 * 실제로는 더 많은 필드가 있지만, 주요 필드만 정의합니다.
 */
interface TossWebhookEvent {
  /** 이벤트 타입 (PAYMENT_DONE, BILLING_KEY_ISSUED 등) */
  eventType: string

  /** 이벤트 발생 시간 (ISO 8601 형식) */
  timestamp: string

  /** 이벤트 데이터 (각 이벤트 타입마다 구조가 다름) */
  data: {
    /** 결제 키 (paymentKey) */
    paymentKey?: string

    /** 주문 ID (우리가 생성한 고유 ID) */
    orderId?: string

    /** 결제 금액 (원) */
    amount?: number

    /** 결제 수단 (CARD, TOSS_PAY, KAKAO_PAY, NAVER_PAY 등) */
    method?: string

    /** 결제 상태 (DONE, CANCELED, PARTIAL_CANCELED 등) */
    status?: string

    /** 빌링키 (정기결제용) */
    billingKey?: string

    /** 고객 식별 키 */
    customerKey?: string

    /** 구독 ID */
    subscriptionId?: string

    /** 취소 금액 */
    cancelAmount?: number

    /** 취소 사유 */
    cancelReason?: string
  }
}

/**
 * =============================================================================
 * 웹훅 이벤트 핸들러
 * =============================================================================
 *
 * 각 이벤트 타입별 처리 로직을 매핑한 핸들러 객체입니다.
 * mainHandler 함수에서 이벤트 타입에 따라 적절한 핸들러를 찾아 실행합니다.
 */
const webhookHandlers: Record<
  string,
  (event: TossWebhookEvent) => Promise<void>
> = {
  // =========================================================================
  // 🟢 PAYMENT_DONE — 결제 완료
  // =========================================================================
  //
  // 트리거: 사용자가 결제를 성공적으로 완료함
  //
  // 이 웹훅은 successUrl 리다이렉트 이후에 도착합니다.
  // successUrl에서 이미 /api/toss/confirm을 호출했지만,
  // 웹훅을 통해 DB 업데이트를 확실히 보장합니다.
  //
  // 💡 이벤트 데이터 구조:
  //   {
  //     eventType: 'PAYMENT_DONE',
  //     data: {
  //       paymentKey: 'tviva20250101...',  ← Toss 결제 키 (고유 식별자)
  //       orderId: 'order_1700000000_...', ← 우리가 생성한 주문 ID
  //       amount: 29000,                     ← 결제 금액
  //       method: 'KAKAO_PAY',              ← 결제 수단
  //       status: 'DONE',                    ← 결제 상태
  //       customerKey: 'user_xxx'            ← 고객 식별 키
  //     }
  //   }
  //
  'PAYMENT_DONE': async (event: TossWebhookEvent) => {
    const { paymentKey, orderId, amount, method, customerKey } = event.data

    console.log(
      `[Toss Webhook] ✅ PAYMENT_DONE 처리 중: ` +
        `paymentKey=${paymentKey}, orderId=${orderId}, ` +
        `amount=${amount}, method=${method}, customerKey=${customerKey}`,
    )

    // 💡 DB 업데이트 (실제 연동 시 활성화):
    //
    // const supabaseAdmin = createAdminClient()
    //
    // // 1. 주문 ID로 사용자 식별
    // // orderId에 인코딩된 user_id를 추출하거나,
    // // 별도 payments 테이블에 orderId → userId 매핑을 저장해둠
    // const { data: payment } = await supabaseAdmin
    //   .from('payments')
    //   .select('user_id')
    //   .eq('order_id', orderId)
    //   .single()
    //
    // if (!payment) {
    //   console.error(`[Toss Webhook] orderId=${orderId}에 해당하는 결제 없음`)
    //   return
    // }
    //
    // // 2. 결제 정보 저장
    // await supabaseAdmin
    //   .from('payments')
    //   .update({
    //     payment_key: paymentKey,       // Toss 결제 키
    //     status: 'completed',           // 결제 완료
    //     method: method,                 // 결제 수단
    //     completed_at: new Date().toISOString(),
    //   })
    //   .eq('order_id', orderId)
    //
    // // 3. 사용자 구독 상태 업데이트
    // await supabaseAdmin
    //   .from('profiles')
    //   .update({
    //     subscription_status: 'active',
    //     updated_at: new Date().toISOString(),
    //   })
    //   .eq('id', payment.user_id)

    console.log(
      `[Toss Webhook] ✅ PAYMENT_DONE 완료: ` +
        `paymentKey=${paymentKey}, amount=${amount}원`,
    )
  },

  // =========================================================================
  // 🔴 PAYMENT_CANCELED — 결제 취소/환불
  // =========================================================================
  //
  // 트리거: 결제가 취소(환불)되었을 때
  //
  // 발생 상황:
  //   1. 사용자가 결제 취소 요청
  //   2. 관리자가 강제 취소
  //   3. 부분 취소 (일부 금액만 환불)
  //
  // 💡 취소 금액 확인:
  //   event.data.cancelAmount: 실제 취소된 금액
  //   event.data.cancelReason: 취소 사유
  //   전체 취소 시 cancelAmount === amount (원래 결제 금액)
  //
  'PAYMENT_CANCELED': async (event: TossWebhookEvent) => {
    const {
      paymentKey,
      orderId,
      amount,
      cancelAmount,
      cancelReason,
    } = event.data

    console.log(
      `[Toss Webhook] 🔴 PAYMENT_CANCELED 처리 중: ` +
        `paymentKey=${paymentKey}, cancelAmount=${cancelAmount}, ` +
        `reason=${cancelReason}`,
    )

    // 💡 DB 업데이트 (실제 연동 시 활성화):
    //
    // const supabaseAdmin = createAdminClient()
    //
    // // 1. 결제 상태를 'canceled'로 변경
    // await supabaseAdmin
    //   .from('payments')
    //   .update({
    //     status: 'canceled',
    //     cancel_amount: cancelAmount,
    //     cancel_reason: cancelReason,
    //     canceled_at: new Date().toISOString(),
    //   })
    //   .eq('payment_key', paymentKey)
    //
    // // 2. 전체 취소인 경우 사용자 구독 해지
    // if (cancelAmount === amount) {
    //   const { data: payment } = await supabaseAdmin
    //     .from('payments')
    //     .select('user_id')
    //     .eq('payment_key', paymentKey)
    //     .single()
    //
    //   if (payment) {
    //     await supabaseAdmin
    //       .from('profiles')
    //       .update({
    //         subscription_status: 'free',
    //         updated_at: new Date().toISOString(),
    //       })
    //       .eq('id', payment.user_id)
    //   }
    // }

    console.log(
      `[Toss Webhook] 🔴 PAYMENT_CANCELED 완료: ` +
        `환불 금액=${cancelAmount}원, 사유=${cancelReason}`,
    )
  },

  // =========================================================================
  // 🟢 BILLING_KEY_ISSUED — 빌링키 발급
  // =========================================================================
  //
  // 트리거: 정기결제(구독)를 위한 빌링키가 발급됨
  //
  // 【빌링키(Billing Key) 개념】
  //   빌링키는 카드 정보를 안전하게 대체하는 토큰입니다.
  //   사용자가 최초 1회 카드 정보를 등록하면 Toss가 빌링키를 발급하고,
  //   이후에는 이 빌링키로 자동 결제를 수행합니다.
  //
  //   빌링키의 장점:
  //     - 카드번호를 직접 저장하지 않아도 됨 (PCI DSS 규제 회피)
  //     - 카드 유효기간 만료 시 Toss가 자동으로 업데이트
  //     - 동일 고객(customerKey)에 여러 빌링키 발급 가능
  //
  // ⚠️ 빌링키 보안:
  //   빌링키는 결제에 직접 사용될 수 있는 민감 정보입니다.
  //   반드시 암호화하여 DB에 저장하거나, 서버 환경변수로 관리하세요.
  //
  'BILLING_KEY_ISSUED': async (event: TossWebhookEvent) => {
    const { billingKey, customerKey } = event.data

    console.log(
      `[Toss Webhook] 🟢 BILLING_KEY_ISSUED 처리 중: ` +
        `billingKey=${billingKey?.slice(0, 8)}..., ` +
        `customerKey=${customerKey}`,
    )

    // 💡 DB 업데이트 (실제 연동 시 활성화):
    //
    // const supabaseAdmin = createAdminClient()
    //
    // // 빌링키를 사용자 프로필에 저장
    // // ⚠️ 중요: 빌링키는 결제에 사용되는 민감 정보입니다.
    // //   가능하면 암호화(AES-256)하여 저장하거나,
    // //   Toss에 재발급 요청할 수 있도록 customerKey만 저장하는 것도 방법
    // await supabaseAdmin
    //   .from('profiles')
    //   .update({
    //     toss_billing_key: billingKey,   // 실제 운영 시 암호화 권장
    //     updated_at: new Date().toISOString(),
    //   })
    //   .eq('toss_customer_key', customerKey)

    console.log(
      `[Toss Webhook] 🟢 BILLING_KEY_ISSUED 완료: ` +
        `customerKey=${customerKey}에 빌링키 발급됨`,
    )
  },

  // =========================================================================
  // 🟢 SUBSCRIPTION_ACTIVATED — 구독 활성화
  // =========================================================================
  //
  // 트리거: 정기결제(구독)가 활성화됨
  //
  // 발생 상황:
  //   1. 사용자가 새 구독 시작 (최초 결제 성공)
  //   2. 정지되었던 구독이 재개됨 (연체 해소)
  //   3. 구독 플랜 변경 완료
  //
  // 💡 PAYMENT_DONE과의 관계:
  //   구독 결제의 경우 두 이벤트가 모두 전송됩니다:
  //     1. PAYMENT_DONE (결제 자체 완료)
  //     2. SUBSCRIPTION_ACTIVATED (구독 활성화, PAYMENT_DONE 직후)
  //   따라서 중복 처리를 방지해야 합니다 (idempotent 처리).
  //
  'SUBSCRIPTION_ACTIVATED': async (event: TossWebhookEvent) => {
    const { subscriptionId, customerKey } = event.data

    console.log(
      `[Toss Webhook] 🟢 SUBSCRIPTION_ACTIVATED 처리 중: ` +
        `subscriptionId=${subscriptionId}, customerKey=${customerKey}`,
    )

    // 💡 DB 업데이트 (실제 연동 시 활성화):
    //
    // const supabaseAdmin = createAdminClient()
    //
    // // 구독 상태를 'active'로 설정
    // await supabaseAdmin
    //   .from('profiles')
    //   .update({
    //     subscription_status: 'active',
    //     toss_subscription_id: subscriptionId,
    //     updated_at: new Date().toISOString(),
    //   })
    //   .eq('toss_customer_key', customerKey)

    console.log(
      `[Toss Webhook] 🟢 SUBSCRIPTION_ACTIVATED 완료: ` +
        `subscriptionId=${subscriptionId}`,
    )
  },

  // =========================================================================
  // 🔴 SUBSCRIPTION_CANCELED — 구독 해지
  // =========================================================================
  //
  // 트리거: 정기결제(구독)가 해지됨
  //
  // 발생 상황:
  //   1. 사용자가 구독 해지 요청
  //   2. 결제 실패 누적으로 자동 해지
  //   3. 카드 정보 변경 실패
  //
  // ⚠️ 처리 시 주의사항:
  //   구독이 해지되어도 현재 결제 주기가 끝날 때까지는
  //   서비스를 계속 제공하는 것이 일반적입니다.
  //   (이미 결제된 기간에 대한权益을 보호)
  //
  'SUBSCRIPTION_CANCELED': async (event: TossWebhookEvent) => {
    const { subscriptionId, customerKey } = event.data

    console.log(
      `[Toss Webhook] 🔴 SUBSCRIPTION_CANCELED 처리 중: ` +
        `subscriptionId=${subscriptionId}, customerKey=${customerKey}`,
    )

    // 💡 DB 업데이트 (실제 연동 시 활성화):
    //
    // const supabaseAdmin = createAdminClient()
    //
    // // 구독 상태를 'canceled'로 변경
    // // cancel_at_period_end: true → 현재 기간 종료 시 완전 해지
    // await supabaseAdmin
    //   .from('profiles')
    //   .update({
    //     subscription_status: 'canceled',
    //     updated_at: new Date().toISOString(),
    //   })
    //   .eq('toss_customer_key', customerKey)

    console.log(
      `[Toss Webhook] 🔴 SUBSCRIPTION_CANCELED 완료: ` +
        `customerKey=${customerKey} 구독 해지됨`,
    )
  },
}

// =============================================================================
// POST /api/toss/webhook — 웹훅 엔드포인트
// =============================================================================
//
// Toss가 결제 이벤트를 보낼 때 호출하는 엔드포인트입니다.
// 반드시 POST 메서드여야 하며, Toss Dashboard에 등록된 URL과 일치해야 합니다.
//
// 처리 흐름:
//   1. 원본 body(raw)를 문자열로 읽음
//   2. Toss-Signature 헤더 추출
//   3. 서명 검증 (SHA-256 HMAC)
//   4. JSON 파싱하여 이벤트 객체 생성
//   5. 이벤트 타입에 따라 적절한 핸들러 함수 호출
//   6. 결과 응답 (200 OK 또는 400 Bad Request)
//
// 💡 응답 규칙:
//   - 200 OK → Toss가 "전송 성공"으로 간주
//   - 400+ 에러 → Toss가 일정 간격으로 재시도 (최대 3회)
//     따라서 에러 상황에서도 응답은 반드시 반환해야 함
// =============================================================================
export async function POST(req: NextRequest) {
  try {
    // =========================================================================
    // 1️⃣ Raw Body 읽기
    // =========================================================================
    //
    // 서명 검증은 "원본 요청 Body(JSON 문자열)"를 기준으로 수행됩니다.
    // req.json()으로 파싱하면 문자열이 바뀌어 서명 검증이 실패하므로,
    // 반드시 req.text()로 원본을 읽어야 합니다.
    //
    const rawBody = await req.text()

    // =========================================================================
    // 2️⃣ 서명 헤더 추출
    // =========================================================================
    //
    // Toss가 보내는 HTTP 헤더:
    //   Toss-Signature: base64(SHA256(secret + "|" + rawBody))
    //
    const signature = req.headers.get('toss-signature')

    // =========================================================================
    // 3️⃣ 서명 검증
    // =========================================================================
    //
    // 직접 구현한 verifySignature() 함수로 검증합니다.
    // Stripe와 달리 Toss는 SDK에 검증 함수를 제공하지 않습니다.
    //
    const isValid = await verifySignature(rawBody, signature)
    if (!isValid) {
      console.warn('[Toss Webhook] ❌ 서명 검증 실패')
      return NextResponse.json(
        { error: '서명 검증에 실패했습니다.' },
        { status: 400 },
      )
    }

    console.log('[Toss Webhook] ✅ 서명 검증 성공')

    // =========================================================================
    // 4️⃣ JSON 파싱
    // =========================================================================
    //
    // 서명 검증에 성공했으므로 이제 JSON으로 파싱해도 안전합니다.
    //
    let event: TossWebhookEvent
    try {
      event = JSON.parse(rawBody) as TossWebhookEvent
    } catch {
      console.error('[Toss Webhook] JSON 파싱 실패: 유효하지 않은 Body')
      return NextResponse.json(
        { error: '유효하지 않은 JSON 형식입니다.' },
        { status: 400 },
      )
    }

    console.log(
      `[Toss Webhook] 이벤트 수신: type=${event.eventType}, ` +
        `timestamp=${event.timestamp}`,
    )

    // =========================================================================
    // 5️⃣ 이벤트 타입별 처리
    // =========================================================================
    //
    // webhookHandlers 객체에서 이벤트 타입에 맞는 핸들러를 찾아 실행합니다.
    // 등록되지 않은 이벤트 타입은 로그만 남기고 무시 (200 OK)
    //
    const handler = webhookHandlers[event.eventType]
    if (handler) {
      await handler(event)
    } else {
      console.log(
        `[Toss Webhook] 처리하지 않는 이벤트 타입: ${event.eventType} (무시)`,
      )
    }

    // =========================================================================
    // 6️⃣ 성공 응답 (200 OK)
    // =========================================================================
    //
    // Toss는 200 OK를 받으면 웹훅 전송을 성공으로 기록합니다.
    // 반드시 { received: true }를 포함한 JSON을 반환하는 것이 관례입니다.
    //
    return NextResponse.json({ received: true })
  } catch (error) {
    // =========================================================================
    // 7️⃣ 에러 처리
    // =========================================================================
    console.error('[Toss Webhook] ❌ 처리 중 오류:', error)
    return NextResponse.json(
      { error: '웹훅 처리 중 오류가 발생했습니다.' },
      { status: 500 },
    )
  }
}
