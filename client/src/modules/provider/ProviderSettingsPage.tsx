import { ArrowRight, Globe, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { LanguageToggle } from '../../components/shared/HeaderControls';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';

export function ProviderSettingsPage() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-portal-textPrimary">
          {t.providerPortal.settings.title}
        </h2>
        <p className="mt-1 text-sm text-portal-textSecondary">
          {t.providerPortal.settings.subtitle}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-portal-border bg-portal-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-4 h-4 text-portal-lime" aria-hidden="true" />
            <h3 className="text-base font-semibold text-portal-textPrimary">
              {t.patientPortal.settings.securityTitle}
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-portal-textSecondary">
            {user?.name} ({user?.email}) — {t.patientPortal.settings.securityDesc}
          </p>
          <button
            type="button"
            onClick={() => void logout().then(() => navigate('/login'))}
            className="inline-flex items-center gap-2 rounded-full border border-red-500/40 bg-red-950/40 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-950/70"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.patientPortal.profileMenu.logout}</span>
          </button>
        </div>

        <div className="rounded-2xl border border-portal-border bg-portal-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-portal-lime" aria-hidden="true" />
            <h3 className="text-base font-semibold text-portal-textPrimary">
              {t.patientPortal.settings.languageTitle}
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-portal-textSecondary">
            {t.patientPortal.settings.languageDesc}
          </p>
          <LanguageToggle variant="dark" />
        </div>

        <div className="rounded-2xl border border-portal-border bg-portal-card p-6 space-y-4 sm:col-span-2">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-portal-lime" aria-hidden="true" />
            <h3 className="text-base font-semibold text-portal-textPrimary">
              {t.patientPortal.settings.privacyTitle}
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-portal-textSecondary">
            {t.patientPortal.settings.privacyDesc}
          </p>
          <Link
            to="/privacy-consent"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-portal-lime hover:underline"
          >
            <span>{t.patientPortal.settings.privacyCta}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
