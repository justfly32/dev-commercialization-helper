-- ============================================================================
-- 초기 마이그레이션: profiles 테이블 생성
-- ============================================================================
-- 이 마이그레이션은 Supabase 프로젝트의 사용자 프로필 테이블을 생성합니다.
-- 각 사용자는 auth.users 테이블에 저장되며, 추가 프로필 정보는
-- 이 profiles 테이블에 저장됩니다.
--
-- 실행 방법:
--   supabase migration up
-- 또는 Supabase Dashboard > SQL Editor에서 직접 실행 가능
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. profiles 테이블 생성
-- ----------------------------------------------------------------------------
-- auth.users 테이블을 참조하는 이유:
--   Supabase는 기본적으로 auth.users 테이블에 사용자 인증 정보(이메일, 해시된
--   비밀번호 등)를 저장합니다. 하지만 사용자 이름, 아바타, 구독 상태 등
--   애플리케이션별 추가 정보는 별도 테이블에 저장하는 것이 일반적입니다.
--
--   이렇게 분리하면:
--   - auth.users: Supabase Auth가 관리 (비밀번호 재설정, MFA 등)
--   - public.profiles: 우리가 관리 (비즈니스 로직)
--   - id 컬럼이 auth.users.id를 참조함으로써 두 테이블이 연결됨
--   - 외래 키 제약조건(FOREIGN KEY) 덕분에 존재하지 않는 사용자에게
--     프로필이 생성되는 것을 방지
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  -- 사용자 ID (Primary Key)
  -- auth.users.id를 참조하는 UUID
  -- ON DELETE CASCADE: auth.users에서 사용자가 삭제되면
  -- profiles 레코드도 함께 삭제됨 (데이터 정합성 유지)
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,

  -- 사용자 이메일 주소
  -- Supabase Auth가 가입 시 자동으로 auth.users.email에 저장하지만,
  -- profiles 테이블에도 저장하여 조회 성능을 높이고
  -- auth.users 테이블을 직접 조회할 필요를 없앰 (조인 최소화)
  email TEXT,

  -- 사용자 전체 이름
  -- 사용자가 프로필 설정에서 직접 입력하거나
  -- OAuth 제공자(Google, GitHub 등)로부터 가져온 이름
  full_name TEXT,

  -- 프로필 이미지 URL
  -- OAuth 제공자의 프로필 사진 URL 또는
  -- 사용자가 직접 업로드한 Supabase Storage URL
  avatar_url TEXT,

  -- OAuth 제공자 이름 (예: 'google', 'github', 'email')
  -- 마지막 로그인에 사용된 인증 방식을 기록
  -- 사용자 지원이나 통계 분석에 활용 가능
  provider TEXT,

  -- Stripe 고객 ID
  -- Stripe 결제 시스템에서 이 사용자를 식별하는 고유 ID
  -- Stripe Webhook에서 이 ID로 사용자를 찾아 구독 상태를 업데이트할 때 사용
  -- 초기값은 NULL (결제를 아직 안 한 사용자)
  stripe_customer_id TEXT,

  -- 구독 상태 (기본값: 'free')
  -- 가능한 값:
  --   'free'      - 무료 플랜 (구독 없음)
  --   'active'    - 정식 구독 중 (결제 정상)
  --   'past_due'  - 결제 실패 (연체)
  --   'canceled'  - 구독 취소됨
  --   'trialing'  - 체험 기간 중
  --
  -- subscription_status로 RLS 정책이나 UI 조건부 렌더링 가능
  -- 예: status가 'active'일 때만 프리미엄 기능 접근 허용
  subscription_status TEXT NOT NULL DEFAULT 'free',

  -- Stripe Price ID (구독 중인 상품의 가격 ID)
  -- 현재 사용자가 어떤 플랜(가격)을 구독 중인지 기록
  -- 예: 'price_monthly_001', 'price_yearly_001'
  price_id TEXT,

  -- 현재 구독 기간 종료일
  -- ISO 8601 형식의 타임스탬프
  -- 구독이 활성화된 기간의 끝을 나타냄
  -- Stripe Webhook에서 업데이트되며, UI에서 "다음 결제일" 표시에 사용
  current_period_end TIMESTAMP WITH TIME ZONE,

  -- 레코드 생성 시간 (자동 설정)
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

  -- 레코드 마지막 수정 시간 (자동 설정)
  -- 트리거로 자동 갱신 (아래 참조)
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. updated_at 자동 갱신 트리거
-- ----------------------------------------------------------------------------
-- PostgreSQL에는 MySQL의 ON UPDATE CURRENT_TIMESTAMP 같은 기능이 없어서
-- 트리거를 직접 만들어야 합니다.
-- 이 트리거는 profiles 테이블의 어떤 컬럼이든 UPDATE되면
-- updated_at 컬럼을 현재 시간으로 갱신합니다.
-- ----------------------------------------------------------------------------

