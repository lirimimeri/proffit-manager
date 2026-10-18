import { Component, computed, input } from '@angular/core';
import { TONE_TINT, UiTone } from '../tone';

/** Rounded status label, e.g. "Në rregull", "Me vonesë", "Yll". */
@Component({
  selector: 'pm-pill',
  template: `<ng-content />`,
  host: { '[style.background]': 'colors()[0]', '[style.color]': 'colors()[1]', '[class.is-large]': 'large()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 600;
      line-height: 1.5;
      padding: 2px 8px;
      border-radius: 999px;
      white-space: nowrap;
    }
    :host(.is-large) { font-size: 12px; padding: 4px 10px; }
  `,
})
export class Pill {
  readonly tone = input<UiTone>('neutral');
  readonly large = input(false);
  protected readonly colors = computed(() => TONE_TINT[this.tone()]);
}
