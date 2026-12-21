import { useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion, refreshScrollTriggerSafe } from '../../animations';
import {
  BillXraySection,
  CareBentoSection,
  CostSection,
  DataHonestySection,
  HeroSection,
  HowItWorksSection,
  MarqueeStrip,
} from './landing';

export function LandingPage() {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      refreshScrollTriggerSafe();
    }, 120);

    if (prefersReducedMotion() || !glowRef.current) {
      return () => window.clearTimeout(id);
    }

    const gx = gsap.quickTo(glowRef.current, 'x', { duration: 0.45 });
    const gy = gsap.quickTo(glowRef.current, 'y', { duration: 0.45 });
    const onMove = (e: PointerEvent) => {
      gx(e.clientX);
      gy(e.clientY);
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    return () => {
      window.clearTimeout(id);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <div className="bg-[#f2faf8] text-[#0b2b29]">
      <div
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none fixed -left-[200px] -top-[200px] w-[400px] h-[400px] z-30 hidden lg:block"
        style={{ background: 'radial-gradient(closest-side, rgba(111,242,205,0.18), transparent)' }}
      />
      <HeroSection />
      <MarqueeStrip />
      <HowItWorksSection />
      <CostSection />
      <BillXraySection />
      <CareBentoSection />
      <DataHonestySection />
    </div>
  );
}
