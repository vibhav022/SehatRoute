import { useState } from 'react';

interface CareBot3DProps {
  size?: 'sm' | 'lg';
  active?: boolean;
  showHiBubble?: boolean;
}

export function CareBot3D({ size = 'lg', active = false, showHiBubble = true }: CareBot3DProps) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const isSmall = size === 'sm';

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 18;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * -18;
    setTilt({ x: ny, y: nx });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      className={`relative select-none flex items-center justify-center ${
        isSmall ? 'h-14 w-14' : 'h-44 w-44'
      }`}
      style={{ perspective: '700px' }}
    >
      {/* Ambient Mint Aura */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-2 rounded-full blur-2xl transition-opacity duration-500 ${
          active ? 'opacity-80' : 'opacity-45'
        }`}
        style={{
          background: 'radial-gradient(circle, rgba(111,242,205,0.42) 0%, transparent 70%)',
        }}
      />

      {!isSmall && showHiBubble && (
        <span
          className="absolute top-1 right-1 z-20 rounded-2xl rounded-bl-sm bg-gradient-to-br from-[#8ff7da] to-[#3ad8b1] px-3 py-1 text-xs font-extrabold text-[#022a28] shadow-[0_8px_20px_rgba(111,242,205,0.35)]"
          style={{ transform: `translateZ(30px) rotateY(${tilt.y * 0.4}deg)` }}
        >
          Hi!
        </span>
      )}

      <div
        className="relative z-10 w-full h-full transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <svg viewBox="0 0 180 180" className="w-full h-full drop-shadow-[0_18px_26px_rgba(0,0,0,0.55)]" aria-hidden="true">
          <defs>
            {/* 3D Ceramic Head Gradient */}
            <radialGradient id="sr-bot-head" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="52%" stopColor="#DFF7F0" />
              <stop offset="86%" stopColor="#8CCAC0" />
              <stop offset="100%" stopColor="#3B7A72" />
            </radialGradient>

            {/* 3D Visor Glass Gradient */}
            <linearGradient id="sr-bot-visor" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0E3834" />
              <stop offset="45%" stopColor="#041A18" />
              <stop offset="100%" stopColor="#010C0B" />
            </linearGradient>

            {/* 3D Torso Gradient */}
            <radialGradient id="sr-bot-torso" cx="35%" cy="25%" r="75%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#CBEFE7" />
              <stop offset="92%" stopColor="#65ADA2" />
              <stop offset="100%" stopColor="#265A54" />
            </radialGradient>

            {/* Mint Neon Glow */}
            <linearGradient id="sr-bot-mint" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#A9FCE4" />
              <stop offset="50%" stopColor="#6FF2CD" />
              <stop offset="100%" stopColor="#149F86" />
            </linearGradient>

            <filter id="sr-bot-eye-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Holographic Floor Rings */}
          <ellipse cx="90" cy="160" rx="52" ry="11" fill="none" stroke="#6FF2CD" strokeOpacity="0.35" strokeWidth="1.8" />
          <ellipse cx="90" cy="160" rx="36" ry="7" fill="rgba(111,242,205,0.12)" stroke="#6FF2CD" strokeOpacity="0.65" strokeWidth="1.4" />

          {/* Left Arm */}
          <path
            d="M44 114 C28 118 25 134 36 140 C44 144 50 135 50 124 Z"
            fill="url(#sr-bot-torso)"
          />

          {/* Right Waving Arm */}
          <path
            d="M133 114 C149 102 156 84 146 77 C138 72 130 84 128 100 Z"
            fill="url(#sr-bot-torso)"
          />

          {/* 3D Torso */}
          <rect x="52" y="102" width="76" height="48" rx="24" fill="url(#sr-bot-torso)" />
          {/* Chest Specular Rim */}
          <path d="M62 110 Q90 104 118 110" stroke="rgba(255,255,255,0.65)" strokeWidth="2" strokeLinecap="round" fill="none" />

          {/* Chest Medical Cross Emblem */}
          <circle cx="90" cy="126" r="14" fill="#063A35" stroke="url(#sr-bot-mint)" strokeWidth="2" />
          <path d="M90 119 V133 M83 126 H97" stroke="#6FF2CD" strokeWidth="3.5" strokeLinecap="round" filter="url(#sr-bot-eye-glow)" />

          {/* Neck Shadow */}
          <ellipse cx="90" cy="102" rx="22" ry="5" fill="#042623" opacity="0.7" />

          {/* Headphones Band & Ear Cups */}
          <path d="M36 62 C36 22 144 22 144 62" fill="none" stroke="url(#sr-bot-mint)" strokeWidth="6" strokeLinecap="round" />
          <rect x="24" y="48" width="16" height="32" rx="8" fill="url(#sr-bot-mint)" />
          <rect x="140" y="48" width="16" height="32" rx="8" fill="url(#sr-bot-mint)" />

          {/* 3D Head Shell */}
          <rect x="36" y="28" width="108" height="74" rx="32" fill="url(#sr-bot-head)" />
          {/* Head Top Specular Highlight */}
          <ellipse cx="72" cy="36" rx="24" ry="5" fill="rgba(255,255,255,0.72)" />

          {/* Curved Dark Glass Visor */}
          <rect x="46" y="39" width="88" height="52" rx="22" fill="url(#sr-bot-visor)" stroke="rgba(111,242,205,0.3)" strokeWidth="1.2" />
          {/* Glass Reflection */}
          <path d="M56 46 Q86 41 118 46" stroke="rgba(255,255,255,0.28)" strokeWidth="2.5" strokeLinecap="round" fill="none" />

          {/* Glowing Smiling Eyes */}
          <path
            d="M62 66 Q70 55 78 66"
            stroke="#6FF2CD"
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
            filter="url(#sr-bot-eye-glow)"
          />
          <path
            d="M102 66 Q110 55 118 66"
            stroke="#6FF2CD"
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
            filter="url(#sr-bot-eye-glow)"
          />
          {/* Subtle Smile */}
          <path
            d="M82 75 Q90 81 98 75"
            stroke="#6FF2CD"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
            opacity="0.85"
          />
        </svg>
      </div>
    </div>
  );
}
