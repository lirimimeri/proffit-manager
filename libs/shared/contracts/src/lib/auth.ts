import type { Role, User } from '@pm/models';
import {
  IsEmail,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Body of `POST /api/auth/login`. */
export class LoginRequest {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password!: string;
}

/** Response of `POST /api/auth/login` and `POST /api/auth/refresh`. The refresh token travels in an httpOnly cookie. */
export interface AuthTokens {
  accessToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
}

/** Response of `GET /api/me`: who is signed in, in which organization, and which locations they may see. */
export interface SessionInfo {
  user: User;
  organization: { id: string; name: string };
  locations: { id: string; label: string }[];
  /** May use `/api/admin`. A platform flag, independent of the role in this organization. */
  superadmin: boolean;
}

/** One entry of `GET /api/me/organizations`: the organizations the user can switch to. */
export interface MembershipSummary {
  orgId: string;
  name: string;
  role: Role;
  title: string;
  /** The organization of the current access token. */
  current: boolean;
}

/** Body of `POST /api/auth/switch-organization`. Responds with new `AuthTokens` for that organization. */
export class SwitchOrganizationRequest {
  @IsUUID()
  orgId!: string;
}
