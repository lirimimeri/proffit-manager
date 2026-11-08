/** Typed, validated environment. The API is configured only through env vars so it can run on any host. */
export interface Env {
  NODE_ENV: 'development' | 'production' | 'test';
  /** From API_PORT, else PORT (set by most hosts). Nx loads .env into every task, so .env uses API_PORT to keep the Angular dev server off it. */
  PORT: number;
  DATABASE_URL: string;
  /** HMAC secret for access tokens; at least 32 characters. */
  JWT_SECRET: string;
  /** Access token lifetime in seconds. */
  ACCESS_TOKEN_TTL: number;
  /** Refresh token lifetime in days. */
  REFRESH_TOKEN_TTL_DAYS: number;
  /** Comma-separated origins allowed by CORS. Empty in dev: the Angular dev server proxies /api. */
  CORS_ORIGINS: string[];
}

function int(
  value: string | undefined,
  fallback: number,
  name: string,
): number {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0)
    throw new Error(`${name} must be a positive integer`);
  return n;
}

export function parseEnv(raw: Record<string, string | undefined>): Env {
  const errors: string[] = [];
  const nodeEnv = (raw['NODE_ENV'] ?? 'development') as Env['NODE_ENV'];
  if (!['development', 'production', 'test'].includes(nodeEnv))
    errors.push('NODE_ENV must be development, production or test');

  const databaseUrl = raw['DATABASE_URL'] ?? '';
  if (!databaseUrl) errors.push('DATABASE_URL is required');

  const jwtSecret = raw['JWT_SECRET'] ?? '';
  if (jwtSecret.length < 32)
    errors.push('JWT_SECRET is required and must be at least 32 characters');

  if (errors.length)
    throw new Error('Invalid environment:\n  - ' + errors.join('\n  - '));

  return {
    NODE_ENV: nodeEnv,
    PORT: int(raw['API_PORT'] ?? raw['PORT'], 3000, 'API_PORT'),
    DATABASE_URL: databaseUrl,
    JWT_SECRET: jwtSecret,
    ACCESS_TOKEN_TTL: int(raw['ACCESS_TOKEN_TTL'], 900, 'ACCESS_TOKEN_TTL'),
    REFRESH_TOKEN_TTL_DAYS: int(
      raw['REFRESH_TOKEN_TTL_DAYS'],
      30,
      'REFRESH_TOKEN_TTL_DAYS',
    ),
    CORS_ORIGINS: (raw['CORS_ORIGINS'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

/** Loads `.env` from the workspace root for scripts that run outside Nest (migrate, seed, create-account). */
export function loadDotEnv(): void {
  try {
    process.loadEnvFile('.env');
  } catch {
    // No .env file: rely on the real environment.
  }
}
