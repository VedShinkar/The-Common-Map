
import { useCallback, useEffect, useState } from 'react';
import type { CameraPhase } from '../../shared/island.ts';

const preference = () => window.matchMedia('(prefers-reduced-motion: reduce)');
const INTRO_KEY = 'common-map:chart-intro-v1';

export function useCinematicCamera() {
  const [reducedMotion, setReducedMotion] = useState(() => preference().matches);
  const [phase, setPhase] = useState<CameraPhase>(() => {
    if (preference().matches) return 'settled';
    try {
      return window.sessionStorage.getItem(INTRO_KEY) ? 'settled' : 'aerial';
    } catch {
      return 'aerial';
    }
  });
  const skipIntro = useCallback(() => {
    setPhase('settled');
    try { window.sessionStorage.setItem(INTRO_KEY, 'seen'); } catch { /* Storage may be restricted in a WebView. */ }
  }, []);

  useEffect(() => {
    const media = preference();
    const change = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
      if (event.matches) skipIntro();
    };
    media.addEventListener('change', change);
    if (media.matches) return () => media.removeEventListener('change', change);
    const first = window.setTimeout(() => setPhase((current) => current === 'aerial' ? 'reveal' : current), 240);
    const second = window.setTimeout(skipIntro, 1050);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
      media.removeEventListener('change', change);
    };
  }, [skipIntro]);

  return { phase, reducedMotion, skipIntro };
}
