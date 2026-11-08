import type { Role } from '@pm/models';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

// `/api/admin`: platform operations for superadmins (see `SessionInfo.superadmin`).

const ROLES: Role[] = ['owner', 'manager', 'employee'];

/**
 * A person to add to an organization. When the email already has an account,
 * that user is reused and `name`/`password` are ignored; otherwise `password`
 * is required (at least 8 characters).
 */
export class NewAccountRequest {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  password?: string;

  /** Job title shown under the avatar, e.g. "Pronare". */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  title?: string;
}

/** Body of `POST /api/admin/organizations`: a new organization with its first owner. */
export class CreateOrganizationRequest {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @ValidateNested()
  @Type(() => NewAccountRequest)
  owner!: NewAccountRequest;
}

/** Body of `POST /api/admin/organizations/:orgId/members`. Re-adding an existing member updates their role. */
export class AddMemberRequest extends NewAccountRequest {
  @IsIn(ROLES)
  role!: Role;

  /** Location slugs of this organization; omit for every location. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @Matches(/^[a-z0-9-]{1,60}$/, { each: true })
  locationIds?: string[];
}

/** Body of `PATCH /api/admin/users/:userId`. Disabling also ends the user's sessions. */
export class UpdateUserRequest {
  @IsBoolean()
  disabled!: boolean;
}

/** An organization in `GET /api/admin/organizations`. Dates are ISO strings. */
export interface AdminOrganization {
  id: string;
  name: string;
  createdAt: string;
  memberCount: number;
  /** Latest sign-in of any member; null if nobody has signed in yet. */
  lastLoginAt: string | null;
}

/** A user as the admin endpoints show it. */
export interface AdminUser {
  id: string;
  email: string;
  name: string;
  disabled: boolean;
  superadmin: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

/** A user's membership in one organization. */
export interface AdminMember extends AdminUser {
  role: Role;
  title: string;
  /** Null means every location. */
  locationIds: string[] | null;
}

/** Response of `GET /api/admin/organizations/:orgId` and `POST /api/admin/organizations`. */
export interface AdminOrganizationDetail extends AdminOrganization {
  members: AdminMember[];
  locations: { id: string; label: string }[];
}
