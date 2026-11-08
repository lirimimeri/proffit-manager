# proffitmanager

proffitmanager helps restaurant owners, managers and kitchen staff keep a restaurant profitable. It tracks food cost and gross margin per dish, flags supplier price rises and shows which dishes they hit, supports menu engineering and price changes, handles purchase orders and goods receiving, imports the day's POS sales into stock, compares fixed expenses with a monthly profit target, and runs the opening checklist. The UI is in Albanian. The demo restaurant is **Taberna Alba**, with two locations in Valencia.

**Status:** the screens are complete. Auth, accounts, the menu, suppliers and ingredients run on the API. The other screens still use demo data from `@pm/fixtures`, and they move to the API one at a time ([roadmap](CLAUDE.md#roadmap)).

## Monorepo layout

Nx 23 workspace, managed with pnpm.

| Project | Path | What it is |
| --- | --- | --- |
| `app` | `apps/app` | The management app: Angular 22, Material 3, zoneless, signals |
| `api` | `apps/api` | NestJS 11 + Drizzle ORM + Postgres 17, served under `/api` |
| `app-e2e` | `apps/app-e2e` | Playwright (only the generator stub so far) |
| `@pm/models` | `libs/shared/models` | Entities, business formulas, number formatting. Plain TypeScript, shared by app and API |
| `@pm/contracts` | `libs/shared/contracts` | HTTP contract: request DTO classes (class-validator) and response interfaces |
| `@pm/fixtures` | `libs/shared/fixtures` | Taberna Alba demo data, used by the API seed and by the screens that are still mock |
| `@pm/ui` | `libs/ui` | Design tokens, Material 3 theme, shared components, format pipes |

`apps/web` is reserved for the future public marketing site.

## Prerequisites

- **Node 24.** The version is pinned in `.nvmrc`, so run `nvm use`. Nx 23 fails on Node 22.
- **pnpm 10.32.1** through corepack: `corepack enable`. The version is pinned by `packageManager` in `package.json`.
- **Docker** for the local Postgres.

## Quickstart

From a fresh clone to a signed-in browser:

```sh
nvm use
corepack enable
pnpm install

cp .env.example .env
# Edit .env and set JWT_SECRET to a value of at least 32 characters:
#   openssl rand -base64 48

docker compose up -d                  # Postgres 17 on localhost:5439
pnpm exec nx run api:db-migrate       # apply apps/api/drizzle migrations
pnpm exec nx run api:db-seed          # load Taberna Alba and one login per role
pnpm exec nx serve app                # http://localhost:4200, also starts the API on :3000
```

Open <http://localhost:4200> and sign in with one of the demo logins:

| Role | Email | Sees |
| --- | --- | --- |
| Owner | `elena@tabernaalba.test` | Everything |
| Manager | `daniel@tabernaalba.test` | Everything |
| Employee | `lucia@tabernaalba.test` | Daily tasks and inventory |

The password for all three is `SEED_PASSWORD` from `.env` (`taberna-demo` in `.env.example`). The seed prints it when it finishes. Running the seed again replaces the demo organization and its users.

In development the Angular dev server proxies `/api` to `localhost:3000` (`apps/app/proxy.conf.json`), so no CORS setup is needed.

## Everyday commands

```sh
pnpm exec nx serve app                                  # app + API in watch mode
pnpm exec nx run-many -t lint test build                # must pass before committing
pnpm exec nx test api                                   # API service tests on in-memory Postgres (PGlite), no Docker
pnpm exec nx test models                                # formulas and formatting
pnpm exec nx test ui                                    # pipes and components
pnpm exec nx build app                                  # production build of the app

pnpm exec nx run api:db-generate --name=<change>        # new migration after editing apps/api/src/db/schema.ts
pnpm exec nx run api:db-migrate                         # apply migrations
pnpm exec nx run api:db-seed                            # reload the demo restaurant
pnpm exec nx run api:create-account --email=… --name="…" --role=owner --org="…"
```

`create-account` creates a new organization with `--org`, or adds the user to an existing one with `--org-id=<uuid>`. Optional flags are `--title` and `--locations=a,b`. It reads the password from `ACCOUNT_PASSWORD` and prompts for it if that is not set. It stands in for the admin dashboard until that exists.

## Documentation

| Doc | What's in it |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | System overview, the API's structure, the auth flow, the data model, the app's structure, shared libs |
| [docs/api.md](docs/api.md) | Every endpoint with its auth rules, request and response shapes, errors and rate limits |
| [docs/deployment.md](docs/deployment.md) | Vercel setup today; the planned VPS setup for the API |
| [docs/decisions/](docs/decisions/) | Architecture decision records |
| [docs/design-spec.md](docs/design-spec.md) | UI spec: tokens, screens, components, domain formulas |
| [CLAUDE.md](CLAUDE.md) | Brief for coding agents: conventions, gotchas, roadmap |

The Claude Design export that the UI was built from is kept locally in `design/`. It is git-ignored and is never committed.
