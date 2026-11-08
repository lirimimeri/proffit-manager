import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AddMemberRequest,
  AdminMember,
  AdminOrganization,
  AdminOrganizationDetail,
  AdminUser,
  CreateOrganizationRequest,
} from '@pm/contracts';
import { asc, count, eq, max } from 'drizzle-orm';
import {
  AccountError,
  addMember,
  createOrganization,
  normalizeEmail,
} from '../accounts/accounts';
import type { AuthUser } from '../auth/auth-user';
import { AuthService } from '../auth/auth.service';
import { DB, type Db } from '../db/db';
import { locations, memberships, organizations, users } from '../db/schema';

const iso = (d: Date | string | null): string | null =>
  d === null ? null : new Date(d).toISOString();

const userColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  disabled: users.disabled,
  superadmin: users.superadmin,
  lastLoginAt: users.lastLoginAt,
  createdAt: users.createdAt,
};

type UserRow = {
  id: string;
  email: string;
  name: string;
  disabled: boolean;
  superadmin: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
};

/** Serializes the dates; any extra columns (a membership's role, …) pass through. */
const toAdminUser = <T extends UserRow>(
  u: T,
): Omit<T, 'lastLoginAt' | 'createdAt'> & AdminUser => ({
  ...u,
  lastLoginAt: iso(u.lastLoginAt),
  createdAt: new Date(u.createdAt).toISOString(),
});

/**
 * Platform administration across organizations. Every method takes the target
 * organization or user explicitly; nothing here reads the caller's own `orgId`.
 */
@Injectable()
export class AdminService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly auth: AuthService,
  ) {}

  async listOrganizations(): Promise<AdminOrganization[]> {
    const rows = await this.db
      .select({
        id: organizations.id,
        name: organizations.name,
        createdAt: organizations.createdAt,
        memberCount: count(memberships.userId),
        lastLoginAt: max(users.lastLoginAt),
      })
      .from(organizations)
      .leftJoin(memberships, eq(memberships.orgId, organizations.id))
      .leftJoin(users, eq(users.id, memberships.userId))
      .groupBy(organizations.id)
      .orderBy(asc(organizations.createdAt), asc(organizations.name));
    return rows.map((r) => ({
      ...r,
      createdAt: new Date(r.createdAt).toISOString(),
      lastLoginAt: iso(r.lastLoginAt),
    }));
  }

  async getOrganization(orgId: string): Promise<AdminOrganizationDetail> {
    const [org] = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.id, orgId));
    if (!org) throw new NotFoundException();

    const members = await this.db
      .select({
        ...userColumns,
        role: memberships.role,
        title: memberships.title,
        locationIds: memberships.locationIds,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(memberships.orgId, orgId))
      .orderBy(asc(memberships.createdAt), asc(users.name));
    const locs = await this.db
      .select({ id: locations.id, label: locations.label })
      .from(locations)
      .where(eq(locations.orgId, orgId))
      .orderBy(asc(locations.position));

    const logins = members
      .map((m) => m.lastLoginAt)
      .filter((d): d is Date => d !== null)
      .map((d) => new Date(d).getTime());
    return {
      id: org.id,
      name: org.name,
      createdAt: new Date(org.createdAt).toISOString(),
      memberCount: members.length,
      lastLoginAt: logins.length
        ? new Date(Math.max(...logins)).toISOString()
        : null,
      members: members.map(toAdminUser),
      locations: locs,
    };
  }

  /** Creates an organization with its first owner (a new account, or an existing user by email). */
  async createOrganization(
    req: CreateOrganizationRequest,
  ): Promise<AdminOrganizationDetail> {
    // Check the owner first so a bad request doesn't leave an empty organization behind.
    if (!req.owner.password && !(await this.userExists(req.owner.email)))
      throw new BadRequestException('A password is required for a new user');

    const orgId = await createOrganization(this.db, req.name.trim());
    try {
      await addMember(this.db, orgId, req.owner, {
        role: 'owner',
        title: req.owner.title,
      });
    } catch (err) {
      await this.db.delete(organizations).where(eq(organizations.id, orgId));
      throw badRequest(err);
    }
    return this.getOrganization(orgId);
  }

  /** Adds a user to an organization, or updates the role of an existing member. */
  async addMember(orgId: string, req: AddMemberRequest): Promise<AdminMember> {
    const detail = await this.getOrganization(orgId);
    const known = new Set(detail.locations.map((l) => l.id));
    const unknown = req.locationIds?.filter((id) => !known.has(id)) ?? [];
    if (unknown.length)
      throw new BadRequestException(`Unknown locations: ${unknown.join(', ')}`);

    let userId: string;
    try {
      userId = await addMember(this.db, orgId, req, {
        role: req.role,
        title: req.title,
        locationIds: req.locationIds,
      });
    } catch (err) {
      throw badRequest(err);
    }
    const member = (await this.getOrganization(orgId)).members.find(
      (m) => m.id === userId,
    );
    if (!member) throw new NotFoundException();
    return member;
  }

  /** Disables or re-enables a user everywhere. Disabling also revokes their refresh tokens. */
  async setDisabled(
    actor: AuthUser,
    userId: string,
    disabled: boolean,
  ): Promise<AdminUser> {
    if (disabled && userId === actor.userId)
      throw new BadRequestException('You cannot disable yourself');
    const [user] = await this.db
      .update(users)
      .set({ disabled })
      .where(eq(users.id, userId))
      .returning(userColumns);
    if (!user) throw new NotFoundException();
    if (disabled) await this.auth.revokeAll(userId);
    return toAdminUser(user);
  }

  private async userExists(email: string): Promise<boolean> {
    const [u] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizeEmail(email)));
    return !!u;
  }
}

function badRequest(err: unknown): unknown {
  return err instanceof AccountError ? new BadRequestException(err.message) : err;
}
