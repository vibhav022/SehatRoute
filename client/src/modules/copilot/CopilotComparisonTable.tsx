import { ArrowRight, Building2, CheckCircle2, MapPin, ShieldAlert, Stethoscope } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DataBadge } from '../../components/shared/DataBadge';

export interface CopilotFacilityRow {
  id: string;
  isDemoSynthetic: boolean;
  name: string;
  facilityType: string;
  area: string | null;
  city: string;
  distanceKm: number | null;
  pmjayEmpaneled: boolean;
  emergency24x7: boolean;
  doctorCount: number;
  match: {
    totalScore: number;
  };
  priceSummary: {
    status: 'available' | 'partial' | 'unavailable';
    minInr: number | null;
    expectedInr: number | null;
    maxInr: number | null;
    sourceLabel: string | null;
  };
}

interface CopilotComparisonTableProps {
  rows: CopilotFacilityRow[];
  loading: boolean;
  city: string;
  budgetMaxInr?: string;
  includeDemo: boolean;
  onToggleDemo: () => void;
  selectedServiceIds: string[];
}

export function CopilotComparisonTable({
  rows,
  loading,
  city,
  budgetMaxInr,
  includeDemo,
  onToggleDemo,
  selectedServiceIds,
}: CopilotComparisonTableProps) {
  const serviceParam = selectedServiceIds.length ? `&serviceIds=${selectedServiceIds.join(',')}` : '';

  return (
    <div className="rounded-2xl border border-portal-border bg-portal-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-portal-textPrimary flex items-center gap-2">
            <Building2 className="w-4 h-4 text-portal-lime" aria-hidden="true" />
            <span>Nearby Hospitals, Doctors &amp; Budget Comparison ({city})</span>
          </h3>
          <p className="text-xs text-portal-textSecondary mt-0.5">
            Ranked objectively by service match, distance, and verified cost data
            {budgetMaxInr ? ` • Budget ceiling: ₹${Number(budgetMaxInr).toLocaleString('en-IN')}` : ''}.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-portal-textSecondary cursor-pointer">
          <input
            type="checkbox"
            checked={includeDemo}
            onChange={onToggleDemo}
            className="rounded border-portal-border bg-portal-bg text-portal-lime focus:ring-portal-lime"
          />
          <span>Include Demo Samples</span>
        </label>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-14 rounded-xl bg-portal-surface animate-pulse" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-portal-border bg-portal-cardElevated p-5 text-xs text-portal-textSecondary flex flex-wrap items-center justify-between gap-3">
          <span>
            No verified non-demo facilities matched this filter in {city}. Try enabling Demo Samples or opening Discover Care.
          </span>
          <Link
            to="/app/discover"
            className="inline-flex items-center gap-1 rounded-full bg-portal-lime px-3.5 py-1.5 font-semibold text-portal-bg"
          >
            <span>Open Discover Care</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-portal-border text-portal-textMuted uppercase">
              <tr>
                <th className="py-2.5 pr-4">Hospital / Facility</th>
                <th className="py-2.5 pr-4">Doctors</th>
                <th className="py-2.5 pr-4">Distance</th>
                <th className="py-2.5 pr-4">Estimated Cost</th>
                <th className="py-2.5 pr-4">Fit &amp; Support</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-portal-border/60">
              {rows.map((row) => {
                const withinBudget =
                  budgetMaxInr &&
                  row.priceSummary.expectedInr != null &&
                  row.priceSummary.expectedInr <= Number(budgetMaxInr);

                return (
                  <tr key={row.id} className="hover:bg-portal-surface/40">
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-portal-textPrimary">{row.name}</span>
                        {row.isDemoSynthetic && <DataBadge variant="demo" />}
                      </div>
                      <p className="text-[11px] text-portal-textMuted flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-portal-green" aria-hidden="true" />
                        <span>
                          {[row.area, row.city].filter(Boolean).join(', ')} • {row.facilityType}
                        </span>
                      </p>
                    </td>

                    <td className="py-3 pr-4 text-portal-textSecondary">
                      <span className="inline-flex items-center gap-1">
                        <Stethoscope className="w-3.5 h-3.5 text-portal-lime" aria-hidden="true" />
                        <span>{row.doctorCount} listed</span>
                      </span>
                    </td>

                    <td className="py-3 pr-4 text-portal-textPrimary">
                      {row.distanceKm != null ? `${row.distanceKm.toFixed(1)} km` : '—'}
                    </td>

                    <td className="py-3 pr-4">
                      {row.priceSummary.status === 'unavailable' ||
                      row.priceSummary.minInr == null ? (
                        <span className="text-portal-textMuted">
                          Price not available — request quote
                        </span>
                      ) : (
                        <div>
                          <p className="font-semibold text-portal-lime">
                            ₹{row.priceSummary.minInr.toLocaleString('en-IN')} – ₹
                            {(row.priceSummary.maxInr ?? row.priceSummary.minInr).toLocaleString('en-IN')}
                          </p>
                          <p className="text-[10px] text-portal-textMuted">
                            {row.priceSummary.sourceLabel ?? 'Verified catalog'}
                          </p>
                        </div>
                      )}
                    </td>

                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-full border border-portal-border bg-portal-surface px-2 py-0.5 text-[10px] font-semibold text-portal-lime">
                          {row.match.totalScore}/100
                        </span>
                        {row.pmjayEmpaneled && (
                          <span className="rounded-full border border-portal-border bg-portal-surface px-2 py-0.5 text-[10px] text-portal-textPrimary">
                            PM-JAY
                          </span>
                        )}
                        {row.emergency24x7 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full border border-red-500/30 bg-red-950/40 px-2 py-0.5 text-[10px] text-red-200">
                            <ShieldAlert className="w-2.5 h-2.5" aria-hidden="true" /> 24×7
                          </span>
                        )}
                        {withinBudget && (
                          <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-500/30 bg-emerald-950/40 px-2 py-0.5 text-[10px] text-emerald-200">
                            <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" /> In Budget
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 text-right whitespace-nowrap space-x-2">
                      <Link
                        to={`/app/providers/${row.id}`}
                        className="inline-flex items-center gap-1 rounded-full border border-portal-border bg-portal-surface px-3 py-1 text-[11px] font-medium text-portal-textPrimary hover:border-portal-lime/60"
                      >
                        Profile
                      </Link>
                      <Link
                        to={`/app/costs?facilityId=${row.id}${serviceParam}`}
                        className="inline-flex items-center gap-1 rounded-full bg-portal-lime px-3 py-1 text-[11px] font-semibold text-portal-bg"
                      >
                        Estimate
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
