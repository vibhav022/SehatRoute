import { ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../../animations';
import { GlassCard, ShowcaseSection } from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

export function TrustSection() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);

  const pillars = t.landing.trustPillars;
  const current = pillars[idx % pillars.length];

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;
      gsap.from('.sr-trust-card', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: scopeRef.current,
          start: 'top 86%',
          once: true,
        },
      });
    },
    { scope: scopeRef }
  );

  return (
    <ShowcaseSection id="clarity-strip" className="!py-16 sm:!py-20">
      <div ref={scopeRef}>
        <GlassCard className="sr-trust-card !p-6 sm:!px-8 sm:!py-7 flex items-center justify-between gap-5">
          <button
            type="button"
            aria-label="Previous clarity highlight"
            onClick={() => setIdx((prev) => (prev - 1 + pillars.length) % pillars.length)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-showcase-border text-showcase-textSecondary hover:border-showcase-borderStrong hover:text-showcase-accent"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex-1 grid lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-showcase-textPrimary">
                {t.landing.clarityTitle}{' '}
                <span className="text-showcase-accent">{t.landing.clarityTitleAccent}</span>
              </h2>
              <p className="text-xs text-showcase-textSecondary mt-1">
                Trusted healthcare guidance for patients and families.
              </p>
            </div>

            <div className="lg:col-span-7 flex items-center gap-3.5 rounded-2xl border border-showcase-border bg-showcase-bgDeep/75 px-4 py-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-showcase-accentSoft text-showcase-accent">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-showcase-textPrimary">
                  {current.title}
                </p>
                <p className="text-xs text-showcase-textSecondary leading-relaxed mt-0.5">
                  {current.desc}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Next clarity highlight"
            onClick={() => setIdx((prev) => (prev + 1) % pillars.length)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-showcase-border text-showcase-textSecondary hover:border-showcase-borderStrong hover:text-showcase-accent"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </GlassCard>
      </div>
    </ShowcaseSection>
  );
}
