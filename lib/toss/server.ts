// =============================================================================
// 🏓 Toss Payments 서버 인스턴스
// =============================================================================
//
// 【이 파일의 역할】
// Toss Payments API와 통신하는 함수들을 제공합니다.
// 서버 측(API Route, Server Component, Server Action)에서만 사용해야 하며,
// 클라이언트 컴포넌트에서 import하면 안 됩니다 (Secret Key가 노출됨).
//
// 【Toss Payments API 흐름】
// Toss Payments의 일반적인 결제 흐름은 아래와 같습니다:
//
//   1. 클라이언트 → Toss Payments SDK (결제 요청)
//      ┌──────────┐         ┌──────────────┐
//      │  사용자   │────────→│  Toss SDK    │
//      │  브라우저 │         │  (결제창)     │
//      └──────────┘         └──────┬───────┘
//                                  │ success 콜백
//                                  ↓
//   2. 클라이언트 → 우리 서버 (결제 승인 요청)
//      ┌──────────┐         ┌──────────────┐
//      │  사용자   │────────→│  우리 서버    │
//      │  브라우저 │         │  /api/toss/  │
//      └──────────┘         │  confirm     │
//                            └──────┬───────┘
//                                   │ POST /v1/payments/confirm
//                                   ↓
//   3. 우리 서버 → Toss API (결제 승인)
//      ┌──────────────┐         ┌──────────────┐
//      │  우리 서버    │────────→│  Toss API    │
//      │  (이 파일)   │  Basic  │  Server      │
//      └──────────────┘  Auth   └──────────────┘
//
//   Toss SDK는 "결제 요청"까지만 합니다. 실제로 돈이 이동하는 "결제 승인"은
//   반드시 우리 서버에서 호출해야 합니다. (중간에 변조 방지)
//
// 【Basic Auth 방식】
// Toss Payments API는 HTTP Basic Authentication을 사용합니다.
//
//   Authorization: Basic base64(secretKey + ':')
//
//   - secretKey: Toss Payments Dashboard에서 발급받은 시크릿 키
//     (test_sk_... / live_sk_...)
//   - secretKey 뒤에 콜론(':')을 붙이고 base64 인코딩합니다.
//   - "test_sk_xxx:" → base64 → "dGVzdF9za18..."
//
//   Stripe는 Bearer Token 방식이지만, Toss는 Basic Auth 방식을 사용한다는 점이
//   다릅니다. Basic Auth는 "ID:Password" 형태를 base64로 인코딩하는 표준 방식입니다.
//
// 【paymentKey / customerKey / orderId 차이】
//
//   ┌─────────────┬────────────────────────────────────────────────┐
//   │ paymentKey  │ 각 결제 건을 식별하는 고유 키                 │
//   │             │ Toss SDK success 콜백으로 받음                │
//   │             │ 예: "pv_20250628_abc123def456"               │
//   │             │ 용도: 결제 승인, 결제 조회, 결제 취소         │
//   ├─────────────┼────────────────────────────────────────────────┤
//   │ customerKey │ 사용자(고객)를 식별하는 고유 키              │
//   │             │ 우리 서버에서 생성, Toss에 전달               │
//   │             │ 예: "cus_abc123"                             │
//   │             │ 용도: 빌링키 발급, 정기결제                   │
//   ├─────────────┼────────────────────────────────────────────────┤
//   │ orderId     │ 우리 서버의 주문/거래를 식별하는 ID          │
//   │             │ 우리 서버에서 생성, Toss에 전달               │
//   │             │ 예: "order_20250628_001"                     │
//   │             │ 용도: 결제 승인 시 중복 방지, 정산 매칭       │
//   └─────────────┴────────────────────────────────────────────────┘
//
//   간단히 말하면:
//   - paymentKey  = "이번 결제 건"의 ID (Toss가 생성)
//   - customerKey = "이 사용자"의 ID (우리가 생성)
//   - orderId     = "이 주문"의 ID (우리가 생성, 멱등성 키)
//
// =============================================================================

// =============================================================================
// Toss Payments API 기본 설정
// =============================================================================

/**
 * Toss Payments API 기본 URL
 *
 * 프로덕션: https://api.tosspayments.com
 * 테스트: 동일 (Secret Key로 구분합니다)
 *
 * @see https://docs.tosspayments.com/reference — Toss Payments API 레퍼런스
 */
const TOSS_API_BASE_URL = 'https://api.tosspayments.com';

/**
 * Toss Payments API 응답 타입
 *
 * Toss API의 성공 응답 구조입니다.
 * 실패 시에는 code와 message 필드가 있는 에러 객체가 반환됩니다.
 */
