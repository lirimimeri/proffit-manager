// Applies pending migrations from apps/api/drizzle. Run: pnpm exec nx run api:db-migrate
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadDotEnv } from '../config/env';
import { createDb } from './db';

const MIGRATIONS_FOLDER = 'apps/api/drizzle';

async function main() {
  loadDotEnv();
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('DATABASE_URL is required');
  const { db, pool } = createDb(url);
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    console.log('Migrations applied.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
