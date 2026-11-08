import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import type { MenuItem, MenuItemPatch } from '@pm/models';
import { IsBoolean, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { CurrentUser, MANAGERS, Roles, type AuthUser } from '../auth/auth-user';
import { MenuService } from './menu.service';

class MenuItemPatchDto implements MenuItemPatch {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(0.01)
  @Max(10_000)
  price?: number;

  @IsOptional()
  @IsBoolean()
  inPriceReview?: boolean;
}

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
    @Body() patch: MenuItemPatchDto,
  ): Promise<MenuItem> {
    return this.menu.update(user.orgId, id, patch);
  }
}
