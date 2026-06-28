import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * =============================================================================
 * OAuth 콜백 라우트 (app/auth/callback/route.ts)
 * =============================================================================
 *
 * 🎯 이 파일의 역할:
 *   Google, Kakao 등의 OAuth 제공자가 인증 완료 후 리다이렉트하는
 *   콜백 URL을 처리합니다. 사용자가 브라우저에서 OAuth 로그인을
 *   완료하면, 제공자가 이 라우트로 인증 코드(code)를 전달합니다.
 *
 * 🔄 OAuth 콜백 흐름:
 *   1. 사용자가 "Google 로그인" 버튼 클릭
 *   2. Supabase Auth가 Google 로그인 페이지로 리다이렉트
 *   3. 사용자가 Google에서 로그인 완료
 *   4. Google이 /auth/callback?code=xxx 로 리다이렉트
 *   5. 이 라우트에서 code를 받아 세션으로 교환 (exchangeCodeForSession)
 *   6. 교환된 세션 쿠키를 응답에 설정하여 로그인 상태 유지
 *   7. 사용자를 /dashboard로 리다이렉트
 *
 * 📌 exchangeCodeForSession 역할:
 *   OAuth 제공자로부터 받은 임시 인증 코드(authorization code)를
 *   Supabase Auth 서버에 보내서 실제 액세스 토큰/리프레시 토큰과
 *   교환합니다. 이 과정이 완료되면 사용자는 로그인 상태가 됩니다.
 *   이후 모든 요청에서 이 토큰들이 쿠키를 통해 자동으로 전송됩니다.
 */

export async function GET(request: NextRequest) {
  // ── 1. 요청 URL과 응답 객체 준비 ──
  const { searchParams, origin } = new URL(request.url)
  const response = NextResponse.redirect(`${origin}/dashboard`)

  // ── 2. Supabase SSR 클라이언트 생성 ──
  // 미들웨어와 동일한 패턴으로 서버 클라이언트를 생성합니다.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value)
          })
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  // ── 3. 인증 코드를 세션으로 교환 ──
  // searchParams.get('code'): OAuth 제공자가 URL 쿼리로 전달한 인증 코드
  // exchangeCodeForSession(code): 코드를 Supabase Auth 서버에 전송하여
  //   액세스 토큰과 리프레시 토큰을 받아옵니다.
  //   이 토큰들은 createServerClient의 setAll 콜백을 통해
  //   응답 쿠키에 자동으로 저장되어 이후 요청에서 인증에 사용됩니다.
  const code = searchParams.get('code')
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      // 코드 교환 실패 시 로그인 페이지로 리다이렉트 (에러 메시지 포함)
      console.error('OAuth 코드 교환 실패:', error.message)
      return NextResponse.redirect(`${origin}/login?error=auth_failed`)
    }
  }

  // ── 4. 대시보드로 리다이렉트 ──
  return response
}
