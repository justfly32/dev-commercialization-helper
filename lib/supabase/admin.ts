/**
 * Supabase 관리자(Admin) 클라이언트
 * ---------------------------------------------------------------
 * 이 파일은 Supabase의 service_role 키를 사용하여
 * RLS(Row Level Security)를 완전히 우회하는 관리자 클라이언트를 생성합니다.
 *
 * 📌 service_role 키란?
 * ---------------------------------------------------------------
 * Supabase는 두 가지 종류의 API 키를 제공합니다:
 *
 * 1. anon key (공개 키)
 *    - NEXT_PUBLIC_SUPABASE_ANON_KEY
 *    - 브라우저에 노출되어도 안전
 *    - RLS 정책에 의해 보호됨
 *    - 일반 사용자용
 *
 * 2. service_role key (비밀 키) ⚠️
 *    - SUPABASE_SERVICE_ROLE_KEY
 *    - 절대 브라우저에 노출 금지! (환경 변수로만 관리)
 *    - **RLS를 완전히 우회**하여 모든 데이터에 접근 가능
 *    - 마치 데이터베이스의 superuser 권한과 동일
 *
 * 📌 왜 service_role 키는 위험한가?
 * ---------------------------------------------------------------
 * service_role 키로 생성된 클라이언트는:
 * - **모든 RLS 정책을 무시**하고 어떤 테이블이든 읽기/쓰기 가능
 * - auth.users 테이블의 모든 사용자 정보에 접근 가능
 * - Storage의 모든 파일에 접근 가능
 * - 데이터 무결성을 해칠 수 있는 작업 수행 가능
 *
 * 따라서 이 키가 유출되면:
 * - 악의적인 사용자가 모든 사용자 데이터를 탈취할 수 있음
 * - 데이터가 변조/삭제될 수 있음
 * - 서비스 전체의 보안이 무너짐
 *
 * 📌 웹훅(Webhook)에서만 사용하는 이유
 * ---------------------------------------------------------------
 * Supabase Edge Functions나 외부 웹훅 핸들러는 인증된 사용자 컨텍스트 없이
 * 실행됩니다. 예를 들어:
 *
 * - Stripe 결제 웹훅: "누군가가 결제했습니다"는 이벤트만 오고,
 *   어떤 사용자가 요청한 것인지 JWT 정보가 없음
 * - 데이터 동기화 작업: 정기적으로 실행되는 배치 작업
 * - 관리자 대시보드: 서비스 운영자가 모든 데이터를 봐야 함
 *
 * 이런 경우 anon key로는 RLS 정책을 통과할 수 없습니다.
 * (RLS 정책은 "본인만" 등의 조건이 걸려있기 때문)
 * 따라서 service_role 키로 RLS를 우회해야 합니다.
 *
 * 🚨 주의사항
 * ---------------------------------------------------------------
 * - 이 클라이언트는 꼭 필요한 곳에서만 사용하세요
 * - 사용 전에 "정말 service_role이 필요한가?"를 항상 고민하세요
 * - 가능하면 RLS 정책을 잘 설계해서 anon key로 해결하는 것이 더 안전합니다
 * - 웹훅 핸들러 외의 일반 API 라우트에서는 server.ts를 사용하세요
 *
 * @see https://supabase.com/docs/guides/api/keys#the-service-role-key
 */

import { createClient } from '@supabase/supabase-js'

// ────────────────────────────────────────────────────────────────
// 환경 변수
// ────────────────────────────────────────────────────────────────
// NOTE: service_role 키는 NEXT_PUBLIC_ 접두사가 없습니다.
//       즉, 브라우저에 노출되지 않으며 서버 환경에서만 접근 가능합니다.
//       Vercel/Netlify 등에 배포할 때는 Dashboard에서
//       SUPABASE_SERVICE_ROLE_KEY를 꼭 설정해주세요.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// 개발 환경에서 service_role 키 누락을 조기에 발견
if (!supabaseServiceRoleKey) {
  throw new Error(
    'SUPABASE_SERVICE_ROLE_KEY 환경 변수가 설정되지 않았습니다.\n' +
      '로컬 개발: .env.local 파일에 SUPABASE_SERVICE_ROLE_KEY=... 를 추가하세요.\n' +
      '프로덕션: 배포 플랫폼의 환경 변수 설정을 확인하세요.',
  )
}

/**
 * Supabase 관리자(Admin) 클라이언트 인스턴스
 *
 * 이 인스턴스로 수행하는 모든 쿼리는 RLS 정책을 완전히 우회합니다.
 * 즉, profiles 테이블의 모든 행을 읽거나 수정할 수 있습니다.
 *
 * @example
 * ```ts
 * // Stripe 웹훅에서 사용
 * import { supabaseAdmin } from '@/lib/supabase/admin'
 *
 * export async function handleStripeWebhook(event: Stripe.Event) {
 *   // 웹훅에는 사용자 JWT가 없으므로 admin 클라이언트로 RLS 우회
 *   const { data: profile } = await supabaseAdmin
 *     .from('profiles')
 *     .update({ subscription_status: 'active' })
 *     .eq('stripe_customer_id', customerId)
 * }
 * ```
 *
 * @example
 * ```ts
 * // 주의: 가능하면 아래처럼 server.ts를 사용하는 것이 더 안전함
 * // ❌ 나쁜 예: 일반 API 라우트에서 admin 클라이언트 사용
 * export async function GET() {
 *   const { data } = await supabaseAdmin.from('profiles').select('*')
 *   // 모든 사용자 데이터가 노출됨! RLS가 작동하지 않음!
 * }
 *
 * // ✅ 좋은 예: server.ts 사용
 * export async function GET() {
 *   const supabase = await createSupabaseServerClient()
 *   const { data } = await supabase.from('profiles').select('*')
 *   // 현재 로그인한 사용자의 데이터만 조회됨 (RLS 적용)
 * }
 * ```
 */
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    // admin 클라이언트는 자동 토큰 갱신이 필요 없음
    // service_role 키는 정적 키이므로 만료되지 않음
    autoRefreshToken: false,
    // 영속적 세션 저장도 불필요
    persistSession: false,
  },
})
