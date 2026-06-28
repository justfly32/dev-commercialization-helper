/**
 * Supabase 브라우저 클라이언트
 * ---------------------------------------------------------------
 * 이 파일은 브라우저(클라이언트 사이드)에서 사용할 Supabase 클라이언트를 생성합니다.
 *
 * 📌 createBrowserClient vs createServerClient
 * ---------------------------------------------------------------
 * Supabase는 환경에 따라 두 가지 클라이언트 생성 방식을 제공합니다:
 *
 * 1. createBrowserClient  (@supabase/ssr)
 *    - 브라우저에서 실행되는 코드용
 *    - 쿠키를 자동으로 읽고 쓰기 위해 브라우저의 `document.cookie` API에 접근
 *    - 서버 컴포넌트나 API 라우트에서는 사용 불가 (브라우저 API가 없기 때문)
 *    - 'use client' 지시어가 필요하지 않음 — 이 파일은 lib/ 디렉토리에 있어
 *      서버/클라이언트 모두에서 import 가능하지만, 실제 런타임에 브라우저에서
 *      호출되어야 하는 파일입니다.
 *
 * 2. createServerClient   (@supabase/ssr)
 *    - 서버 컴포넌트, API 라우트, Server Actions에서 사용
 *    - next/headers의 cookies()를 통해 Request/Response의 쿠키를 수동으로 관리
 *    - 서버에서 실행되므로 document.cookie에 접근할 수 없음
 *    - 자세한 내용은 server.ts 참조
 *
 * 🔐 인증 흐름
 * ---------------------------------------------------------------
 * Next.js에서 Supabase Auth를 사용할 때:
 * - 초기 로그인/회원가입 → browser client (사용자 상호작용 필요)
 * - 세션 검증/미들웨어 → server client (쿠키 기반)
 * - 관리자 작업 (RLS 우회) → admin client (service_role key)
 *
 * @see https://supabase.com/docs/guides/auth/quickstarts/nextjs
 */

import { createBrowserClient } from '@supabase/ssr'

// ────────────────────────────────────────────────────────────────
// 환경 변수
// ────────────────────────────────────────────────────────────────
// Next.js는 NEXT_PUBLIC_ 접두사가 붙은 변수만 브라우저에 노출됩니다.
// SUPABASE_URL과 SUPABASE_ANON_KEY는 공개되어도 안전한 값입니다.
// anon key는 RLS(Row Level Security)로 보호되므로 노출되어도 안전합니다.
// 반면, service_role key(SERVICE_ROLE_KEY)는 절대 브라우저에 노출하면 안 됩니다.
//   → admin.ts에서만 사용합니다.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

/**
 * 브라우저 Supabase 클라이언트 인스턴스
 *
 * 이 인스턴스를 클라이언트 컴포넌트, useEffect, 이벤트 핸들러 등
 * 브라우저에서 실행되는 모든 코드에서 사용하세요.
 *
 * @example
 * ```tsx
 * 'use client'
 * import { supabase } from '@/lib/supabase/client'
 *
 * const { data } = await supabase.from('profiles').select('*')
 * ```
 */
export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey)
