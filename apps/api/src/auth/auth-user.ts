import {
  SetMetadata,
  createParamDecorator,
  type ExecutionContext,
} from '@nestjs/common';
import type { Role } from '@pm/models';

/** The signed-in user as read from a verified access token. */
export interface AuthUser {
  userId: string;
  /** Tenant: every query must filter by this organization. */
  orgId: string;
  role: Role;
  /** Locations the user may see; null means every location. */
  locationIds: string[] | null;
  /** Platform admin (see `@SuperAdmin()`); never widens access to tenant data. Absent means false. */
  superadmin?: boolean;
}

/** Claims carried in the access token. */
export interface AccessClaims {
  sub: string;
  org: string;
  role: Role;
  locs: string[] | null;
  /** Present (true) only for superadmins. */
  sa?: true;
}

export const toAuthUser = (c: AccessClaims): AuthUser => ({
  userId: c.sub,
  orgId: c.org,
  role: c.role,
  locationIds: c.locs ?? null,
  ...(c.sa === true ? { superadmin: true } : {}),
});

export const IS_PUBLIC = 'pm:isPublic';
/** Skips the access-token check (login, refresh, health). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const ROLES = 'pm:roles';
/** Restricts a controller or handler to these roles. Without it, any signed-in user may call it. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

/** Roles that see the management screens; mirrors `managersOnly` in the Angular routes. */
export const MANAGERS: Role[] = ['owner', 'manager'];

export const SUPERADMIN = 'pm:superadmin';
/**
 * Restricts a controller or handler to platform superadmins (`/api/admin`). Organization
 * roles don't count: an owner without the flag gets 403. Admin routes must take their
 * organization from the URL, never from `CurrentUser().orgId`.
 */
export const SuperAdmin = () => SetMetadata(SUPERADMIN, true);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => {
    const user = ctx.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!user) throw new Error('CurrentUser used on a public route');
    return user;
  },
);
