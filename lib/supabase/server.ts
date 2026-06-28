/**
 * Supabase 서버 클라이언트
 * ---------------------------------------------------------------
 * 이 파일은 서버 컴포넌트, API 라우트, Server Actions에서
 * 사용할 Supabase 클라이언트를 생성합니다.
 *
 * 📌 SSR(Server-Side Rendering)에서 쿠키로 세션을 관리하는 이유
 * ---------------------------------------------------------------
 * Next.js App Router는 서버 컴포넌트에서 HTTP 헤더(쿠키 포함)를 직접 읽을 수 없습니다.
 * next/headers의 `cookies()` 함수를 통해 Request/Response의 쿠키에 접근해야 합니다.
 *
 * Supabase Auth는 세션 정보를 쿠키에 저장합니다:
 *   - sb-{ref}-auth-token: 인증 토큰 (JWT)
 *   - sb-{ref}-auth-token-code-verifier: PKCE 코드 검증기
 *
 * createServerClient()는 이러한 쿠키를 읽고 쓰기 위해 개발자가 직접
 * get/set/remove 콜백을 제공하도록 요구합니다.
 *
 * 📌 get / set / remove 콜백 설명
 * ---------------------------------------------------------------
 * - getAll():    쿠키 저장소에서 모든 쿠키를 읽어 배열로 반환
 *                Supabase가 세션 복원을 위해 호출
 *
 * - setAll():    쿠키를 저장/갱신/삭제하는 콜백
 *                Supabase가 로그인/로그아웃/토큰 갱신 시 호출
 *                내부적으로 response.cookies().set()을 호출하여
 *                HTTP 응답 헤더에 Set-Cookie를 추가
 *
 *   이 콜백 패턴이 필요한 이유:
 *   Next.js 14+ App Router에서는 서버 컴포넌트에서 쿠키를 직접 수정할 수 없습니다.
 *   대신 response 객체의 cookies() 메서드를 통해 간접적으로 설정해야 합니다.
 *   createServerClient()는 이 콜백들을 통해 쿠키 읽기/쓰기를 추상화합니다.
 *
 * 📌 언제 이 클라이언트를 사용하나?
 * ---------------------------------------------------------------
 * - 서버 컴포넌트에서 데이터 페칭 (RLS 적용)
 * - API 라우트 (app/api/*)
 * - Server Actions (form 처리)
 * - 미들웨어 (middleware.ts) — 단, 미들웨어는 Edge Runtime이므로
 *   별도의 설정이 필요할 수 있습니다.
 *
 * @see https://supabase.com/docs/guides/auth/server-side/nextjs
 */

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/**
 * Supabase 서버 클라이언트를 생성하는 함수
 *
 * Next.js의 cookies()를 통해 요청/응답의 쿠키를 관리합니다.
 * 서버 컴포넌트나 API 라우트 내에서 이 함수를 호출하여
 * 인증된 Supabase 클라이언트를 얻을 수 있습니다.
 *
 * @example
 * ```tsx
 * // 서버 컴포넌트
 * import { createSupabaseServerClient } from '@/lib/supabase/server'
 *
 * export default async function Page() {
 *   const supabase = await createSupabaseServerClient()
 *   const { data } = await supabase.from('profiles').select('*')
 *   // ... RLS가 적용된 상태로 쿼리 실행
 * }
 * ```
 *
 * @example
 * ```ts
 * // API 라우트
 * import { NextRequest, NextResponse } from 'next/server'
 * import { createSupabaseServerClient } from '@/lib/supabase/server'
 *
 * export async function GET(req: NextRequest) {
 *   const supabase = await createSupabaseServerClient()
 *   const { data } = await supabase.from('profiles').select('*')
 *   return NextResponse.json(data)
 * }
 * ```
 */
export async function createSupabaseServerClient() {
  // next/headers의 cookies()는 async 함수입니다.
  // 서버 컴포넌트/API 라우트에서만 호출 가능하며,
  // 클라이언트 컴포넌트에서 호출하면 런타임 에러가 발생합니다.
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        /**
         * 모든 쿠키를 읽어옵니다.
         * Supabase가 현재 요청에서 세션을 복원할 때 호출합니다.
         * 반환값: { name: string, value: string }[] 형태의 쿠키 배열
         */
        async getAll() {
          return cookieStore.getAll()
        },
        /**
         * 쿠키를 저장/갱신/삭제합니다.
         * Supabase가 다음과 같은 상황에서 호출합니다:
         * - 로그인 성공 시 → 세션 쿠키 저장
         * - 토큰 갱신 시   → 기존 쿠키 갱신
         * - 로그아웃 시     → 쿠키 삭제 (value를 빈 문자열로 설정)
         *
         * @param cookiesToSet - 설정할 쿠키 배열 { name, value, options }
         */
        async setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          } catch {
            // Server Actions에서 setAll이 호출될 때,
            // 이미 응답이 시작된 후면 `cookies().set()`이 에러를 던질 수 있습니다.
            // 이 경우 무시해도 안전합니다.
            // (Next.js가 내부적으로 처리합니다)
          }
        },
      },
    },
  )
}
