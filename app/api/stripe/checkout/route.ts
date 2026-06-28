// =============================================================================
// 💳 Stripe Checkout Session 생성 API
// =============================================================================
//
// 【이 파일의 역할】
// 클라이언트가 "구독 시작" 버튼을 누르면 → 이 API가 호출되어
// Stripe Checkout Session을 생성하고 → 사용자를 Stripe 결제 페이지로 리다이렉트합니다.
//
// 【Checkout Session이란?】
// Stripe가 호스팅하는 결제 페이지입니다. 아래 기능을 기본 제공합니다:
//   - 신용카드 및 다양한 결제 수단
//   - 이메일, 주소 등 고객 정보 수집
//   - 쿠폰/할인 코드 적용
//   - 결제 완료 후 지정된 URL로 리다이렉트 (success_url / cancel_url)
//
//   별도의 결제 UI를 개발할 필요 없이 Stripe가 완성된 페이지를 제공합니다.
//
// 【mode: 'subscription']】
// 결제 모드를 지정합니다:
//   - 'payment'  → 일회성 결제 (단건 상품 구매)
//   - 'subscription' → 정기 결제 (매월/매년 청구) ← 우리가 사용할 모드
//   - 'setup'    → 결제 수단만 등록 (첫 결제 없음, 나중에 청구)
//
//   'subscription' 모드를 사용하면 Stripe가 자동으로:
//   1. 결제 수단 등록
//   2. 첫 결제 청구
//   3. 다음 결제일 스케줄링
//   4. 구독 상태 관리 (active / past_due / canceled 등)
//
// 【line_items】
// 결제할 상품/가격 목록입니다. 보통 Price ID(stripe_xxx)와 수량을 지정합니다.
// 여러 상품을 담을 수 있습니다 (e.g., 기본 구독 + 애드온).
//
// 【metadata】
// Stripe 객체에 첨부하는 키-값 데이터 저장소입니다.
// - Stripe는 metadata를 해석/처리하지 않고 그대로 보관합니다.
// - 웹훅에서 이 데이터를 읽어 우리 DB와 연동하는 용도로 사용합니다.
// - 예: user_id를 저장해 → 웹훅에서 "누가 결제했는지" 식별
// - 최대 50개의 키, 키당 40자, 값당 500자 제한이 있습니다.
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';

import { stripe, getPriceId } from '@/lib/stripe/server';

/**
 * POST /api/stripe/checkout
 *
 * Stripe Checkout Session을 생성하고, 생성된 세션의 URL을 반환합니다.
 * 프론트엔드에서 이 URL로 리다이렉트하면 Stripe 결제 페이지가 열립니다.
 *
 * @example (프론트엔드 호출 코드)
 * ```ts
 * const res = await fetch('/api/stripe/checkout', { method: 'POST' });
 * const { url } = await res.json();
 * window.location.href = url;  // Stripe 결제 페이지로 이동
 * ```
 */
