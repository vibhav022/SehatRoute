import { ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { useRef } from 'react';
import { useScrollReveal } from '../../../animations';
import { PriceTruthBadge } from '../../../components/shared/PriceTruthBadge';
import {
  GlassCard,
  SectionHeading,
  ShowcaseButton,
  ShowcaseSection,
} from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

export function CostIntelligenceSection() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLDivElement>(null);

  useScrollReveal({
    scopeRef,
    selector: '.sr-cost-reveal',
    y: 24,
    stagger: 0.08,
    start: 'top 82%',
  });

  return (
    <ShowcaseSection secondaryBg>
      <div ref={scopeRef} className="grid lg:grid-cols-12 gap-10 items-center">
        {/* Left: Copy + Checklist */}
        <div className="lg:col-span-6 space-y-6">
          <SectionHeading
            eyebrow={t.landing.aiEyebrow}
            title={`${t.landing.aiTitle} ${t.landing.aiTitleAccent}`}
            subtitle={t.landing.aiDesc}
          />

          <ul className="space-y-3">
            {t.landing.aiChecklist.map((item) => (
              <li
                key={item}
                className="sr-cost-reveal flex items-center gap-3 text-sm text-showcase-textPrimary"
              >
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-showcase-accentSoft text-showcase-accent">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="sr-cost-reveal pt-1">
            <ShowcaseButton to="/app/costs" variant="primary" size="md">
              <span>{t.nav.costs}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </ShowcaseButton>
          </div>
        </div>

        {/* Right: Cost-Analysis Preview + Reused PriceTruthBadge */}
        <div className="lg:col-span-6">
          <GlassCard className="sr-cost-reveal space-y-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-showcase-accent">
                {t.landing.previewLabel}
              </span>
              <span className="rounded-full border border-showcase-border bg-showcase-bgDeep/80 px-2.5 py-0.5 text-[11px] text-showcase-textSecondary">
                CareBasket + Benchmark
              </span>
            </div>

            <div className="rounded-2xl border border-showcase-border bg-showcase-bgDeep/85 p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-showcase-textPrimary">
                    Sample Procedure Cost Breakdown
                  </p>
                  <p className="text-xs text-showcase-textSecondary">
                    Itemized estimate + verified reference provenance
                  </p>
                </div>
                <span className="text-sm font-bold text-showcase-accent whitespace-nowrap">
                  ₹18,000 – ₹32,000
                </span>
              </div>

              <PriceTruthBadge
                source="CGHS Oct 2025 Reference"
                scope="Coded CGHS procedures (Indore Tier-Y)"
                lastChecked="Oct 2025"
                evidenceLevel="high"
              />
            </div>

            <div className="rounded-xl border border-showcase-border bg-showcase-card/70 p-3.5 flex items-start gap-2.5 text-xs text-showcase-textSecondary leading-relaxed">
              <Info className="w-4 h-4 text-showcase-accent shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t.landing.cghsDisclaimer}</span>
            </div>
          </GlassCard>
        </div>
      </div>
    </ShowcaseSection>
  );
}
