import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  FileText,
  HeartHandshake,
  Loader2,
  Pill,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UtensilsCrossed,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { ApiError, apiFetch } from '../../lib/api';

interface DocumentListItem {
  id: string;
  doc_type: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  is_demo_sample: boolean;
  ocr_status: string;
  ai_mode: string | null;
  created_at: string;
}

interface PrescriptionItem {
  id: string;
  itemType: string;
  name: string | null;
  strength?: string | null;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  instructions?: string | null;
}

interface LabMetricItem {
  id: string;
  testName: string | null;
  observedValue: string | null;
  unit?: string | null;
  refRange?: string | null;
  flag: 'normal' | 'low' | 'high' | 'unknown';
}

interface ExtractedAnalysis {
  patientName?: string | null;
  doctorName?: string | null;
  labName?: string | null;
  prescriptionDate?: string | null;
  reportDate?: string | null;
  reportedDiagnosis?: string | null;
  prescriptionItems?: PrescriptionItem[];
  labMetrics?: LabMetricItem[];
  summaryEn?: string | null;
  summaryHi?: string | null;
  precautionsEn?: string[];
  precautionsHi?: string[];
  dietaryParhezEn?: string[];
  dietaryParhezHi?: string[];
  questionsForDoctorEn?: string[];
  questionsForDoctorHi?: string[];
  extractionMeta?: {
    status?: string;
    safeMessage?: string;
  };
}

interface AnalyzedDocument extends DocumentListItem {
  extracted_json: ExtractedAnalysis | null;
}

