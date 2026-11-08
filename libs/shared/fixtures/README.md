# fixtures

The Taberna Alba demo data, ported from the Claude Design prototype. Plain TypeScript on top of `@pm/models`.

- The API seed script (`nx run api:db-seed`) loads it into Postgres.
- The Angular stores that are not yet backed by the API still read it directly. Each store drops its import when its domain moves to the API.
