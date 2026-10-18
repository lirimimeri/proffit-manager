# proffitmanager

Restaurant profitability platform for owners, managers and kitchen staff. It covers food cost, menu engineering, supplier price changes and their impact on dishes, purchasing and goods receiving, daily POS sales import into stock, fixed expenses against a monthly profit target, and opening checklists. Mock restaurant: Taberna Alba, with two locations in Valencia.

**Status:** the UI phase is done. All screens from the Claude Design run on in-memory mock data. There is no backend yet.

## Commands

Requires **Node 24** (`nvm use`; Nx 23 needs native TypeScript stripping and fails on Node 22.12) and **pnpm**.

```sh
pnpm install
pnpm exec nx serve app                                    # http://localhost:4200
pnpm exec nx run-many -t lint test build                  # what must pass before committing
pnpm exec nx test models                                  # formulas + formatting (vitest)
pnpm exec nx test ui                                      # pipes + components (vitest + analog)
pnpm exec nx build app                                    # production build
```

`app` has no unit-test target yet; its logic lives in `@pm/models` (tested) and in the stores.

## Layout

| Project | Path | Notes |
| --- | --- | --- |
| `app` | `apps/app` | The management app: Angular 22, Material 3, zoneless, standalone components, signals |
| `app-e2e` | `apps/app-e2e` | Playwright. `src/example.spec.ts` is still the generator stub and would fail |
| `@pm/models` | `libs/shared/models` | Plain TypeScript: entities, business formulas, number formatting. Shared with the future API, so no Angular imports |
| `@pm/ui` | `libs/ui` | Design tokens, the Material 3 theme, shared components and the format pipes |

Inside `apps/app/src/app/`:
- `shell/`: sticky header (logo, location select, prototype role switcher, notifications menu, avatar), pill navigation, and the pinned "Detyrat ditore" progress button.
- `data/`: `seed.ts` holds all mock data, ported from the prototype. `*.store.ts` are root-provided signal stores: session, menu, tasks, stock, purchasing, expenses, alerts, sales.
- `features/<screen>/<screen>-page.ts`: lazy-loaded route components (default export), each with `.html` and `.scss` files. Dialogs sit next to their screen: `suppliers/order-dialog.ts` (also used by sales) and `tasks/report-issue-dialog.ts`.
- `app.routes.ts`: everything renders inside `Shell`. `managersOnly` sends the employee role to `/tasks`, and `''` redirects by role. Inventory, reports and settings use `placeholder-page`.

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

Roles (a prototype switcher in the header): `owner` and `manager` see everything; `employee` sees only tasks and inventory.

## Conventions

- **Language:** all UI text is **hard-coded Albanian**, with no i18n layer (a deliberate decision). Code identifiers and comments are in English.
- **Numbers and money:** always use the shared pipes from `@pm/ui`: `eur`, `eurInt`, `eurSigned`, `pct`, `pp`, `signedPct`, `qty`, `int`. In TypeScript, use the matching functions from `@pm/models`. They follow **German format**: `12.345,50 €`, `73,5 %`. This is the user's explicit choice, set once in `NUMBER_LOCALE` (`libs/shared/models/src/lib/format.ts`). Never hand-format numbers or use Angular's `currency` pipe. Dates use `LOCALE_ID = 'sq'`, giving "e martë, 13 tetor".
- **Styling:** Material 3 via `mat.theme` plus `*-overrides`, in `libs/ui/src/styles/_theme.scss`. Take every color, radius and shadow from the CSS variables in `_tokens.scss` (`--color-accent` #1f6b45, `--warn*`, `--crit*`, `--line`, `--surface`, …). Never hard-code hex values in components.
  - Use Material components for controls: buttons (`matButton="filled|outlined"`), button toggles for segmented controls, `pm-filter-chips` (a chip listbox) for pill filters, outlined form fields, select, slider, checkbox, `MatDialog`, and the snackbar via `ToastService`.
  - Data tables and charts are plain HTML/SVG with the global classes `pm-table`, `pm-panel`, `pm-tiles`, `pm-columns`, `pm-fact` and the rest in `_base.scss`. No chart library.
- **Tones:** `UiTone` (`accent | warn | crit | neutral | puzzle | strong | text`) drives pills, stat values, meters and sparklines. Use it rather than passing colors around.
- **Angular style:** signals everywhere (`signal`, `computed`, `input()`, `model()`, `output()`), `inject()`, built-in control flow (`@if`, `@for`, `@let`), no NgModules. Selector prefix `pm-`. File names follow Angular 20+ conventions (`overview-page.ts`, no `.component` suffix). Query params bind to inputs (`withComponentInputBinding`).
- **Business rules live in `@pm/models`** (`formulas.ts`), with unit tests. Stores compose them. Components only shape data for display.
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
- Known prototype bug: the design's ingredient price-change table renders empty. Ours shows the rows.

## Roadmap

1. **Backend** (next, not started): `apps/api` with NestJS + Postgres. `@pm/models` entities become the DTO contract. Replace each `data/*.store.ts` seed with HTTP calls; the screens should not need changes.
2. **Auth and roles:** real login replaces the header role switcher. Keep the employee route guard and enforce it server-side too.
3. **Phase-2 screens** that are placeholders today: Inventory, Reports, Settings. These actions also only show a toast for now: record a delivery, add an ingredient, menu builder, edit task templates.
4. **Public site:** `apps/web`.
5. **Housekeeping:**
   - Replace the e2e stub with real flows.
   - The initial bundle is about 760 kB raw / 168 kB gzipped, over the default 500 kB budget warning. Consider lazy-loading more of the header.

## Gotchas

- The Nx Console VS Code extension must be a version that supports Nx 23 (v18.91 is too old). It looks for `node_modules/nx/src/...`, which Nx 23 moved to `dist/`.
- pnpm build scripts are allow-listed in `pnpm-workspace.yaml` (`onlyBuiltDependencies`). Add packages there when pnpm warns about ignored builds.
- `apps/app-e2e/playwright.config.mts` must stay `.mts`.
- The git remote is `git@github.com:lirimimeri/proffit-manager.git` (SSH), branch `main`.
