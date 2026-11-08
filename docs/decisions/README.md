# Architecture decision records

Short records of decisions that shape the code: the context, what was decided, and what follows from it. Add a new numbered file when a decision changes; don't rewrite history. Mark the old record "Superseded by NNNN".

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-shared-suppliers.md) | Shared suppliers with per-organization relationships | Accepted |
| [0002](0002-feature-scoped-services.md) | Feature-scoped data services with `httpResource` instead of root stores | Accepted |
| [0003](0003-shared-contracts.md) | `@pm/contracts` for DTOs shared by API and app | Accepted |
| [0004](0004-vercel-app-vps-api.md) | Vercel for the app, a VPS for the API, same-origin `/api` | Accepted (VPS pending) |
| [0005](0005-albanian-ui-german-numbers.md) | Hard-coded Albanian UI with German number formatting | Accepted |
