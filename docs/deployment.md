# Deployment

| Part | Where | Status |
| --- | --- | --- |
| Angular app (`apps/app`) | Vercel, deployed on every push to `main` | **Live** |
| NestJS API (`apps/api`) + Postgres | The user's VPS | **Not set up yet** |

> Until the API is on the VPS, the Vercel deployment cannot sign in. `/api/*` returns 404, and the login page shows "Nuk u lidh me serverin". Before pushing anything that depends on the API, check that this is acceptable.

## Vercel (today)

### `vercel.json`

| Key | Value | Why |
| --- | --- | --- |
| `installCommand` | `pnpm install --frozen-lockfile` | A stale `pnpm-lock.yaml` fails the build instead of silently resolving new versions |
| `buildCommand` | `pnpm exec nx build app` | Builds only the app |
| `outputDirectory` | `dist/apps/app/browser` | Angular's browser output |
| `rewrites` | `/((?!api/).*)` → `/index.html` | SPA fallback for deep links. `/api/*` is deliberately excluded, so it 404s instead of returning the app's HTML |
| `ignoreCommand` | `git diff --quiet HEAD^ HEAD -- . ':(exclude)apps/api' …` | Skips the deploy when a commit touches only `apps/api`, `docker-compose.yml`, `.env.example`, `CLAUDE.md` or `docs/` |

### `.vercelignore`

Keeps `apps/api`, `apps/app-e2e`, `docker-compose.yml` and `design/` out of the upload. As a result, **the app build must never import from `apps/api`**. Code that both sides need goes in `@pm/models` or `@pm/contracts`, and the app imports `@pm/contracts` with `import type` only.

### Toolchain pins

`package.json` pins the toolchain, and Vercel follows it:

- `"engines": { "node": "24.x" }`
- `"packageManager": "pnpm@10.32.1"`

### Pushing to `main`

1. Run `pnpm exec nx run-many -t lint test build` locally.
2. **Before the push:** in the Vercel dashboard, check that the current production deployment is healthy, so that a later failure is clearly caused by this push.
3. Push. Vercel builds unless `ignoreCommand` skips the commit.
4. **After the push:** confirm that the deployment built, then open the site. The login page should load, and a deep link such as `/menus` should also reach it.

## VPS for the API (planned, not done yet)

The API is configured only through env vars ([architecture.md → Config](architecture.md#config)), so any Node 24 host works. The intended setup:

```mermaid
flowchart LR
  B[Browser] --> V["app.vercel.app"]
  V -->|"rewrite /api/:path*"| N["https://&lt;vps&gt;/api/:path*<br/>reverse proxy (TLS) → NestJS :3000"]
  N --> P[(Postgres 17)]
```

1. **Build the API.** Run `pnpm exec nx run api:prune`. It builds `dist/apps/api` (webpack, with a generated `package.json`) and adds a pruned lockfile and the workspace modules, so the folder installs and runs on its own. Run it with Node 24 under a process manager (systemd or Docker).
2. **Database.** Postgres 17 on the VPS or a managed instance. Run `nx run api:db-migrate` (or `migrate.ts`) on every deploy, before the new API starts. **Do not run the seed in production.** It refuses when `NODE_ENV=production`. Create real accounts with `create-account` until the admin dashboard exists.
3. **Env:**
   - `NODE_ENV=production`, which makes the refresh cookie `Secure`
   - `DATABASE_URL`
   - `JWT_SECRET`, a fresh random value of at least 32 characters
   - `PORT` or `API_PORT`
   - `CORS_ORIGINS` empty while the same-origin rewrite is in place
4. **TLS.** Put a reverse proxy (Caddy or nginx) in front of the API, terminate HTTPS there, and forward to `:3000`. Health check: `GET /api/health`.
5. **Hook it up to the app.** Add a rewrite to `vercel.json` **before** the SPA fallback: `{ "source": "/api/:path*", "destination": "https://<vps>/api/:path*" }`. The browser then calls the API on the app's own origin. As a result, the `SameSite=Lax`, `Path=/api/auth` refresh cookie works as first-party, and no CORS is needed. See [ADR 0004](decisions/0004-vercel-app-vps-api.md).
6. **Client IPs.** The throttler counts requests per client IP. Behind Vercel and a proxy, `req.ip` is the proxy's address unless Express `trust proxy` is configured. Without it, rate limits would apply to all users together. Decide this when the VPS is set up.

Open questions for that step: backups for Postgres, where logs go, and whether migrations run in CI or on the box.
