import { Component, computed, input, output } from '@angular/core';
import { type Alert, type Severity, alertTime } from '@pm/models';

const SEVERITY: Record<Severity, [label: string, dot: string, ink: string]> = {
  crit: ['Kritike', 'var(--crit)', 'var(--crit-fg)'],
  warn: ['Paralajmërim', 'var(--warn)', 'var(--warn-fg)'],
  info: ['Info', 'var(--color-neutral-600)', 'var(--color-neutral-800)'],
};

/** "Kërkon vëmendje" card and notification row. */
@Component({
  selector: 'pm-alert-card',
  template: `
    <button type="button" (click)="act.emit(alert())">
      <span class="head">
        <span class="pm-dot" [style.background]="sev()[1]"></span>
        <span class="sev" [style.color]="sev()[2]">{{ sev()[0] }}</span>
        <span class="cat">{{ alert().category }}</span>
        @if (compact()) {
          <span class="time">{{ time() }}</span>
        }
      </span>
      <span class="title">{{ alert().title }}</span>
      <span class="body">{{ alert().body }}</span>
      <span class="foot">
        <span class="impact">{{ alert().impact }}</span>
        <span class="action">{{ alert().actionLabel }} →</span>
      </span>
    </button>
  `,
  host: { '[class.is-compact]': 'compact()' },
  styles: `
    :host { display: block; }
    button {
      display: flex; flex-direction: column; gap: 6px; width: 100%; height: 100%;
      text-align: left; color: inherit; cursor: pointer;
      background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-lg);
      padding: 18px; min-height: 160px;
      transition: box-shadow 150ms, border-color 150ms;
    }
    button:hover { border-color: var(--color-accent-300); box-shadow: var(--shadow-md); }
    .head { display: flex; align-items: center; gap: 8px; font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; }
    .sev { font-weight: 600; }
    .cat { color: var(--color-neutral-700); }
    .time { margin-left: auto; font-size: 12px; letter-spacing: 0; text-transform: none; color: var(--color-neutral-700); }
    .title { font-weight: 700; font-size: 17px; line-height: 1.25; }
    .body { font-size: 13px; color: var(--color-neutral-800); flex: 1; text-wrap: pretty; }
    .foot { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; font-size: 13px; font-weight: 600; }
    .action { color: var(--color-accent-700); }

    :host(.is-compact) button {
      min-height: 0; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; padding: 12px 16px; gap: 4px;
    }
    :host(.is-compact) button:hover { box-shadow: none; background: var(--color-accent-100); }
    :host(.is-compact) .title { font-size: 14px; font-weight: 600; }
  `,
})
export class AlertCard {
  readonly alert = input.required<Alert>();
  readonly compact = input(false);
  readonly act = output<Alert>();

  protected readonly sev = computed(() => SEVERITY[this.alert().severity]);
  protected readonly time = computed(() => alertTime(new Date(this.alert().at), new Date()));
}
