import type { RefObject } from 'react';

interface AuthBackgroundProps {
  routePathRef: RefObject<SVGPathElement>;
  routeMarkerRef: RefObject<SVGCircleElement>;
}

export function AuthBackground({ routePathRef, routeMarkerRef }: AuthBackgroundProps) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Subtle forest ambient radial glows */}
      <div className="absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full bg-showcase-emeraldGlow blur-3xl opacity-45" />
      <div className="absolute top-1/4 right-1/4 h-[380px] w-[380px] rounded-full bg-showcase-accentSoft blur-3xl opacity-40" />

      {/* Decorative Healthcare SVG Route Lines */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <filter id="sr-auth-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <path
          d="M 1180 180 C 1270 250, 1320 350, 1260 470 C 1210 570, 1290 660, 1420 710"
          fill="none"
          stroke="rgba(213, 246, 74, 0.2)"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />

        <path
          ref={routePathRef}
          d="M 480 760 C 660 660, 810 540, 1020 430 C 1170 350, 1290 250, 1380 165"
          fill="none"
          stroke="#D5F64A"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.55"
          filter="url(#sr-auth-glow)"
        />

        <circle
          ref={routeMarkerRef}
          cx="480"
          cy="760"
          r="5"
          fill="#D5F64A"
          stroke="#050D08"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}
