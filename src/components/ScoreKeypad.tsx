import React, { useLayoutEffect, useRef } from 'react';
import { Delete } from 'lucide-react';

interface ScoreKeypadProps {
  open: boolean;
  label?: string;
  onDigit: (digit: string) => void;
  onToggleSign: () => void;
  onBackspace: () => void;
  onDone: () => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

const KEYPAD_HEIGHT_VAR = '--score-keypad-height';

/** Eigenes Zahlenpad inkl. Minus – nötig, weil Mobile-Zahlentastaturen oft kein − haben. */
export default function ScoreKeypad({
  open,
  label,
  onDigit,
  onToggleSign,
  onBackspace,
  onDone,
}: ScoreKeypadProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!open) {
      root.style.setProperty(KEYPAD_HEIGHT_VAR, '0px');
      return;
    }

    const el = rootRef.current;
    if (!el) return;

    const publish = () => {
      root.style.setProperty(KEYPAD_HEIGHT_VAR, `${el.offsetHeight}px`);
    };
    publish();

    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.setProperty(KEYPAD_HEIGHT_VAR, '0px');
    };
  }, [open]);

  if (!open) return null;

  const press = (fn: () => void) => (e: React.PointerEvent | React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <div
      ref={rootRef}
      className="score-keypad"
      role="group"
      aria-label="Punkte-Tastatur"
      onMouseDown={e => e.preventDefault()}
      onPointerDown={e => e.preventDefault()}
    >
      {label && (
        <p className="score-keypad-label">{label}</p>
      )}
      <div className="score-keypad-grid">
        {DIGITS.map(d => (
          <button
            key={d}
            type="button"
            className="score-keypad-key"
            onPointerDown={press(() => onDigit(d))}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          className="score-keypad-key score-keypad-key-sign"
          aria-label="Vorzeichen wechseln"
          onPointerDown={press(onToggleSign)}
        >
          −
        </button>
        <button
          type="button"
          className="score-keypad-key"
          onPointerDown={press(() => onDigit('0'))}
        >
          0
        </button>
        <button
          type="button"
          className="score-keypad-key"
          aria-label="Löschen"
          onPointerDown={press(onBackspace)}
        >
          <Delete className="w-5 h-5 mx-auto" />
        </button>
      </div>
      <button
        type="button"
        className="score-keypad-done"
        onPointerDown={press(onDone)}
      >
        Fertig
      </button>
    </div>
  );
}
