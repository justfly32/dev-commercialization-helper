'use client'

/**
 * =============================================================================
 * 💳 TossPaymentWidget 컴포넌트 (components/TossPaymentWidget.tsx)
 * =============================================================================
 *
 * 🎯 이 컴포넌트의 역할:
 *   Toss Payments SDK(@tosspayments/tosspayments-sdk)를 로드하고,
 *   사용자가 결제 수단을 선택하고 결제를 진행할 수 있는 UI를 제공합니다.
 *
 * =============================================================================
 * 🧩 Toss Payments SDK 개요
 * =============================================================================
 *
 * Toss Payments는 국내 대표 PG(결제 대행) 서비스입니다.
 * 카카오페이, 네이버페이, 토스페이, 신용카드 등 다양한 결제 수단을
 * 하나의 SDK로 통합하여 제공합니다.
 *
 * 【SDK 로딩 과정 (loadTossPayments)】
 *   @tosspayments/tosspayments-sdk는 브라우저 환경에서 동작하는 SDK입니다.
 *
 *   1. loadTossPayments(clientKey) 호출
 *      - clientKey: 가맹점 식별 키 (API Docs에서 확인 가능)
 *      - 내부적으로 Toss SDK CDN에서 필요한 스크립트를 동적으로 로드
 *
 *   2. SDK 초기화 완료 후 TossPayments 인스턴스 반환
 *      - 이 인스턴스로 결제 객체 생성 및 결제 요청을 수행
 *
 *   3. tossPayments.payment({ customerKey }) 호출
 *      - customerKey: 고객 식별 키 (고유한 사용자 ID 사용)
 *      - Payment 객체 반환 (결제 UI 렌더링 및 요청 가능)
 *
 *   4. payment.renderPaymentMethods('#payment-methods', amount, options)
 *      - 결제 수단 UI를 지정한 DOM 요소에 렌더링
 *      - 네이버페이, 카카오페이, 신용카드, 토스페이 등
 *      - Toss가 자동으로 각 결제 수단의 UI를 그려줌
 *
 *   5. payment.requestPayment('주문명', { ... })
 *      - 사용자가 선택한 결제 수단으로 결제 요청 전송
 *      - 성공 시 successUrl로 리다이렉트됨
 *      - Toss가 지정한 callback URL로 결과 전달
 *
 * =============================================================================
 * 💳 각 결제 수단 설명
 * =============================================================================
 *
 * 【네이버페이 (Naver Pay)】
 *   - 네이버 계정으로 간편 결제
 *   - 네이버페이 포인트 적립 가능
 *   - 현금영수증 자동 발급
 *   - 장점: 사용자 신뢰도 높음, 네이버 쇼핑 연동
 *
 * 【카카오페이 (Kakao Pay)】
 *   - 카카오톡 기반 간편 결제
 *   - 카카오톡에서 비밀번호 6자리로 즉시 결제
 *   - 카카오머니 충전/송금 기능
 *   - 장점: 카카오톡 사용자에게 매우 편리, 결제 전환율 높음
 *
 * 【신용카드 (Credit Card)】
 *   - 일반 신용/체크카드 직접 입력
 *   - 일시불/할부 선택 가능
 *   - 국내 모든 카드사(Visa, Master, BC, 삼성, 현대, 롯데, 국민, 신한 등)
 *   - 장점: 별도 앱 설치 불필요
 *   - 단점: 카드번호/CVC/유효기간 직접 입력해야 함
 *
 * 【토스페이 (Toss Pay)】
 *   - 토스 앱 기반 간편 결제
 *   - 토스 앱에서 생체인증(지문/얼굴)으로 결제
 *   - 토스머니/계좌 연결
 *   - 장점: 가장 빠른 결제 경험, 보안성 높음
 *   - 단점: 토스 사용자만 가능
 *
 * =============================================================================
 * 📡 결제 흐름
 * =============================================================================
 *
 *   [프론트엔드]              [서버 API]               [Toss 서버]
 *       │                        │                        │
 *       ├── 1. SDK 로드 ────────→│                        │
 *       │   (loadTossPayments)   │                        │
 *       │                        │                        │
 *       ├── 2. 결제 수단 렌더링  │                        │
 *       │   (renderPaymentMethods)│                       │
 *       │                        │                        │
 *       ├── 3. 사용자가 결제 버튼 클릭                     │
 *       │                        │                        │
 *       ├── 4. requestPayment() ─┼───────────────────────→│
 *       │                        │                        │
 *       │                        │    ┌───────────────────┤
 *       │                        │    │ 5. 사용자가 Toss   │
 *       │                        │    │    앱/웹에서 결제   │
 *       │                        │    └───────────────────┤
 *       │                        │                        │
 *       │  ←── /api/toss/success ──┤  6. 결제 성공 콜백  │
 *       │                        │                        │
 *       │                        ├── 7. /api/toss/confirm │
 *       │                        │    (결제 승인 요청)    │
 *       │                        │                        │
 *       │    ←── /dashboard?success=1 ── 8. 리다이렉트   │
 */

