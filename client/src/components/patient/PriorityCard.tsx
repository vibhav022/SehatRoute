import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

export function PriorityCard() {
  const { t } = useI18n();

  return (
    <div className="sr-portal-card rounded-2xl border border-[#6ff2cd]/20 bg-[#052623]/90 backdrop-blur-md p-6 flex flex-col justify-between gap-4 h-full">
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#6ff2cd]" aria-hidden="true" />
          <h3 className="text-base font-semibold text-white">
            {t.patientPortal.priority.title}
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-[#9dbbb6] leading-relaxed">
          {t.patientPortal.priority.desc}
        </p>
      </div>

      <div>
        <Link
          to="/app/discover"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#6ff2cd]/30 bg-[#031f1d] px-4 py-2 text-xs font-semibold text-white hover:border-[#6ff2cd]"
        >
          <span>{t.patientPortal.priority.cta}</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#6ff2cd]" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
