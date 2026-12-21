import { useRef } from 'react';
import { gsap, prefersReducedMotion, useGSAP } from '../../../animations';

const MARQUEE_ITEMS = [
  'CGHS Oct 2025',
  'NPPA ceilings',
  'PM-JAY rules',
  'eRaktKosh link',
  'OpenStreetMap',
  'DPDP controls',
  'CGHS Oct 2025',
  'NPPA ceilings',
  'PM-JAY rules',
  'eRaktKosh link',
];

export function MarqueeStrip() {
  const wrapRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!wrapRef.current || prefersReducedMotion()) return;
      gsap.to('.sr-mq-track', {
        x: -520,
        ease: 'none',
        scrollTrigger: {
          trigger: wrapRef.current,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 1,
        },
      });
    },
    { scope: wrapRef }
  );

  return (
    <div ref={wrapRef} className="overflow-hidden bg-[#6ff2cd] text-[#022a28]">
      <div className="sr-mq-track flex gap-16 whitespace-nowrap text-2xl sm:text-3xl font-extrabold py-6 px-6 w-max">
        {MARQUEE_ITEMS.map((item, idx) => (
          <span key={`${item}-${idx}`}>{item}</span>
        ))}
      </div>
    </div>
  );
}
