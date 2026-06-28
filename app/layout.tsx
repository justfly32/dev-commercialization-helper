import type { Metadata } from 'next'

/**
 * =============================================================================
 * 루트 레이아웃 (app/layout.tsx)
 * =============================================================================
 *
 * 🎯 이 파일의 역할:
 *   Next.js App Router에서 루트 레이아웃은 모든 페이지의 공통 HTML 구조를 정의합니다.
 *   모든 페이지는 이 레이아웃으로 감싸져서 렌더링됩니다.
 *   즉, layout.tsx는 애플리케이션의 모든 페이지에 적용되는 최상위 템플릿입니다.
 *
 * 📂 layout.tsx의 핵심 개념:
 *   1. `children` prop: 각 페이지 컴포넌트가 전달되는 자리입니다.
 *      - 경로가 /login이면 app/login/page.tsx의 내용이 children으로 전달됨
 *      - 경로가 /pricing이면 app/pricing/page.tsx의 내용이 children으로 전달됨
 *      - layout.tsx는 children을 감싸는 공통 UI(헤더, 푸터, 사이드바 등)를 정의
 *
 *   2. `html` 태그: lang="ko"로 설정하여 한국어 문서임을 브라우저에 알림
 *      - 스크린리더가 올바른 언어로 읽을 수 있게 함
 *      - 검색 엔진이 페이지 언어를 인식하는 데 도움
 *
 *   3. `metadata` export: SEO와 브라우저 탭 제목/설명을 설정합니다.
 *      - Next.js가 `<head>` 태그를 자동 생성
 *      - 하위 페이지에서 개별 메타데이터를 설정할 수 있음 (template 활용)
 *
 * 🔄 중첩 레이아웃:
 *   app/dashboard/layout.tsx를 만들면 대시보드 페이지만을 위한
 *   별도의 레이아웃을 적용할 수 있습니다.
 *   이 경우: 루트 layout > dashboard layout > dashboard page 순서로 중첩됨
 */

// ── 메타데이터 설정 ──
// metadata 객체는 Next.js가 <head> 태그를 생성하는 데 사용합니다.
// export const metadata = { ... } 형식으로 서버 컴포넌트에서만 사용 가능합니다.
export const metadata: Metadata = {
  title: {
    // template: 하위 페이지에서 title을 설정하면 자동으로 적용됩니다.
    // %s 자리에 하위 페이지의 title이 들어갑니다.
    // 예) 대시보드 페이지에서 title="대시보드"로 설정하면
    //     "대시보드 | 개발 상품화 도우미"가 브라우저 탭에 표시됩니다.
    template: '%s | 개발 상품화 도우미',
    default: '개발 상품화 도우미',
  },
  description:
    'Next.js + Supabase + Stripe 기반 SaaS 보일러플레이트 — 개발 상품화를 빠르게 시작하세요',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko">
      <body>
        {/*
          children: 현재 경로에 해당하는 페이지 컴포넌트가 렌더링됩니다.
          Next.js가 자동으로 경로에 맞는 page.tsx를 찾아 children으로 전달합니다.

          예시:
            /login     → app/login/page.tsx의 내용
            /pricing   → app/pricing/page.tsx의 내용
            /dashboard → app/dashboard/page.tsx의 내용
            /          → app/page.tsx의 내용

          layout.tsx는 모든 페이지에 공통으로 적용되므로,
          여기에 네비게이션 바나 푸터를 추가하면 모든 페이지에 표시됩니다.
        */}
        {children}
      </body>
    </html>
  )
}
