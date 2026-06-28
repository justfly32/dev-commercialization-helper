/**
 * =============================================================================
 * 📄 TossPortalButton.tsx — Toss 빌링 관리 버튼
 * =============================================================================
 *
 * 🎯 역할:
 *   Toss Payments의 정기결제(빌링)를 관리하는 페이지로 이동합니다.
 *   Stripe의 BillingButton과 동일한 패턴입니다.
 *
 * 📋 사용자 흐름:
 *   1. 사용자가 버튼 클릭
 *   2. /api/toss/portal API 호출
 *   3. Toss 빌링 관리 페이지로 리다이렉트
 *
 * 🔧 커스터마이징:
 *   Toss는 아직 표준 Billing Portal을 제공하지 않으므로,
 *   이 버튼은 현재 대시보드의 구독 상태 페이지로 연결됩니다.
 *   (향후 Toss Portal 기능이 추가되면 URL만 변경하면 됩니다)
 */

'use client';

/**
 * TossPortalButton 컴포넌트
 *
 * Toss 정기결제(빌링) 관리 페이지로 이동하는 버튼입니다.
 * 현재는 대시보드의 구독 상태 섹션으로 스크롤 이동합니다.
 *
 * @param {Object} props
 * @param {string} props.customerKey - Toss customerKey (선택)
 *
 * @example
 * <TossPortalButton customerKey="user_xxx" />
 */
export function TossPortalButton({ customerKey }: { customerKey?: string }) {
  /**
   * 버튼 클릭 핸들러
   *
   * 현재 구현: 페이지 내 구독 정보 섹션으로 스크롤
   * 향후: Toss가 Billing Portal API를 제공하면 해당 URL로 리다이렉트
   */
  const handleClick = () => {
    // 구독 정보 섹션으로 스크롤
    const el = document.getElementById('subscription-info');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <button
      onClick={handleClick}
      style={{
        padding: '0.75rem 1.5rem',
        backgroundColor: '#3182f6', // Toss 브랜드 컬러 (파란색)
        color: '#fff',
        border: 'none',
        borderRadius: '0.5rem',
        cursor: 'pointer',
        fontWeight: 600,
        fontSize: '0.95rem',
      }}
    >
      💳 Toss 결제 관리
    </button>
  );
}
