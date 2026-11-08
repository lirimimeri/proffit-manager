import {
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Role } from '@pm/models';
import {
  MANAGERS,
  Public,
  Roles,
  type AccessClaims,
  type AuthUser,
} from './auth-user';
import { JwtAuthGuard, RolesGuard } from './guards';

const jwt = new JwtService({ secret: 'x'.repeat(32) });
const reflector = new Reflector();

// Stand-ins for controller handlers; only their decorators matter.
class Handlers {
  open() {
    /* no-op */
  }
  @Public() pub() {
    /* no-op */
  }
  @Roles(...MANAGERS) managers() {
    /* no-op */
  }
}

function ctx(
  handler: keyof Handlers,
  req: { headers?: Record<string, string>; user?: AuthUser },
): ExecutionContext {
  const request = { headers: {}, ...req };
  return {
    getHandler: () => Handlers.prototype[handler],
    getClass: () => Handlers,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

const token = (claims: AccessClaims, secret?: string) =>
  jwt.signAsync(claims, secret ? { secret } : {});
const claims: AccessClaims = {
  sub: 'u1',
  org: 'o1',
  role: 'manager',
  locs: null,
};

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard(reflector, jwt);

  it('lets @Public() routes through without a token', async () => {
    await expect(guard.canActivate(ctx('pub', {}))).resolves.toBe(true);
  });

  it('rejects a request without a Bearer token', async () => {
    await expect(guard.canActivate(ctx('open', {}))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      guard.canActivate(
        ctx('open', { headers: { authorization: 'Basic abc' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token signed with another secret', async () => {
    const forged = await token(claims, 'y'.repeat(32));
    await expect(
      guard.canActivate(
        ctx('open', { headers: { authorization: `Bearer ${forged}` } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('puts the user from a valid token on the request', async () => {
    const c = ctx('open', {
      headers: { authorization: `Bearer ${await token(claims)}` },
    });
    await expect(guard.canActivate(c)).resolves.toBe(true);
    expect(c.switchToHttp().getRequest().user).toEqual({
      userId: 'u1',
      orgId: 'o1',
      role: 'manager',
      locationIds: null,
    });
  });
});

describe('RolesGuard', () => {
  const guard = new RolesGuard(reflector);
  const as = (role: Role): AuthUser => ({
    userId: 'u1',
    orgId: 'o1',
    role,
    locationIds: null,
  });

  it('allows any signed-in user when no roles are required', () => {
    expect(guard.canActivate(ctx('open', { user: as('employee') }))).toBe(true);
  });

  it.each(['owner', 'manager'] as Role[])(
    'lets %s into manager routes',
    (role) => {
      expect(guard.canActivate(ctx('managers', { user: as(role) }))).toBe(true);
    },
  );

  it('keeps employees out of manager routes, like the managersOnly route guard', () => {
    expect(() =>
      guard.canActivate(ctx('managers', { user: as('employee') })),
    ).toThrow(ForbiddenException);
  });
});
