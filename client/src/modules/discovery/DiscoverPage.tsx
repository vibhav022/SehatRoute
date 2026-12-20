import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Database,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataBadge } from '../../components/shared/DataBadge';
import { PriceTruthBadge, type EvidenceLevel } from '../../components/shared/PriceTruthBadge';
import { useLocationContext } from '../../contexts/LocationContext';
import { ApiError, apiFetch } from '../../lib/api';
import { CompareDrawerModal } from './CompareDrawerModal';
import { FacilityMap } from './FacilityMap';

interface ServiceOption {
  id: string;
  standard_name: string;
  specialty: string;
}

interface FacilityResult {
  id: string;
  isDemoSynthetic: boolean;
  name: string;
  facilityType: string;
  abdmHfrId: string | null;
  area: string | null;
  city: string;
  cityTier: string;
  lat: number | null;
  lng: number | null;
  emergency24x7: boolean;
  pmjayEmpaneled: boolean;
  cghsEmpaneled: boolean;
  accreditation: string;
  verificationStatus: 'verified' | 'pending' | 'needs_refresh' | 'rejected';
  doctorCount: number;
  totalServicesCount: number;
  distanceKm: number | null;
  matchedServices: Array<{ id: string; standardName: string; category: string }>;
  priceSummary: {
    status: 'available' | 'partial' | 'unavailable';
    minInr: number | null;
    expectedInr: number | null;
    maxInr: number | null;
    sourceType: string | null;
    sourceLabel: string | null;
    evidenceLevel: 'high' | 'medium' | 'low' | 'none';
    checkedDate: string | null;
    applicabilityScope: string | null;
  };
  match: {
    totalScore: number;
    label: string;
    breakdown: { service: number; priceFit: number; distance: number; evidence: number };
    reasons: string[];
    warnings: string[];
  };
}

interface DoctorResult {
  id: string;
  is_demo_synthetic: boolean;
  full_name: string;
  registration_no: string;
  state_medical_council: string;
  qualification: string;
  specialty: string;
  specialty_evidence: string | null;
  verification_status: 'verified' | 'pending' | 'needs_refresh' | 'rejected';
  facility_id: string | null;
  facility_name: string | null;
  facility_city: string | null;
  distanceKm?: number | null;
}

const PRESETS = [
  { label: 'Balanced', s: 35, p: 25, d: 25, e: 15 },
  { label: 'Lowest Cost', s: 25, p: 50, d: 15, e: 10 },
  { label: 'Closest', s: 25, p: 15, d: 50, e: 10 },
  { label: 'Strongest Evidence', s: 25, p: 20, d: 15, e: 40 },
];