export interface TossPaymentResponse {
  /** 결제 키 (Toss가 생성하는 고유 결제 식별자) */
  paymentKey: string;
  /** 주문 ID (우리가 생성한 중복 방지 키) */
  orderId: string;
  /** 결제 상태 (READY, IN_PROGRESS, DONE, CANCELED, PARTIAL_CANCELED, ABORTED, EXPIRED) */
  status: string;
  /** 결제 총액 (원화, 최소 100원) */
  totalAmount: number;
  /** 취소 가능한 잔액 */
  balanceAmount: number;
  /** 결제 수단 (카드, 가상계좌, 계좌이체 등) */
  method?: string;
  /** 결제 일시 (ISO 8601) */
  approvedAt?: string;
  /** 결제 요청 일시 (ISO 8601) */
  requestedAt?: string;
  /** 실패 정보 (실패한 경우만) */
  failure?: {
    code: string;
    message: string;
  };
  /** 카드 정보 (카드 결제인 경우만) */
  card?: {
    company: string;
    number: string;
    installmentPlanMonths: number;
    approveNo: string;
    useCardPoint: boolean;
    cardType: string;
    ownerType: string;
    acquireStatus: string;
    receiptUrl: string;
  };
  /** 현금 영수증 정보 */
  cashReceipt?: {
    type: string;
    receiptUrl: string;
    amount: number;
    taxFreeAmount: number;
  };
  /** 간편결제 정보 */
  easyPay?: {
    provider: string;
    amount: number;
    discountAmount: number;
  };
  /** 결제창 URL (결제창 호출 방식에서 사용) */
  checkout?: {
    url: string;
  };
  /** 가상계좌 정보 (가상계좌 결제인 경우만) */
  virtualAccount?: {
    accountNumber: string;
    bank: string;
    customerName: string;
    dueDate: string;
    refundStatus: string;
  };
  /** 계좌이체 정보 */
  transfer?: {
    bank: string;
    accountNumber: string;
  };
  /** 모바일 정보 (휴대폰 결제인 경우만) */
  mobilePhone?: {
    carrier: string;
    customerMobilePhone: string;
  };
  /** 문화비 지출 여부 */
  cultureExpense: boolean;
  /** 영수증 URL */
  receiptUrl?: string;
  /** 통화 (기본: KRW) */
  currency: string;
  /** 총 공급가액 */
  suppliedAmount?: number;
  /** 총 부가세 */
  vat?: number;
  /** 할인 금액 */
  discountAmount?: number;
  /** 면세 금액 */
  taxFreeAmount: number;
  /** 상품 주문 정보 */
  orderName: string;
  /** 결제사 승인 상태 */
  approveNo?: string;
  /** 발행된 영수증 정보 */
  receipts?: Array<{
    url: string;
    type: string;
  }>;
}

/**
 * Toss Payments API 에러 응답 타입
 */
export interface TossErrorResponse {
  code: string;
  message: string;
}

/**
 * 빌링키 응답 타입
 *
 * Toss Payments의 빌링(자동결제) API 응답 구조입니다.
 * billingKey를 발급받으면 이후에는 이 키로 반복 결제를 할 수 있습니다.
 */
export interface TossBillingResponse {
  /** 빌링키 (정기결제에 사용할 고유 키) */
  billingKey: string;
  /** 고객 키 (우리가 생성한 사용자 식별자) */
  customerKey: string;
  /** 카드 정보 */
  card: {
    company: string;
    number: string;
    installmentPlanMonths: number;
    isOwner: boolean;
    ownerType: string;
    acquireStatus: string;
    useCardPoint: boolean;
  };
  /** 발급 일시 */
  authenticatedAt: string;
  /** 발급 방법 */
  method: string;
}

// =============================================================================
// Basic Auth 헤더 생성
// =============================================================================

/**
 * Toss Payments API 호출에 사용할 Authorization 헤더를 생성합니다.
 *
 * Toss Payments는 HTTP Basic Authentication을 사용합니다.
 * 형식: Authorization: Basic base64(secretKey + ':')
 *
 * @returns {string} "Basic {base64_encoded_string}" 형식의 Authorization 헤더 값
 *
 * @example
 * ```ts
 * const authHeader = getAuthorizationHeader();
 * // 결과: "Basic dGVzdF9za19F...="
 * ```
 */
function getAuthorizationHeader(): string {
  const secretKey = process.env.TOSS_SECRET_KEY;
  if (!secretKey) {
    throw new Error(
      '❌ TOSS_SECRET_KEY가 .env.local에 설정되지 않았습니다.\n' +
        '  Toss Payments Dashboard에서 Secret Key를 복사해서 .env.local에 추가하세요.\n' +
        '  테스트: test_sk_... / 프로덕션: live_sk_...',
    );
  }

  // Basic Auth: base64(secretKey + ':')
  const encoded = Buffer.from(`${secretKey}:`).toString('base64');
  return `Basic ${encoded}`;
}

/**
 * Toss API 호출 시 공통 헤더
 */
