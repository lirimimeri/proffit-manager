import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import { addMember } from '../accounts/accounts';
import type { Env } from '../config/env';
import type { Db } from '../db/db';
import { memberships, refreshTokens, users } from '../db/schema';
import { DEMO_EMAILS, seedDemo } from '../db/seed-demo';
import { createTestDb } from '../testing/test-db';
import type { AccessClaims } from './auth-user';
import { AuthService, initials } from './auth.service';

const PASSWORD = 'correct-horse';
const SECRET = 'x'.repeat(32);

describe('AuthService', () => {
  let db: Db;
  let close: () => Promise<void>;
  let orgId: string;
  let auth: AuthService;
  const jwt = new JwtService({ secret: SECRET });

  beforeAll(async () => {
    ({ db, close } = await createTestDb());
    orgId = await seedDemo(db, PASSWORD);
    const env: Partial<Env> = {
      ACCESS_TOKEN_TTL: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
    };
    const config = {
      get: (key: keyof Env) => env[key],
    } as unknown as ConfigService<Env, true>;
    auth = new AuthService(db, jwt, config);
  });

  afterAll(() => close());

  describe('login', () => {
    it('issues an access token carrying the org and role, and a refresh token', async () => {
      const t = await auth.login(DEMO_EMAILS.manager, PASSWORD);
      const claims = await jwt.verifyAsync<AccessClaims>(t.accessToken);
      expect(claims).toMatchObject({ org: orgId, role: 'manager', locs: null });
      expect(t.expiresIn).toBe(900);
      expect(t.refreshToken).toMatch(/^[\w-]{43}$/);
    });

    it('ignores email case and surrounding spaces', async () => {
      await expect(
        auth.login('  Daniel@TabernaAlba.TEST ', PASSWORD),
      ).resolves.toBeTruthy();
    });

    it('stores only a hash of the refresh token', async () => {
      const t = await auth.login(DEMO_EMAILS.owner, PASSWORD);
      const rows = await db
        .select({ hash: refreshTokens.tokenHash })
        .from(refreshTokens);
      expect(rows.some((r) => r.hash === t.refreshToken)).toBe(false);
    });

    it.each([
      ['a wrong password', DEMO_EMAILS.manager, 'wrong'],
      ['an unknown email', 'nobody@tabernaalba.test', PASSWORD],
    ])('rejects %s with the same error', async (_, email, password) => {
      await expect(auth.login(email, password)).rejects.toThrow(
        'Invalid email or password',
      );
    });

    it('rejects a disabled user', async () => {
      await db
        .update(users)
        .set({ disabled: true })
        .where(eq(users.email, DEMO_EMAILS.employee));
      await expect(
        auth.login(DEMO_EMAILS.employee, PASSWORD),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      await db
        .update(users)
        .set({ disabled: false })
        .where(eq(users.email, DEMO_EMAILS.employee));
    });
  });

  describe('refresh', () => {
    it('rotates the token: the new one works, the old one is spent', async () => {
      const first = await auth.login(DEMO_EMAILS.manager, PASSWORD);
      const second = await auth.refresh(first.refreshToken);
      expect(second.refreshToken).not.toBe(first.refreshToken);
      await expect(auth.refresh(second.refreshToken)).resolves.toBeTruthy();
    });

    it('treats reuse of a spent token as theft and revokes every session of the user', async () => {
      const first = await auth.login(DEMO_EMAILS.owner, PASSWORD);
      const second = await auth.refresh(first.refreshToken);
      await expect(auth.refresh(first.refreshToken)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      await expect(auth.refresh(second.refreshToken)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('rejects a missing, unknown or expired token', async () => {
      await expect(auth.refresh(undefined)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      await expect(auth.refresh('not-a-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      const t = await auth.login(DEMO_EMAILS.manager, PASSWORD);
      await db
        .update(refreshTokens)
        .set({ expiresAt: new Date(Date.now() - 1000) });
      await expect(auth.refresh(t.refreshToken)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('picks up a role change from the membership', async () => {
      const t = await auth.login(DEMO_EMAILS.employee, PASSWORD);
      const [lucia] = await db
        .select()
        .from(users)
        .where(eq(users.email, DEMO_EMAILS.employee));
      await db
        .update(memberships)
        .set({ role: 'manager' })
        .where(eq(memberships.userId, lucia.id));

      const refreshed = await auth.refresh(t.refreshToken);
      expect(
        (await jwt.verifyAsync<AccessClaims>(refreshed.accessToken)).role,
      ).toBe('manager');
      await db
        .update(memberships)
        .set({ role: 'employee' })
        .where(eq(memberships.userId, lucia.id));
    });

    it('logout revokes the token', async () => {
      const t = await auth.login(DEMO_EMAILS.manager, PASSWORD);
      await auth.logout(t.refreshToken);
      await expect(auth.refresh(t.refreshToken)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  describe('session', () => {
    it('returns the user in the shape the app uses, with every location', async () => {
      const [daniel] = await db
        .select()
        .from(users)
        .where(eq(users.email, DEMO_EMAILS.manager));
      const s = await auth.session({
        userId: daniel.id,
        orgId,
        role: 'manager',
        locationIds: null,
      });
      expect(s.user).toEqual({
        id: daniel.id,
        name: 'Daniel Ortega',
        firstName: 'Daniel',
        initials: 'DO',
        role: 'manager',
        title: 'Menaxher restoranti',
        shortName: 'Daniel O.',
      });
      expect(s.organization.name).toBe('Taberna Alba');
      expect(s.locations.map((l) => l.id)).toEqual(['ruzafa', 'cabanyal']);
    });

    it('limits locations to the membership', async () => {
      const userId = await addMember(
        db,
        orgId,
        {
          email: 'pau@tabernaalba.test',
          password: PASSWORD,
          name: 'Pau Vidal',
        },
        { role: 'employee', locationIds: ['cabanyal'] },
      );
      const s = await auth.session({
        userId,
        orgId,
        role: 'employee',
        locationIds: ['cabanyal'],
      });
      expect(s.locations.map((l) => l.id)).toEqual(['cabanyal']);
      expect(s.user.shortName).toBe('Pau V.');
    });

    it('rejects a user with no membership in the token organization', async () => {
      const [daniel] = await db
        .select()
        .from(users)
        .where(eq(users.email, DEMO_EMAILS.manager));
      await expect(
        auth.session({
          userId: daniel.id,
          orgId: '00000000-0000-0000-0000-000000000000',
          role: 'manager',
          locationIds: null,
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  it('initials uses the first and last word', () => {
    expect(initials('Lucía Romero')).toBe('LR');
    expect(initials('Ana María de la Cruz')).toBe('AC');
    expect(initials('Cher')).toBe('C');
  });
});