export async function POST(req: NextRequest) {
  try {
    // =========================================================================
    // 1️⃣ 인증 확인 (로그인한 사용자만 접근 가능)
    // =========================================================================
    //
    // Cookie 기반 Supabase 세션으로 현재 로그인한 사용자를 확인합니다.
    // Supabase SSR 클라이언트는 요청의 Cookie를 읽어 세션을 복원합니다.
    //
    // 💡 실제 프로덕션에서는 아래처럼 Supabase 서버 클라이언트로 인증합니다:
    //
    //   import { createServerClient } from '@/lib/supabase/server';
    //   const supabase = createServerClient(req);
    //   const { data: { user } } = await supabase.auth.getUser();
    //
    //   if (!user) {
    //     return NextResponse.json(
    //       { error: '로그인이 필요합니다.' },
    //       { status: 401 },
    //     );
    //   }
    //

    // 🔐 임시: user_id는 실제 Supabase 인증으로 대체하세요
    const userId = req.headers.get('x-user-id'); // 예시 헤더
    if (!userId) {
      return NextResponse.json(
        { error: '로그인이 필요합니다. /api/auth로 먼저 로그인하세요.' },
        { status: 401 },
      );
    }

    // =========================================================================
    // 2️⃣ DB에서 stripe_customer_id 확인
    // =========================================================================
    //
    // Stripe Customer가 이미 존재하면 새로 만들지 않고 재사용합니다.
    // profiles 테이블의 stripe_customer_id 컬럼에 저장되어 있습니다.
    //
    // 💡 Supabase profiles 테이블 조회 예시:
    //
    //   const { data: profile } = await supabase
    //     .from('profiles')
    //     .select('stripe_customer_id')
    //     .eq('id', userId)
    //     .single();
    //
    //   let customerId = profile?.stripe_customer_id;

    let customerId: string | undefined;

    // 👇 아래는 예시 코드입니다. 실제 DB 연동 시 활성화하세요:
    //
    // const { data: profile } = await supabase
    //   .from('profiles')
    //   .select('stripe_customer_id')
    //   .eq('id', userId)
    //   .single();
    //
    // customerId = profile?.stripe_customer_id;

    // =========================================================================
    // 3️⃣ Stripe Customer 생성/조회
    // =========================================================================
    //
    // Stripe Customer는 구독, 결제 내역, 결제 수단을 묶는 상위 객체입니다.
    // 한 사용자에게 하나의 Customer만 연결하는 것이 일반적입니다.
    //
    // - customerId가 있으면 → 기존 Customer 재사용
    // - customerId가 없으면 → 새 Customer 생성 후 DB에 저장
    //
    if (!customerId) {
      const customer = await stripe.customers.create({
        metadata: { user_id: userId },
      });

      customerId = customer.id;

      // 💡 DB에 stripe_customer_id 저장 예시:
      //
      // await supabase
      //   .from('profiles')
      //   .update({ stripe_customer_id: customer.id })
      //   .eq('id', userId);
    }

    // =========================================================================
    // 4️⃣ Checkout Session 생성
    // =========================================================================
    //
    // stripe.checkout.sessions.create()는 Stripe 서버에 세션을 생성하고
    // 결제 페이지 URL(url 필드)을 반환합니다.
    //
    const session = await stripe.checkout.sessions.create({
      customer: customerId,       // 위에서 생성/조회한 Customer 연결
      mode: 'subscription',        // 정기 결제 모드
      line_items: [
        {
          price: getPriceId(),     // Stripe Dashboard에서 만든 가격 ID
          quantity: 1,              // 수량 (보통 구독은 1)
        },
      ],

      // 📍 결제 성공/실패 시 리다이렉트 URL
      success_url: `${process.env.NEXT_PUBLIC_WEBSITE_URL}/dashboard?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_WEBSITE_URL}/pricing`,

      // 🏷️ 메타데이터: 웹훅에서 사용할 정보 저장
      //
      // checkout.session.completed 웹훅이 도착했을 때,
      // session.metadata.user_id를 보고 "어떤 사용자의 결제인지" 식별합니다.
      metadata: {
        user_id: userId,
      },

      // 🌐 결제 페이지 언어 설정 (ko = 한국어)
      locale: 'ko',

      // 📋 결제 시 수집할 추가 필드
      billing_address_collection: 'required', // 청구지 주소 필수
      phone_number_collection: { enabled: true },
    });

    // =========================================================================
    // 5️⃣ 응답: Checkout Session URL 반환
    // =========================================================================
    //
    // 프론트엔드는 이 URL을 받아서 window.location.href = url 로 리다이렉트합니다.
    //
    return NextResponse.json({ url: session.url });
  } catch (error) {
    // =========================================================================
    // 6️⃣ 에러 처리
    // =========================================================================
    console.error('[Stripe Checkout] 에러 발생:', error);

    const message =
      error instanceof Stripe.errors.StripeError
        ? `Stripe 오류: ${error.message}`
        : '결제 세션을 생성하는 중 문제가 발생했습니다.';

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
