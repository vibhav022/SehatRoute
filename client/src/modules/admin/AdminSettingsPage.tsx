import { Globe, LogOut, MapPin, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LanguageToggle } from '../../components/shared/HeaderControls';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { apiFetch } from '../../lib/api';

interface CityReadinessRow {
  city: string;
  state: string;
  city_tier: string;
  verified_count: number;
  pending_count: number;
  needs_refresh_count: number;
  total_count: number;
}

export function AdminSettingsPage() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [cities, setCities] = useState<CityReadinessRow[]>([]);
  const [loadingCities, setLoadingCities] = useState(true);

  useEffect(() => {
    apiFetch<{ cities: CityReadinessRow[] }>('/api/admin/cities')
      .then((res) => setCities(res.cities ?? []))
      .catch(() => setCities([]))
      .finally(() => setLoadingCities(false));
  }, []);

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-admin-textPrimary">
          {t.adminPortal.settings.title}
        </h2>
        <p className="mt-1 text-sm text-admin-textSecondary">
          {t.adminPortal.settings.subtitle}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-admin-border bg-admin-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-4 h-4 text-admin-lime" aria-hidden="true" />
            <h3 className="text-base font-semibold text-admin-textPrimary">
              {t.patientPortal.settings.securityTitle}
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-admin-textSecondary">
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

        <div className="rounded-2xl border border-admin-border bg-admin-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-admin-lime" aria-hidden="true" />
            <h3 className="text-base font-semibold text-admin-textPrimary">
              {t.patientPortal.settings.languageTitle}
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-admin-textSecondary">
            {t.patientPortal.settings.languageDesc}
          </p>
          <LanguageToggle variant="dark" />
        </div>
      </div>

      {/* City Directory Readiness */}
      <div className="rounded-2xl border border-admin-border bg-admin-card p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <MapPin className="w-4 h-4 text-admin-lime" aria-hidden="true" />
          <h3 className="text-base font-semibold text-admin-textPrimary">
            {t.adminPortal.settings.citiesTitle}
          </h3>
        </div>

        {loadingCities ? (
          <div className="h-24 rounded-xl bg-admin-elevated animate-pulse" />
        ) : cities.length === 0 ? (
          <p className="text-xs text-admin-textSecondary">
            {t.adminPortal.settings.citiesEmpty}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-admin-border text-admin-textMuted uppercase">
                <tr>
                  <th className="py-2.5 pr-4">City</th>
                  <th className="py-2.5 pr-4">State</th>
                  <th className="py-2.5 pr-4">Tier</th>
                  <th className="py-2.5 pr-4">Verified</th>
                  <th className="py-2.5 pr-4">Pending</th>
                  <th className="py-2.5">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-border/60">
                {cities.map((c) => (
                  <tr key={`${c.city}-${c.state}`}>
                    <td className="py-2.5 pr-4 font-semibold text-admin-textPrimary">{c.city}</td>
                    <td className="py-2.5 pr-4 text-admin-textSecondary">{c.state}</td>
                    <td className="py-2.5 pr-4 text-admin-lime">Tier {c.city_tier}</td>
                    <td className="py-2.5 pr-4 text-admin-textPrimary">{c.verified_count}</td>
                    <td className="py-2.5 pr-4 text-admin-textSecondary">{c.pending_count}</td>
                    <td className="py-2.5 text-admin-textPrimary">{c.total_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