import { useEffect, useState, useCallback } from 'react'
import { loadTossPayments, TossPayments } from '@tosspayments/tosspayments-sdk'

/**
 * Toss Payments 위젯 설정값
 *
 * 💡 NEXT_PUBLIC_TOSS_CLIENT_KEY:
 *   Toss Payments 가맹점 식별 키입니다.
 *   - 테스트: test_ck_... (실제 결제되지 않음)
 *   - 운영: live_ck_... (실제 결제됨)
 *   - .env.local에 저장하며, NEXT_PUBLIC_ 접두사로 클라이언트에 노출됨
 *
 * 💡 TOSS_CUSTOMER_KEY:
 *   고객 식별 키입니다. 일반적으로 사용자 이메일 또는 UUID를 사용합니다.
 *   같은 customer_key로 여러 번 결제해도 문제없지만,
 *   빌링키 발급 시에는 동일 customer_key가 같은 빌링키를 참조합니다.
 */
const TOSS_CLIENT_KEY = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? ''
const TOSS_CUSTOMER_KEY = process.env.NEXT_PUBLIC_TOSS_CUSTOMER_KEY ?? ''

/**
 * 결제 성공 시 리다이렉트될 URL
 * Toss가 결제 성공 후 GET 파라미터(paymentKey, orderId, amount)를 붙여서
 * 이 URL로 리다이렉트합니다.
 * 우리 서버의 /api/toss/success 라우트가 이 요청을 받아서 확인(confirm)합니다.
 */
const SUCCESS_URL = `${process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'}/api/toss/success`

/**
 * 결제 실패 시 리다이렉트될 URL
 * Toss가 error 코드와 메시지를 붙여서 리다이렉트합니다.
 */
const FAIL_URL = `${process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'}/pricing?error=`

/**
 * 결제 가능한 금액 목록 (원 단위)
 * 추후 서버에서 가격을 받아오는 방식으로 확장 가능합니다.
 */
const PRICE_OPTIONS = [
  { label: '프로 플랜 (월)', amount: 29000 },
  { label: '엔터프라이즈 (월)', amount: 99000 },
]