function getCommonHeaders(): Record<string, string> {
  return {
    Authorization: getAuthorizationHeader(),
    'Content-Type': 'application/json',
  };
}

// =============================================================================
// Toss Payments API 함수
// =============================================================================

/**
 * 결제 승인 (Payment Confirm)
 *
 * POST https://api.tosspayments.com/v1/payments/confirm
 *
 * 【이 함수의 역할】
 * Toss SDK로 결제 요청을 완료한 후, 우리 서버에서 최종적으로 결제를 승인하는 API입니다.
 * 이 함수가 호출되어야 실제로 돈이 이동합니다.
 *
 * 【호출 흐름】
 *   1. 프론트엔드: Toss SDK로 결제 요청 → success 콜백에 paymentKey 도착
 *   2. 프론트엔드: 우리 서버(/api/toss/confirm)로 { paymentKey, orderId, amount } 전송
 *   3. 우리 서버: 이 함수(paymentConfirm) 호출 → Toss API로 결제 승인
 *   4. Toss API: 승인 완료 → paymentKey로 결제 내역 조회 가능
 *
 * 【paymentKey vs orderId】
 *   - paymentKey: Toss가 생성한 결제 건 식별자 (SDK success 콜백에서 받음)
 *   - orderId: 우리 서버에서 생성한 주문 식별자 (멱등성 키 역할)
 *
 *   같은 orderId로 여러 번 호출해도 한 번만 결제됩니다. (중복 결제 방지)
 *
 * @param orderId  - 우리 서버에서 생성한 주문 식별자 (중복 결제 방지)
 * @param amount   - 결제 금액 (원화, 클라이언트가 보낸 금액을 다시 검증해야 안전)
 * @param paymentKey - Toss SDK success 콜백에서 받은 결제 키
 *
 * @returns 결제 승인 결과 (성공 시 paymentKey, orderId, status, totalAmount 등)
 *
 * @throws 응답이 OK가 아니면(에러) TossErrorResponse를 포함한 Error
 *
 * @example
 * ```ts
 * const result = await paymentConfirm('order_001', 50000, 'pv_abc123');
 * console.log(result.status); // 'DONE'
 * ```
 */
export async function paymentConfirm(
  orderId: string,
  amount: number,
  paymentKey: string,
): Promise<TossPaymentResponse> {
  const response = await fetch(
    `${TOSS_API_BASE_URL}/v1/payments/confirm`,
    {
      method: 'POST',
      headers: getCommonHeaders(),
      body: JSON.stringify({
        orderId,
        amount,
        paymentKey,
      }),
    },
  );

  if (!response.ok) {
    const errorBody = (await response.json()) as TossErrorResponse;
    throw new Error(
      `[Toss] 결제 승인 실패: ${errorBody.code} - ${errorBody.message}`,
    );
  }

  return response.json() as Promise<TossPaymentResponse>;
}

/**
 * 빌링키 발급 (Billing Key Issuance)
 *
 * POST https://api.tosspayments.com/v1/billing/authorizations/issue
 *
 * 【빌링키(Billing Key)란?】
 *   사용자가 매번 카드 정보를 입력하지 않아도 자동으로 결제할 수 있게 해주는 키입니다.
 *   즉, "카드 정보를 안전하게 저장해두고 → 나중에 키만으로 결제"할 수 있습니다.
 *
 *   Stripe의 PaymentMethod(ID)와 유사한 개념입니다.
 *   Stripe: PaymentMethod ID 저장 → payment_intents 생성 시 재사용
 *   Toss:  billingKey 저장 → POST /v1/billing/{billingKey} 로 결제
 *
 * 【빌링키 발급 흐름】
 *   1. 프론트엔드: Toss SDK로 인증 요청 (카드 정보 입력)
 *   2. Toss SDK: success 콜백 → authKey (1회용 인증키) 반환
 *   3. 프론트엔드: 우리 서버로 { customerKey, authKey } 전송
 *   4. 우리 서버: 이 함수(getBillingKey) 호출 → Toss API로 billingKey 발급
 *   5. billingKey를 DB에 저장 → 이후 정기결제에 사용
 *
 * 【customerKey vs authKey】
 *   - customerKey: 사용자 식별자 (우리가 생성, "cus_xxx" 형태, 영구적)
 *   - authKey: 1회용 인증키 (Toss SDK가 생성, 1회만 사용 가능, 수명 1시간)
 *
 * @param customerKey - 사용자 식별자 (우리 서버에서 생성, UUID나 userId 기반)
 * @param authKey     - 1회용 인증키 (Toss SDK success 콜백에서 받음, 1시간 유효)
 *
 * @returns 빌링키 발급 결과 (billingKey, customerKey, card 정보 등)
 *
 * @throws 응답이 OK가 아니면(에러) TossErrorResponse를 포함한 Error
 *
 * @example
 * ```ts
 * const result = await getBillingKey('cus_abc123', 'auth_xyz789');
 * console.log(result.billingKey); // 'billing_...'
 * // → 이후 DB에 billingKey 저장
 * ```
 */
