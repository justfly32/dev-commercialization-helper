'use client'

/**
 * =============================================================================
 * SubscribeButton 컴포넌트 (components/SubscribeButton.tsx)
 * =============================================================================
 *
 * 🎯 이 컴포넌트의 역할:
 *   사용자가 구독을 시작할 수 있는 버튼입니다.
 *   버튼을 클릭하면 Stripe Checkout 세션을 생성하고,
 *   Stripe 결제 페이지로 리다이렉트됩니다.
 *
 * 📡 API 라우트 호출 패턴:
 *   Next.js API Route (/api/stripe/checkout)에 POST 요청을 보냅니다.
 *   API Route는 서버에서 Stripe SDK로 Checkout Session을 생성하고
 *   세션 URL을 반환합니다.
 *
 *   흐름: 클라이언트 버튼 → fetch POST → API Route → Stripe API → URL 반환 → 리다이렉트
 *
 * 📌 window.location.href 사용 이유:
 *   fetch 응답으로 받은 Stripe Checkout URL로 브라우저를 이동시킵니다.
 *   이 방식이 window.open()보다 사용자 경험이 좋습니다.
 *   - 팝업 차단 문제 없음
 *   - 결제 완료 후 Stripe가 자동으로 success_url로 리다이렉트
 *   - 브라우저 히스토리가 정상적으로 유지됨
 */

import { useState } from 'react'

export default function SubscribeButton() {
  const [loading, setLoading] = useState(false)

  /**
   * 🛒 handleSubscribe
   * Stripe Checkout 세션을 생성하고 결제 페이지로 이동합니다.
   *
   * 상세 흐름:
   *   1. /api/stripe/checkout에 POST 요청 (priceId 포함)
   *   2. 서버의 API Route가 req.body.priceId로 Stripe Price 조회
   *   3. stripe.checkout.sessions.create()로 Checkout Session 생성
   *   4. 서버가 session.url을 JSON으로 응답
   *   5. window.location.href = url 로 Stripe 결제 페이지로 이동
   *   6. 사용자가 Stripe에서 결제 완료
   *   7. Stripe가 설정된 success_url(/dashboard)로 리다이렉트
   *   8. success_url에서 webhook을 통해 구독 상태 업데이트 확인
   */
  const handleSubscribe = async () => {
    if (loading) return

    try {
      setLoading(true)

      // ── API Route 호출 ──
      // POST 요청으로 body에 필요한 데이터를 담아 보냅니다.
      // priceId: Stripe 대시보드에서 생성한 Price ID
      // (Product → Pricing → API ID)
      const response = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          priceId: process.env.NEXT_PUBLIC_STRIPE_PRICE_ID,
        }),
      })

      if (!response.ok) {
        throw new Error('결제 세션 생성 실패')
      }

      // ── Stripe Checkout URL로 리다이렉트 ──
      // 서버에서 받은 URL로 브라우저를 이동시킵니다.
      const { url } = await response.json()
      window.location.href = url
    } catch (error) {
      console.error('구독 처리 중 오류:', error)
      alert('구독 처리 중 오류가 발생했습니다. 다시 시도해주세요.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={handleSubscribe}
      disabled={loading}
      className="w-full rounded-lg bg-blue-600 px-6 py-3 text-base font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {loading ? '처리 중...' : '구독 시작하기'}
    </button>
  )
}
