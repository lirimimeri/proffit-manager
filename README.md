# proffitmanager

Restaurant profitability platform: food cost, menu engineering, supplier prices, purchasing, daily sales import, expenses and daily checklists. The UI is in Albanian.

## Workspace

| Project | Path | What it is |
| --- | --- | --- |
| `app` | `apps/app` | Angular 22 + Material 3 management app (mock data for now) |
| `app-e2e` | `apps/app-e2e` | Playwright tests for `app` |
| `@pm/models` | `libs/shared/models` | Entities, business formulas and number formatting (plain TS, shared with the future NestJS API) |
| `@pm/ui` | `libs/ui` | Design tokens, Material 3 theme, shared components and format pipes |

`web` is reserved for the public website, and `api` for the NestJS + Postgres backend.

## Getting started

Requires Node 24 (`nvm use`) and pnpm.

```sh
pnpm install
pnpm exec nx serve app          # http://localhost:4200
pnpm exec nx run-many -t lint test build
```

## Design

The Claude Design export is kept locally in `design/` (git-ignored, not in the repo). `docs/design-spec.md` maps it to tokens, screens, components, data model and formulas.

Numbers use German formatting (`12.345,50 €`) through the shared pipes; change `NUMBER_LOCALE` in `libs/shared/models/src/lib/format.ts` to switch the whole platform.
