import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Logo } from '@pm/ui';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'pm-shell',
  imports: [RouterOutlet, RouterLink, MatButtonModule, Logo],
  template: `
    <header>
      <a routerLink="/" class="brand"><pm-logo [size]="20" /><span class="tag">Admin</span></a>
      <span class="who">{{ auth.session()?.user?.name }}</span>
      <button matButton="outlined" type="button" (click)="auth.logout()">Dil</button>
    </header>
    <main><router-outlet /></main>
  `,
  styles: `
    :host { display: block; min-height: 100vh; background: var(--color-bg); }
    header {
      position: sticky; top: 0; z-index: 10;
      display: flex; align-items: center; gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
      background: var(--surface); border-bottom: 1px solid var(--line);
    }
    .brand { display: flex; align-items: center; gap: var(--space-2); margin-right: auto; color: inherit; text-decoration: none; }
    .tag {
      font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      padding: 2px 8px; border-radius: 999px; background: var(--color-accent-100); color: var(--color-accent);
    }
    .who { font-size: 14px; color: var(--color-neutral-700); }
    main { max-width: 1100px; margin: 0 auto; padding: var(--space-6) var(--space-4); display: flex; flex-direction: column; gap: var(--space-4); }
    @media (max-width: 480px) { .who { display: none; } }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
}
