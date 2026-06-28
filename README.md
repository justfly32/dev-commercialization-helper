# 🚀 개발 상품화 도우미 (Dev Commercialization Helper)

> **Next.js 15 + Supabase Auth + Stripe + Toss Payments 기반 SaaS 보일러플레이트**
> 
> **"개발은 했는데, 어떻게 상품화하지?"** 라는 고민을 해결합니다.
> 
> - **Stripe**: 해외 카드 / 글로벌 사용자 결제
> - **Toss Payments**: 네이버페이 / 카카오페이 / 신용카드 / 토스페이 (한국 사용자)
> - **두 결제 수단 병행 운영** — 사용자가 선택 가능!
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
8. [Toss Payments 설정 (네이버페이/카카오페이)](#-toss-payments-설정-네이버페이카카오페이)
9. [OAuth 설정 (Google/Kakao 로그인)](#-oauth-설정-googlekakao-로그인)
10. [Vercel 배포](#-vercel-배포)
11. [개발 가이드](#-개발-가이드)
12. [파일별 상세 설명](#-파일별-상세-설명)
13. [문제 해결 (Troubleshooting)](#-문제-해결)

---

## 🎯 이게 뭔가요?

### 이 프로젝트가 해결하는 문제

```
"아이디어는 있는데, 실제로 사용자를 받고 돈을 받으려면
무엇부터 해야 하지?"

→ Supabase 가입, Stripe/Toss 연동, OAuth 설정, 배포...
   이 모든 걸 매번 프로젝트마다 반복해야 함
→ 한국 사용자는 네이버페이/카카오페이를 원하는데,
   Stripe는 지원 안 함 → Toss Payments 추가
```

### 이 프로젝트가 제공하는 것

| 기능 | 설명 | 난이도 |
|------|------|--------|
| 🔐 **소셜 로그인** | Google / Kakao로 1초 회원가입 | ⭐ |
| 💳 **Stripe 구독** | 해외 카드 결제 (Visa/Master/Amex) | ⭐⭐ |
| 💰 **Toss Payments** | 네이버페이 / 카카오페이 / 신용카드 / 토스페이 | ⭐⭐ |
| 👤 **사용자 프로필** | Supabase DB에 자동 저장 | ⭐ |
| 📊 **대시보드** | 로그인한 사용자 전용 페이지 | ⭐ |
| 🚀 **Vercel 배포** | GitHub만 연결하면 자동 배포 | ⭐⭐ |

### Stripe vs Toss Payments — 어떻게 선택하나?

| 항목 | Stripe | Toss Payments |
|------|--------|---------------|
| **대상** | 해외 사용자 (글로벌) | **한국 사용자** |
| **네이버페이** | ❌ 미지원 | ✅ 지원 |
| **카카오페이** | ❌ 미지원 | ✅ 지원 |
| **신용카드** | ✅ Visa/Master/Amex | ✅ 국내 카드 (BC/삼성/현대 등) |
| **토스페이** | ❌ 미지원 | ✅ 지원 |
| **간편 결제** | Apple Pay, Google Pay | 네이버페이, 카카오페이, 토스 |
| **수수료** | 2.9% + $0.30 | 2.75% (건당) |
| **정산 주기** | 7일 (한국) | 익일 (한국) |
| **정기결제** | ✅ Subscription | ✅ 빌링키 기반 |

> **💡 이 프로젝트는 Stripe와 Toss Payments를 병행 지원합니다.**
> 사용자가 가격 페이지에서 원하는 결제 수단을 선택할 수 있습니다.

### 어떤 서비스에 쓰면 좋을까?

- AI/SaaS 구독 서비스 (월 $X 결제)
- 멤버십/프리미엄 콘텐츠
- API 키 판매/관리
- 크리에이터 구독 (Patreon 스타일)

---

## 👀 미리보기

### 사용자 흐름

```
[랜딩 페이지] → [로그인] → [가격 페이지]
                              ├── 💳 Stripe (해외 카드) → [Stripe Checkout] → [대시보드]
                              └── 💰 Toss (네이버페이/카카오) → [Toss 결제창] → [대시보드]
                                                                               ↓
                                                                       [결제 관리] ← Stripe Portal / Toss 빌링
```

### 페이지 구성

| 경로 | 페이지 | 설명 |
|------|--------|------|
| `/` | **랜딩 페이지** | 서비스 소개 + 로그인/가입 링크 |
| `/login` | **로그인 페이지** | Google/Kakao 소셜 로그인 버튼 |
| `/pricing` | **가격 페이지** | 무료/프로 플랜 + Stripe 구독 + Toss 결제 |
| `/dashboard` | **대시보드** | 로그인 필수, 프로필 + 구독 상태 + 결제 수단 |

### API 라우트

| 경로 | 메서드 | 설명 |
|------|--------|------|
| `/auth/callback` | GET | OAuth 로그인 후 콜백 처리 |
| **Stripe** | | |
| `/api/stripe/checkout` | POST | Stripe 결제 페이지 생성 |
| `/api/stripe/portal` | POST | Stripe 구독 관리 페이지 |
| `/api/stripe/webhook` | POST | Stripe 이벤트 수신 (서버→서버) |
| **Toss Payments** | | |
| `/api/toss/confirm` | POST | Toss 결제 승인 |
| `/api/toss/billing` | POST | Toss 빌링키 발급 (정기결제용) |
| `/api/toss/success` | GET | Toss 결제 성공 콜백 |
| `/api/toss/webhook` | POST | Toss 웹훅 수신 (서버→서버) |

---

## 🛠 기술 스택

### 핵심 스택

| 기술 | 버전 | 역할 | 공식 문서 |
|------|------|------|-----------|
| **Next.js** | 15+ | 웹 프레임워크 (App Router) | [nextjs.org](https://nextjs.org/docs) |
| **React** | 19+ | UI 라이브러리 | [react.dev](https://react.dev) |
| **TypeScript** | 5.5+ | 타입 안전성 | [typescriptlang.org](https://www.typescriptlang.org/docs/) |
| **Supabase** | 최신 | 인증 + 데이터베이스 | [supabase.com/docs](https://supabase.com/docs) |
| **Stripe** | 17+ | 해외 결제 처리 | [stripe.com/docs](https://stripe.com/docs) |
| **Toss Payments** | 최신 | 국내 결제 (네이버페이/카카오페이/카드) | [docs.tosspayments.com](https://docs.tosspayments.com) |

### 인프라

| 서비스 | 역할 | 가격 |
|--------|------|------|
| **Vercel** | 웹 호스팅 + CI/CD | 무료 (Hobby) |
| **Supabase** | 인증 + PostgreSQL DB | 무료 (Free) |
| **Stripe** | 글로벌 결제 + 구독 관리 | 성공 시 수수료 2.9%+$0.30 |
| **Toss Payments** | 국내 결제 (네이버페이/카카오) | 성공 시 수수료 2.75% |
| **GitHub** | 소스 코드 관리 | 무료 |

---

## 📁 프로젝트 구조

```
dev-commercialization-helper/
├── 📂 app/                          # Next.js App Router 페이지
│   ├── 📂 api/
│   │   ├── 📂 stripe/
│   │   │   ├── checkout/route.ts    # Stripe 결제 세션 생성 API
│   │   │   ├── portal/route.ts      # Stripe 구독 관리 API
│   │   │   └── webhook/route.ts     # Stripe 웹훅 수신
│   │   └── 📂 toss/
│   │       ├── confirm/route.ts     # Toss 결제 승인 API
│   │       ├── billing/route.ts     # Toss 빌링키 발급 API
│   │       ├── success/route.ts     # Toss 결제 성공 콜백
│   │       └── webhook/route.ts     # Toss 웹훅 수신
│   ├── 📂 auth/callback/route.ts    # OAuth 콜백 처리
│   ├── dashboard/page.tsx           # 대시보드 (로그인 필수)
│   ├── login/page.tsx               # 로그인 페이지
│   ├── pricing/page.tsx             # 가격/구독 페이지 (Stripe + Toss)
│   ├── layout.tsx                   # 루트 레이아웃
│   └── page.tsx                     # 랜딩 페이지
│
├── 📂 components/                   # 재사용 가능한 UI 컴포넌트
│   ├── AuthButtons.tsx              # 소셜 로그인 버튼
│   ├── SubscribeButton.tsx          # Stripe 구독 버튼
│   ├── BillingButton.tsx            # Stripe 결제 관리 버튼
│   ├── TossPaymentWidget.tsx        # Toss 결제 위젯 (네이버페이/카카오/카드)
│   └── TossPortalButton.tsx         # Toss 빌링 관리 버튼
│
├── 📂 lib/
│   ├── 📂 stripe/
│   │   └── server.ts                # Stripe 서버 인스턴스
│   ├── 📂 toss/
│   │   └── server.ts                # Toss Payments API 클라이언트
│   └── 📂 supabase/
│       ├── admin.ts                 # 관리자 클라이언트 (RLS 우회)
│       ├── client.ts                # 브라우저 클라이언트
│       └── server.ts                # SSR 서버 클라이언트
│
├── supabase/migrations/
│   └── 0001_init.sql                # 데이터베이스 초기화 SQL
│
├── middleware.ts                    # 요청마다 세션 갱신 + 경로 보호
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
| `TOSS_SECRET_KEY` | Toss 개발자센터 > API 키 |
| `NEXT_PUBLIC_TOSS_CLIENT_KEY` | Toss 개발자센터 > API 키 (클라이언트용) |
| `TOSS_WEBHOOK_SECRET` | Toss 개발자센터 > 웹훅 설정 |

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

## 💰 Toss Payments 설정 (네이버페이/카카오페이)

> Toss Payments(토스페이먼츠)는 한국형 결제를 지원합니다.
> 네이버페이, 카카오페이, 신용카드(BC/삼성/현대 등), 토스페이를 한 번에 연동할 수 있습니다.

### Toss Payments vs Stripe — 왜 둘 다 필요한가?

```
한국 사용자: 네이버페이/카카오페이로 결제하고 싶어함
     → Toss Payments 필요 (Stripe는 네이버페이 미지원)

해외 사용자: Visa/Master로 결제하고 싶어함
     → Stripe 필요 (Toss는 해외 카드 수수료 높음)

→ 이 프로젝트는 둘 다 지원! 사용자가 선택
```

### 1. Toss Payments 계정 생성

1. [Toss 개발자센터](https://developers.tosspayments.com) 접속
2. **시작하기** → **회원가입** (토스 계정 필요)
3. 대시보드 진입 → **비즈니스 시작하기**
4. **결제 연동** → **새 프로젝트** → 프로젝트 이름 입력

### 2. API 키 확인

1. Toss 개발자센터 → 프로젝트 선택 → **API 키**
2. 두 가지 키 확인:

| 키 | 변수명 | 용도 |
|----|--------|------|
| **Secret Key** (`sk_...`) | `TOSS_SECRET_KEY` | 서버에서 결제 승인/취소에 사용 |
| **Client Key** (`test_ck_...`) | `NEXT_PUBLIC_TOSS_CLIENT_KEY` | 브라우저에서 결제 위젯 표시에 사용 |

> ⚠️ **Secret Key**는 절대 클라이언트에 노출되면 안 됩니다!
> 브라우저에서는 `Client Key`만 사용하고, Secret Key는 서버 API에서만 사용합니다.

#### .env.local에 추가:

```
# Toss Payments (네이버페이/카카오페이/신용카드)
TOSS_SECRET_KEY=sk_xxxxxxxxxxxxxxxxxxxx
NEXT_PUBLIC_TOSS_CLIENT_KEY=test_ck_xxxxxxxxxxxxxxxxxxxx
TOSS_WEBHOOK_SECRET=your_webhook_secret
```

> **테스트 모드**: 키가 `test_`로 시작하면 테스트 환경입니다.
> 실제 결제가 이루어지지 않으므로 **개발 중에는 test 키를 사용**하세요.
> 운영 배포 시에는 `live_`로 시작하는 키로 교체하세요.

### 3. 웹훅 설정

> 웹훅은 결제 완료/취소/구독 갱신 등 **이벤트를 서버가 실시간으로 수신**하는 기능입니다.

1. Toss 개발자센터 → 프로젝트 → **웹훅**
2. **웹훅 발송** → **ON**
3. **웹훅 URL**: `https://your-domain.vercel.app/api/toss/webhook`
4. (로컬 테스트 시) **웹훅 시크릿** → 원하는 값 입력 → `.env.local`의 `TOSS_WEBHOOK_SECRET`에 저장

#### 로컬 개발에서 웹훅 테스트하기

```bash
# 방법 1: Toss Dashboard에서 웹훅 URL을 localhost로 설정할 수 없으므로
#         ngrok이나 Cloudflare Tunnel 사용

# ngrok 설치 및 실행
brew install ngrok
ngrok http 3000
# → https://xxx.ngrok-free.app (임시 URL)

# 이 URL을 Toss 웹훅 URL에 등록:
# https://xxx.ngrok-free.app/api/toss/webhook

# 방법 2: 직접 웹훅 트리거 (개발 중)
# Toss 결제 후 자동으로 웹훅이 전송되므로,
# 실제 결제 테스트를 해보면 됩니다 (test 키 사용 시 실제 과금 안 됨)
```

### 4. 결제 흐름 이해하기

Toss Payments의 결제 흐름은 Stripe와 다릅니다:

```
┌─ Stripe 방식 ─────────────────────────────────────────────┐
│   서버가 Checkout Session 생성 → 사용자가 Stripe 페이지로   │
│   리다이렉트 → 결제 → Stripe가 서버로 리다이렉트            │
└──────────────────────────────────────────────────────────┘

┌─ Toss 방식 ───────────────────────────────────────────────┐
│   페이지에 결제 위젯 내장 → 사용자가 위젯에서 결제 수단 선택  │
│   → Toss 결제창 → 성공 시 /api/toss/success 콜백           │
│   → 서버가 /api/toss/confirm 호출 → 최종 승인               │
└──────────────────────────────────────────────────────────┘
```

**차이점**: Toss는 **클라이언트에서 결제 → 서버에서 승인**하는 2단계 구조입니다.
- 1단계 (클라이언트): `TossPaymentWidget`에서 결제 수단 선택 → Toss 결제창 → 성공
- 2단계 (서버): `/api/toss/success`에서 받은 `paymentKey`로 `/api/toss/confirm` 호출 → 최종 승인

### 5. 정기결제 (빌링) 이해하기

Toss에서 정기결제(구독)는 "빌링키" 방식으로 동작합니다:

1. **빌링키 발급**: 사용자가 최초 1회 결제수단 등록 → Toss가 `billingKey` 발급
2. **정기 과금**: 서버가 `billingKey`로 매월 Toss API 호출 → 자동 결제
3. **빌링키 관리**: `/api/toss/billing`로 키 발급, `/api/toss/webhook`로 상태 변경 수신

```
[빌링키 등록]
사용자 → TossPaymentWidget → 결제수단 등록 → billingKey 발급 → DB 저장

[정기 과금 (매월)]
서버의 cron 또는 스케줄러 → toss.paymentConfirm(billingKey, amount) → 결제 완료
```

### 6. 테스트 결제 방법

Toss는 **테스트 모드**에서 가상 결제를 지원합니다:

```bash
# test 키 사용 시 아래 카드 번호로 테스트 가능

# 성공 테스트: 1111-1111-1111-1111 (아무 만료일/CVC)
# 실패 테스트: 2222-2222-2222-2222 (결제 실패 시뮬레이션)
# 네이버페이: 테스트 환경에서는 네이버페이 로그인 필요 없이 자동 성공
# 카카오페이: 테스트 환경에서는 카카오톡 로그인 필요 없이 자동 성공
```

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
cd ~/projects/dev-commercialization-helper
git add .
git commit -m "🎉 초기 설정: Stripe + Toss Payments 병행 구독 시스템"
git remote add origin https://github.com/your-username/dev-commercialization-helper.git
git push -u origin main
```

### 2. Vercel import

1. [vercel.com](https://vercel.com) 접속
2. **Add New** → **Project**
3. GitHub 레포지토리 선택
4. **Environment Variables**에 `.env.local`의 **모든 값** 입력 (Stripe + Toss 모두!)
5. **Deploy** 클릭

### 3. Supabase Redirect URL 업데이트

1. Vercel 배포 후 **도메인** 확인 (`https://xxx.vercel.app`)
2. Supabase Dashboard → Authentication → URL Configuration
3. **Site URL**: `https://xxx.vercel.app` (Vercel 도메인)
4. **Redirect URLs**: `https://xxx.vercel.app/auth/callback`
5. **Save**

### 4. Toss 웹훅 URL 업데이트

1. Toss 개발자센터 → 프로젝트 → **웹훅**
2. 웹훅 URL을 Vercel 도메인으로 변경:
   ```
   https://xxx.vercel.app/api/toss/webhook
   ```
3. **저장**

### 5. Stripe 웹훅 URL 업데이트

1. Stripe Dashboard → **Developers** → **Webhooks**
2. Endpoint URL 업데이트:
   ```
   https://xxx.vercel.app/api/stripe/webhook
   ```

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

### 결제 수단 추가/변경

**Stripe만 사용하려면** → `app/pricing/page.tsx`에서 `TossPaymentWidget` 제거

**Toss만 사용하려면** → `app/pricing/page.tsx`에서 `SubscribeButton` 제거

**둘 다 사용** (기본값) → 그대로 유지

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
| `client.ts` | 브라우저에서 Supabase에 접근. `createBrowserClient()`로 생성, RLS가 데이터 보호 |
| `server.ts` | 서버 컴포넌트/API 라우트에서 Supabase 접근. 쿠키 기반 세션 관리 |
| `admin.ts` | Service Role Key로 Supabase 접근. **RLS 우회** — 웹훅에서만 사용 |

### Stripe 관련 (`lib/stripe/`, `app/api/stripe/`)

| 파일 | 설명 |
|------|------|
| `lib/server.ts` | Stripe SDK 초기화 (API 버전 고정) |
| `checkout/route.ts` | 결제 페이지 생성 API. Stripe Checkout 페이지로 이동 |
| `portal/route.ts` | 구독 관리 페이지 API. Stripe Customer Portal로 이동 |
| `webhook/route.ts` | Stripe 이벤트 수신. 서명 검증 후 DB 업데이트 |

### Toss Payments 관련 (`lib/toss/`, `app/api/toss/`)

| 파일 | 설명 |
|------|------|
| `lib/server.ts` | Toss Payments API 클라이언트 (결제승인/빌링키/조회/취소) |
| `confirm/route.ts` | 결제 승인 API. `paymentKey`로 결제 최종 승인 |
| `billing/route.ts` | 빌링키 발급 API. 정기결제(구독)용 키 등록 |
| `success/route.ts` | 결제 성공 콜백. Toss 결제 후 리다이렉트 수신 |
| `webhook/route.ts` | Toss 웹훅 수신. 서명 검증 후 DB 업데이트 |

### 페이지 (`app/`)

| 파일 | 설명 |
|------|------|
| `page.tsx` (루트) | 랜딩 페이지. 서버 컴포넌트 |
| `login/page.tsx` | 로그인 페이지. AuthButtons 렌더링 |
| `pricing/page.tsx` | 가격 페이지. Stripe + Toss 결제 수단 모두 표시 |
| `dashboard/page.tsx` | 대시보드. SSR 인증, 프로필 + 구독 상태 + 결제 수단 정보 |

### 컴포넌트 (`components/`)

| 파일 | 설명 |
|------|------|
| `AuthButtons.tsx` | Google/Kakao OAuth 버튼. 클라이언트 컴포넌트 |
| `SubscribeButton.tsx` | Stripe Checkout 호출 버튼 |
| `BillingButton.tsx` | Stripe Portal 호출 버튼 |
| `TossPaymentWidget.tsx` | **Toss 결제 위젯**. 네이버페이/카카오페이/신용카드/토스페이 UI |
| `TossPortalButton.tsx` | Toss 빌링 관리 버튼 |

### 기타

| 파일 | 설명 |
|------|------|
| `middleware.ts` | 모든 요청에서 Supabase 세션 쿠키 갱신. `/dashboard/:path*` 보호 |
| `supabase/migrations/0001_init.sql` | `profiles` 테이블 생성 + RLS 정책 + 인덱스 |

---

## 🔍 문제 해결 (Troubleshooting)

### "Supabase URL이 잘못됐어요"

`.env.local`의 `NEXT_PUBLIC_SUPABASE_URL`이 Supabase Dashboard의 **Project URL**과 정확히 일치하는지 확인하세요.
`https://`로 시작하고, 끝에 `/`가 없어야 합니다.

### "로그인이 안 돼요"

1. Supabase → Authentication → Providers에서 **Google/Kakao가 Enabled**인지 확인
2. **Redirect URL**에 `http://localhost:3000/auth/callback`이 등록되어 있는지 확인
3. 브라우저 개발자 도구(F12) → Console에서 에러 메시지 확인

### "Stripe 결제가 안 돼요"

1. `.env.local`의 `STRIPE_SECRET_KEY`가 `sk_test_`로 시작하는지 확인 (테스트 모드)
2. Stripe Dashboard에서 **테스트 모드**가 켜져 있는지 확인 (좌측 상단 토글)
3. Stripe CLI로 웹훅이 정상 수신되는지 확인: `stripe trigger checkout.session.completed`

### "Toss 결제 (네이버페이)가 안 돼요"

1. `.env.local`의 키 확인:
   - `TOSS_SECRET_KEY`: `test_sk_...` 또는 `sk_...`로 시작
   - `NEXT_PUBLIC_TOSS_CLIENT_KEY`: `test_ck_...` 또는 `ck_...`로 시작
2. Toss 개발자센터 → 프로젝트 → **API 키**에서 키가 올바른지 확인
3. **테스트 모드**가 활성화되어 있는지 확인 (키가 `test_`로 시작)
4. 브라우저 콘솔에서 Toss SDK 에러 확인

### "Toss 웹훅이 안 와요"

1. Toss 개발자센터 → 프로젝트 → **웹훅**에서 URL이 올바른지 확인
2. 로컬 개발 시 ngrok/Cloudflare Tunnel로 외부 URL이 필요한 점 주의
3. 웹훅 시크릿이 `.env.local`의 `TOSS_WEBHOOK_SECRET`과 일치하는지 확인

### "Stripe와 Toss 중 어떤 걸 써야 하나요?"

- **해외 사용자**가 주 타겟 → **Stripe** (Visa/Master/Amex, Apple Pay, Google Pay)
- **한국 사용자**가 주 타겟 → **Toss Payments** (네이버페이/카카오페이/국내카드)
- **둘 다** → Stripe + Toss 병행 (이 프로젝트 기본값)
  - 가격 페이지에서 사용자가 선택
  - Stripe는 글로벌, Toss는 한국 특화 결제 수단 제공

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

### "Vercel 배포 후 Toss 결제가 안 돼요"

환경 변수를 Vercel에 등록했는지 확인:
1. Vercel Dashboard → 프로젝트 → **Settings** → **Environment Variables**
2. 다음 변수들이 모두 등록되어 있는지 확인:
   - `NEXT_PUBLIC_TOSS_CLIENT_KEY`
   - `TOSS_SECRET_KEY`
   - `TOSS_WEBHOOK_SECRET`
3. **Production** 환경에도 등록되어야 함 (Preview만 등록하지 않도록 주의)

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
- Toss Payments 공식 문서: https://docs.tosspayments.com
