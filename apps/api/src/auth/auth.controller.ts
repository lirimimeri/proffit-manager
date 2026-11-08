import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import {
  LoginRequest,
  SwitchOrganizationRequest,
  type AuthTokens,
  type MembershipSummary,
  type SessionInfo,
} from '@pm/contracts';
import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../config/env';
import { CurrentUser, Public, type AuthUser } from './auth-user';
import { AuthService, type IssuedTokens } from './auth.service';

export const REFRESH_COOKIE = 'pm_refresh';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: LoginRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthTokens> {
    return this.respond(res, await this.auth.login(body.email, body.password));
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthTokens> {
    try {
      return this.respond(res, await this.auth.refresh(readCookie(req)));
    } catch (err) {
      res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
      throw err;
    }
  }

  /** Needs both the access token (who) and the refresh cookie (which session to rotate). */
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('switch-organization')
  @HttpCode(200)
  async switchOrganization(
    @CurrentUser() user: AuthUser,
    @Body() body: SwitchOrganizationRequest,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthTokens> {
    try {
      return this.respond(
        res,
        await this.auth.switchOrganization(user, readCookie(req), body.orgId),
      );
    } catch (err) {
      // A spent or unknown refresh token ends the session, as in `refresh`; a 403 leaves it alone.
      if (err instanceof UnauthorizedException)
        res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
      throw err;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(readCookie(req));
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
  }

  private respond(res: Response, t: IssuedTokens): AuthTokens {
    res.cookie(REFRESH_COOKIE, t.refreshToken, {
      ...this.cookieOptions(),
      expires: t.refreshExpiresAt,
    });
    return { accessToken: t.accessToken, expiresIn: t.expiresIn };
  }

  private cookieOptions(): CookieOptions {
    // Scoped to the auth endpoints so the refresh token never rides along on data requests.
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get('NODE_ENV', { infer: true }) === 'production',
      path: '/api/auth',
    };
  }
}

@Controller('me')
export class MeController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  me(@CurrentUser() user: AuthUser): Promise<SessionInfo> {
    return this.auth.session(user);
  }

  @Get('organizations')
  organizations(@CurrentUser() user: AuthUser): Promise<MembershipSummary[]> {
    return this.auth.memberships(user);
  }
}

function readCookie(req: Request): string | undefined {
  const value = (req.cookies as Record<string, unknown> | undefined)?.[
    REFRESH_COOKIE
  ];
  return typeof value === 'string' ? value : undefined;
}
