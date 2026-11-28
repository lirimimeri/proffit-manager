import { Controller, Get } from '@nestjs/common';
import type { AlertDto } from '@pm/contracts';
import { CurrentUser, MANAGERS, Roles, type AuthUser } from '../auth/auth-user';
import { AlertsService } from './alerts.service';

@Controller('alerts')
@Roles(...MANAGERS)
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<AlertDto[]> {
    return this.alerts.list(user.orgId);
  }
}
