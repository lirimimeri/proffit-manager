# @pm/contracts

The HTTP contract shared by `apps/api` and `apps/app`.

- **Request DTOs** are classes with `class-validator` decorators. The API uses them directly in `@Body()`, and the global `ValidationPipe` whitelists and validates them.
- **Response shapes** are interfaces. Domain entities returned as-is (`MenuItem`, `Supplier`, `Ingredient`) stay in `@pm/models`.
- The app imports this library with `import type` only, so `class-validator` stays out of the browser bundle. `apps/app/eslint.config.mjs` enforces this.
