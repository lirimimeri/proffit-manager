import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import type { AdminOrganization, AdminOrganizationDetail } from '@pm/contracts';
import { IntPipe, PageHeader, ToastService } from '@pm/ui';
import { CreateOrganizationDialog } from './create-organization-dialog';

/** Every organization on the platform, with basic usage. */
@Component({
  selector: 'pm-organizations-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, IntPipe, PageHeader],
  templateUrl: './organizations-page.html',
  styleUrl: './organizations-page.scss',
})
export default class OrganizationsPage {
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly orgs = httpResource<AdminOrganization[]>(() => '/api/admin/organizations', { defaultValue: [] });
  protected readonly query = signal('');

  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    const all = [...this.orgs.value()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return q ? all.filter((o) => o.name.toLowerCase().includes(q)) : all;
  });

  protected readonly totals = computed(() => {
    const all = this.orgs.value();
    const weekAgo = Date.now() - 7 * 86_400_000;
    return {
      orgs: all.length,
      members: all.reduce((sum, o) => sum + o.memberCount, 0),
      activeWeek: all.filter((o) => o.lastLoginAt && Date.parse(o.lastLoginAt) > weekAgo).length,
    };
  });

  protected create() {
    this.dialog
      .open<CreateOrganizationDialog, void, AdminOrganizationDetail>(CreateOrganizationDialog, { width: '480px' })
      .afterClosed()
      .subscribe((created) => {
        if (!created) return;
        this.toast.show(`U krijua „${created.name}”`);
        this.router.navigate(['/organizations', created.id]);
      });
  }
}
