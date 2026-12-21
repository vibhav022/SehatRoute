import { ArrowRight, Lightbulb } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';

export function HealthTipsCard() {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="sr-portal-card rounded-2xl border border-[#6ff2cd]/20 bg-[#052623]/90 backdrop-blur-md p-6 space-y-4 h-full flex flex-col justify-between">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-[#6ff2cd]" aria-hidden="true" />
          <h3 className="text-base font-semibold text-white">
            {t.patientPortal.healthTips.title}
          </h3>
        </div>

        <p className="text-xs sm:text-sm text-[#9dbbb6] leading-relaxed">
          {t.patientPortal.healthTips.desc}
        </p>

        {expanded && (
          <p className="text-xs text-[#7aa8a0] leading-relaxed border-t border-[#6ff2cd]/15 pt-2.5">
            {t.patientPortal.healthTips.disclaimer}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6ff2cd] hover:underline self-start"
      >
        <span>{t.patientPortal.healthTips.readMore}</span>
        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
