import type { NextConfig } from 'next';

/**
 * =============================================================================
 * Next.js 설정 파일
 * =============================================================================
 *
 * 🎯 이 파일의 역할:
 *   Next.js 프레임워크의 동작 방식을 커스터마이징합니다.
 *   빌드 설정, 이미지 최적화, 리다이렉트, 헤더 등을 제어합니다.
 *
 * 📚 학습 포인트:
 *   - next.config.ts는 Next.js 15부터 TypeScript 지원
 *   - 환경변수는 process.env로 접근 (NEXT_PUBLIC_ 접두사 = 클라이언트 노출)
 */
const nextConfig: NextConfig = {
  // ── eslint 설정 ──
  eslint: {
    // 빌드 시 ESLint 검사 무시 (개발 중에만 검사)
    ignoreDuringBuilds: false,
  },

  // ── TypeScript 설정 ──
  typescript: {
    // 빌드 시 타입 에러 무시 (개발 중에만 검사)
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
