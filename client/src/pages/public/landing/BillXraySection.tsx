import { ArrowRight, CheckCircle2, FileScan, ShieldAlert } from 'lucide-react';
import { useRef } from 'react';
import { animateBillXrayScan, prefersReducedMotion, useGSAP } from '../../../animations';
import {
  GlassCard,
  SectionHeading,
  ShowcaseButton,
  ShowcaseImageFrame,
  ShowcaseSection,
} from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

export function BillXraySection() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;
      animateBillXrayScan(scopeRef.current);
    },
    { scope: scopeRef }
  );

  return (
    <ShowcaseSection>
      <div ref={scopeRef} className="grid lg:grid-cols-12 gap-10 items-center">
        {/* Left: Decorative BillXray Scanner Frame (Zero API/upload triggers) */}
        <div className="lg:col-span-6">
          <div className="sr-scan-panel relative rounded-3xl overflow-hidden border border-showcase-borderStrong bg-showcase-card p-3 shadow-glass">
            <div className="sr-scan-photo relative rounded-2xl overflow-hidden">
              <ShowcaseImageFrame
                src="/images/bill-desk.jpg"
                alt="Reviewing medical invoice with BillXray cost transparency"
                aspectClass="aspect-[16/11]"
              />

              {/* 4 Corner Scanner Brackets */}
              <span className="pointer-events-none absolute top-3 left-3 h-6 w-6 border-t-2 border-l-2 border-showcase-accent rounded-tl-md" aria-hidden="true" />
              <span className="pointer-events-none absolute top-3 right-3 h-6 w-6 border-t-2 border-r-2 border-showcase-accent rounded-tr-md" aria-hidden="true" />
              <span className="pointer-events-none absolute bottom-3 left-3 h-6 w-6 border-b-2 border-l-2 border-showcase-accent rounded-bl-md" aria-hidden="true" />
              <span className="pointer-events-none absolute bottom-3 right-3 h-6 w-6 border-b-2 border-r-2 border-showcase-accent rounded-br-md" aria-hidden="true" />

              {/* Animated Scan Beam */}
              <div
                aria-hidden="true"
                className="sr-scan-beam pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-showcase-accent to-transparent shadow-glow"
              />
            </div>

            {/* Illustrative Audit Card Overlay */}
            <GlassCard className="sr-bill-card mt-3 !p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-showcase-accent uppercase tracking-wider">
                  <FileScan className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.landing.previewLabel}</span>
                </span>
                <span className="text-showcase-textMuted">User Confirmation Required</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-showcase-border bg-showcase-bgDeep/80 p-2.5 flex items-center gap-2 text-showcase-textPrimary">
                  <CheckCircle2 className="w-4 h-4 text-showcase-accent shrink-0" aria-hidden="true" />
                  <span>Line-item arithmetic verified</span>
                </div>
                <div className="rounded-xl border border-showcase-border bg-showcase-bgDeep/80 p-2.5 flex items-center gap-2 text-showcase-textSecondary">
                  <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>NPPA cap &amp; GST sticker check</span>
                </div>
              </div>
            </GlassCard>
          </div>
        </div>

        {/* Right: Copy */}
        <div className="lg:col-span-6 space-y-6">
          <SectionHeading
            eyebrow={t.landing.billEyebrow}
            title={`${t.landing.billTitleNew} ${t.landing.billAccentNew}`}
            subtitle={t.landing.billDesc}
          />

          <div>
            <ShowcaseButton to="/app/documents" variant="primary" size="md">
              <span>{t.landing.billCta}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </ShowcaseButton>
          </div>
        </div>
      </div>
    </ShowcaseSection>
  );
}
