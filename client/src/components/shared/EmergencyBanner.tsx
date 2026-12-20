import { PhoneCall } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

export function EmergencyBanner() {
  const { t } = useI18n();

  return (
    <div
      role="alert"
      className="bg-red-50 border-b border-red-200 text-red-900 px-3 py-1.5 text-xs sm:text-sm"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center font-medium">
        <PhoneCall className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
        <span>{t.emergencyBanner}</span>
      </div>
    </div>
  );
}
