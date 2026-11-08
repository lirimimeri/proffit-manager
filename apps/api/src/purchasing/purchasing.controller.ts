import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CreatePurchaseOrder, ReceivePurchaseOrder } from '@pm/contracts';
import type { PurchaseOrder } from '@pm/models';
import { CurrentUser, MANAGERS, Roles, type AuthUser } from '../auth/auth-user';
import { PurchasingService } from './purchasing.service';

@Controller('purchase-orders')
@Roles(...MANAGERS)
export class PurchasingController {
  constructor(private readonly purchasing: PurchasingService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<PurchaseOrder[]> {
    return this.purchasing.list(user.orgId);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: CreatePurchaseOrder,
  ): Promise<PurchaseOrder> {
    return this.purchasing.create(user.orgId, user.userId, body);
  }

  @Post(':ref/receive')
  receive(
    @CurrentUser() user: AuthUser,
    @Param('ref') ref: string,
    @Body() body: ReceivePurchaseOrder,
  ): Promise<PurchaseOrder> {
    return this.purchasing.receive(user.orgId, user.userId, ref, body);
  }
}
