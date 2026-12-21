export function HeartVisualPanel() {
  return (
    <div
      className="sr-portal-card relative overflow-hidden rounded-2xl border border-[#6ff2cd]/20 bg-[#052623]/90 backdrop-blur-md p-6 flex items-center justify-center min-h-[160px] h-full"
      aria-hidden="true"
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0e8272]/20 via-transparent to-[#021917]/60" />
      <svg viewBox="0 0 240 120" className="relative z-10 w-48 h-24">
        <path
          d="M 120 102 C 120 102 68 68 68 38 C 68 22 81 12 95 12 C 106 12 115 18 120 26 C 125 18 134 12 145 12 C 159 12 172 22 172 38 C 172 68 120 102 120 102 Z"
          fill="rgba(111, 242, 205, 0.08)"
          stroke="#6ff2cd"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M 20 58 L 88 58 L 98 38 L 110 78 L 122 44 L 132 58 L 220 58"
          fill="none"
          stroke="#6ff2cd"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="sr-portal-ecg"
        />
      </svg>
    </div>
  );
}