export default function TossPaymentWidget() {
  // ── 상태 관리 ──
  // tossPayments: Toss Payments SDK 인스턴스 (초기화 완료 후 저장)
  const [tossPayments, setTossPayments] = useState<TossPayments | null>(null)
  // payment: 결제 요청 객체 (tossPayments.payment() 호출로 생성)
  const [payment, setPayment] = useState<ReturnType<TossPayments['payment']> | null>(null)
  // loading: SDK 로딩 중이거나 결제 처리 중임을 표시
  const [loading, setLoading] = useState(true)
  // error: SDK 로딩 실패 또는 결제 실패 시 에러 메시지
  const [error, setError] = useState<string | null>(null)
  // selectedAmount: 사용자가 선택한 결제 금액 (기본값: 프로 플랜)
  const [selectedAmount, setSelectedAmount] = useState(PRICE_OPTIONS[0].amount)

  /**
   * =============================================================================
   * 1️⃣ Toss SDK 초기화
   * =============================================================================
   *
   * loadTossPayments(clientKey)가 하는 일:
   *
   *   1. @tosspayments/tosspayments-sdk SDK가 CDN에서 필요한 스크립트를 동적으로 로드
   *      - <script> 태그를 동적으로 생성하여 Toss 서버에서 JS 파일을 다운로드
   *      - 이 과정은 보통 1~3초 소요 (네트워크 상태에 따라 다름)
   *      - 한 번 로드되면 브라우저 캐시에 저장되어 재방문 시 빠름
   *
   *   2. clientKey 검증
   *      - test_ck_로 시작하면 테스트 환경
   *      - live_ck_로 시작하면 운영 환경
   *      - 유효하지 않은 키면 에러 반환
   *
   *   3. TossPayments 인스턴스 생성 및 반환
   *      - 이 인스턴스로 결제 수단 UI 렌더링, 결제 요청 수행
   *
   * 💡 customerKey:
   *   Toss가 고객을 식별하는 키입니다.
   *   - 동일 customerKey로 여러 번 결제하면 Toss가 자동으로 같은 고객으로 인식
   *   - 빌링키(정기결제) 사용 시 반드시 필요한 값
   *   - 고유한 값(예: userId, email)을 사용해야 다른 사용자와 충돌하지 않음
   *
   * 💡 왜 useEffect 안에서 초기화하나요?
   *   - SDK 초기화는 브라우저 환경에서만 가능 (클라이언트 전용)
   *   - Next.js SSR(Server Side Rendering)에서는 실행되면 안 됨
   *   - 'use client'로 선언해도 초기 렌더링은 서버에서 수행되므로
   *     useEffect 내에서 실행해야 브라우저에서만 동작함
   */
  useEffect(() => {
    // ── clientKey 누락 체크 ──
    // .env.local에 NEXT_PUBLIC_TOSS_CLIENT_KEY가 없으면 SDK 초기화 불가능
    if (!TOSS_CLIENT_KEY) {
      setError(
        'Toss Client Key가 설정되지 않았습니다. ' +
          '.env.local에 NEXT_PUBLIC_TOSS_CLIENT_KEY를 추가하세요.',
      )
      setLoading(false)
      return
    }

    // ── customerKey 누락 체크 ──
    const customerKey = TOSS_CUSTOMER_KEY || `anonymous_${Date.now()}`
    if (!TOSS_CUSTOMER_KEY) {
      console.warn(
        '[TossPaymentWidget] NEXT_PUBLIC_TOSS_CUSTOMER_KEY가 없어 임시 키를 사용합니다.',
      )
    }

    /**
     * SDK 초기화 실행
     *
     * loadTossPayments는 Promise를 반환하므로 await/then으로 처리합니다.
     * 성공하면 TossPayments 인스턴스를 반환합니다.
     *
     * ⚠️ 주의: loadTossPayments()는 clientKey만 필요합니다.
     * customerKey는 tossPayments.payment({ customerKey })를 호출할 때
     * 별도로 전달합니다.
     */
    loadTossPayments(TOSS_CLIENT_KEY)
      .then((toss) => {
        setTossPayments(toss)
        // tossPayments.payment()로 결제 객체 생성
        // customerKey는 여기서 전달됨
        const payInstance = toss.payment({ customerKey })
        setPayment(payInstance)
        setLoading(false)
      })
      .catch((err) => {
        console.error('[TossPaymentWidget] SDK 로드 실패:', err)
        setError(
          '결제 모듈을 불러오는 중 오류가 발생했습니다. ' +
            '잠시 후 다시 시도해주세요.',
        )
        setLoading(false)
      })
  }, [])

  /**
   * =============================================================================
   * 2️⃣ 결제 수단 UI 렌더링 (결제 금액 변경 시 재렌더링)
   * =============================================================================
   *
   * payment.renderPaymentMethods()가 하는 일:
   *
   *   1. #payment-methods 엘리먼트를 찾아서 내부에 결제 수단 UI를 생성
   *   2. 사용 가능한 결제 수단을 Toss가 자동으로 결정
   *      - 네이버페이, 카카오페이, 신용카드, 토스페이
   *      - 사용자 환경(브라우저, 앱 설치 여부)에 따라 표시되는 수단이 다름
   *   3. 각 결제 수단의 아이콘, 이름, 설명을 표시
   *   4. 사용자가 결제 수단을 선택하면 내부적으로 상태를 저장
   *
   * 💡 amount 변경 시:
   *   renderPaymentMethods()를 다시 호출해야 결제 금액이 업데이트됩니다.
   *   두 번째 인자로 전달한 { amount }가 바인딩되어 UI에 반영됩니다.
   */
  useEffect(() => {
    if (!payment) return

    // ── 결제 수단 렌더링 ──
    // 'AGREE' 옵션: 약관 동의 UI도 함께 표시 (필수)
    //   - Toss가 전자상거래법에 따른 필수 약관을 자동 생성
    //   - 결제 진행 전 동의를 받아야 함
    payment.renderPaymentMethods(
      '#payment-methods',
      { amount: selectedAmount },
      { variantKey: 'DEFAULT' },
    )

    // ── 약관 동의 UI 렌더링 ──
    // 결제 진행 전 필수 약관(개인정보 수집/이용, 결제대행 등) 동의 UI를 표시
    payment.renderAgreement('#agreement')
  }, [payment, selectedAmount])

  /**
   * =============================================================================
   * 3️⃣ 결제 요청 처리
   * =============================================================================
   *
   * handlePayment 함수가 하는 일:
   *
   *   1. orderId 생성
   *      - 고유한 주문 ID (중복되지 않아야 함)
   *      - 일반적으로 'order_' + UUID 또는 타임스탬프 조합
   *      - Toss가 이 ID로 중복 결제를 방지함
   *
   *   2. payment.requestPayment() 호출
   *      - 사용자가 선택한 결제 수단으로 결제 요청
   *      - 성공: Toss가 successUrl로 리다이렉트
   *        → successUrl = /api/toss/success
   *        → 이 라우트가 Toss의 결제를 confirm(승인)하고
   *          /dashboard?success=1로 최종 리다이렉트
   *      - 실패: Toss가 failUrl로 리다이렉트
   *        → failUrl = /pricing?error=에러메시지
   *
   * 💡 Stripe Checkout과의 차이점:
   *   - Stripe: 프론트엔드에서 Checkout URL 생성 → 사용자를 Stripe 페이지로 이동
   *   - Toss: 프론트엔드에서 결제 요청(requestPayment) → Toss 팝업/리다이렉트
   *   - Toss는 결제 완료 후 다시 successUrl로 돌아옴 (in-page 결제 흐름)
   */
  const handlePayment = useCallback(async () => {
    if (!payment) return

    try {
      setLoading(true)
      setError(null)

      // ── 고유 주문 ID 생성 ──
      // 중복 방지를 위해 타임스탬프 + 난수 조합
      // 프로덕션에서는 UUID 라이브러리(예: nanoid, uuid) 사용 권장
      const orderId = `order_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`

      // ── 결제 요청 (이 시점에 Toss 팝업/리다이렉트 발생) ──
      // payment.requestPayment()를 호출하면:
      //   1. Toss SDK가 선택된 결제 수단에 따라 적절한 결제 창을 띄움
      //      - 카카오페이: 카카오톡 앱 또는 인앱 브라우저
      //      - 네이버페이: 네이버페이 결제 창
      //      - 토스페이: 토스 앱 (모바일) 또는 QR (PC)
      //      - 신용카드: Toss가 제공하는 카드 결제 폼
      //   2. 사용자가 결제를 완료하거나 취소
      //   3. 결제 성공 시 successUrl로 리다이렉트
      //      - GET 파라미터에 paymentKey, orderId, amount가 포함됨
      //      - 예: /api/toss/success?paymentKey=tviva...&orderId=order_...&amount=29000
      //   4. 결제 실패 시 failUrl로 리다이렉트
      //      - GET 파라미터에 code, message가 포함됨
      //      - 예: /pricing?error=사용자가+결제를+취소했습니다
      //
      // ⚠️ 주의:
      //   requestPayment() 호출 후에는 JavaScript 실행이 중단되고
      //   Toss 결제 창으로 전환됩니다.
      //   따라서 finally 블록의 setLoading(false)는 실행되지 않을 수 있습니다.
      //   (결제 완료 후 리다이렉트되므로 의미 없음)
      await payment.requestPayment({
        orderId,
        orderName: `개발 상품화 도우미 ${
          selectedAmount === 29000 ? '프로' : '엔터프라이즈'
        } 플랜`,
        customerName: '사용자', // 실제 사용자 이름으로 대체
        customerEmail: '', // 실제 사용자 이메일로 대체
        successUrl: SUCCESS_URL,
        failUrl: `${FAIL_URL}${encodeURIComponent('결제가 취소되었습니다.')}`,
      })
    } catch (err) {
      console.error('[TossPaymentWidget] 결제 요청 실패:', err)
      setError(
        err instanceof Error
          ? err.message
          : '결제 요청 중 오류가 발생했습니다.',
      )
      setLoading(false)
    }
  }, [payment, selectedAmount])

  /**
   * =============================================================================
   * 렌더링
   * =============================================================================
   *
   * 컴포넌트의 UI 구성:
   *   1. 로딩 중: 스피너 또는 로딩 메시지
   *   2. 에러 발생: 에러 메시지와 재시도 버튼
   *   3. 정상: 금액 선택 UI + 결제 수단 영역 + 결제 버튼
   */
  return (
    <div
      style={{
        maxWidth: '480px',
        margin: '0 auto',
        padding: '1.5rem',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      {/* ── 제목 ── */}
      <h2
        style={{
          fontSize: '1.25rem',
          fontWeight: 600,
          marginBottom: '1rem',
        }}
      >
        💳 Toss Payments 결제
      </h2>

      {/* ── 로딩 상태 ── */}
      {loading && (
        <p style={{ color: '#6b7280', textAlign: 'center', padding: '2rem' }}>
          결제 모듈을 불러오는 중...
        </p>
      )}

      {/* ── 에러 상태 ── */}
      {error && (
        <div
          style={{
            backgroundColor: '#fef2f2',
            color: '#b91c1c',
            padding: '1rem',
            borderRadius: '8px',
            marginBottom: '1rem',
            fontSize: '0.875rem',
          }}
        >
          <p style={{ fontWeight: 600, marginBottom: '0.25rem' }}>❌ 오류</p>
          <p>{error}</p>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '0.5rem',
              padding: '0.5rem 1rem',
              backgroundColor: '#b91c1c',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.875rem',
            }}
          >
            다시 시도
          </button>
        </div>
      )}

      {/* ── 금액 선택 ── */}
      {!loading && !error && (
        <>
          <div style={{ marginBottom: '1.5rem' }}>
            <label
              style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: 500,
                marginBottom: '0.5rem',
                color: '#374151',
              }}
            >
              결제 금액 선택
            </label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {PRICE_OPTIONS.map((option) => (
                <button
                  key={option.amount}
                  onClick={() => setSelectedAmount(option.amount)}
                  style={{
                    flex: 1,
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border:
                      selectedAmount === option.amount
                        ? '2px solid #2563eb'
                        : '2px solid #e5e7eb',
                    backgroundColor:
                      selectedAmount === option.amount ? '#eff6ff' : 'white',
                    color:
                      selectedAmount === option.amount ? '#2563eb' : '#374151',
                    cursor: 'pointer',
                    fontWeight: selectedAmount === option.amount ? 600 : 400,
                    fontSize: '0.875rem',
                    transition: 'all 0.15s',
                  }}
                >
                  {option.label}
                  <br />
                  <span style={{ fontSize: '1rem', fontWeight: 700 }}>
                    ₩{option.amount.toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* ── 결제 수단 UI ──
           *
           * Toss SDK가 이 div 안에 결제 수단 목록을 자동으로 렌더링합니다.
           * 아래 아이콘과 설명이 표시됩니다:
           *
           *   [카카오페이 아이콘]  [네이버페이 아이콘]  [토스페이 아이콘]
           *   카카오페이            네이버페이            토스페이
           *   카카오톡 간편결제     네이버 간편결제       토스 간편결제
           *
           *   [신용카드 아이콘]
           *   신용카드
           *   카드번호 직접 입력
           *
           * 각 결제 수단을 클릭하면 선택 상태가 되며,
           * 선택된 수단으로 결제 요청이 진행됩니다.
           */}
          <div
            id="payment-methods"
            style={{
              marginBottom: '1.5rem',
              minHeight: '200px',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              padding: '1rem',
            }}
          />

          {/* ── 약관 동의 UI ──
           *
           * Toss SDK가 이 div 안에 필수 약관 동의 UI를 자동 렌더링합니다.
           * 전자상거래법에 따라 아래 약관 동의가 필요합니다:
           *   - 개인정보 수집 및 이용 동의 (필수)
           *   - 결제대행 서비스 이용약관 동의 (필수)
           *   - 할부 구매 시 할부 서비스 이용약관 (해당 시)
           */}
          <div
            id="agreement"
            style={{
              marginBottom: '1.5rem',
              minHeight: '50px',
            }}
          />

          {/* ── 결제 버튼 ── */}
          <button
            onClick={handlePayment}
            disabled={loading}
            style={{
              width: '100%',
              padding: '0.875rem',
              backgroundColor: loading ? '#93c5fd' : '#2563eb',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '1rem',
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'background-color 0.15s',
            }}
            onMouseOver={(e) => {
              if (!loading) e.currentTarget.style.backgroundColor = '#1d4ed8'
            }}
            onMouseOut={(e) => {
              if (!loading) e.currentTarget.style.backgroundColor = '#2563eb'
            }}
          >
            {loading
              ? '처리 중...'
              : `₩${selectedAmount.toLocaleString()} 결제하기`}
          </button>

          {/* ── 안내 문구 ── */}
          <p
            style={{
              marginTop: '0.75rem',
              fontSize: '0.75rem',
              color: '#9ca3af',
              textAlign: 'center',
            }}
          >
            ⚡ Toss Payments는 다양한 결제 수단을 지원합니다.
            <br />
            결제는 SSL 암호화되어 안전하게 처리됩니다.
          </p>
        </>
      )}
    </div>
  )
}
