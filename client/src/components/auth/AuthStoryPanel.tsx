import { MapPin, ShieldCheck, Users, Zap } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

const BENEFIT_ICONS = [ShieldCheck, Zap, Users, MapPin];

export function AuthStoryPanel() {
  const { t } = useI18n();

  return (
    <div className="relative flex flex-col justify-center gap-8 lg:pr-6">
      <div className="space-y-6">
        <div className="sr-auth-eyebrow inline-flex items-center rounded-full border border-[#6ff2cd]/30 bg-[#03211f]/80 px-3.5 py-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6ff2cd]">
          {t.auth.eyebrow}
        </div>

        <div className="space-y-0.5">
          <div className="overflow-hidden">
            <h1 className="sr-auth-line text-4xl sm:text-5xl xl:text-[56px] font-extrabold tracking-tight text-white leading-[1.04]">
              {t.auth.headlineLine1}
            </h1>
          </div>
          <div className="overflow-hidden">
            <p className="sr-auth-line text-4xl sm:text-5xl xl:text-[56px] font-extrabold tracking-tight text-[#6ff2cd] leading-[1.06]">
              {t.auth.headlineLine2}
            </p>
          </div>
        </div>

        <p className="sr-auth-sub text-sm sm:text-base text-[#d7efeb] max-w-md leading-relaxed">
          {t.auth.subtitle}
        </p>

        {/* 4 Compact Benefit Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {t.auth.benefits.map((item, idx) => {
            const Icon = BENEFIT_ICONS[idx % BENEFIT_ICONS.length];
            return (
              <div
                key={item.title}
                className="sr-auth-benefit rounded-2xl border border-[#6ff2cd]/20 bg-[#03211f]/80 backdrop-blur-md p-3.5 space-y-2 hover:border-[#6ff2cd]/50 transition-colors"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#6ff2cd]/15 text-[#6ff2cd]">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-white leading-snug">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[#9dbbb6] mt-0.5 leading-snug">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
