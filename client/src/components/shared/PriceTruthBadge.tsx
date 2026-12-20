import { CheckCircle2, Info } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { DataBadge, type DataBadgeVariant } from './DataBadge';

export type EvidenceLevel = 'high' | 'medium' | 'low';

interface PriceTruthBadgeProps {
  source: string;
  scope: string;
  lastChecked: string;
  evidenceLevel: EvidenceLevel;
  statusVariant?: DataBadgeVariant;
  isDemo?: boolean;
}

const EVIDENCE_STYLES: Record<EvidenceLevel, string> = {
  high: 'bg-teal-50 text-teal-800 border-teal-200',
  medium: 'bg-amber-50 text-amber-800 border-amber-200',
  low: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function PriceTruthBadge({
  source,
  scope,
  lastChecked,
  evidenceLevel,
  statusVariant,
  isDemo = false,
}: PriceTruthBadgeProps) {
  const { t } = useI18n();

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 shadow-sm">
      {isDemo && <DataBadge variant="demo" />}
      {statusVariant && <DataBadge variant={statusVariant} />}
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium ${EVIDENCE_STYLES[evidenceLevel]}`}
      >
        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
        {t.priceTruth.evidence}: {t.priceTruth[evidenceLevel]}
      </span>
      <span className="inline-flex items-center gap-1">
        <Info className="w-3 h-3 text-slate-400" aria-hidden="true" />
        <strong className="font-medium text-slate-900">{t.priceTruth.source}:</strong> {source}
      </span>
      <span className="text-slate-300">|</span>
      <span>
        <strong className="font-medium text-slate-900">{t.priceTruth.scope}:</strong> {scope}
      </span>
      <span className="text-slate-300">|</span>
      <span>
        <strong className="font-medium text-slate-900">{t.priceTruth.checked}:</strong> {lastChecked}
      </span>
    </div>
  );
}
