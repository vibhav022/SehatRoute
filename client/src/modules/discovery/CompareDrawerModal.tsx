import { ArrowRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataBadge } from '../../components/shared/DataBadge';
import { apiFetch } from '../../lib/api';

interface CompareResponse {
  facilities: Array<{
    id: string;
    name: string;
    isDemoSynthetic: boolean;
    facilityType: string;
    area: string | null;
    city: string;
    accreditation: string;
    pmjayEmpaneled: boolean;
    cghsEmpaneled: boolean;
    emergency24x7: boolean;
    doctorCount: number;
    distanceKm: number | null;
  }>;
  servicesMatrix: Array<{
    serviceId: string;
    serviceName: string;
    category: string;
    byFacility: Record<
      string,
      | { status: 'not_offered'; label: string }
      | { status: 'unavailable'; label: string }
      | {
          status: 'available';
          minInr: number;
          expectedInr: number;
          maxInr: number;
          sourceType: string;
          sourceLabel: string;
          evidenceLevel: string;
          checkedDate: string | null;
        }
    >;
  }>;
  disclaimer: string;
}

interface CompareDrawerModalProps {
  facilityIds: string[];
  serviceIds: string[];
  lat: number | null;
  lng: number | null;
  onClose: () => void;
}

export function CompareDrawerModal({
  facilityIds,
  serviceIds,
  lat,
  lng,
  onClose,
}: CompareDrawerModalProps) {
  const [data, setData] = useState<CompareResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<CompareResponse>('/api/facilities/compare', {
      method: 'POST',
      body: JSON.stringify({ facilityIds, serviceIds, lat, lng }),
    })
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, [facilityIds, serviceIds, lat, lng]);

  const costEstimatorUrl = `/app/costs?facilityIds=${facilityIds.join(',')}${
    serviceIds.length ? `&serviceIds=${serviceIds.join(',')}` : ''
  }`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] rounded-2xl bg-white shadow-2xl flex flex-col overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Side-by-Side Facility Comparison</h2>
            <p className="text-xs text-slate-500">
              Comparing {facilityIds.length} facilities on objective & pricing evidence
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close comparison"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {error}
            </div>
          )}

          {!data && !error && <p className="text-sm text-slate-500">Loading comparison...</p>}

          {data && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="p-3 font-semibold text-slate-600 w-44">Attribute</th>
                      {data.facilities.map((f) => (
                        <th key={f.id} className="p-3 font-bold text-slate-900 min-w-[180px]">
                          <div className="space-y-1">
                            <span>{f.name}</span>
                            {f.isDemoSynthetic && (
                              <div>
                                <DataBadge variant="demo" />
                              </div>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="p-3 font-medium text-slate-600">Distance</td>
                      {data.facilities.map((f) => (
                        <td key={f.id} className="p-3 text-slate-800">
                          {f.distanceKm !== null ? `${f.distanceKm} km` : 'Location not shared'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="p-3 font-medium text-slate-600">Type & Accreditation</td>
                      {data.facilities.map((f) => (
                        <td key={f.id} className="p-3 text-slate-800 capitalize">
                          {f.facilityType.replace('_', ' ')} • {f.accreditation.replace('_', '/')}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="p-3 font-medium text-slate-600">PM-JAY / CGHS</td>
                      {data.facilities.map((f) => (
                        <td key={f.id} className="p-3 text-slate-800">
                          {f.pmjayEmpaneled ? 'PM-JAY ✓' : 'PM-JAY —'} •{' '}
                          {f.cghsEmpaneled ? 'CGHS ✓' : 'CGHS —'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="p-3 font-medium text-slate-600">24×7 Emergency</td>
                      {data.facilities.map((f) => (
                        <td key={f.id} className="p-3 text-slate-800">
                          {f.emergency24x7 ? 'Yes (24×7)' : 'No'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="p-3 font-medium text-slate-600">Doctors Listed</td>
                      {data.facilities.map((f) => (
                        <td key={f.id} className="p-3 text-slate-800">
                          {f.doctorCount} verified
                        </td>
                      ))}
                    </tr>

                    {data.servicesMatrix.map((row) => (
                      <tr key={row.serviceId} className="bg-canvas/50">
                        <td className="p-3 font-semibold text-slate-800">{row.serviceName}</td>
                        {data.facilities.map((f) => {
                          const cell = row.byFacility[f.id];
                          if (!cell || cell.status === 'not_offered') {
                            return (
                              <td key={f.id} className="p-3 text-slate-400">
                                Not listed
                              </td>
                            );
                          }
                          if (cell.status === 'unavailable') {
                            return (
                              <td key={f.id} className="p-3">
                                <DataBadge variant="unavailable" />
                              </td>
                            );
                          }
                          return (
                            <td key={f.id} className="p-3 space-y-1">
                              <div className="font-bold text-teal-700">
                                ₹{cell.minInr.toLocaleString('en-IN')} – ₹
                                {cell.maxInr.toLocaleString('en-IN')}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {cell.sourceLabel} • Evidence: {cell.evidenceLevel} •{' '}
                                {cell.checkedDate ?? '—'}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-xs text-slate-500 italic">{data.disclaimer}</p>
            </>
          )}
        </div>

        <div className="border-t border-slate-200 px-5 py-3.5 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <Link
            to={costEstimatorUrl}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <span>Continue to Cost Estimator & CareBasket</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
