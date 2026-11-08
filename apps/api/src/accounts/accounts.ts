import type { Role } from '@pm/models';
import { eq } from 'drizzle-orm';
import { MIN_PASSWORD_LENGTH, hashPassword } from '../auth/password';
import type { Db } from '../db/db';
import { memberships, organizations, users } from '../db/schema';

// Account provisioning shared by the seed, the create-account CLI and `/api/admin`.

/** Invalid provisioning input; `/api/admin` answers it with 400. */
export class AccountError extends Error {}

export interface NewAccount {
  email: string;
  /** Required when the email has no account yet; ignored otherwise. */
  password?: string;
  name: string;
  /** Defaults to the first word of `name`. */
  firstName?: string;
  /** Defaults to "First L.". */
  shortName?: string;
}

export interface NewMembership {
  role: Role;
  title?: string;
  /** Omit for access to every location. */
  locationIds?: string[];
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function defaultShortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1
    ? `${parts[0]} ${parts[parts.length - 1][0]}.`
    : parts[0];
}

export async function createOrganization(
  db: Db,
  name: string,
): Promise<string> {
  const [org] = await db
    .insert(organizations)
    .values({ name })
    .returning({ id: organizations.id });
  return org.id;
}

/** Creates a user, or reuses the one with this email, and gives them a role in the organization. */
export async function addMember(
  db: Db,
  orgId: string,
  account: NewAccount,
  membership: NewMembership,
): Promise<string> {
  const email = normalizeEmail(account.email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    throw new AccountError(`Invalid email: ${account.email}`);

  return db.transaction(async (tx) => {
    let [user] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email));
    if (!user) {
      const password = account.password ?? '';
      if (password.length < MIN_PASSWORD_LENGTH)
        throw new AccountError(
          `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
        );
      const name = account.name.trim();
      [user] = await tx
        .insert(users)
        .values({
          email,
          passwordHash: await hashPassword(password),
          name,
          firstName: account.firstName ?? name.split(/\s+/)[0],
          shortName: account.shortName ?? defaultShortName(name),
        })
        .returning({ id: users.id });
    }
    await tx
      .insert(memberships)
      .values({
        userId: user.id,
        orgId,
        role: membership.role,
        title: membership.title ?? '',
        locationIds: membership.locationIds ?? null,
      })
      .onConflictDoUpdate({
        target: [memberships.userId, memberships.orgId],
        set: {
          role: membership.role,
          title: membership.title ?? '',
          locationIds: membership.locationIds ?? null,
        },
      });
    return user.id;
  });
}

/** Grants or removes platform admin rights (`/api/admin`). Returns false if no user has this email. */
export async function setSuperadmin(
  db: Db,
  email: string,
  superadmin: boolean,
): Promise<boolean> {
  const rows = await db
    .update(users)
    .set({ superadmin })
    .where(eq(users.email, normalizeEmail(email)))
    .returning({ id: users.id });
  return rows.length > 0;
}
