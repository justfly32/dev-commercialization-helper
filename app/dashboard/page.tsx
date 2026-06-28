import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import BillingButton from '@/components/BillingButton'
import TossPortalButton from '@/components/TossPortalButton'

/**
 * =============================================================================
 * 대시보드 페이지 (app/dashboard/page.tsx)
 * =============================================================================
 *
 * 🎯 이 파일의 역할:
 *   로그인한 사용자의 개인 대시보드 페이지입니다.
 *   사용자 프로필 정보와 구독 상태, 결제 수단 정보를 표시하며,
 *   구독 상태에 따라 다른 UI와 기능을 제공합니다.
 *
 * 💳 결제 수단 정보 표시:
 *   - Stripe 구독 중인 경우: BillingButton (Stripe Customer Portal)
 *   - Toss billing key가 등록된 경우: TossPortalButton (Toss 구독 관리)
 *   - 두 결제 수단이 모두 등록된 경우: 두 버튼 모두 표시
 *
 * 🔐 SSR 인증 패턴 (서버 사이드 인증):
 *   서버 컴포넌트에서 getUser()로 사용자 인증을 확인하는 패턴:
 *
 *   1. 쿠키에서 세션 정보 읽기
 *      - cookies()로 요청에 포함된 쿠키를 읽어 Supabase 클라이언트에 전달
 *
 *   2. Supabase Auth 서버에 세션 유효성 확인
 *      - getUser()는 실제 HTTP 요청을 보내 세션의 유효성을 검증
 *      - getSession()과 달리 서버에서 진짜 인증 상태를 확인 (더 안전함)
 *
 *   3. 인증되지 않은 사용자는 /login으로 리다이렉트
 *      - redirect()는 서버에서 즉시 리다이렉트 응답을 보냄
 *      - 페이지가 렌더링되기 전에 리다이렉트되므로 화면 깜빡임 없음
 *
 *   4. 인증된 사용자에게는 프로필과 구독 정보 표시
 *      - async/await로 DB에서 데이터를 가져와 렌더링
 *
 * 🔄 redirect() vs useRouter().push() 차이:
 *   - redirect(): 서버 컴포넌트에서 사용, 서버 측 리다이렉트
 *     → 페이지 렌더링 전에 리다이렉트, 깜빡임 없음
 *   - useRouter().push(): 클라이언트 컴포넌트에서 사용, 브라우저 측 이동
 *     → 일단 페이지가 렌더링된 후 이동, 깜빡임 발생 가능
 *
 * 🧩 조건부 렌더링:
 *   subscription_status 값에 따라 다른 UI를 보여줍니다.
 *   - 'pro' 또는 'enterprise': 프로/엔터프라이즈 배지 + BillingButton
 *   - null 또는 'free': 무료 배지 + 업그레이드 링크
 */

/**
 * 사용자 프로필 타입 정의
 * Supabase profiles 테이블의 행(Row) 구조를 TypeScript로 정의합니다.
 *
 * 실제 개발 시에는 Supabase CLI의 `supabase gen types` 명령어로
 * 데이터베이스 스키마에서 자동으로 타입을 생성하는 것이 좋습니다.
 * (npm run supabase:gen-types  또는  supabase gen types typescript --local)
 *
 * toss_billing_key: Toss Payments에 등록된 빌링키가 있으면 값이 존재합니다.
 *   - null: 아직 Toss 빌링키를 등록하지 않음
 *   - string: Toss Payments에 빌링키가 등록됨 (네이버페이/카카오페이/신용카드)
 */
type Profile = {
  id: string
  display_name: string | null
  avatar_url: string | null
  subscription_status: 'free' | 'pro' | 'enterprise' | null
  subscription_end_date: string | null
  toss_billing_key: string | null
}

/**
 * Supabase 데이터베이스 타입 정의
 * 제네릭 타입으로 createServerClient<Database>()에 전달하면
 * from('profiles') 등의 호출에서 자동 완성과 타입 검사를 받을 수 있습니다.
 */
type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile
      }
    }
  }
}

/**
 * 대시보드 페이지 (서버 컴포넌트)
 *
 * async 함수 특징:
 *   서버 컴포넌트는 async 함수로 선언하여 await로 비동기 데이터를
 *   직접 가져올 수 있습니다. 이 데이터는 서버에서만 처리되고
 *   완성된 HTML만 클라이언트에 전송됩니다.
 *
 * 서버 컴포넌트의 장점 (다시 정리):
 *   1. 데이터 페칭이 서버에서 이루어져 클라이언트 번들 크기 감소
 *   2. 쿠키, DB 등 서버 리소스에 직접 접근 가능 (별도 API 필요 없음)
 *   3. 인증 로직이 서버에 숨겨져 클라이언트 노출 방지 → 보안 향상
 *   4. 초기 로딩 속도 향상 (HTML에 데이터가 이미 포함되어 전송됨)
 */
