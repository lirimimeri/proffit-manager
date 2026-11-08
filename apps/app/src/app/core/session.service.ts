import {
  Injectable,
  computed,
  inject,
  isDevMode,
  linkedSignal,
  signal,
} from '@angular/core';
import type { Location, Role, User } from '@pm/models';
import { AuthService } from './auth.service';
import { LOCATIONS } from '../data/seed';

const RANK: Record<Role, number> = { employee: 0, manager: 1, owner: 2 };

/** Who is signed in and which location they are looking at. */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly auth = inject(AuthService);

  /** The role from the server. The API enforces it whatever the UI previews. */
  readonly realRole = computed<Role>(
    () => this.auth.session()?.user.role ?? 'employee',
  );
  /** Dev-only: preview the app as a lower role (e.g. a manager checking the staff view). */
  readonly previewRole = signal<Role | null>(null);
  readonly role = computed<Role>(() => this.previewRole() ?? this.realRole());
  /** Roles the header may preview, from the real role down. Empty outside dev mode. */
  readonly previewableRoles = computed<Role[]>(() =>
    isDevMode() && this.realRole() !== 'employee'
      ? (['owner', 'manager', 'employee'] as Role[]).filter(
          (r) => RANK[r] <= RANK[this.realRole()],
        )
      : [],
  );

  /** Staff land on the opening checklist when they sign in during a shift. */
  readonly checklistFirst = signal(true);

  readonly user = computed<User>(() => {
    const u = this.auth.session()?.user;
    if (!u) throw new Error('SessionService.user read while signed out');
    return { ...u, role: this.role() };
  });
  readonly organization = computed(
    () => this.auth.session()?.organization.name ?? '',
  );

  /** Locations the user may see. Inventory figures still come from the mock stock data until that store moves to the API. */
  readonly locations = computed<(Location & { scale: number })[]>(() =>
    (this.auth.session()?.locations ?? []).map((l) => ({
      inventoryValue: 0,
      lowStockCount: 0,
      scale: 1,
      ...LOCATIONS.find((s) => s.id === l.id),
      ...l,
    })),
  );
  readonly locationId = linkedSignal(() => this.locations()[0]?.id ?? '');
  /** The selected location. An organization without locations is treated as one restaurant-wide location. */
  readonly location = computed<Location & { scale: number }>(
    () =>
      this.locations().find((l) => l.id === this.locationId()) ??
      this.locations()[0] ?? {
        id: '',
        label: this.organization(),
        inventoryValue: 0,
        lowStockCount: 0,
        scale: 1,
      },
  );
  /** "Organization · Location" for page subtitles; just the organization when it has no locations. */
  readonly place = computed(() =>
    this.locations().length
      ? `${this.organization()} · ${this.location().label}`
      : this.organization(),
  );
  readonly isEmployee = computed(() => this.role() === 'employee');

  previewAs(role: Role) {
    this.previewRole.set(role === this.realRole() ? null : role);
  }
}
