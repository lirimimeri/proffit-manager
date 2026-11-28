# proffitmanager

Restaurant profitability platform for owners, managers and kitchen staff. It covers food cost, menu engineering, supplier price changes and their impact on dishes, purchasing and goods receiving, daily POS sales import into stock, fixed expenses against a monthly profit target, and opening checklists. Mock restaurant: Taberna Alba, with two locations in Valencia.

**Status:** the UI phase is done. The backend has started: `apps/api` (NestJS + Postgres + Drizzle) handles **auth, accounts, the menu, suppliers, ingredients, purchase orders and price alerts**. The other screens still run on mock data from `@pm/fixtures` and move over one service at a time.

## Commands

Requires **Node 24** (`nvm use`; Nx 23 needs native TypeScript stripping and fails on Node 22.12), **pnpm** and **Docker** (local Postgres).

```sh
pnpm install
cp .env.example .env                                      # then set JWT_SECRET (openssl rand -base64 48)
docker compose up -d                                      # Postgres 17 on localhost:5439
pnpm exec nx run api:db-migrate                           # apply apps/api/drizzle migrations
pnpm exec nx run api:db-seed                              # Taberna Alba + one login per role (password: SEED_PASSWORD)
pnpm exec nx serve app                                    # http://localhost:4200, also starts the API on :3000 (/api is proxied)
pnpm exec nx serve admin                                  # http://localhost:4300, the superadmin app, also starts the API on :3000
pnpm exec nx test api                                     # API tests on in-memory Postgres (PGlite), no Docker needed
pnpm exec nx run api:db-generate --name=<change>          # after editing apps/api/src/db/schema.ts
pnpm exec nx run api:create-account --email=… --name="…" --role=owner --org="…" [--superadmin]   # bootstrap accounts
pnpm exec nx run api:create-account --email=… --superadmin   # make an existing user a superadmin (--revoke-superadmin undoes it)
pnpm exec nx run-many -t lint test build                  # what must pass before committing
pnpm exec nx test models                                  # formulas + formatting (vitest)
pnpm exec nx test ui                                      # pipes + components (vitest + analog)
pnpm exec nx build app                                    # production build
```

`app` has no unit-test target yet; its logic lives in `@pm/models` (tested) and in the services.

## Before pushing

Never push without the user asking. Pushing to `main` redeploys the app on Vercel, so check the Vercel deployment before and after every push.

Vercel serves **only the Angular app**; the API deploys separately to the user's VPS (not set up yet):
- `.vercelignore` keeps `apps/api`, `apps/app-e2e`, `docker-compose.yml` and `design/` out of the upload. The app build must never import from `apps/api`; shared code goes in `@pm/models` or `@pm/contracts`.
- `vercel.json`: `pnpm install --frozen-lockfile`, then `nx build app`. The SPA rewrite skips `/api/*`, so API calls 404 cleanly and the login page shows its "Nuk u lidh me serverin" error. `ignoreCommand` skips a deploy when a commit only touches the API, docs or local setup.
- Node 24 and pnpm 10.32.1 are pinned via `engines` and `packageManager` in `package.json`. A stale `pnpm-lock.yaml` fails the Vercel build.
- **Sign-in doesn't work on Vercel until the API is on the VPS** (see Roadmap → Hosting). Tell the user before pushing anything that depends on the API.
- After the push, confirm the deployment built and the app loads.

## Layout

