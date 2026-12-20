import { ArrowRight, Mic, Sparkles } from 'lucide-react';
import { useRef } from 'react';
import { animateVoiceSection, prefersReducedMotion, useGSAP } from '../../../animations';
import {
  GlassCard,
  SectionHeading,
  ShowcaseButton,
  ShowcaseImageFrame,
  ShowcaseSection,
} from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

const WAVE_HEIGHTS = [24, 48, 34, 62, 42, 74, 52, 66, 38, 56, 30, 44];

export function VoiceCopilotSection() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;
      animateVoiceSection(scopeRef.current);
    },
    { scope: scopeRef }
  );

  return (
    <ShowcaseSection secondaryBg>
      <div ref={scopeRef} className="grid lg:grid-cols-12 gap-10 items-center">
        {/* Left: Copy + Waveform + Structured Care Brief Preview */}
        <div className="lg:col-span-6 space-y-6">
          <SectionHeading
            eyebrow={t.landing.voiceEyebrow}
            title={t.landing.voiceTitle}
            subtitle={t.landing.voiceDesc}
          />

          <GlassCard className="!p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-showcase-accent text-showcase-bgDeep shadow-glow">
                  <Mic className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-showcase-accent">
                    {t.landing.voiceLabel}
                  </p>
                  <p className="text-xs text-showcase-textSecondary">
                    English • हिंदी • Hinglish
                  </p>
                </div>
              </div>

              <div className="flex items-end gap-1.5 h-10" aria-hidden="true">
                {WAVE_HEIGHTS.map((h, i) => (
                  <span
                    key={i}
                    className="sr-wave-bar w-1.5 rounded-full bg-showcase-accent/85"
                    style={{ height: `${Math.round(h * 0.45)}px` }}
                  />
                ))}
              </div>
            </div>

            <div className="sr-voice-output rounded-xl border border-showcase-border bg-showcase-bgDeep/85 p-4 space-y-2">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-showcase-accent">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.copilot.careBriefTitle}</span>
              </div>
              <p className="text-xs text-showcase-textPrimary">
                Suggested Department: General Medicine • Emergency 112 Check: Clear
              </p>
              <p className="text-[11px] text-showcase-textMuted">
                {t.copilot.specialtyDisclaimer}
              </p>
            </div>
          </GlassCard>

          <div>
            <ShowcaseButton to="/app" variant="primary" size="md">
              <Mic className="w-4 h-4" aria-hidden="true" />
              <span>{t.landing.ctaVoice}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </ShowcaseButton>
          </div>
        </div>

        {/* Right: Portrait Photography */}
        <div className="lg:col-span-6">
          <ShowcaseImageFrame
            src="/images/voice-indian.jpg"
            alt="Bilingual voice care assistant experience on SehatRoute"
            aspectClass="aspect-[4/3.6]"
            className="sr-voice-photo"
          />
        </div>
      </div>
    </ShowcaseSection>
  );
}
