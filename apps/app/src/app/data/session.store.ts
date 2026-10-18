import { Injectable, computed, signal } from '@angular/core';
import type { Role } from '@pm/models';
import { LOCATIONS, USERS } from './seed';

/** Who is signed in and which location they are looking at. */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  /** Prototype-only: the header lets you switch roles to preview each view. */
  readonly role = signal<Role>('manager');
  readonly locationId = signal(LOCATIONS[0].id);
  /** Staff land on the opening checklist when they sign in during a shift. */
  readonly checklistFirst = signal(true);

  readonly user = computed(() => USERS[this.role()]);
  readonly location = computed(() => LOCATIONS.find((l) => l.id === this.locationId()) ?? LOCATIONS[0]);
  readonly isEmployee = computed(() => this.role() === 'employee');
  readonly locations = LOCATIONS;
}
