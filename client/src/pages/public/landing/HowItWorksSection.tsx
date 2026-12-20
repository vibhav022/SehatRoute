import { ArrowRight, MapPin } from 'lucide-react';
import { useRef } from 'react';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../../animations';
import { useI18n } from '../../../i18n/I18nContext';

export function HowItWorksSection() {
  const { t } = useI18n();
  const sectionRef = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const markerRef = useRef<SVGCircleElement>(null);

  useGSAP(
    () => {
      const sectionEl = sectionRef.current;
      const lineEl = pathRef.current;
      const markerEl = markerRef.current;
      if (!sectionEl || prefersReducedMotion()) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          isDesktop: '(min-width: 1024px)',
          isMobile: '(max-width: 1023px)',
        },
        (context) => {
          const isDesktop = context.conditions?.isDesktop ?? false;

          if (!isDesktop) {
            gsap.from('.sr-step-item', {
              y: 20,
              opacity: 0,
              duration: 0.5,
              stagger: 0.12,
              ease: EASE_SMOOTH,
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: sectionEl,
                start: 'top 82%',
                once: true,
              },
            });
            return;
          }

          const len = lineEl ? lineEl.getTotalLength() : 0;
          if (lineEl && len > 0) {
            gsap.set(lineEl, { strokeDasharray: len, strokeDashoffset: len });
          }
          if (markerEl && lineEl && len > 0) {
            const startPt = lineEl.getPointAtLength(0);
            gsap.set(markerEl, { attr: { cx: startPt.x, cy: startPt.y } });
          }

          const steps = gsap.utils.toArray<HTMLElement>('.sr-step-item', sectionEl);
          const nodes = gsap.utils.toArray<HTMLElement>('.sr-step-node', sectionEl);

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: sectionEl,
              start: 'top 18%',
              end: '+=130%',
              pin: true,
              scrub: 0.65,
              anticipatePin: 1,
            },
          });

          const progressObj = { t: 0 };
          tl.to(
            progressObj,
            {
              t: 1,
              ease: 'none',
              duration: 3,
              onUpdate: () => {
                if (lineEl && len > 0) {
                  const drawn = len * progressObj.t;
                  lineEl.style.strokeDashoffset = String(len - drawn);
                  if (markerEl) {
                    const pt = lineEl.getPointAtLength(drawn);
                    markerEl.setAttribute('cx', pt.x.toFixed(2));
                    markerEl.setAttribute('cy', pt.y.toFixed(2));
                  }
                }
              },
            },
            0
          );

          steps.forEach((stepEl, i) => {
            tl.fromTo(
              stepEl,
              { opacity: 0.45, y: 10 },
              { opacity: 1, y: 0, duration: 0.7, ease: 'none' },
              i * 0.9
            );
            if (nodes[i]) {
              tl.to(
                nodes[i],
                {
                  backgroundColor: '#D5F64A',
                  color: '#050D08',
                  duration: 0.4,
                  ease: 'none',
                },
                i * 0.9
              );
            }
          });
        }
      );

      return () => mm.revert();
    },
    { scope: sectionRef }
  );

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="relative overflow-hidden bg-showcase-bgSecondary py-24 sm:py-32 border-y border-showcase-border"
    >
      {/* Right-aligned Hospital Campus Architectural Backdrop */}
      <div className="pointer-events-none absolute inset-y-0 right-0 w-full lg:w-[44%] opacity-75 lg:opacity-95">
        <img
          src="/images/hospital-campus.jpg"
          alt="Modern healthcare facility"
          className="h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-showcase-bgSecondary via-showcase-bgSecondary/70 to-transparent"
        />
      </div>

      {/* Luminous SVG Route + Moving Marker */}
      <svg
        viewBox="0 0 1200 260"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <path
          ref={pathRef}
          d="M 280 140 C 440 165, 590 115, 760 125 C 885 132, 950 118, 1020 112"
          fill="none"
          stroke="#D5F64A"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.7"
        />
        <circle
          ref={markerRef}
          cx="280"
          cy="140"
          r="5"
          fill="#D5F64A"
          stroke="#050D08"
          strokeWidth="2"
        />
      </svg>

      <div className="relative z-10 max-w-[1240px] mx-auto px-5 sm:px-8">
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          {/* Left Headline */}
          <div className="lg:col-span-4 space-y-2">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-showcase-textPrimary leading-[1.12]">
              {t.landing.howTitle}{' '}
              <span className="block text-showcase-accent">{t.landing.howTitleAccent}</span>
            </h2>
          </div>

          {/* Center 3 Steps */}
          <div className="lg:col-span-6 grid sm:grid-cols-3 gap-6">
            {t.landing.howSteps.map((step, idx) => (
              <div key={step.num} className="sr-step-item relative text-center space-y-2.5">
                <div className="flex items-center justify-center gap-3">
                  <span className="sr-step-node inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-showcase-accent bg-showcase-bgDeep/90 text-sm font-bold text-showcase-accent shadow-glow">
                    {step.num}
                  </span>
                  {idx < 2 && (
                    <ArrowRight
                      className="hidden sm:block w-4 h-4 text-showcase-textMuted shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-showcase-textPrimary">
                  {step.title}
                </h3>
                <p className="text-[11px] sm:text-xs text-showcase-textSecondary leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Right Pin Accent */}
          <div className="hidden lg:flex lg:col-span-2 justify-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-showcase-accent/25 text-showcase-accent shadow-glow">
              <MapPin className="w-6 h-6 fill-showcase-accent text-showcase-bgDeep" aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
