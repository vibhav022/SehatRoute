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
import { BrandLogo, GlassCard, ShowcaseButton, ShowcaseSection } from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

const PRIVACY_PILLAR_ICONS = [Lock, CheckCircle2, ShieldCheck, Sparkles, Globe];

export function MobileAndPrivacyBento() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLDivElement>(null);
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
    <ShowcaseSection secondaryBg className="!py-20 sm:!py-28">
      <div ref={scopeRef} className="grid lg:grid-cols-12 gap-7 lg:gap-8 items-stretch">
        {/* Left Bento Card: Your Health Companion On the Go */}
        <GlassCard className="lg:col-span-6 !p-7 sm:!p-8 relative overflow-hidden">
          <svg
            viewBox="0 0 400 260"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
            aria-hidden="true"
          >
            <ellipse
              cx="290"
              cy="140"
              rx="145"
              ry="70"
              transform="rotate(-14 290 140)"
              fill="none"
              stroke="rgba(213, 246, 74, 0.35)"
              strokeWidth="1.5"
            />
          </svg>

          <div className="relative z-10 grid sm:grid-cols-12 gap-5 items-center h-full">
            <div className="sm:col-span-6 space-y-4">
              <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-showcase-textPrimary leading-[1.15]">
                {t.landing.onTheGoTitle}{' '}
                <span className="block text-showcase-accent">{t.landing.onTheGoTitleAccent}</span>
              </h2>

              <ul className="space-y-2.5">
                {t.landing.onTheGoBenefits.map((benefit) => (
                  <li key={benefit} className="flex items-center gap-2.5 text-xs text-showcase-textPrimary">
                    <CheckCircle2 className="w-4 h-4 text-showcase-accent shrink-0" aria-hidden="true" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-1">
                <ShowcaseButton to="/app" variant="primary" size="sm">
                  <span>{t.landing.onTheGoCta}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </ShowcaseButton>
              </div>
            </div>

            {/* Smartphone Mockup with Scroll Entrance */}
            <div className="sm:col-span-6 flex justify-center">
              <div
                ref={phoneRef}
                className="w-48 rounded-[28px] border-2 border-showcase-borderStrong bg-showcase-bgDeep p-3 shadow-glass rotate-6"
              >
                <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-showcase-borderStrong" />
                <div className="space-y-2.5 rounded-2xl border border-showcase-border bg-showcase-card/85 p-3">
                  <BrandLogo variant="dark" size="sm" label={t.brand} />
                  <p className="text-[11px] font-bold text-showcase-accent leading-snug">
                    Your Health. Our Route.
                  </p>
                  <div className="h-20 rounded-xl border border-showcase-border bg-showcase-bgDeep/90 relative overflow-hidden p-2">
                    <svg viewBox="0 0 120 60" className="w-full h-full" aria-hidden="true">
                      <path
                        d="M 10 48 Q 55 15 110 22"
                        fill="none"
                        stroke="#D5F64A"
                        strokeWidth="2"
                      />
                      <circle cx="35" cy="34" r="3" fill="#79ED68" />
                      <circle cx="85" cy="20" r="4" fill="#D5F64A" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Right Bento Card: Your Health. Your Choice. Your Privacy. */}
        <div id="about" className="lg:col-span-6 flex">
          <GlassCard className="!p-7 sm:!p-8 w-full flex flex-col justify-between gap-8 relative overflow-hidden">
            <div className="flex items-start justify-between gap-4">
              <div className="sr-privacy-headline space-y-2">
                <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-showcase-textPrimary leading-[1.15]">
                  {t.landing.privacyTitle}{' '}
                  <span className="block text-showcase-accent">{t.landing.privacyTitleAccent}</span>
                </h2>
                <Link
                  to="/privacy-consent"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-showcase-accent hover:underline"
                >
                  <span>{t.common.privacyConsent}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* Drawn Shield SVG + Lock */}
              <div className="relative inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-showcase-borderStrong bg-showcase-accentSoft text-showcase-accent shadow-glow">
                <svg viewBox="0 0 24 24" className="w-9 h-9" fill="none" aria-hidden="true">
                  <path
                    ref={shieldPathRef}
                    d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                    stroke="#D5F64A"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <UserCheck className="absolute -bottom-1 -right-1 w-4 h-4 text-showcase-accent" aria-hidden="true" />
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2 text-center">
              {privacyLabels.map((label, idx) => {
                const Icon = PRIVACY_PILLAR_ICONS[idx % PRIVACY_PILLAR_ICONS.length];
                return (
                  <div key={label} className="sr-privacy-badge flex flex-col items-center gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-showcase-borderStrong bg-showcase-bgDeep/85 text-showcase-accent">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-showcase-textSecondary leading-tight">
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </div>
      </div>
    </ShowcaseSection>
  );
}
