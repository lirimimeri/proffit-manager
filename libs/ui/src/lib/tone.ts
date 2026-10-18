// Semantic tones used by pills, numbers, bars and sparklines.
export type UiTone = 'accent' | 'warn' | 'crit' | 'neutral' | 'puzzle' | 'strong' | 'text';

/** Text color for a tone on a light background. */
export const TONE_INK: Record<UiTone, string> = {
  accent: 'var(--color-accent-700)',
  warn: 'var(--warn-fg)',
  crit: 'var(--crit-fg)',
  neutral: 'var(--color-neutral-800)',
  puzzle: 'var(--puzzle-fg)',
  strong: 'var(--color-accent-900)',
  text: 'var(--color-text)',
};

/** Solid fill for bars, dots and lines. */
export const TONE_SOLID: Record<UiTone, string> = {
  accent: 'var(--color-accent-500)',
  warn: 'var(--warn)',
  crit: 'var(--crit)',
  neutral: 'var(--color-neutral-500)',
  puzzle: 'var(--puzzle)',
  strong: 'var(--color-accent)',
  text: 'var(--color-text)',
};

/** Tinted background with its matching ink, for pills and banners. */
export const TONE_TINT: Record<UiTone, [bg: string, fg: string]> = {
  accent: ['var(--color-accent-100)', 'var(--color-accent-800)'],
  warn: ['var(--warn-bg)', 'var(--warn-fg)'],
  crit: ['var(--crit-bg)', 'var(--crit-fg)'],
  neutral: ['var(--color-neutral-200)', 'var(--color-neutral-800)'],
  puzzle: ['var(--puzzle-bg)', 'var(--puzzle-fg)'],
  strong: ['var(--color-accent-200)', 'var(--color-accent-900)'],
  text: ['var(--color-neutral-100)', 'var(--color-text)'],
};

/** Avatar tint pairs for suppliers, in design order. */
export const AVATAR_TINTS: [bg: string, ink: string][] = [
  ['#e7f1ea', '#1f6b45'],
  ['#fbeee0', '#8a4b12'],
  ['#e6eefb', '#24448a'],
  ['#f3e8f6', '#6b2d7a'],
  ['#e5f3f3', '#14605f'],
];
