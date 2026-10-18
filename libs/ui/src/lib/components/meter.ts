import { Component, computed, input } from '@angular/core';
import { TONE_SOLID, UiTone } from '../tone';

/**
 * Horizontal bar. `value` and `marker` are 0–1 of the track. An optional
 * `ghost` value draws a faint bar behind (e.g. stock before a deduction).
 */
@Component({
  selector: 'pm-meter',
  template: `
    @if (ghost() !== undefined) {
      <span class="fill ghost" [style.width.%]="pctOf(ghost()!)" [style.background]="ghostColor()"></span>
    }
    <span class="fill" [style.width.%]="pctOf(value())" [style.background]="fill() ?? color()"></span>
    @if (marker() !== undefined) {
      <span class="marker" [style.left.%]="pctOf(marker()!)" [attr.title]="markerTip() || null"></span>
    }
  `,
  host: { role: 'meter', '[attr.aria-valuenow]': 'value()', 'aria-valuemin': '0', 'aria-valuemax': '1', '[style.height.px]': 'height()' },
  styles: `
    :host {
      position: relative;
      display: block;
      border-radius: 999px;
      background: color-mix(in srgb, var(--color-text) 7%, transparent);
    }
    .fill { position: absolute; inset: 0 auto 0 0; border-radius: 999px; transition: width 300ms; }
    .marker { position: absolute; top: -4px; bottom: -4px; width: 2px; border-radius: 2px; background: var(--color-text); }
  `,
})
export class Meter {
  readonly value = input.required<number>();
  readonly tone = input<UiTone>('strong');
  /** Any CSS background, overrides `tone` (e.g. a gradient). */
  readonly fill = input<string>();
  readonly ghost = input<number>();
  readonly marker = input<number>();
  readonly markerTip = input<string>();
  readonly height = input(8);

  protected readonly color = computed(() => TONE_SOLID[this.tone()]);
  protected readonly ghostColor = computed(() => `color-mix(in srgb, ${this.color()} 28%, transparent)`);
  protected pctOf(v: number) {
    return Math.max(0, Math.min(1, v)) * 100;
  }
}
