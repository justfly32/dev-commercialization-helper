import Link from 'next/link'
import SubscribeButton from '@/components/SubscribeButton'

/**
 * =============================================================================
 * 가격 페이지 (app/pricing/page.tsx)
 * =============================================================================
 *
 * 🎯 이 파일의 역할:
 *   서비스의 구독 요금제를 소개하는 페이지입니다.
 *   사용자가 요금제를 확인하고 "구독 시작하기" 버튼을 통해
 *   Stripe Checkout 결제 페이지로 이동하여 구독을 시작할 수 있습니다.
 *
 * 💳 구독 흐름 (전체 과정):
 *   1. 사용자가 "구독 시작하기" 버튼 클릭
 *   2. SubscribeButton이 /api/stripe/checkout에 POST 요청 전송
 *   3. 서버 API에서 Stripe Checkout Session 생성
 *   4. 응답으로 받은 Checkout URL로 브라우저 리다이렉트
 *   5. Stripe 결제 페이지에서 카드 정보 입력 및 결제 완료
 *   6. Stripe가 설정된 success_url(/dashboard)로 리다이렉트
 *   7. 서버의 Stripe Webhook이 결제 완료를 감지하고 DB 업데이트
 *   8. 대시보드에서 구독 상태 확인 가능
 *
 * 🖥️ 서버 컴포넌트:
 *   SubscribeButton은 'use client' 클라이언트 컴포넌트이지만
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
    </main>
  )
}
