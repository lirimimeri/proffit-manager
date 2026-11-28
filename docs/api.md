# API reference

This reference was written from the controllers in `apps/api/src`. All routes sit under the global prefix **`/api`**. Request and response bodies are JSON.

| Method | Path | Auth | Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | public | — | `{ status: 'ok' }` |
| `POST` | `/api/auth/login` | public · 10/min | `LoginRequest` | `AuthTokens` + `pm_refresh` cookie |
| `POST` | `/api/auth/refresh` | public (cookie) · 30/min | — | `AuthTokens` + new `pm_refresh` cookie |
| `POST` | `/api/auth/logout` | public (cookie) | — | `204` |
| `GET` | `/api/me` | any role | — | `SessionInfo` |
| `GET` | `/api/menu/items` | owner, manager | — | `MenuItem[]` |
| `GET` | `/api/menu/items/:id` | owner, manager | — | `MenuItem` |
| `PATCH` | `/api/menu/items/:id` | owner, manager | `MenuItemPatch` | `MenuItem` |
| `GET` | `/api/suppliers` | owner, manager | — | `Supplier[]` |
| `GET` | `/api/ingredients` | owner, manager | — | `Ingredient[]` |

Types come from `@pm/contracts` (requests, `AuthTokens`, `SessionInfo`) and `@pm/models` (entities).

## Conventions

- **Auth:** every route requires `Authorization: Bearer <accessToken>` unless the table marks it public. The organization is always taken from the token, so no endpoint accepts an org id. All data is scoped to the caller's organization.
- **Validation:** the global `ValidationPipe` runs with `whitelist`, `forbidNonWhitelisted` and `transform`. Unknown fields and invalid values return `400`, with Nest's standard body `{ statusCode, message: string[], error }`.
- **Rate limits** (`@nestjs/throttler`, counted per client IP and per route):

  | Scope | Limit |
  | --- | --- |
  | Every route (default) | 300 requests / 60 s |
  | `POST /api/auth/login` | 10 requests / 60 s |
  | `POST /api/auth/refresh` | 30 requests / 60 s |

  An exceeded limit returns `429 Too Many Requests`. The login page shows a "try again later" message for it.

### Errors

| Status | When |
| --- | --- |
| `400` | Body fails validation or contains unknown fields |
| `401` | Missing, invalid or expired access token. Also wrong credentials, and a refresh token that is missing, expired, revoked or reused |
| `403` | Signed in, but the role is not allowed (e.g. an employee calling `/api/menu/items`) |
| `404` | Unknown id within the caller's organization |
| `429` | Rate limit exceeded |

---

## Health

### `GET /api/health`

Public. Runs `select 1` against the database. Returns `200 { "status": "ok" }`, or `500` if the database can't be reached. Use it as the VPS health check.

## Auth

