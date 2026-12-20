import { ArrowRight, FolderLock, Globe, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { LanguageToggle } from '../../components/shared/HeaderControls';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';

export function SettingsPage() {
  const { t } = useI18n();
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-portal-textPrimary">
          {t.patientPortal.settings.title}
        </h2>
        <p className="mt-1 text-sm text-portal-textSecondary">
          {t.patientPortal.settings.subtitle}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-5">
        {/* Personal Profile */}
        <div className="rounded-2xl border border-portal-border bg-portal-card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <FolderLock className="w-4 h-4 text-portal-lime" aria-hidden="true" />
              <h3 className="text-base font-semibold text-portal-textPrimary">
                {t.patientPortal.settings.profileTitle}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-portal-textSecondary leading-relaxed">
              {t.patientPortal.settings.profileDesc}
            </p>
          </div>
          <Link
            to="/app/vault"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-portal-lime hover:underline"
          >
            <span>{t.patientPortal.settings.profileCta}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Language Preference */}
        <div className="rounded-2xl border border-portal-border bg-portal-card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-portal-lime" aria-hidden="true" />
              <h3 className="text-base font-semibold text-portal-textPrimary">
                {t.patientPortal.settings.languageTitle}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-portal-textSecondary leading-relaxed">
              {t.patientPortal.settings.languageDesc}
            </p>
          </div>
          <div>
            <LanguageToggle variant="dark" />
          </div>
        </div>

        {/* DPDP Privacy & AI Consent */}
        <div className="rounded-2xl border border-portal-border bg-portal-card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-portal-lime" aria-hidden="true" />
              <h3 className="text-base font-semibold text-portal-textPrimary">
                {t.patientPortal.settings.privacyTitle}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-portal-textSecondary leading-relaxed">
              {t.patientPortal.settings.privacyDesc}
            </p>
          </div>
          <Link
            to="/privacy-consent"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-portal-lime hover:underline"
          >
            <span>{t.patientPortal.settings.privacyCta}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Session & Account */}
        <div className="rounded-2xl border border-portal-border bg-portal-card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <UserCheck className="w-4 h-4 text-portal-lime" aria-hidden="true" />
              <h3 className="text-base font-semibold text-portal-textPrimary">
                {t.patientPortal.settings.securityTitle}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-portal-textSecondary leading-relaxed">
              {isAuthenticated
                ? `${user?.name} (${user?.email}) — ${t.patientPortal.settings.securityDesc}`
                : t.patientPortal.profileMenu.guest}
            </p>
          </div>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => void logout().then(() => navigate('/login'))}
              className="inline-flex items-center gap-2 rounded-full border border-red-500/40 bg-red-950/40 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-950/70 self-start"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.patientPortal.profileMenu.logout}</span>
            </button>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-portal-lime px-4 py-2 text-xs font-semibold text-portal-bg self-start"
            >
              <span>{t.patientPortal.profileMenu.signIn}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
