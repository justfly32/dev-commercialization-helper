import Link from 'next/link'

/**
 * =============================================================================
 * 랜딩 페이지 (app/page.tsx)
 * =============================================================================
 *
 * 🎯 이 파일의 역할:
 *   사이트의 메인 페이지(/)입니다.
 *   사용자가 처음 방문했을 때 보는 랜딩 페이지로,
 *   서비스 소개, 로그인/가격/대시보드 링크를 제공합니다.
 *
 * 🖥️ 서버 컴포넌트 특징:
 *   - 'use client' 지시어가 없으므로 기본적으로 서버 컴포넌트입니다.
 *   - 서버에서 렌더링되어 완성된 HTML로 브라우저에 전송됩니다.
 *   - 브라우저에서 실행되는 JavaScript가 없어 초기 로딩 속도가 매우 빠릅니다.
 *   - useState, useEffect, onClick 등 클라이언트 기능을 사용할 수 없습니다.
 *   - 대신 DB 접근, 환경변수 읽기, API 호출 등 서버 리소스에 직접 접근 가능합니다.
 *
 * 📌 이 페이지는 단순한 소개 페이지이므로 서버 컴포넌트로 충분합니다.
 *    클릭 이벤트가 필요한 AuthButtons 등은 별도의 클라이언트 컴포넌트로 분리하여
 *    서버 컴포넌트 내에서 안전하게 임포트할 수 있습니다.
 */

export default function HomePage() {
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
      }}
    >
      {/* ── 서비스 제목 ── */}
      <h1
        style={{
          fontSize: '2.5rem',
          fontWeight: 700,
          marginBottom: '1rem',
          textAlign: 'center',
        }}
      >
        🚀 개발 상품화 도우미
      </h1>

      {/* ── 서비스 설명 ── */}
      <p
        style={{
          fontSize: '1.125rem',
          color: '#666',
          maxWidth: '480px',
          textAlign: 'center',
          marginBottom: '2rem',
          lineHeight: 1.6,
        }}
      >
        Next.js 15 + Supabase Auth + Stripe 기반의 SaaS 보일러플레이트.
        아이디어를 빠르게 상품화하고 구독 비즈니스를 시작하세요.
      </p>

      {/* ── 주요 링크 버튼 ── */}
      <div
        style={{
          display: 'flex',
          gap: '1rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        {/* 로그인 페이지 링크 */}
        <Link
          href="/login"
          style={{
            padding: '0.75rem 1.5rem',
            backgroundColor: '#2563eb',
            color: 'white',
            borderRadius: '8px',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: '1rem',
          }}
        >
          로그인 / 회원가입
        </Link>

        {/* 가격 페이지 링크 */}
        <Link
          href="/pricing"
          style={{
            padding: '0.75rem 1.5rem',
            backgroundColor: 'white',
            color: '#2563eb',
            border: '2px solid #2563eb',
            borderRadius: '8px',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: '1rem',
          }}
        >
          가격 보기
        </Link>

        {/* 대시보드 링크 (로그인 후 이용 가능, 미인증 시 /login으로 리다이렉트) */}
        <Link
          href="/dashboard"
          style={{
            padding: '0.75rem 1.5rem',
            backgroundColor: '#f3f4f6',
            color: '#374151',
            borderRadius: '8px',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: '1rem',
          }}
        >
          대시보드
        </Link>
      </div>
    </main>
  )
}
