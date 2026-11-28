import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from '../admin/admin.module';
import { AlertsModule } from '../alerts/alerts.module';
import { AuthModule } from '../auth/auth.module';
import { parseEnv } from '../config/env';
import { DbModule } from '../db/db.module';
import { MenuModule } from '../menu/menu.module';
import { PurchasingModule } from '../purchasing/purchasing.module';
import { SuppliersModule } from '../suppliers/suppliers.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env'],
      validate: (raw) => ({ ...parseEnv(raw) }),
    }),
    // A generous default for every route; login and refresh set tighter limits.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }]),
    DbModule,
    AuthModule,
    MenuModule,
    SuppliersModule,
    PurchasingModule,
    AlertsModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
