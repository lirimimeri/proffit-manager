import { Inject, Injectable } from '@nestjs/common';
import type { Ingredient, Supplier } from '@pm/models';
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { DB, type Db } from '../db/db';
import {
  orgProducts,
  orgSuppliers,
  supplierDeliveries,
  supplierProducts,
  suppliers,
} from '../db/schema';

/**
 * The suppliers an organization buys from, with its own terms, prices and deliveries.
 * Suppliers themselves are shared; every method returns only the caller organization's relationship data.
 */
@Injectable()
export class SuppliersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listSuppliers(orgId: string): Promise<Supplier[]> {
    const [links, items, deliveries] = await Promise.all([
      this.db
        .select({ link: orgSuppliers, supplier: suppliers })
        .from(orgSuppliers)
        .innerJoin(suppliers, eq(suppliers.id, orgSuppliers.supplierId))
        .where(eq(orgSuppliers.orgId, orgId))
        .orderBy(asc(orgSuppliers.position)),
      this.db
        .select({
          supplierId: orgProducts.supplierId,
          name: supplierProducts.name,
          unit: supplierProducts.unit,
          unitPrice: orgProducts.unitPrice,
          changePct: orgProducts.changePct,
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
      ...(link.alertLevel && {
        alert: {
          level: link.alertLevel,
          text: link.alertText ?? '',
          ...(link.alertLinksToImpact && { linksToImpact: true }),
        },
      }),
      items: (itemsOf.get(supplier.id) ?? []).map((i) => ({
        name: i.name,
        unitPrice: i.unitPrice,
        unit: i.unit,
        changePct: i.changePct,
      })),
      deliveries: (deliveriesOf.get(supplier.id) ?? []).map((d) => ({
        date: d.date,
        ref: d.ref,
        amount: d.amount,
        status: d.status,
      })),
    }));
  }

  async listIngredients(orgId: string): Promise<Ingredient[]> {
    const rows = await this.db
      .select({
        name: supplierProducts.name,
        supplierSlug: suppliers.slug,
        unitPrice: orgProducts.unitPrice,
        unit: supplierProducts.unit,
        changePct: orgProducts.changePct,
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
      changePct: r.changePct,
      usedIn: r.usedIn,
      status: r.status ?? 'ok',
    }));
  }
}
