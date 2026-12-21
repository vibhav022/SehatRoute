import { ArrowRight, MapPin, Scale, ShieldCheck, Zap } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../../animations';
import { useI18n } from '../../../i18n/I18nContext';

const WHY_ICONS = [Zap, MapPin, Scale, ShieldCheck];
const WHY_ROUTES = ['/app', '/app/discover', '/app/costs', '/privacy-consent'];

export function BenefitGrid() {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);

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

  return (
    <section id="features" ref={ref} className="bg-[#F6F5F0] text-[#08241A] py-20 sm:py-24">
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Editorial Intro */}
          <div className="sr-why-heading lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4E2DA] bg-[#E8F3ED] px-3.5 py-1 text-xs font-semibold text-[#14533C]">
              <span>+ {t.landing.whyEyebrow}</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#08241A] leading-[1.1]">
              {t.landing.whyTitle}{' '}
              <span className="text-[#14533C]">{t.landing.whyTitleAccent}</span>
            </h2>

            <p className="text-sm sm:text-base text-[#4A5D54] leading-relaxed max-w-md">
              {t.landing.clarityDesc}
            </p>

            <div className="pt-1">
              <Link
                to="/app"
                className="inline-flex items-center gap-2 rounded-full bg-[#08241A] px-6 py-3 text-sm font-semibold text-[#F5F3EC] hover:bg-[#0D3326]"
              >
                <span>{t.landing.ctaExplore}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right 2x2 Feature Cards */}
          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-5">
            {t.landing.whyCards.map((card, i) => {
              const Icon = WHY_ICONS[i % WHY_ICONS.length];
              return (
                <Link
                  key={card.title}
                  to={WHY_ROUTES[i] ?? '/app'}
                  className="sr-why-card rounded-3xl border border-[#E4E2DA] bg-white p-6 sm:p-7 space-y-3 shadow-sm hover:border-[#14533C]/40 transition-colors"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E1F2EA] text-[#14533C]">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-bold text-[#08241A]">{card.title}</h3>
                  <p className="text-xs sm:text-sm text-[#4A5D54] leading-relaxed">
                    {card.desc}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
