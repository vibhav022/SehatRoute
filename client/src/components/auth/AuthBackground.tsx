import { useEffect, useRef, type RefObject } from 'react';
import { gsap, prefersReducedMotion } from '../../animations';

interface AuthBackgroundProps {
  routePathRef: RefObject<SVGPathElement>;
  routeMarkerRef: RefObject<SVGCircleElement>;
}

export function AuthBackground({ routePathRef, routeMarkerRef }: AuthBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || prefersReducedMotion()) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      cv.width = cv.clientWidth;
      cv.height = cv.clientHeight;
    };
    const pts = Array.from({ length: 36 }, () => ({
      x: Math.random(),
      y: Math.random(),
      v: 0.0003 + Math.random() * 0.0007,
    }));

    resize();
    window.addEventListener('resize', resize);

    const tick = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = 'rgba(111, 242, 205, 0.32)';
      ctx.font = '18px sans-serif';
      pts.forEach((p) => {
        p.y = (p.y - p.v + 1) % 1;
        ctx.fillText('+', p.x * cv.width, p.y * cv.height);
      });
    };

    gsap.ticker.add(tick);
    return () => {
      window.removeEventListener('resize', resize);
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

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
          stroke="rgba(111, 242, 205, 0.22)"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />

        <path
          ref={routePathRef}
          d="M 480 760 C 660 660, 810 540, 1020 430 C 1170 350, 1290 250, 1380 165"
          fill="none"
          stroke="#6ff2cd"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.55"
          filter="url(#sr-auth-glow)"
        />

        <circle
          ref={routeMarkerRef}
          cx="480"
          cy="760"
          r="5"
          fill="#6ff2cd"
          stroke="#022a28"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}
