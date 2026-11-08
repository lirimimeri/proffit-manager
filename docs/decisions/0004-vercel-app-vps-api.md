# 0004. Vercel for the app, a VPS for the API, same-origin `/api`

**Status:** Accepted. The VPS part is not set up yet.

## Context

The Angular app is a static SPA, and Vercel serves it well with preview deploys and no ops. The API needs a long-running Node process and Postgres, and the user already runs a VPS. Auth uses an httpOnly refresh cookie (`pm_refresh`, `SameSite=Lax`, `Path=/api/auth`). A cross-site API would need `SameSite=None`, CORS with credentials, and more CSRF care.

## Decision

- Vercel builds and serves **only** `apps/app`. `.vercelignore` excludes `apps/api`, and `ignoreCommand` skips commits that only touch the API, docs or local setup.
- The API runs on the VPS behind TLS, configured only through env vars.
- The app always calls **`/api` on its own origin**. In production, a Vercel rewrite `/api/:path*` → `https://<vps>/api/:path*` forwards those calls. Locally, the Angular dev server's proxy does the same.

## Consequences

- The refresh cookie stays first-party, `CORS_ORIGINS` stays empty, and the app's code is identical in dev and prod.
- Every API call takes an extra hop through Vercel's edge.
- **Until the rewrite and the VPS exist, sign-in does not work on Vercel.**
- The throttler must see real client IPs (`trust proxy`) once the API sits behind Vercel and a reverse proxy.
- The app build must never import from `apps/api`. Shared code goes in `@pm/models` or `@pm/contracts`.
