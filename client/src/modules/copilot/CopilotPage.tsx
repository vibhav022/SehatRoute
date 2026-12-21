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
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { NonDiagnosticNotice } from '../../components/shared/NonDiagnosticNotice';
import { useLocationContext } from '../../contexts/LocationContext';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { useVoiceAssistant } from '../../hooks/useVoiceAssistant';
import { useI18n } from '../../i18n/I18nContext';
import { apiFetch } from '../../lib/api';
import { CopilotComparisonTable, type CopilotFacilityRow } from './CopilotComparisonTable';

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

  // Voice Assistant + Live Facility/Budget Comparison Table state
interface MatchedDoctorRow {
  id: string;
  full_name: string;
  qualification: string | null;
  specialty: string;
  facility_name: string | null;
  city: string | null;
  is_demo_synthetic: boolean;
  verification_status: string;
}

  const [comparisonRows, setComparisonRows] = useState<CopilotFacilityRow[]>([]);
  const [matchedDoctors, setMatchedDoctors] = useState<MatchedDoctorRow[]>([]);
  const [confirmedResult, setConfirmedResult] = useState<{ sessionId: string; nextRoute: string } | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [hasCompared, setHasCompared] = useState(false);
  const [includeDemo, setIncludeDemo] = useState(true);
  const [voiceSessionActive, setVoiceSessionActive] = useState(false);
  const voiceSessionRef = useRef(false);
  voiceSessionRef.current = voiceSessionActive;
  const location = useLocation();
  const handleSendRef = useRef<(customText?: string, inputMethod?: 'text' | 'voice') => Promise<void>>();

  const speechLang = language === 'hi' ? 'hi-IN' : 'en-IN';
  const assistantVoice = useVoiceAssistant({ lang: speechLang });

  const voice = useSpeechRecognition({
    lang: speechLang,
    onFinalTranscript: (text) => {
      const cleaned = text.trim();
      if (cleaned) {
        void handleSendRef.current?.(cleaned, 'voice');
      }
    },
  });

  const fetchComparisonTable = useCallback(
    async (opts: {
      city?: string;
      specialty?: string;
      serviceIds?: string[];
      budget?: string;
      demo?: boolean;
    }) => {
      setComparisonLoading(true);
      setHasCompared(true);
      try {
        const params = new URLSearchParams({
          city: opts.city || loc.city || 'Indore',
          includeDemo: String(opts.demo ?? includeDemo),
          limit: '6',
        });
        if (loc.lat != null && loc.lng != null) {
          params.set('lat', String(loc.lat));
          params.set('lng', String(loc.lng));
        }
        if (opts.specialty) params.set('specialty', opts.specialty);
        if (opts.serviceIds?.length) params.set('serviceIds', opts.serviceIds.join(','));
        if (opts.budget && Number(opts.budget) > 0) params.set('budgetMaxInr', opts.budget);

        const [facRes, docRes] = await Promise.allSettled([
          apiFetch<{ facilities: CopilotFacilityRow[] }>(
            `/api/facilities/search?${params.toString()}`
          ),
          apiFetch<{ doctors: MatchedDoctorRow[] }>(
            `/api/doctors/search?${new URLSearchParams({
              city: opts.city || loc.city || 'Indore',
              ...(opts.specialty ? { specialty: opts.specialty } : {}),
              includeDemo: String(opts.demo ?? includeDemo),
            }).toString()}`
          ),
        ]);
        setComparisonRows(facRes.status === 'fulfilled' ? (facRes.value.facilities ?? []) : []);
        setMatchedDoctors(docRes.status === 'fulfilled' ? (docRes.value.doctors ?? []) : []);
      } catch {
        setComparisonRows([]);
        setMatchedDoctors([]);
      } finally {
        setComparisonLoading(false);
      }
    },
    [includeDemo, loc.city, loc.lat, loc.lng]
  );

  const handleStartVoiceAssistant = () => {
    setVoiceSessionActive(true);
    voiceSessionRef.current = true;

    const greeting =
      language === 'hi'
        ? 'नमस्ते! मैं आपकी SehatRoute केयर असिस्टेंट हूँ। बताइए आपको क्या परेशानी हो रही है, और आपका शहर या बजट क्या है?'
        : "Hi! I'm your SehatRoute Care Assistant. Tell me what happened or what health concern you're facing, along with your city or budget if you have one.";

    setTurns((prev) => {
      if (prev.length > 0) return prev;
      return [{ id: `greet-${Date.now()}`, role: 'assistant', text: greeting }];
    });

    assistantVoice.speak(greeting, () => {
      if (voiceSessionRef.current && voice.isSupported && !voice.isListening) {
        voice.start();
      }
    });
  };

  const handleStopVoiceAssistant = () => {
    setVoiceSessionActive(false);
    voiceSessionRef.current = false;
    voice.stop();
    assistantVoice.stopSpeaking();
  };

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
        const msg = language === 'hi' ? res.emergency!.messageHi : res.emergency!.messageEn;
        setTurns((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            aiMode: 'emergency_rule',
            text: msg,
          },
        ]);
        assistantVoice.speak(msg);
        return;
      }

      setEmergency(null);
      if (res.extraction) {
        const replyText = res.extraction.guidanceReply;
        const isConversationalGreeting =
          res.extraction.intent === 'general_info' ||
          !res.extraction.extractedConditionOrSymptom.trim() ||
          res.extraction.suggestedSpecialties.length === 0;

        setTurns((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            aiMode: res.aiMode,
            text: replyText,
          },
        ]);

        if (isConversationalGreeting) {
          assistantVoice.speak(replyText, () => {
            if (inputMethod === 'voice' && voice.isSupported && !voice.isListening) {
              voice.start();
            }
          });
          return;
        }

        setConditionType(res.extraction.conditionType);
        setConditionText(res.extraction.extractedConditionOrSymptom);
        setSpecialties(res.extraction.suggestedSpecialties);
        setFollowUps(res.extraction.followUpQuestions);
        setMatchedServices(res.matchedServices);
        setSelectedServiceIds(res.matchedServices.map((s) => s.id));

        // Extract budget if user mentioned one (e.g. "budget 25000", "under ₹15,000")
        const budgetMatch = text.match(/(?:budget|under|below|max|₹|rs\.?)\s*(\d[\d,]{2,7})/i);
        const extractedBudget = budgetMatch ? budgetMatch[1].replace(/,/g, '') : budgetMaxInr;
        if (extractedBudget && extractedBudget !== budgetMaxInr) {
          setBudgetMaxInr(extractedBudget);
        }

        const targetCity = res.extraction.mentionedCityOrArea || loc.city || 'Indore';
        const hasBudget = Boolean(extractedBudget && Number(extractedBudget) > 0);
        const followUpPrompt = !hasBudget
          ? language === 'hi'
            ? `${replyText} मैंने ${targetCity} के लिए विकल्प नीचे तालिका में दिखाए हैं। अगर आपका कोई बजट या आयुष्मान/बीमा प्राथमिकता है तो बताएं, मैं उसी अनुसार फ़िल्टर कर दूंगी।`
            : `${replyText} I've built your comparison table for ${targetCity} below. Do you have a specific budget ceiling or Ayushman/insurance preference so I can narrow it down further?`
          : `${replyText} I've updated your hospital, doctor, and budget comparison table for ${targetCity} below.`;

        // Replace last assistant turn text with the conversational follow-up if needed
        setTurns((prev) =>
          prev.map((turn, idx) =>
            idx === prev.length - 1 ? { ...turn, text: followUpPrompt } : turn
          )
        );

        assistantVoice.speak(followUpPrompt, () => {
          if (voiceSessionRef.current && voice.isSupported && !voice.isListening) {
            voice.start();
          }
        });
        void fetchComparisonTable({
          city: targetCity,
          specialty: res.extraction.suggestedSpecialties[0],
          serviceIds: res.matchedServices.map((s) => s.id),
          budget: extractedBudget,
        });
      }
    } catch (err) {
      setError((err as Error).message || 'Unable to process copilot request');
    } finally {
      setSending(false);
    }
  };

  handleSendRef.current = handleSend;

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('q');
    if (q && turns.length === 0) {
      void handleSend(q, 'text');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      setConfirmedResult({ sessionId: res.confirmedSessionId, nextRoute: res.nextRoute });
      await fetchComparisonTable({
        city: loc.city || 'Indore',
        specialty: specialties[0],
        serviceIds: selectedServiceIds,
        budget: budgetMaxInr,
        demo: includeDemo,
      });
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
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

      {/* Interactive Human-Like Voice Assistant Stage */}
      <div className="rounded-2xl border border-portal-border bg-portal-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              if (voiceSessionActive || voice.isListening) {
                handleStopVoiceAssistant();
              } else {
                handleStartVoiceAssistant();
              }
            }}
            className={`relative inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full font-semibold transition-colors ${
              voice.isListening
                ? 'bg-red-500 text-white'
                : voiceSessionActive || assistantVoice.isSpeaking
                ? 'bg-portal-green text-portal-bg'
                : 'bg-portal-lime text-portal-bg hover:brightness-95'
            }`}
            aria-label={voiceSessionActive ? 'Stop Voice Assistant' : 'Start Voice Assistant'}
          >
            {voice.isListening ? (
              <MicOff className="w-6 h-6" aria-hidden="true" />
            ) : (
              <Mic className="w-6 h-6" aria-hidden="true" />
            )}
          </button>

          <div>
            <p className="text-sm sm:text-base font-bold text-portal-textPrimary">
              {voice.isListening
                ? 'Listening... Tell me your concern (e.g. "I have a fever in Indore")'
                : assistantVoice.isSpeaking
                ? 'SehatRoute Assistant is speaking...'
                : 'Tap to Talk with SehatRoute Voice Assistant'}
            </p>
            <p className="text-xs text-portal-textSecondary mt-0.5">
              {voice.interimText
                ? `Heard: "${voice.interimText}"`
                : "I'll greet you, ask what happened, and build a live doctor, hospital & budget comparison table."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (assistantVoice.isSpeaking) assistantVoice.stopSpeaking();
              assistantVoice.setVoiceEnabled((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-portal-border bg-portal-surface px-3.5 py-2 text-xs font-medium text-portal-textPrimary hover:border-portal-lime/50"
          >
            {assistantVoice.voiceEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-portal-lime" aria-hidden="true" />
                <span>Voice On</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-portal-textMuted" aria-hidden="true" />
                <span>Muted</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (voiceSessionActive) {
                handleStopVoiceAssistant();
              } else {
                handleStartVoiceAssistant();
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
              voiceSessionActive
                ? 'border border-red-500/40 bg-red-950/50 text-red-200 hover:bg-red-950/80'
                : 'bg-portal-lime text-portal-bg hover:brightness-95'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{voiceSessionActive ? 'Stop Voice Chat' : turns.length === 0 ? 'Greet & Start' : 'Continue Voice Chat'}</span>
          </button>
        </div>
      </div>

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
                <span>{confirming ? 'Analyzing & Matching...' : 'Confirm Care Brief & Analyze Matches'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Confirmed Care Analysis + Hospital, Doctor & Budget Comparison Table */}
      <div ref={resultsRef} className="space-y-4">
        {confirmedResult && !emergency?.isEmergency && (
          <div className="rounded-2xl border border-[#6ff2cd]/35 bg-[#052623] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#6ff2cd]">
                Care Brief Confirmed &amp; Analyzed
              </p>
              <p className="text-sm font-semibold text-white">
                {conditionText || 'Care Navigation'} • Specialties: {specialties.join(', ') || 'General Medicine'}
                {budgetMaxInr ? ` • Budget: ₹${Number(budgetMaxInr).toLocaleString('en-IN')}` : ''}
                {age70Plus ? ' • Age 70+ (Ayushman Vay Vandana eligible check)' : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(confirmedResult.nextRoute)}
              className="rounded-full border border-[#6ff2cd]/35 bg-[#031c1a] px-4 py-2 text-xs font-semibold text-[#6ff2cd] hover:border-[#6ff2cd]"
            >
              Open Map View →
            </button>
          </div>
        )}

        {hasCompared && !emergency?.isEmergency && (
          <>
            <CopilotComparisonTable
              rows={comparisonRows}
              loading={comparisonLoading}
              city={loc.city || 'Indore'}
              budgetMaxInr={budgetMaxInr}
              includeDemo={includeDemo}
              onToggleDemo={() => {
                const next = !includeDemo;
                setIncludeDemo(next);
                void fetchComparisonTable({
                  city: loc.city || 'Indore',
                  specialty: specialties[0],
                  serviceIds: selectedServiceIds,
                  budget: budgetMaxInr,
                  demo: next,
                });
              }}
              selectedServiceIds={selectedServiceIds}
            />

            <div className="rounded-2xl border border-portal-border bg-portal-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-portal-textPrimary">
                  Matching Doctors &amp; Specialists ({matchedDoctors.length})
                </h3>
                <span className="text-[11px] text-portal-textSecondary">
                  Toggle &ldquo;Include Demo Samples&rdquo; above to view sample doctor profiles if real doctors are still being verified.
                </span>
              </div>
              {matchedDoctors.length === 0 ? (
                <p className="text-xs text-portal-textSecondary">
                  No non-demo doctors matched this specialty yet in {loc.city || 'Indore'}. Enable &ldquo;Include Demo Samples&rdquo; above to preview sample doctor listings, or add verified doctors in Admin.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {matchedDoctors.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-xl border border-portal-border bg-portal-cardElevated p-4 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-portal-textPrimary">{doc.full_name}</p>
                        {doc.is_demo_synthetic && (
                          <span className="rounded-full bg-purple-950/60 border border-purple-400/30 px-2 py-0.5 text-[10px] text-purple-200">
                            DEMO
                          </span>
                        )}
                      </div>
                      <p className="text-portal-lime font-medium">{doc.specialty}</p>
                      <p className="text-portal-textSecondary">
                        {doc.qualification || 'Registered Specialist'} • {doc.facility_name || doc.city || 'Indore'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
