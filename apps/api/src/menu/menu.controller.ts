import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { MenuItemPatch } from '@pm/contracts';
import type { MenuItem } from '@pm/models';
import { CurrentUser, MANAGERS, Roles, type AuthUser } from '../auth/auth-user';
import { MenuService } from './menu.service';

@Controller('menu/items')
@Roles(...MANAGERS)
export class MenuController {
  constructor(private readonly menu: MenuService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<MenuItem[]> {
    return this.menu.list(user.orgId);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<MenuItem> {
    return this.menu.get(user.orgId, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() patch: MenuItemPatch,
  ): Promise<MenuItem> {
    return this.menu.update(user.orgId, id, patch);
  }
}
