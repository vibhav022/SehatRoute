import {
  AlertTriangle,
  ArrowRight,
  Download,
  FileScan,
  FolderOpen,
  Lock,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { DataBadge } from '../../components/shared/DataBadge';
import { NonDiagnosticNotice } from '../../components/shared/NonDiagnosticNotice';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { ApiError, apiFetch } from '../../lib/api';

type DocMode = 'hospital_estimate' | 'prescription' | 'lab_report';

interface BillItem {
  id: string;
  description: string;
  category: string;
  quantity: number;
  unitAmountInr: number;
  totalAmountInr: number;
}

interface RxItem {
  id: string;
  itemType: 'test' | 'procedure' | 'medicine' | 'followup';
  name: string;
  notes: string;
}

interface LabItem {
  id: string;
  testName: string;
  observedValue: string;
  unit: string;
  refRange: string;
  flag: 'normal' | 'low' | 'high' | 'unknown';
}

interface DocumentRecord {
  id: string;
  doc_type: string;
  original_filename: string;
  is_demo_sample: boolean;
  ocr_status: string;
  ai_mode: string;
  redaction_note: string | null;
  extracted_json: Record<string, unknown> | null;
  confirmed_json: unknown[] | null;
  analysis_json: Record<string, unknown> | null;
  created_at: string;
}

export function DocumentsPage() {
  const { isAuthenticated } = useAuth();
  const { language } = useI18n();

  const [mode, setMode] = useState<DocMode>('hospital_estimate');
  const [savedDocs, setSavedDocs] = useState<DocumentRecord[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [currentDoc, setCurrentDoc] = useState<DocumentRecord | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Editable Step 2 state
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [rxItems, setRxItems] = useState<RxItem[]>([]);
  const [labItems, setLabItems] = useState<LabItem[]>([]);

  // BillXray Applicability Context
  const [billingContext, setBillingContext] = useState<
    'cghs_beneficiary_empanelled' | 'private_cash' | 'private_insurance' | 'unsure'
  >('private_cash');
  const [cityTier, setCityTier] = useState<'X' | 'Y' | 'Z'>('Y');
  const [accreditation, setAccreditation] = useState<'non_nabh' | 'nabh_nabl' | 'super_specialty'>('nabh_nabl');
  const [ward, setWard] = useState<'general' | 'semi_private' | 'private'>('semi_private');

  const loadSavedDocs = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await apiFetch<{ documents: DocumentRecord[] }>('/api/documents');
      setSavedDocs(res.documents);
    } catch {
      // ignore
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadSavedDocs();
  }, [loadSavedDocs]);

  const hydrateFromDoc = (doc: DocumentRecord) => {
    setCurrentDoc(doc);
    if (doc.doc_type === 'prescription') setMode('prescription');
    else if (doc.doc_type === 'lab_report') setMode('lab_report');
    else setMode('hospital_estimate');

    const ext = (doc.extracted_json ?? {}) as Record<string, unknown>;
    if (Array.isArray(ext.lineItems)) {
      setBillItems(ext.lineItems as BillItem[]);
    }
    if (Array.isArray(ext.prescriptionItems)) {
      setRxItems(ext.prescriptionItems as RxItem[]);
    }
    if (Array.isArray(ext.labMetrics)) {
      setLabItems(ext.labMetrics as LabItem[]);
    }

    if (doc.ocr_status === 'confirmed' && doc.analysis_json) {
      setStep(3);
    } else if (doc.ocr_status === 'extracted') {
      setStep(2);
    } else {
      setStep(1);
    }
  };

  const handleFileUpload = async (file: File) => {
    setError(null);
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('docType', mode);
      formData.append('language', language);

      const uploadRes = await fetch('/api/documents/upload', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadJson.error || 'Upload failed');

      const analyzeRes = await apiFetch<{ document: DocumentRecord }>(
        `/api/documents/${uploadJson.document.id}/analyze`,
        { method: 'POST' }
      );
      hydrateFromDoc(analyzeRes.document);
      await loadSavedDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload & extract');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadDemoPreset = async (
    preset: 'inflated_chole_estimate' | 'coronary_stent_bill' | 'rx_and_lab_sample'
  ) => {
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ document: DocumentRecord }>('/api/documents/demo-sample', {
        method: 'POST',
        body: JSON.stringify({ preset, language }),
      });
      hydrateFromDoc(res.document);
      await loadSavedDocs();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load demo sample');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!currentDoc) return;
    setError(null);
    setBusy(true);
    try {
      const confirmedItems =
        mode === 'prescription' ? rxItems : mode === 'lab_report' ? labItems : billItems;

      const res = await apiFetch<{ document: DocumentRecord }>(
        `/api/documents/${currentDoc.id}/confirm`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            confirmedItems,
            applicabilityContext:
              mode === 'hospital_estimate'
                ? { billingContext, cityTier, accreditation, ward }
                : undefined,
          }),
        }
      );
      hydrateFromDoc(res.document);
      await loadSavedDocs();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Confirmation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadJsonReport = async () => {
    if (!currentDoc) return;
    const report = await apiFetch<Record<string, unknown>>(
      `/api/documents/${currentDoc.id}/report`
    );
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sehatroute-report-${currentDoc.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteDoc = async () => {
    if (!currentDoc) return;
    await apiFetch(`/api/documents/${currentDoc.id}`, { method: 'DELETE' });
    setCurrentDoc(null);
    setStep(1);
    await loadSavedDocs();
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
          <Lock className="w-6 h-6" />
        </span>
        <h1 className="text-xl font-bold text-slate-900">Private BillXray & Document Scanner</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Medical bills, prescriptions, and lab reports are stored privately outside web roots and
          protected by authenticated access. Sign in to upload or test with demo presets.
        </p>
        <Link
          to="/login"
          className="inline-block rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
        >
          Sign In (Patient Demo Available)
        </Link>
      </div>
    );
  }

  const analysis = currentDoc?.analysis_json as Record<string, unknown> | null;

  return (
    <div className="space-y-5 print:space-y-3">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            BillXray, Prescription & Lab Summarizer
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Upload a medical bill, prescription, or lab report — edit every extracted line before
            auditing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSaved((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <FolderOpen className="w-4 h-4 text-teal-600" />
          My Saved Documents ({savedDocs.length})
        </button>
      </div>

      {/* Saved Documents Drawer */}
      {showSaved && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2 print:hidden">
          <p className="text-xs font-semibold text-slate-700">Saved Documents</p>
          {savedDocs.length === 0 ? (
            <p className="text-xs text-slate-500">No saved documents yet.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {savedDocs.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={async () => {
                    const res = await apiFetch<{ document: DocumentRecord }>(
                      `/api/documents/${d.id}`
                    );
                    hydrateFromDoc(res.document);
                    setShowSaved(false);
                  }}
                  className="text-left rounded-xl border border-slate-200 bg-canvas p-2.5 text-xs hover:border-teal-500"
                >
                  <p className="font-semibold text-slate-900 truncate">{d.original_filename}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {d.doc_type} • {d.ocr_status}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3-Step Workflow Bar */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-2 text-xs print:hidden">
        {[
          { num: 1 as const, label: '1. Upload / Demo Preset' },
          { num: 2 as const, label: '2. Review & Confirm Items' },
          { num: 3 as const, label: '3. Audit / Summary Report' },
        ].map((s) => (
          <div
            key={s.num}
            className={`rounded-xl px-3 py-2 text-center font-semibold ${
              step === s.num
                ? 'bg-teal-600 text-white'
                : step > s.num
                ? 'bg-teal-50 text-teal-800'
                : 'text-slate-500'
            }`}
          >
            {s.label}
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {/* STEP 1: UPLOAD & DEMO SAMPLES */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'hospital_estimate' as const, label: 'BillXray (Estimate / Bill)' },
              { id: 'prescription' as const, label: 'Prescription Scanner' },
              { id: 'lab_report' as const, label: 'Lab Report Summarizer' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold ${
                  mode === m.id
                    ? 'bg-teal-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              <Upload className="w-6 h-6" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Upload JPG, PNG, WebP, or PDF (max 10 MB)
              </p>
              <p className="text-xs text-slate-500 mt-1 flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                Stored privately outside web roots — never public URLs.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-700">
              <FileScan className="w-4 h-4" />
              <span>{busy ? 'Extracting...' : 'Select File & Extract with AI'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file);
                }}
              />
            </label>
          </div>

          {/* 3 Built-in Demo Samples */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600" />
              <h2 className="text-sm font-bold text-slate-900">
                1-Click Synthetic Demo Samples (No Photo Needed)
              </h2>
              <DataBadge variant="demo" />
            </div>
            <div className="grid md:grid-cols-3 gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLoadDemoPreset('inflated_chole_estimate')}
                className="text-left rounded-xl border border-slate-200 bg-canvas p-3.5 hover:border-teal-500 space-y-1"
              >
                <p className="text-xs font-bold text-slate-900">
                  Gallbladder Surgery Estimate
                </p>
                <p className="text-[11px] text-slate-600">
                  ₹68,000 Lap Chole + vague kit + ECG leads + Misc Admin Fee
                </p>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLoadDemoPreset('coronary_stent_bill')}
                className="text-left rounded-xl border border-slate-200 bg-canvas p-3.5 hover:border-teal-500 space-y-1"
              >
                <p className="text-xs font-bold text-slate-900">
                  Angioplasty & DES Stent Bill
                </p>
                <p className="text-[11px] text-slate-600">
                  Tests NPPA Order S.O. 1587(E) DES ₹39,186.03 legal ceiling
                </p>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLoadDemoPreset('rx_and_lab_sample')}
                className="text-left rounded-xl border border-slate-200 bg-canvas p-3.5 hover:border-teal-500 space-y-1"
              >
                <p className="text-xs font-bold text-slate-900">
                  CBC & Glucose Lab Report
                </p>
                <p className="text-[11px] text-slate-600">
                  Low Hb + High Fasting Glucose with EN/HI doctor questions
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: MANDATORY HUMAN-IN-THE-LOOP CONFIRMATION GATE */}
      {step === 2 && currentDoc && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950 flex flex-wrap items-center justify-between gap-2">
            <span>
              Check every extracted line carefully. Fix any OCR mistake before running the
              comparison.
            </span>
            <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold">
              AI Mode: {currentDoc.ai_mode}
            </span>
          </div>

          {mode === 'hospital_estimate' && (
            <>
              <div className="space-y-2">
                {billItems.map((it, idx) => (
                  <div
                    key={it.id}
                    className="grid sm:grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-canvas p-2.5 text-xs"
                  >
                    <input
                      value={it.description}
                      onChange={(e) =>
                        setBillItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, description: e.target.value } : row
                          )
                        )
                      }
                      className="sm:col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      placeholder="Description"
                    />
                    <input
                      type="number"
                      value={it.quantity}
                      onChange={(e) =>
                        setBillItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, quantity: Number(e.target.value) || 1 } : row
                          )
                        )
                      }
                      className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      placeholder="Qty"
                    />
                    <input
                      type="number"
                      value={it.unitAmountInr}
                      onChange={(e) =>
                        setBillItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, unitAmountInr: Number(e.target.value) || 0 }
                              : row
                          )
                        )
                      }
                      className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      placeholder="Unit ₹"
                    />
                    <input
                      type="number"
                      value={it.totalAmountInr}
                      onChange={(e) =>
                        setBillItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, totalAmountInr: Number(e.target.value) || 0 }
                              : row
                          )
                        )
                      }
                      className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      placeholder="Total ₹"
                    />
                    <button
                      type="button"
                      onClick={() => setBillItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="sm:col-span-1 text-slate-400 hover:text-red-600 justify-self-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setBillItems((prev) => [
                      ...prev,
                      {
                        id: `row-${Date.now()}`,
                        description: '',
                        category: 'other',
                        quantity: 1,
                        unitAmountInr: 0,
                        totalAmountInr: 0,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Row
                </button>
              </div>

              {/* Applicability Context Picker */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 grid sm:grid-cols-4 gap-2 text-xs">
                <select
                  value={billingContext}
                  onChange={(e) => setBillingContext(e.target.value as typeof billingContext)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                >
                  <option value="private_cash">Private Cash (Ref Only)</option>
                  <option value="private_insurance">Private Insurance</option>
                  <option value="cghs_beneficiary_empanelled">CGHS Beneficiary (Empanelled)</option>
                  <option value="unsure">Unsure</option>
                </select>
                <select
                  value={cityTier}
                  onChange={(e) => setCityTier(e.target.value as 'X' | 'Y' | 'Z')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                >
                  <option value="X">Tier X (Metro)</option>
                  <option value="Y">Tier Y (Indore)</option>
                  <option value="Z">Tier Z</option>
                </select>
                <select
                  value={accreditation}
                  onChange={(e) => setAccreditation(e.target.value as typeof accreditation)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                >
                  <option value="nabh_nabl">NABH / NABL</option>
                  <option value="non_nabh">Non-NABH</option>
                  <option value="super_specialty">Super-Speciality</option>
                </select>
                <select
                  value={ward}
                  onChange={(e) => setWard(e.target.value as typeof ward)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                >
                  <option value="general">General Ward</option>
                  <option value="semi_private">Semi-Private</option>
                  <option value="private">Private Ward</option>
                </select>
              </div>
            </>
          )}

          {mode === 'prescription' && (
            <div className="space-y-2">
              {rxItems.map((it, idx) => (
                <div key={it.id} className="grid sm:grid-cols-12 gap-2 text-xs">
                  <select
                    value={it.itemType}
                    onChange={(e) =>
                      setRxItems((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, itemType: e.target.value as RxItem['itemType'] } : r
                        )
                      )
                    }
                    className="sm:col-span-3 rounded-lg border border-slate-200 px-2 py-1.5"
                  >
                    <option value="test">Test</option>
                    <option value="procedure">Procedure</option>
                    <option value="medicine">Medicine</option>
                    <option value="followup">Follow-up</option>
                  </select>
                  <input
                    value={it.name}
                    onChange={(e) =>
                      setRxItems((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))
                      )
                    }
                    className="sm:col-span-8 rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => setRxItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {mode === 'lab_report' && (
            <div className="space-y-2">
              {labItems.map((it, idx) => (
                <div key={it.id} className="grid sm:grid-cols-12 gap-2 text-xs">
                  <input
                    value={it.testName}
                    onChange={(e) =>
                      setLabItems((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, testName: e.target.value } : r))
                      )
                    }
                    className="sm:col-span-4 rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                  <input
                    value={it.observedValue}
                    onChange={(e) =>
                      setLabItems((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, observedValue: e.target.value } : r
                        )
                      )
                    }
                    className="sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                  <input
                    value={it.refRange}
                    onChange={(e) =>
                      setLabItems((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, refRange: e.target.value } : r))
                      )
                    }
                    className="sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                  <select
                    value={it.flag}
                    onChange={(e) =>
                      setLabItems((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, flag: e.target.value as LabItem['flag'] } : r
                        )
                      )
                    }
                    className="sm:col-span-2 rounded-lg border border-slate-200 px-2 py-1.5"
                  >
                    <option value="normal">Normal</option>
                    <option value="low">Low</option>
                    <option value="high">High</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Back
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleConfirm()}
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {busy ? 'Auditing...' : 'Confirm Items & Run BillXray / Summary →'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: RESULTS & ACTIONABLE REPORT */}
      {step === 3 && currentDoc && analysis && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                New Scan
              </button>
              {currentDoc.is_demo_sample && <DataBadge variant="demo" />}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadJsonReport()}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" /> JSON Report
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteDoc()}
                className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          </div>

          {/* BILLXRAY REPORT */}
          {analysis.kind === 'bill_xray' && (
            <BillXrayReportView analysis={analysis} language={language} />
          )}

          {/* PRESCRIPTION REPORT */}
          {analysis.kind === 'prescription_scan' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Confirmed Prescription Items</h2>
              <NonDiagnosticNotice />
              <div className="flex flex-wrap gap-2">
                {((analysis.matchedServices as Array<{ id: string; standard_name: string }>) ?? []).map(
                  (s) => (
                    <span
                      key={s.id}
                      className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800"
                    >
                      {s.standard_name}
                    </span>
                  )
                )}
              </div>
              {((analysis.matchedServices as Array<{ id: string }>) ?? []).length > 0 && (
                <div className="flex flex-wrap gap-3">
                  <Link
                    to={`/app/costs?serviceIds=${(analysis.matchedServices as Array<{ id: string }>)
                      .map((s) => s.id)
                      .join(',')}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Estimate Costs <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to={`/app/discover?serviceIds=${(analysis.matchedServices as Array<{ id: string }>)
                      .map((s) => s.id)
                      .join(',')}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Find Facilities <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* LAB REPORT SUMMARY */}
          {analysis.kind === 'lab_summary' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Lab Report Summary</h2>
              <NonDiagnosticNotice />
              <p className="text-sm text-slate-700 leading-relaxed">
                {String(language === 'hi' ? analysis.summaryHi ?? analysis.summaryEn : analysis.summaryEn ?? '')}
              </p>
              <div className="grid sm:grid-cols-3 gap-3">
                {((analysis.labMetrics as LabItem[]) ?? []).map((m) => (
                  <div key={m.id} className="rounded-xl border border-slate-200 bg-canvas p-3 text-xs space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-900">{m.testName}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          m.flag === 'normal'
                            ? 'bg-teal-50 text-teal-800'
                            : m.flag === 'low' || m.flag === 'high'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {m.flag}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-800">
                      {m.observedValue} {m.unit}
                    </p>
                    <p className="text-[11px] text-slate-500">Lab Ref: {m.refRange}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 space-y-2 text-xs">
                <p className="font-bold text-teal-900">Questions to Ask Your Doctor</p>
                <ul className="list-disc pl-4 text-teal-900 space-y-1">
                  {(
                    (language === 'hi'
                      ? (analysis.questionsForDoctorHi as string[])
                      : (analysis.questionsForDoctorEn as string[])) ?? []
                  ).map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BillXrayReportView({
  analysis,
  language,
}: {
  analysis: Record<string, unknown>;
  language: 'en' | 'hi';
}) {
  const summary = analysis.summary as {
    totalQuotedInr: number;
    matchedBenchmarkSubtotalInr: number;
    matchedItemsCount: number;
    unmatchedItemsCount: number;
    nppaFlagsCount: number;
    cghsBundledWarningsCount: number;
  };
  const auditedItems = (analysis.auditedItems as Array<{
    id: string;
    description: string;
    totalAmountInr: number;
    bundledRuleFlag: { flagged: boolean; scope: string | null; reason: string | null };
    nppaCheck: {
      status: string;
      orderReference: string | null;
      advice: string | null;
      ceilingRangeText: string | null;
    };
    cghsMatch: {
      matchStatus: string;
      matchedServiceName: string | null;
      adjustedBenchmarkInr: number | null;
      diffInr: number | null;
      multiple: number | null;
      note: string;
    };
  }>) ?? [];

  const chartData = auditedItems
    .filter((i) => i.cghsMatch.matchStatus === 'matched' && i.cghsMatch.adjustedBenchmarkInr !== null)
    .map((i) => ({
      name: i.description.slice(0, 22),
      Quoted: i.totalAmountInr,
      'CGHS Ref': i.cghsMatch.adjustedBenchmarkInr,
    }));

  const questions =
    language === 'hi'
      ? (analysis.billingDeskQuestionsHi as string[]) ?? []
      : (analysis.billingDeskQuestionsEn as string[]) ?? [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-slate-500">Total Quoted</p>
          <p className="text-base font-bold text-slate-900">
            ₹{summary.totalQuotedInr.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
          <p className="text-teal-800">Matched CGHS Ref</p>
          <p className="text-base font-bold text-teal-900">
            ₹{summary.matchedBenchmarkSubtotalInr.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-slate-500">Unmatched Items</p>
          <p className="text-base font-bold text-slate-900">{summary.unmatchedItemsCount}</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 p-3">
          <p className="text-red-800">NPPA Legal Flags</p>
          <p className="text-base font-bold text-red-900">{summary.nppaFlagsCount}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-amber-800">Bundled Warnings</p>
          <p className="text-base font-bold text-amber-900">{summary.cghsBundledWarningsCount}</p>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
        {String(analysis.applicabilityBanner)}
      </div>

      {chartData.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm h-52 print:hidden">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical" margin={{ left: 20, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
              <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`} />
              <Legend />
              <Bar dataKey="Quoted" fill="#0F172A" />
              <Bar dataKey="CGHS Ref" fill="#0D9488" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Line-by-Line Audit */}
      <div className="space-y-2.5">
        {auditedItems.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-sm text-slate-900">{item.description}</span>
              <span className="font-bold text-sm text-slate-900">
                ₹{item.totalAmountInr.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {item.nppaCheck.status !== 'no_match' && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    item.nppaCheck.status === 'exceeds_excl_gst_check_invoice'
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" />
                  NPPA CAP CHECK: {item.nppaCheck.ceilingRangeText}
                </span>
              )}

              {item.bundledRuleFlag.flagged && (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                  CGHS BUNDLED RULE
                </span>
              )}

              {item.cghsMatch.matchStatus === 'matched' ? (
                <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                  {item.cghsMatch.diffInr !== null && item.cghsMatch.diffInr > 0
                    ? `+₹${item.cghsMatch.diffInr.toLocaleString('en-IN')} · ${item.cghsMatch.multiple}× CGHS ref`
                    : `${item.cghsMatch.multiple}× CGHS ref`}
                </span>
              ) : (
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  NO BENCHMARK MATCH
                </span>
              )}
            </div>

            {item.nppaCheck.advice && (
              <p className="text-red-800 font-medium">
                {item.nppaCheck.advice} ({item.nppaCheck.orderReference})
              </p>
            )}
            {item.bundledRuleFlag.reason && (
              <p className="text-amber-900">{item.bundledRuleFlag.reason}</p>
            )}
            <p className="text-slate-600">{item.cghsMatch.note}</p>
          </div>
        ))}
      </div>

      {/* Billing Desk Questions */}
      <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-5 space-y-2 text-xs">
        <h3 className="text-sm font-bold text-teal-950">Questions to Ask the Billing Desk</h3>
        <ul className="list-disc pl-4 text-teal-900 space-y-1">
          {questions.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
