import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { AdminOrganizationDetail } from '@pm/contracts';
import { AdminApi, apiError } from '../../core/admin-api';

/** New organization plus its first owner. An existing email is reused, so the password may stay empty. */
@Component({
  selector: 'pm-create-organization-dialog',
  imports: [FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Krijo organizatë</h2>
    <form mat-dialog-content (ngSubmit)="submit()" id="create-org" class="form">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Emri i organizatës</mat-label>
        <input matInput name="name" required [ngModel]="name()" (ngModelChange)="name.set($event)" />
      </mat-form-field>
      <p class="hint">Pronari i parë</p>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Emri i plotë</mat-label>
        <input matInput name="owner" required [ngModel]="ownerName()" (ngModelChange)="ownerName.set($event)" />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Email</mat-label>
        <input matInput type="email" name="email" required [ngModel]="email()" (ngModelChange)="email.set($event)" />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Fjalëkalimi fillestar</mat-label>
        <input matInput type="text" name="password" autocomplete="off" [ngModel]="password()" (ngModelChange)="password.set($event)" />
        <mat-hint>Të paktën 8 shenja. Bosh nëse email-i ka tashmë llogari.</mat-hint>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Titulli (opsional)</mat-label>
        <input matInput name="title" placeholder="Pronare" [ngModel]="title()" (ngModelChange)="title.set($event)" />
      </mat-form-field>
      @if (error()) {
        <p class="pm-banner tone-crit" role="alert">{{ error() }}</p>
      }
    </form>
    <div mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>Anulo</button>
      <button matButton="filled" type="submit" form="create-org" [disabled]="busy() || !valid()">
        {{ busy() ? 'Duke krijuar…' : 'Krijo' }}
      </button>
    </div>
  `,
  styles: `
    .form { display: flex; flex-direction: column; gap: var(--space-3); padding-top: var(--space-2) !important; }
    .hint { margin: var(--space-2) 0 0; font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-neutral-700); }
  `,
})
export class CreateOrganizationDialog {
  private readonly api = inject(AdminApi);
  private readonly ref = inject<MatDialogRef<CreateOrganizationDialog, AdminOrganizationDetail>>(MatDialogRef);

  protected readonly name = signal('');
  protected readonly ownerName = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly title = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected valid(): boolean {
    const pw = this.password();
    return !!this.name().trim() && !!this.ownerName().trim() && this.email().includes('@') && (!pw || pw.length >= 8);
  }

  protected submit() {
    if (this.busy() || !this.valid()) return;
    this.busy.set(true);
    this.error.set('');
    this.api
      .createOrganization({
        name: this.name().trim(),
        owner: {
          name: this.ownerName().trim(),
          email: this.email().trim(),
          ...(this.password() ? { password: this.password() } : {}),
          ...(this.title().trim() ? { title: this.title().trim() } : {}),
        },
      })
      .subscribe({
        next: (org) => this.ref.close(org),
        error: (err: unknown) => {
          this.busy.set(false);
          this.error.set(apiError(err));
        },
      });
  }
}
