import { Component, input } from '@angular/core';

/** The "proffitmanager" wordmark: lowercase, with "ff" on an accent block. */
@Component({
  selector: 'pm-logo',
  template: `pro<span class="ff">ff</span>it<span class="mgr">manager</span>`,
  host: { role: 'img', 'aria-label': 'proffitmanager', '[style.font-size.px]': 'size()' },
  styles: `
    :host {
      display: inline-block;
      flex: none;
      font-weight: 700;
      letter-spacing: -0.035em;
      line-height: 1;
      white-space: nowrap;
    }
    .ff {
      background: var(--color-accent);
      color: var(--color-bg);
      padding: 0.05em 0.15em 0.15em;
      margin: 0 0.05em;
      border-radius: 0.25em;
    }
    .mgr {
      font-weight: 400;
      letter-spacing: -0.02em;
    }
  `,
})
export class Logo {
  readonly size = input(20);
}
