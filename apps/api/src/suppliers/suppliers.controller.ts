import { Controller, Get } from '@nestjs/common';
import type { Ingredient, Supplier } from '@pm/models';
import { CurrentUser, MANAGERS, Roles, type AuthUser } from '../auth/auth-user';
import { SuppliersService } from './suppliers.service';

@Controller()
@Roles(...MANAGERS)
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get('suppliers')
  listSuppliers(@CurrentUser() user: AuthUser): Promise<Supplier[]> {
    return this.suppliers.listSuppliers(user.orgId);
  }

  @Get('ingredients')
  listIngredients(@CurrentUser() user: AuthUser): Promise<Ingredient[]> {
    return this.suppliers.listIngredients(user.orgId);
  }
}