export async function getBillingKey(
  customerKey: string,
  authKey: string,
): Promise<TossBillingResponse> {
  const response = await fetch(
    `${TOSS_API_BASE_URL}/v1/billing/authorizations/issue`,
    {
      method: 'POST',
      headers: getCommonHeaders(),
      body: JSON.stringify({
        customerKey,
        authKey,
      }),
    },
  );

  if (!response.ok) {
    const errorBody = (await response.json()) as TossErrorResponse;
    throw new Error(
      `[Toss] 빌링키 발급 실패: ${errorBody.code} - ${errorBody.message}`,
    );
  }

  return response.json() as Promise<TossBillingResponse>;
}

/**
 * 결제 조회 (Payment Inquiry)
 *
 * GET https://api.tosspayments.com/v1/payments/{paymentKey}
 *
 * 【이 함수의 역할】
 * 특정 결제 건의 상세 정보를 조회합니다.
 * paymentKey로 해당 결제의 상태, 금액, 결제 수단 등을 확인할 수 있습니다.
 *
 * 주로 아래 상황에서 사용합니다:
 *   - 결제 내역 페이지에서 사용자에게 결제 정보 표시
 *   - 결제 상태 확인 (DONE / CANCELED / PARTIAL_CANCELED 등)
 *   - 정산/회계 검증
 *
 * @param paymentKey - 조회할 결제의 paymentKey
 *
 * @returns 결제 상세 정보
 *
 * @example
 * ```ts
 * const payment = await getPayment('pv_abc123');
 * console.log(payment.status); // 'DONE'
 * console.log(payment.totalAmount); // 50000
 * ```
 */
export async function getPayment(
  paymentKey: string,
): Promise<TossPaymentResponse> {
  const response = await fetch(
    `${TOSS_API_BASE_URL}/v1/payments/${paymentKey}`,
    {
      method: 'GET',
      headers: {
        Authorization: getAuthorizationHeader(),
      },
    },
  );

  if (!response.ok) {
    const errorBody = (await response.json()) as TossErrorResponse;
    throw new Error(
      `[Toss] 결제 조회 실패: ${errorBody.code} - ${errorBody.message}`,
    );
  }

  return response.json() as Promise<TossPaymentResponse>;
}

/**
 * 결제 취소 (Payment Cancellation)
 *
 * POST https://api.tosspayments.com/v1/payments/{paymentKey}/cancel
 *
 * 【이 함수의 역할】
 * 이미 승인된 결제를 취소(환불)합니다.
 * 전체 취소와 부분 취소가 모두 가능합니다.
 *
 * 【취소 가능 조건】
 *   - 결제 상태가 DONE이어야 함 (승인 완료된 결제만 취소 가능)
 *   - balanceAmount(취소 가능 잔액) > 0이어야 함
 *   - 결제 수단에 따라 취소 가능 기간이 다름 (보통 카드는 5년)
 *
 * 【부분 취소】
 *   cancelAmount를 지정하면 부분 취소가 가능합니다.
 *   생략하면 전액 취소됩니다.
 *
 * @param paymentKey - 취소할 결제의 paymentKey
 * @param reason     - 취소 사유 (예: "사용자 요청", "상품 품절", "서비스 종료")
 * @param cancelAmount - 취소 금액 (생략 시 전액 취소, 부분 취소 시에만 지정)
 *
 * @returns 결제 취소 결과 (status가 'CANCELED' 또는 'PARTIAL_CANCELED'로 변경)
 *
 * @example
 * ```ts
 * // 전액 취소
 * await cancelPayment('pv_abc123', '사용자 요청에 의한 환불');
 *
 * // 부분 취소 (10,000원만 취소)
 * await cancelPayment('pv_abc123', '부분 환불', 10000);
 * ```
 */
export async function cancelPayment(
  paymentKey: string,
  reason: string,
  cancelAmount?: number,
): Promise<TossPaymentResponse> {
  const body: Record<string, unknown> = { reason };

  if (cancelAmount !== undefined) {
    body.cancelAmount = cancelAmount;
  }

  const response = await fetch(
    `${TOSS_API_BASE_URL}/v1/payments/${paymentKey}/cancel`,
    {
      method: 'POST',
      headers: getCommonHeaders(),
      body: JSON.stringify(body),
    },
  );

  if (!response.ok) {
    const errorBody = (await response.json()) as TossErrorResponse;
    throw new Error(
      `[Toss] 결제 취소 실패: ${errorBody.code} - ${errorBody.message}`,
    );
  }

  return response.json() as Promise<TossPaymentResponse>;
}
