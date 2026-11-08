import {
  Global,
  Inject,
  Injectable,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env';
import { DB, createDb } from './db';

const CONNECTION = Symbol('DB_CONNECTION');
type Connection = ReturnType<typeof createDb>;

/** Closes the pg pool when Nest shuts down (enableShutdownHooks in main.ts). */
@Injectable()
class PoolCloser implements OnApplicationShutdown {
  constructor(@Inject(CONNECTION) private readonly conn: Connection) {}

  async onApplicationShutdown() {
    await this.conn.pool.end();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: CONNECTION,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): Connection =>
        createDb(config.get('DATABASE_URL', { infer: true })),
    },
    {
      provide: DB,
      inject: [CONNECTION],
      useFactory: (conn: Connection) => conn.db,
    },
    PoolCloser,
  ],
  exports: [DB],
})
export class DbModule {}
