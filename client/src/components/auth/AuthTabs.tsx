import { UserCheck, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

interface AuthTabsProps {
  active: 'login' | 'register';
}

export function AuthTabs({ active }: AuthTabsProps) {
  const { t } = useI18n();

  return (
    <div
      role="tablist"
      aria-label="Authentication mode"
      className="grid grid-cols-2 gap-1.5 rounded-2xl border border-showcase-border bg-showcase-bgDeep/80 p-1.5"
    >
      <Link
        to="/login"
        role="tab"
        aria-selected={active === 'login'}
        className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
          active === 'login'
            ? 'bg-showcase-accentSoft border border-showcase-borderStrong text-showcase-accent'
            : 'text-showcase-textSecondary hover:text-showcase-textPrimary border border-transparent'
        }`}
      >
        <UserCheck className="w-4 h-4" aria-hidden="true" />
        <span>{t.auth.tabLogin}</span>
      </Link>

      <Link
        to="/register"
        role="tab"
        aria-selected={active === 'register'}
        className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
          active === 'register'
            ? 'bg-showcase-accentSoft border border-showcase-borderStrong text-showcase-accent'
            : 'text-showcase-textSecondary hover:text-showcase-textPrimary border border-transparent'
        }`}
      >
        <UserPlus className="w-4 h-4" aria-hidden="true" />
        <span>{t.auth.tabRegister}</span>
      </Link>
    </div>
  );
}
