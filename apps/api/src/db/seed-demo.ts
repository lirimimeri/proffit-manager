import {
  INGREDIENTS,
  LOCATIONS,
  MENU_ITEMS,
  PURCHASE_ORDERS,
  RESTAURANT,
  SUPPLIERS,
  USERS,
} from '@pm/fixtures';
import type { Role } from '@pm/models';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { addMember, createOrganization } from '../accounts/accounts';
import type { Db } from './db';
import {
  locations,
  menuItems,
  orgProducts,
  orgSuppliers,
  organizations,
  productPriceChanges,
  purchaseOrderCounters,
  purchaseOrderLines,
  purchaseOrders,
  recipeLines,
  supplierDeliveries,
  supplierProducts,
  suppliers,
  users,
} from './schema';

/** Demo logins, one per role. */
export const DEMO_EMAILS: Record<Role, string> = {
  owner: 'elena@tabernaalba.test',
  manager: 'daniel@tabernaalba.test',
  employee: 'lucia@tabernaalba.test',
};

/** Loads the Taberna Alba demo restaurant, replacing any previous copy. Returns the organization id. */
export async function seedDemo(db: Db, password: string): Promise<string> {
  // Start clean: the organization cascades to locations, memberships, menu data and its
  // supplier links. Shared suppliers stay and are upserted below.
  await db.delete(organizations).where(eq(organizations.name, RESTAURANT));
  await db
    .delete(users)
    .where(inArray(users.email, Object.values(DEMO_EMAILS)));

  const orgId = await createOrganization(db, RESTAURANT);

  await db.insert(locations).values(
    LOCATIONS.map((l, position) => ({
      orgId,
      id: l.id,
      label: l.label,
      position,
    })),
  );

  for (const role of Object.keys(DEMO_EMAILS) as Role[]) {
    const u = USERS[role];
    await addMember(
      db,
      orgId,
      {
        email: DEMO_EMAILS[role],
        password,
        name: u.name,
        firstName: u.firstName,
        shortName: u.shortName,
      },
      { role, title: u.title },
    );
  }

  await db.insert(menuItems).values(
    MENU_ITEMS.map((m, position) => ({
      orgId,
      id: m.id,
      name: m.name,
      shortName: m.shortName,
      category: m.category,
      price: m.price,
      soldPerMonth: m.soldPerMonth,
      oilLitres: m.oilLitres,
      stockUse: m.stockUse,
      position,
    })),
  );
  await db.insert(recipeLines).values(
    MENU_ITEMS.flatMap((m) =>
      m.recipe.map((r, position) => ({
        orgId,
        menuItemId: m.id,
        position,
        name: r.name,
        cost: r.cost,
      })),
    ),
  );

  await seedSuppliers(db, orgId);
  await seedPurchaseOrders(db, orgId);

  return orgId;
}

/**
 * Puts the demo suppliers in the shared directory (upserted, since other organizations may
 * buy from them too) and links them to the organization with its terms, prices and deliveries.
 */
export async function seedSuppliers(db: Db, orgId: string): Promise<void> {
  const supplierRows = await db
    .insert(suppliers)
    .values(
      SUPPLIERS.map((s) => ({
        slug: s.id,
        name: s.name,
        category: s.category,
        phone: s.phone,
      })),
    )
    .onConflictDoUpdate({
      target: suppliers.slug,
      set: {
        name: sql`excluded.name`,
        category: sql`excluded.category`,
        phone: sql`excluded.phone`,
      },
    })
    .returning({ id: suppliers.id, slug: suppliers.slug });
  const supplierIds = new Map(supplierRows.map((r) => [r.slug, r.id]));
  const supplierId = (slug: string) => must(supplierIds.get(slug), slug);

  // Supplier items and ingredients overlap: one product per (supplier, name).
  type Product = {
    slug: string;
    name: string;
    unit: string;
    unitPrice: number;
    changePct: number;
    itemPosition: number | null;
    ingredientPosition: number | null;
    usedIn: string[];
    ingredientStatus: (typeof INGREDIENTS)[number]['status'] | null;
  };
  const products = new Map<string, Product>();
  const product = (slug: string, name: string, unit: string) => {
    const key = `${slug}|${name}`;
    let p = products.get(key);
    if (!p) {
      p = {
        slug,
        name,
        unit,
        unitPrice: 0,
        changePct: 0,
        itemPosition: null,
        ingredientPosition: null,
        usedIn: [],
        ingredientStatus: null,
      };
      products.set(key, p);
    }
    return p;
  };
  let itemPosition = 0;
  for (const s of SUPPLIERS)
    for (const i of s.items)
      Object.assign(product(s.id, i.name, i.unit), {
        unitPrice: i.unitPrice,
        changePct: i.changePct,
        itemPosition: itemPosition++,
      });
  INGREDIENTS.forEach((g, ingredientPosition) =>
    Object.assign(product(g.supplierId, g.name, g.unit), {
      unitPrice: g.unitPrice,
      changePct: g.changePct,
      ingredientPosition,
      usedIn: g.usedIn,
      ingredientStatus: g.status,
    }),
  );

  const productRows = await db
    .insert(supplierProducts)
    .values(
      [...products.values()].map((p) => ({
        supplierId: supplierId(p.slug),
        name: p.name,
        unit: p.unit,
      })),
    )
    .onConflictDoUpdate({
      target: [supplierProducts.supplierId, supplierProducts.name],
      set: { unit: sql`excluded.unit` },
    })
    .returning({
      id: supplierProducts.id,
      supplierId: supplierProducts.supplierId,
      name: supplierProducts.name,
    });
  const productIds = new Map(
    productRows.map((r) => [`${r.supplierId}|${r.name}`, r.id]),
  );

  await db.insert(orgSuppliers).values(
    SUPPLIERS.map((s, position) => ({
      orgId,
      supplierId: supplierId(s.id),
      contact: s.contact,
      paymentTerms: s.paymentTerms,
      deliveryDays: s.deliveryDays,
      since: s.since,
      position,
      spend30d: s.spend30d,
      onTimePct: s.onTimePct,
      alertLevel: s.alert?.level ?? null,
      alertText: s.alert?.text ?? null,
      alertLinksToImpact: s.alert?.linksToImpact ?? null,
    })),
  );
  await db.insert(orgProducts).values(
    [...products.values()].map((p) => {
      const sid = supplierId(p.slug);
      return {
        orgId,
        productId: must(productIds.get(`${sid}|${p.name}`), p.name),
        supplierId: sid,
        unitPrice: p.unitPrice,
        itemPosition: p.itemPosition,
        ingredientPosition: p.ingredientPosition,
        usedIn: p.usedIn,
        ingredientStatus: p.ingredientStatus,
      };
    }),
  );
  // Price history: each fixture's 30-day change becomes one recorded change, dated relative to now so it
  // stays inside the real-clock price window (`changePct` and alerts are derived from it).
  const changed = [...products.values()].filter((p) => p.changePct);
  if (changed.length)
    await db.insert(productPriceChanges).values(
      changed.map((p, i) => {
        const sid = supplierId(p.slug);
        return {
          orgId,
          supplierId: sid,
          productId: must(productIds.get(`${sid}|${p.name}`), p.name),
          oldPrice: Math.round((p.unitPrice / (1 + p.changePct / 100)) * 10_000) / 10_000,
          newPrice: p.unitPrice,
          createdAt: priceChangeDate(i),
        };
      }),
    );

  await db.insert(supplierDeliveries).values(
    SUPPLIERS.flatMap((s) =>
      s.deliveries.map((d, position) => ({
        orgId,
        supplierId: supplierId(s.id),
        ref: d.ref,
        date: d.date,
        amount: d.amount,
        status: d.status,
        position,
      })),
    ),
  );
}

