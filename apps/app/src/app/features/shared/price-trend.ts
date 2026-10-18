import type { UiTone } from '@pm/ui';

/** Tone for a price change in percent: ≥10 alarm, rises warn, falls good. */
export function changeTone(c: number): UiTone {
  return c >= 10 ? 'crit' : c > 0 ? 'warn' : c < 0 ? 'accent' : 'neutral';
}

/** Deterministic 8-point price history ending at the current change (prototype data). */
export function priceHistory(changePct: number, seed: number, wobble = 1.7): number[] {
  return Array.from({ length: 8 }, (_, k) => (k === 7 ? 100 + changePct : 100 + (changePct * k) / 30 + 0.6 * Math.sin(k * wobble + seed)));
}