The refresh token is never in a response body. It travels in the cookie **`pm_refresh`**: `HttpOnly`, `SameSite=Lax`, `Path=/api/auth`, `Secure` when `NODE_ENV=production`, expiring after `REFRESH_TOKEN_TTL_DAYS` (default 30). Clients must send requests with credentials (`withCredentials: true`). See [architecture.md → Auth flow](architecture.md#auth-flow).

### `POST /api/auth/login`

Public. Limit 10/min.

```ts
// LoginRequest
{ email: string;    // valid email, ≤ 254 chars, compared lower-cased
  password: string } // 1–200 chars
```

`200`:

```ts
// AuthTokens
{ accessToken: string; // JWT, HS256
  expiresIn: number }  // seconds, ACCESS_TOKEN_TTL (default 900)
```

The response also sets the `pm_refresh` cookie. A user who belongs to several organizations is signed in to the oldest membership.

Errors:
- `400`: the body is invalid.
- `401` `Invalid email or password`: unknown email, wrong password, disabled user, or no membership. All four give the same response.
- `429`: rate limit exceeded.

### `POST /api/auth/refresh`

Public; uses the `pm_refresh` cookie, with no body. Limit 30/min.

`200 AuthTokens` and a **new** cookie. The presented token is revoked.

Errors: `401` when the cookie is missing or the token is unknown, expired or already revoked. The response also clears the cookie. A revoked (reused) token also **revokes all of the user's sessions**.

### `POST /api/auth/logout`

Public; uses the `pm_refresh` cookie. Revokes that refresh token if there is one, then clears the cookie. Always returns `204`.

### `GET /api/me`

Any signed-in role.

```ts
// SessionInfo
{
  user: { id; name; firstName; initials; role: 'owner' | 'manager' | 'employee'; title; shortName };
  organization: { id: string; name: string };
  locations: { id: string; label: string }[]; // filtered by membership.location_ids when set
}
```

Errors: `401` if the token is invalid, the user is disabled, or the membership no longer exists.

## Menu

Controller `menu/menu.controller.ts`, `@Roles('owner', 'manager')`.

### `GET /api/menu/items`

Returns `MenuItem[]` in menu order, with recipes:

```ts
// MenuItem (@pm/models)
{
  id: string;            // slug, unique per org
  name: string; shortName: string;
  category: 'Antipasta' | 'Pjata kryesore' | 'Ëmbëlsira' | 'Pije';
  price: number;         // EUR
  soldPerMonth: number;
  oilLitres: number;     // olive oil per portion, priced separately
  recipe: { name: string; cost: number }[]; // cost per portion, EUR
  stockUse: Record<string, number>;         // per portion, by stock key
  inPriceReview?: boolean;
}
```

### `GET /api/menu/items/:id`

Returns one `MenuItem`. `404` if `:id` is unknown in the caller's organization.

### `PATCH /api/menu/items/:id`

```ts
// MenuItemPatch: every field is optional
{ price?: number;          // 0.01–10 000, at most 2 decimals; stored rounded to cents
  inPriceReview?: boolean }
```

Returns the updated `MenuItem`. Errors: `400` for invalid values or unknown fields, `404` for an unknown id.

## Suppliers and ingredients

Controller `suppliers/suppliers.controller.ts`, `@Roles('owner', 'manager')`. Both endpoints are read-only for now. Each returns the global supplier data joined with the caller's own relationship (see [architecture.md → Shared suppliers](architecture.md#shared-suppliers)).

### `GET /api/suppliers`

Returns the suppliers the organization buys from (`org_supplier`), in the organization's order:

```ts
// Supplier (@pm/models)
{
  id: string;            // the supplier's slug, e.g. "premio"
  name; category; phone; // global
  since; contact; paymentTerms; deliveryDays; // this org's relationship
  spend30d: number; onTimePct: number;
  alert?: { level: 'warn' | 'crit'; text: string; linksToImpact?: boolean };
  items: { name; unitPrice; unit; changePct }[];               // org_product rows listed under this supplier
  deliveries: { date; ref; amount; status: 'ok' | 'late' | 'pending' | 'sent' }[];
}
```

### `GET /api/ingredients`

Returns the products the organization tracks as ingredients (`org_product.ingredient_position` is set):

```ts
// Ingredient (@pm/models)
{ name: string; supplierId: string /* slug */; unitPrice: number; unit: string;
  changePct: number; usedIn: string[] /* menu item ids */; status: 'ok' | 'low' | 'crit' | 'exp' }
```

`changePct` (on supplier items and ingredients) is **derived**, not stored. It is the move from the price paid 30 days ago (`PRICE_WINDOW_DAYS`) to today's price, read from `product_price_change`. Products with no change in that window show `0`. A supplier's `alert` is also derived when one of its products rose by at least 10 %, e.g. "Vaj ulliri, ekstra i virgjër u rrit 15,0 % (8,00 € → 9,20 €/L) më 27 Nën. Prek 9 artikuj të menusë.". Otherwise the stored `org_supplier.alert_*` banner is returned. `linksToImpact` is set only for the product the impact screen models (olive oil).

## Alerts

Controller `alerts/alerts.controller.ts`, `@Roles('owner', 'manager')`.

### `GET /api/alerts`

Returns the organization's alerts, **derived on every read**. Nothing is stored, and there is no seen or dismissed state yet; `id` is stable per condition, so that state can be added later. An organization with no data gets `[]`. For now, only supplier price moves:

```ts
// AlertDto (@pm/contracts) = PriceAlert
{
  kind: 'price';
  id: string;                 // `price:<productId>`
  at: string;                 // ISO, the latest price change in the window
  supplier: { id: string /* slug */; name: string };
  product: { name: string; unit: string };
  oldPrice: number;           // price paid at the window start
  newPrice: number;           // price paid now
  changePct: number;          // 15 = +15 %
  dishes: { id: string; name: string }[];  // org_product.used_in, in menu order
  onImpactScreen: boolean;    // the impact screen models this product (olive oil, until recipes link products)
}
```

- A product raises an alert when its price paid moved by at least `PRICE_ALERT_THRESHOLD` (10 %), up or down, within the last 30 days.
- Several changes in the window compound from the earliest old price.
- Price changes are written when goods are received at a new invoice price (`POST /api/purchase-orders/:ref/receive`).
- Order: rises first, then by `|changePct|` × the number of dishes.
- The app writes the wording (`features/overview/alerts.service.ts`).
- Stock, expiry and task alerts will join the union as those slices move to the API.

---

## In progress

Other sessions are adding these endpoints. They are not documented here until they land:

- **Purchase orders / goods receiving** (deliveries slice).
- **`/api/admin/*`** for a superadmin: create organizations and users, usage metrics.
