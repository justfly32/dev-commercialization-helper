# 🚀 개발 상품화 도우미 (Dev Commercialization Helper)

> **Next.js 15 + Supabase Auth + Stripe 구독** 기반 **SaaS 보일러플레이트**
> 
> **"개발은 했는데, 어떻게 상품화하지?"** 라는 고민을 해결합니다.
> 
> 이 프로젝트 하나면 **회원가입/로그인 → 구독 결제 → 대시보드**까지 완성!

---

## 📋 목차

1. [이게 뭔가요?](#-이게-뭔가요)
2. [미리보기 (어떤 기능이 있나)](#-미리보기)
3. [기술 스택](#-기술-스택)
4. [프로젝트 구조](#-프로젝트-구조)
5. [시작하기 (초보자용)](#-시작하기-초보자용)
6. [Supabase 설정](#-supabase-설정)
7. [Stripe 설정](#-stripe-설정)
8. [OAuth 설정 (Google/Kakao 로그인)](#-oauth-설정-googlekakao-로그인)
9. [Vercel 배포](#-vercel-배포)
10. [개발 가이드](#-개발-가이드)
11. [파일별 상세 설명](#-파일별-상세-설명)
12. [문제 해결 (Troubleshooting)](#-문제-해결)

---

## 🎯 이게 뭔가요?

### 이 프로젝트가 해결하는 문제

```
"아이디어는 있는데, 실제로 사용자를 받고 돈을 받으려면
무엇부터 해야 하지?"

→ Supabase 가입, Stripe 연동, OAuth 설정, 배포...
   이 모든 걸 매번 프로젝트마다 반복해야 함
```

### 이 프로젝트가 제공하는 것

| 기능 | 설명 | 난이도 |
|------|------|--------|
| 🔐 **소셜 로그인** | Google / Kakao로 1초 회원가입 | ⭐ |
| 💳 **구독 결제** | Stripe로 월간/연간 자동 결제 | ⭐⭐ |
| 👤 **사용자 프로필** | Supabase DB에 자동 저장 | ⭐ |
| 📊 **대시보드** | 로그인한 사용자 전용 페이지 | ⭐ |
| 🚀 **Vercel 배포** | GitHub만 연결하면 자동 배포 | ⭐⭐ |

### 어떤 서비스에 쓰면 좋을까?

- AI/SaaS 구독 서비스 (월 $X 결제)
- 멤버십/프리미엄 콘텐츠
- API 키 판매/관리
- 크리에이터 구독 (Patreon 스타일)

---

## 👀 미리보기

### 사용자 흐름

```
[랜딩 페이지] → [로그인] → [가격 페이지] → [구독 결제] → [대시보드]
                                                      ↓
                                              [결제 관리] ← Stripe Portal
```

### 페이지 구성

| 경로 | 페이지 | 설명 |
|------|--------|------|
| `/` | **랜딩 페이지** | 서비스 소개 + 로그인/가입 링크 |
| `/login` | **로그인 페이지** | Google/Kakao 소셜 로그인 버튼 |
| `/pricing` | **가격 페이지** | 무료/프로 플랜 + 구독 버튼 |
| `/dashboard` | **대시보드** | 로그인 필수, 프로필 + 구독 상태 |

### API 라우트

| 경로 | 메서드 | 설명 |
|------|--------|------|
| `/auth/callback` | GET | OAuth 로그인 후 콜백 처리 |
| `/api/stripe/checkout` | POST | Stripe 결제 페이지 생성 |
| `/api/stripe/portal` | POST | Stripe 구독 관리 페이지 |
| `/api/stripe/webhook` | POST | Stripe 이벤트 수신 (서버→서버) |

---

## 🛠 기술 스택

### 핵심 스택

| 기술 | 버전 | 역할 | 공식 문서 |
|------|------|------|-----------|
| **Next.js** | 15+ | 웹 프레임워크 (App Router) | [nextjs.org](https://nextjs.org/docs) |
| **React** | 19+ | UI 라이브러리 | [react.dev](https://react.dev) |
| **TypeScript** | 5.5+ | 타입 안전성 | [typescriptlang.org](https://www.typescriptlang.org/docs/) |
| **Supabase** | 최신 | 인증 + 데이터베이스 | [supabase.com/docs](https://supabase.com/docs) |
| **Stripe** | 17+ | 결제 처리 | [stripe.com/docs](https://stripe.com/docs) |

### 인프라

| 서비스 | 역할 | 가격 |
|--------|------|------|
| **Vercel** | 웹 호스팅 + CI/CD | 무료 (Hobby) |
| **Supabase** | 인증 + PostgreSQL DB | 무료 (Free) |
| **Stripe** | 결제 + 구독 관리 | 성공 시 수수료 2.9%+$0.30 |
| **GitHub** | 소스 코드 관리 | 무료 |

---

## 📁 프로젝트 구조

```
dev-commercialization-helper/
├── 📂 app/                          # Next.js App Router 페이지
│   ├── 📂 api/
│   │   └── 📂 stripe/
│   │       ├── 📂 checkout/
│   │       │   └── route.ts         # 결제 세션 생성 API
│   │       ├── 📂 portal/
│   │       │   └── route.ts         # 구독 관리 페이지 API
│   │       └── 📂 webhook/
│   │           └── route.ts         # Stripe 웹훅 수신
│   ├── 📂 auth/
│   │   └── 📂 callback/
│   │       └── route.ts             # OAuth 콜백 처리
│   ├── 📂 dashboard/
│   │   └── page.tsx                 # 대시보드 (로그인 필수)
│   ├── 📂 login/
│   │   └── page.tsx                 # 로그인 페이지
│   ├── 📂 pricing/
│   │   └── page.tsx                 # 가격/구독 페이지
│   ├── layout.tsx                   # 루트 레이아웃
│   └── page.tsx                     # 랜딩 페이지 (첫 화면)
│
├── 📂 components/                   # 재사용 가능한 UI 컴포넌트
│   ├── AuthButtons.tsx              # 소셜 로그인 버튼
│   ├── BillingButton.tsx            # 결제 관리 버튼
│   └── SubscribeButton.tsx          # 구독 버튼
│
├── 📂 lib/                          # 라이브러리/유틸리티
│   ├── 📂 stripe/
│   │   └── server.ts                # Stripe 서버 인스턴스
│   └── 📂 supabase/
│       ├── admin.ts                 # 관리자 클라이언트 (RLS 우회)
│       ├── client.ts                # 브라우저 클라이언트
│       └── server.ts                # SSR 서버 클라이언트
│
├── 📂 supabase/
│   └── 📂 migrations/
│       └── 0001_init.sql            # 데이터베이스 초기화 SQL
│
├── middleware.ts                    # 요청마다 세션 갱신
├── next.config.ts                   # Next.js 설정
├── package.json                     # 의존성 목록
├── tsconfig.json                    # TypeScript 설정
└── .env.local                       # 환경 변수 (민감 정보)
```

---

## 🚀 시작하기 (초보자용)

> 아래 단계를 **하나씩 따라 하면** 30분 안에 모든 설정이 완료됩니다.

### 1단계: 프로젝트 클론

```bash
# 1) GitHub에서 내려받기
git clone https://github.com/justfly32/dev-commercialization-helper.git
cd dev-commercialization-helper

# 2) 의존성 설치
npm install
# 또는 (더 빠름): pnpm install
```

### 2단계: 환경 변수 설정

```bash
# 3) .env.example을 복사해서 .env.local 생성
cp .env.example .env.local

# 4) .env.local을 열어서 실제 값으로 채우기
#    (VSCode): code .env.local
#    (vi)    : vi .env.local
```

> ⚠️ `.env.local`은 절대 GitHub에 올리면 안 됩니다!
> `.gitignore`에 이미 등록되어 있어 자동으로 제외됩니다.

**채워야 할 값들:**

| 변수명 | 어디서 얻나? |
|--------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Dashboard > Settings > API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 위와 동일한 페이지 |
| `SUPABASE_SERVICE_ROLE_KEY` | 위와 동일한 페이지 (⚠️ 민감!) |
| `STRIPE_SECRET_KEY` | Stripe Dashboard > Developers > API keys |
| `STRIPE_WEBHOOK_SECRET` | Stripe CLI로 생성 (아래 설명) |
| `STRIPE_PRICE_PRO_MONTHLY` | Stripe Dashboard > Products에서 생성 |

### 3단계: 로컬에서 실행

```bash
# 개발 서버 실행
npm run dev

# 브라우저에서 확인
open http://localhost:3000
```

---

## 🔧 Supabase 설정

### 1. Supabase 프로젝트 생성

1. [supabase.com](https://supabase.com) 접속 → **Start a project**
2. 프로젝트 이름 입력 (예: `my-saas`)
3. **Database Password** 설정 (꼭 기억!)
4. Region은 **Asia Northeast 2 (Seoul)** 추천 (한국 사용자 대상 시)
5. **Create project** → 2~3분 대기

### 2. API 키 확인

1. Supabase Dashboard → **Project Settings** (⚙️)
2. 좌측 메뉴 → **API**
3. 아래 값을 `.env.local`에 복사:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public key` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role key` → `SUPABASE_SERVICE_ROLE_KEY`

### 3. 데이터베이스 테이블 생성

#### 방법 A: SQL 에디터 (초보자 추천)

1. Supabase Dashboard → **SQL Editor**
2. New query → `supabase/migrations/0001_init.sql` 파일 내용 복사 붙여넣기
3. **Run** 버튼 클릭

#### 방법 B: Supabase CLI (고급)

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

### 4. Auth 설정 (인증)

1. Supabase Dashboard → **Authentication** → **Providers**
2. 기본 제공: Email (이메일/비밀번호 로그인)

**Email 설정:**
- `Confirm email` → **OFF** (개발 중에는 꺼도 됨, 운영 시 ON)

### 5. Redirect URL 설정 (중요!)

1. Supabase Dashboard → **Authentication** → **URL Configuration**
2. **Site URL**: `http://localhost:3000` (개발), 배포 후 `https://your-domain.vercel.app`
3. **Redirect URLs**: `http://localhost:3000/auth/callback`

---

## 💳 Stripe 설정

### 1. Stripe 계정 생성

1. [stripe.com](https://stripe.com) 접속 → **Start now**
2. 이메일로 가입 (한국 계정 가능)
3. 대시보드 진입

### 2. API 키 확인

1. Stripe Dashboard → **Developers** → **API keys**
2. `Secret key`(`sk_test_...`) → `.env.local`의 `STRIPE_SECRET_KEY`

### 3. 상품(Product) 생성

1. Stripe Dashboard → **Products** → **Add product**
2. 이름: `Pro Plan`
3. 가격: `$9.99/month` (또는 원하는 가격)
4. **Save product**
5. 생성된 **Price ID**(`price_...`) → `.env.local`의 `STRIPE_PRICE_PRO_MONTHLY`

### 4. 웹훅 설정 (개발 환경)

#### 방법 A: Stripe CLI (로컬 개발, 추천)

```bash
# Stripe CLI 설치
brew install stripe/stripe-cli/stripe

# 로그인
stripe login

# 웹훅 포워딩
stripe listen --forward-to localhost:3000/api/stripe/webhook

# 출력된 whsec_... 값을 .env.local의 STRIPE_WEBHOOK_SECRET에 복사
```

#### 방법 B: Stripe Dashboard (프로덕션)

1. Stripe Dashboard → **Developers** → **Webhooks** → **Add endpoint**
2. Endpoint URL: `https://your-domain.vercel.app/api/stripe/webhook`
3. Listen to events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
4. **Signing secret** 확인 → `.env.local`의 `STRIPE_WEBHOOK_SECRET`

---

## 🔑 OAuth 설정 (Google/Kakao 로그인)

### Google 로그인 설정

1. [Google Cloud Console](https://console.cloud.google.com) 접속
2. 새 프로젝트 생성 또는 기존 프로젝트 선택
3. **APIs & Services** → **Credentials**
4. **Create Credentials** → **OAuth 2.0 Client IDs**
5. **Application type**: Web Application
6. **Authorized redirect URIs**:
   ```
   https://<your-project>.supabase.co/auth/v1/callback
   ```
   (`<your-project>`는 Supabase 프로젝트 참조 ID)
7. 생성된 **Client ID**와 **Client Secret** 복사

8. Supabase Dashboard → **Authentication** → **Providers** → **Google**
9. **Enabled** ON
10. Client ID / Secret 입력
11. **Save**

### Kakao 로그인 설정

1. [Kakao Developers](https://developers.kakao.com) 접속
2. **내 애플리케이션** → **애플리케이션 추가하기**
3. **앱 키** → **REST API 키** 복사
4. **제품 설정** → **카카오 로그인**
5. **활성화 설정** ON
6. **Redirect URI**:
   ```
   https://<your-project>.supabase.co/auth/v1/callback
   ```

7. Supabase Dashboard → **Authentication** → **Providers** → **Kakao**
8. **Enabled** ON
9. Client ID: Kakao REST API 키 입력
10. **Save**

> ⚠️ 카카오는 **Client Secret**이 필요 없습니다. Client ID만 입력하면 됩니다.

---

## 🌐 Vercel 배포

### 1. GitHub에 푸시

```bash
# 프로젝트 루트에서
git init
git add .
git commit -m "🎉 초기 설정: Supabase Auth + Stripe 구독 보일러플레이트"

# GitHub에 새 레포 생성한 후
git remote add origin https://github.com/your-username/dev-commercialization-helper.git
git push -u origin main
```

### 2. Vercel import

1. [vercel.com](https://vercel.com) 접속
2. **Add New** → **Project**
3. GitHub 레포지토리 선택
4. **Environment Variables**에 `.env.local`의 모든 값 입력
5. **Deploy** 클릭

### 3. Supabase Redirect URL 업데이트

1. Vercel 배포 후 **도메인** 확인 (`https://xxx.vercel.app`)
2. Supabase Dashboard → Authentication → URL Configuration
3. **Site URL**: `https://xxx.vercel.app` (Vercel 도메인)
4. **Redirect URLs**: `https://xxx.vercel.app/auth/callback`
5. **Save**

---

## 📚 개발 가이드

### 파일 수정 방법

```bash
# 개발 서버 실행 (변경 시 자동 반영)
npm run dev
```

Next.js는 **Hot Module Replacement(HMR)** 을 지원해서, 파일 수정 시 브라우저가 자동으로 새로고침됩니다.

### 새 페이지 추가

`app/` 폴더에 폴더를 만들고 `page.tsx` 파일을 추가하면 됩니다:

```typescript
// app/about/page.tsx
export default function AboutPage() {
  return <h1>소개 페이지</h1>;
}
```

→ `http://localhost:3000/about` 에서 확인 가능

### 새 API 라우트 추가

`app/api/` 폴더에 `route.ts` 파일을 추가:

```typescript
// app/api/hello/route.ts
export async function GET() {
  return Response.json({ message: 'Hello!' });
}
```

→ `http://localhost:3000/api/hello` 에서 확인 가능

### 데이터베이스에 새 컬럼 추가

1. Supabase Dashboard → **SQL Editor**
2. `ALTER TABLE profiles ADD COLUMN ...` 실행
3. 필요하면 TypeScript 타입도 추가

---

## 📄 파일별 상세 설명

> 각 파일의 상단에 **한국어로 상세한 설명 주석**이 포함되어 있습니다.
> 아래는 전체 구조를 한눈에 보는 요약입니다.

### Supabase 관련 (`lib/supabase/`)

| 파일 | 설명 |
|------|------|
| `client.ts` | 브라우저에서 Supabase에 접근할 때 사용합니다. `createBrowserClient()`로 생성하며, RLS(Row Level Security)가 데이터를 보호합니다. |
| `server.ts` | 서버 컴포넌트/API 라우트에서 Supabase에 접근할 때 사용합니다. 쿠키를 통해 사용자 세션을 관리합니다. |
| `admin.ts` | Service Role Key로 Supabase에 접근합니다. **RLS를 우회**하므로 Stripe 웹훅 등 신뢰할 수 있는 서버 코드에서만 사용해야 합니다. |

### Stripe 관련 (`lib/stripe/`, `app/api/stripe/`)

| 파일 | 설명 |
|------|------|
| `server.ts` | Stripe SDK 초기화 (API 버전 고정) |
| `checkout/route.ts` | 결제 페이지 생성 API. 사용자가 구독 버튼을 누르면 Stripe Checkout 페이지로 이동시킵니다. |
| `portal/route.ts` | 구독 관리 페이지 API. 사용자가 자신의 구독을 변경/취소할 수 있는 Stripe Portal로 이동시킵니다. |
| `webhook/route.ts` | Stripe에서 보내는 이벤트를 수신합니다. 서명 검증 후 DB에 구독 상태를 업데이트합니다. |

### 페이지 (`app/`)

| 파일 | 설명 |
|------|------|
| `page.tsx` (루트) | 랜딩 페이지. 서버 컴포넌트. |
| `login/page.tsx` | 로그인 페이지. AuthButtons 컴포넌트 렌더링. |
| `pricing/page.tsx` | 가격/구독 페이지. SubscribeButton 포함. |
| `dashboard/page.tsx` | 대시보드. SSR 인증, 프로필 조회, 구독 상태 표시. |

### 컴포넌트 (`components/`)

| 파일 | 설명 |
|------|------|
| `AuthButtons.tsx` | Google/Kakao OAuth 버튼. 클라이언트 컴포넌트. |
| `SubscribeButton.tsx` | Stripe Checkout 호출 버튼. |
| `BillingButton.tsx` | Stripe Portal 호출 버튼. |

### 기타

| 파일 | 설명 |
|------|------|
| `middleware.ts` | 모든 요청에서 Supabase 세션 쿠키를 갱신합니다. `/dashboard/:path*` 경로 보호. |
| `supabase/migrations/0001_init.sql` | `profiles` 테이블 생성 + RLS 정책 + 인덱스. |

---

## 🔍 문제 해결 (Troubleshooting)

### "Supabase URL이 잘못됐어요"

.env.local의 `NEXT_PUBLIC_SUPABASE_URL`이 Supabase Dashboard의 **Project URL**과 정확히 일치하는지 확인하세요.
`https://`로 시작하고, 끝에 `/`가 없어야 합니다.

### "로그인이 안 돼요"

1. Supabase → Authentication → Providers에서 **Google/Kakao가 Enabled**인지 확인
2. **Redirect URL**에 `http://localhost:3000/auth/callback`이 등록되어 있는지 확인
3. 브라우저 개발자 도구(F12) → Console에서 에러 메시지 확인

### "Stripe 결제가 안 돼요"

1. `.env.local`의 `STRIPE_SECRET_KEY`가 `sk_test_`로 시작하는지 확인 (테스트 모드)
2. Stripe Dashboard에서 **테스트 모드**가 켜져 있는지 확인 (좌측 상단 토글)
3. Stripe CLI로 웹훅이 정상 수신되는지 확인: `stripe trigger checkout.session.completed`

### "빌드가 실패해요"

```bash
# 의존성 재설치
rm -rf node_modules .next
npm install

# 타입 에러 확인
npm run lint

# 다시 빌드
npm run build
```

### "Vercel 배포 후 로그인이 안 돼요"

Supabase → Authentication → URL Configuration에서:
- **Site URL**: Vercel 도메인으로 업데이트 (예: `https://my-saas.vercel.app`)
- **Redirect URLs**: Vercel 도메인 + `/auth/callback` 추가

---

## 📝 라이선스

MIT License — 자유롭게 사용, 수정, 배포하세요. 상업적 사용도 가능합니다.

---

## 🙋 질문이 있다면?

이 프로젝트는 **초보자도 따라 할 수 있도록** 모든 코드에 한국어 상세 주석이 포함되어 있습니다.

- 각 파일을 열어보면 **상단에 해당 파일의 역할과 동작 방식**이 설명되어 있습니다
- 함수마다 **파라미터, 반환값, 사용 예시**가 주석으로 달려 있습니다
- `@supabase/ssr` 공식 문서: https://supabase.com/docs/guides/auth/server-side/nextjs
- Stripe 공식 문서: https://stripe.com/docs
