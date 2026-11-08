# 0005. Hard-coded Albanian UI with German number formatting

**Status:** Accepted

## Context

The product targets Albanian-speaking restaurant teams, and there is no plan to translate it. Its numbers are prices and percentages in euros. The user wants them formatted the German way (`12.345,50 €`, `73,5 %`). The Albanian locale's number format differs from that and is less familiar to these users.

## Decision

- All UI text is **hard-coded Albanian** in templates and code. There is no i18n layer. Identifiers and comments stay in English.
- Dates use `LOCALE_ID = 'sq'`, for example "e martë, 13 tetor".
- Numbers and money go through the shared pipes in `@pm/ui` (`eur`, `eurInt`, `eurSigned`, `pct`, `pp`, `signedPct`, `qty`, `int`) and their TypeScript counterparts in `@pm/models`. All of them use `NUMBER_LOCALE = 'de-DE'` (`libs/shared/models/src/lib/format.ts`).
- Never hand-format numbers, and never use Angular's `currency` pipe.

## Consequences

- There is no translation tooling or extraction step, and the text is easy to edit.
- Adding a second language later means extracting every string, a sizeable but mechanical job.
- Changing `NUMBER_LOCALE` once switches number formatting across the whole platform, including the API wherever it formats numbers.
