import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  AddMemberRequest,
  CreateOrganizationRequest,
  UpdateUserRequest,
  type AdminMember,
  type AdminOrganization,
  type AdminOrganizationDetail,
  type AdminUser,
} from '@pm/contracts';
import { CurrentUser, SuperAdmin, type AuthUser } from '../auth/auth-user';
import { AdminService } from './admin.service';

/** Platform administration. Targets come from the URL; the caller's own organization is irrelevant here. */
@Controller('admin')
@SuperAdmin()
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('organizations')
  listOrganizations(): Promise<AdminOrganization[]> {
    return this.admin.listOrganizations();
  }

  @Post('organizations')
  createOrganization(
    @Body() body: CreateOrganizationRequest,
  ): Promise<AdminOrganizationDetail> {
    return this.admin.createOrganization(body);
  }

  @Get('organizations/:orgId')
  getOrganization(
    @Param('orgId', ParseUUIDPipe) orgId: string,
  ): Promise<AdminOrganizationDetail> {
    return this.admin.getOrganization(orgId);
  }

  @Post('organizations/:orgId/members')
  addMember(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body() body: AddMemberRequest,
  ): Promise<AdminMember> {
    return this.admin.addMember(orgId, body);
  }

  @Patch('users/:userId')
  updateUser(
    @CurrentUser() actor: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: UpdateUserRequest,
  ): Promise<AdminUser> {
    return this.admin.setDisabled(actor, userId, body.disabled);
  }
}
