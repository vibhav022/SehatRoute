import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  PhoneCall,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { useI18n } from '../../i18n/I18nContext';
import { ApiError, apiFetch } from '../../lib/api';

interface MatchedPathway {
  schemeCode: string;
  name: string;
  coverFormulaSummary: string;
  appliesToSelectedCareType: boolean;
  status: 'likely_applicable' | 'conditional_choice' | 'excluded_care_type' | 'verify_eligibility';
  warnings: string[];
  documentsChecklist: string[];
  nextSteps: string[];
  officialUrl: string;
  helpline: string;
}

interface AyushmanMatchResponse {
  headlineStatus: string;
  notGuaranteedDisclaimer: string;
  matchedPathways: MatchedPathway[];
  pmjayEmpanelledFacilitiesCount: number | null;
}

interface SchemeRow {
  id: string;
  code: string;
  name: string;
  name_hi: string | null;
  jurisdiction: 'central' | 'state';
  state_name: string | null;
  category: string;
  max_cover_inr: string | null;
  cover_scope_summary: string;
  cover_scope_summary_hi: string | null;
  opd_covered: boolean;
  documents_required_json: string[];
  official_url: string;
  helpline: string;
  last_checked_date: string | null;
}

interface NgoRow {
  id: string;
  org_name: string;
  programme_name: string;
  is_demo_synthetic: boolean;
  city: string | null;
  state_name: string | null;
  assistance_type: string;
  conditions_supported: string | null;
  eligibility_conditions: string | null;
  contact_info: string | null;
  official_url: string | null;
  verification_status: DataBadgeVariant;
  last_confirmed_at: string | null;
}

