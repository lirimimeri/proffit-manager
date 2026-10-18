import { Component, computed, input } from '@angular/core';
import { TONE_SOLID, UiTone } from '../tone';

let nextId = 0;

/** Small trend line with an optional gradient area, scaled to its own min/max. */
@Component({
  selector: 'pm-sparkline',
  template: `
    <svg [attr.width]="width()" [attr.height]="height()" viewBox="0 0 80 24" preserveAspectRatio="none" aria-hidden="true">
      @if (area()) {
        <defs>
          <linearGradient [attr.id]="gid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" [attr.stop-color]="color()" stop-opacity="0.35" />
            <stop offset="1" [attr.stop-color]="color()" stop-opacity="0" />
          </linearGradient>
        </defs>
        <path [attr.d]="path() + ' L80 24 L0 24 Z'" [attr.fill]="'url(#' + gid + ')'" />
      }
      <path [attr.d]="path()" fill="none" [attr.stroke]="color()" stroke-width="2" stroke-linecap="round"
        stroke-linejoin="round" vector-effect="non-scaling-stroke" />
    </svg>
  `,
  styles: `
    :host { display: inline-block; line-height: 0; flex: none; }
    svg { overflow: visible; }
  `,
})
export class Sparkline {
  readonly values = input.required<number[]>();
  readonly tone = input<UiTone>('accent');
  readonly area = input(true);
  readonly width = input(80);
  readonly height = input(28);

  protected readonly gid = 'pm-spark-' + nextId++;
  protected readonly color = computed(() => TONE_SOLID[this.tone()]);
  protected readonly path = computed(() => {
    const v = this.values();
    const min = Math.min(...v);
    const span = Math.max(...v) - min || 1;
    return v
      .map((x, i) => (i ? 'L' : 'M') + ((i * 80) / Math.max(1, v.length - 1)).toFixed(1) + ' ' + (22 - ((x - min) / span) * 20).toFixed(1))
      .join(' ');
  });
}
