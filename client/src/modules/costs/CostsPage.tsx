import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Plus,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { PriceTruthBadge, type EvidenceLevel } from '../../components/shared/PriceTruthBadge';
import { useAuth } from '../../contexts/AuthContext';
import { ApiError, apiFetch } from '../../lib/api';
import { ModelCardModal } from './ModelCardModal';

interface BenchmarkService {
  id: string;
  code: string | null;
  cghs_code: string | null;
  standard_name: string;
  category: string;
  specialty: string;
  ward_adjusts: boolean;
  cghs_base_inr: string | null;
}

interface FacilityOption {
  id: string;
  name: string;
  is_demo_synthetic: boolean;
}

interface EstimateResponse {
  facility: { id: string; name: string; is_demo_synthetic: boolean } | null;
  lineItems: Array<{
    serviceId: string;
    standardName: string;
    category: string;
    wardAdjusts: boolean;
    sessionRole: string;
    cghsAdjusted: {
      baseInr: number;
      adjustedBenchmarkInr: number;
      steps: Array<{ label: string; factor: number; runningInr: number; note: string }>;
      applicabilityDisclaimer: string;
      reference: string;
    } | null;
    mlRange: {
      p10Inr: number;
      p50Inr: number;
      p90Inr: number;
      confidence: string;
      modelVersion: string;
    } | null;
    facilityPrice:
      | {
          status: 'available';
          minInr: number;
          expectedInr: number;
          maxInr: number;
          sourceType: string;
          sourceLabel: string;
          evidenceLevel: EvidenceLevel;
          checkedDate: string;
          applicabilityScope: string;
        }
      | { status: 'unavailable'; label: string };
  }>;
  extraExpenseChecklist: Array<{
    key: string;
    label: string;
    status: 'benchmark' | 'user_entered' | 'unknown';
    benchmarkInr: number | null;
    displayValue: string;
  }>;
  totals: {
    knownBenchmarkSubtotal: number;
    facilityQuotedSubtotal: { minInr: number; expectedInr: number; maxInr: number } | null;
    mlEpisodeRange: { low: number; expected: number; high: number };
    unknownItemCount: number;
  };
  sourceDisclosure: string;
  nonUniversalNotice: string;
}

interface CarePlan {
  id: string;
  title: string;
  target_budget_inr: string | null;
  status: string;
  items: Array<{
    id: string;
    label: string;
    category: string;
    estimated_min_inr: string | null;
    estimated_max_inr: string | null;
    actual_inr: string | null;
    due_date: string | null;
    is_completed: boolean;
  }>;
  summary: {
    knownMinInr: number;
    knownMaxInr: number;
    actualSpentInr: number;
    unknownCount: number;
  };
}

interface RoomSimResponse {
  allowedRoomPerDayInr: number;
  ratio: number;
  totalRoomBillInr: number;
  roomExcessInr: number;
  associatedProportionateCutInr: number;
  exemptProtectedAmountInr: number;
  exemptCutInr: number;
  copayDeductionInr: number;
  nonPayablesInr: number;
  totalBillInr: number;
  insurerPaysInr: number;
  patientOutOfPocketInr: number;
  caveat: string;
}

interface QuotationRow {
  id: string;
  facility_id: string;
  facility_name: string;
  service_id: string | null;
  service_name: string | null;
  custom_service_label: string | null;
  preferred_ward: string;
  status: 'requested' | 'quoted' | 'declined' | 'expired';
  quoted_min_inr: string | null;
  quoted_max_inr: string | null;
  inclusions_note: string | null;
  exclusions_note: string | null;
  valid_until: string | null;
}

const QUOTE_BADGE: Record<string, DataBadgeVariant> = {
  requested: 'pending',
  quoted: 'approved',
  declined: 'rejected',
  expired: 'outdated',
};

