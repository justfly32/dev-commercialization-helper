import Link from 'next/link'
import SubscribeButton from '@/components/SubscribeButton'
import TossPaymentWidget from '@/components/TossPaymentWidget'

/**
 * =============================================================================
 * 가격 페이지 (app/pricing/page.tsx)
 * =============================================================================
 *
 * 🎯 이 파일의 역할:
 *   서비스의 구독 요금제를 소개하는 페이지입니다.
 *   사용자가 요금제를 확인하고 원하는 결제 방식을 선택할 수 있습니다.
 *
 * 💳 두 가지 결제 방식 (병행 운영):
 *   ┌─────────────────────────────────────────────────────┐
 *   │ 1. Stripe (해외 카드 / 글로벌 결제)                │
 *   │    - SubscribeButton → /api/stripe/checkout        │
 *   │    - 해외 사용자나 신용카드 선호 사용자 대상       │
 *   │    - Stripe Checkout 페이지에서 카드 정보 입력     │
 *   │                                                    │
 *   │ 2. Toss Payments (국내 간편결제)                   │
 *   │    - TossPaymentWidget → 네이버페이/카카오페이/    │
 *   │      신용카드 등 국내 결제 수단 지원               │
 *   │    - 국내 사용자 대상, 한국형 결제 환경 제공       │
 *   │    - Stripe Webhook + Toss Webhook 모두 대응       │
 *   └─────────────────────────────────────────────────────┘
 *
 * 🖥️ 서버 컴포넌트:
 *   SubscribeButton과 TossPaymentWidget 모두
 *   'use client' 클라이언트 컴포넌트이지만
 *   서버 컴포넌트에서 안전하게 임포트하여 사용할 수 있습니다.
 *   Next.js가 자동으로 클라이언트 번들을 분리하여 처리합니다.
 */

