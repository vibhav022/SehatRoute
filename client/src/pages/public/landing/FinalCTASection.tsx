import { ArrowRight } from 'lucide-react';
import { useRef } from 'react';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../../animations';
import { ShowcaseButton } from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

export function FinalCTASection() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLElement>(null);
  const heartPathRef = useRef<SVGPathElement>(null);
  const ecgPathRef = useRef<SVGPathElement>(null);

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          isDesktop: '(min-width: 768px)',
          isMobile: '(max-width: 767px)',
        },
        (context) => {
          const isMobile = context.conditions?.isMobile ?? false;

          if (!isMobile) {
            gsap.from('.sr-final-photo-wrap', {
              clipPath: 'inset(0% 10% 0% 0%)',
              opacity: 0,
              duration: 0.85,
              ease: EASE_SMOOTH,
              clearProps: 'clipPath,opacity',
              scrollTrigger: {
                trigger: scopeRef.current,
                start: 'top 84%',
                once: true,
              },
            });

            gsap.to('.sr-final-photo', {
              yPercent: -6,
              ease: 'none',
              scrollTrigger: {
                trigger: scopeRef.current,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 1.1,
              },
            });
          }

          gsap.from('.sr-final-item', {
            y: 18,
            opacity: 0,
            duration: 0.55,
            stagger: 0.08,
            ease: EASE_SMOOTH,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: scopeRef.current,
              start: 'top 82%',
              once: true,
            },
          });

          [heartPathRef.current, ecgPathRef.current].forEach((pathEl, idx) => {
            if (!pathEl) return;
            const len = pathEl.getTotalLength();
            gsap.set(pathEl, { strokeDasharray: len, strokeDashoffset: len });
            gsap.to(pathEl, {
              strokeDashoffset: 0,
              duration: idx === 0 ? 1.2 : 0.9,
              delay: idx === 0 ? 0.1 : 0.45,
              ease: EASE_SMOOTH,
              scrollTrigger: {
                trigger: scopeRef.current,
                start: 'top 82%',
                once: true,
              },
            });
          });
        }
      );

      return () => mm.revert();
    },
    { scope: scopeRef }
  );

  return (
    <section
      ref={scopeRef}
      className="relative overflow-hidden bg-showcase-bgDeep py-24 sm:py-32 border-t border-showcase-border"
    >
      {/* Left-aligned Family Horizon Photo blended into Dark Canvas */}
      <div className="sr-final-photo-wrap pointer-events-none absolute inset-y-0 left-0 w-full lg:w-[52%] opacity-75 lg:opacity-95">
        <img
          src="/images/final-cta-care.jpg"
          alt="Indian family sitting together overlooking city horizon"
          className="sr-final-photo h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-2/3 bg-gradient-to-l from-showcase-bgDeep via-showcase-bgDeep/70 to-transparent"
        />
      </div>

      <div className="relative z-10 max-w-[1240px] mx-auto px-5 sm:px-8">
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="hidden lg:block lg:col-span-4" />

          <div className="lg:col-span-5 space-y-4">
            <h2 className="sr-final-item text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-showcase-textPrimary leading-[1.1]">
              Take <span className="text-showcase-accent">Control</span>
              <span className="block">
                of Your <span className="text-showcase-accent">Health Today.</span>
              </span>
            </h2>
            <p className="sr-final-item text-sm text-showcase-textSecondary max-w-md leading-relaxed">
              {t.landing.finalDesc}
            </p>
            <div className="sr-final-item flex flex-wrap items-center gap-3 pt-1">
              <ShowcaseButton to="/app" variant="primary" size="md">
                <span>{t.landing.getStarted}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </ShowcaseButton>
              <ShowcaseButton to="/app/discover" variant="secondary" size="md">
                <span>{t.landing.ctaExplore}</span>
              </ShowcaseButton>
            </div>
          </div>

          {/* Outlined Heart + ECG SVG Draw */}
          <div className="lg:col-span-3 flex justify-center">
            <svg viewBox="0 0 180 155" className="w-44 h-36" aria-hidden="true">
              <defs>
                <filter id="sr-heart-glow-static" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <path
                ref={heartPathRef}
                d="M 90 138 C 90 138 22 95 22 52 C 22 30 39 16 58 16 C 72 16 84 24 90 34 C 96 24 108 16 122 16 C 141 16 158 30 158 52 C 158 95 90 138 90 138 Z"
                fill="rgba(213, 246, 74, 0.08)"
                stroke="#D5F64A"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#sr-heart-glow-static)"
              />
              <path
                ref={ecgPathRef}
                d="M 42 74 L 66 74 L 76 52 L 88 94 L 100 60 L 110 74 L 138 74"
                fill="none"
                stroke="#F5F5ED"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}
