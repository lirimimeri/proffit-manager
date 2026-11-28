import { MENU_ITEMS } from '@pm/fixtures';
import { and, eq } from 'drizzle-orm';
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
import { PurchasingService } from '../purchasing/purchasing.service';
import { createTestDb } from '../testing/test-db';
import { AlertsService } from './alerts.service';

const OIL = 'Vaj ulliri, ekstra i virgjër';
const DAY = 86_400_000;

describe('AlertsService', () => {
  let db: Db;
  let close: () => Promise<void>;
  let alba: string;
  let daniel: string;
  let other: string;
  let service: AlertsService;
  let purchasing: PurchasingService;

  beforeAll(async () => {
    ({ db, close } = await createTestDb());
    alba = await seedDemo(db, 'irrelevant-password');
    [{ id: daniel }] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, DEMO_EMAILS.manager));

    // A second restaurant buying olive oil from the same Premio, at its own price.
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
    const [premio] = await db.select().from(suppliers).where(eq(suppliers.slug, 'premio'));
    const [oil] = await db
      .select()
      .from(supplierProducts)
      .where(and(eq(supplierProducts.supplierId, premio.id), eq(supplierProducts.name, OIL)));
    await db.insert(orgSuppliers).values({ orgId: other, supplierId: premio.id });
    await db.insert(orgProducts).values({
      orgId: other,
      productId: oil.id,
      supplierId: premio.id,
      unitPrice: 8.5,
      itemPosition: 0,
    });

    service = new AlertsService(db);
    purchasing = new PurchasingService(db);
  });

  afterAll(() => close());

  it('has nothing for an organization with no price history', async () => {
    expect(await service.list(other)).toEqual([]);
    expect(await service.list(await createOrganization(db, 'Bar Nuevo'))).toEqual([]);
  });

  it('raises the seeded olive-oil rise, with the dishes that use it, and nothing below 10 %', async () => {
    const alerts = await service.list(alba);
    expect(alerts).toEqual([
      expect.objectContaining({
        kind: 'price',
        supplier: { id: 'premio', name: 'Premio' },
        product: { name: OIL, unit: 'L' },
        oldPrice: 8,
        newPrice: 9.2,
        changePct: 15,
        onImpactScreen: true,
        dishes: MENU_ITEMS.filter((i) => i.oilLitres > 0).map((i) => ({ id: i.id, name: i.name })),
      }),
    ]);
    expect(alerts[0].id).toMatch(/^price:/);
  });

  it('drops a change once it is older than 30 days', async () => {
    expect(await service.list(alba, new Date(Date.now() + 31 * DAY))).toEqual([]);
  });

  it('raises an alert when goods are received at a new price, compounding from the window start', async () => {
    const send = (lines: { name: string; orderedQty: number }[]) =>
      purchasing.create(alba, daniel, { supplierId: 'premio', date: '14 Tet', lines });

    // Rice +5 %: no alert.
    const small = await send([{ name: 'Oriz bomba', orderedQty: 1 }]);
    await purchasing.receive(alba, daniel, small.ref, {
      lines: [{ receivedQty: 1, invoicePrice: 2.52, damaged: false }],
    });
    expect((await service.list(alba)).map((a) => a.product.name)).toEqual([OIL]);

    // Another +5 % on rice: 2.40 → 2.65 is +10,4 % over the window, so now it alerts.
    const again = await send([{ name: 'Oriz bomba', orderedQty: 1 }]);
    await purchasing.receive(alba, daniel, again.ref, {
      lines: [{ receivedQty: 1, invoicePrice: 2.65, damaged: false }],
    });
    const rice = (await service.list(alba)).find((a) => a.product.name === 'Oriz bomba');
    expect(rice).toMatchObject({ oldPrice: 2.4, newPrice: 2.65, changePct: 10.4, onImpactScreen: false });

    // The other restaurant's price and history are untouched.
    expect(await service.list(other)).toEqual([]);
    const theirs = await db.select().from(productPriceChanges).where(eq(productPriceChanges.orgId, other));
    expect(theirs).toEqual([]);
  });

  it('lists rises before drops', async () => {
    const order = await purchasing.create(alba, daniel, {
      supplierId: 'premio',
      date: '14 Tet',
      lines: [{ name: 'Miell, tip 00', orderedQty: 1 }],
    });
    await purchasing.receive(alba, daniel, order.ref, {
      lines: [{ receivedQty: 1, invoicePrice: 0.9, damaged: false }],
    });
    const alerts = await service.list(alba);
    expect(alerts.at(-1)).toMatchObject({ product: { name: 'Miell, tip 00' }, changePct: -18.2 });
    expect(alerts.slice(0, -1).every((a) => a.changePct > 0)).toBe(true);
  });
});
