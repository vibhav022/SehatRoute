import type { RefObject } from 'react';

interface HealthcareShieldProps {
  shieldPathRef: RefObject<SVGPathElement>;
}

export function HealthcareShield({ shieldPathRef }: HealthcareShieldProps) {
  return (
    <div
      className="pointer-events-none hidden xl:flex items-center justify-center absolute top-14 right-8 z-10 opacity-85"
      aria-hidden="true"
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-showcase-accentSoft blur-2xl opacity-70" />
        <svg viewBox="0 0 88 96" className="relative h-24 w-24" fill="none">
          <defs>
            <filter id="sr-shield-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path
            ref={shieldPathRef}
            d="M44 8L12 20V44C12 64.5 25.8 82.8 44 88C62.2 82.8 76 64.5 76 44V20L44 8Z"
            fill="rgba(21, 35, 26, 0.72)"
            stroke="#D5F64A"
            strokeWidth="2"
            strokeLinejoin="round"
            filter="url(#sr-shield-glow)"
          />
          <path
            d="M44 33V57M32 45H56"
            stroke="#D5F64A"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}
