import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  PhoneCall,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { NonDiagnosticNotice } from '../../components/shared/NonDiagnosticNotice';
import { useLocationContext } from '../../contexts/LocationContext';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { useI18n } from '../../i18n/I18nContext';
import { apiFetch } from '../../lib/api';

interface MatchedService {
  id: string;
  code: string | null;
  cghs_code: string | null;
  standard_name: string;
  standard_name_hi: string | null;
  category: string;
  specialty: string;
}

interface LlmExtraction {
  intent: string;
  conditionType: 'symptom' | 'reported_diagnosis' | 'routine_test' | 'unspecified';
  extractedConditionOrSymptom: string;
  isDoctorDiagnosedStatement: boolean;
  mentionedCityOrArea: string | null;
  suggestedSpecialties: string[];
  searchKeywords: string[];
  followUpQuestions: string[];
  guidanceReply: string;
  safetyReminder: string;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  inputMethod?: 'text' | 'voice';
  aiMode?: 'gemini' | 'fallback' | 'emergency_rule';
  redactionNotice?: { redactedCount: number; redactionTypes: string[] } | null;
}

interface EmergencyInfo {
  isEmergency: boolean;
  category: string | null;
  matchedTerms: string[];
  messageEn: string;
  messageHi: string;
  helpline: '112';
}

const EXAMPLE_CHIPS = [
  {
    label: 'Hinglish Diagnosis (Indore)',
    text: 'Doctor ne mujhe gallstones diagnose kiya hai. Main Indore mein hoon. Hospitals aur estimated budget batao.',
  },
  {
    label: 'Knee Symptom',
    text: 'Having knee pain while climbing stairs for 2 months in Indore.',
  },
  {
    label: 'Hindi Lab/USG',
    text: 'मुझे CBC और पेट का अल्ट्रासाउंड करवाना है, कितना खर्च आएगा?',
  },
  {
    label: 'Emergency Red-Flag Test',
    text: 'Severe chest pain and breathing trouble',
  },
];

