import { Component, input } from '@angular/core';

/** Screen title block with optional eyebrow and subtitle; actions are projected on the right. */
@Component({
  selector: 'pm-page-header',
  template: `
    <div class="text">
      @if (eyebrow()) {
        <div class="pm-eyebrow">{{ eyebrow() }}</div>
      }
      <h1 [class.is-large]="large()">{{ title() }}</h1>
      @if (subtitle()) {
        <div class="subtitle">{{ subtitle() }}</div>
      }
    </div>
    <ng-content />
  `,
  styles: `
    :host { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 12px 16px; }
    .text { margin-right: auto; min-width: min(100%, 260px); }
    h1 { margin-top: 4px; font-size: 30px; }
    h1.is-large { font-size: 34px; }
    .subtitle { margin-top: 4px; font-size: 13px; color: var(--color-neutral-700); text-wrap: pretty; }
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly eyebrow = input<string>();
  readonly subtitle = input<string>();
  readonly large = input(false);
}
