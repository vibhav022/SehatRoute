import { CheckCircle2, Layers } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { NonDiagnosticNotice } from './NonDiagnosticNotice';

interface PhasePlaceholderCardProps {
  moduleName: string;
  phaseTag: string;
  summary: string;
  plannedFeatures: string[];
  showNonDiagnostic?: boolean;
}

export function PhasePlaceholderCard({
  moduleName,
  phaseTag,
  summary,
  plannedFeatures,
  showNonDiagnostic = true,
}: PhasePlaceholderCardProps) {
  const { t } = useI18n();

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-800">
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{phaseTag}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 pt-1">{moduleName}</h1>
        </div>
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {t.common.whatLivesHere}
        </p>
        <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{summary}</p>
      </div>

      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
          {t.common.plannedFeatures}
        </h2>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {plannedFeatures.map((feature) => (
            <li
              key={feature}
              className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-canvas p-3 text-sm text-slate-700"
            >
              <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      {showNonDiagnostic && (
        <div className="pt-1">
          <NonDiagnosticNotice compact />
        </div>
      )}
    </div>
  );
}
