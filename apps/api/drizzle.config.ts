import { defineConfig } from 'drizzle-kit';

try {
  process.loadEnvFile('.env');
} catch {
  // No .env file: rely on the real environment.
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './apps/api/src/db/schema.ts',
  out: './apps/api/drizzle',
  casing: 'snake_case',
  dbCredentials: { url: process.env['DATABASE_URL'] ?? '' },
  strict: true,
});
