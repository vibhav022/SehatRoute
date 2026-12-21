import { ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../../animations';
import { useI18n } from '../../../i18n/I18nContext';

export function TrustSection() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLElement>(null);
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
    <section id="clarity-strip" ref={scopeRef} className="bg-[#F6F5F0] text-[#08241A] py-14 sm:py-16">
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
        <div className="sr-trust-card rounded-3xl border border-[#E4E2DA] bg-white p-6 sm:px-8 sm:py-7 flex items-center justify-between gap-5 shadow-sm">
          <button
            type="button"
            aria-label="Previous clarity highlight"
            onClick={() => setIdx((prev) => (prev - 1 + pillars.length) % pillars.length)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D4E2DA] text-[#14533C] hover:bg-[#E8F3ED]"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex-1 grid lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#08241A]">
                {t.landing.clarityTitle}{' '}
                <span className="text-[#14533C]">{t.landing.clarityTitleAccent}</span>
              </h2>
              <p className="text-xs text-[#4A5D54] mt-1">
                Trusted healthcare guidance for patients and families.
              </p>
            </div>

            <div className="lg:col-span-7 flex items-center gap-3.5 rounded-2xl border border-[#E4E2DA] bg-[#FAF9F5] px-4 py-3.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E1F2EA] text-[#14533C]">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#08241A]">
                  {current.title}
                </p>
                <p className="text-xs text-[#4A5D54] leading-relaxed mt-0.5">
                  {current.desc}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Next clarity highlight"
            onClick={() => setIdx((prev) => (prev + 1) % pillars.length)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D4E2DA] text-[#14533C] hover:bg-[#E8F3ED]"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
