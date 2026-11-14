import { useEffect } from 'react';

/**
 * Spiegelt Tastatur-/Viewport-Insets als CSS-Variablen auf :root:
 * - --vv-keyboard-inset: System-Tastatur (via visualViewport)
 * - --score-keypad-height: wird vom ScoreKeypad gesetzt
 */
export function useVisualViewportInsets() {
  useEffect(() => {
    const root = document.documentElement;

    const sync = () => {
      const vv = window.visualViewport;
      if (!vv) {
        root.style.setProperty('--vv-keyboard-inset', '0px');
        return;
      }
      // iOS: offsetTop steigt mit der Tastatur; Android: height schrumpft.
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      root.style.setProperty('--vv-keyboard-inset', `${Math.round(inset)}px`);
    };

    sync();

    const vv = window.visualViewport;
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);

    return () => {
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
      root.style.setProperty('--vv-keyboard-inset', '0px');
    };
  }, []);
}