/** The prototype's next order number. */
const DEMO_NEXT_ORDER_NUMBER = 1042;

/**
 * Loads the demo purchase orders (newest first, as listed) and links each supplier delivery that shares
 * an order's ref to that order. Lines point at the supplier's product when the catalogue has it.
 */
export async function seedPurchaseOrders(db: Db, orgId: string): Promise<void> {
  const supplierRows = await db
    .select({ id: suppliers.id, slug: suppliers.slug })
    .from(suppliers)
    .where(inArray(suppliers.slug, [...new Set(PURCHASE_ORDERS.map((p) => p.supplierId))]));
  const supplierIds = new Map(supplierRows.map((r) => [r.slug, r.id]));
  const productRows = await db
    .select({ id: supplierProducts.id, supplierId: supplierProducts.supplierId, name: supplierProducts.name })
    .from(supplierProducts)
    .where(inArray(supplierProducts.supplierId, supplierRows.map((r) => r.id)));
  const productIds = new Map(productRows.map((r) => [`${r.supplierId}|${r.name}`, r.id]));

  const base = Date.now();
  const orders = await db
    .insert(purchaseOrders)
    .values(
      PURCHASE_ORDERS.map((p, i) => ({
        orgId,
        supplierId: must(supplierIds.get(p.supplierId), p.supplierId),
        ref: p.ref,
        date: p.date,
        status: p.status,
        note: p.note ?? null,
        // Listed newest first, so earlier fixtures are newer.
        createdAt: new Date(base - i * 1000),
      })),
    )
    .returning({ id: purchaseOrders.id, ref: purchaseOrders.ref, supplierId: purchaseOrders.supplierId });
  const orderOf = new Map(orders.map((o) => [o.ref, o]));

  await db.insert(purchaseOrderLines).values(
    PURCHASE_ORDERS.flatMap((p) => {
      const o = must(orderOf.get(p.ref), p.ref);
      return p.lines.map((l, position) => ({
        orderId: o.id,
        position,
        orgId,
        supplierId: o.supplierId,
        productId: productIds.get(`${o.supplierId}|${l.name}`) ?? null,
        name: l.name,
        unit: l.unit,
        orderedQty: l.orderedQty,
        unitPrice: l.unitPrice,
        receivedQty: l.receivedQty ?? null,
        invoicePrice: l.invoicePrice ?? null,
      }));
    }),
  );

  for (const o of orders)
    await db
      .update(supplierDeliveries)
      .set({ purchaseOrderId: o.id })
      .where(
        and(
          eq(supplierDeliveries.orgId, orgId),
          eq(supplierDeliveries.supplierId, o.supplierId),
          eq(supplierDeliveries.ref, o.ref),
        ),
      );

  await db.insert(purchaseOrderCounters).values({ orgId, next: DEMO_NEXT_ORDER_NUMBER });
}

/** The first change (olive oil, listed first) was yesterday at 16:40; the rest spread over the past 25 days. */
function priceChangeDate(i: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - (i === 0 ? 1 : Math.min(25, 2 + i * 3)));
  d.setHours(i === 0 ? 16 : 6, i === 0 ? 40 : 0, 0, 0);
  return d;
}

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined)
    throw new Error(`Seed: nothing inserted for ${what}`);
  return value;
}
