import {
  ArrowRight,
  Building2,
  FileCheck2,
  Globe2,
  HeartPulse,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Users,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../animations';
import { HealthMetricCard } from '../../components/patient/HealthMetricCard';
import { QuickActionsGrid } from '../../components/patient/QuickActionsGrid';
import { CareBot3D } from '../../components/shared/CareBot3D';
import { useAuth } from '../../contexts/AuthContext';
import { useLocationContext } from '../../contexts/LocationContext';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { useI18n } from '../../i18n/I18nContext';
import { apiFetch } from '../../lib/api';

interface DashboardMetrics {
  healthRecords: number;
  familyMembers: number;
}

interface CopilotMessage {
  id: string;
  role: 'assistant' | 'user' | 'emergency';
  text: string;
}

interface CareReport {
  sessionId: string;
  concernSummary: string;
  suggestedDepartments: string[];
  matchedServices: Array<{ id: string; standard_name: string; category?: string }>;
  guidanceReply: string;
  facilities: Array<{ id: string; name: string; city: string; area?: string; min_price_inr?: number | null }>;
}

type VoiceStage = 'idle' | 'asking_concern' | 'asking_details' | 'analyzing' | 'report_ready';

const COPILOT_CHIPS = [
  'Fever for 3 days',
  'Check my reports',
  'Find nearby hospital',
  'SehatRoute Global',
];

export function DashboardPage() {
  const { t, language } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const loc = useLocationContext();
  const location = useLocation();
  const rootRef = useRef<HTMLDivElement>(null);
  const chatLogRef = useRef<HTMLDivElement>(null);

  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : 'there';

  const [loading, setLoading] = useState(isAuthenticated);
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    healthRecords: 0,
    familyMembers: 0,
  });

  // Live Care Copilot + Hands-Free Voice Loop State
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [voiceStage, setVoiceStage] = useState<VoiceStage>('idle');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [report, setReport] = useState<CareReport | null>(null);

  const voiceModeRef = useRef(false);
  const voiceStageRef = useRef<VoiceStage>('idle');
  const concernRef = useRef('');
  const startMicRef = useRef<() => void>(() => {});
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const ttsFallbackTimerRef = useRef<number | null>(null);

  voiceModeRef.current = voiceMode;
  voiceStageRef.current = voiceStage;

  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hello ${firstName}! 👋\nClick the microphone for hands-free voice guidance, or type your health question below.`,
    },
  ]);

  const speakAndListen = useCallback(
    (text: string, autoListenAfter: boolean) => {
      if (ttsFallbackTimerRef.current) {
        window.clearTimeout(ttsFallbackTimerRef.current);
        ttsFallbackTimerRef.current = null;
      }

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (autoListenAfter && voiceModeRef.current) {
          setTimeout(() => startMicRef.current(), 250);
        }
        return;
      }

      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
      utter.rate = 1.0;
      utteranceRef.current = utter; // Prevent Chrome GC from dropping onend

      let handled = false;
      const finish = () => {
        if (handled) return;
        handled = true;
        if (ttsFallbackTimerRef.current) {
          window.clearTimeout(ttsFallbackTimerRef.current);
          ttsFallbackTimerRef.current = null;
        }
        utteranceRef.current = null;
        setIsSpeaking(false);
        if (autoListenAfter && voiceModeRef.current) {
          setTimeout(() => startMicRef.current(), 200);
        }
      };

      utter.onstart = () => setIsSpeaking(true);
      utter.onend = finish;
      utter.onerror = finish;

      // Chrome safety fallback in case speechSynthesis.onend never fires
      const estimatedMs = Math.min(7500, Math.max(2500, text.length * 65));
      ttsFallbackTimerRef.current = window.setTimeout(finish, estimatedMs);

      setIsSpeaking(true);
      window.speechSynthesis.speak(utter);
    },
    [language]
  );

  const ensureSession = useCallback(async (): Promise<string> => {
    if (sessionId) return sessionId;
    const res = await apiFetch<{ session: { id: string } }>('/api/copilot/sessions', {
      method: 'POST',
      body: JSON.stringify({
        language,
        location: { mode: loc.mode, lat: loc.lat, lng: loc.lng, city: loc.city },
      }),
    });
    setSessionId(res.session.id);
    return res.session.id;
  }, [sessionId, language, loc.mode, loc.lat, loc.lng, loc.city]);

  const buildReportFromCopilot = useCallback(
    async (fullInput: string, speakReport: boolean) => {
      setBusy(true);
      setVoiceStage('analyzing');
      try {
        const sid = await ensureSession();
        const res = await apiFetch<{
          emergencyFlagged: boolean;
          emergency?: { messageEn: string; messageHi: string };
          extraction?: {
            guidanceReply: string;
            suggestedDepartments?: string[];
            matchedServices?: Array<{ id: string; standard_name: string; category?: string }>;
          };
        }>('/api/copilot/messages', {
          method: 'POST',
          body: JSON.stringify({
            sessionId: sid,
            message: fullInput,
            inputMethod: speakReport ? 'voice' : 'text',
            language,
            location: { mode: loc.mode, lat: loc.lat, lng: loc.lng, city: loc.city },
          }),
        });

        if (res.emergencyFlagged && res.emergency) {
          const emMsg = language === 'hi' ? res.emergency.messageHi : res.emergency.messageEn;
          setMessages((prev) => [...prev, { id: `e-${Date.now()}`, role: 'emergency', text: emMsg }]);
          setVoiceMode(false);
          setVoiceStage('idle');
          if (speakReport) speakAndListen(emMsg, false);
          return;
        }

        const depts = res.extraction?.suggestedDepartments ?? ['General Medicine'];
        const matched = res.extraction?.matchedServices ?? [];
        const reply = res.extraction?.guidanceReply ?? 'I have structured your care requirements.';

        // Fetch matching real facilities
        const facParams = new URLSearchParams({
          city: loc.city || 'Indore',
          limit: '3',
        });
        if (depts[0]) facParams.set('specialty', depts[0]);

        let facilities: CareReport['facilities'] = [];
        try {
          const facRes = await apiFetch<{ facilities?: CareReport['facilities'] }>(
            `/api/facilities/search?${facParams.toString()}`
          );
          facilities = facRes.facilities ?? [];
        } catch {
          facilities = [];
        }

        const generated: CareReport = {
          sessionId: sid,
          concernSummary: fullInput,
          suggestedDepartments: depts,
          matchedServices: matched.slice(0, 4),
          guidanceReply: reply,
          facilities,
        };
        setReport(generated);
        setVoiceStage('report_ready');
        setVoiceMode(false);

        const reportSpeech =
          language === 'hi'
            ? `मैंने आपकी जानकारी का विश्लेषण कर रिपोर्ट तैयार कर दी है। सुझाया गया विभाग ${depts[0]} है। आप नीचे अपनी रिपोर्ट और नजदीकी अस्पताल देख सकते हैं।`
            : `I have analyzed your answers and created your Care Report. The suggested department is ${depts[0]}. You can review the report and hospital options right below.`;

        setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: reply }]);
        if (speakReport) speakAndListen(reportSpeech, false);
      } catch {
        const offlineMsg =
          'Care Copilot is currently offline. Please ensure the backend server is running, or call 112 in an emergency.';
        setMessages((prev) => [...prev, { id: `err-${Date.now()}`, role: 'assistant', text: offlineMsg }]);
        setVoiceMode(false);
        setVoiceStage('idle');
      } finally {
        setBusy(false);
      }
    },
    [ensureSession, language, loc.mode, loc.lat, loc.lng, loc.city, speakAndListen]
  );

  const handleVoiceTranscript = useCallback(
    async (spokenText: string) => {
      const clean = spokenText.trim();
      if (!clean) return;

      setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);

      if (!voiceModeRef.current) {
        await buildReportFromCopilot(clean, false);
        return;
      }

      if (voiceStageRef.current === 'asking_concern') {
        concernRef.current = clean;
        setBusy(true);
        try {
          // Run immediate emergency red-flag check on first turn
          const sid = await ensureSession();
          const check = await apiFetch<{
            emergencyFlagged: boolean;
            emergency?: { messageEn: string; messageHi: string };
          }>('/api/copilot/messages', {
            method: 'POST',
            body: JSON.stringify({
              sessionId: sid,
              message: clean,
              inputMethod: 'voice',
              language,
              location: { mode: loc.mode, lat: loc.lat, lng: loc.lng, city: loc.city },
            }),
          });

          if (check.emergencyFlagged && check.emergency) {
            const emMsg = language === 'hi' ? check.emergency.messageHi : check.emergency.messageEn;
            setMessages((prev) => [...prev, { id: `e-${Date.now()}`, role: 'emergency', text: emMsg }]);
            setVoiceMode(false);
            setVoiceStage('idle');
            speakAndListen(emMsg, false);
            return;
          }
        } catch {
          // Continue to follow-up question even if quick check fails
        } finally {
          setBusy(false);
        }

        const followUp =
          language === 'hi'
            ? 'समझ गया। यह समस्या कितने दिनों से है, और आपका शहर या अनुमानित बजट क्या है?'
            : 'Got it. How long have you had this, and do you have a preferred city or budget?';
        setVoiceStage('asking_details');
        setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: followUp }]);
        speakAndListen(followUp, true);
        return;
      }

      if (voiceStageRef.current === 'asking_details') {
        const combined = `${concernRef.current}. Additional details: ${clean}`;
        await buildReportFromCopilot(combined, true);
      }
    },
    [buildReportFromCopilot, ensureSession, language, loc.mode, loc.lat, loc.lng, loc.city, speakAndListen]
  );

  const voice = useSpeechRecognition({
    lang: language === 'hi' ? 'hi-IN' : 'en-IN',
    onFinalTranscript: (text) => {
      void handleVoiceTranscript(text);
    },
  });

  startMicRef.current = voice.start;

  const toggleHandsFreeVoice = () => {
    if (voiceMode || voice.isListening || isSpeaking) {
      if (ttsFallbackTimerRef.current) {
        window.clearTimeout(ttsFallbackTimerRef.current);
        ttsFallbackTimerRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      utteranceRef.current = null;
      voice.stop();
      setIsSpeaking(false);
      setVoiceMode(false);
      setVoiceStage('idle');
      return;
    }

    setReport(null);
    concernRef.current = '';
    setVoiceMode(true);
    setVoiceStage('asking_concern');

    const greeting =
      language === 'hi'
        ? `नमस्ते ${firstName}! मैं सेहत-रूट केयर कोपायलट हूँ। बताइए आज आपको क्या स्वास्थ्य समस्या या लक्षण हैं?`
        : `Hello ${firstName}! I am your SehatRoute Care Copilot. Tell me what health concern or symptoms you are experiencing today?`;

    setMessages((prev) => [...prev, { id: `g-${Date.now()}`, role: 'assistant', text: greeting }]);
    speakAndListen(greeting, true);
  };

  useEffect(() => {
    if (chatLogRef.current) {
      chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
    }
  }, [messages, report]);

  useEffect(() => {
    return () => {
      if (ttsFallbackTimerRef.current) {
        window.clearTimeout(ttsFallbackTimerRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useGSAP(
    () => {
      if (!rootRef.current || prefersReducedMotion()) return;
      gsap.from('.sr-portal-card', {
        y: 16,
        autoAlpha: 0,
        duration: 0.5,
        stagger: 0.05,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity,visibility',
      });
    },
    { scope: rootRef }
  );

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      setMetrics({ healthRecords: 0, familyMembers: 0 });
      return;
    }

    let active = true;
    setLoading(true);

    Promise.allSettled([
      apiFetch<{
        profile: {
          blood_group?: string | null;
          allergies_text?: string | null;
          chronic_conditions_text?: string | null;
        } | null;
      }>('/api/vault/profile'),
      apiFetch<{ members: unknown[] }>('/api/family'),
    ])
      .then(([profileRes, familyRes]) => {
        if (!active) return;

        let healthRecordCount = 0;
        if (profileRes.status === 'fulfilled' && profileRes.value.profile) {
          const p = profileRes.value.profile;
          if (p.blood_group) healthRecordCount += 1;
          if (p.allergies_text) healthRecordCount += 1;
          if (p.chronic_conditions_text) healthRecordCount += 1;
        }

        const familyCount =
          familyRes.status === 'fulfilled' ? (familyRes.value.members?.length ?? 0) : 0;

        setMetrics({
          healthRecords: healthRecordCount,
          familyMembers: familyCount,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleManualSend = async (customText?: string) => {
    const text = (customText ?? query).trim();
    if (!text || busy) return;
    if (!customText) setQuery('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text }]);
    await buildReportFromCopilot(text, false);
  };

  const searchParams = new URLSearchParams(location.search);
  if (searchParams.has('q') || searchParams.has('session')) {
    return <Navigate to={`/app/copilot${location.search}`} replace />;
  }

  return (
    <div ref={rootRef} className="space-y-6">
      {/* Top Welcome Header */}
      <div className="sr-portal-card flex flex-wrap items-end justify-between gap-4 pt-1">
        <div className="space-y-1.5">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Welcome back, <span className="text-[#6ff2cd]">{firstName}!</span>
          </h2>
          <p className="text-sm text-[#cde7e3]">
            {t.patientPortal.welcomeBanner.subtitle}
          </p>
          <div className="h-[3px] w-24 rounded-full bg-gradient-to-r from-[#6ff2cd] to-transparent pt-0.5" />
        </div>

        <p className="hidden md:block text-sm italic font-medium text-[#cde7e3]/75 text-right">
          Healthier
          <br />
          Tomorrow Together ♡
        </p>
      </div>

      {/* Main 2-Column Hero: Live Care Copilot Card (Left 8) + 3 Stacked Metrics (Right 4) */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Interactive Care Copilot Card */}
        <div className="sr-portal-card lg:col-span-8 relative overflow-hidden rounded-3xl border border-[#6ff2cd]/25 bg-gradient-to-br from-[#062d29] via-[#042421] to-[#021917] p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.4)] flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#6ff2cd]" aria-hidden="true" />
              <h3 className="text-lg font-bold text-white">Care Copilot</h3>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6ff2cd] px-2.5 py-0.5 text-[11px] font-bold text-[#022a28]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#022a28]" />
                {voice.isListening
                  ? 'Listening...'
                  : isSpeaking
                  ? 'Speaking...'
                  : voiceStage === 'analyzing'
                  ? 'Analyzing...'
                  : 'Online'}
              </span>
            </div>

            {voice.isSupported && (
              <button
                type="button"
                onClick={toggleHandsFreeVoice}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                  voiceMode || voice.isListening
                    ? 'bg-[#e5484d] text-white animate-pulse'
                    : 'border border-[#6ff2cd]/40 bg-[#031c1a] text-[#6ff2cd] hover:border-[#6ff2cd]'
                }`}
              >
                {voiceMode || voice.isListening ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Stop Voice</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Talk Hands-Free</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="grid sm:grid-cols-12 gap-5 items-center">
            {/* Friendly Glowing 3D Care Bot */}
            <div className="sm:col-span-4 flex flex-col items-center justify-center">
              <CareBot3D size="lg" active={busy || voice.isListening || isSpeaking} showHiBubble />
            </div>

            {/* Live Chat Stream + Chips */}
            <div className="sm:col-span-8 space-y-3">
              <div
                ref={chatLogRef}
                role="log"
                aria-live="polite"
                className="h-40 overflow-y-auto flex flex-col gap-2 pr-1"
              >
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-[92%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${
                      m.role === 'user'
                        ? 'self-end bg-[#6ff2cd] text-[#022a28] font-semibold'
                        : m.role === 'emergency'
                        ? 'self-start bg-[#c92a30] text-white font-semibold'
                        : 'self-start bg-[#0a3631]/90 border border-[#6ff2cd]/20 text-[#e9fbf6]'
                    }`}
                  >
                    {m.text}
                  </div>
                ))}
                {voice.interimText && (
                  <div className="self-end rounded-2xl bg-[#6ff2cd]/30 px-3 py-1.5 text-xs text-[#6ff2cd] italic">
                    {voice.interimText}...
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {COPILOT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void handleManualSend(chip)}
                    className="rounded-full border border-[#6ff2cd]/25 bg-[#031c1a] px-3 py-1 text-[11px] font-medium text-[#cde7e3] hover:border-[#6ff2cd] hover:text-[#6ff2cd] transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Generated Care & Facility Report (appears after Voice or Text analysis) */}
          {report && (
            <div className="rounded-2xl border border-[#6ff2cd]/35 bg-[#031c1a]/95 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#6ff2cd]">
                  <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    Generated Care Analysis Report
                  </span>
                </div>
                <Link
                  to={`/app/discover?session=${report.sessionId}`}
                  className="inline-flex items-center gap-1 rounded-full bg-[#6ff2cd] px-3.5 py-1 text-[11px] font-bold text-[#022a28] hover:brightness-95"
                >
                  <span>Compare Hospitals</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-[#052623] p-3 border border-[#6ff2cd]/15">
                  <p className="text-[10px] uppercase text-[#7aa8a0]">Suggested Department</p>
                  <p className="font-bold text-white mt-0.5">
                    {report.suggestedDepartments.join(', ')}
                  </p>
                </div>
                <div className="rounded-xl bg-[#052623] p-3 border border-[#6ff2cd]/15">
                  <p className="text-[10px] uppercase text-[#7aa8a0]">Matched Services</p>
                  <p className="font-semibold text-[#cde7e3] mt-0.5">
                    {report.matchedServices.length > 0
                      ? report.matchedServices.map((s) => s.standard_name).join(', ')
                      : 'General consultation'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#052623] p-3 border border-[#6ff2cd]/15">
                  <p className="text-[10px] uppercase text-[#7aa8a0]">Nearby Verified Options</p>
                  <p className="font-semibold text-[#6ff2cd] mt-0.5 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {report.facilities.length > 0
                        ? report.facilities.map((f) => f.name).join(', ')
                        : 'Open Compare to view facilities'}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {voice.error && <p className="text-xs text-[#ffb454]">{voice.error}</p>}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleManualSend();
            }}
            className="flex items-center gap-2 rounded-full border border-[#6ff2cd]/25 bg-[#021917]/95 px-4 py-1.5"
          >
            <Sparkles className="w-4 h-4 text-[#6ff2cd] shrink-0" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Click mic to talk hands-free, or type your query..."
              aria-label="Ask Care Copilot"
              className="flex-1 bg-transparent py-1.5 text-sm text-white placeholder-[#7aa8a0] focus:outline-none"
            />
            {voice.isSupported && (
              <button
                type="button"
                onClick={toggleHandsFreeVoice}
                aria-label={voiceMode || voice.isListening ? 'Stop voice assistant' : 'Start voice assistant'}
                className={`p-2 rounded-full transition-all ${
                  voice.isListening || voiceMode
                    ? 'bg-[#e5484d]/20 text-red-400 ring-2 ring-red-400/40 animate-pulse'
                    : 'text-[#6ff2cd] hover:bg-[#052623]'
                }`}
              >
                {voice.isListening || voiceMode ? (
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="submit"
              disabled={busy}
              aria-label="Send query"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#6ff2cd] text-[#022a28] hover:brightness-95 disabled:opacity-50"
            >
              {busy ? <Send className="w-3.5 h-3.5 animate-pulse" /> : <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>

        {/* Right 3 Stacked Metric Cards */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-4">
          <HealthMetricCard
            icon={HeartPulse}
            label={t.patientPortal.metrics.healthRecords}
            value={metrics.healthRecords}
            loading={loading}
            actionLabel={t.patientPortal.metrics.view}
            to="/app/report-analyzer"
          />
          <HealthMetricCard
            icon={Users}
            label={t.patientPortal.metrics.familyMembers}
            value={metrics.familyMembers}
            loading={loading}
            actionLabel={t.patientPortal.metrics.manage}
            to="/app/family"
          />
          <HealthMetricCard
            icon={Globe2}
            label="SehatRoute Global"
            value="Active"
            loading={false}
            actionLabel="Open"
            to="/app/global"
          />
        </div>
      </div>

      {/* Bottom Full-Width Quick Actions */}
      <QuickActionsGrid />
    </div>
  );
}
