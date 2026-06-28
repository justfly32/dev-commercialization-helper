import AuthButtons from '@/components/AuthButtons'

/**
 * =============================================================================
 * 로그인 페이지 (app/login/page.tsx)
 * =============================================================================
 *
 * 🎯 이 파일의 역할:
 *   사용자가 로그인할 수 있는 페이지입니다.
 *   AuthButtons 컴포넌트를 렌더링하여 Google/Kakao OAuth 로그인을 제공합니다.
 *
 * 🔐 인증 흐름 (전체 과정):
 *   1. 사용자가 OAuth 제공자 선택 (Google/Kakao 버튼 클릭)
 *   2. AuthButtons의 handleOAuthSignIn() 실행
 *   3. supabase.auth.signInWithOAuth()로 OAuth URL 생성 → 리다이렉트
 *   4. OAuth 제공자 로그인 페이지에서 사용자 인증
 *   5. 로그인 완료 → /auth/callback?code=xxx 로 리다이렉트
 *   6. callback 라우트에서 code → session 교환 (exchangeCodeForSession)
 *   7. 세션 쿠키 설정 완료 → /dashboard로 최종 리다이렉트
 *   8. 대시보드에 접속하면 쿠키의 세션으로 인증 확인 완료
 *
 * 🖥️ 서버 컴포넌트로서의 이점:
 *   - 서버에서 렌더링되어 초기 로딩이 빠름
 *   - AuthButtons는 'use client' 클라이언트 컴포넌트이지만
 *     서버 컴포넌트에서 안전하게 임포트하여 사용 가능
 *     (클라이언트 번들에 포함되어 브라우저에서 실행됨)
 */

export default function LoginPage() {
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
      {/* ── 로그인 카드 ── */}
      <div
        style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          boxShadow:
            '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)',
          padding: '2rem',
          width: '100%',
          maxWidth: '400px',
        }}
      >
        <h1
          style={{
            fontSize: '1.5rem',
            fontWeight: 700,
            marginBottom: '0.5rem',
            textAlign: 'center',
          }}
        >
          로그인
        </h1>
        <p
          style={{
            fontSize: '0.875rem',
            color: '#6b7280',
            marginBottom: '1.5rem',
            textAlign: 'center',
          }}
        >
          소셜 계정으로 간편하게 시작하세요
        </p>

        {/*
          AuthButtons: Google / Kakao OAuth 로그인 버튼을 렌더링합니다.
          이 컴포넌트는 'use client'로 선언되어 있으므로 onClick 이벤트를 처리할 수 있습니다.
          서버 컴포넌트인 이 페이지에서는 AuthButtons를 그냥 JSX 태그처럼 임포트하여 사용합니다.
        */}
        <AuthButtons />

        {/* ── 안내 문구 ── */}
        <p
          style={{
            marginTop: '1.5rem',
            fontSize: '0.75rem',
            color: '#9ca3af',
            textAlign: 'center',
            lineHeight: 1.5,
          }}
        >
          로그인하면{' '}
          <a href="/terms" style={{ color: '#2563eb', textDecoration: 'underline' }}>
            이용약관
          </a>{' '}
          및{' '}
          <a href="/privacy" style={{ color: '#2563eb', textDecoration: 'underline' }}>
            개인정보처리방침
          </a>
          에 동의하는 것으로 간주됩니다.
        </p>
      </div>
    </main>
  )
}
