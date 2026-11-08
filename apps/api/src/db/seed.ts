// Loads the Taberna Alba demo restaurant. Run: pnpm exec nx run api:db-seed
import { loadDotEnv } from '../config/env';
import { createDb } from './db';
import { DEMO_EMAILS, seedDemo } from './seed-demo';

async function main() {
  loadDotEnv();
  if (process.env['NODE_ENV'] === 'production')
    throw new Error('Refusing to seed demo data with NODE_ENV=production');
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('DATABASE_URL is required');
  const password = process.env['SEED_PASSWORD'] || 'taberna-demo';

  const { db, pool } = createDb(url);
  try {
    await seedDemo(db, password);
    console.log('Seeded Taberna Alba. Logins (password: %s):', password);
    for (const [role, email] of Object.entries(DEMO_EMAILS))
      console.log(`  ${role.padEnd(8)} ${email}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
