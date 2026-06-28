'use client'

/**
 * =============================================================================
 * BillingButton 컴포넌트 (components/BillingButton.tsx)
 * =============================================================================
 *
 * 🎯 이 컴포넌트의 역할:
 *   Stripe Customer Portal로 이동하는 버튼입니다.
 *   사용자는 Customer Portal에서 구독 변경/해지, 결제 수단 관리,
 *   결제 내역 확인 등을 할 수 있습니다.
 *
 * 📡 API 라우트 호출 패턴:
 *   SubscribeButton과 동일한 패턴을 사용합니다.
 *   /api/stripe/portal에 POST 요청 → Customer Portal URL 반환 → 리다이렉트
 *
 *   클라이언트 측 패턴 요약:
 *   1. fetch(`/api/...`, { method: 'POST' })
 *   2. 응답에서 { url } 받기
 *   3. window.location.href = url
 *
 * 🔄 Customer Portal vs Checkout Session 차이:
 *   - Checkout Session: 신규 구독 생성 (결제 페이지, 한 번 사용)
 *   - Customer Portal: 기존 구독 관리 (재방문 가능, 대시보드 형태)
 *
 *   Customer Portal의 주요 기능:
 *   - 구독 플랜 변경 (업그레이드/다운그레이드)
 *   - 구독 취소
 *   - 결제 수단 변경 (카드 정보 업데이트)
 *   - 결제 내역 및 영수증 조회
 *   - 이메일 알림 설정
 *
 *   Stripe가 무료로 호스팅하는 UI이므로 별도 페이지를 구현할 필요가 없습니다.
 *   Stripe 대시보드에서 Portal의 모양과 기능을 커스터마이징할 수 있습니다.
 */

import { useState } from 'react'

export default function BillingButton() {
  const [loading, setLoading] = useState(false)

  /**
   * ⚙️ handleBilling
   * Stripe Customer Portal로 이동합니다.
   *
   * SubscribeButton과 동일한 API Route 호출 패턴:
   * 1. POST 요청으로 Billing Portal Session 생성 요청
   * 2. 서버에서 stripe.billingPortal.sessions.create() 호출
   * 3. Stripe가 반환한 Portal URL을 클라이언트에 전달
   * 4. window.location.href로 이동
   *
   * 서버 API Route가 하는 일:
   * - 현재 로그인한 사용자 조회 (Supabase Auth 세션)
   * - 사용자의 Stripe Customer ID 조회 (profiles 테이블)
   * - stripe.billingPortal.sessions.create({ customer, return_url })
   * - 생성된 Portal URL 반환
   */
  const handleBilling = async () => {
    if (loading) return

    try {
      setLoading(true)

      // ── API Route 호출 ──
      const response = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error('포털 세션 생성 실패')
      }

      // ── Customer Portal URL로 리다이렉트 ──
      const { url } = await response.json()
      window.location.href = url
    } catch (error) {
      console.error('결제 관리 페이지 이동 중 오류:', error)
      alert('결제 관리 페이지로 이동할 수 없습니다. 다시 시도해주세요.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={handleBilling}
      disabled={loading}
      className="w-full rounded-lg border border-gray-300 bg-white px-6 py-3 text-base font-semibold text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {loading ? '처리 중...' : '결제 관리'}
    </button>
  )
}
