import { ArrowRight, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { useRef } from 'react';
import { useScrollReveal } from '../../../animations';
import {
  GlassCard,
  SectionHeading,
  ShowcaseButton,
  ShowcaseSection,
} from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

export function PrivacySection() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLDivElement>(null);

  useScrollReveal({
    scopeRef,
    selector: '.sr-privacy-item',
    y: 22,
    stagger: 0.08,
    start: 'top 82%',
  });

  return (
    <ShowcaseSection id="about" secondaryBg>
      <div ref={scopeRef} className="grid lg:grid-cols-12 gap-10 items-center">
        {/* Left: Luminous Shield / Lock Graphic */}
        <div className="lg:col-span-5">
          <GlassCard className="sr-privacy-item !p-8 text-center space-y-5">
            <div className="mx-auto relative inline-flex h-24 w-24 items-center justify-center rounded-3xl border border-showcase-accent/40 bg-showcase-accentSoft text-showcase-accent shadow-glow">
              <ShieldCheck className="w-12 h-12" aria-hidden="true" />
              <span className="absolute -bottom-2 -right-2 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-showcase-borderStrong bg-showcase-bgDeep text-showcase-accent">
                <Lock className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-showcase-textPrimary">
                DPDP-Aligned Consent Controls
              </p>
              <p className="text-xs text-showcase-textSecondary leading-relaxed">
                Separate storage, explicit per-purpose AI opt-in, revocable sharing, and full JSON data export.
              </p>
            </div>
          </GlassCard>
        </div>

        {/* Right: 5 Pillars + Privacy CTA */}
        <div className="lg:col-span-7 space-y-6">
          <SectionHeading
            eyebrow={t.landing.privacyEyebrow}
            title={`${t.landing.privacyTitle} ${t.landing.privacyTitleAccent}`}
          />

          <ul className="space-y-3">
            {t.landing.privacyPoints.map((pt) => (
              <li
                key={pt}
                className="sr-privacy-item flex items-start gap-3 text-sm text-showcase-textPrimary"
              >
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-showcase-accentSoft text-showcase-accent mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>

          <div className="sr-privacy-item pt-1">
            <ShowcaseButton to="/privacy-consent" variant="secondary" size="md">
              <span>{t.common.privacyConsent}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </ShowcaseButton>
          </div>
        </div>
      </div>
    </ShowcaseSection>
  );
}