export function CostsPage() {
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState<'estimator' | 'carebasket' | 'simulator' | 'quotes'>(
    'estimator'
  );
  const [modelCardOpen, setModelCardOpen] = useState(false);

  // Estimator inputs
  const [benchmarks, setBenchmarks] = useState<BenchmarkService[]>([]);
  const [facilities, setFacilities] = useState<FacilityOption[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(() => {
    const raw = searchParams.get('serviceIds');
    return raw ? raw.split(',').filter(Boolean) : [];
  });
  const [facilityId, setFacilityId] = useState<string>(
    () => searchParams.get('facilityId') || searchParams.get('facilityIds')?.split(',')[0] || ''
  );
  const [cityTier, setCityTier] = useState<'X' | 'Y' | 'Z'>('Y');
  const [accreditation, setAccreditation] = useState<
    'non_nabh' | 'nabh_nabl' | 'super_specialty' | 'unknown'
  >('nabh_nabl');
  const [ward, setWard] = useState<'general' | 'semi_private' | 'private' | 'uniform'>('semi_private');
  const [complexityTier, setComplexityTier] = useState<0 | 1 | 2>(0);
  const [travelEstimateInr, setTravelEstimateInr] = useState('');
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);
  const [dbUnavailable, setDbUnavailable] = useState(false);
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // CareBasket state
  const [plans, setPlans] = useState<CarePlan[]>([]);
  const [newPlanTitle, setNewPlanTitle] = useState('');
  const [newPlanBudget, setNewPlanBudget] = useState('');
  const [newItemLabel, setNewItemLabel] = useState('');
  const [newItemMin, setNewItemMin] = useState('');
  const [newItemMax, setNewItemMax] = useState('');
  const [newItemDue, setNewItemDue] = useState('');

  // Room-Rent Simulator state
  const [sumInsured, setSumInsured] = useState(500000);
  const [roomCapMode, setRoomCapMode] = useState<'percent' | 'rupee' | 'no_limit'>('percent');
  const [roomCapValue, setRoomCapValue] = useState(1);
  const [actualRoomTariff, setActualRoomTariff] = useState(10000);
  const [stayDays, setStayDays] = useState(3);
  const [associatedCharges, setAssociatedCharges] = useState(100000);
  const [exemptCharges, setExemptCharges] = useState(60000);
  const [nonPayables, setNonPayables] = useState(5000);
  const [copayPct, setCopayPct] = useState(0);
  const [flatPricing, setFlatPricing] = useState(false);
  const [simResult, setSimResult] = useState<RoomSimResponse | null>(null);

  // Quotations state
  const [quotations, setQuotations] = useState<QuotationRow[]>([]);

  useEffect(() => {
    apiFetch<{ benchmarks: BenchmarkService[] }>('/api/costs/benchmarks')
      .then((res) => {
        setBenchmarks(res.benchmarks);
        setSelectedServiceIds((prev) =>
          prev.length > 0 ? prev : res.benchmarks[0] ? [res.benchmarks[0].id] : []
        );
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 503) setDbUnavailable(true);
      });

    apiFetch<{ facilities: FacilityOption[] }>('/api/facilities')
      .then((res) => setFacilities(res.facilities))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (selectedServiceIds.length === 0) return;
    apiFetch<EstimateResponse>('/api/costs/estimate', {
      method: 'POST',
      body: JSON.stringify({
        serviceIds: selectedServiceIds,
        facilityId: facilityId || null,
        cityTier,
        accreditation,
        ward,
        complexityTier,
        travelEstimateInr: travelEstimateInr ? Number(travelEstimateInr) : null,
      }),
    })
      .then(setEstimate)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 503) setDbUnavailable(true);
      });
  }, [selectedServiceIds, facilityId, cityTier, accreditation, ward, complexityTier, travelEstimateInr]);

  useEffect(() => {
    apiFetch<RoomSimResponse>('/api/costs/room-rent-sim', {
      method: 'POST',
      body: JSON.stringify({
        sumInsuredInr: sumInsured,
        roomCapMode,
        roomCapValue,
        actualRoomTariffPerDay: actualRoomTariff,
        stayDays,
        associatedChargesInr: associatedCharges,
        exemptChargesInr: exemptCharges,
        nonPayablesInr: nonPayables,
        copayPct,
        hospitalUsesFlatPricing: flatPricing,
      }),
    })
      .then(setSimResult)
      .catch(() => undefined);
  }, [
    sumInsured,
    roomCapMode,
    roomCapValue,
    actualRoomTariff,
    stayDays,
    associatedCharges,
    exemptCharges,
    nonPayables,
    copayPct,
    flatPricing,
  ]);

  const loadCarePlans = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await apiFetch<{ plans: CarePlan[] }>('/api/care-plans');
      setPlans(res.plans);
    } catch {
      // ignore
    }
  }, [isAuthenticated]);

  const loadQuotations = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await apiFetch<{ quotations: QuotationRow[] }>('/api/quotations/mine');
      setQuotations(res.quotations);
    } catch {
      // ignore
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadCarePlans();
    void loadQuotations();
  }, [loadCarePlans, loadQuotations]);

  const handleSaveToCareBasket = async () => {
    if (!isAuthenticated) {
      setActionMsg('Please sign in first to save a CareBasket plan.');
      return;
    }
    if (!estimate) return;
    const title = estimate.facility
      ? `Care Plan — ${estimate.facility.name}`
      : `Care Estimate (${estimate.lineItems.map((i) => i.standardName).join(', ').slice(0, 60)})`;

    await apiFetch('/api/care-plans', {
      method: 'POST',
      body: JSON.stringify({
        title,
        facility_id: estimate.facility?.id ?? null,
        items: estimate.lineItems.map((li) => ({
          service_id: li.serviceId,
          category: li.category === 'lab' || li.category === 'imaging' ? 'diagnostic' : 'procedure',
          label: li.standardName,
          estimated_min_inr:
            li.facilityPrice.status === 'available'
              ? li.facilityPrice.minInr
              : li.mlRange?.p10Inr ?? null,
          estimated_max_inr:
            li.facilityPrice.status === 'available'
              ? li.facilityPrice.maxInr
              : li.mlRange?.p90Inr ?? null,
          price_source_type:
            li.facilityPrice.status === 'available'
              ? li.facilityPrice.sourceType
              : 'ml_synthetic_cghs',
        })),
      }),
    });
    setActionMsg('Saved to CareBasket!');
    await loadCarePlans();
    setActiveTab('carebasket');
  };

  const handleRequestQuotation = async (serviceId: string, label: string) => {
    if (!isAuthenticated) {
      setActionMsg('Please sign in first to request a hospital quotation.');
      return;
    }
    if (!facilityId) {
      setActionMsg('Please select a facility first to request a quotation.');
      return;
    }
    await apiFetch('/api/quotations', {
      method: 'POST',
      body: JSON.stringify({
        facility_id: facilityId,
        service_id: serviceId,
        custom_service_label: label,
        preferred_ward: ward,
      }),
    });
    setActionMsg(`Quotation requested for ${label}. Track status in "My Quotations".`);
    await loadQuotations();
  };

  const chartData = estimate
    ? [
        ...(estimate.totals.facilityQuotedSubtotal
          ? [
              {
                name: 'Facility Quote',
                Low: estimate.totals.facilityQuotedSubtotal.minInr,
                Expected: estimate.totals.facilityQuotedSubtotal.expectedInr,
                High: estimate.totals.facilityQuotedSubtotal.maxInr,
              },
            ]
          : []),
        {
          name: 'CGHS Benchmark',
          Low: estimate.totals.knownBenchmarkSubtotal,
          Expected: estimate.totals.knownBenchmarkSubtotal,
          High: estimate.totals.knownBenchmarkSubtotal,
        },
        {
          name: 'ML Spread (P10/P50/P90)',
          Low: estimate.totals.mlEpisodeRange.low,
          Expected: estimate.totals.mlEpisodeRange.expected,
          High: estimate.totals.mlEpisodeRange.high,
        },
      ]
    : [];

  const allWardInvariant =
    estimate !== null &&
    estimate.lineItems.length > 0 &&
    estimate.lineItems.every((li) => !li.wardAdjusts);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Cost Intelligence & CareBasket</h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            CGHS Oct 2025 benchmarks, ML cost-spread intervals, room-rent deduction simulator, and
            live quotations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModelCardOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Cpu className="w-4 h-4 text-teal-600" />
          View ML Model Card
        </button>
      </div>

      {/* 4 Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {[
          { id: 'estimator' as const, label: 'Smart Estimator' },
          { id: 'carebasket' as const, label: `CareBasket (${plans.length})` },
          { id: 'simulator' as const, label: 'Room-Rent Simulator' },
          { id: 'quotes' as const, label: `My Quotations (${quotations.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-teal-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {actionMsg && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900 flex items-center justify-between">
          <span>{actionMsg}</span>
          <button type="button" onClick={() => setActionMsg(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: SMART ESTIMATOR */}
      {activeTab === 'estimator' && (
        <div className="space-y-5">
          {dbUnavailable && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
              PostgreSQL is offline — connect the database and run migrate/seed to load benchmarks
              and facility quotes. (Room-Rent Simulator and Model Card still work offline.)
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-5 items-start">
            {/* Controls */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Select Service(s) (up to 6)
                </label>
                <div className="max-h-44 overflow-y-auto space-y-1 border border-slate-200 rounded-xl p-2 bg-canvas">
                  {benchmarks.map((b) => {
                    const checked = selectedServiceIds.includes(b.id);
                    return (
                      <label
                        key={b.id}
                        className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-white cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked && selectedServiceIds.length < 6) {
                                setSelectedServiceIds((prev) => [...prev, b.id]);
                              } else if (!e.target.checked) {
                                setSelectedServiceIds((prev) => prev.filter((id) => id !== b.id));
                              }
                            }}
                          />
                          <span className="font-medium text-slate-800">{b.standard_name}</span>
                        </span>
                        {b.cghs_base_inr && (
                          <span className="text-[11px] text-slate-500 shrink-0">
                            ₹{Number(b.cghs_base_inr).toLocaleString('en-IN')}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Optional Facility (for verified tariff lookup)
                </label>
                <select
                  value={facilityId}
                  onChange={(e) => setFacilityId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="">Benchmark + ML Only (No Facility)</option>
                  {facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">City Tier</label>
                  <select
                    value={cityTier}
                    onChange={(e) => setCityTier(e.target.value as 'X' | 'Y' | 'Z')}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2"
                  >
                    <option value="X">Tier X (Metro 100%)</option>
                    <option value="Y">Tier Y (Indore 90%)</option>
                    <option value="Z">Tier Z (80%)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Accreditation</label>
                  <select
                    value={accreditation}
                    onChange={(e) =>
                      setAccreditation(
                        e.target.value as 'non_nabh' | 'nabh_nabl' | 'super_specialty' | 'unknown'
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2"
                  >
                    <option value="nabh_nabl">NABH / NABL (100%)</option>
                    <option value="non_nabh">Non-NABH (85%)</option>
                    <option value="super_specialty">Super-Speciality (115%)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Ward {allWardInvariant ? '(Uniform)' : ''}
                  </label>
                  <select
                    disabled={allWardInvariant}
                    value={allWardInvariant ? 'uniform' : ward}
                    onChange={(e) =>
                      setWard(e.target.value as 'general' | 'semi_private' | 'private' | 'uniform')
                    }
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 disabled:bg-slate-100"
                  >
                    <option value="general">General (95%)</option>
                    <option value="semi_private">Semi-Private (100%)</option>
                    <option value="private">Private (105%)</option>
                    {allWardInvariant && <option value="uniform">Uniform (Ward-invariant)</option>}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Complexity</label>
                  <select
                    value={complexityTier}
                    onChange={(e) => setComplexityTier(Number(e.target.value) as 0 | 1 | 2)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2"
                  >
                    <option value={0}>Standard</option>
                    <option value={1}>Moderate Comorbidity</option>
                    <option value={2}>Higher Complexity</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Optional Travel / Attendant Estimate (₹)
                </label>
                <input
                  type="number"
                  value={travelEstimateInr}
                  onChange={(e) => setTravelEstimateInr(e.target.value)}
                  placeholder="Enter your own estimate (never invented)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleSaveToCareBasket()}
                disabled={!estimate || estimate.lineItems.length === 0}
                className="w-full rounded-xl bg-teal-600 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                Save to CareBasket
              </button>
            </div>

            {/* Results */}
            <div className="lg:col-span-7 space-y-4">
              {estimate && (
                <>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-slate-900">Cost Breakdown</h2>
                      <div className="flex flex-wrap gap-1.5">
                        <DataBadge variant="cghs" />
                        {estimate.facility?.is_demo_synthetic && <DataBadge variant="demo" />}
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-xl border border-slate-200 bg-canvas p-3">
                        <p className="text-slate-500">Adjusted CGHS Benchmark</p>
                        <p className="text-lg font-bold text-slate-900 mt-0.5">
                          ₹{estimate.totals.knownBenchmarkSubtotal.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                        <p className="text-teal-800">ML Spread (P10 – P90)</p>
                        <p className="text-lg font-bold text-teal-900 mt-0.5">
                          ₹{estimate.totals.mlEpisodeRange.low.toLocaleString('en-IN')} – ₹
                          {estimate.totals.mlEpisodeRange.high.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-canvas p-3">
                        <p className="text-slate-500">Facility Verified Quote</p>
                        <p className="text-sm font-bold text-slate-900 mt-1">
                          {estimate.totals.facilityQuotedSubtotal
                            ? `₹${estimate.totals.facilityQuotedSubtotal.minInr.toLocaleString('en-IN')} – ₹${estimate.totals.facilityQuotedSubtotal.maxInr.toLocaleString('en-IN')}`
                            : 'Unavailable — Request Quote'}
                        </p>
                      </div>
                    </div>

                    {/* Recharts Horizontal Bar Chart */}
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} layout="vertical" margin={{ left: 20, right: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis type="number" tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                          <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`} />
                          <Legend />
                          <Bar dataKey="Low" fill="#99F6E4" />
                          <Bar dataKey="Expected" fill="#0D9488" />
                          <Bar dataKey="High" fill="#115E59" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      {estimate.nonUniversalNotice}
                    </p>
                  </div>

                  {/* Line Items + Request Quote */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">Itemized Services</h3>
                      <button
                        type="button"
                        onClick={() => setFormulaOpen((p) => !p)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700"
                      >
                        {formulaOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        Step-by-Step CGHS Formula
                      </button>
                    </div>

                    {estimate.lineItems.map((li) => (
                      <div key={li.serviceId} className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-xs sm:text-sm text-slate-900">
                            {li.standardName}
                          </span>
                          {li.facilityPrice.status === 'available' ? (
                            <span className="text-xs font-bold text-teal-700">
                              Facility: ₹{li.facilityPrice.minInr.toLocaleString('en-IN')} – ₹
                              {li.facilityPrice.maxInr.toLocaleString('en-IN')}
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <DataBadge variant="unavailable" />
                              {facilityId && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleRequestQuotation(li.serviceId, li.standardName)
                                  }
                                  className="rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
                                >
                                  Request Quotation
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {li.facilityPrice.status === 'available' && (
                          <PriceTruthBadge
                            source={li.facilityPrice.sourceLabel}
                            scope={li.facilityPrice.applicabilityScope}
                            lastChecked={li.facilityPrice.checkedDate}
                            evidenceLevel={li.facilityPrice.evidenceLevel}
                          />
                        )}

                        {formulaOpen && li.cghsAdjusted && (
                          <div className="rounded-lg bg-slate-50 p-2.5 text-[11px] space-y-1">
                            {li.cghsAdjusted.steps.map((st) => (
                              <div key={st.label} className="flex justify-between">
                                <span className="text-slate-600">
                                  {st.label} (×{st.factor})
                                </span>
                                <span className="font-mono font-semibold text-slate-800">
                                  ₹{st.runningInr.toLocaleString('en-IN')}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Potential Extra Expenses Checklist */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      Potential Extra Expenses ({estimate.totals.unknownItemCount} unverified)
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-2 text-xs">
                      {estimate.extraExpenseChecklist.map((ex) => (
                        <div
                          key={ex.key}
                          className="rounded-xl border border-slate-200 bg-canvas p-2.5 flex items-center justify-between gap-2"
                        >
                          <span className="text-slate-700">{ex.label}</span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              ex.status === 'unknown'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-teal-50 text-teal-800'
                            }`}
                          >
                            {ex.displayValue}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CAREBASKET */}
      {activeTab === 'carebasket' && (
        <div className="space-y-5">
          {!isAuthenticated ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-800">
                Sign in to save and track your CareBasket treatment budget.
              </p>
              <Link
                to="/login"
                className="inline-block rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Sign In
              </Link>
            </div>
          ) : (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/care-plans', {
                    method: 'POST',
                    body: JSON.stringify({
                      title: newPlanTitle,
                      target_budget_inr: newPlanBudget ? Number(newPlanBudget) : null,
                    }),
                  });
                  setNewPlanTitle('');
                  setNewPlanBudget('');
                  await loadCarePlans();
                }}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap gap-2"
              >
                <input
                  required
                  value={newPlanTitle}
                  onChange={(e) => setNewPlanTitle(e.target.value)}
                  placeholder="New Care Plan Title (e.g. Gallstone Surgery)"
                  className="flex-1 min-w-[200px] rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={newPlanBudget}
                  onChange={(e) => setNewPlanBudget(e.target.value)}
                  placeholder="Target Budget ₹"
                  className="w-40 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <Plus className="w-4 h-4" /> Create Plan
                </button>
              </form>

              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{plan.title}</h2>
                      <p className="text-xs text-slate-500">
                        Known Planned: ₹{plan.summary.knownMinInr.toLocaleString('en-IN')} – ₹
                        {plan.summary.knownMaxInr.toLocaleString('en-IN')} • Actual Spent: ₹
                        {plan.summary.actualSpentInr.toLocaleString('en-IN')} • Unknown Items:{' '}
                        {plan.summary.unknownCount}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {plan.items.map((it) => (
                      <div
                        key={it.id}
                        className="rounded-xl border border-slate-200 bg-canvas p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={it.is_completed}
                            onChange={async (e) => {
                              await apiFetch(`/api/care-plans/${plan.id}/items/${it.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ is_completed: e.target.checked }),
                              });
                              await loadCarePlans();
                            }}
                          />
                          <span className={it.is_completed ? 'line-through text-slate-400' : 'font-semibold text-slate-800'}>
                            {it.label}
                          </span>
                        </label>

                        <div className="flex items-center gap-2">
                          <span className="text-slate-600">
                            {it.estimated_min_inr !== null
                              ? `Est: ₹${Number(it.estimated_min_inr).toLocaleString('en-IN')}–₹${Number(it.estimated_max_inr ?? it.estimated_min_inr).toLocaleString('en-IN')}`
                              : 'Est: Unknown'}
                          </span>
                          <input
                            type="number"
                            defaultValue={it.actual_inr ?? ''}
                            placeholder="Actual ₹"
                            onBlur={async (e) => {
                              const val = e.target.value;
                              await apiFetch(`/api/care-plans/${plan.id}/items/${it.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ actual_inr: val ? Number(val) : null }),
                              });
                              await loadCarePlans();
                            }}
                            className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/care-plans/${plan.id}/items/${it.id}`, {
                                method: 'DELETE',
                              });
                              await loadCarePlans();
                            }}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add item inline */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiFetch(`/api/care-plans/${plan.id}/items`, {
                        method: 'POST',
                        body: JSON.stringify({
                          label: newItemLabel,
                          estimated_min_inr: newItemMin ? Number(newItemMin) : null,
                          estimated_max_inr: newItemMax ? Number(newItemMax) : null,
                          due_date: newItemDue || null,
                        }),
                      });
                      setNewItemLabel('');
                      setNewItemMin('');
                      setNewItemMax('');
                      setNewItemDue('');
                      await loadCarePlans();
                    }}
                    className="grid sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100 text-xs"
                  >
                    <input
                      required
                      value={newItemLabel}
                      onChange={(e) => setNewItemLabel(e.target.value)}
                      placeholder="Add expense item..."
                      className="sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5"
                    />
                    <input
                      type="number"
                      value={newItemMin}
                      onChange={(e) => setNewItemMin(e.target.value)}
                      placeholder="Min ₹ (opt)"
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                    />
                    <input
                      type="date"
                      value={newItemDue}
                      onChange={(e) => setNewItemDue(e.target.value)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white hover:bg-teal-700"
                    >
                      Add Item
                    </button>
                  </form>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* TAB 3: ROOM-RENT SIMULATOR */}
      {activeTab === 'simulator' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
            <h2 className="text-base font-bold text-slate-900">Policy & Room Inputs</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Sum Insured (₹)</label>
                <input
                  type="number"
                  value={sumInsured}
                  onChange={(e) => setSumInsured(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cap Mode</label>
                <select
                  value={roomCapMode}
                  onChange={(e) => setRoomCapMode(e.target.value as 'percent' | 'rupee' | 'no_limit')}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  <option value="percent">% of Sum Insured</option>
                  <option value="rupee">Fixed ₹ / Day</option>
                  <option value="no_limit">No Room Limit</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {roomCapMode === 'percent' ? 'Cap % (e.g. 1)' : 'Cap ₹ / Day'}
                </label>
                <input
                  type="number"
                  disabled={roomCapMode === 'no_limit'}
                  value={roomCapValue}
                  onChange={(e) => setRoomCapValue(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Actual Room ₹/Day</label>
                <input
                  type="number"
                  value={actualRoomTariff}
                  onChange={(e) => setActualRoomTariff(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Stay Days</label>
                <input
                  type="number"
                  value={stayDays}
                  onChange={(e) => setStayDays(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Co-pay %</label>
                <input
                  type="number"
                  value={copayPct}
                  onChange={(e) => setCopayPct(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Associated Charges (₹)
                </label>
                <input
                  type="number"
                  value={associatedCharges}
                  onChange={(e) => setAssociatedCharges(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Exempt Meds/Implants (₹)
                </label>
                <input
                  type="number"
                  value={exemptCharges}
                  onChange={(e) => setExemptCharges(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Non-Payables (₹)</label>
                <input
                  type="number"
                  value={nonPayables}
                  onChange={(e) => setNonPayables(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={flatPricing}
                onChange={(e) => setFlatPricing(e.target.checked)}
              />
              <span>Hospital uses flat pricing across room categories (no associated cut)</span>
            </label>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            {simResult && (
              <>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
                    <p className="text-teal-800">Insurer Pays</p>
                    <p className="text-lg font-bold text-teal-900">
                      ₹{simResult.insurerPaysInr.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                    <p className="text-red-800">Your Out-of-Pocket</p>
                    <p className="text-lg font-bold text-red-900">
                      ₹{simResult.patientOutOfPocketInr.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-canvas p-3">
                    <p className="text-slate-600">Proportionate Ratio</p>
                    <p className="text-lg font-bold text-slate-900">
                      {Math.round(simResult.ratio * 100)}%
                    </p>
                  </div>
                </div>

                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        {
                          name: 'Bill Breakdown',
                          'Insurer Pays': simResult.insurerPaysInr,
                          'Room Excess': simResult.roomExcessInr,
                          'Proportionate Cut': simResult.associatedProportionateCutInr,
                          'Non-Payables & Co-pay':
                            simResult.nonPayablesInr + simResult.copayDeductionInr,
                        },
                      ]}
                      layout="vertical"
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                      <YAxis type="category" dataKey="name" hide />
                      <Tooltip formatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`} />
                      <Legend />
                      <Bar dataKey="Insurer Pays" stackId="a" fill="#0D9488" />
                      <Bar dataKey="Room Excess" stackId="a" fill="#F59E0B" />
                      <Bar dataKey="Proportionate Cut" stackId="a" fill="#EF4444" />
                      <Bar dataKey="Non-Payables & Co-pay" stackId="a" fill="#64748B" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-red-200 bg-red-50/50 p-3 space-y-1">
                    <p className="font-bold text-red-900">Subject to Proportionate Cut</p>
                    <p className="text-red-800">
                      Associated charges (nursing, OT, surgeon/consultant):{' '}
                      <strong>
                        -₹{simResult.associatedProportionateCutInr.toLocaleString('en-IN')}
                      </strong>
                    </p>
                  </div>
                  <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3 space-y-1">
                    <p className="font-bold text-teal-900 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Protected Under Standard Wording
                    </p>
                    <p className="text-teal-800">
                      Medicines, consumables, implants & diagnostics (₹
                      {simResult.exemptProtectedAmountInr.toLocaleString('en-IN')}):{' '}
                      <strong>₹0 cut</strong>
                    </p>
                  </div>
                </div>

                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  {simResult.caveat}
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MY QUOTATIONS */}
      {activeTab === 'quotes' && (
        <div className="space-y-3">
          {!isAuthenticated ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-800">
                Sign in to view your hospital quotation requests.
              </p>
              <Link
                to="/login"
                className="inline-block rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Sign In
              </Link>
            </div>
          ) : quotations.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No quotation requests yet. Select a facility in the Smart Estimator to request one.
            </div>
          ) : (
            quotations.map((q) => (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      {q.service_name || q.custom_service_label || 'Procedure Quote'}
                    </span>
                    <DataBadge variant={QUOTE_BADGE[q.status] ?? 'pending'} />
                  </div>
                  <p className="text-xs text-slate-600">
                    {q.facility_name} • Ward: {q.preferred_ward}
                  </p>
                  {q.status === 'quoted' && (
                    <p className="text-xs font-bold text-teal-700">
                      Quoted: ₹{Number(q.quoted_min_inr ?? 0).toLocaleString('en-IN')} – ₹
                      {Number(q.quoted_max_inr ?? 0).toLocaleString('en-IN')}
                      {q.valid_until ? ` (Valid until ${String(q.valid_until).slice(0, 10)})` : ''}
                    </p>
                  )}
                  {q.inclusions_note && (
                    <p className="text-[11px] text-slate-500">Inclusions: {q.inclusions_note}</p>
                  )}
                </div>

                {q.status === 'quoted' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch('/api/care-plans', {
                        method: 'POST',
                        body: JSON.stringify({
                          title: `Quote — ${q.facility_name}`,
                          facility_id: q.facility_id,
                          items: [
                            {
                              service_id: q.service_id,
                              category: 'procedure',
                              label: q.service_name || q.custom_service_label || 'Quoted Procedure',
                              estimated_min_inr: Number(q.quoted_min_inr ?? 0),
                              estimated_max_inr: Number(q.quoted_max_inr ?? 0),
                              price_source_type: 'direct_quotation',
                            },
                          ],
                        }),
                      });
                      setActionMsg('Quoted procedure added to CareBasket!');
                      await loadCarePlans();
                      setActiveTab('carebasket');
                    }}
                    className="rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Add Quote to CareBasket
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {modelCardOpen && <ModelCardModal onClose={() => setModelCardOpen(false)} />}
    </div>
  );
}
