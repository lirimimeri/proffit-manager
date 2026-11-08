import type { User } from '@pm/models';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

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
}
