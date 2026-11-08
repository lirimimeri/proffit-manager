# 0001. Shared suppliers with per-organization relationships

**Status:** Accepted

## Context

Restaurants in the same city often buy from the same suppliers. If each organization had its own copy of a supplier, the platform could never connect them. The roadmap includes a supplier portal, where a supplier signs in and sees orders from all of its restaurant customers. Prices, terms and delivery history, however, are private to each restaurant.

## Decision

- `supplier` and `supplier_product` are **global** and have no `org_id`.
- The relationship is per organization:
  - `org_supplier`: contact, payment terms, delivery days, standing.
  - `org_product`: the price this org pays, and whether the product is tracked as an ingredient.
  - `supplier_delivery`, and later purchase orders.
- Every buyer–supplier row carries **both** `org_id` and `supplier_id`, with a composite foreign key to `org_supplier`.
- `supplier.account_org_id` is reserved for the supplier's own login. `created_by_org_id` records which restaurant added an entry.

## Consequences

- A future portal can query its orders by `supplier_id` (indexed), without any schema change.
- Prices are never shared between organizations. Every read joins global and per-org data, so services are slightly more complex.
- The API keeps returning the slug as `Supplier.id`, so the app is unchanged.
- Restaurants can create duplicates of the same real supplier. These will need merging (roadmap).
- Metrics stored on `org_supplier` (`spend_30d`, `on_time_pct`, alert) are interim. They will be derived from purchase orders later.
