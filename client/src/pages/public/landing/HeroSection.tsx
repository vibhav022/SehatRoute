import { ArrowRight, Building2, FileSearch, Lightbulb, Mic, MicOff, MoreHorizontal, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CareBot3D } from '../../../components/shared/CareBot3D';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP, useSmoothScroll } from '../../../animations';
import { useLocationContext } from '../../../contexts/LocationContext';
import { useSpeechRecognition } from '../../../hooks/useSpeechRecognition';
import { useI18n } from '../../../i18n/I18nContext';
import { apiFetch } from '../../../lib/api';

interface ChatMsg {
  id: string;
  role: 'assistant' | 'user' | 'emergency';
  text: string;
}

export function HeroSection() {
  const { language } = useI18n();
  const loc = useLocationContext();
  const { scrollTo } = useSmoothScroll();
  const heroRef = useRef<HTMLElement>(null);
  const routeRef = useRef<SVGPathElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'init',
      role: 'assistant',
      text: "Namaste. Tell me what's bothering you, in English, Hindi or Hinglish.",
    },
  ]);

  const voice = useSpeechRecognition({
    lang: language === 'hi' ? 'hi-IN' : 'en-IN',
    onFinalTranscript: (text) => {
      setInput((prev) => (prev ? `${prev} ${text}` : text));
    },
  });

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages]);

  useGSAP(
    () => {
      if (!heroRef.current || prefersReducedMotion()) return;

      gsap.from('.sr-ln', {
        y: 55,
        autoAlpha: 0,
        stagger: 0.12,
        duration: 0.95,
        ease: 'power4.out',
        clearProps: 'transform,opacity,visibility',
      });

      if (routeRef.current) {
        const len = routeRef.current.getTotalLength();
        gsap.fromTo(
          routeRef.current,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: 0, duration: 2.8, ease: EASE_SMOOTH }
        );
      }

      gsap.to('.sr-hero-grid', {
        y: -70,
        ease: 'none',
        scrollTrigger: {
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      // Floating '+' particle canvas inside Hero
      const cv = canvasRef.current;
      if (cv) {
        const ctx = cv.getContext('2d');
        const resize = () => {
          cv.width = cv.clientWidth;
          cv.height = cv.clientHeight;
        };
        const pts = Array.from({ length: 42 }, () => ({
          x: Math.random(),
          y: Math.random(),
          v: 0.0003 + Math.random() * 0.0008,
        }));
        resize();
        window.addEventListener('resize', resize);

        const tick = () => {
          if (!ctx || window.scrollY > window.innerHeight) return;
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.fillStyle = 'rgba(111, 242, 205, 0.38)';
          ctx.font = '18px sans-serif';
          pts.forEach((p) => {
            p.y = (p.y - p.v + 1) % 1;
            ctx.fillText('+', p.x * cv.width, p.y * cv.height);
          });
        };

        gsap.ticker.add(tick);
        return () => {
          window.removeEventListener('resize', resize);
          gsap.ticker.remove(tick);
        };
      }
    },
    { scope: heroRef }
  );

  const ensureSession = async (): Promise<string> => {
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
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || busy) return;
    if (!customText) setInput('');

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text }]);
    setBusy(true);

    try {
      const sid = await ensureSession();
      const res = await apiFetch<{
        emergencyFlagged: boolean;
        emergency?: { messageEn: string; messageHi: string };
        extraction?: { guidanceReply: string };
      }>('/api/copilot/messages', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: sid,
          message: text,
          inputMethod: 'text',
          language,
          location: { mode: loc.mode, lat: loc.lat, lng: loc.lng, city: loc.city },
        }),
      });

      if (res.emergencyFlagged && res.emergency) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'emergency',
            text: language === 'hi' ? res.emergency!.messageHi : res.emergency!.messageEn,
          },
        ]);
      } else if (res.extraction) {
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text: res.extraction!.guidanceReply },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Care Copilot backend is offline right now. Open /app once the server is running, or call 112 in an emergency.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      ref={heroRef}
      className="relative min-h-screen flex items-center text-white overflow-hidden pt-24 pb-16 px-5 sm:px-8"
      style={{
        background: 'radial-gradient(circle at 75% 30%, #0e8272, #04403c 42%, #022a28 76%)',
      }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
      />

      <svg
        viewBox="0 0 1400 800"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
        aria-hidden="true"
      >
        <path
          ref={routeRef}
          d="M-20 720C300 760 280 480 560 560S760 820 980 640S1100 120 1420 90"
          fill="none"
          stroke="#6ff2cd"
          strokeWidth="4"
        />
      </svg>

      <div className="sr-hero-grid relative z-10 max-w-[1320px] mx-auto w-full grid lg:grid-cols-12 gap-12 items-center">
        {/* Left Headline */}
        <div className="lg:col-span-6 space-y-6">
          <h1 className="text-5xl sm:text-7xl lg:text-[86px] font-extrabold leading-[1.06] tracking-[-0.03em]">
            <span className="sr-ln block">Your health.</span>
            <span className="sr-ln block text-[#6ff2cd]">Our route.</span>
          </h1>
          <p className="sr-ln text-lg sm:text-xl text-[#d7efeb] max-w-lg leading-relaxed">
            Find care, see likely costs with their source, and check your hospital bill.
          </p>
          <div className="sr-ln flex flex-wrap gap-3 pt-1">
            <a
              href="#journey"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('#journey');
              }}
              className="rounded-full bg-[#6ff2cd] border border-[#6ff2cd] px-6 py-3 text-sm font-semibold text-[#022a28] hover:brightness-95"
            >
              See the route
            </a>
            <Link
              to="/app"
              className="rounded-full border border-[#7aa8a0]/60 px-6 py-3 text-sm font-semibold text-white hover:border-[#6ff2cd]"
            >
              Open Patient Portal
            </Link>
          </div>
        </div>

        {/* Right Interactive "Care Copilot" Card */}
        <div className="sr-ln lg:col-span-6">
          <div className="relative overflow-hidden rounded-[28px] border border-[#6ff2cd]/30 bg-[#031f1d]/85 backdrop-blur-2xl text-[#e9fbf6] p-6 sm:p-7 shadow-[0_28px_80px_rgba(0,0,0,0.55)] space-y-5">
            {/* Top Subtle Mint Glow Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#6ff2cd]/80 to-transparent"
            />

            {/* Header: CareBot3D + Care Copilot + Online + Equalizer */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <CareBot3D size="sm" active={busy || voice.isListening} showHiBubble={false} />
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-xl font-extrabold leading-tight text-white">Care Copilot</h2>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6ff2cd]/15 border border-[#6ff2cd]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#6ff2cd]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#6ff2cd] animate-pulse" />
                      Online
                    </span>
                  </div>
                  <p className="text-xs text-[#9dbbb6] mt-0.5">
                    Your AI health companion
                  </p>
                </div>
              </div>

              {/* Mini Voice Equalizer Bars */}
              <div className="hidden sm:flex items-end gap-1 h-5 px-2" aria-hidden="true">
                {[10, 18, 13, 20, 12].map((h, i) => (
                  <span
                    key={i}
                    className={`w-1 rounded-full bg-[#6ff2cd]/80 ${
                      voice.isListening || busy ? 'animate-pulse' : ''
                    }`}
                    style={{ height: `${voice.isListening || busy ? h : Math.max(5, h - 6)}px` }}
                  />
                ))}
              </div>
            </div>

            {/* Greeting / Chat Log */}
            <div
              ref={logRef}
              role="log"
              aria-live="polite"
              className="min-h-[140px] max-h-52 overflow-y-auto flex flex-col gap-2.5 pr-1"
            >
              {messages.map((m, idx) =>
                idx === 0 && m.role === 'assistant' ? (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-[#6ff2cd]/20 border-l-[3px] border-l-[#6ff2cd] bg-[#062925]/90 px-4 py-3.5 shadow-inner"
                  >
                    <p className="text-base font-bold text-white">Hello! 👋</p>
                    <p className="text-xs sm:text-sm text-[#cde7e3] mt-0.5">
                      How can I help you today? Speak or type in English, Hindi or Hinglish.
                    </p>
                  </div>
                ) : (
                  <p
                    key={m.id}
                    className={`max-w-[90%] px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                      m.role === 'user'
                        ? 'self-end rounded-2xl rounded-br-sm bg-[#6ff2cd] text-[#022a28] font-semibold'
                        : m.role === 'emergency'
                        ? 'self-start rounded-2xl rounded-bl-sm bg-[#c92a30] text-white font-semibold'
                        : 'self-start rounded-2xl rounded-bl-sm bg-[#08332e] border border-[#6ff2cd]/20 text-[#e9fbf6]'
                    }`}
                  >
                    {m.text}
                  </p>
                )
              )}
            </div>

            {/* Icon Pill Quick Actions Row */}
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/app/report-analyzer"
                className="inline-flex items-center gap-2 rounded-full border border-[#6ff2cd]/25 bg-[#052724]/90 px-3.5 py-2 text-xs font-medium text-[#e9fbf6] hover:border-[#6ff2cd] hover:text-[#6ff2cd] transition-colors"
              >
                <FileSearch className="w-3.5 h-3.5 text-[#6ff2cd]" aria-hidden="true" />
                <span>Check my reports</span>
              </Link>

              <Link
                to="/app/discover"
                className="inline-flex items-center gap-2 rounded-full border border-[#6ff2cd]/25 bg-[#052724]/90 px-3.5 py-2 text-xs font-medium text-[#e9fbf6] hover:border-[#6ff2cd] hover:text-[#6ff2cd] transition-colors"
              >
                <Building2 className="w-3.5 h-3.5 text-[#6ff2cd]" aria-hidden="true" />
                <span>Nearby hospitals</span>
              </Link>

              <button
                type="button"
                onClick={() => void handleSend('Fever for 3 days')}
                className="inline-flex items-center gap-2 rounded-full border border-[#6ff2cd]/25 bg-[#052724]/90 px-3.5 py-2 text-xs font-medium text-[#e9fbf6] hover:border-[#6ff2cd] hover:text-[#6ff2cd] transition-colors"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#ffb454]" aria-hidden="true" />
                <span>Health tips</span>
              </button>

              <Link
                to="/app/copilot"
                aria-label="Open full Care Copilot"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#6ff2cd]/25 bg-[#052724]/90 text-[#cde7e3] hover:border-[#6ff2cd] hover:text-[#6ff2cd] transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            {/* Pill Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="flex items-center gap-2 rounded-full border border-[#6ff2cd]/30 bg-[#021917]/95 p-1.5 pl-4 shadow-inner"
            >
              <Sparkles className="w-4 h-4 text-[#6ff2cd] shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything about your health..."
                aria-label="Your message"
                className="flex-1 bg-transparent py-2 text-sm text-white placeholder-[#7aa8a0] focus:outline-none"
              />
              {voice.isSupported && (
                <button
                  type="button"
                  onClick={() => (voice.isListening ? voice.stop() : voice.start())}
                  aria-label="Speak"
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-all ${
                    voice.isListening
                      ? 'border-red-400/60 bg-red-950/40 text-red-400 ring-2 ring-red-400/30 animate-pulse'
                      : 'border-[#6ff2cd]/25 bg-[#062d2a] text-[#6ff2cd] hover:border-[#6ff2cd]'
                  }`}
                >
                  {voice.isListening ? (
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              )}
              <button
                type="submit"
                disabled={busy}
                aria-label="Send message"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#6ff2cd] text-[#022a28] shadow-[0_0_18px_rgba(111,242,205,0.4)] hover:brightness-95 disabled:opacity-60"
              >
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
