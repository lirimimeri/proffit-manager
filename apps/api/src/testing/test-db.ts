import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { join } from 'node:path';
import type { Db } from '../db/db';
import * as schema from '../db/schema';

/** A fresh in-memory Postgres (PGlite) with every migration applied. */
export async function createTestDb(): Promise<{
  db: Db;
  close: () => Promise<void>;
}> {
  const client = new PGlite();
  const db = drizzle(client, { schema, casing: 'snake_case' });
  await migrate(db, {
    migrationsFolder: join(import.meta.dirname, '../../drizzle'),
  });
  // Both drivers expose the same PgDatabase query API.
  return { db: db as unknown as Db, close: () => client.close() };
}
