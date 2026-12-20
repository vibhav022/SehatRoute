import { ShieldAlert } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

interface NonDiagnosticNoticeProps {
  compact?: boolean;
}

export function NonDiagnosticNotice({ compact = false }: NonDiagnosticNoticeProps) {
  const { t } = useI18n();

  return (
    <div className="inline-flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
      <span>{compact ? t.nonDiagnosticShort : t.nonDiagnosticFull}</span>
    </div>
  );
}