export default async function DashboardPage() {
  // ── 1. Supabase SSR 클라이언트 생성 ──
  // 서버 컴포넌트에서는 createServerClient + cookies() 조합을 사용합니다.
  // Next.js 15에서는 cookies()가 async 함수이므로 await 필요
  const cookieStore = await cookies()
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        },
      },
    }
  )

  // ── 2. 인증 확인 ──
  // getUser()는 Supabase Auth 서버에 실제 HTTP 요청을 보내
  // 현재 세션이 유효한지 확인합니다.
  //
  // getSession()과 getUser()의 차이:
  // - getSession(): 로컬 쿠키만 확인 (빠르지만 위조 가능)
  // - getUser(): Supabase Auth 서버에 검증 요청 (느리지만 안전)
  //   → 민감한 데이터가 있는 페이지에서는 getUser() 권장
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  // ── 3. 미인증 사용자 리다이렉트 ──
  // 인증되지 않은 사용자는 로그인 페이지로 즉시 리다이렉트됩니다.
  // 이 코드는 서버에서 실행되므로 사용자는 깜빡임 없이 로그인 페이지로 이동합니다.
  if (authError || !user) {
    redirect('/login')
  }

  // ── 4. 사용자 프로필 조회 ──
  // profiles 테이블에서 현재 사용자의 프로필 정보를 가져옵니다.
  // profiles 테이블은 auth.users 테이블과 1:1 관계를 가지며,
  // 회원가입 시 Supabase 트리거나 별도 로직으로 자동 생성됩니다.
  //
  // .eq('id', user.id): user.id는 auth.users의 UUID와 동일
  // .single(): 결과가 단일 행임을 보장 (1개 또는 0개)
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  return (
    <main
      style={{
        minHeight: '100vh',
        padding: '2rem',
        fontFamily: 'system-ui, sans-serif',
        backgroundColor: '#f9fafb',
      }}
    >
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        {/* ── 헤더 영역 ── */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '2rem',
          }}
        >
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, margin: 0 }}>
            🎯 대시보드
          </h1>

          {/* ── 로그아웃 버튼 ── */}
          {/*
            로그아웃은 <form> + POST 방식으로 구현합니다.
            이렇게 하면 CSRF 공격을 방지하고 JavaScript 없이도 동작합니다.
            /auth/signout 라우트에서 Supabase 세션을 만료시키고
            로그인 페이지로 리다이렉트합니다.
          */}
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: 'white',
                color: '#dc2626',
                border: '1px solid #dc2626',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 500,
              }}
            >
              로그아웃
            </button>
          </form>
        </div>

        {/* ── 사용자 정보 카드 ── */}
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            padding: '1.5rem',
            marginBottom: '1.5rem',
          }}
        >
          <h2 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
            👤 사용자 정보
          </h2>

          {/*
            조건부 렌더링: profile이 있으면 상세 정보, 없으면 기본 정보만 표시
            profiles 테이블이 아직 생성되지 않았거나,
            트리거가 설정되지 않은 경우 profile이 null일 수 있습니다.
          */}
          {profile ? (
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
            >
              <div>
                <span style={{ fontWeight: 500, color: '#374151' }}>이름: </span>
                <span style={{ color: '#6b7280' }}>
                  {profile.display_name || '설정되지 않음'}
                </span>
              </div>
              <div>
                <span style={{ fontWeight: 500, color: '#374151' }}>이메일: </span>
                <span style={{ color: '#6b7280' }}>{user.email}</span>
              </div>
            </div>
          ) : (
            <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>
              프로필 정보가 없습니다. (profiles 테이블이 아직 설정되지 않았거나
              회원가입 트리거가 동작하지 않았을 수 있습니다.)
            </p>
          )}
        </div>

        {/* ── 구독 상태 카드 ── */}
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            padding: '1.5rem',
            marginBottom: '1.5rem',
          }}
        >
          <h2 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
            💳 구독 상태
          </h2>

          {/*
            구독 상태에 따른 조건부 렌더링:
            subscription_status 값에 따라 완전히 다른 UI를 표시합니다.

            실제 프로덕션에서는 Stripe Webhook + Toss Webhook을 통해
            subscription_status가 자동으로 업데이트됩니다.
            (checkout.session.completed / toss.PaymentAction → profiles 업데이트)
          */}
          {profile?.subscription_status === 'pro' ||
          profile?.subscription_status === 'enterprise' ? (
            <div>
              {/* 구독 중인 경우: 플랜 배지 + 결제 관리 버튼들 */}
              <div
                style={{
                  display: 'inline-block',
                  padding: '0.25rem 0.75rem',
                  backgroundColor: '#dcfce7',
                  color: '#166534',
                  borderRadius: '9999px',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  marginBottom: '1rem',
                }}
              >
                {profile.subscription_status === 'pro'
                  ? '✨ 프로 플랜'
                  : '🏢 엔터프라이즈 플랜'}
              </div>

              {/* 구독 종료일 표시 (다음 결제일) */}
              {profile.subscription_end_date && (
                <p style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '1rem' }}>
                  다음 결제일:{' '}
                  {new Date(profile.subscription_end_date).toLocaleDateString('ko-KR')}
                </p>
              )}

              {/*
                BillingButton: Stripe Customer Portal로 이동하는 버튼입니다.
                구독 변경/해지, 결제 수단 변경, 결제 내역 조회 등을 할 수 있습니다.
                Stripe가 호스팅하는 UI이므로 별도 페이지 구현이 필요 없습니다.
                (해외 카드/신용카드 결제자용)
              */}
              <BillingButton />

              {/*
                TossPortalButton: Toss Payments 구독 관리 페이지로 이동하는 버튼입니다.
                Toss 빌링키 기반 정기 결제를 관리합니다.
                (네이버페이/카카오페이/국내 카드 결제자용)
                toss_billing_key가 있으면 Toss 결제 수단이 등록된 것이므로 표시합니다.
              */}
              {profile.toss_billing_key && <TossPortalButton />}
            </div>
          ) : (
            <div>
              {/* 미구독 상태: 무료 배지 + 업그레이드 링크 */}
              <div
                style={{
                  display: 'inline-block',
                  padding: '0.25rem 0.75rem',
                  backgroundColor: '#f3f4f6',
                  color: '#6b7280',
                  borderRadius: '9999px',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  marginBottom: '1rem',
                }}
              >
                🆓 무료 플랜
              </div>
              <p style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '1rem' }}>
                프로 플랜으로 업그레이드하고 모든 기능을 이용하세요.
              </p>
              <Link
                href="/pricing"
                style={{
                  display: 'inline-block',
                  padding: '0.625rem 1.25rem',
                  backgroundColor: '#2563eb',
                  color: 'white',
                  borderRadius: '8px',
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                }}
              >
                업그레이드하기
              </Link>
            </div>
          )}
        </div>

        {/* ── 결제 수단 정보 카드 ── */}
        {/*
          결제 수단 정보: 사용자가 등록한 결제 수단의 상태를 표시합니다.
          Stripe 구독 여부와 Toss 빌링키 등록 여부를 각각 보여줍니다.

          이 정보를 표시하는 이유:
          - 사용자가 어떤 결제 수단으로 구독했는지 명확히 알 수 있음
          - Toss 빌링키가 없는데 Toss로 결제했다면 문제 진단에 도움
          - 다중 결제 수단 관리 시 각 수단의 상태를 한눈에 파악 가능

          toss_billing_key 값:
          - null 또는 undefined: Toss 빌링키 미등록
          - 문자열 값 존재: Toss에 빌링키 등록 완료 (구체적인 키 값은 보안상 노출하지 않음)
        */}
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            padding: '1.5rem',
          }}
        >
          <h2 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
            💳 결제 수단
          </h2>

          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
          >
            {/* Stripe 구독 상태 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor:
                    profile?.subscription_status === 'pro' ||
                    profile?.subscription_status === 'enterprise'
                      ? '#22c55e'
                      : '#d1d5db',
                  display: 'inline-block',
                }}
              />
              <span style={{ fontWeight: 500, color: '#374151' }}>
                Stripe (해외 카드):
              </span>
              <span style={{ color: '#6b7280', fontSize: '0.875rem' }}>
                {profile?.subscription_status === 'pro' ||
                profile?.subscription_status === 'enterprise'
                  ? '✅ 구독 중'
                  : '❌ 미구독'}
              </span>
            </div>

            {/* Toss 빌링키 등록 상태 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: profile?.toss_billing_key
                    ? '#22c55e'
                    : '#d1d5db',
                  display: 'inline-block',
                }}
              />
              <span style={{ fontWeight: 500, color: '#374151' }}>
                Toss (네이버페이/카카오페이/국내카드):
              </span>
              <span style={{ color: '#6b7280', fontSize: '0.875rem' }}>
                {profile?.toss_billing_key
                  ? '✅ 빌링키 등록됨'
                  : '❌ 미등록'}
              </span>
            </div>
          </div>

          {/*
            추가 안내: Toss 빌링키가 없는 사용자에게 등록 방법 안내
            사용자가 Toss 결제를 원하면 /pricing 페이지에서
            TossPaymentWidget을 통해 결제할 수 있습니다.
          */}
          {!profile?.toss_billing_key && (
            <p
              style={{
                marginTop: '1rem',
                fontSize: '0.8rem',
                color: '#9ca3af',
                borderTop: '1px solid #f3f4f6',
                paddingTop: '0.75rem',
              }}
            >
              💡 Toss 결제를 등록하려면{' '}
              <Link href="/pricing" style={{ color: '#2563eb' }}>
                가격 페이지
              </Link>
              에서 Toss 결제로 구독하세요.
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
