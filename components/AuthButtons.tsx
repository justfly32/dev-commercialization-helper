'use client'

/**
 * =============================================================================
 * AuthButtons 컴포넌트 (components/AuthButtons.tsx)
 * =============================================================================
 *
 * 🎯 이 컴포넌트의 역할:
 *   Google, Kakao 등 소셜 로그인(OAuth) 버튼을 제공합니다.
 *   사용자가 버튼을 클릭하면 해당 OAuth 제공자의 로그인 페이지로
 *   리다이렉트되어 인증을 진행합니다.
 *
 * 🔄 OAuth 흐름:
 *   1. 사용자가 Google 버튼 클릭
 *   2. supabase.auth.signInWithOAuth({ provider: 'google' }) 호출
 *   3. Supabase가 Google OAuth URL 생성 → 브라우저 리다이렉트
 *   4. Google에서 로그인 완료 → /auth/callback으로 리다이렉트
 *   5. callback 라우트에서 code → session 교환
 *   6. /dashboard로 최종 리다이렉트 (로그인 완료)
 *
 * 📌 'use client' 지시어:
 *   이 컴포넌트는 브라우저에서 실행되어야 하므로
 *   최상단에 'use client'를 선언합니다.
 *   클릭 이벤트(onClick) 처리는 서버가 아닌 클라이언트에서 이루어집니다.
 *
 * 📌 provider 파라미터:
 *   signInWithOAuth({ provider })에 전달하는 provider 값은
 *   Supabase Auth가 지원하는 OAuth 제공자 이름입니다.
 *   ('google', 'kakao', 'github', 'apple' 등)
 *   사용하려는 제공자를 Supabase 대시보드에서 먼저 설정해야 합니다.
 *
 * 📌 redirectTo 설정:
 *   OAuth 로그인 완료 후 돌아올 URL을 지정합니다.
 *   반드시 /auth/callback으로 설정해야 합니다.
 *   Supabase 대시보드의 Redirect URLs에도 이 URL을 등록해야 합니다.
 */

import { createClient } from '@supabase/supabase-js'
import { useState } from 'react'

/**
 * 🏠 getBaseUrl()
 * 동적 URL 처리: 로컬 개발 환경과 Vercel 프로덕션 환경에서
 * 올바른 리다이렉트 URL을 생성합니다.
 *
 * - 로컬: http://localhost:3000
 * - Vercel: https://your-project.vercel.app
 * - 커스텀 도메인: https://yourdomain.com (NEXT_PUBLIC_SITE_URL 사용)
 *
 * NEXT_PUBLIC_SITE_URL이 설정되어 있으면 그것을 우선 사용하고,
 * 없으면 Vercel URL이나 localhost를 사용합니다.
 * 이 방식으로 개발/배포 환경에 관계없이 올바른 URL을 생성할 수 있습니다.
 */
function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`
  }
  return 'http://localhost:3000'
}

/**
 * Supabase 클라이언트 생성 (브라우저 환경)
 * createClient는 브라우저에서 사용하는 Supabase 클라이언트입니다.
 * 서버와 달리 쿠키를 자동으로 관리하며,
 * localStorage나 memory storage를 사용합니다.
 */
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

/**
 * OAuth 제공자 타입
 * Supabase Auth가 지원하는 provider 목록 중 현재 앱에서 사용할 것들입니다.
 * 필요한 제공자를 추가하거나 제거할 수 있습니다.
 * (예: 'github', 'apple', 'discord' 등)
 */
type Provider = 'google' | 'kakao'

export default function AuthButtons() {
  const [loading, setLoading] = useState<Provider | null>(null)

  /**
   * 🔑 handleOAuthSignIn
   * 선택한 OAuth 제공자로 로그인을 시작합니다.
   *
   * @param provider - OAuth 제공자 이름 ('google' | 'kakao')
   *
   * provider 파라미터 상세:
   *   Supabase Auth에 어떤 OAuth 제공자를 사용할지 알려줍니다.
   *   Supabase 대시보드 → Authentication → Providers에서
   *   해당 제공자를 활성화하고 Client ID / Secret을 등록해야 합니다.
   *
   *   Google: GCP Console → OAuth 동의화면 → OAuth 클라이언트 ID 생성
   *   Kakao: Kakao Developers → 내 애플리케이션 → 카카오 로그인 활성화
   *
   * redirectTo 상세:
   *   OAuth 로그인 완료 후 돌아올 URL입니다.
   *   Supabase Auth 서버가 code를 포함하여 이 URL로 리다이렉트합니다.
   *   Supabase 대시보드의 Authentication → URL Configuration에도
   *   이 URL이 등록되어 있어야 합니다.
   */
  const handleOAuthSignIn = async (provider: Provider) => {
    try {
      setLoading(provider)

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          // OAuth 완료 후 리다이렉트될 URL
          redirectTo: `${getBaseUrl()}/auth/callback`,
        },
      })

      if (error) {
        console.error(`${provider} 로그인 에러:`, error.message)
        alert(`로그인 중 오류가 발생했습니다: ${error.message}`)
      }
      // 성공 시 Supabase가 자동으로 OAuth 제공자 페이지로 리다이렉트합니다.
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="flex flex-col gap-3 w-full max-w-sm">
      {/* ── Google 로그인 버튼 ── */}
      <button
        onClick={() => handleOAuthSignIn('google')}
        disabled={loading !== null}
        className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {loading === 'google' ? (
          <span className="inline-block w-4 h-4 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" />
        ) : (
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
        )}
        <span>{loading === 'google' ? '로그인 중...' : 'Google로 로그인'}</span>
      </button>

      {/* ── Kakao 로그인 버튼 ── */}
      <button
        onClick={() => handleOAuthSignIn('kakao')}
        disabled={loading !== null}
        className="flex items-center justify-center gap-2 rounded-lg border border-transparent bg-[#FEE500] px-4 py-2.5 text-sm font-medium text-[#191919] hover:bg-[#FDD800] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {loading === 'kakao' ? (
          <span className="inline-block w-4 h-4 border-2 border-[#191919] border-t-transparent rounded-full animate-spin" />
        ) : (
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="#191919">
            <path d="M12 3C6.48 3 2 6.58 2 11c0 2.76 1.76 5.19 4.47 6.64l-1.16 4.02c-.1.35.28.64.58.44L12 18.54l6.11 3.56c.3.2.68-.09.58-.44l-1.16-4.02C20.24 16.19 22 13.76 22 11c0-4.42-4.48-8-10-8z" />
          </svg>
        )}
        <span>{loading === 'kakao' ? '로그인 중...' : 'Kakao로 로그인'}</span>
      </button>
    </div>
  )
}
