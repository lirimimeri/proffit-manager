import { Component, computed, input } from '@angular/core';
import { TONE_INK, UiTone } from '../tone';
import { Sparkline } from './sparkline';

/**
 * KPI / stat tile. `card` sits directly on the page (white, bordered);
 * `inset` sits inside a panel (grey, borderless).
 */
@Component({
  selector: 'pm-stat-tile',
  imports: [Sparkline],
  template: `
    <span class="label">{{ label() }}</span>
    <span class="value" [style.color]="valueColor()">{{ value() }}</span>
    @if (delta() || spark()) {
      <div class="trend">
        <span class="delta" [style.color]="deltaColor()">{{ delta() }}</span>
        @if (spark(); as s) {
          <pm-sparkline [values]="s" [tone]="sparkTone()" />
        }
      </div>
    }
    @if (note()) {
      <span class="note">{{ note() }}</span>
    }
  `,
  host: { '[class]': '"is-" + variant() + " size-" + size()', '[attr.title]': 'tip() || null' },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 16px;
      min-width: 0;
    }
    :host(.is-card) { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-lg); }
    :host(.is-inset) { background: var(--color-bg); border-radius: 14px; padding: 14px 16px; gap: 3px; }
    .label { font-size: 12px; color: var(--color-neutral-700); }
    .value { font-weight: 700; font-size: 26px; letter-spacing: -0.02em; line-height: 1.25; }
    :host(.size-md) .value { font-size: 22px; }
    :host(.size-sm) .value { font-size: 20px; letter-spacing: -0.01em; }
    .trend { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .delta { font-size: 12px; font-weight: 600; }
    .note { font-size: 12px; color: var(--color-neutral-700); }
    :host(.size-md) .note, :host(.size-sm) .note { font-size: 11px; }
  `,
})
export class StatTile {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly valueTone = input<UiTone>('text');
  readonly delta = input<string>();
  readonly deltaTone = input<UiTone>('neutral');
  readonly note = input<string>();
  readonly spark = input<number[]>();
  readonly sparkTone = input<UiTone>('accent');
  readonly tip = input<string>();
  readonly variant = input<'card' | 'inset'>('card');
  readonly size = input<'lg' | 'md' | 'sm'>('lg');

  protected readonly valueColor = computed(() => TONE_INK[this.valueTone()]);
  protected readonly deltaColor = computed(() => TONE_INK[this.deltaTone()]);
}
