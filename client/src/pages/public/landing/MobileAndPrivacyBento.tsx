import { ArrowRight, CheckCircle2, Globe, Lock, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  animatePhone3DEntrance,
  EASE_SMOOTH,
  gsap,
  prefersReducedMotion,
  useGSAP,
} from '../../../animations';
import { BrandLogo } from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

const PRIVACY_PILLAR_ICONS = [Lock, CheckCircle2, ShieldCheck, Sparkles, Globe];

export function MobileAndPrivacyBento() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const shieldPathRef = useRef<SVGPathElement>(null);

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;

      if (phoneRef.current) {
        animatePhone3DEntrance(phoneRef.current, scopeRef.current);
      }

      gsap.from('.sr-privacy-headline', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: scopeRef.current,
          start: 'top 84%',
          once: true,
        },
      });

      if (shieldPathRef.current) {
        const len = shieldPathRef.current.getTotalLength();
        gsap.set(shieldPathRef.current, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(shieldPathRef.current, {
          strokeDashoffset: 0,
          duration: 1.1,
          ease: EASE_SMOOTH,
          scrollTrigger: {
            trigger: scopeRef.current,
            start: 'top 80%',
            once: true,
          },
        });
      }

      gsap.from('.sr-privacy-badge', {
        y: 14,
        opacity: 0,
        duration: 0.45,
        stagger: 0.07,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: scopeRef.current,
          start: 'top 78%',
          once: true,
        },
      });
    },
    { scope: scopeRef }
  );

  const privacyLabels = [
    'Private Storage',
    'Purpose-Specific Consent',
    'Secure Access',
    'Verified Sources',
    'Bilingual Experience',
  ];

  return (
    <section ref={scopeRef} className="bg-[#EFECE4] text-[#08241A] py-20 sm:py-24 border-t border-[#E2DFD5]">
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 grid lg:grid-cols-12 gap-7 items-stretch">
        {/* Left Card: Mobile Companion */}
        <div className="lg:col-span-6 rounded-3xl border border-[#E4E2DA] bg-white p-7 sm:p-8 relative overflow-hidden">
          <div className="grid sm:grid-cols-12 gap-6 items-center h-full">
            <div className="sm:col-span-6 space-y-4">
              <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#08241A] leading-[1.15]">
                {t.landing.onTheGoTitle}{' '}
                <span className="block text-[#14533C]">{t.landing.onTheGoTitleAccent}</span>
              </h2>

              <ul className="space-y-2.5">
                {t.landing.onTheGoBenefits.map((benefit) => (
                  <li key={benefit} className="flex items-center gap-2.5 text-xs text-[#35483F]">
                    <CheckCircle2 className="w-4 h-4 text-[#14533C] shrink-0" aria-hidden="true" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-1">
                <Link
                  to="/app"
                  className="inline-flex items-center gap-2 rounded-full bg-[#08241A] px-5 py-2.5 text-xs font-semibold text-[#F5F3EC] hover:bg-[#0D3326]"
                >
                  <span>{t.landing.onTheGoCta}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="sm:col-span-6 flex justify-center">
              <div
                ref={phoneRef}
                className="w-48 rounded-[28px] border-2 border-[#14533C]/30 bg-[#072018] p-3 shadow-xl rotate-6"
              >
                <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/20" />
                <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0D3326] p-3">
                  <BrandLogo variant="dark" size="sm" label={t.brand} />
                  <p className="text-[11px] font-bold text-[#6EE7B7] leading-snug">
                    Your Health. Our Route.
                  </p>
                  <div className="h-20 rounded-xl border border-white/10 bg-[#072018] relative overflow-hidden p-2">
                    <svg viewBox="0 0 120 60" className="w-full h-full" aria-hidden="true">
                      <path
                        d="M 10 48 Q 55 15 110 22"
                        fill="none"
                        stroke="#6EE7B7"
                        strokeWidth="2"
                      />
                      <circle cx="35" cy="34" r="3" fill="#34D399" />
                      <circle cx="85" cy="20" r="4" fill="#6EE7B7" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Card: Privacy & DPDP Controls */}
        <div id="about" className="lg:col-span-6 flex">
          <div className="w-full rounded-3xl border border-[#E4E2DA] bg-white p-7 sm:p-8 flex flex-col justify-between gap-8">
            <div className="flex items-start justify-between gap-4">
              <div className="sr-privacy-headline space-y-2">
                <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#08241A] leading-[1.15]">
                  {t.landing.privacyTitle}{' '}
                  <span className="block text-[#14533C]">{t.landing.privacyTitleAccent}</span>
                </h2>
                <Link
                  to="/privacy-consent"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#14533C] hover:underline"
                >
                  <span>{t.common.privacyConsent}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="relative inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#E1F2EA] text-[#14533C]">
                <svg viewBox="0 0 24 24" className="w-9 h-9" fill="none" aria-hidden="true">
                  <path
                    ref={shieldPathRef}
                    d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                    stroke="#14533C"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <UserCheck className="absolute -bottom-1 -right-1 w-4 h-4 text-[#14533C]" aria-hidden="true" />
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2 text-center">
              {privacyLabels.map((label, idx) => {
                const Icon = PRIVACY_PILLAR_ICONS[idx % PRIVACY_PILLAR_ICONS.length];
                return (
                  <div key={label} className="sr-privacy-badge flex flex-col items-center gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#E1F2EA] text-[#14533C]">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-[#4A5D54] leading-tight">
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
