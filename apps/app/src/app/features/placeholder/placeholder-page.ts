import { Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../core/session.service';

/** Sections outside the first design phase. */
@Component({
  selector: 'pm-placeholder-page',
  imports: [MatButtonModule, RouterLink],
  template: `
    <section class="pm-panel">
      <h1>{{ title() }}</h1>
      <p class="tone-neutral">
        Ky seksion nuk përfshihet në fazën e parë të dizajnit, e cila mbulon qendrën e kontrollit, motorin e ndikimit të çmimeve dhe
        listat ditore.
      </p>
      <div><a matButton="outlined" [routerLink]="session.isEmployee() ? '/tasks' : '/overview'">Kthehu</a></div>
    </section>
  `,
  styles: `:host { display: block; max-width: 620px; } h1 { margin-bottom: 4px; }`,
})
export default class PlaceholderPage {
  /** From route data. */
  readonly title = input('');
  protected readonly session = inject(SessionService);
}
