import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import type { Alert, Role } from '@pm/models';
import { AlertCard, Logo, ToastService } from '@pm/ui';
import { AlertsStore } from '../data/alerts.store';
import { AuthStore } from '../data/auth.store';
import { MenuStore } from '../data/menu.store';
import { SessionStore } from '../data/session.store';
import { TasksStore } from '../data/tasks.store';
import { TODAY } from '../data/seed';

interface NavItem {
  path: string;
  label: string;
  badge?: () => string;
}

/** Sticky header with location, notifications, the account menu (dev: role preview) and the pill navigation. */
@Component({
  selector: 'pm-shell',
  imports: [
    DatePipe, RouterOutlet, RouterLink, RouterLinkActive,
    MatButtonModule, MatButtonToggleModule, MatMenuModule, MatSelectModule,
    AlertCard, Logo,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly session = inject(SessionStore);
  protected readonly tasks = inject(TasksStore);
  protected readonly alerts = inject(AlertsStore);
  private readonly menu = inject(MenuStore);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly today = TODAY;
  private readonly roleLabels: Record<Role, string> = { owner: 'Pronari', manager: 'Menaxheri', employee: 'Stafi' };
  /** Dev-only role preview; empty in production builds and for staff. */
  protected readonly roles = computed(() => this.session.previewableRoles().map((id) => ({ id, label: this.roleLabels[id] })));

  private readonly managerNav: NavItem[] = [
    { path: '/overview', label: 'Përmbledhje' },
    { path: '/inventory', label: 'Inventari', badge: () => String(this.session.location().lowStockCount) },
    { path: '/sales', label: 'Shitjet ditore' },
    { path: '/deliveries', label: 'Dorëzimet & Blerjet' },
    { path: '/menus', label: 'Menutë & Përbërësit' },
    { path: '/impact', label: 'Përfitueshmëria', badge: () => String(this.menu.affected.length) },
    { path: '/suppliers', label: 'Furnitorët' },
    { path: '/expenses', label: 'Shpenzimet' },
    { path: '/reports', label: 'Raportet' },
    { path: '/settings', label: 'Cilësimet' },
  ];
  private readonly employeeNav: NavItem[] = [
    { path: '/tasks', label: 'Detyrat e sotme', badge: () => (this.tasks.left() ? String(this.tasks.left()) : '') },
    { path: '/inventory', label: 'Inventari' },
  ];

  protected readonly nav = computed(() => (this.session.isEmployee() ? this.employeeNav : this.managerNav));
  protected readonly taskRing = computed(() => `conic-gradient(#fff ${Math.round(this.tasks.progress() * 360)}deg, rgba(255,255,255,.3) 0)`);

  protected setRole(role: Role) {
    this.session.previewAs(role);
    this.router.navigateByUrl(role === 'employee' ? '/tasks' : '/overview');
  }

  protected setLocation(id: string) {
    this.session.locationId.set(id);
    this.toast.show('Po shfaqet ' + this.session.location().label);
  }

  protected open(alert: Alert) {
    if (alert.link) this.router.navigate([alert.link.path], { queryParams: alert.link.query });
    else if (alert.pendingMessage) this.toast.show(alert.pendingMessage);
  }

  protected openProfile() {
    this.router.navigateByUrl(this.session.isEmployee() ? '/tasks' : '/settings');
  }

  protected logout() {
    this.auth.logout();
  }
}
