import { Inject, Injectable } from '@nestjs/common';
import type { AlertDto, PriceAlert } from '@pm/contracts';
import { isPriceAlert } from '@pm/models';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { DB, type Db } from '../db/db';
import {
  menuItems,
  orgProducts,
  supplierProducts,
  suppliers,
} from '../db/schema';
import {
  oilDishIds,
  onImpactScreen,
  windowChanges,
} from '../prices/price-history';

/**
 * The organization's alerts, derived on every read (nothing is stored). For now only supplier price moves
 * at or above the alert threshold within the price window; stock and task alerts follow their slices.
 */
@Injectable()
export class AlertsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list(orgId: string, now = new Date()): Promise<AlertDto[]> {
    return this.priceAlerts(orgId, now);
  }

  private async priceAlerts(orgId: string, now: Date): Promise<PriceAlert[]> {
    const moves = [...(await windowChanges(this.db, orgId, now)).values()].filter(
      (c) => isPriceAlert(c.changePct),
    );
    if (!moves.length) return [];

    const [products, menu, oilDishes] = await Promise.all([
      this.db
        .select({
          productId: orgProducts.productId,
          name: supplierProducts.name,
          unit: supplierProducts.unit,
          usedIn: orgProducts.usedIn,
          supplierSlug: suppliers.slug,
          supplierName: suppliers.name,
        })
        .from(orgProducts)
        .innerJoin(
          supplierProducts,
          eq(supplierProducts.id, orgProducts.productId),
        )
        .innerJoin(suppliers, eq(suppliers.id, orgProducts.supplierId))
        .where(
          and(
            eq(orgProducts.orgId, orgId),
            inArray(
              orgProducts.productId,
              moves.map((m) => m.productId),
            ),
          ),
        ),
      this.db
        .select({ id: menuItems.id, name: menuItems.name })
        .from(menuItems)
        .where(eq(menuItems.orgId, orgId))
        .orderBy(asc(menuItems.position)),
      oilDishIds(this.db, orgId),
    ]);
    const productOf = new Map(products.map((p) => [p.productId, p]));

    const alerts = moves.flatMap((m): PriceAlert[] => {
      const p = productOf.get(m.productId);
      if (!p) return [];
      const used = new Set(p.usedIn);
      return [
        {
          kind: 'price',
          id: `price:${m.productId}`,
          at: m.at.toISOString(),
          supplier: { id: p.supplierSlug, name: p.supplierName },
          product: { name: p.name, unit: p.unit },
          oldPrice: m.oldPrice,
          newPrice: m.newPrice,
          changePct: Math.round(m.changePct * 10) / 10,
          dishes: menu.filter((d) => used.has(d.id)),
          onImpactScreen: onImpactScreen(p.usedIn, oilDishes),
        },
      ];
    });
    // Rises first, then by how much of the menu they move.
    const weight = (a: PriceAlert) =>
      Math.abs(a.changePct) * Math.max(1, a.dishes.length);
    return alerts.sort(
      (a, b) =>
        Number(b.changePct > 0) - Number(a.changePct > 0) ||
        weight(b) - weight(a),
    );
  }
}
