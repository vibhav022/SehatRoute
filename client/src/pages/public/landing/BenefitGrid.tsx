import { MapPin, Scale, ShieldCheck, Zap } from 'lucide-react';
import { useRef } from 'react';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../../animations';
import { GlassCard, ShowcaseSection } from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

const WHY_ICONS = [Zap, MapPin, Scale, ShieldCheck];

export function BenefitGrid() {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!ref.current || prefersReducedMotion()) return;

      gsap.from('.sr-why-heading', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 86%',
          once: true,
        },
      });

      gsap.from('.sr-why-card', {
        y: 24,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 82%',
          once: true,
        },
      });
    },
    { scope: ref }
  );

  const handleHover = (el: HTMLElement, enter: boolean) => {
    if (prefersReducedMotion()) return;
    gsap.to(el, {
      y: enter ? -3 : 0,
      duration: 0.22,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  };

  return (
    <ShowcaseSection id="features" className="!py-20 sm:!py-28">
      <div ref={ref} className="space-y-12 sm:space-y-14">
        <div className="sr-why-heading text-center space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-showcase-accent">
            {t.landing.whyEyebrow}
          </p>
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-showcase-textPrimary">
            {t.landing.whyTitle}{' '}
            <span className="text-showcase-accent">{t.landing.whyTitleAccent}</span>
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {t.landing.whyCards.map((card, i) => {
            const Icon = WHY_ICONS[i % WHY_ICONS.length];
            return (
              <div
                key={card.title}
                onMouseEnter={(e) => handleHover(e.currentTarget, true)}
                onMouseLeave={(e) => handleHover(e.currentTarget, false)}
                className="sr-why-card h-full"
              >
                <GlassCard interactive className="text-center !p-7 sm:!p-8 flex flex-col items-center gap-4 h-full">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-showcase-accentSoft text-showcase-accent">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-showcase-textPrimary">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-showcase-textSecondary leading-relaxed">
                    {card.desc}
                  </p>
                </GlassCard>
              </div>
            );
          })}
        </div>
      </div>
    </ShowcaseSection>
  );
}
