// =============================================================================
// 🏦 Stripe 서버 인스턴스
// =============================================================================
//
// 【이 파일의 역할】
// Stripe API와 통신하는 싱글톤 Stripe 객체를 생성/내보냅니다.
// 서버 측(API Route, Server Component, Server Action)에서만 사용해야 하며,
// 클라이언트 컴포넌트에서 import하면 안 됩니다 (Secret Key가 노출됨).
//
// 【apiVersion: '2025-07-30.basil'】
// Stripe API 버전을 고정하는 옵션입니다.
// - Stripe은 API 버전이 자주 올라가며, 필드 이름이나 응답 구조가 바뀔 수 있습니다.
// - 버전을 고정하지 않으면 Stripe이 새 API를 배포할 때 예상치 못한 오류가 발생할 수 있습니다.
// - 'basil'은 Stripe의 내부 코드명입니다. 최신 안정 버전을 가리킵니다.
// - 프로덕션에서는 반드시 특정 날짜 버전(예: '2025-07-30')으로 고정하세요.
//
// 【STRIPE_SECRET_KEY의 사용처】
// - Secret Key(sk_test_xxx / sk_live_xxx)는 Stripe의 서버 측 API 키입니다.
// - 결제 생성, 구독 관리, 환불, 고객 조회 등 모든 Stripe 작업에 사용됩니다.
// - .env.local에 저장되며, 클라이언트에 절대 노출되지 않아야 합니다.
// - 테스트 환경에서는 'sk_test_...', 프로덕션에서는 'sk_live_...'를 사용합니다.
// =============================================================================

import Stripe from 'stripe';

/**
 * Stripe API 인스턴스
 *
 * Stripe SDK의 생성자는 Secret Key와 옵션 객체를 받습니다.
 * 생성된 인스턴스는 아래처럼 서버의 모든 Stripe 작업에 재사용됩니다:
 *
 *   const stripe = getStripe();
 *   const session = await stripe.checkout.sessions.create({ ... });
 *   const customer = await stripe.customers.create({ ... });
 *
 * @see https://docs.stripe.com/api — Stripe API 레퍼런스
 */
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  /**
   * API 버전 고정
   *
   * 'YYYY-MM-DD' 형식의 날짜가 Stripe API의 스냅샷 버전입니다.
   * 'basil'은 최신 안정 릴리즈의 코드명으로, 새 버전이 나오면 자동으로 따라갑니다.
   *
   * 💡 권장: 프로덕션에서는 '2025-07-30' 같은 특정 날짜로 고정하세요.
   *   그러면 Stripe 업데이트와 관계없이 일관된 동작을 보장받을 수 있습니다.
   */
  apiVersion: '2025-07-30.basil',

  /**
   * Node.js 환경에서 HTTP 요청에 사용할 프로토콜
   * (기본값: http). 변경할 일은 거의 없습니다.
   */
  httpClient: Stripe.createFetchHttpClient(),
});

/**
 * Stripe의 Price ID를 환경별로 안전하게 가져오는 헬퍼 함수
 *
 * Price ID는 Stripe Dashboard > Products > [상품]에서 확인할 수 있습니다.
 * .env.local에 정의된 값을 그대로 반환합니다.
 */
export function getPriceId(): string {
  const priceId = process.env.STRIPE_PRICE_PRO_MONTHLY;
  if (!priceId) {
    throw new Error(
      '❌ STRIPE_PRICE_PRO_MONTHLY가 .env.local에 설정되지 않았습니다.\n' +
        '  Stripe Dashboard에서 Price ID를 복사해서 .env.local에 추가하세요.',
    );
  }
  return priceId;
}
