import { Inject, Injectable } from '@nestjs/common';
import {
  type Ingredient,
  type Supplier,
  eur,
  isPriceAlert,
  pct,
  shortDate,
} from '@pm/models';
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { DB, type Db } from '../db/db';
import {
  orgProducts,
  orgSuppliers,
  supplierDeliveries,
  supplierProducts,
  suppliers,
} from '../db/schema';
import {
  type WindowChange,
  oilDishIds,
  onImpactScreen,
  windowChanges,
} from '../prices/price-history';

/**
 * The suppliers an organization buys from, with its own terms, prices and deliveries.
 * Suppliers themselves are shared; every method returns only the caller organization's relationship data.
 */
@Injectable()
export class SuppliersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listSuppliers(orgId: string, now = new Date()): Promise<Supplier[]> {
    const [links, items, deliveries, changes, oilDishes] = await Promise.all([
      this.db
        .select({ link: orgSuppliers, supplier: suppliers })
        .from(orgSuppliers)
        .innerJoin(suppliers, eq(suppliers.id, orgSuppliers.supplierId))
        .where(eq(orgSuppliers.orgId, orgId))
        .orderBy(asc(orgSuppliers.position)),
      this.db
        .select({
          productId: orgProducts.productId,
          supplierId: orgProducts.supplierId,
          name: supplierProducts.name,
          unit: supplierProducts.unit,
          unitPrice: orgProducts.unitPrice,
          usedIn: orgProducts.usedIn,
        })
        .from(orgProducts)
        .innerJoin(
          supplierProducts,
          eq(supplierProducts.id, orgProducts.productId),
        )
        .where(
          and(
            eq(orgProducts.orgId, orgId),
            isNotNull(orgProducts.itemPosition),
          ),
        )
        .orderBy(asc(orgProducts.itemPosition)),
      this.db
        .select()
        .from(supplierDeliveries)
        .where(eq(supplierDeliveries.orgId, orgId))
        .orderBy(asc(supplierDeliveries.position)),
      windowChanges(this.db, orgId, now),
      oilDishIds(this.db, orgId),
    ]);
    const itemsOf = Map.groupBy(items, (i) => i.supplierId);
    const deliveriesOf = Map.groupBy(deliveries, (d) => d.supplierId);

    return links.map(({ link, supplier }) => ({
      id: supplier.slug,
      name: supplier.name,
      category: supplier.category,
      since: link.since,
      contact: link.contact,
      phone: supplier.phone,
      paymentTerms: link.paymentTerms,
      deliveryDays: link.deliveryDays,
      spend30d: link.spend30d,
      onTimePct: link.onTimePct,
      ...this.banner(link, itemsOf.get(supplier.id) ?? [], changes, oilDishes),
      items: (itemsOf.get(supplier.id) ?? []).map((i) => ({
        name: i.name,
        unitPrice: i.unitPrice,
        unit: i.unit,
        changePct: round1(changes.get(i.productId)?.changePct ?? 0),
      })),
      deliveries: (deliveriesOf.get(supplier.id) ?? []).map((d) => ({
        date: d.date,
        ref: d.ref,
        amount: d.amount,
        status: d.status,
      })),
    }));
  }

  async listIngredients(
    orgId: string,
    now = new Date(),
  ): Promise<Ingredient[]> {
    const changes = await windowChanges(this.db, orgId, now);
    const rows = await this.db
      .select({
        productId: orgProducts.productId,
        name: supplierProducts.name,
        supplierSlug: suppliers.slug,
        unitPrice: orgProducts.unitPrice,
        unit: supplierProducts.unit,
        usedIn: orgProducts.usedIn,
        status: orgProducts.ingredientStatus,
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
          isNotNull(orgProducts.ingredientPosition),
        ),
      )
      .orderBy(asc(orgProducts.ingredientPosition));

    return rows.map((r) => ({
      name: r.name,
      supplierId: r.supplierSlug,
      unitPrice: r.unitPrice,
      unit: r.unit,
      changePct: round1(changes.get(r.productId)?.changePct ?? 0),
      usedIn: r.usedIn,
      status: r.status ?? 'ok',
    }));
  }

  /**
   * The supplier's banner: its largest price rise at or above the alert threshold, else the stored banner
   * (late deliveries and the like, until supplier metrics are derived too).
   */
  private banner(
    link: typeof orgSuppliers.$inferSelect,
    items: { productId: string; name: string; unit: string; usedIn: string[] }[],
    changes: Map<string, WindowChange>,
    oilDishes: Set<string>,
  ): Pick<Supplier, 'alert'> {
    const rises = items
      .map((i) => ({ item: i, change: changes.get(i.productId) }))
      .filter(
        (r): r is { item: (typeof items)[number]; change: WindowChange } =>
          !!r.change && r.change.changePct > 0 && isPriceAlert(r.change.changePct),
      )
      .sort((a, b) => b.change.changePct - a.change.changePct);
    const top = rises[0];
    if (top) {
      const { item, change } = top;
      const dishes = item.usedIn.length;
      const reach = dishes
        ? ` Prek ${dishes} ${dishes === 1 ? 'artikull' : 'artikuj'} të menusë.`
        : '';
      return {
        alert: {
          level: 'warn',
          text: `${item.name} u rrit ${pct(change.changePct / 100)} (${eur(change.oldPrice)} → ${eur(change.newPrice)}/${item.unit}) më ${shortDate(change.at)}.${reach}`,
          ...(onImpactScreen(item.usedIn, oilDishes) && { linksToImpact: true }),
        },
      };
    }
    if (!link.alertLevel) return {};
    return {
      alert: {
        level: link.alertLevel,
        text: link.alertText ?? '',
        ...(link.alertLinksToImpact && { linksToImpact: true }),
      },
    };
  }
}

const round1 = (v: number) => Math.round(v * 10) / 10;
