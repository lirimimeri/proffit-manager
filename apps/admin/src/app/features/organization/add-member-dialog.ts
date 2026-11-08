import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import type { AdminMember } from '@pm/contracts';
import type { Role } from '@pm/models';
import { AdminApi, apiError } from '../../core/admin-api';

export interface AddMemberData {
  orgId: string;
  locations: { id: string; label: string }[];
}

/** Adds a user to the organization; an existing member gets their role and locations updated. */
@Component({
  selector: 'pm-add-member-dialog',
  imports: [FormsModule, MatButtonModule, MatCheckboxModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Shto anëtar</h2>
    <form mat-dialog-content (ngSubmit)="submit()" id="add-member" class="form">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Emri i plotë</mat-label>
        <input matInput name="name" required [ngModel]="name()" (ngModelChange)="name.set($event)" />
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
        <mat-label>Roli</mat-label>
        <mat-select name="role" [ngModel]="role()" (ngModelChange)="role.set($event)">
          <mat-option value="owner">Pronar</mat-option>
          <mat-option value="manager">Menaxher</mat-option>
          <mat-option value="employee">Staf</mat-option>
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Titulli (opsional)</mat-label>
        <input matInput name="title" [ngModel]="title()" (ngModelChange)="title.set($event)" />
      </mat-form-field>
      @if (data.locations.length) {
        <fieldset>
          <legend>Lokacionet</legend>
          <mat-checkbox name="all" [ngModel]="allLocations()" (ngModelChange)="allLocations.set($event)">Të gjitha</mat-checkbox>
          @if (!allLocations()) {
            @for (l of data.locations; track l.id) {
              <mat-checkbox [checked]="picked().includes(l.id)" (change)="toggle(l.id, $event.checked)">{{ l.label }}</mat-checkbox>
            }
          }
        </fieldset>
      }
      @if (error()) {
        <p class="pm-banner tone-crit" role="alert">{{ error() }}</p>
      }
    </form>
    <div mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>Anulo</button>
      <button matButton="filled" type="submit" form="add-member" [disabled]="busy() || !valid()">
        {{ busy() ? 'Duke shtuar…' : 'Shto' }}
      </button>
    </div>
  `,
  styles: `
    .form { display: flex; flex-direction: column; gap: var(--space-3); padding-top: var(--space-2) !important; }
    fieldset { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: var(--radius-md); padding: var(--space-2) var(--space-3); margin: 0; }
    legend { font-size: 13px; color: var(--color-neutral-700); padding: 0 4px; }
  `,
})
export class AddMemberDialog {
  private readonly api = inject(AdminApi);
  private readonly ref = inject<MatDialogRef<AddMemberDialog, AdminMember>>(MatDialogRef);
  protected readonly data = inject<AddMemberData>(MAT_DIALOG_DATA);

  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly role = signal<Role>('employee');
  protected readonly title = signal('');
  protected readonly allLocations = signal(true);
  protected readonly picked = signal<string[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected toggle(id: string, on: boolean) {
    this.picked.update((ids) => (on ? [...ids, id] : ids.filter((x) => x !== id)));
  }

  protected valid(): boolean {
    const pw = this.password();
    return (
      !!this.name().trim() &&
      this.email().includes('@') &&
      (!pw || pw.length >= 8) &&
      (this.allLocations() || this.picked().length > 0)
    );
  }

  protected submit() {
    if (this.busy() || !this.valid()) return;
    this.busy.set(true);
    this.error.set('');
    this.api
      .addMember(this.data.orgId, {
        name: this.name().trim(),
        email: this.email().trim(),
        role: this.role(),
        ...(this.password() ? { password: this.password() } : {}),
        ...(this.title().trim() ? { title: this.title().trim() } : {}),
        ...(this.allLocations() ? {} : { locationIds: this.picked() }),
      })
      .subscribe({
        next: (m) => this.ref.close(m),
        error: (err: unknown) => {
          this.busy.set(false);
          this.error.set(apiError(err));
        },
      });
  }
}