const PATHWAY_BADGE: Record<MatchedPathway['status'], { label: string; className: string }> = {
  likely_applicable: {
    label: 'Likely Applicable',
    className: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  conditional_choice: {
    label: 'One-Time Choice',
    className: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  excluded_care_type: {
    label: 'Not Covered for Care Type',
    className: 'bg-red-50 text-red-800 border-red-200',
  },
  verify_eligibility: {
    label: 'Verify Eligibility',
    className: 'bg-sky-50 text-sky-800 border-sky-200',
  },
};

export function AssistancePage() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session');
  const { language } = useI18n();

  const [activeTab, setActiveTab] = useState<'matcher' | 'schemes' | 'ngos'>('matcher');
  const [sessionHandoffNote, setSessionHandoffNote] = useState(false);

  // AyushmanMatch form
  const [age, setAge] = useState<number>(72);
  const [stateName, setStateName] = useState('Madhya Pradesh');
  const [careType, setCareType] = useState<
    'inpatient_surgery' | 'daycare' | 'opd_consult' | 'routine_labs' | 'chronic_meds' | 'critical_illness'
  >('inpatient_surgery');
  const [familyAlreadyOnPmjay, setFamilyAlreadyOnPmjay] = useState(false);
  const [spouseOrOther70Plus, setSpouseOrOther70Plus] = useState(false);
  const [existingCover, setExistingCover] = useState<
    'none' | 'private_insurance' | 'esic' | 'cghs' | 'echs' | 'capf' | 'state_govt_employee'
  >('none');
  const [welfareCategory, setWelfareCategory] = useState<
    'none_or_unsure' | 'secc_ration' | 'mp_samagra' | 'mp_sambal' | 'mp_construction_worker' | 'below_poverty_line'
  >('none_or_unsure');
  const [facilityPref, setFacilityPref] = useState<'any' | 'government' | 'private'>('any');
  const [aadhaarYearOnly, setAadhaarYearOnly] = useState(false);
  const [matchResult, setMatchResult] = useState<AyushmanMatchResponse | null>(null);

  // Schemes & NGOs DB state
  const [schemes, setSchemes] = useState<SchemeRow[]>([]);
  const [schemeQuery, setSchemeQuery] = useState('');
  const [schemeFilter, setSchemeFilter] = useState<'all' | 'central' | 'state' | 'relief'>('all');
  const [ngos, setNgos] = useState<NgoRow[]>([]);
  const [includePendingNgos, setIncludePendingNgos] = useState(false);
  const [dbOffline, setDbOffline] = useState(false);

  // Hydrate Copilot session if ?session= exists
  useEffect(() => {
    if (!sessionId) return;
    apiFetch<{
      session: {
        confirmed_json?: { preferences?: { age70Plus?: boolean; schemePreference?: string } };
      };
    }>(`/api/copilot/sessions/${sessionId}`)
      .then((res) => {
        if (res.session.confirmed_json?.preferences?.age70Plus) {
          setAge(72);
          setSessionHandoffNote(true);
        }
      })
      .catch(() => undefined);
  }, [sessionId]);

  const runMatcher = useCallback(async () => {
    const res = await apiFetch<AyushmanMatchResponse>('/api/schemes/ayushman-match', {
      method: 'POST',
      body: JSON.stringify({
        age,
        state: stateName,
        careType,
        familyAlreadyOnPmjay,
        spouseOrOther70Plus,
        existingCover,
        welfareCategory,
        facilityTypePreference: facilityPref,
        aadhaarHasYearOnlyDob: aadhaarYearOnly,
      }),
    });
    setMatchResult(res);
  }, [
    age,
    stateName,
    careType,
    familyAlreadyOnPmjay,
    spouseOrOther70Plus,
    existingCover,
    welfareCategory,
    facilityPref,
    aadhaarYearOnly,
  ]);

  useEffect(() => {
    void runMatcher();
  }, [runMatcher]);

  useEffect(() => {
    if (activeTab === 'schemes') {
      const params = new URLSearchParams();
      if (schemeQuery.trim()) params.set('q', schemeQuery.trim());
      if (schemeFilter === 'central') params.set('jurisdiction', 'central');
      if (schemeFilter === 'state') params.set('state', 'Madhya Pradesh');
      if (schemeFilter === 'relief') params.set('category', 'relief_fund');

      apiFetch<{ schemes: SchemeRow[] }>(`/api/schemes/search?${params.toString()}`)
        .then((res) => {
          setDbOffline(false);
          setSchemes(res.schemes);
        })
        .catch((err) => {
          if (err instanceof ApiError && err.status === 503) setDbOffline(true);
        });
    } else if (activeTab === 'ngos') {
      apiFetch<{ ngos: NgoRow[] }>(
        `/api/assistance/ngos?includePending=${includePendingNgos ? 'true' : 'false'}`
      )
        .then((res) => {
          setDbOffline(false);
          setNgos(res.ngos);
        })
        .catch((err) => {
          if (err instanceof ApiError && err.status === 503) setDbOffline(true);
        });
    }
  }, [activeTab, schemeQuery, schemeFilter, includePendingNgos]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Care Access: AyushmanMatch (70+), Schemes & NGOs
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
          Statutory government schemes and verified NGO treatment support — kept strictly separate.
        </p>
      </div>

      {sessionHandoffNote && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-900">
          Copilot 70+ preference applied to AyushmanMatch. Scheme guidance only — hospital ranking in
          Discover remains objective.
        </div>
      )}

      {/* 3 Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {[
          { id: 'matcher' as const, label: 'AyushmanMatch (70+ & PM-JAY)' },
          { id: 'schemes' as const, label: 'Government Schemes' },
          { id: 'ngos' as const, label: 'NGO Treatment Assistance' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
              activeTab === t.id
                ? 'bg-teal-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: AYUSHMANMATCH */}
      {activeTab === 'matcher' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Intake Form */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Eligibility Guidance Inputs</h2>
              <button
                type="button"
                onClick={() => setAge((prev) => (prev >= 70 ? 45 : 72))}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  age >= 70
                    ? 'bg-teal-50 border-teal-300 text-teal-800'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                {age >= 70 ? '70+ Active' : 'Set Age 70+'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Patient Age</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">State</label>
                <input
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Care Type Needed</label>
              <select
                value={careType}
                onChange={(e) => setCareType(e.target.value as typeof careType)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                <option value="inpatient_surgery">Inpatient Surgery / Admission</option>
                <option value="daycare">Listed Day-Care Procedure</option>
                <option value="critical_illness">Major / Critical Illness (BPL/Relief)</option>
                <option value="opd_consult">Standalone OPD Consultation</option>
                <option value="routine_labs">Routine Outpatient Labs</option>
                <option value="chronic_meds">Regular Monthly Chronic Medicines</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Existing Govt / Private Cover
              </label>
              <select
                value={existingCover}
                onChange={(e) => setExistingCover(e.target.value as typeof existingCover)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                <option value="none">None</option>
                <option value="private_insurance">Private Health Insurance</option>
                <option value="esic">ESIC</option>
                <option value="cghs">CGHS</option>
                <option value="echs">ECHS</option>
                <option value="capf">CAPF</option>
                <option value="state_govt_employee">State Govt Employee Scheme</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Welfare / Ration Category
              </label>
              <select
                value={welfareCategory}
                onChange={(e) => setWelfareCategory(e.target.value as typeof welfareCategory)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                <option value="none_or_unsure">None / Unsure</option>
                <option value="secc_ration">SECC / Eligible Ration Card</option>
                <option value="mp_samagra">MP Samagra Beneficiary</option>
                <option value="mp_sambal">MP Sambal (Unorganised Worker)</option>
                <option value="mp_construction_worker">MP Registered Construction Worker</option>
                <option value="below_poverty_line">Below Poverty Line (BPL)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Preferred Hospital Type
              </label>
              <select
                value={facilityPref}
                onChange={(e) => setFacilityPref(e.target.value as typeof facilityPref)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                <option value="any">Any Empanelled Hospital</option>
                <option value="government">Government Hospital</option>
                <option value="private">Private Empanelled Hospital</option>
              </select>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={familyAlreadyOnPmjay}
                  onChange={(e) => setFamilyAlreadyOnPmjay(e.target.checked)}
                />
                <span>Family already enrolled in AB PM-JAY</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={spouseOrOther70Plus}
                  onChange={(e) => setSpouseOrOther70Plus(e.target.checked)}
                />
                <span>Spouse or another household member is also 70+</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aadhaarYearOnly}
                  onChange={(e) => setAadhaarYearOnly(e.target.checked)}
                />
                <span>Aadhaar lists birth year only (no full DD/MM)</span>
              </label>
            </div>
          </div>

          {/* Pathway Results */}
          <div className="lg:col-span-7 space-y-4">
            {matchResult && (
              <>
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
                  {matchResult.notGuaranteedDisclaimer}
                </div>

                {age >= 70 && (
                  <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-xs space-y-1">
                    <p className="font-bold text-teal-950">
                      ₹5L Cover Split Rule (Age 70+ Vay Vandana)
                    </p>
                    <p className="text-teal-900">
                      {familyAlreadyOnPmjay
                        ? 'Separate exclusive ₹5,00,000/year top-up for eligible 70+ member(s) — NOT shared with family members under 70.'
                        : spouseOrOther70Plus
                        ? 'Shared ₹5,00,000/year family floater across eligible 70+ household members.'
                        : 'Up to ₹5,00,000/year cashless hospitalisation cover (shared if another 70+ member joins later).'}
                    </p>
                  </div>
                )}

                {matchResult.matchedPathways.map((pw) => {
                  const badge = PATHWAY_BADGE[pw.status];
                  return (
                    <div
                      key={pw.schemeCode}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-slate-900">{pw.name}</h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <p className="text-slate-700 leading-relaxed">{pw.coverFormulaSummary}</p>

                      {pw.warnings.map((w) => (
                        <div
                          key={w}
                          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-red-900 flex items-start gap-2"
                        >
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span>{w}</span>
                        </div>
                      ))}

                      <div className="grid sm:grid-cols-2 gap-3 pt-1">
                        <div className="rounded-xl bg-canvas border border-slate-200 p-3 space-y-1">
                          <p className="font-semibold text-slate-800">Documents Checklist</p>
                          <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                            {pw.documentsChecklist.map((doc) => (
                              <li key={doc}>{doc}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-xl bg-canvas border border-slate-200 p-3 space-y-1">
                          <p className="font-semibold text-slate-800">Next Steps</p>
                          <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                            {pw.nextSteps.map((st) => (
                              <li key={st}>{st}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <PhoneCall className="w-3.5 h-3.5 text-teal-600" />
                          Helpline: <strong>{pw.helpline}</strong>
                        </span>
                        <a
                          href={pw.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                        >
                          Official Portal <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  );
                })}

                <Link
                  to="/app/discover?pmjay=true"
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <span>
                    View PM-JAY Empanelled Hospitals
                    {matchResult.pmjayEmpanelledFacilitiesCount !== null
                      ? ` (${matchResult.pmjayEmpanelledFacilitiesCount} in directory)`
                      : ''}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GOVERNMENT SCHEMES */}
      {activeTab === 'schemes' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={schemeQuery}
                onChange={(e) => setSchemeQuery(e.target.value)}
                placeholder="Search schemes (e.g. Vay Vandana, Niramayam, RAN)..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all' as const, label: 'All' },
                { id: 'central' as const, label: 'Central' },
                { id: 'state' as const, label: 'Madhya Pradesh' },
                { id: 'relief' as const, label: 'Relief Funds' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSchemeFilter(f.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    schemeFilter === f.id
                      ? 'bg-teal-50 border-teal-500 text-teal-800'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {dbOffline && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
              PostgreSQL is offline — run <code>db:migrate</code> & <code>db:seed</code> to load
              verified government schemes. (AyushmanMatch tab works offline!)
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            {schemes.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {language === 'hi' && s.name_hi ? s.name_hi : s.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 capitalize">
                      {s.jurisdiction} {s.state_name ? `(${s.state_name})` : ''} •{' '}
                      {s.max_cover_inr
                        ? `Up to ₹${Number(s.max_cover_inr).toLocaleString('en-IN')}`
                        : 'Discretionary Aid'}
                    </p>
                  </div>
                  {!s.opd_covered && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                      OPD Excluded
                    </span>
                  )}
                </div>

                <p className="text-slate-700 leading-relaxed">
                  {language === 'hi' && s.cover_scope_summary_hi
                    ? s.cover_scope_summary_hi
                    : s.cover_scope_summary}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="text-slate-500">
                    Helpline: <strong>{s.helpline}</strong> • Checked:{' '}
                    {s.last_checked_date ? String(s.last_checked_date).slice(0, 10) : '—'}
                  </span>
                  <a
                    href={s.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                  >
                    Official .gov.in <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: NGO TREATMENT ASSISTANCE */}
      {activeTab === 'ngos' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-teal-950">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span>
                <strong>Trust & Verification Policy:</strong> Unverified phone numbers and
                unconfirmed charities are hidden by default. Admins must confirm assistance scope,
                conditions, and date before public listing.
              </span>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={includePendingNgos}
                onChange={(e) => setIncludePendingNgos(e.target.checked)}
              />
              <span>Show Pending / Demo Verification Queue (Hackathon Preview)</span>
            </label>
          </div>

          {dbOffline && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
              PostgreSQL is offline — connect DB and run migrate/seed to inspect the NGO
              verification queue.
            </div>
          )}

          {!dbOffline && ngos.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
              <CheckCircle2 className="w-6 h-6 text-teal-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">
                No verified public NGO listings yet
              </p>
              <p className="text-xs text-slate-500">
                Toggle &ldquo;Show Pending / Demo Verification Queue&rdquo; above to preview how
                unverified/expired NGO entries are held in moderation.
              </p>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            {ngos.map((n) => (
              <div
                key={n.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">{n.org_name}</span>
                  {n.is_demo_synthetic && <DataBadge variant="demo" />}
                  <DataBadge variant={n.verification_status} />
                </div>
                <p className="text-slate-600 capitalize">
                  {n.assistance_type.replace('_', ' ')} • {n.city}, {n.state_name}
                </p>
                {n.conditions_supported && (
                  <p className="text-slate-700">
                    <strong>Scope:</strong> {n.conditions_supported}
                  </p>
                )}
                {n.eligibility_conditions && (
                  <p className="text-slate-600">
                    <strong>Eligibility:</strong> {n.eligibility_conditions}
                  </p>
                )}
                <p className="text-slate-500">
                  Contact: {n.contact_info || 'Pending verification'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
