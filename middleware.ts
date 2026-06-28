import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * =============================================================================
 * 미들웨어 (middleware.ts)
 * =============================================================================
 *
 * 🎯 이 파일의 역할:
 *   Next.js 미들웨어는 모든 요청이 서버에 도달하기 전에 실행되는 중간 계층입니다.
 *   Supabase SSR 미들웨어는 요청마다 세션 쿠키를 갱신(refresh)하여
 *   사용자의 인증 상태를 최신으로 유지합니다.
 *
 * 🔄 쿠키 갱신이 왜 필요한지:
 *   Supabase Auth는 액세스 토큰(access_token)과 리프레시 토큰(refresh_token)을
 *   사용합니다. 액세스 토큰은 수명이 짧고(기본 1시간), 만료되면
 *   리프레시 토큰으로 새로운 액세스 토큰을 발급받아야 합니다.
 *   미들웨어가 모든 요청에서 이 갱신을 처리하지 않으면,
 *   사용자가 페이지를 이동할 때마다 만료된 토큰으로 인증 오류가 발생할 수 있습니다.
 *
 * 🔒 matcher 설정:
 *   '/dashboard/:path*' — 대시보드 경로와 그 하위 경로만 미들웨어가 실행됩니다.
 *   로그인 페이지, 가격 페이지 등은 인증 없이 접근 가능해야 하므로
 *   matcher로 보호할 경로만 지정합니다.
 */

export async function middleware(request: NextRequest) {
  // ── 1. 응답 객체 생성 ──
  // NextResponse는 요청을 수정하거나 리다이렉트할 수 있는 응답 객체입니다.
  const response = NextResponse.next()

  // ── 2. Supabase SSR 클라이언트 생성 ──
  // createServerClient는 서버 환경에서 Supabase 클라이언트를 생성합니다.
  // cookies 콜백을 통해 요청/응답의 쿠키를 읽고 쓸 수 있습니다.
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
            // 요청 쿠키 설정
            request.cookies.set(name, value)
          })
          // 응답 쿠키 설정 (브라우저에 전송됨)
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  // ── 3. 세션 갱신 ──
  // getUser()를 호출하면 Supabase가 내부적으로 리프레시 토큰을 확인하고
  // 만료된 액세스 토큰을 자동으로 갱신합니다.
  // 이 호출로 인해 setAll 콜백이 실행되어 갱신된 쿠키가 응답에 설정됩니다.
  const { data: { user } } = await supabase.auth.getUser()

  // ── 4. 보호된 경로 리다이렉트 ──
  // 요청 경로가 /dashboard이고 인증되지 않은 경우 로그인 페이지로 이동
  if (!user && request.nextUrl.pathname.startsWith('/dashboard')) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  return response
}

/**
 * 🔍 matcher 설정 상세:
 * - '/dashboard/:path*': /dashboard로 시작하는 모든 경로
 *   - /dashboard, /dashboard/settings, /dashboard/billing 등 모두 포함
 * - '/'나 '/login', '/pricing' 등은 미들웨어가 실행되지 않음
 * - 이렇게 하면 불필요한 서버 부하를 줄이고, 필요한 경로만 보호할 수 있음
 */
export const config = {
  matcher: ['/dashboard/:path*'],
}