export default function PricingPage() {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
        fontFamily: 'system-ui, sans-serif',
        backgroundColor: '#f9fafb',
      }}
    >
      {/* ── 페이지 제목 ── */}
      <h1
        style={{
          fontSize: '2rem',
          fontWeight: 700,
          marginBottom: '0.5rem',
          textAlign: 'center',
        }}
      >
        💎 가격 플랜
      </h1>
      <p
        style={{
          fontSize: '1rem',
          color: '#6b7280',
          marginBottom: '2.5rem',
          textAlign: 'center',
        }}
      >
        필요에 맞는 플랜을 선택하세요. 언제든지 변경/해지 가능합니다.
      </p>

      {/* ── 요금제 카드 그리드 ── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1.5rem',
          maxWidth: '900px',
          width: '100%',
        }}
      >
        {/* ── 무료 플랜 ── */}
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            padding: '2rem',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '0.5rem' }}>
            무료
          </h2>
          <p style={{ fontSize: '2.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>
            ₩0
          </p>
          <p style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '1.5rem' }}>
            /월
          </p>
          <ul
            style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
              marginBottom: '1.5rem',
              flex: 1,
            }}
          >
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ 기본 기능</li>
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ 1개 프로젝트</li>
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ 7일 히스토리</li>
          </ul>
          <Link
            href="/login"
            style={{
              display: 'block',
              textAlign: 'center',
              padding: '0.75rem 1rem',
              backgroundColor: '#f3f4f6',
              color: '#374151',
              borderRadius: '8px',
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: '0.875rem',
            }}
          >
            시작하기
          </Link>
        </div>

        {/* ── 프로 플랜 (추천) ── */}
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 4px 12px rgba(37,99,235,0.2)',
            padding: '2rem',
            display: 'flex',
            flexDirection: 'column',
            border: '2px solid #2563eb',
            position: 'relative',
          }}
        >
          <span
            style={{
              position: 'absolute',
              top: '-0.75rem',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: '#2563eb',
              color: 'white',
              padding: '0.25rem 1rem',
              borderRadius: '9999px',
              fontSize: '0.75rem',
              fontWeight: 600,
            }}
          >
            추천
          </span>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '0.5rem' }}>
            프로
          </h2>
          <p style={{ fontSize: '2.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>
            ₩29,000
          </p>
          <p style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '1.5rem' }}>
            /월
          </p>
          <ul
            style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
              marginBottom: '1.5rem',
              flex: 1,
            }}
          >
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ 무료 플랜 모든 기능</li>
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ 무제한 프로젝트</li>
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ 무제한 히스토리</li>
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ 우선 지원</li>
          </ul>

          {/*
            SubscribeButton: Stripe Checkout으로 연결되는 구독 버튼입니다.
            클릭하면 /api/stripe/checkout에 POST 요청을 보내고
            Stripe 결제 페이지로 리다이렉트됩니다.
            (해외 카드/글로벌 결제용)
          */}
          <SubscribeButton />
        </div>

        {/* ── 엔터프라이즈 플랜 ── */}
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            padding: '2rem',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '0.5rem' }}>
            엔터프라이즈
          </h2>
          <p style={{ fontSize: '2.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>
            문의
          </p>
          <p style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '1.5rem' }}>
            맞춤 견적
          </p>
          <ul
            style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
              marginBottom: '1.5rem',
              flex: 1,
            }}
          >
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ 프로 플랜 모든 기능</li>
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ 맞춤 기능 개발</li>
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ 전담 지원</li>
            <li style={{ padding: '0.375rem 0', fontSize: '0.875rem' }}>✅ SLA 보장</li>
          </ul>
          <Link
            href="/contact"
            style={{
              display: 'block',
              textAlign: 'center',
              padding: '0.75rem 1rem',
              backgroundColor: '#f3f4f6',
              color: '#374151',
              borderRadius: '8px',
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: '0.875rem',
            }}
          >
            문의하기
          </Link>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────── */}
      {/* Toss 결제 섹션 (국내 간편결제 대안)                     */}
      {/* ─────────────────────────────────────────────────────── */}
      {/*
        Toss Payments 결제 위젯: Stripe 외에도 Toss Payments를
        통한 국내 결제 수단을 제공합니다.

        왜 Toss Payments를 병행하나요?
        - 국내 사용자에게 네이버페이/카카오페이 등 익숙한 결제 수단 제공
        - Stripe의 해외 수수료 대비 국내 카드 수수료 절감 가능
        - 한국 사용자 전환율 향상 (간편결제 지원 시 구매 전환율 ↑)
        - 두 결제 백엔드가 모두 구독 상태를 업데이트하므로
          어느 쪽으로 결제해도 동일한 혜택을 받을 수 있음

        참고: TossPaymentWidget은 'use client' 컴포넌트입니다.
        서버 컴포넌트에서 임포트해도 Next.js가 자동으로
        클라이언트 번들을 분리하여 처리합니다.
      */}
      <div
        style={{
          marginTop: '2rem',
          width: '100%',
          maxWidth: '900px',
        }}
      >
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            padding: '2rem',
          }}
        >
          <h2
            style={{
              fontSize: '1.25rem',
              fontWeight: 600,
              marginBottom: '0.5rem',
            }}
          >
            💳 Toss 결제 (네이버페이/카카오페이/신용카드)
          </h2>
          <p
            style={{
              fontSize: '0.875rem',
              color: '#6b7280',
              marginBottom: '1.5rem',
            }}
          >
            국내 결제 수단을 선호하시나요? Stripe 외에도 Toss Payments를 통해
            네이버페이, 카카오페이, 신용카드 등으로 간편하게 결제할 수 있습니다.
          </p>

          {/*
            TossPaymentWidget: Toss Payments SDK를 통해 결제를 처리하는
            클라이언트 컴포넌트입니다. 사용자가 결제 수단을 선택하면
            Toss 결제창을 띄우고, 성공 시 /api/toss/confirm을 통해
            결제를 승인합니다. 이후 Toss Webhook이 구독 상태를 업데이트합니다.
          */}
          <TossPaymentWidget />
        </div>
      </div>
    </main>
  )
}
