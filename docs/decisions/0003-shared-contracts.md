# 0003. `@pm/contracts` for DTOs shared by API and app

**Status:** Accepted

## Context

The API validates request bodies with `class-validator` DTO classes, and the app sends those same bodies. Declaring the shapes twice lets them drift. Putting the classes in `@pm/models` would pull `class-validator` into a library that is meant to be plain TypeScript, and from there into the browser bundle.

## Decision

- A separate library, `@pm/contracts` (`libs/shared/contracts`), holds the HTTP contract:
  - **request DTO classes** with `class-validator` decorators (`LoginRequest`, `MenuItemPatch`), which the API uses directly in `@Body()`;
  - **response interfaces** that are not entities (`AuthTokens`, `SessionInfo`).
- Entities returned as-is (`MenuItem`, `Supplier`, `Ingredient`) stay in `@pm/models`.
- The app may only `import type` from `@pm/contracts`. A `@typescript-eslint/no-restricted-imports` rule with `allowTypeImports` in `apps/app/eslint.config.mjs` enforces this.

## Consequences

- There is one definition per DTO. A change breaks the compile on both sides.
- `class-validator` never reaches the browser bundle.
- The app gets no client-side validation from these decorators. Forms validate on their own, and the API is the authority.
- Never redeclare a DTO in a controller or service.
