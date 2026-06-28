// =============================================================================
// 🔧 Stripe Billing Portal Session 생성 API
// =============================================================================
//
// 【이 파일의 역할】
// 사용자가 "구독 관리" 버튼을 누르면 → 이 API가 호출되어
// Stripe Billing Portal 세션을 생성하고 → 사용자를 구독 관리 페이지로 리다이렉트합니다.
//
// 【Billing Portal vs Checkout 차이점】
//
// ┌──────────────────────┬─────────────────────────────┬──────────────────────────────┐
// │       항목           │     Billing Portal          │      Checkout Session        │
// ├──────────────────────┼─────────────────────────────┼──────────────────────────────┤
// │ 주요 목적            │ 기존 구독 관리              │ 신규 결제/구독 시작           │
// │ 사용 시점            │ 이미 구독 중인 사용자       │ 아직 구독하지 않은 사용자     │
// │ 제공 기능            │ 플랜 변경, 해지, 결제수단   │ 신규 결제, 결제 수단 등록     │
// │                      │ 변경, 영수증 조회           │                              │
// │ customer_id 필요     │ ✅ 필수 (기존 고객)         │ ❌ 선택 (없으면 새로 생성)   │
// │ return_url           │ 필수 (포털에서 나올 곳)     │ success_url (성공 시)         │
// └──────────────────────┴─────────────────────────────┴──────────────────────────────┘
//
//   💡 정리:
//   - Checkout = "결제하러 가기"  → 신규 가입/결제
//   - Portal   = "설정 보러 가기" → 기존 구독 관리
//
// 【return_url의 의미】
// 사용자가 Billing Portal에서 작업을 마치고 "돌아가기" 버튼을 누르면
// 이 URL로 리다이렉트됩니다. 보통 대시보드나 설정 페이지를 지정합니다.
//
//   예: return_url = 'https://myapp.com/dashboard'
//   → 사용자가 플랜 변경 완료 후 대시보드로 돌아감
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';

import { stripe } from '@/lib/stripe/server';

/**
 * POST /api/stripe/portal
 *
 * Stripe Billing Portal 세션을 생성하고 URL을 반환합니다.
 * 이 URL로 리다이렉트하면 Stripe가 호스팅하는 구독 관리 페이지가 열립니다.
 *
 * @example (프론트엔드 호출 코드)
 * ```ts
 * const res = await fetch('/api/stripe/portal', {
 *   method: 'POST',
 *   headers: { 'Content-Type': 'application/json' },
 *   body: JSON.stringify({ customerId: 'cus_xxx' }),
 * });
 * const { url } = await res.json();
 * window.location.href = url;
 * ```
 */
export async function POST(req: NextRequest) {
  try {
    // =========================================================================
    // 1️⃣ customer_id 받기 (필수)
    // =========================================================================
    //
    // Billing Portal은 "기존 고객의 구독 관리"가 목적이므로,
    // 반드시 기존 Stripe Customer ID가 필요합니다.
    //
    // customer_id는 DB(profiles 테이블)에 저장되어 있습니다.
    // 프론트엔드에서 /api/stripe/checkout을 먼저 호출했다면
    // stripe_customer_id가 이미 DB에 저장되어 있을 것입니다.
    //
    // 💡 프론트엔드 호출 예시:
    //   const { data: { stripe_customer_id } } = await supabase
    //     .from('profiles')
    //     .select('stripe_customer_id')
    //     .eq('id', user.id)
    //     .single();
    //
    //   fetch('/api/stripe/portal', {
    //     method: 'POST',
    //     body: JSON.stringify({ customerId: stripe_customer_id }),
    //   });
    //
    const body = await req.json().catch(() => ({}));
    const { customerId } = body;

    // 🚫 customerId가 없으면 에러 반환
    if (!customerId || typeof customerId !== 'string') {
      return NextResponse.json(
        {
          error:
            'customer_id가 필요합니다. 먼저 /api/stripe/checkout으로 결제를 시작하세요.',
        },
        { status: 400 },
      );
    }

    // =========================================================================
    // 2️⃣ Billing Portal Session 생성
    // =========================================================================
    //
    // stripe.billingPortal.sessions.create()는 Stripe에 포털 세션을 생성하고
    // 구독 관리 페이지 URL(url 필드)을 반환합니다.
    //
    // 💡 주요 기능:
    //   - 구독 플랜 변경/업그레이드/다운그레이드
    //   - 구독 취소 (즉시 또는 기간 종료 시)
    //   - 결제 수단 변경/추가
    //   - 결제 내역/영수증 조회
    //   - 청구 정보 업데이트
    //
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,

      // 📍 사용자가 포털에서 나올 때 리다이렉트될 URL
      //
      // 💡 중요: return_url은 필수값입니다.
      //   - Stripe 포털은 자체 브라우징 세션이므로 사용자가 "뒤로 가기"를 못 합니다.
      //   - 따라서 반드시 돌아갈 URL을 지정해야 합니다.
      return_url: `${process.env.NEXT_PUBLIC_WEBSITE_URL}/dashboard`,

      // 🔧 포털에서 보여줄 기능 설정 (선택 사항)
      configuration: {
        features: {
          customer_update: {
            enabled: true,        // 이름, 이메일 등 정보 수정 허용
            allowed_updates: ['name', 'email', 'address', 'phone'],
          },
          invoice_history: { enabled: true },  // 결제 내역 조회 허용
          payment_method_update: { enabled: true }, // 결제 수단 변경 허용
          subscription_cancel: {
            enabled: true,        // 구독 취소 허용
            mode: 'at_period_end', // "기간 종료 시 취소"만 허용 (즉시 취소 방지)
            cancellation_reason: {
              enabled: true,      // 취소 사유 수집
              options: [
                'too_expensive',
                'missing_features',
                'switched_service',
                'unused',
                'other',
              ],
            },
          },
          subscription_update: {
            enabled: true,        // 플랜 변경 허용
            default_allowed_updates: ['price'], // 가격(플랜) 변경만 허용
            products: [
              {
                product: 'prod_xxx', // Stripe Dashboard의 Product ID
                prices: ['price_xxx'], // 변경 가능한 Price ID 목록
              },
            ],
          },
        },
      },
    });

    // =========================================================================
    // 3️⃣ 응답: Portal URL 반환
    // =========================================================================
    //
    // 프론트엔드는 이 URL을 받아서 window.location.href = url 로 리다이렉트합니다.
    //
    return NextResponse.json({ url: session.url });
  } catch (error) {
    // =========================================================================
    // 4️⃣ 에러 처리
    // =========================================================================
    console.error('[Stripe Portal] 에러 발생:', error);

    // Stripe SDK 에러 vs 일반 에러 구분
    const message =
      error instanceof Stripe.errors.StripeError
        ? `Stripe 오류: ${error.message}`
        : '구독 관리 페이지를 여는 중 문제가 발생했습니다.';

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
