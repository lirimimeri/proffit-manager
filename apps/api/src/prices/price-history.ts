import { PRICE_WINDOW_DAYS, priceChangePct } from '@pm/models';
import { and, asc, eq, gt, gte } from 'drizzle-orm';
import type { Db } from '../db/db';
import { menuItems, orgProducts, productPriceChanges } from '../db/schema';

/** How a product's price paid moved within the price window. */
export interface WindowChange {
  productId: string;
  supplierId: string;
  /** Price paid at the start of the window (the earliest change's old price). */
  oldPrice: number;
  /** Price paid now. */
  newPrice: number;
  /** In percent: 15 = +15 %. */
  changePct: number;
  /** The latest change in the window. */
  at: Date;
}

export function windowStart(now: Date): Date {
  return new Date(now.getTime() - PRICE_WINDOW_DAYS * 86_400_000);
}

/**
 * Price moves over the last `PRICE_WINDOW_DAYS`, per product the organization buys, derived from
 * `product_price_change` (written when goods are received at a new invoice price). Several changes in
 * the window compound: the move runs from the earliest old price to today's price. Products without a
 * change in the window are left out (their move is 0).
 */
export async function windowChanges(
  db: Db,
  orgId: string,
  now = new Date(),
): Promise<Map<string, WindowChange>> {
  const rows = await db
    .select({
      productId: productPriceChanges.productId,
      supplierId: productPriceChanges.supplierId,
      oldPrice: productPriceChanges.oldPrice,
      createdAt: productPriceChanges.createdAt,
      unitPrice: orgProducts.unitPrice,
    })
    .from(productPriceChanges)
    .innerJoin(
      orgProducts,
      and(
        eq(orgProducts.orgId, productPriceChanges.orgId),
        eq(orgProducts.productId, productPriceChanges.productId),
      ),
    )
    .where(
      and(
        eq(productPriceChanges.orgId, orgId),
        gte(productPriceChanges.createdAt, windowStart(now)),
      ),
    )
    .orderBy(asc(productPriceChanges.createdAt));

  const out = new Map<string, WindowChange>();
  for (const r of rows) {
    const seen = out.get(r.productId);
    if (seen) seen.at = r.createdAt;
    else
      out.set(r.productId, {
        productId: r.productId,
        supplierId: r.supplierId,
        oldPrice: r.oldPrice,
        newPrice: r.unitPrice,
        changePct: priceChangePct(r.oldPrice, r.unitPrice),
        at: r.createdAt,
      });
  }
  return out;
}

/** Dishes that use olive oil (`menu_item.oil_litres` > 0), the one price the impact screen models. */
export async function oilDishIds(db: Db, orgId: string): Promise<Set<string>> {
  const rows = await db
    .select({ id: menuItems.id })
    .from(menuItems)
    .where(and(eq(menuItems.orgId, orgId), gt(menuItems.oilLitres, 0)));
  return new Set(rows.map((r) => r.id));
}

/**
 * Whether the impact screen shows this product's effect. Until recipes link products it only models olive
 * oil, so a product counts when exactly the dishes with oil litres use it (rice in a paella does not).
 */
export function onImpactScreen(usedIn: string[], oilDishes: Set<string>): boolean {
  const used = new Set(usedIn);
  return used.size > 0 && used.size === oilDishes.size && [...used].every((id) => oilDishes.has(id));
}
