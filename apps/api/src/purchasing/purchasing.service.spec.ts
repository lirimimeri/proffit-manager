import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PURCHASE_ORDERS } from '@pm/fixtures';
import { and, eq, isNotNull } from 'drizzle-orm';
import { addMember, createOrganization } from '../accounts/accounts';
import type { Db } from '../db/db';
import {
  orgProducts,
  orgSuppliers,
  productPriceChanges,
  supplierProducts,
  suppliers,
  users,
} from '../db/schema';
import { DEMO_EMAILS, seedDemo } from '../db/seed-demo';
import { SuppliersService } from '../suppliers/suppliers.service';
import { demoSuppliers } from '../testing/demo-expectations';
import { createTestDb } from '../testing/test-db';
import { FIRST_ORDER_NUMBER, PurchasingService } from './purchasing.service';

const OIL = 'Vaj ulliri, ekstra i virgjër';

describe('PurchasingService', () => {
  let db: Db;
  let close: () => Promise<void>;
  let alba: string;
  let daniel: string;
  let other: string;
  let otherUser: string;
  let service: PurchasingService;
  let supplierService: SuppliersService;

  beforeAll(async () => {
    ({ db, close } = await createTestDb());
    alba = await seedDemo(db, 'irrelevant-password');
    [{ id: daniel }] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, DEMO_EMAILS.manager));

    // A second restaurant buying olive oil from the same shared Premio.
    other = await createOrganization(db, 'Casa Otra');
    otherUser = await addMember(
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
    const [premio] = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.slug, 'premio'));
    const [oil] = await db
      .select()
      .from(supplierProducts)
      .where(
        and(
          eq(supplierProducts.supplierId, premio.id),
          eq(supplierProducts.name, OIL),
        ),
      );
    await db.insert(orgSuppliers).values({ orgId: other, supplierId: premio.id });
    await db.insert(orgProducts).values({
      orgId: other,
      productId: oil.id,
      supplierId: premio.id,
      unitPrice: 8.5,
      itemPosition: 0,
    });

    service = new PurchasingService(db);
    supplierService = new SuppliersService(db);
  });

  afterAll(() => close());

  const premioOf = async (orgId: string) =>
    (await supplierService.listSuppliers(orgId)).find((s) => s.id === 'premio')!;

  it('returns the seeded orders exactly as the fixtures define them, and leaves suppliers unchanged', async () => {
    expect(await service.list(alba)).toEqual(PURCHASE_ORDERS);
    expect(await supplierService.listSuppliers(alba)).toEqual(demoSuppliers());
  });

  it('creates an order at the organization’s own prices, with per-organization refs', async () => {
    const order = await service.create(alba, daniel, {
      supplierId: 'premio',
      date: '14 Tet',
      note: '  Para orës 10  ',
      lines: [
        { name: OIL, orderedQty: 10 },
        { name: 'Oriz bomba', orderedQty: 4 },
      ],
    });
    expect(order).toEqual({
      ref: 'P-1042',
      supplierId: 'premio',
      date: '14 Tet',
      status: 'sent',
      note: 'Para orës 10',
      lines: [
        { name: OIL, unit: 'L', orderedQty: 10, unitPrice: 9.2 },
        { name: 'Oriz bomba', unit: 'kg', orderedQty: 4, unitPrice: 2.4 },
      ],
    });
    expect((await service.list(alba))[0].ref).toBe('P-1042');

    // Listed first under the supplier's recent deliveries, as sent.
    expect((await premioOf(alba)).deliveries[0]).toEqual({
      date: '14 Tet',
      ref: 'P-1042',
      amount: 101.6,
      status: 'sent',
    });

    const theirs = await service.create(other, otherUser, {
      supplierId: 'premio',
      date: '15 Tet',
      lines: [{ name: OIL, orderedQty: 5 }],
    });
    expect(theirs.ref).toBe(`P-${FIRST_ORDER_NUMBER}`);
    expect(theirs.lines[0].unitPrice).toBe(8.5);
    const next = await service.create(alba, daniel, {
      supplierId: 'premio',
      date: '15 Tet',
      lines: [{ name: 'Oriz bomba', orderedQty: 1 }],
    });
    expect(next.ref).toBe('P-1043');
  });

  it('rejects suppliers and products the organization does not buy', async () => {
    await expect(
      service.create(other, otherUser, {
        supplierId: 'savory',
        date: '14 Tet',
        lines: [{ name: 'Gjoks pule', orderedQty: 1 }],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    // Premio sells rice to Taberna Alba, but Casa Otra only buys oil there.
    await expect(
      service.create(other, otherUser, {
        supplierId: 'premio',
        date: '14 Tet',
        lines: [{ name: 'Oriz bomba', orderedQty: 1 }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('keeps orders apart between organizations buying from the same supplier', async () => {
    const theirs = await service.list(other);
    expect(theirs.map((o) => o.ref)).toEqual([`P-${FIRST_ORDER_NUMBER}`]);
    expect((await service.list(alba)).map((o) => o.ref)).not.toContain(
      `P-${FIRST_ORDER_NUMBER}`,
    );
    await expect(
      service.receive(other, otherUser, 'P-1042', {
        lines: [
          { receivedQty: 10, invoicePrice: 1, damaged: false },
          { receivedQty: 4, invoicePrice: 1, damaged: false },
        ],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect((await service.list(alba)).find((o) => o.ref === 'P-1042')?.status).toBe('sent');
    expect((await premioOf(other)).deliveries.map((d) => d.ref)).toEqual([
      `P-${FIRST_ORDER_NUMBER}`,
    ]);
  });

  it('receives an order in full and records invoice price changes', async () => {
    const order = await service.receive(alba, daniel, 'P-1042', {
      lines: [
        { receivedQty: 10, invoicePrice: 9.8, damaged: false },
        { receivedQty: 4, invoicePrice: 2.4, damaged: false },
      ],
      invoicePhoto: 'fatura.jpg',
    });
    expect(order).toMatchObject({
      ref: 'P-1042',
      status: 'ok',
      note: 'Para orës 10',
      lines: [
        { name: OIL, receivedQty: 10, unitPrice: 9.2, invoicePrice: 9.8 },
        { name: 'Oriz bomba', receivedQty: 4, invoicePrice: 2.4 },
      ],
    });
    expect(order.receiveMessage).toMatch(
      /^Marrë më \d+ \S+ nga Daniel Ortega · fatura e bashkangjitur\. Stoku u rrit: \+10 L vaj ulliri, ekstra i virgjër, \+4 kg oriz bomba\.$/,
    );

    // The invoiced price is now the price paid, for this organization only.
    expect((await premioOf(alba)).items.find((i) => i.name === OIL)?.unitPrice).toBe(9.8);
    expect((await premioOf(other)).items[0].unitPrice).toBe(8.5);
    const changes = await db
      .select()
      .from(productPriceChanges)
      // Seeded price history has no order; only this receipt's change does.
      .where(and(eq(productPriceChanges.orgId, alba), isNotNull(productPriceChanges.orderId)));
    expect(changes).toEqual([
      expect.objectContaining({ oldPrice: 9.2, newPrice: 9.8 }),
    ]);

    const deliveries = (await premioOf(alba)).deliveries.filter((d) => d.ref === 'P-1042');
    expect(deliveries).toEqual([expect.objectContaining({ amount: 107.6, status: 'ok' })]);

    await expect(
      service.receive(alba, daniel, 'P-1042', {
        lines: [
          { receivedQty: 10, invoicePrice: 9.8, damaged: false },
          { receivedQty: 4, invoicePrice: 2.4, damaged: false },
        ],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('marks shortages and damage, and updates a delivery that was already listed', async () => {
    // D-2296 (Savory, expected today) is listed under the supplier as pending.
    const order = await service.receive(alba, daniel, 'D-2296', {
      lines: [
        { receivedQty: 18, invoicePrice: 7.6, damaged: false },
        { receivedQty: 6, invoicePrice: 16.9, damaged: true },
      ],
    });
    expect(order).toMatchObject({
      status: 'short',
      note: 'Mungesa ose dëme të shënuara gjatë marrjes',
      lines: [
        { receivedQty: 18 },
        { receivedQty: 0, damaged: true },
      ],
    });
    expect(order.receiveMessage).toContain('Stoku u rrit: +18 kg gjoks pule.');

    const savory = (await supplierService.listSuppliers(alba)).find((s) => s.id === 'savory')!;
    expect(savory.deliveries.filter((d) => d.ref === 'D-2296')).toEqual([
      expect.objectContaining({ amount: 136.8, status: 'late' }),
    ]);
    expect(savory.deliveries).toHaveLength(3);
  });

  it('rejects a receipt that does not match the order lines', async () => {
    await expect(
      service.receive(alba, daniel, 'P-1039', {
        lines: [{ receivedQty: 1, invoicePrice: 1, damaged: false }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