export function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sessionId = searchParams.get('session');
  const loc = useLocationContext();

  const [activeTab, setActiveTab] = useState<'facilities' | 'doctors'>('facilities');
  const [mobileView, setMobileView] = useState<'split' | 'list' | 'map'>('split');
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Filters
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | 'hospital' | 'clinic' | 'diagnostic_center'>('all');
  const [specialty, setSpecialty] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [maxDistanceKm, setMaxDistanceKm] = useState<string>('');
  const [budgetMaxInr, setBudgetMaxInr] = useState<string>('');
  const [accreditation, setAccreditation] = useState('');
  const [pmjay, setPmjay] = useState(false);
  const [emergency, setEmergency] = useState(searchParams.get('emergency') === 'true');
  const [includePending, setIncludePending] = useState(false);
  const [includeDemo, setIncludeDemo] = useState(false);
  const [sortBy, setSortBy] = useState<'match' | 'distance' | 'price_low' | 'evidence'>('match');

  // Objective Weights
  const [weights, setWeights] = useState({ s: 35, p: 25, d: 25, e: 15 });

  // Data state
  const [servicesList, setServicesList] = useState<ServiceOption[]>([]);
  const [facilities, setFacilities] = useState<FacilityResult[]>([]);
  const [doctors, setDoctors] = useState<DoctorResult[]>([]);
  const [dbUnavailable, setDbUnavailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedWhyId, setExpandedWhyId] = useState<string | null>(null);

  // Compare state
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Copilot Handoff banner
  const [copilotBrief, setCopilotBrief] = useState<{
    reportedConditionOrSymptom?: string;
    suggestedSpecialties?: string[];
    location?: { city?: string | null; area?: string | null };
    preferences?: { age70Plus?: boolean };
  } | null>(null);

  useEffect(() => {
    apiFetch<{ services: ServiceOption[] }>('/api/services')
      .then((res) => setServicesList(res.services))
      .catch(() => undefined);
  }, []);

  // Load Copilot confirmed session if ?session= exists
  useEffect(() => {
    if (!sessionId) {
      setCopilotBrief(null);
      return;
    }
    apiFetch<{
      session: {
        confirmed_json: {
          reportedConditionOrSymptom?: string;
          suggestedSpecialties?: string[];
          matchedServiceIds?: string[];
          location?: { city?: string | null; area?: string | null };
          preferences?: {
            budgetMaxInr?: number | null;
            maxDistanceKm?: number | null;
            schemePreference?: string;
            age70Plus?: boolean;
          };
        } | null;
      };
    }>(`/api/copilot/sessions/${sessionId}`)
      .then((res) => {
        const c = res.session.confirmed_json;
        if (!c) return;
        setCopilotBrief(c);
        if (c.suggestedSpecialties?.[0]) setSpecialty(c.suggestedSpecialties[0]);
        if (c.matchedServiceIds?.length) setSelectedServiceIds(c.matchedServiceIds);
        if (c.preferences?.budgetMaxInr) setBudgetMaxInr(String(c.preferences.budgetMaxInr));
        if (c.preferences?.maxDistanceKm) setMaxDistanceKm(String(c.preferences.maxDistanceKm));
        if (c.preferences?.schemePreference === 'pmjay') setPmjay(true);
      })
      .catch(() => undefined);
  }, [sessionId]);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    setDbUnavailable(false);
    try {
      if (activeTab === 'facilities') {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (type !== 'all') params.set('type', type);
        if (specialty) params.set('specialty', specialty);
        if (selectedServiceIds.length) params.set('serviceIds', selectedServiceIds.join(','));
        if (loc.lat !== null && loc.lng !== null) {
          params.set('lat', String(loc.lat));
          params.set('lng', String(loc.lng));
        }
        if (maxDistanceKm) params.set('maxDistanceKm', maxDistanceKm);
        if (includeDemo) params.set('includeDemo', 'true');
        if (budgetMaxInr) params.set('budgetMaxInr', budgetMaxInr);
        if (accreditation) params.set('accreditation', accreditation);
        if (pmjay) params.set('pmjay', 'true');
        if (emergency) params.set('emergency', 'true');
        if (includePending) params.set('includePending', 'true');
        if (includeDemo) params.set('includeDemo', 'true');
        params.set('weightService', String(weights.s));
        params.set('weightPrice', String(weights.p));
        params.set('weightDistance', String(weights.d));
        params.set('weightEvidence', String(weights.e));
        params.set('sortBy', sortBy);

        const res = await apiFetch<{ facilities: FacilityResult[] }>(
          `/api/facilities/search?${params.toString()}`
        );
        setFacilities(res.facilities);
      } else {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (specialty) params.set('specialty', specialty);
        if (loc.lat !== null && loc.lng !== null) {
          params.set('lat', String(loc.lat));
          params.set('lng', String(loc.lng));
          if (sortBy === 'distance') params.set('sortBy', 'distance');
        }
        if (maxDistanceKm) params.set('maxDistanceKm', maxDistanceKm);
        if (includeDemo) params.set('includeDemo', 'true');
        const res = await apiFetch<{ doctors: DoctorResult[] }>(
          `/api/doctors/search?${params.toString()}`
        );
        setDoctors(res.doctors);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) {
        setDbUnavailable(true);
      }
    } finally {
      setLoading(false);
    }
  }, [
    activeTab,
    q,
    type,
    specialty,
    selectedServiceIds,
    loc.lat,
    loc.lng,
    maxDistanceKm,
    budgetMaxInr,
    accreditation,
    pmjay,
    emergency,
    includePending,
    includeDemo,
    weights,
    sortBy,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchResults();
    }, 220);
    return () => clearTimeout(timer);
  }, [fetchResults]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev
    );
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Copilot Handoff Banner */}
      {copilotBrief && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-950">
          <div className="space-y-0.5">
            <p>
              <strong>Care Brief Applied:</strong> {copilotBrief.reportedConditionOrSymptom} ·{' '}
              {(copilotBrief.suggestedSpecialties ?? []).join(', ')}
              {copilotBrief.location?.city ? ` · ${copilotBrief.location.city}` : ''}
            </p>
            {copilotBrief.preferences?.age70Plus && (
              <p className="text-[11px] text-teal-800">
                70+ Cashless pathway will be checked in Assistance — hospital ranking stays strictly
                objective.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              searchParams.delete('session');
              setSearchParams(searchParams);
              setCopilotBrief(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-teal-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800"
          >
            <X className="w-3 h-3" /> Clear Brief
          </button>
        </div>
      )}

      {/* Top Search & Tabs Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-canvas p-1">
            <button
              type="button"
              onClick={() => setActiveTab('facilities')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                activeTab === 'facilities' ? 'bg-teal-600 text-white' : 'text-slate-600'
              }`}
            >
              Facilities ({facilities.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('doctors')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                activeTab === 'doctors' ? 'bg-teal-600 text-white' : 'text-slate-600'
              }`}
            >
              Doctors ({doctors.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loc.requestBrowserLocation}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-canvas px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <MapPin className="w-3.5 h-3.5 text-teal-600" />
              {loc.label}
            </button>

            {activeTab === 'facilities' && (
              <div className="inline-flex lg:hidden rounded-lg border border-slate-200 overflow-hidden text-xs">
                {(['split', 'list', 'map'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setMobileView(mode)}
                    className={`px-2.5 py-1 capitalize font-medium ${
                      mobileView === mode ? 'bg-teal-600 text-white' : 'bg-white text-slate-600'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={
                activeTab === 'facilities'
                  ? 'Search hospital, area, or procedure...'
                  : 'Search doctor name, specialty, or registration...'
              }
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          {activeTab === 'facilities' && (
            <button
              type="button"
              onClick={() => setFiltersOpen((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <SlidersHorizontal className="w-4 h-4 text-teal-600" />
              Filters & Priority Weights
            </button>
          )}
        </div>

        {/* Collapsible Filter & Priority Sliders */}
        {activeTab === 'facilities' && filtersOpen && (
          <div className="border-t border-slate-100 pt-3 grid md:grid-cols-2 gap-4 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value as 'all' | 'hospital' | 'clinic' | 'diagnostic_center')
                }
                className="rounded-lg border border-slate-200 px-2.5 py-1.5"
              >
                <option value="all">All Types</option>
                <option value="hospital">Hospital</option>
                <option value="clinic">Clinic</option>
                <option value="diagnostic_center">Diagnostic Centre</option>
              </select>

              <select
                value={selectedServiceIds[0] ?? ''}
                onChange={(e) =>
                  setSelectedServiceIds(e.target.value ? [e.target.value] : [])
                }
                className="rounded-lg border border-slate-200 px-2.5 py-1.5"
              >
                <option value="">All Services</option>
                {servicesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.standard_name}
                  </option>
                ))}
              </select>

              <select
                value={maxDistanceKm}
                onChange={(e) => setMaxDistanceKm(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5"
              >
                <option value="">Any Distance</option>
                <option value="3">Within 3 km</option>
                <option value="5">Within 5 km</option>
                <option value="10">Within 10 km</option>
                <option value="25">Within 25 km</option>
              </select>

              <input
                type="number"
                value={budgetMaxInr}
                onChange={(e) => setBudgetMaxInr(e.target.value)}
                placeholder="Budget Max (₹)"
                className="rounded-lg border border-slate-200 px-2.5 py-1.5"
              />

              <select
                value={accreditation}
                onChange={(e) => setAccreditation(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5"
              >
                <option value="">Any Accreditation</option>
                <option value="nabh_nabl">NABH / NABL</option>
                <option value="super_specialty">Super Specialty</option>
                <option value="non_nabh">Non-NABH</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'match' | 'distance' | 'price_low' | 'evidence')
                }
                className="rounded-lg border border-slate-200 px-2.5 py-1.5"
              >
                <option value="match">Sort: Objective Match</option>
                <option value="distance">Sort: Nearest</option>
                <option value="price_low">Sort: Lowest Expected Cost</option>
                <option value="evidence">Sort: Strongest Evidence</option>
              </select>

              <div className="col-span-2 flex flex-wrap gap-3 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={pmjay} onChange={(e) => setPmjay(e.target.checked)} />
                  <span>PM-JAY Empanelled</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emergency}
                    onChange={(e) => setEmergency(e.target.checked)}
                  />
                  <span>24×7 Emergency</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePending}
                    onChange={(e) => setIncludePending(e.target.checked)}
                  />
                  <span>Include Pending/Unverified</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDemo}
                    onChange={(e) => setIncludeDemo(e.target.checked)}
                  />
                  <span>Include Demo Samples</span>
                </label>
              </div>
              {emergency && (
                <p className="col-span-2 text-[11px] font-semibold text-red-700">
                  Medical emergency? Call 112 immediately — do not wait for the app.
                </p>
              )}
            </div>

            {/* Explainable Priority Sliders */}
            <div className="rounded-xl border border-slate-200 bg-canvas p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">Objective Priority Weights</span>
                <div className="flex flex-wrap gap-1">
                  {PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setWeights({ s: p.s, p: p.p, d: p.d, e: p.e })}
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium hover:border-teal-500"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              {[
                { key: 's' as const, label: 'Service Match', val: weights.s },
                { key: 'p' as const, label: 'Budget / Price Fit', val: weights.p },
                { key: 'd' as const, label: 'Distance', val: weights.d },
                { key: 'e' as const, label: 'Price Evidence', val: weights.e },
              ].map((slider) => (
                <div key={slider.key} className="flex items-center gap-2">
                  <span className="w-28 text-[11px] text-slate-600">{slider.label}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={slider.val}
                    onChange={(e) =>
                      setWeights((prev) => ({ ...prev, [slider.key]: Number(e.target.value) }))
                    }
                    className="flex-1 accent-teal-600"
                  />
                  <span className="w-8 text-right font-mono text-[11px]">{slider.val}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* DB Offline Honest Setup Card */}
      {dbUnavailable && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 font-bold">
            <Database className="w-5 h-5" />
            <span>PostgreSQL Database Not Connected</span>
          </div>
          <p className="text-xs text-amber-900 leading-relaxed">
            SehatRoute never fabricates fallback hospitals. Connect PostgreSQL in <code>.env</code>{' '}
            and run <code>npm --prefix server run db:migrate</code> and{' '}
            <code>npm --prefix server run db:seed</code> to load verified facilities and benchmarks.
          </p>
        </div>
      )}

      {/* Main Content */}
      {!dbUnavailable && activeTab === 'facilities' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Facility Cards List */}
          <div
            className={`lg:col-span-7 space-y-3 ${
              mobileView === 'map' ? 'hidden lg:block' : 'block'
            }`}
          >
            {loading && <p className="text-xs text-slate-500">Searching verified facilities...</p>}
            {!loading && facilities.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No facilities match your current filters.
              </div>
            )}

            {facilities.map((f) => {
              const isSelected = selectedId === f.id;
              const isExpanded = expandedWhyId === f.id;
              const isCompared = compareIds.includes(f.id);

              return (
                <div
                  key={f.id}
                  onMouseEnter={() => setSelectedId(f.id)}
                  className={`rounded-2xl border bg-white p-4 shadow-sm transition-all space-y-3 ${
                    isSelected ? 'border-teal-600 ring-1 ring-teal-500/30' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900 text-base">{f.name}</h3>
                        {f.isDemoSynthetic && <DataBadge variant="demo" />}
                        <DataBadge
                          variant={
                            f.verificationStatus === 'verified' ? 'verified' : 'pending'
                          }
                        />
                        {f.pmjayEmpaneled && (
                          <span className="rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                            PM-JAY
                          </span>
                        )}
                        {f.emergency24x7 && (
                          <span className="rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-semibold text-red-800">
                            24×7 Emergency
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {f.area ? `${f.area}, ` : ''}
                        {f.city} • {f.facilityType.replace('_', ' ')} • {f.doctorCount} doctors
                        {f.distanceKm !== null ? ` • ${f.distanceKm} km away` : ''}
                      </p>
                    </div>

                    {/* Objective Match Score */}
                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1 text-sm font-bold text-teal-800">
                        {f.match.totalScore}/100
                      </div>
                      <p className="text-[10px] font-semibold text-slate-500 mt-0.5">
                        {f.match.label}
                      </p>
                    </div>
                  </div>

                  {/* Price Summary */}
                  <div>
                    {f.priceSummary.status === 'unavailable' ? (
                      <DataBadge variant="unavailable" />
                    ) : (
                      <div className="space-y-1.5">
                        <p className="text-sm font-bold text-teal-700">
                          ₹{f.priceSummary.minInr?.toLocaleString('en-IN')} – ₹
                          {f.priceSummary.maxInr?.toLocaleString('en-IN')}
                          <span className="text-xs font-normal text-slate-500 ml-1.5">
                            (Expected ₹{f.priceSummary.expectedInr?.toLocaleString('en-IN')})
                          </span>
                        </p>
                        {f.priceSummary.sourceLabel && f.priceSummary.evidenceLevel !== 'none' && (
                          <PriceTruthBadge
                            source={f.priceSummary.sourceLabel}
                            scope={f.priceSummary.applicabilityScope ?? 'Facility tariff'}
                            lastChecked={f.priceSummary.checkedDate ?? '—'}
                            evidenceLevel={f.priceSummary.evidenceLevel as EvidenceLevel}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Why Matched Expandable */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setExpandedWhyId(isExpanded ? null : f.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                    >
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      Why matched? (Objective criteria)
                    </button>

                    {isExpanded && (
                      <div className="mt-2 rounded-xl bg-canvas border border-slate-200 p-3 space-y-2 text-xs">
                        <div className="grid grid-cols-4 gap-2 text-[11px]">
                          {[
                            { label: 'Service', val: f.match.breakdown.service },
                            { label: 'Price Fit', val: f.match.breakdown.priceFit },
                            { label: 'Distance', val: f.match.breakdown.distance },
                            { label: 'Evidence', val: f.match.breakdown.evidence },
                          ].map((b) => (
                            <div key={b.label}>
                              <div className="flex justify-between text-slate-600">
                                <span>{b.label}</span>
                                <span>{b.val}%</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-200 mt-0.5 overflow-hidden">
                                <div
                                  className="h-full bg-teal-600 rounded-full"
                                  style={{ width: `${b.val}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                        {f.match.reasons.length > 0 && (
                          <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
                            {f.match.reasons.map((r) => (
                              <li key={r}>{r}</li>
                            ))}
                          </ul>
                        )}
                        {f.match.warnings.length > 0 && (
                          <ul className="list-disc pl-4 text-amber-800 space-y-0.5">
                            {f.match.warnings.map((w) => (
                              <li key={w}>{w}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isCompared}
                        onChange={() => toggleCompare(f.id)}
                        className="rounded border-slate-300 text-teal-600"
                      />
                      <span>Compare</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/app/providers/${f.id}`}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View Profile
                      </Link>
                      <Link
                        to={`/app/costs?facilityId=${f.id}${
                          selectedServiceIds.length ? `&serviceIds=${selectedServiceIds.join(',')}` : ''
                        }`}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                      >
                        Estimate / Plan <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Leaflet Map */}
          <div
            className={`lg:col-span-5 lg:sticky lg:top-20 ${
              mobileView === 'list' ? 'hidden lg:block' : 'block'
            }`}
          >
            <FacilityMap
              facilities={facilities.map((f) => ({
                id: f.id,
                name: f.name,
                area: f.area,
                city: f.city,
                lat: f.lat,
                lng: f.lng,
                emergency24x7: f.emergency24x7,
                totalScore: f.match.totalScore,
              }))}
              selectedId={selectedId}
              onSelectFacility={(id) => setSelectedId(id)}
              userLat={loc.lat}
              userLng={loc.lng}
              isApproximateLocation={loc.mode !== 'gps'}
            />
          </div>
        </div>
      )}

      {/* Doctors Tab */}
      {!dbUnavailable && activeTab === 'doctors' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
            Only verified registration and specialty evidence is shown. This list does not rank
            doctors by medical quality.
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            {doctors.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-sm">{d.full_name}</h3>
                  {d.is_demo_synthetic && <DataBadge variant="demo" />}
                  <DataBadge variant="verified" />
                </div>
                <p className="text-xs text-slate-700">
                  {d.qualification} • <strong>{d.specialty}</strong>
                </p>
                <p className="text-xs text-slate-500">
                  Reg: <strong>{d.registration_no}</strong> ({d.state_medical_council}) • Evidence:{' '}
                  {d.specialty_evidence || 'unverified'}
                  {d.distanceKm !== null && d.distanceKm !== undefined
                    ? ` • ${d.distanceKm} km away`
                    : ''}
                </p>
                {d.facility_id && (
                  <Link
                    to={`/app/providers/${d.facility_id}`}
                    className="inline-block text-xs font-semibold text-teal-700 hover:underline"
                  >
                    {d.facility_name} ({d.facility_city}) →
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sticky Bottom Compare Bar */}
      {compareIds.length >= 2 && (
        <div className="fixed bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-40 rounded-2xl border border-teal-300 bg-white px-4 py-2.5 shadow-xl flex items-center gap-4">
          <span className="text-xs font-semibold text-slate-800">
            {compareIds.length} facilities selected
          </span>
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="rounded-xl bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
          >
            Compare Side-by-Side
          </button>
          <button
            type="button"
            onClick={() => setCompareIds([])}
            className="text-xs text-slate-500 hover:text-slate-800"
          >
            Clear
          </button>
        </div>
      )}

      {compareOpen && (
        <CompareDrawerModal
          facilityIds={compareIds}
          serviceIds={selectedServiceIds}
          lat={loc.lat}
          lng={loc.lng}
          onClose={() => setCompareOpen(false)}
        />
      )}
    </div>
  );
}
