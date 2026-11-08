# 0002. Feature-scoped data services with `httpResource` instead of root stores

**Status:** Accepted

## Context

During the UI phase every domain was a root-provided signal store (`*.store.ts`) holding mock data. Moving a domain to the API raised two problems. Data loaded into root stays in memory for the whole session, even on screens that don't need it. And screens read the data synchronously, so it must be loaded before they render.

## Decision

- A domain that moves to the API becomes a `*.service.ts` inside the **feature that owns it** (`features/menus/menu.service.ts`, `features/suppliers/suppliers.service.ts`). It is `@Injectable()` without `providedIn`.
- Reads use **`httpResource`**, gated on `AuthService.signedIn()`. Writes use `HttpClient` observables, never promises.
- Routes provide the service with **`...withData(Service, …)`** (`core/route-data.ts`). This adds `providers` and a guard that waits for `Loadable.loaded()`, and revalidates the data in the background on later visits.
- Only app-wide state (`core/`: auth, session, interceptor) stays `providedIn: 'root'`.
- The name "store" is dropped.

## Consequences

- Screens keep reading data synchronously, so templates have no loading states. A failed load shows a toast and cancels navigation.
- Another feature can use a service only if its own route lists it in `withData()`. Dialogs need the opener's `Injector`.
- **Mock services stay in root** (`data/`) until their slice moves to the API. They hold shared in-memory state, such as task progress, stock and draft orders, which the shell and several screens read. Root services must never inject feature services.