| Project | Path | Notes |
| --- | --- | --- |
| `app` | `apps/app` | The management app: Angular 22, Material 3, zoneless, standalone components, signals |
| `admin` | `apps/admin` | Platform admin app for superadmins (Angular, same stack and `@pm/ui` theme): organizations, members, disabling users. Port 4300, `/api` proxied to :3000. Not deployed to Vercel yet |
| `api` | `apps/api` | NestJS 11 + Drizzle + Postgres. Global prefix `/api` |
| `app-e2e` | `apps/app-e2e` | Playwright. `src/example.spec.ts` is still the generator stub and would fail |
| `@pm/models` | `libs/shared/models` | Plain TypeScript: entities (also the API's response shapes, e.g. `MenuItem`, `Supplier`), business formulas, number formatting. Shared by app and API, so no Angular or Nest imports |
| `@pm/contracts` | `libs/shared/contracts` | The HTTP contract: request DTO classes with `class-validator` decorators (`LoginRequest`, `MenuItemPatch`) and response interfaces (`AuthTokens`, `SessionInfo`). The API uses the classes in `@Body()`; the app imports **types only** (lint-enforced), so class-validator stays out of the bundle |
| `@pm/fixtures` | `libs/shared/fixtures` | The Taberna Alba demo data (formerly `apps/app/src/app/data/seed.ts`). The API seed loads it; services not yet on the API still import it via `data/seed.ts` |
| `@pm/ui` | `libs/ui` | Design tokens, the Material 3 theme, shared components and the format pipes |

Inside `apps/app/src/app/`:
- `shell/`: sticky header (logo, location select, dev-only role preview, notifications menu, avatar with the account menu and "Dil" logout), pill navigation, and the pinned "Detyrat ditore" progress button.
- `core/`: app-wide, root-provided: `auth.service.ts` (access token in memory, refresh token in an httpOnly cookie, `restore()` on page load), `session.service.ts` (user, role and locations from `GET /api/me`), `auth.interceptor.ts` (adds the Bearer token, retries once after a refresh on 401), and `route-data.ts` (`withData()`, see Conventions → Data services).
- `features/<screen>/*.service.ts`: **API-backed** data services, owned by the feature that owns the domain and provided per route with `withData()`: `menus/menu.service.ts` (`GET/PATCH /api/menu/items`, optimistic updates), `suppliers/suppliers.service.ts` (`GET /api/suppliers`, `GET /api/ingredients`, `reload()` after orders change deliveries or prices), `deliveries/purchasing.service.ts` (`GET/POST /api/purchase-orders`, `POST /api/purchase-orders/:ref/receive`; provided next to `SuppliersService` on suppliers, sales and deliveries, since the order dialog opens from all three), `overview/alerts.service.ts` (`GET /api/alerts`, worded in the app; provided on the **shell route** because the notifications read it, awaited by the overview with `whenDataLoaded()`, reloaded after goods are received). Other features may inject them when their route provides them.
- `data/`: **still mock**, root-provided until their slice moves to the API: tasks, stock, expenses, sales (`*.service.ts`; `seed.ts` re-exports `@pm/fixtures`). Root services must not inject feature services: the deliveries page adds received goods to the mock `StockService` itself.
- `features/<screen>/<screen>-page.ts`: lazy-loaded route components (default export), each with `.html` and `.scss` files. Dialogs sit next to their screen: `suppliers/order-dialog.ts` (also used by sales) and `tasks/report-issue-dialog.ts`.
- `app.routes.ts`: `/login` (`features/login`) sits outside the shell. Everything else renders inside `Shell` behind `signedIn` (redirects to `/login?returnUrl=…`). `managersOnly` sends the employee role to `/tasks`, `menuLoaded` loads the menu before any manager screen activates (screens read `menu.items` synchronously), and `''` redirects by role. Inventory, reports and settings use `placeholder-page`.

Inside `apps/api/src/`:
- `db/schema.ts` is the Drizzle schema. Migrations live in `apps/api/drizzle/` (generated, commit them). `db/seed-demo.ts` loads the demo; `db/migrate.ts` and `db/seed.ts` are the CLI entry points.
- `auth/`: login, refresh rotation (reuse of a spent refresh token revokes all of the user's sessions), logout, `GET /me`. `JwtAuthGuard` and `RolesGuard` are global: every route needs a token unless `@Public()`, and `@Roles(...MANAGERS)` mirrors `managersOnly`.
- `auth/` also: `GET /me/organizations` and `POST /auth/switch-organization` (org picker: rotates the refresh cookie and reissues tokens for another membership; login lands in the last-used org). `@SuperAdmin()` + global `SuperAdminGuard`: `app_user.superadmin` is a platform flag (claim `sa`, re-checked in the DB on every admin call), not an org role, and grants no tenant access.
- `accounts/accounts.ts`: `createOrganization`, `addMember`, `setSuperadmin`, used by the seed, the `create-account` CLI and `admin/`.
- `admin/`: `/api/admin` (superadmin only): list orgs with member count and last login, org detail, create an org with its first owner, add a member, `PATCH users/:id {disabled}` (also revokes refresh tokens). Targets come from the URL, never `CurrentUser().orgId`.
- `menu/`: the first data domain.
- `suppliers/`: suppliers and ingredients, read-only for now (see Conventions → Suppliers are shared).
- `prices/price-history.ts`: price moves over the last 30 days, derived from `product_price_change` (the only source; written on receiving). Supplier `changePct`, the supplier price banner and alerts all read it; nothing is stored.
- `alerts/`: `GET /api/alerts`, derived on read (price moves ≥ 10 % with the dishes that use the product, from `org_product.used_in`). No dismiss state yet; `id` is stable per condition.
- `purchasing/`: purchase orders. Refs (`P-1042`…) come from `purchase_order_counter`, per organization. Creating an order prices lines from `org_product` (never from the client) and adds a `sent` row to `supplier_delivery`; receiving records quantities, invoice prices and damage, makes the invoice price the price paid (each change goes to `product_price_change`) and upserts the delivery row by ref. Older `supplier_delivery` rows are imported history, linked to an order via `purchase_order_id` when the refs match.
- `testing/test-db.ts`: PGlite with all migrations, for service tests.

Inside `apps/admin/src/app/`: `core/auth.service.ts` (same session model as the app, but signs out any account without `superadmin`), `core/admin-api.ts` (mutations; pages read with `httpResource`), `features/organizations` (list + create dialog) and `features/organization` (members, add-member dialog, disable/enable).

Reserved names: `apps/web` is for the future **public marketing site**, and `apps/api` for the NestJS backend. Don't call the management app "web".

## Screens (route → what it does)

| Route | Screen |
| --- | --- |
| `overview` | "Qendra e kontrollit": attention cards, 6 KPIs with sparklines, food cost chart, gross profit per dish, price changes, margin drops |
| `impact` | Olive oil +15 % impact on 9 dishes: metric toggle, sort, recipe cost before/now, what-if price panel, price-review list. `?item=` selects a dish |
| `tasks` | Manager view: live checklist table, issues, 7-day history. Employee view (mobile-first): tap to complete, readings for tasks that need a note, report-issue dialog, toast with undo |
| `suppliers` | List and detail: alert banner, facts, items with 30-day sparklines, deliveries, "Krijo porosi" order dialog. `?s=` selects a supplier |
| `expenses` | Today's gross-profit target, net-goal chips, break-even, daily bar chart, month-to-date pace, expenses table with an inline add form, cost split, staff |
| `menus` | Menu-engineering scatter (Yll / Kalë pune / Enigmë / Për rishikim), dish detail with a price slider and "Apliko çmimin", dishes table, ingredients view. `?dish=` selects a dish |
| `sales` | 3-step POS CSV import: upload, review matches and stock impact, done with a reorder list |
| `deliveries` | Purchase orders: filters, read-only detail, goods receiving (qty stepper, invoice price, damaged flag, invoice photo), totals per supplier |

Roles come from the user's membership (`owner` and `manager` see everything; `employee` sees only tasks and inventory). In dev builds the header keeps a "preview as" toggle that can only step **down** from the real role; the API enforces the real role regardless. Demo logins: `elena@` (owner), `daniel@` (manager), `lucia@tabernaalba.test` (employee).

## Conventions

- **Language:** all UI text is **hard-coded Albanian**, with no i18n layer (a deliberate decision). Code identifiers and comments are in English.
- **Numbers and money:** always use the shared pipes from `@pm/ui`: `eur`, `eurInt`, `eurSigned`, `pct`, `pp`, `signedPct`, `qty`, `int`. In TypeScript, use the matching functions from `@pm/models`. They follow **German format**: `12.345,50 €`, `73,5 %`. This is the user's explicit choice, set once in `NUMBER_LOCALE` (`libs/shared/models/src/lib/format.ts`). Never hand-format numbers or use Angular's `currency` pipe. Dates use `LOCALE_ID = 'sq'`, giving "e martë, 13 tetor".
- **Styling:** Material 3 via `mat.theme` plus `*-overrides`, in `libs/ui/src/styles/_theme.scss`. Take every color, radius and shadow from the CSS variables in `_tokens.scss` (`--color-accent` #1f6b45, `--warn*`, `--crit*`, `--line`, `--surface`, …). Never hard-code hex values in components.
  - Use Material components for controls: buttons (`matButton="filled|outlined"`), button toggles for segmented controls, `pm-filter-chips` (a chip listbox) for pill filters, outlined form fields, select, slider, checkbox, `MatDialog`, and the snackbar via `ToastService`.
  - Data tables and charts are plain HTML/SVG with the global classes `pm-table`, `pm-panel`, `pm-tiles`, `pm-columns`, `pm-fact` and the rest in `_base.scss`. No chart library.
- **Tones:** `UiTone` (`accent | warn | crit | neutral | puzzle | strong | text`) drives pills, stat values, meters and sparklines. Use it rather than passing colors around.
- **Data services (app):** name them `*.service.ts` / `*Service`, never "store". API reads use `httpResource` (stable in Angular 22), gated on `AuthService.signedIn()`; mutations use `HttpClient` observables. Never `firstValueFrom`/promises in services. A feature data service is `@Injectable()` without `providedIn`, implements `Loadable`, and is provided on its routes via `...withData(MenuService, …)`, whose guard waits for the resources (screens read them synchronously) and revalidates on revisits. Only app-wide state (`core/`) is `providedIn: 'root'`. Dialogs opened from a feature get the opener's `Injector` (see `openOrderDialog`).
- **Angular style:** signals everywhere (`signal`, `computed`, `input()`, `model()`, `output()`), `inject()`, built-in control flow (`@if`, `@for`, `@let`), no NgModules. Selector prefix `pm-`. File names follow Angular 20+ conventions (`overview-page.ts`, no `.component` suffix). Query params bind to inputs (`withComponentInputBinding`).
- **Business rules live in `@pm/models`** (`formulas.ts`), with unit tests. Services compose them. Components only shape data for display. The API reuses the same functions; never duplicate a formula server-side.
- **Multi-tenancy:** every tenant table has `org_id`, and every service method takes `orgId` from `@CurrentUser()`; never from the request body or URL. Dish and location ids are slugs, unique per organization (composite primary keys).
- **Suppliers are shared:** `supplier` and `supplier_product` are global (a directory many restaurants buy from); `org_supplier` (terms, contact, standing) and `org_product` (price paid, ingredient list) are the per-org relationship. Every buyer–supplier row (deliveries, purchase orders and their lines, price changes) carries both `org_id` and `supplier_id`, so a future supplier portal can query by `supplier_id`. `supplier.account_org_id` is reserved for the supplier's own login. The API still returns `Supplier.id` as the slug.
- **Shared DTOs:** request bodies and non-entity responses are defined once in `@pm/contracts` and used by both sides. Never redeclare a DTO in a controller or a service.
- **API style:** controllers stay thin and take `@pm/contracts` DTO classes in `@Body()` (the global `ValidationPipe` whitelists and rejects unknown fields). Config comes only from env vars, parsed in `config/env.ts`.
- **Responsive:** layouts must work at 390px with no horizontal page scroll. Wide tables sit in `.pm-table-wrap`.

## Domain rules (see `docs/design-spec.md` §5–6)

- Gross margin = (price − recipe cost) ÷ price. Food cost % = cost ÷ price, with a 30 % target. "Gross" means after ingredients only; it is never net profit.
- Price alerts fire at ≥ 10 %. Inventory is valued at weighted average cost, and past purchases are never repriced.
- Menu class compares a dish's monthly sales and margin with the menu averages.
- Stock levels: `out` ≤ 0, `below` < min, `near` < 1.4 × min, otherwise `ok`.
- Profit target: margin after variable costs = 1 − food cost − 1,5 % card fees. Daily gross-profit target = (fixed costs + net goal) ÷ open days, recomputed from month-to-date. Staff cost = gross salary × 1,3.
- The prototype clock is frozen at **Tue 13 Oct 2026, 08:12** (`TODAY`, `NOW_HHMM` in `seed.ts`).

## Design source

- The Claude Design export is in `design/` (**git-ignored, local only; never commit it**). `design/proffitmanager.dc.html` is the source of truth: the template plus the prototype script with data and logic.
  - The brand sheet's blue (#2B62E8) is **not** used; the app's green wins.
  - `v1 (Modernist)` is superseded.
- `docs/design-spec.md` lists the tokens, every screen with source line numbers, the component map, the data model and the formulas.
- Human-facing docs live in `docs/`: `architecture.md`, `api.md`, `deployment.md` and ADRs in `docs/decisions/` (README links them all). Update them when an endpoint, table or flow changes.
- Known prototype bug: the design's ingredient price-change table renders empty. Ours shows the rows.

## Roadmap

1. **Backend, in slices.** Done: auth, accounts, menu, suppliers + ingredients, purchase orders, price history (`changePct`, price banner) + price alerts. Next, one service at a time: supplier metrics (`spend30d`, `onTimePct`, the late-delivery banner) → stock (then receiving adds stock server-side, plus stock/expiry alerts) + sales import → expenses → tasks (plus task alerts). Later: a recipe → product link with quantities, for the €/month impact of a price move and a generic impact screen (today it models only olive oil via `oilLitres`). Pattern: schema + migration, seed from `@pm/fixtures`, service tests on PGlite, the service moves into its feature with `httpResource` + `withData()`, screens unchanged, DTOs in `@pm/contracts`. Drop the `seed` import when done.
2. **Admin dashboard:** API done (superadmin flag, `/api/admin`, org switch endpoints) and `apps/admin` (list/create organizations, add members, disable users). Left: hosting for `apps/admin`, user search across orgs, the app-side org picker on `GET /me/organizations` + `POST /auth/switch-organization`, and per-request disabled checks (a disabled user's access token lives up to 15 min). Later: a **supplier portal** (`organization.kind` = supplier, linked via `supplier.account_org_id`) where suppliers see orders from all their restaurant customers, and merging duplicate restaurant-created suppliers.
3. **Hosting:** the app is on Vercel; the API will run on the user's VPS (deferred). The API is env-configured (`DATABASE_URL`, `JWT_SECRET`, `API_PORT`/`PORT`, `CORS_ORIGINS`). The app calls `/api` on its own origin, so the simplest hookup is a Vercel rewrite `/api/:path*` → `https://<vps>/api/:path*` (same-origin, so the `SameSite=lax` refresh cookie and no-CORS setup keep working). **Until then the Vercel deployment cannot sign in.**
4. **Phase-2 screens** that are placeholders today: Inventory, Reports, Settings. These actions also only show a toast for now: record a delivery, add an ingredient, menu builder, edit task templates.
5. **Public site:** `apps/web`.
6. **Housekeeping:**
   - Replace the e2e stub with real flows.
   - The initial bundle is about 795 kB raw / 177 kB gzipped, over the default 500 kB budget warning. Consider lazy-loading more of the header.

## Gotchas

- The Nx Console VS Code extension must be a version that supports Nx 23 (v18.91 is too old). It looks for `node_modules/nx/src/...`, which Nx 23 moved to `dist/`.
- pnpm build scripts are allow-listed in `pnpm-workspace.yaml` (`onlyBuiltDependencies`). Add packages there when pnpm warns about ignored builds.
- `apps/app-e2e/playwright.config.mts` must stay `.mts`.
- Nx loads the root `.env` into **every** task, so don't put `PORT` in it: the Angular dev server would take it too. The API reads `API_PORT` first.
- Local Postgres uses port **5439** (other projects on this machine use 5433 and 1543x).
- The git remote is `git@github.com:lirimimeri/proffit-manager.git` (SSH), branch `main`.
