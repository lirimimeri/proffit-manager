import { and, eq } from 'drizzle-orm';
import { addMember, createOrganization } from '../accounts/accounts';
import { PurchasingService } from '../purchasing/purchasing.service';
import { createTestDb } from '../testing/test-db';
import type { Db } from './db';
import {
  orgProducts,
  orgSuppliers,
  organizations,
  productPriceChanges,
  purchaseOrderLines,
  purchaseOrders,
  supplierDeliveries,
  supplierProducts,
  suppliers,
  users,
} from './schema';
import { DEMO_EMAILS, seedDemo } from './seed-demo';

const OIL = 'Vaj ulliri, ekstra i virgjër';
const FK_VIOLATION = '23503';

/** Postgres' error code, whether the driver throws it directly or wrapped by Drizzle. */
async function pgCode(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    return err.cause?.code ?? err.code;
  }
  return undefined;
}

/** The database itself rejects rows that tie one organization's data to another's, or a product to the wrong supplier. */
describe('schema integrity', () => {
  let db: Db;
  let close: () => Promise<void>;
  let alba: string;
  let other: string;
  let premio: string;
  let otherSupplier: string;
  let oil: string;
  let orderId: string;

  beforeAll(async () => {
    ({ db, close } = await createTestDb());
    alba = await seedDemo(db, 'irrelevant-password');
    other = await createOrganization(db, 'Casa Otra');
    await addMember(
      db,
      other,
      {
        email: 'boss@casaotra.test',
        password: 'irrelevant-password',
        name: 'Ana Otra',
        firstName: 'Ana',
        shortName: 'Ana O.',
      },
      { role: 'owner' },
    );
    [{ id: premio }] = await db
      .select({ id: suppliers.id })
      .from(suppliers)
      .where(eq(suppliers.slug, 'premio'));
    [{ id: otherSupplier }] = await db
      .select({ id: orgSuppliers.supplierId })
      .from(orgSuppliers)
      .innerJoin(suppliers, eq(suppliers.id, orgSuppliers.supplierId))
      .where(and(eq(orgSuppliers.orgId, alba)))
      .then((rows) => rows.filter((r) => r.id !== premio));
    [{ id: oil }] = await db
      .select({ id: supplierProducts.id })
      .from(supplierProducts)
      .where(
        and(
          eq(supplierProducts.supplierId, premio),
          eq(supplierProducts.name, OIL),
        ),
      );
    // Casa Otra buys from Premio too, so only the composite keys can tell the two apart.
    await db.insert(orgSuppliers).values({ orgId: other, supplierId: premio });

    const [{ id: daniel }] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, DEMO_EMAILS.manager));
    const { ref } = await new PurchasingService(db).create(alba, daniel, {
      supplierId: 'premio',
      date: '14 Tet',
      lines: [{ name: OIL, orderedQty: 10 }],
    });
    [{ id: orderId }] = await db
      .select({ id: purchaseOrders.id })
      .from(purchaseOrders)
      .where(and(eq(purchaseOrders.orgId, alba), eq(purchaseOrders.ref, ref)));
  });

  afterAll(() => close());

  it('rejects an order line that names another organization than its order', async () => {
    expect(
      await pgCode(
        db.insert(purchaseOrderLines).values({
          orderId,
          position: 9,
          orgId: other,
          supplierId: premio,
          name: OIL,
          unit: 'L',
          orderedQty: 1,
          unitPrice: 1,
        }),
      ),
    ).toBe(FK_VIOLATION);
  });

  it('rejects a delivery linked to another organization’s order', async () => {
    expect(
      await pgCode(
        db.insert(supplierDeliveries).values({
          orgId: other,
          supplierId: premio,
          ref: 'D-9999',
          purchaseOrderId: orderId,
          date: '14 Tet',
          amount: 1,
          status: 'sent',
        }),
      ),
    ).toBe(FK_VIOLATION);
  });

  it('rejects a price change linked to another organization’s order', async () => {
    await db.insert(orgProducts).values({
      orgId: other,
      productId: oil,
      supplierId: premio,
      unitPrice: 8.5,
    });
    expect(
      await pgCode(
        db.insert(productPriceChanges).values({
          orgId: other,
          supplierId: premio,
          productId: oil,
          orderId,
          oldPrice: 8.5,
          newPrice: 9,
        }),
      ),
    ).toBe(FK_VIOLATION);
  });

  it('rejects a product listed under a supplier that does not sell it', async () => {
    await db.insert(orgSuppliers).values({ orgId: other, supplierId: otherSupplier });
    const [{ id: salt }] = await db
      .insert(supplierProducts)
      .values({ supplierId: premio, name: 'Kripë deti', unit: 'kg' })
      .returning({ id: supplierProducts.id });
    expect(
      await pgCode(
        db.insert(orgProducts).values({
          orgId: other,
          productId: salt,
          supplierId: otherSupplier,
          unitPrice: 1,
        }),
      ),
    ).toBe(FK_VIOLATION);
    expect(
      await pgCode(
        db.insert(productPriceChanges).values({
          orgId: alba,
          supplierId: otherSupplier,
          productId: oil,
          oldPrice: 1,
          newPrice: 2,
        }),
      ),
    ).toBe(FK_VIOLATION);
  });

  it('still deletes an organization with orders, deliveries and price history in one statement', async () => {
    await db
      .insert(productPriceChanges)
      .values({ orgId: alba, supplierId: premio, productId: oil, orderId, oldPrice: 9.2, newPrice: 9.8 });
    await db.delete(organizations).where(eq(organizations.id, alba));
    expect(await db.select().from(purchaseOrders).where(eq(purchaseOrders.orgId, alba))).toEqual([]);
    expect(await db.select().from(supplierDeliveries).where(eq(supplierDeliveries.orgId, alba))).toEqual([]);
    // The other organization's relationship with the shared supplier is untouched.
    expect(await db.select().from(orgProducts).where(eq(orgProducts.orgId, other))).toHaveLength(1);
  });
});
