import { HeartPulse } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';
import { EmergencyBanner } from '../shared/EmergencyBanner';
import { LanguageToggle } from '../shared/HeaderControls';
import { NonDiagnosticNotice } from '../shared/NonDiagnosticNotice';

export function PublicLayout() {
  const { t } = useI18n();

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <EmergencyBanner />

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <HeartPulse className="w-5 h-5" />
            </span>
            <span className="text-lg tracking-tight">{t.brand}</span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <LanguageToggle />
            <Link
              to="/login"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.common.login}
            </Link>
            <Link
              to="/app"
              className="rounded-lg bg-teal-600 px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-teal-700 shadow-sm"
            >
              {t.common.openPortal}
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-sm font-semibold text-slate-900">
              {t.brand} — {t.tagline}
            </p>
            <NonDiagnosticNotice compact />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
            <Link to="/privacy-consent" className="hover:text-teal-700 underline-offset-4 hover:underline">
              {t.common.privacyConsent}
            </Link>
            <Link to="/app" className="hover:text-teal-700">
              {t.portals.patient}
            </Link>
            <Link to="/provider" className="hover:text-teal-700">
              {t.portals.provider}
            </Link>
            <Link to="/admin" className="hover:text-teal-700">
              {t.portals.admin}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
