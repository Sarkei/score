/** Nur Ziffern und optionales führendes Minus */
export function sanitizeScoreInput(raw: string): string {
  if (raw === '' || raw === '-') return raw;
  const neg = raw.startsWith('-');
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return neg ? '-' : '';
  return neg ? `-${digits}` : digits;
}

/** Vorzeichen umschalten: leer ↔ „-“, 5 ↔ -5 */
export function toggleScoreSign(raw: string): string {
  const value = sanitizeScoreInput(raw);
  if (value === '' || value === '0') return '-';
  if (value === '-') return '';
  if (value.startsWith('-')) return value.slice(1);
  return `-${value}`;
}

export function isScoreFieldFilled(value: string | undefined): boolean {
  return value !== undefined && value !== '' && value !== '-';
}

export function isRoundScoresComplete(
  activeIds: string[],
  scores: Record<string, string>,
): boolean {
  return activeIds.every(id => isScoreFieldFilled(scores[id]));
}

export function parseScoreValue(raw: string): number {
  if (!isScoreFieldFilled(raw)) return 0;
  const n = parseInt(raw, 10);
  return Number.isNaN(n) ? 0 : n;
}

export function cellKey(rIndex: number, id: string): string {
  return `${rIndex}:${id}`;
}
