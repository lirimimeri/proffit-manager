import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Role } from '@pm/models';
import { eq } from 'drizzle-orm';
import type { Request } from 'express';
import { DB, type Db } from '../db/db';
import { users } from '../db/schema';
import {
  IS_PUBLIC,
  ROLES,
  SUPERADMIN,
  toAuthUser,
  type AccessClaims,
  type AuthUser,
} from './auth-user';

type AuthedRequest = Request & { user?: AuthUser };

/** Global guard: every route needs a valid Bearer access token unless marked @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
        ctx.getHandler(),
        ctx.getClass(),
      ])
    )
      return true;

    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();
    try {
      req.user = toAuthUser(await this.jwt.verifyAsync<AccessClaims>(token));
    } catch {
      throw new UnauthorizedException();
    }
    return true;
  }
}

/** Global guard: enforces @Roles(...) after JwtAuthGuard has set `req.user`. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!roles?.length) return true;
    const user = ctx.switchToHttp().getRequest<AuthedRequest>().user;
    if (!user || !roles.includes(user.role)) throw new ForbiddenException();
    return true;
  }
}

/**
 * Global guard: enforces @SuperAdmin(). The token claim is only a hint; the flag is
 * re-read from the database so revoking it or disabling the user applies at once.
 */
@Injectable()
export class SuperAdminGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(DB) private readonly db: Db,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (
      !this.reflector.getAllAndOverride<boolean>(SUPERADMIN, [
        ctx.getHandler(),
        ctx.getClass(),
      ])
    )
      return true;
    const user = ctx.switchToHttp().getRequest<AuthedRequest>().user;
    if (!user?.superadmin) throw new ForbiddenException();
    const [row] = await this.db
      .select({ superadmin: users.superadmin, disabled: users.disabled })
      .from(users)
      .where(eq(users.id, user.userId));
    if (!row?.superadmin || row.disabled) throw new ForbiddenException();
    return true;
  }
}
