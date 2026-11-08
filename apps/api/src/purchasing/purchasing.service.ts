import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreatePurchaseOrder, ReceivePurchaseOrder } from '@pm/contracts';
import {
  isOpenOrder,
  orderTotal,
  qty,
  shortDate,
  type PoLine,
  type PurchaseOrder,
} from '@pm/models';
import { and, asc, desc, eq, inArray, isNotNull, min, sql } from 'drizzle-orm';
import { DB, type Db } from '../db/db';
import {
  orgProducts,
  orgSuppliers,
  productPriceChanges,
  purchaseOrderCounters,
  purchaseOrderLines,
  purchaseOrders,
  supplierDeliveries,
  supplierProducts,
  suppliers,
  users,
} from '../db/schema';

/** The first order number for an organization that has never ordered. */
export const FIRST_ORDER_NUMBER = 1001;

const ISSUE_NOTE = 'Mungesa ose dëme të shënuara gjatë marrjes';

/**
 * Purchase orders and goods receiving. Every order belongs to one organization and one of its suppliers,
 * and every method is scoped to the caller's organization.
 */
@Injectable()
export class PurchasingService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list(orgId: string): Promise<PurchaseOrder[]> {
    return this.load(orgId);
  }

  async create(
    orgId: string,
    userId: string,
    body: CreatePurchaseOrder,
  ): Promise<PurchaseOrder> {
    const [link] = await this.db
      .select({ supplierId: orgSuppliers.supplierId })
      .from(orgSuppliers)
      .innerJoin(suppliers, eq(suppliers.id, orgSuppliers.supplierId))
      .where(
        and(eq(orgSuppliers.orgId, orgId), eq(suppliers.slug, body.supplierId)),
      );
    if (!link) throw new NotFoundException('Unknown supplier');
    const { supplierId } = link;

    // Only products the organization buys from this supplier, at the price it pays.
    const names = body.lines.map((l) => l.name);
    if (new Set(names).size !== names.length)
      throw new BadRequestException('Duplicate order line');
    const products = await this.db
      .select({
        productId: orgProducts.productId,
        name: supplierProducts.name,
        unit: supplierProducts.unit,
        unitPrice: orgProducts.unitPrice,
      })
      .from(orgProducts)
      .innerJoin(
        supplierProducts,
        eq(supplierProducts.id, orgProducts.productId),
      )
      .where(
        and(
          eq(orgProducts.orgId, orgId),
          eq(orgProducts.supplierId, supplierId),
          isNotNull(orgProducts.itemPosition),
          inArray(supplierProducts.name, names),
        ),
      );
    const byName = new Map(products.map((p) => [p.name, p]));
    const missing = names.filter((n) => !byName.has(n));
    if (missing.length)
      throw new BadRequestException(
        `Not sold by this supplier: ${missing.join(', ')}`,
      );

    const ref = await this.db.transaction(async (tx) => {
      const ref = await nextRef(tx, orgId);
      const [order] = await tx
        .insert(purchaseOrders)
        .values({
          orgId,
          supplierId,
          ref,
          date: body.date,
          status: 'sent',
          note: body.note?.trim() || null,
          createdBy: userId,
        })
        .returning({ id: purchaseOrders.id });
      const lines = body.lines.map((l, position) => {
        const p = byName.get(l.name)!;
        return {
          orderId: order.id,
          position,
          orgId,
          supplierId,
          productId: p.productId,
          name: p.name,
          unit: p.unit,
          orderedQty: l.orderedQty,
          unitPrice: p.unitPrice,
        };
      });
      await tx.insert(purchaseOrderLines).values(lines);

      // Listed under the supplier's recent deliveries straight away, as sent.
      await tx.insert(supplierDeliveries).values({
        orgId,
        supplierId,
        ref,
        purchaseOrderId: order.id,
        date: body.date,
        amount: round2(orderTotal({ lines })),
        status: 'sent',
        position: await topPosition(tx, orgId, supplierId),
      });
      return ref;
    });
    return this.get(orgId, ref);
  }

  /**
   * Confirms a delivery: records what arrived, invoice prices and damage, sets the price the organization
   * pays to the invoiced one, and updates the supplier's delivery record.
   */
  async receive(
    orgId: string,
    userId: string,
    ref: string,
    body: ReceivePurchaseOrder,
  ): Promise<PurchaseOrder> {
    await this.db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(purchaseOrders)
        .where(and(eq(purchaseOrders.orgId, orgId), eq(purchaseOrders.ref, ref)))
        .for('update');
      if (!order) throw new NotFoundException();
      if (!isOpenOrder(order))
        throw new ConflictException('Order already received');
      const lines = await tx
        .select()
        .from(purchaseOrderLines)
        .where(eq(purchaseOrderLines.orderId, order.id))
        .orderBy(asc(purchaseOrderLines.position));
      if (body.lines.length !== lines.length)
        throw new BadRequestException(
          `Expected ${lines.length} lines, got ${body.lines.length}`,
        );

      const received = lines.map((l, i) => ({ ...l, ...body.lines[i] }));
      const hasIssue = received.some(
        (l) => l.damaged || l.receivedQty < l.orderedQty,
      );
      const date = shortDate(new Date());

      for (const l of received)
        await tx
          .update(purchaseOrderLines)
          .set({
            receivedQty: l.receivedQty,
            invoicePrice: l.invoicePrice,
            damaged: l.damaged,
          })
          .where(
            and(
              eq(purchaseOrderLines.orderId, order.id),
              eq(purchaseOrderLines.position, l.position),
            ),
          );
      await tx
        .update(purchaseOrders)
        .set({
          status: hasIssue ? 'short' : 'ok',
          date,
          receivedBy: userId,
          receivedAt: new Date(),
          invoicePhoto: body.invoicePhoto?.trim() || null,
          ...(hasIssue && { note: ISSUE_NOTE }),
        })
        .where(eq(purchaseOrders.id, order.id));

      // The invoiced price becomes the price paid; each change is kept as price history.
      const priced = received.filter((l) => l.productId);
      const current = priced.length
        ? await tx
            .select({
              productId: orgProducts.productId,
              unitPrice: orgProducts.unitPrice,
            })
            .from(orgProducts)
            .where(
              and(
                eq(orgProducts.orgId, orgId),
                inArray(
                  orgProducts.productId,
                  priced.map((l) => l.productId!),
                ),
              ),
            )
        : [];
      const paid = new Map(current.map((p) => [p.productId, p.unitPrice]));
      for (const l of priced) {
        const old = paid.get(l.productId!);
        if (old === undefined || Math.abs(old - l.invoicePrice) < 0.00005)
          continue;
        await tx.insert(productPriceChanges).values({
          orgId,
          supplierId: order.supplierId,
          productId: l.productId!,
          orderId: order.id,
          oldPrice: old,
          newPrice: l.invoicePrice,
        });
        await tx
          .update(orgProducts)
          .set({ unitPrice: l.invoicePrice })
          .where(
            and(
              eq(orgProducts.orgId, orgId),
              eq(orgProducts.productId, l.productId!),
            ),
          );
      }

      const amount = round2(
        received.reduce(
          (a, l) => a + (l.damaged ? 0 : l.receivedQty) * l.invoicePrice,
          0,
        ),
      );
      const status = hasIssue ? ('late' as const) : ('ok' as const);
      await tx
        .insert(supplierDeliveries)
        .values({
          orgId,
          supplierId: order.supplierId,
          ref,
          purchaseOrderId: order.id,
          date,
          amount,
          status,
          position: await topPosition(tx, orgId, order.supplierId),
        })
        .onConflictDoUpdate({
          target: [supplierDeliveries.orgId, supplierDeliveries.ref],
          set: { purchaseOrderId: order.id, date, amount, status },
        });
    });
    return this.get(orgId, ref);
  }

  private async get(orgId: string, ref: string): Promise<PurchaseOrder> {
    const [order] = await this.load(orgId, ref);
    if (!order) throw new NotFoundException();
    return order;
  }

  /** The organization's orders, newest first; or just the one with `ref`. */
  private async load(orgId: string, ref?: string): Promise<PurchaseOrder[]> {
    const orders = await this.db
      .select({
        order: purchaseOrders,
        supplierSlug: suppliers.slug,
        receivedByName: users.name,
      })
      .from(purchaseOrders)
      .innerJoin(suppliers, eq(suppliers.id, purchaseOrders.supplierId))
      .leftJoin(users, eq(users.id, purchaseOrders.receivedBy))
      .where(
        and(
          eq(purchaseOrders.orgId, orgId),
          ref === undefined ? undefined : eq(purchaseOrders.ref, ref),
        ),
      )
      .orderBy(desc(purchaseOrders.createdAt), desc(purchaseOrders.ref));
    if (!orders.length) return [];
    const lines = await this.db
      .select()
      .from(purchaseOrderLines)
      .where(
        and(
          eq(purchaseOrderLines.orgId, orgId),
          inArray(
            purchaseOrderLines.orderId,
            orders.map((o) => o.order.id),
          ),
        ),
      )
      .orderBy(asc(purchaseOrderLines.position));
    const linesOf = Map.groupBy(lines, (l) => l.orderId);

    return orders.map(({ order: o, supplierSlug, receivedByName }) => {
      const poLines = (linesOf.get(o.id) ?? []).map(toPoLine);
      return {
        ref: o.ref,
        supplierId: supplierSlug,
        date: o.date,
        status: o.status,
        ...(o.note && { note: o.note }),
        ...(o.receivedAt && {
          receiveMessage: receiveMessage(
            o.date,
            receivedByName,
            o.invoicePhoto,
            poLines,
          ),
        }),
        lines: poLines,
      };
    });
  }
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** Takes the organization's next order number, starting at `FIRST_ORDER_NUMBER`. */
async function nextRef(tx: Tx, orgId: string): Promise<string> {
  const [{ taken }] = await tx
    .insert(purchaseOrderCounters)
    .values({ orgId, next: FIRST_ORDER_NUMBER + 1 })
    .onConflictDoUpdate({
      target: purchaseOrderCounters.orgId,
      set: { next: sql`${purchaseOrderCounters.next} + 1` },
    })
    .returning({ taken: sql<number>`${purchaseOrderCounters.next} - 1` });
  return 'P-' + taken;
}

