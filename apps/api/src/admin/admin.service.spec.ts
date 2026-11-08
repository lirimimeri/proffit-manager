import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import { setSuperadmin } from '../accounts/accounts';
import type { AuthUser } from '../auth/auth-user';
import { AuthService } from '../auth/auth.service';
import { SuperAdminGuard } from '../auth/guards';
import type { Env } from '../config/env';
import type { Db } from '../db/db';
import { organizations, users } from '../db/schema';
import { DEMO_EMAILS, seedDemo } from '../db/seed-demo';
import { createTestDb } from '../testing/test-db';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

const PASSWORD = 'correct-horse';

describe('Admin', () => {
  let db: Db;
  let close: () => Promise<void>;
  let alba: string;
  let auth: AuthService;
  let admin: AdminService;
  let root: AuthUser;
  const jwt = new JwtService({ secret: 'x'.repeat(32) });

  const userId = async (email: string) =>
    (
      await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))
    )[0].id;

  beforeAll(async () => {
    ({ db, close } = await createTestDb());
    alba = await seedDemo(db, PASSWORD);
    const env: Partial<Env> = {
      ACCESS_TOKEN_TTL: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
    };
    const config = {
      get: (key: keyof Env) => env[key],
    } as unknown as ConfigService<Env, true>;
    auth = new AuthService(db, jwt, config);
    admin = new AdminService(db, auth);

    await setSuperadmin(db, DEMO_EMAILS.owner, true);
    root = {
      userId: await userId(DEMO_EMAILS.owner),
      orgId: alba,
      role: 'owner',
      locationIds: null,
      superadmin: true,
    };
  });

  afterAll(() => close());

  describe('SuperAdminGuard on AdminController', () => {
    const guard = () => new SuperAdminGuard(new Reflector(), db);
    const routes = Object.getOwnPropertyNames(AdminController.prototype).filter(
      (k) => k !== 'constructor',
    ) as (keyof AdminController)[];

    const ctx = (
      route: keyof AdminController,
      user: AuthUser,
    ): ExecutionContext =>
      ({
        getHandler: () => AdminController.prototype[route],
        getClass: () => AdminController,
        switchToHttp: () => ({ getRequest: () => ({ user }) }),
      }) as unknown as ExecutionContext;

    it('covers every route', () => {
      expect(routes).toEqual(
        expect.arrayContaining([
          'listOrganizations',
          'createOrganization',
          'getOrganization',
          'addMember',
          'updateUser',
        ]),
      );
    });

    it.each(['owner', 'manager', 'employee'] as const)(
      'gives a %s without the flag 403 on every route',
      async (role) => {
        const user = { ...root, role, superadmin: undefined };
        for (const route of routes)
          await expect(guard().canActivate(ctx(route, user))).rejects.toThrow(
            ForbiddenException,
          );
      },
    );

    it('lets a superadmin through', async () => {
      for (const route of routes)
        await expect(guard().canActivate(ctx(route, root))).resolves.toBe(true);
    });

    it('re-checks the database, so a revoked or disabled superadmin is out at once', async () => {
      await setSuperadmin(db, DEMO_EMAILS.owner, false);
      await expect(
        guard().canActivate(ctx('listOrganizations', root)),
      ).rejects.toThrow(ForbiddenException);
      await setSuperadmin(db, DEMO_EMAILS.owner, true);

      await db
        .update(users)
        .set({ disabled: true })
        .where(eq(users.id, root.userId));
      await expect(
        guard().canActivate(ctx('listOrganizations', root)),
      ).rejects.toThrow(ForbiddenException);
      await db
        .update(users)
        .set({ disabled: false })
        .where(eq(users.id, root.userId));
    });
  });

  describe('organizations', () => {
    it('lists organizations with member count and last login', async () => {
      await auth.login(DEMO_EMAILS.manager, PASSWORD);
      const empty = (
        await db
          .insert(organizations)
          .values({ name: 'Bosh' })
          .returning({ id: organizations.id })
      )[0].id;

      const list = await admin.listOrganizations();
      const taberna = list.find((o) => o.id === alba);
      expect(taberna).toMatchObject({ name: 'Taberna Alba', memberCount: 3 });
      expect(Date.parse(taberna?.lastLoginAt ?? '')).toBeGreaterThan(
        Date.now() - 60_000,
      );
      expect(list.find((o) => o.id === empty)).toMatchObject({
        memberCount: 0,
        lastLoginAt: null,
      });
    });

    it('creates an organization whose owner can sign in to it', async () => {
      const created = await admin.createOrganization({
        name: '  Casa Nova ',
        owner: {
          email: 'Nora@CasaNova.test',
          name: 'Nora Puig',
          password: PASSWORD,
          title: 'Pronare',
        },
      });
      expect(created).toMatchObject({ name: 'Casa Nova', memberCount: 1 });
      expect(created.members[0]).toMatchObject({
        email: 'nora@casanova.test',
        role: 'owner',
        title: 'Pronare',
        disabled: false,
        superadmin: false,
        lastLoginAt: null,
      });

      const t = await auth.login('nora@casanova.test', PASSWORD);
      expect(await jwt.verifyAsync(t.accessToken)).toMatchObject({
        org: created.id,
        role: 'owner',
      });
    });

    it('reuses an existing user as owner without a password', async () => {
      const created = await admin.createOrganization({
        name: 'Segunda casa',
        owner: { email: DEMO_EMAILS.manager, name: 'ignored' },
      });
      expect(created.members[0]).toMatchObject({
        name: 'Daniel Ortega',
        role: 'owner',
      });
    });

    it('needs a password for a new owner and leaves no organization behind', async () => {
      const before = (await admin.listOrganizations()).length;
      await expect(
        admin.createOrganization({
          name: 'Sin clave',
          owner: { email: 'new@sinclave.test', name: 'New Person' },
        }),
      ).rejects.toThrow(BadRequestException);
      expect(await admin.listOrganizations()).toHaveLength(before);
    });

    it('404s an unknown organization', async () => {
      await expect(
        admin.getOrganization('00000000-0000-0000-0000-000000000000'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('members', () => {
    it('adds a member limited to some locations, who can sign in', async () => {
      const m = await admin.addMember(alba, {
        email: 'pau@tabernaalba.test',
        name: 'Pau Vidal',
        password: PASSWORD,
        role: 'employee',
        locationIds: ['cabanyal'],
      });
      expect(m).toMatchObject({
        email: 'pau@tabernaalba.test',
        role: 'employee',
        locationIds: ['cabanyal'],
      });
      const t = await auth.login('pau@tabernaalba.test', PASSWORD);
      expect(await jwt.verifyAsync(t.accessToken)).toMatchObject({
        org: alba,
        role: 'employee',
        locs: ['cabanyal'],
      });
    });

    it('rejects locations of another organization', async () => {
      await expect(
        admin.addMember(alba, {
          email: 'pau@tabernaalba.test',
          name: 'Pau Vidal',
          role: 'employee',
          locationIds: ['elsewhere'],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a short password for a new user', async () => {
      await expect(
        admin.addMember(alba, {
          email: 'short@tabernaalba.test',
          name: 'Short Pw',
          password: 'short',
          role: 'employee',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('disabling users', () => {
    it('blocks login and refresh, and enabling restores login', async () => {
      const t = await auth.login(DEMO_EMAILS.employee, PASSWORD);
      const lucia = await userId(DEMO_EMAILS.employee);

      const u = await admin.setDisabled(root, lucia, true);
      expect(u).toMatchObject({ email: DEMO_EMAILS.employee, disabled: true });
      await expect(auth.refresh(t.refreshToken)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(
        auth.login(DEMO_EMAILS.employee, PASSWORD),
      ).rejects.toThrow(UnauthorizedException);

      await admin.setDisabled(root, lucia, false);
      await expect(
        auth.login(DEMO_EMAILS.employee, PASSWORD),
      ).resolves.toBeTruthy();
    });

    it('does not let a superadmin disable themselves', async () => {
      await expect(admin.setDisabled(root, root.userId, true)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('404s an unknown user', async () => {
      await expect(
        admin.setDisabled(root, '00000000-0000-0000-0000-000000000000', true),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
