# Architecture

- [Big picture](#big-picture)
- [API](#api)
- [Auth flow](#auth-flow)
- [Data model](#data-model)
- [App](#app)
- [Shared libraries](#shared-libraries)
- [In progress](#in-progress)

## Big picture

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| V["Vercel<br/>Angular app (static SPA)"]
  B -->|"/api/* (same origin)"| R{{"Vercel rewrite<br/>(planned)"}}
  R --> N["NestJS API<br/>on the VPS (planned)"]
  N --> P[(Postgres 17)]
  subgraph Local dev
    D["nx serve app :4200"] -->|proxy /api| A["NestJS :3000"] --> L[("Docker Postgres :5439")]
  end
```

- The app always calls `/api` **on its own origin**. Locally the Angular dev server proxies it (`apps/app/proxy.conf.json`). In production a Vercel rewrite will forward it to the VPS. Because every call stays same-origin, the `SameSite=lax` refresh cookie works and no CORS setup is needed.
- Vercel serves only the Angular build today. Until the API is running on the VPS, `/api/*` returns 404 on Vercel and sign-in fails. See [deployment.md](deployment.md).
- Business rules live once, in `@pm/models`, and both sides import them. The HTTP contract lives once, in `@pm/contracts`.

## API

`apps/api/src/`, NestJS 11 on Express. All routes sit under the global prefix `/api`.

| Path | Contents |
| --- | --- |
| `main.ts` | Bootstrap: `/api` prefix, `cookie-parser`, global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), CORS only when `CORS_ORIGINS` is set |
| `app/app.module.ts` | Wires config, throttler, `DbModule`, `AuthModule`, `MenuModule`, `SuppliersModule`; `HealthController` |
| `config/env.ts` | `parseEnv()`: the only place env vars are read and validated |
| `db/` | `schema.ts` (Drizzle schema), `db.ts` (`DB` injection token, pg pool), `migrate.ts`, `seed.ts`, `seed-demo.ts` |
| `auth/` | Login, refresh, logout, `GET /me`; guards and decorators (`auth-user.ts`, `guards.ts`); argon2 password hashing (`password.ts`) |
| `accounts/accounts.ts` | `createOrganization`, `addMember`: used by the seed and the `create-account` CLI, and later by the admin dashboard |
| `menu/` | Menu items and recipes (read and patch) |
| `suppliers/` | Suppliers and ingredients (read-only) |
| `scripts/create-account.ts` | CLI to create a user, and optionally a new organization |
| `testing/test-db.ts` | `createTestDb()`: in-memory PGlite with every migration applied |

### Global guards

Three `APP_GUARD`s run on every request, in this order:

1. **`ThrottlerGuard`**: default limit of 300 requests per minute per client. `@Throttle` sets tighter limits on login (10/min) and refresh (30/min). An exceeded limit returns `429`.
2. **`JwtAuthGuard`**: requires `Authorization: Bearer <access token>` (HS256, issuer `proffitmanager`) and puts the claims on `req.user`. Routes marked **`@Public()`** skip it: login, refresh, logout and health. A missing or invalid token returns `401`.
3. **`RolesGuard`**: enforces **`@Roles(...)`** on a controller or handler. `MANAGERS = ['owner', 'manager']` mirrors the app's `managersOnly` route guard. A route without `@Roles` is open to any signed-in user. A role that doesn't match returns `403`.

The role in the token is the user's **real** role. The app's dev-only "preview as" toggle has no effect on the API.

### Multi-tenancy

Every tenant table has `org_id`. Each service method takes `orgId` as its first argument, and the controller passes it from **`@CurrentUser()`**, which returns the `AuthUser` decoded from the access token (`userId`, `orgId`, `role`, `locationIds`). The org is never read from the body or the URL. Slug ids (dishes, locations) are unique only per organization, so those tables use composite primary keys `(org_id, id)`.

The database backs this up: a row that points at another tenant row references it through a composite foreign key that includes `org_id` (and `supplier_id` for buyer–supplier rows). An order line, delivery or price change therefore can't name another organization or supplier than the order it belongs to, and `org_product` / `product_price_change` can't pair a product with a supplier that doesn't sell it (`purchase_order_tenant_uq`, `supplier_product_id_supplier_uq`). The links from `supplier_delivery` and `product_price_change` to an order are `ON DELETE NO ACTION`, since `SET NULL` would also null `org_id`; orders are only removed by cascades that remove those rows in the same statement. `db/schema-integrity.spec.ts` covers these rules. There is no row-level security yet.

### Config

`config/env.ts` parses and validates the environment once. Nest's `ConfigModule` calls it at startup, and the CLI scripts call `loadDotEnv()` and then read `process.env`. Invalid config stops the process with a list of the problems.

| Variable | Default | Notes |
| --- | --- | --- |
| `DATABASE_URL` | — | Required |
| `JWT_SECRET` | — | Required, at least 32 characters |
| `API_PORT` / `PORT` | `3000` | `API_PORT` wins. Use it in `.env`, because Nx loads `.env` into every task and the Angular dev server would also pick up `PORT` |
| `NODE_ENV` | `development` | `production` sets the cookie's `Secure` flag; the seed refuses to run |
| `ACCESS_TOKEN_TTL` | `900` | Seconds (15 min) |
| `REFRESH_TOKEN_TTL_DAYS` | `30` | |
| `CORS_ORIGINS` | empty | Comma-separated. Leave it empty when the app reaches the API same-origin |
| `SEED_PASSWORD` | `taberna-demo` | Seed only |

### Migrations and seeding

- Edit `db/schema.ts`, then run `nx run api:db-generate --name=<change>`. drizzle-kit (`apps/api/drizzle.config.ts`, `casing: 'snake_case'`) writes SQL to `apps/api/drizzle/`. Commit both the SQL and the `meta/` folder.
- `nx run api:db-migrate` applies the migrations. `nx run api:db-seed` loads Taberna Alba from `@pm/fixtures`: it deletes the previous demo organization and demo users, recreates them, and upserts the shared suppliers.

### Tests

Service tests (`*.service.spec.ts`, Vitest) run against **PGlite**, a real Postgres compiled to WASM that runs in memory. `createTestDb()` applies the same migrations as production, so tests exercise the real SQL without Docker. Run them with `nx test api`.

## Auth flow

```mermaid
sequenceDiagram
  autonumber
  participant U as Browser (AuthService)
  participant I as authInterceptor
  participant A as API /api/auth
  participant D as Postgres

  Note over U,A: Login
  U->>A: POST /auth/login {email, password}
  A->>D: verify argon2 hash, pick oldest membership
  A->>D: insert refresh_token (SHA-256 hash, 30 days)
  A-->>U: {accessToken, expiresIn: 900} + Set-Cookie pm_refresh (httpOnly, SameSite=lax, Path=/api/auth)
  U->>A: GET /me (Bearer)
  A-->>U: SessionInfo (user, organization, locations)
  Note over U: access token kept in a signal (memory only)

  Note over U,A: Data request after the token expired
  U->>I: GET /api/menu/items
  I->>A: + Authorization: Bearer (expired)
  A-->>I: 401
  I->>A: POST /auth/refresh (cookie)
  A->>D: revoke old token, insert new one
  A-->>I: new accessToken + new pm_refresh cookie
  I->>A: retry GET /api/menu/items
  A-->>U: 200

  Note over U,A: Reload
  U->>A: restore(): POST /auth/refresh, then GET /me
  A-->>U: signed in again (or redirect to /login)

  Note over A,D: Reuse detection
  A->>D: refresh with an already-revoked token
  A->>D: revoke ALL of the user's live refresh tokens
  A-->>U: 401, cookie cleared, so every device must sign in again
```

Key points:

- **Access token**: a JWT signed with HS256 that lasts 15 minutes (`ACCESS_TOKEN_TTL`). Its claims are `sub`, `org`, `role` and `locs`. The app keeps it only in a signal in memory, never in storage.
- **Refresh token**: 32 random bytes, stored in the database only as a SHA-256 hash. It travels in the httpOnly cookie **`pm_refresh`**. The cookie is scoped to `Path=/api/auth`, so it is never sent with data requests, and it gets `Secure` in production.
- **Rotation**: every refresh revokes the presented token and issues a new pair. The revocation is a conditional `UPDATE … WHERE revoked_at IS NULL`, so two parallel refreshes cannot both succeed.
- **Reuse detection**: presenting an already-revoked token is treated as theft. The API revokes every live session of that user and returns `401`.
- **Role changes** take effect at the next refresh, because `issue()` re-reads the user's membership each time.
- **Login** compares the password against a dummy hash when the email is unknown or the user is disabled, so response timing doesn't reveal which emails exist. A user with several memberships is signed in to the oldest one; an organization picker is on the roadmap.
- **App side** (`core/auth.service.ts`):
  - `restore()` runs once per page load from the `signedIn` route guard. It calls refresh and then `/me`.
  - Concurrent `refresh()` calls share one request.
  - `authInterceptor` adds the Bearer header to `/api/*` requests, but not to `/api/auth/*`. On a `401` it refreshes once and retries. If the refresh fails, `expire()` sends the user to `/login?expired=1&returnUrl=…`.
  - `logout()` calls the API and then does a full page reload, so no in-memory service keeps the previous user's data.

## Data model

From `apps/api/src/db/schema.ts`. The table names are singular, and `app_user` avoids the reserved word `user`.

```mermaid
erDiagram
  organization ||--o{ location : has
  organization ||--o{ membership : has
  app_user ||--o{ membership : has
  app_user ||--o{ refresh_token : has
  organization ||--o{ refresh_token : "signed in to"
  organization ||--o{ menu_item : owns
  menu_item ||--o{ recipe_line : "recipe"

  supplier ||--o{ supplier_product : sells
  organization ||--o{ org_supplier : "buys from"
  supplier ||--o{ org_supplier : "sells to"
  org_supplier ||--o{ org_product : "price list / ingredients"
  supplier_product ||--o{ org_product : "bought as"
  org_supplier ||--o{ supplier_delivery : deliveries
  organization |o--o{ supplier : "account_org_id (future portal)"

  organization {
    uuid id PK
    text name
  }
  location {
    uuid org_id PK
    text id PK "slug"
    text label
    int position
  }
  app_user {
    uuid id PK
    text email UK "lower-cased"
    text password_hash "argon2"
    text name
    bool disabled
  }
  membership {
    uuid user_id PK
    uuid org_id PK
    role role "owner|manager|employee"
    text title
    text_array location_ids "null = all"
  }
  refresh_token {
    uuid id PK
    uuid user_id FK
    uuid org_id FK
    text token_hash UK "sha256"
    timestamptz expires_at
    timestamptz revoked_at
  }
  menu_item {
    uuid org_id PK
    text id PK "slug"
    text name
    numeric price
    int sold_per_month
    numeric oil_litres
    jsonb stock_use
    bool in_price_review
  }
  recipe_line {
    uuid org_id PK
    text menu_item_id PK
    int position PK
    text name
    numeric cost
  }
  supplier {
    uuid id PK
    text slug UK
    text name
    text category
    uuid account_org_id FK "supplier's own org"
    uuid created_by_org_id FK "null = curated"
  }
  supplier_product {
    uuid id PK
    uuid supplier_id FK
    text name
    text unit
  }
  org_supplier {
    uuid org_id PK
    uuid supplier_id PK
    text contact
    text payment_terms
    text delivery_days
    numeric spend_30d
    int on_time_pct
    alert_level alert_level
  }
  org_product {
    uuid org_id PK
    uuid product_id PK
    uuid supplier_id FK
    numeric unit_price
    int item_position "set = listed under supplier"
    int ingredient_position "set = tracked ingredient"
    text_array used_in "menu item ids"
    ingredient_status ingredient_status
  }
  supplier_delivery {
    uuid org_id PK
    text ref PK
    uuid supplier_id FK
    text date
    numeric amount
    delivery_status status
  }
```

### Shared suppliers

A supplier such as a wholesale olive-oil distributor sells to many restaurants. The model therefore splits suppliers into a **global** part and a **per-organization relationship**:

| Global (no `org_id`) | Per organization (`org_id` + `supplier_id`) |
| --- | --- |
| `supplier`: name, category, phone, slug | `org_supplier`: contact, payment terms, delivery days, customer since, spend, on-time %, alert |
| `supplier_product`: what the supplier sells (name, unit) | `org_product`: the price this org pays, its 30-day change, and whether it is tracked as an ingredient (`used_in`, status) |
| | `supplier_delivery`: deliveries from that supplier to that org |

- Every buyer–supplier row carries **both** `org_id` and `supplier_id`, and has a composite foreign key to `org_supplier`. Rows that name a product or an order also reference it by `(product_id, supplier_id)` or `(order_id, org_id, supplier_id)` (see Multi-tenancy). A future **supplier portal** can then list every customer's orders with `WHERE supplier_id = …` (`supplier_delivery_supplier_idx`).
- `supplier.account_org_id` is reserved for the supplier's own organization once it signs in. `created_by_org_id` records which restaurant added an entry; it is null for curated entries. Merging duplicates is on the roadmap.
- Prices are never global, because two restaurants pay different prices for the same product.
- The API still returns the slug as `Supplier.id`, so URLs like `/suppliers?s=premio` keep working.
- `spend_30d`, `on_time_pct` and the alert are stored for now. They will be derived from purchase orders and price history once those exist.

See [ADR 0001](decisions/0001-shared-suppliers.md).

## App

`apps/app/src/app/`: Angular 22, zoneless, standalone components, signals, built-in control flow.

| Folder | Contents | Provided in |
| --- | --- | --- |
| `core/` | `auth.service.ts`, `session.service.ts` (user, role, locations, selected location, dev role preview), `auth.interceptor.ts`, `route-data.ts` (`Loadable`, `whenLoaded`, `withData`) | root |
| `features/<screen>/` | Lazy route components (`<screen>-page.ts` + `.html` + `.scss`, default export), dialogs, and the **API-backed data services** of the domain the feature owns: `menus/menu.service.ts`, `suppliers/suppliers.service.ts` | the feature's routes, via `withData()` |
| `data/` | **Mock** services still on demo data: tasks, stock, expenses, sales. `seed.ts` re-exports `@pm/fixtures` | root |
| `shell/` | Sticky header (logo, location select, dev-only role preview, notifications, account menu with "Dil"), pill navigation, pinned "Detyrat ditore" button | — |

### Feature data services

- A feature data service is `@Injectable()` **without** `providedIn` and implements `Loadable`.
- It reads with **`httpResource`**, and the request is gated on `AuthService.signedIn()`: `httpResource(() => auth.signedIn() ? '/api/suppliers' : undefined)`. Mutations use `HttpClient` observables. `MenuService` saves prices optimistically, and if the save fails it reverts the change and shows a toast.
- Routes provide it with **`...withData(MenuService, SuppliersService)`** (`app.routes.ts`). This spreads `providers` and a `canActivate` guard onto the route. The guard waits until each service's `loaded()` emits:
  - On a first visit, `whenLoaded()` waits for the resource to resolve.
  - On a revisit, the resource already has a value. It reloads in the background and navigation is not held up.
  - On an earlier error, the resource is retried.
  - If loading fails, a toast appears and navigation is cancelled.
- Because of this guard, screens read `menu.items` and `suppliers.suppliers` **synchronously**, with no loading states in templates.
- Dialogs opened from a feature receive the opener's `Injector`, so they see the route-scoped services (see `openOrderDialog`).
- **`AlertsService`** (`features/overview/alerts.service.ts`) is the exception to "provided per feature route". The shell's notifications read it, so it is provided on the **shell route** (`providers: [AlertsService]`, not awaited, so staff screens never wait on it). The overview awaits it with `whenDataLoaded(MenuService, AlertsService)`, the guard that `withData()` uses. `PurchasingService` reloads it after goods are received, since that is when prices change.

### Price history and alerts

`product_price_change` is the only source of price moves. Receiving a purchase order at a different invoice price appends a row and updates `org_product.unit_price` in the same transaction. Everything else is derived on read from the last 30 days of rows (`prices/price-history.ts`, index `(org_id, created_at)`):
- `changePct` on supplier items and ingredients.
- A supplier's price banner (rises ≥ 10 %).
- `GET /api/alerts`.

Nothing is stored, so an alert disappears by itself once its change is older than 30 days or a later invoice brings the price back. A write-time hook only becomes necessary for pushed notifications, dismiss state, or a supplier portal that changes catalogue prices for many organizations at once.

### Why the mock services stay in root

The `data/*.service.ts` services hold mutable in-memory demo state, such as checked tasks, stock levels and draft orders. That state must survive navigation between screens, and several screens and the shell share it: the tasks progress button and the notifications both read it. As root singletons they behave like a backend would. When a slice moves to the API, its service moves into the owning feature and switches to `httpResource` and `withData()`. Root services must never inject feature services, which would not exist outside their routes. See [ADR 0002](decisions/0002-feature-scoped-services.md).

### Routing

`app.routes.ts`:

- `/login` sits outside the shell, behind `signedOut`.
- Everything else renders inside `Shell`, behind **`signedIn`**. That guard calls `restore()` and otherwise redirects to `/login?returnUrl=…`.
- **`managersOnly`** sends the employee role to `/tasks`. The empty path redirects by role.
- Inventory, reports and settings use `placeholder-page`.
- Query params bind to component inputs (`withComponentInputBinding`), for example `/menus?dish=…` and `/suppliers?s=…`.

## Shared libraries

| Library | Rules |
| --- | --- |
| `@pm/models` | Plain TypeScript, with no Angular or Nest imports. Holds the **entities** (which double as API response shapes: `MenuItem`, `Supplier`, `Ingredient`, …), the **formulas** (`formulas.ts`: recipe cost, gross margin, menu class, stock level, weighted average cost, profit target, CSV parsing) and **formatting** (`format.ts`, `NUMBER_LOCALE = 'de-DE'`). It is the single source of business rules: services in the app and the API compose these functions and never re-implement them. Unit-tested. |
| `@pm/contracts` | The HTTP contract. Request DTOs are **classes with class-validator decorators** (`LoginRequest`, `MenuItemPatch`), which the API uses directly in `@Body()`. Response shapes that aren't entities are interfaces (`AuthTokens`, `SessionInfo`). The app may only `import type` from it, so class-validator never reaches the browser bundle; `@typescript-eslint/no-restricted-imports` in `apps/app/eslint.config.mjs` enforces this. See [ADR 0003](decisions/0003-shared-contracts.md). |
| `@pm/fixtures` | The Taberna Alba demo data. The API seed loads it into Postgres. The app's mock services import it through `data/seed.ts` until their slice moves to the API. |
| `@pm/ui` | Design tokens (`styles/_tokens.scss`), the Material 3 theme (`_theme.scss`), global classes (`_base.scss`: `pm-table`, `pm-panel`, …), shared components (`pm-pill`, `pm-sparkline`, `pm-stat-tile`, `pm-filter-chips`, `pm-qty-stepper`, …), `ToastService`, and the format pipes (`eur`, `pct`, `qty`, …). |

## In progress

Other work was under way when this was written. It is not described here yet:

- **Supplier metrics:** `spend30d`, `onTimePct` and the late-delivery banner are still stored on `org_supplier`, to be derived from orders and deliveries.
- **Admin / superadmin:** a `superadmin` concept and `/admin` endpoints built on `accounts.ts`, for creating organizations and users and for usage metrics.

Update this doc and [api.md](api.md) when they land.