/** A position above every existing delivery of this supplier, so the newest is listed first. */
async function topPosition(
  tx: Tx,
  orgId: string,
  supplierId: string,
): Promise<number> {
  const [{ top }] = await tx
    .select({ top: min(supplierDeliveries.position) })
    .from(supplierDeliveries)
    .where(
      and(
        eq(supplierDeliveries.orgId, orgId),
        eq(supplierDeliveries.supplierId, supplierId),
      ),
    );
  return (top ?? 0) - 1;
}

function toPoLine(l: typeof purchaseOrderLines.$inferSelect): PoLine {
  return {
    name: l.name,
    unit: l.unit,
    orderedQty: l.orderedQty,
    unitPrice: l.unitPrice,
    ...(l.receivedQty !== null && {
      receivedQty: l.damaged ? 0 : l.receivedQty,
    }),
    ...(l.invoicePrice !== null && { invoicePrice: l.invoicePrice }),
    ...(l.damaged && { damaged: true as const }),
  };
}

function receiveMessage(
  date: string,
  receivedBy: string | null,
  invoicePhoto: string | null,
  lines: PoLine[],
): string {
  const added = lines
    .filter((l) => l.receivedQty)
    .map((l) => '+' + qty(l.receivedQty!, l.unit) + ' ' + l.name.toLowerCase());
  return (
    `Marrë më ${date}` +
    (receivedBy ? ` nga ${receivedBy}` : '') +
    (invoicePhoto ? ' · fatura e bashkangjitur' : '') +
    '. Stoku u rrit: ' +
    (added.join(', ') || 'asnjë artikull') +
    '.'
  );
}

const round2 = (v: number) => Math.round(v * 100) / 100;
