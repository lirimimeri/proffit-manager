import { Component, input, model } from '@angular/core';
import { parseDecimal, qty } from '@pm/models';

/** − [qty] + control used when ordering and receiving goods. */
@Component({
  selector: 'pm-qty-stepper',
  template: `
    <button type="button" aria-label="Më pak" (click)="set(value() - step())">−</button>
    <input class="pm-input" inputmode="decimal" [attr.aria-label]="label()" [value]="display(value())"
      (change)="set(parse($any($event.target).value))" />
    <button type="button" aria-label="Më shumë" (click)="set(value() + step())">+</button>
  `,
  styles: `
    :host { display: inline-flex; align-items: center; justify-content: center; gap: 4px; }
    button {
      width: 30px; height: 30px; flex: none; border-radius: 50%;
      border: 1px solid var(--line-strong); background: var(--surface);
      cursor: pointer; line-height: 1; font-size: 16px; color: var(--color-text);
    }
    button:hover { background: var(--color-accent-100); }
    input { width: 48px; min-height: 30px; padding: 4px 2px; text-align: center; }
  `,
})
export class QtyStepper {
  readonly value = model.required<number>();
  readonly step = input(1);
  readonly label = input('Sasia');

  protected set(v: number) {
    this.value.set(Math.max(0, Math.round((isFinite(v) ? v : 0) * 10) / 10));
  }
  protected parse(text: string) {
    return parseDecimal(text) || 0;
  }
  protected display(v: number) {
    return qty(v);
  }
}
