/** Anzeige: Minus nur bei negativen Werten, kein + bei positiven. */
export function formatScoreDisplay(value: number): string {
  return String(value);
}

export function scoreToneClass(value: number): string {
  return value < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100';
}
