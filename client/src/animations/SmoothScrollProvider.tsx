import Lenis from 'lenis';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { gsap, ScrollTrigger } from './gsapConfig';

interface SmoothScrollContextValue {
  reducedMotion: boolean;
  scrollTo: (target: string | number) => void;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue>({
  reducedMotion: false,
  scrollTo: () => {},
});

export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}

/**
 * ResolveX-style Lenis + GSAP ScrollTrigger synchronization provider.
 * Scoped strictly to public marketing routes so clinical portals/forms remain native.
 */
export function SmoothScrollProvider({
  children,
  enabled = true,
}: {
  children: ReactNode;
  enabled?: boolean;
}) {
  const lenisRef = useRef<Lenis | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotionPref = () => setReducedMotion(mq.matches);
    syncMotionPref();
    mq.addEventListener('change', syncMotionPref);

    if (!enabled || mq.matches) {
      return () => mq.removeEventListener('change', syncMotionPref);
    }

    const lenis = new Lenis({
      duration: 1.12,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.1,
    });
    lenisRef.current = lenis;

    const onLenisScroll = () => {
      ScrollTrigger.update();
    };
    lenis.on('scroll', onLenisScroll);

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    const refreshId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    const onResize = () => ScrollTrigger.refresh();
    window.addEventListener('resize', onResize, { passive: true });
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => ScrollTrigger.refresh());
    }

    return () => {
      cancelAnimationFrame(refreshId);
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', syncMotionPref);
      gsap.ticker.remove(onTick);
      lenis.off('scroll', onLenisScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [enabled]);

  const scrollTo = useCallback(
    (target: string | number) => {
      if (reducedMotion || !lenisRef.current) {
        if (typeof target === 'number') {
          window.scrollTo({ top: target, behavior: reducedMotion ? 'auto' : 'smooth' });
        } else {
          const el = document.querySelector(target);
          el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
        }
        return;
      }
      lenisRef.current.scrollTo(target, { offset: -72, duration: 1.05 });
    },
    [reducedMotion]
  );

  return (
    <SmoothScrollContext.Provider value={{ reducedMotion, scrollTo }}>
      {children}
    </SmoothScrollContext.Provider>
  );
}