export function ReportAnalyzerPage() {
  const { isAuthenticated } = useAuth();
  const { language } = useI18n();

  const [docType, setDocType] = useState<'lab_report' | 'prescription'>('lab_report');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [hasAiConsent, setHasAiConsent] = useState<boolean | null>(null);
  const [consentBusy, setConsentBusy] = useState(false);

  const [busyStep, setBusyStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summaryLang, setSummaryLang] = useState<'en' | 'hi'>(language === 'hi' ? 'hi' : 'en');

  const [history, setHistory] = useState<DocumentListItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [activeDoc, setActiveDoc] = useState<AnalyzedDocument | null>(null);

  const loadConsentAndHistory = async () => {
    if (!isAuthenticated) return;
    setLoadingHistory(true);
    try {
      const [consentRes, docsRes] = await Promise.all([
        apiFetch<{ consents: Array<{ purpose: string; granted: boolean }> }>('/api/privacy/consents'),
        apiFetch<{ documents: DocumentListItem[] }>('/api/documents'),
      ]);
      const docAnalysis = consentRes.consents.find((c) => c.purpose === 'document_analysis');
      setHasAiConsent(Boolean(docAnalysis?.granted));

      const realReports = docsRes.documents.filter(
        (d) => !d.is_demo_sample && (d.doc_type === 'lab_report' || d.doc_type === 'prescription')
      );
      setHistory(realReports);
      if (realReports.length > 0 && !activeDoc) {
        void openDocument(realReports[0].id);
      }
    } catch {
      // ignore initial error; handled cleanly in UI
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    void loadConsentAndHistory();
  }, [isAuthenticated]);

  const openDocument = async (id: string) => {
    setError(null);
    try {
      const res = await apiFetch<{ document: AnalyzedDocument }>(`/api/documents/${id}`);
      setActiveDoc(res.document);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load report details.');
    }
  };

  const handleGrantConsent = async () => {
    setConsentBusy(true);
    setError(null);
    try {
      await apiFetch('/api/privacy/consents', {
        method: 'PATCH',
        body: JSON.stringify({ purpose: 'document_analysis', granted: true }),
      });
      setHasAiConsent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save consent.');
    } finally {
      setConsentBusy(false);
    }
  };

  const handleUploadAndAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || busyStep) return;

    setError(null);
    setBusyStep('Uploading document privately...');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('docType', docType);
      formData.append('language', summaryLang);

      const uploadResp = await fetch('/api/documents/upload', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const uploadJson = await uploadResp.json();
      if (!uploadResp.ok) {
        throw new Error(uploadJson.message || uploadJson.error || 'Upload failed.');
      }

      const uploadedId = uploadJson.document.id as string;
      setBusyStep('Analyzing report with Gemini AI...');

      const analyzeRes = await apiFetch<{
        document: AnalyzedDocument;
        extractionStatus: string;
        aiError: string | null;
      }>(`/api/documents/${uploadedId}/analyze`, {
        method: 'POST',
      });

      setActiveDoc(analyzeRes.document);
      setSelectedFile(null);
      if (analyzeRes.aiError) {
        setError(analyzeRes.aiError);
      }

      const docsRes = await apiFetch<{ documents: DocumentListItem[] }>('/api/documents');
      setHistory(
        docsRes.documents.filter(
          (d) => !d.is_demo_sample && (d.doc_type === 'lab_report' || d.doc_type === 'prescription')
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze document.');
    } finally {
      setBusyStep(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/documents/${id}`, { method: 'DELETE' });
      setHistory((prev) => prev.filter((d) => d.id !== id));
      if (activeDoc?.id === id) setActiveDoc(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete report.');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="rounded-3xl border border-[#6ff2cd]/25 bg-[#052623] p-8 text-center space-y-4">
        <Sparkles className="w-8 h-8 text-[#6ff2cd] mx-auto" aria-hidden="true" />
        <h2 className="text-xl font-bold text-white">Sign in to use AI Medical Report Analyzer</h2>
        <p className="text-sm text-[#9dbbb6] max-w-md mx-auto">
          Your lab reports and prescriptions are stored privately and require your explicit AI consent before analysis.
        </p>
        <Link
          to="/login"
          className="inline-flex rounded-full bg-[#6ff2cd] px-6 py-2.5 text-sm font-semibold text-[#022a28]"
        >
          Sign In →
        </Link>
      </div>
    );
  }

  const ext = activeDoc?.extracted_json;
  const summaryText = summaryLang === 'hi' ? ext?.summaryHi || ext?.summaryEn : ext?.summaryEn || ext?.summaryHi;
  const precautions =
    summaryLang === 'hi'
      ? ext?.precautionsHi?.length
        ? ext.precautionsHi
        : ext?.precautionsEn ?? []
      : ext?.precautionsEn?.length
      ? ext.precautionsEn
      : ext?.precautionsHi ?? [];
  const parhez =
    summaryLang === 'hi'
      ? ext?.dietaryParhezHi?.length
        ? ext.dietaryParhezHi
        : ext?.dietaryParhezEn ?? []
      : ext?.dietaryParhezEn?.length
      ? ext.dietaryParhezEn
      : ext?.dietaryParhezHi ?? [];
  const doctorQuestions =
    summaryLang === 'hi'
      ? ext?.questionsForDoctorHi?.length
        ? ext.questionsForDoctorHi
        : ext?.questionsForDoctorEn ?? []
      : ext?.questionsForDoctorEn?.length
      ? ext.questionsForDoctorEn
      : ext?.questionsForDoctorHi ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6ff2cd]/30 bg-[#052623] px-3 py-1 text-[11px] font-semibold text-[#6ff2cd] mb-2">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            REAL-TIME AI ANALYZER
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            AI Medical Report &amp; Prescription Analyzer
          </h1>
          <p className="text-sm text-[#9dbbb6] mt-1">
            Upload your real lab report or doctor prescription to get a clear summary, prescribed medicines, and care/parhez guidance.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-[#6ff2cd]/25 bg-[#021917] p-1">
          <button
            type="button"
            onClick={() => setSummaryLang('en')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              summaryLang === 'en' ? 'bg-[#6ff2cd] text-[#022a28]' : 'text-[#9dbbb6] hover:text-white'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setSummaryLang('hi')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              summaryLang === 'hi' ? 'bg-[#6ff2cd] text-[#022a28]' : 'text-[#9dbbb6] hover:text-white'
            }`}
          >
            हिंदी / Hinglish
          </button>
        </div>
      </div>

      {/* Non-diagnostic Safety Banner */}
      <div className="rounded-2xl border border-[#ffb454]/30 bg-[#ffb454]/10 px-4 py-3 flex items-start gap-3 text-xs text-[#ffd498]">
        <AlertTriangle className="w-4 h-4 text-[#ffb454] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          SehatRoute summarizes only what is written on your uploaded document and shares general care/parhez points. It does not diagnose diseases or prescribe medicines—always confirm changes with your doctor.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-500/40 bg-red-950/50 px-4 py-3 text-xs font-medium text-red-200"
        >
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Upload + Consent + History */}
        <div className="lg:col-span-4 space-y-5">
          {/* Explicit AI Consent Check */}
          {hasAiConsent === false && (
            <div className="rounded-2xl border border-[#ffb454]/40 bg-[#052623] p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#ffb454]">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-bold">Explicit AI Consent Required</h2>
              </div>
              <p className="text-xs text-[#cde7e3] leading-relaxed">
                To analyze your uploaded report or prescription in real time using Google Gemini AI, please opt in to <code className="text-[#6ff2cd]">document_analysis</code> consent.
              </p>
              <button
                type="button"
                disabled={consentBusy}
                onClick={() => void handleGrantConsent()}
                className="w-full rounded-full bg-[#6ff2cd] py-2 px-4 text-xs font-semibold text-[#022a28] hover:brightness-95 disabled:opacity-60"
              >
                {consentBusy ? 'Saving Consent...' : 'Grant AI Analysis Consent'}
              </button>
            </div>
          )}

          {/* Upload Form */}
          <form
            onSubmit={(e) => void handleUploadAndAnalyze(e)}
            className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623]/90 p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#6ff2cd]" aria-hidden="true" />
              <span>Upload Real Document</span>
            </h2>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDocType('lab_report')}
                className={`rounded-xl border py-2 px-3 text-xs font-semibold transition-colors ${
                  docType === 'lab_report'
                    ? 'bg-[#6ff2cd] border-[#6ff2cd] text-[#022a28]'
                    : 'border-[#6ff2cd]/25 bg-[#031f1d] text-[#cde7e3]'
                }`}
              >
                Lab Report
              </button>
              <button
                type="button"
                onClick={() => setDocType('prescription')}
                className={`rounded-xl border py-2 px-3 text-xs font-semibold transition-colors ${
                  docType === 'prescription'
                    ? 'bg-[#6ff2cd] border-[#6ff2cd] text-[#022a28]'
                    : 'border-[#6ff2cd]/25 bg-[#031f1d] text-[#cde7e3]'
                }`}
              >
                Prescription
              </button>
            </div>

            <label className="block rounded-2xl border border-dashed border-[#6ff2cd]/35 bg-[#031f1d]/80 p-5 text-center cursor-pointer hover:border-[#6ff2cd] transition-colors">
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
              <FileText className="w-7 h-7 text-[#6ff2cd] mx-auto mb-2" aria-hidden="true" />
              <p className="text-xs font-semibold text-white">
                {selectedFile ? selectedFile.name : 'Choose JPG, PNG, WebP, or PDF (max 10 MB)'}
              </p>
              <p className="text-[11px] text-[#7aa8a0] mt-1">
                Stored privately on server. No demo files.
              </p>
            </label>

            <button
              type="submit"
              disabled={!selectedFile || Boolean(busyStep) || hasAiConsent === false}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#6ff2cd] py-2.5 px-5 text-sm font-semibold text-[#022a28] hover:brightness-95 disabled:opacity-50"
            >
              {busyStep ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{busyStep}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Analyze Report Now</span>
                </>
              )}
            </button>
          </form>

          {/* Past Uploaded Reports */}
          <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623]/90 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Your Analyzed Reports</h3>
            {loadingHistory ? (
              <div className="h-16 rounded-xl bg-[#031f1d] animate-pulse" />
            ) : history.length === 0 ? (
              <p className="text-xs text-[#7aa8a0]">
                No reports uploaded yet. Upload a lab report or prescription above to begin.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition-colors ${
                      activeDoc?.id === item.id
                        ? 'border-[#6ff2cd] bg-[#07332f]'
                        : 'border-[#6ff2cd]/15 bg-[#031f1d] hover:border-[#6ff2cd]/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void openDocument(item.id)}
                      className="text-left min-w-0 flex-1"
                    >
                      <p className="text-xs font-semibold text-white truncate">
                        {item.original_filename}
                      </p>
                      <p className="text-[10px] text-[#9dbbb6] mt-0.5 uppercase">
                        {item.doc_type.replace('_', ' ')} • {item.ocr_status.replace('_', ' ')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      aria-label={`Delete ${item.original_filename}`}
                      className="p-1.5 rounded-lg text-[#7aa8a0] hover:text-red-400 hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Structured AI Summary Output */}
        <div className="lg:col-span-8">
          {!activeDoc ? (
            <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623]/70 p-10 text-center space-y-3">
              <FileCheck2 className="w-10 h-10 text-[#6ff2cd] mx-auto" aria-hidden="true" />
              <h2 className="text-lg font-bold text-white">Ready to Analyze Your Report</h2>
              <p className="text-sm text-[#9dbbb6] max-w-md mx-auto">
                Upload a real lab report or prescription on the left. AI will extract what condition is noted, prescribed medicines or test values, and what precautions &amp; parhez to follow.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Summary Header Card */}
              <div className="rounded-3xl border border-[#6ff2cd]/25 bg-[#052623]/95 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#6ff2cd]">
                      {activeDoc.doc_type === 'prescription' ? 'Prescription Summary' : 'Lab Report Summary'}
                    </p>
                    <h2 className="text-xl font-bold text-white mt-0.5">
                      {activeDoc.original_filename}
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6ff2cd]/30 bg-[#031f1d] px-3 py-1 text-xs font-semibold text-[#6ff2cd]">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {activeDoc.ocr_status.replace('_', ' ')}
                  </span>
                </div>

                {/* Condition / Diagnosis Written on Report */}
                <div className="rounded-2xl border border-[#6ff2cd]/20 bg-[#031f1d] p-4 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7aa8a0]">
                    Condition / Impression Noted in Document
                  </p>
                  <p className="text-sm font-semibold text-white">
                    {ext?.reportedDiagnosis || 'Not explicitly stated in the uploaded document.'}
                  </p>
                  {(ext?.doctorName || ext?.labName) && (
                    <p className="text-xs text-[#9dbbb6]">
                      {ext.doctorName ? `Doctor: ${ext.doctorName}` : `Lab: ${ext.labName}`}
                      {(ext.prescriptionDate || ext.reportDate) &&
                        ` • Date: ${ext.prescriptionDate || ext.reportDate}`}
                    </p>
                  )}
                </div>

                {/* Plain-Language Summary */}
                {summaryText ? (
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-[#6ff2cd]">
                      {summaryLang === 'hi' ? 'सरल सारांश (Simple Summary)' : 'Simple Summary'}
                    </h3>
                    <p className="text-sm text-[#e9fbf6] leading-relaxed">{summaryText}</p>
                  </div>
                ) : ext?.extractionMeta?.safeMessage ? (
                  <p className="text-sm text-[#ffb454]">{ext.extractionMeta.safeMessage}</p>
                ) : null}
              </div>

              {/* Prescribed Items OR Lab Metrics */}
              {activeDoc.doc_type === 'prescription' && (ext?.prescriptionItems?.length ?? 0) > 0 && (
                <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623]/95 p-6 space-y-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Pill className="w-4 h-4 text-[#6ff2cd]" aria-hidden="true" />
                    <span>What the Doctor Prescribed</span>
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {ext!.prescriptionItems!.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-[#6ff2cd]/15 bg-[#031f1d] p-4 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-white">
                            {item.name || 'Unreadable item — verify with prescription'}
                          </p>
                          <span className="text-[10px] font-semibold uppercase rounded-full bg-[#07332f] text-[#6ff2cd] px-2 py-0.5">
                            {item.itemType}
                          </span>
                        </div>
                        <p className="text-xs text-[#9dbbb6]">
                          {[item.strength, item.dosage, item.frequency, item.duration]
                            .filter(Boolean)
                            .join(' • ') || 'Verify dosage/schedule on paper'}
                        </p>
                        {item.instructions && (
                          <p className="text-xs text-[#6ff2cd]">{item.instructions}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeDoc.doc_type === 'lab_report' && (ext?.labMetrics?.length ?? 0) > 0 && (
                <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623]/95 p-6 space-y-4">
                  <h3 className="text-base font-bold text-white">Extracted Lab Test Results</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="border-b border-[#6ff2cd]/15 text-[#9dbbb6]">
                        <tr>
                          <th className="py-2 pr-3">Test</th>
                          <th className="py-2 pr-3">Value</th>
                          <th className="py-2 pr-3">Ref. Range</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#6ff2cd]/10">
                        {ext!.labMetrics!.map((m) => (
                          <tr key={m.id}>
                            <td className="py-2.5 pr-3 font-medium text-white">
                              {m.testName || 'Unreadable'}
                            </td>
                            <td className="py-2.5 pr-3 text-[#e9fbf6]">
                              {m.observedValue ? `${m.observedValue} ${m.unit ?? ''}` : 'Missing'}
                            </td>
                            <td className="py-2.5 pr-3 text-[#9dbbb6]">{m.refRange || '—'}</td>
                            <td className="py-2.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                                  m.flag === 'normal'
                                    ? 'bg-[#6ff2cd]/15 text-[#6ff2cd]'
                                    : m.flag === 'high' || m.flag === 'low'
                                    ? 'bg-[#ffb454]/20 text-[#ffb454]'
                                    : 'bg-white/10 text-[#9dbbb6]'
                                }`}
                              >
                                {m.flag}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Precautions (Kya Dhyaan Me Rakhna Hai) & Parhez (Dietary Care) */}
              {(precautions.length > 0 || parhez.length > 0) && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623]/95 p-6 space-y-3">
                    <h3 className="text-sm font-bold text-[#6ff2cd] flex items-center gap-2">
                      <HeartHandshake className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {summaryLang === 'hi'
                          ? 'क्या ध्यान में रखें (Precautions)'
                          : 'What to Take Care Of'}
                      </span>
                    </h3>
                    {precautions.length > 0 ? (
                      <ul className="space-y-2 text-xs sm:text-sm text-[#e9fbf6] list-disc pl-4">
                        {precautions.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#7aa8a0]">No specific precautions listed.</p>
                    )}
                  </div>

                  <div className="rounded-3xl border border-[#ffb454]/25 bg-[#052623]/95 p-6 space-y-3">
                    <h3 className="text-sm font-bold text-[#ffb454] flex items-center gap-2">
                      <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {summaryLang === 'hi'
                          ? 'खान-पान और परहेज़ (Parhez)'
                          : 'Dietary & Lifestyle Parhez'}
                      </span>
                    </h3>
                    {parhez.length > 0 ? (
                      <ul className="space-y-2 text-xs sm:text-sm text-[#e9fbf6] list-disc pl-4">
                        {parhez.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#7aa8a0]">No specific dietary parhez listed.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Questions for Doctor */}
              {doctorQuestions.length > 0 && (
                <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623]/95 p-6 space-y-3">
                  <h3 className="text-sm font-bold text-white">
                    {summaryLang === 'hi'
                      ? 'अपने डॉक्टर से पूछने के लिए प्रश्न'
                      : 'Questions to Ask Your Doctor'}
                  </h3>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#cde7e3] list-disc pl-4">
                    {doctorQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
