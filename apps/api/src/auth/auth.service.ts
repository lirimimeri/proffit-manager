import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { AuthTokens, SessionInfo } from '@pm/contracts';
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { normalizeEmail } from '../accounts/accounts';
import type { Env } from '../config/env';
import { DB, type Db } from '../db/db';
import {
  locations,
  memberships,
  organizations,
  refreshTokens,
  users,
} from '../db/schema';
import type { AccessClaims, AuthUser } from './auth-user';
import { verifyAgainstDummy, verifyPassword } from './password';

/** Tokens issued by login and refresh. The refresh token goes in an httpOnly cookie, never in the body. */
export interface IssuedTokens extends AuthTokens {
  refreshToken: string;
  refreshExpiresAt: Date;
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
  ).toUpperCase();
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Checks the password and signs the user in to their first organization. */
  async login(email: string, password: string): Promise<IssuedTokens> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, normalizeEmail(email)));
    const ok =
      user && !user.disabled
        ? await verifyPassword(user.passwordHash, password)
        : await verifyAgainstDummy(password);
    if (!ok || !user)
      throw new UnauthorizedException('Invalid email or password');

    // Multi-organization users get an organization picker later; for now the oldest membership wins.
    const [membership] = await this.db
      .select()
      .from(memberships)
      .where(eq(memberships.userId, user.id))
      .orderBy(asc(memberships.createdAt))
      .limit(1);
    if (!membership)
      throw new UnauthorizedException('Invalid email or password');

    return this.issue(user.id, membership.orgId);
  }

  /** Rotates a refresh token. Presenting an already-used token revokes every session of that user. */
  async refresh(token: string | undefined): Promise<IssuedTokens> {
    if (!token) throw new UnauthorizedException();
    const [row] = await this.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256(token)));
    if (!row) throw new UnauthorizedException();

    if (row.revokedAt) {
      // Token reuse: someone replayed a rotated token, so treat every session of this user as stolen.
      await this.revokeAll(row.userId);
      throw new UnauthorizedException();
    }
    if (row.expiresAt <= new Date()) throw new UnauthorizedException();

    // Revoke atomically so two parallel refreshes can't both succeed.
    const revoked = await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.id, row.id), isNull(refreshTokens.revokedAt)))
      .returning({ id: refreshTokens.id });
    if (!revoked.length) throw new UnauthorizedException();

    return this.issue(row.userId, row.orgId);
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.tokenHash, sha256(token)),
          isNull(refreshTokens.revokedAt),
        ),
      );
  }

  async revokeAll(userId: string): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.userId, userId),
          isNull(refreshTokens.revokedAt),
          gt(refreshTokens.expiresAt, new Date()),
        ),
      );
  }

  async session(auth: AuthUser): Promise<SessionInfo> {
    const [row] = await this.db
      .select({
        user: users,
        membership: memberships,
        organization: organizations,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .innerJoin(organizations, eq(organizations.id, memberships.orgId))
      .where(
        and(
          eq(memberships.userId, auth.userId),
          eq(memberships.orgId, auth.orgId),
        ),
      );
    if (!row || row.user.disabled) throw new UnauthorizedException();

    const allowed = row.membership.locationIds;
    const locs = await this.db
      .select({ id: locations.id, label: locations.label })
      .from(locations)
      .where(eq(locations.orgId, auth.orgId))
      .orderBy(asc(locations.position));

    const { user, membership, organization } = row;
    return {
      user: {
        id: user.id,
        name: user.name,
        firstName: user.firstName,
        initials: initials(user.name),
        role: membership.role,
        title: membership.title,
        shortName: user.shortName,
      },
      organization: { id: organization.id, name: organization.name },
      locations: allowed ? locs.filter((l) => allowed.includes(l.id)) : locs,
    };
  }

  /** Signs an access token from the current membership, so role changes apply on the next refresh. */
  private async issue(userId: string, orgId: string): Promise<IssuedTokens> {
    const [m] = await this.db
      .select({
        role: memberships.role,
        locationIds: memberships.locationIds,
        disabled: users.disabled,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.userId, userId), eq(memberships.orgId, orgId)));
    if (!m || m.disabled) throw new UnauthorizedException();

    const expiresIn = this.config.get('ACCESS_TOKEN_TTL', { infer: true });
    const claims: AccessClaims = {
      sub: userId,
      org: orgId,
      role: m.role,
      locs: m.locationIds,
    };
    const accessToken = await this.jwt.signAsync(claims, { expiresIn });

    const refreshToken = randomBytes(32).toString('base64url');
    const refreshExpiresAt = new Date(
      Date.now() +
        this.config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true }) * 86_400_000,
    );
    await this.db.insert(refreshTokens).values({
      userId,
      orgId,
      tokenHash: sha256(refreshToken),
      expiresAt: refreshExpiresAt,
    });

    return { accessToken, expiresIn, refreshToken, refreshExpiresAt };
  }
}
