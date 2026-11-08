import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import type { AdminMember, AdminOrganizationDetail } from '@pm/contracts';
import type { Role } from '@pm/models';
import { IntPipe, PageHeader, Pill, ToastService, type UiTone } from '@pm/ui';
import { AdminApi, apiError } from '../../core/admin-api';
import { AuthService } from '../../core/auth.service';
import { AddMemberDialog, type AddMemberData } from './add-member-dialog';

const ROLE_LABEL: Record<Role, string> = { owner: 'Pronar', manager: 'Menaxher', employee: 'Staf' };
const ROLE_TONE: Record<Role, UiTone> = { owner: 'accent', manager: 'strong', employee: 'neutral' };

/** One organization: its members and locations, adding members, disabling users. */
@Component({
  selector: 'pm-organization-page',
  imports: [DatePipe, RouterLink, MatButtonModule, IntPipe, PageHeader, Pill],
  templateUrl: './organization-page.html',
  styleUrl: './organization-page.scss',
})
export default class OrganizationPage {
  private readonly api = inject(AdminApi);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  /** Route param. */
  readonly id = input.required<string>();

  protected readonly org = httpResource<AdminOrganizationDetail>(() => `/api/admin/organizations/${this.id()}`);
  protected readonly busyUser = signal<string | null>(null);
  protected readonly roleLabel = ROLE_LABEL;
  protected readonly roleTone = ROLE_TONE;
  protected readonly myId = computed(() => this.auth.session()?.user.id);

  protected locationLabels(m: AdminMember, org: AdminOrganizationDetail): string {
    if (!m.locationIds) return 'Të gjitha';
    return m.locationIds.map((id) => org.locations.find((l) => l.id === id)?.label ?? id).join(', ');
  }

  protected addMember(org: AdminOrganizationDetail) {
    this.dialog
      .open<AddMemberDialog, AddMemberData, AdminMember>(AddMemberDialog, {
        width: '480px',
        data: { orgId: org.id, locations: org.locations },
      })
      .afterClosed()
      .subscribe((m) => {
        if (!m) return;
        this.toast.show(`${m.name} u shtua si ${ROLE_LABEL[m.role].toLowerCase()}`);
        this.org.reload();
      });
  }

  protected toggleDisabled(m: AdminMember) {
    if (this.busyUser()) return;
    const disabled = !m.disabled;
    if (disabled && !confirm(`Të çaktivizohet ${m.name}? Do të nxirret nga të gjitha organizatat.`)) return;
    this.busyUser.set(m.id);
    this.api.setDisabled(m.id, disabled).subscribe({
      next: () => {
        this.busyUser.set(null);
        this.toast.show(disabled ? `${m.name} u çaktivizua` : `${m.name} u aktivizua`);
        this.org.reload();
      },
      error: (err: unknown) => {
        this.busyUser.set(null);
        this.toast.show(apiError(err));
      },
    });
  }
}
