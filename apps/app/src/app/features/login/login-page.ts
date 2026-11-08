import { Component, inject, input, isDevMode, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { Logo } from '@pm/ui';
import { AuthStore, type LoginResult } from '../../data/auth.store';

const ERRORS: Record<Exclude<LoginResult, 'ok'>, string> = {
  invalid: 'Email-i ose fjalëkalimi është i gabuar.',
  throttled: 'Shumë përpjekje. Prit një minutë dhe provo përsëri.',
  offline: 'Nuk u lidh me serverin. Kontrollo lidhjen dhe provo përsëri.',
};

/** Sign-in form. Accounts are created by an administrator; there is no self sign-up. */
@Component({
  selector: 'pm-login-page',
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    Logo,
  ],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export default class LoginPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  /** Query params. */
  readonly returnUrl = input<string>();
  readonly expired = input<string>();

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  /** Seeded demo accounts, shown in dev builds only. */
  protected readonly demo = isDevMode()
    ? [
        { label: 'Pronari', email: 'elena@tabernaalba.test' },
        { label: 'Menaxheri', email: 'daniel@tabernaalba.test' },
        { label: 'Stafi', email: 'lucia@tabernaalba.test' },
      ]
    : [];

  protected fillDemo(email: string) {
    this.email.set(email);
    this.password.set('taberna-demo');
    this.error.set('');
  }

  protected async submit() {
    if (this.busy() || !this.email().trim() || !this.password()) return;
    this.busy.set(true);
    this.error.set('');
    const result = await this.auth.login({
      email: this.email().trim(),
      password: this.password(),
    });
    this.busy.set(false);
    if (result !== 'ok') {
      this.error.set(ERRORS[result]);
      return;
    }
    // Only follow in-app paths, never an absolute URL from the query string.
    const target = this.returnUrl();
    await this.router.navigateByUrl(
      target?.startsWith('/') && !target.startsWith('//') ? target : '/',
    );
  }
}
