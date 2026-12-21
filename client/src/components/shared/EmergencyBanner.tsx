import { PhoneCall } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

interface EmergencyBannerProps {
  variant?: 'light' | 'dark';
}

export function EmergencyBanner({ variant = 'light' }: EmergencyBannerProps) {
  const { t } = useI18n();

  return (
    <div
      role="alert"
      className={
        variant === 'dark'
          ? 'bg-[#281214] border-b border-[#4A2226] text-[#F5D0D2] px-3 py-1.5 text-xs'
          : 'bg-red-50 border-b border-red-200 text-red-900 px-3 py-1.5 text-xs sm:text-sm'
      }
    >
      <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center font-medium">
        <PhoneCall
          className={`w-3.5 h-3.5 shrink-0 ${variant === 'dark' ? 'text-[#F28B8F]' : 'text-red-600'}`}
          aria-hidden="true"
        />
        <span>{t.emergencyBanner}</span>
      </div>
    </div>
  );
}