export function CopilotPage() {
  const { t, language } = useI18n();
  const loc = useLocationContext();
  const navigate = useNavigate();

  const [servicesCount, setServicesCount] = useState<number | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Location popover state
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [cityInput, setCityInput] = useState(loc.city || 'Indore');
  const [areaInput, setAreaInput] = useState(loc.area ?? '');
  const [pinInput, setPinInput] = useState(loc.pincode ?? '');

  // Structured Care Brief state (editable right column)
  const [emergency, setEmergency] = useState<EmergencyInfo | null>(null);
  const [conditionType, setConditionType] = useState<LlmExtraction['conditionType']>('unspecified');
  const [conditionText, setConditionText] = useState('');
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [newSpecialty, setNewSpecialty] = useState('');
  const [matchedServices, setMatchedServices] = useState<MatchedService[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [followUps, setFollowUps] = useState<string[]>([]);

  // Follow-up Preferences
  const [budgetMaxInr, setBudgetMaxInr] = useState('');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(10);
  const [schemePref, setSchemePref] = useState<'any' | 'pmjay' | 'cghs' | 'private_insurance' | 'self_pay'>('any');
  const [age70Plus, setAge70Plus] = useState(false);
  const [hasPrescription, setHasPrescription] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const voice = useSpeechRecognition({
    lang: language === 'hi' ? 'hi-IN' : 'en-IN',
    onFinalTranscript: (text) => {
      setDraft((prev) => (prev ? `${prev} ${text}` : text));
    },
  });

  useEffect(() => {
    apiFetch<{ services: unknown[] }>('/api/services')
      .then((res) => setServicesCount(res.services.length))
      .catch(() => setServicesCount(null));
  }, []);

  const ensureSession = async (): Promise<string> => {
    if (sessionId) return sessionId;
    const res = await apiFetch<{ session: { id: string } }>('/api/copilot/sessions', {
      method: 'POST',
      body: JSON.stringify({
        language,
        location: {
          mode: loc.mode,
          lat: loc.lat,
          lng: loc.lng,
          city: loc.city,
          area: loc.area,
          pincode: loc.pincode,
        },
      }),
    });
    setSessionId(res.session.id);
    return res.session.id;
  };

  const handleSend = async (customText?: string, inputMethod: 'text' | 'voice' = 'text') => {
    const text = (customText ?? draft).trim();
    if (!text || sending) return;

    setError(null);
    setSending(true);
    if (!customText) setDraft('');

    const userTurnId = `u-${Date.now()}`;
    setTurns((prev) => [...prev, { id: userTurnId, role: 'user', text, inputMethod }]);

    try {
      const activeSessionId = await ensureSession();
      const res = await apiFetch<{
        sessionId: string;
        emergencyFlagged: boolean;
        emergency?: EmergencyInfo;
        aiMode: 'gemini' | 'fallback' | 'emergency_rule';
        redactionNotice: { redactedCount: number; redactionTypes: string[] } | null;
        extraction: LlmExtraction | null;
        matchedServices: MatchedService[];
      }>('/api/copilot/messages', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: activeSessionId,
          message: text,
          inputMethod,
          language,
          location: {
            mode: loc.mode,
            lat: loc.lat,
            lng: loc.lng,
            city: loc.city,
            area: loc.area,
            pincode: loc.pincode,
          },
        }),
      });

      // Attach redaction badge to the user turn if PII was scrubbed
      if (res.redactionNotice) {
        setTurns((prev) =>
          prev.map((turn) =>
            turn.id === userTurnId ? { ...turn, redactionNotice: res.redactionNotice } : turn
          )
        );
      }

      if (res.emergencyFlagged && res.emergency) {
        setEmergency(res.emergency);
        setTurns((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            aiMode: 'emergency_rule',
            text: language === 'hi' ? res.emergency!.messageHi : res.emergency!.messageEn,
          },
        ]);
        return;
      }

      setEmergency(null);
      if (res.extraction) {
        setConditionType(res.extraction.conditionType);
        setConditionText(res.extraction.extractedConditionOrSymptom);
        setSpecialties(res.extraction.suggestedSpecialties);
        setFollowUps(res.extraction.followUpQuestions);
        setMatchedServices(res.matchedServices);
        setSelectedServiceIds(res.matchedServices.map((s) => s.id));

        setTurns((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            aiMode: res.aiMode,
            text: res.extraction!.guidanceReply,
          },
        ]);
      }
    } catch (err) {
      setError((err as Error).message || 'Unable to process copilot request');
    } finally {
      setSending(false);
    }
  };

  const handleSaveManualLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    loc.setManualLocation({ city: cityInput, area: areaInput, pincode: pinInput });
    setLocModalOpen(false);
    if (sessionId) {
      await apiFetch('/api/copilot/location', {
        method: 'POST',
        body: JSON.stringify({
          sessionId,
          location: {
            mode: 'manual',
            city: cityInput,
            area: areaInput || null,
            pincode: pinInput || null,
          },
        }),
      }).catch(() => undefined);
    }
  };

  const handleConfirm = async () => {
    if (!sessionId || !conditionText.trim() || specialties.length === 0) return;
    setConfirming(true);
    setError(null);
    try {
      const res = await apiFetch<{ confirmedSessionId: string; nextRoute: string }>(
        '/api/copilot/confirm',
        {
          method: 'POST',
          body: JSON.stringify({
            sessionId,
            conditionType,
            reportedConditionOrSymptom: conditionText.trim(),
            suggestedSpecialties: specialties,
            matchedServiceIds: selectedServiceIds,
            location: {
              mode: loc.mode,
              lat: loc.lat,
              lng: loc.lng,
              city: loc.city || null,
              area: loc.area || null,
              pincode: loc.pincode || null,
            },
            preferences: {
              budgetMaxInr: budgetMaxInr ? Number(budgetMaxInr) : null,
              maxDistanceKm,
              schemePreference: schemePref,
              hasExistingPrescription: hasPrescription,
              urgency: 'soon',
              age70Plus,
            },
          }),
        }
      );
      navigate(res.nextRoute);
    } catch (err) {
      setError((err as Error).message || 'Unable to confirm care brief');
    } finally {
      setConfirming(false);
    }
  };

  const conditionBadgeLabel =
    conditionType === 'reported_diagnosis'
      ? t.copilot.reportedDiagnosis
      : conditionType === 'routine_test'
      ? t.copilot.routineTest
      : conditionType === 'symptom'
      ? t.copilot.reportedSymptoms
      : t.copilot.unspecified;

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.copilot.title}</h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{t.copilot.subtitle}</p>
        </div>
        {servicesCount !== null && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {servicesCount} Services Loaded
          </span>
        )}
      </div>

      <NonDiagnosticNotice />

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {/* 2-Column Care Journey Workspace */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Speak or Type Intake */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col min-h-[540px]">
          {/* Location Permission Bar */}
          <div className="border-b border-slate-100 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 rounded-t-2xl">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span>
                <strong>{t.common.location}:</strong> {loc.label}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loc.requestBrowserLocation}
                disabled={loc.isDetecting}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
              >
                <Navigation className="w-3 h-3" />
                {loc.isDetecting ? '...' : t.copilot.useMyLocation}
              </button>
              <button
                type="button"
                onClick={() => setLocModalOpen((prev) => !prev)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
              >
                {t.copilot.enterCityPin}
              </button>
            </div>
          </div>

          {loc.gpsError && (
            <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-[11px] text-amber-900">
              {loc.gpsError}
            </div>
          )}

          {locModalOpen && (
            <form
              onSubmit={(e) => void handleSaveManualLocation(e)}
              className="border-b border-slate-200 bg-canvas p-3 grid sm:grid-cols-4 gap-2"
            >
              <input
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="City (e.g. Indore)"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                value={areaInput}
                onChange={(e) => setAreaInput(e.target.value)}
                placeholder="Area (optional)"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="PIN (optional)"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Save Location
              </button>
            </form>
          )}

          {/* Quick Example Chips */}
          <div className="px-4 pt-3 pb-2 border-b border-slate-100 flex flex-wrap gap-1.5">
            {EXAMPLE_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => void handleSend(chip.text, 'text')}
                className="rounded-full border border-slate-200 bg-canvas px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-500 hover:text-teal-800 transition-colors"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Conversation Transcript */}
          <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px]">
            {turns.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 text-slate-500 space-y-2">
                <Sparkles className="w-7 h-7 text-teal-600" />
                <p className="text-sm font-medium text-slate-700">
                  Ready to help you navigate care & estimate costs
                </p>
                <p className="text-xs max-w-sm">
                  Tap an example above, press the microphone to speak in English or Hindi, or type
                  your query below.
                </p>
              </div>
            ) : (
              turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col ${
                    turn.role === 'user' ? 'items-end' : 'items-start'
                  } space-y-1`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      turn.role === 'user'
                        ? 'bg-teal-600 text-white'
                        : turn.aiMode === 'emergency_rule'
                        ? 'bg-red-50 border border-red-200 text-red-900 font-medium'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    <p>{turn.text}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 px-1">
                    {turn.inputMethod && (
                      <span className="uppercase font-semibold">{turn.inputMethod}</span>
                    )}
                    {turn.aiMode && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                        {turn.aiMode === 'gemini'
                          ? 'Gemini Structured AI'
                          : turn.aiMode === 'emergency_rule'
                          ? 'Emergency Safety Rule'
                          : 'Local Rule Fallback'}
                      </span>
                    )}
                    {turn.redactionNotice && (
                      <span className="inline-flex items-center gap-1 rounded bg-teal-50 px-1.5 py-0.5 font-medium text-teal-800">
                        <ShieldCheck className="w-3 h-3" />
                        {turn.redactionNotice.redactedCount} PII item(s) scrubbed before AI
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Sticky Composer */}
          <div className="border-t border-slate-200 p-3 space-y-2 bg-white rounded-b-2xl">
            {voice.isListening && (
              <div className="flex items-center gap-2 text-xs text-teal-700 font-medium px-1">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                <span>Listening ({language === 'hi' ? 'hi-IN' : 'en-IN'})...</span>
                {voice.interimText && <span className="italic text-slate-500">{voice.interimText}</span>}
              </div>
            )}
            {voice.error && <p className="text-[11px] text-amber-700 px-1">{voice.error}</p>}

            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={t.copilot.placeholder}
                className="flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />

              <button
                type="button"
                disabled={!voice.isSupported}
                title={
                  voice.isSupported
                    ? voice.isListening
                      ? 'Stop listening'
                      : 'Speak query'
                    : 'Voice not supported in this browser — type below'
                }
                onClick={() => (voice.isListening ? voice.stop() : voice.start())}
                className={`rounded-xl p-2.5 border transition-colors ${
                  !voice.isSupported
                    ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                    : voice.isListening
                    ? 'border-red-300 bg-red-50 text-red-700 animate-pulse'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {voice.isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              <button
                type="button"
                disabled={sending || !draft.trim()}
                onClick={() => void handleSend()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{sending ? '...' : t.copilot.send}</span>
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Live Structured Care Brief */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">{t.copilot.careBriefTitle}</h2>

          {emergency?.isEmergency ? (
            <div className="rounded-xl border-2 border-red-300 bg-red-50 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-red-900">
                    Emergency Red-Flag Detected
                  </h3>
                  <p className="text-xs text-red-800 leading-relaxed">
                    {language === 'hi' ? emergency.messageHi : emergency.messageEn}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="tel:112"
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700"
                >
                  <PhoneCall className="w-4 h-4" />
                  Call 112 Immediately
                </a>
                <Link
                  to="/app/discover?emergency=true"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-red-800 hover:bg-red-50"
                >
                  24x7 Emergency Facilities
                </Link>
              </div>
            </div>
          ) : !conditionText ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-canvas p-6 text-center text-xs text-slate-500">
              {t.copilot.careBriefEmpty}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Condition Type Badge + Editable Condition */}
              <div className="space-y-1.5">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    conditionType === 'reported_diagnosis'
                      ? 'bg-sky-50 text-sky-800 border-sky-200'
                      : conditionType === 'routine_test'
                      ? 'bg-teal-50 text-teal-800 border-teal-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {conditionBadgeLabel}
                </span>
                <input
                  value={conditionText}
                  onChange={(e) => setConditionText(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              {/* Suggested Specialties */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">
                  Suggested Departments{' '}
                  <span className="font-normal text-slate-500">
                    ({t.copilot.specialtyDisclaimer})
                  </span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {specialties.map((spec) => (
                    <span
                      key={spec}
                      className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800"
                    >
                      {spec}
                      {specialties.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSpecialties((prev) => prev.filter((item) => item !== spec))
                          }
                          aria-label={`Remove ${spec}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex gap-1.5 pt-1">
                  <input
                    value={newSpecialty}
                    onChange={(e) => setNewSpecialty(e.target.value)}
                    placeholder="Add specialty..."
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newSpecialty.trim() && !specialties.includes(newSpecialty.trim())) {
                        setSpecialties((prev) => [...prev, newSpecialty.trim()]);
                        setNewSpecialty('');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="w-3 h-3" /> Add
                  </button>
                </div>
              </div>

              {/* Matched Services from DB */}
              {matchedServices.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700">
                    Matched Services in Catalogue
                  </p>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                    {matchedServices.map((srv) => {
                      const checked = selectedServiceIds.includes(srv.id);
                      return (
                        <label
                          key={srv.id}
                          className="flex items-start gap-2 rounded-lg border border-slate-200 bg-canvas p-2 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedServiceIds((prev) => [...prev, srv.id]);
                              } else {
                                setSelectedServiceIds((prev) => prev.filter((id) => id !== srv.id));
                              }
                            }}
                            className="mt-0.5 rounded border-slate-300 text-teal-600"
                          />
                          <div>
                            <p className="font-semibold text-slate-900">
                              {language === 'hi' && srv.standard_name_hi
                                ? srv.standard_name_hi
                                : srv.standard_name}
                            </p>
                            <p className="text-[11px] text-slate-500 capitalize">
                              {srv.category} • {srv.specialty}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Follow-up Preferences Panel */}
              <div className="rounded-xl border border-slate-200 bg-canvas p-3 space-y-3 text-xs">
                <p className="font-semibold text-slate-800">Preferences & Eligibility</p>
                {followUps.length > 0 && (
                  <ul className="list-disc pl-4 text-[11px] text-slate-600 space-y-0.5">
                    {followUps.map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Max Budget (₹)</label>
                    <input
                      type="number"
                      value={budgetMaxInr}
                      onChange={(e) => setBudgetMaxInr(e.target.value)}
                      placeholder="e.g. 50000"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Travel Radius</label>
                    <select
                      value={maxDistanceKm}
                      onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value={3}>Within 3 km</option>
                      <option value={5}>Within 5 km</option>
                      <option value={10}>Within 10 km</option>
                      <option value={25}>Within 25 km</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Scheme / Payment</label>
                  <select
                    value={schemePref}
                    onChange={(e) =>
                      setSchemePref(
                        e.target.value as
                          | 'any'
                          | 'pmjay'
                          | 'cghs'
                          | 'private_insurance'
                          | 'self_pay'
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="any">Any / Compare All</option>
                    <option value="pmjay">Ayushman PM-JAY</option>
                    <option value="cghs">CGHS</option>
                    <option value="private_insurance">Private Insurance</option>
                    <option value="self_pay">Self-Pay</option>
                  </select>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={age70Plus}
                      onChange={(e) => setAge70Plus(e.target.checked)}
                    />
                    <span>Patient Age 70+</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasPrescription}
                      onChange={(e) => setHasPrescription(e.target.checked)}
                    />
                    <span>Have Prescription</span>
                  </label>
                </div>
              </div>

              <button
                type="button"
                disabled={confirming}
                onClick={() => void handleConfirm()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <span>{confirming ? 'Saving...' : t.copilot.confirmCta}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