-- 트리거 함수 생성 (아직 없으면)
-- 이 함수는 범용으로 설계되어 다른 테이블에도 재사용 가능
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- profiles 테이블에 트리거 연결
DROP TRIGGER IF EXISTS on_profiles_updated ON public.profiles;
CREATE TRIGGER on_profiles_updated
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Row Level Security (RLS) 설정
-- ----------------------------------------------------------------------------
-- RLS(Row Level Security)는 PostgreSQL의 강력한 보안 기능입니다.
-- 테이블 수준에서 "누가 어떤 행을 볼 수 있는지"를 세밀하게 제어합니다.
--
-- RLS가 없으면:   anon key로 누구나 모든 프로필을 조회/수정 가능
-- RLS를 적용하면: SQL 쿼리마다 조건을 검사하여 권한이 있는 행만 반환
--
-- Supabase에서는 anon key가 브라우저에 노출되므로,
-- RLS는 선택이 아닌 **필수**입니다!
-- ----------------------------------------------------------------------------

-- RLS 활성화
-- 이 ALTER TABLE을 실행하기 전까지는 RLS 정책이 적용되지 않음
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3a. SELECT 정책: 본인만 조회 가능
-- ----------------------------------------------------------------------------
-- auth.uid()는 현재 인증된 사용자의 UUID를 반환하는 Supabase 내장 함수
-- PostgreSQL의 current_setting('request.jwt.claim.sub')을 래핑한 것
--
-- 이 정책의 의미:
-- "profiles 테이블에서 id가 현재 로그인한 사용자와 같은 행만 SELECT 가능"
--
-- 만약 관리자도 모든 사용자를 조회해야 한다면:
-- - admin 클라이언트(service_role 키) 사용 → RLS 우회 (권장)
-- - 또는 별도의 ADMIN SELECT 정책 추가 (service_role이 더 깔끔)
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 3b. UPDATE 정책: 본인만 수정 가능
-- ----------------------------------------------------------------------------
-- INSERT 정책은 따로 만들지 않았습니다.
-- 이유: 보통 회원가입 시 Supabase Auth가 auth.users에 레코드를 생성하고,
-- 그 후 데이터베이스 트리거나 서버 로직이 profiles 레코드를 자동 생성합니다.
-- (별도의 handle_new_user() 트리거 함수로 처리)
--
-- 필요하다면 아래 INSERT 정책을 추가할 수 있습니다:
--   CREATE POLICY "Users can insert their own profile"
--     ON public.profiles FOR INSERT
--     WITH CHECK (auth.uid() = id);
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 3c. DELETE 정책: 본인만 삭제 가능 (선택 사항)
-- ----------------------------------------------------------------------------
-- 대부분의 SaaS에서는 사용자가 직접 프로필을 삭제하지 못하게 합니다.
-- (계정 삭제는 별도 프로세스로 처리)
-- 필요시 아래 주석을 해제하여 추가하세요:
--
-- CREATE POLICY "Users can delete their own profile"
--   ON public.profiles
--   FOR DELETE
--   USING (auth.uid() = id);
-- ----------------------------------------------------------------------------

-- ----------------------------------------------------------------------------
-- 4. 인덱스 (선택 사항, 성능 최적화)
-- ----------------------------------------------------------------------------
-- stripe_customer_id로 조회하는 경우가 많으므로 인덱스 추가
-- (Stripe Webhook에서 customer ID로 사용자 검색)
CREATE INDEX IF NOT EXISTS idx_profiles_stripe_customer_id
  ON public.profiles (stripe_customer_id);

-- subscription_status로 필터링하는 쿼리 성능 향상
CREATE INDEX IF NOT EXISTS idx_profiles_subscription_status
  ON public.profiles (subscription_status);

-- ----------------------------------------------------------------------------
-- 5. 신규 가입 시 프로필 자동 생성 트리거 (권장)
-- ----------------------------------------------------------------------------
-- 아래 트리거를 추가하면 auth.users에 새 사용자가 생성될 때마다
-- 자동으로 profiles 레코드가 생성됩니다.
-- (별도로 SQL 에디터에서 실행하거나, 이 마이그레이션에 포함)
--
-- CREATE OR REPLACE FUNCTION public.handle_new_user()
-- RETURNS TRIGGER AS $$
-- BEGIN
--   INSERT INTO public.profiles (id, email, full_name, avatar_url, provider)
--   VALUES (
--     NEW.id,
--     NEW.email,
--     COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'),
--     NEW.raw_user_meta_data ->> 'avatar_url',
--     NEW.raw_user_meta_data ->> 'provider'
--   );
--   RETURN NEW;
-- END;
-- $$ LANGUAGE plpgsql SECURITY DEFINER;
--
-- DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
-- CREATE TRIGGER on_auth_user_created
--   AFTER INSERT ON auth.users
--   FOR EACH ROW
--   EXECUTE FUNCTION public.handle_new_user();
-- ----------------------------------------------------------------------------
