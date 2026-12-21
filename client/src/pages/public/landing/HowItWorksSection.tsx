import { useRef } from 'react';
import { gsap, prefersReducedMotion, useGSAP } from '../../../animations';

const STOPS = [
  {
    title: 'Speak',
    p1: 'Care Copilot takes voice or text in English, Hindi and Hinglish.',
    p2: 'Red-flag rules point to 112 first. Personal details are scrubbed before AI processing.',
  },
  {
    title: 'Discover',
    p1: 'Verified-care search on an OpenStreetMap view.',
    p2: 'Set your own priorities with sliders, then compare facilities side by side.',
  },
  {
    title: 'Compare',
    p1: 'Cost ranges (P10, P50, P90) with provenance, not one promised price.',
    p2: 'CGHS rates apply to CGHS beneficiaries and empanelled hospitals.',
  },
  {
    title: 'Plan',
    p1: 'Build a CareBasket, request quotes and book consult slots.',
    p2: 'Keep records in a vault and share them for a limited time.',
  },
];

export function HowItWorksSection() {
  const wrapRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const ecgRef = useRef<SVGPathElement>(null);

  useGSAP(
    () => {
      const wrap = wrapRef.current;
      const track = trackRef.current;
      if (!wrap || !track || prefersReducedMotion()) return;

      const mm = gsap.matchMedia();
      mm.add('(min-width: 861px)', () => {
        wrap.style.overflow = 'hidden';
        const hAnim = gsap.to(track, {
          x: () => window.innerWidth - track.scrollWidth,
          ease: 'none',
          scrollTrigger: {
            trigger: wrap,
            start: 'top top',
            end: () => `+=${Math.max(400, track.scrollWidth - window.innerWidth)}`,
            pin: true,
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        });

        gsap.utils.toArray<HTMLElement>('.sr-journey-panel', track).forEach((panel) => {
          gsap.from(panel, {
            scale: 0.86,
            rotate: 3,
            scrollTrigger: {
              trigger: panel,
              containerAnimation: hAnim,
              start: 'left right',
              end: 'center center',
              scrub: true,
            },
          });
        });

        if (ecgRef.current) {
          const len = ecgRef.current.getTotalLength();
          gsap.fromTo(
            ecgRef.current,
            { strokeDasharray: len, strokeDashoffset: len },
            {
              strokeDashoffset: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: wrap,
                start: 'top 80%',
                end: () => `+=${track.scrollWidth}`,
                scrub: 0.5,
              },
            }
          );
        }

        return () => {
          wrap.style.overflow = '';
        };
      });

      return () => mm.revert();
    },
    { scope: wrapRef }
  );

  return (
    <section
      id="journey"
      ref={wrapRef}
      className="overflow-x-auto bg-[#071318] text-white border-t border-[#6ff2cd]/10"
      style={{
        backgroundImage:
          'radial-gradient(circle at 25% 40%, rgba(14, 130, 114, 0.16), transparent 55%)',
      }}
    >
      <div
        ref={trackRef}
        className="relative flex gap-8 px-[6vw] pt-28 pb-20 w-max min-h-[85vh] items-center"
      >
        <div className="w-[min(420px,82vw)] shrink-0 space-y-3">
          <h2 className="text-3xl sm:text-5xl font-extrabold leading-[1.12]">
            One route, four stops
          </h2>
          <p className="text-base text-[#bfe5dd]">
            Keep scrolling. Each stop is a real module in the app.
          </p>
        </div>

        {STOPS.map((stop) => (
          <div
            key={stop.title}
            className="sr-journey-panel w-[min(580px,84vw)] h-[390px] shrink-0 rounded-3xl p-8 sm:p-10 border border-[#6ff2cd]/30 flex flex-col justify-center"
            style={{
              background: 'linear-gradient(150deg, #0b5c52, #043532)',
            }}
          >
            <h3 className="text-4xl sm:text-5xl font-extrabold text-[#6ff2cd] mb-4">
              {stop.title}
            </h3>
            <p className="text-base sm:text-lg text-[#e9fbf6] mb-3 leading-relaxed">
              {stop.p1}
            </p>
            <p className="text-base sm:text-lg text-[#bfe5dd] leading-relaxed">
              {stop.p2}
            </p>
          </div>
        ))}

        {/* Bottom Scrubbed ECG Line */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1800 70"
          className="pointer-events-none absolute left-0 bottom-5 h-14 w-full"
          preserveAspectRatio="none"
          fill="none"
          stroke="#6ff2cd"
          strokeWidth="3"
        >
          <path
            ref={ecgRef}
            d={'M0 35' + 'h80l12-25 14 55 12-30h82'.repeat(9)}
          />
        </svg>
      </div>
    </section>
  );
}
