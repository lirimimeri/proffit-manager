import { INGREDIENTS, SUPPLIERS } from '@pm/fixtures';
import { and, eq } from 'drizzle-orm';
import { createOrganization } from '../accounts/accounts';
import type { Db } from '../db/db';
import {
  orgProducts,
  orgSuppliers,
  supplierDeliveries,
  supplierProducts,
  suppliers,
} from '../db/schema';
import { seedDemo } from '../db/seed-demo';
import { demoSuppliers } from '../testing/demo-expectations';
import { createTestDb } from '../testing/test-db';
import { SuppliersService } from './suppliers.service';

describe('SuppliersService', () => {
  let db: Db;
  let close: () => Promise<void>;
  let alba: string;
  let other: string;
  let stranger: string;
  let service: SuppliersService;

  beforeAll(async () => {
    ({ db, close } = await createTestDb());
    alba = await seedDemo(db, 'irrelevant-password');

    // A second restaurant buying from the same shared Premio, on its own terms.
    other = await createOrganization(db, 'Casa Otra');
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
          eq(supplierProducts.name, 'Vaj ulliri, ekstra i virgjër'),
        ),
      );
    await db.insert(orgSuppliers).values({
      orgId: other,
      supplierId: premio.id,
      contact: 'Someone else',
      paymentTerms: '7 ditë',
    });
    await db.insert(orgProducts).values({
      orgId: other,
      productId: oil.id,
      supplierId: premio.id,
      unitPrice: 8.5,
      itemPosition: 0,
      ingredientPosition: 0,
      usedIn: ['their-dish'],
    });
    await db.insert(supplierDeliveries).values({
      orgId: other,
      supplierId: premio.id,
      ref: 'X-1',
      date: '10 Tet',
      amount: 99,
      status: 'ok',
    });

    // A restaurant with no suppliers at all.
    stranger = await createOrganization(db, 'Bar Nuevo');
    service = new SuppliersService(db);
  });

  afterAll(() => close());

  it('returns the seeded suppliers and ingredients exactly as the fixtures define them', async () => {
    expect(await service.listSuppliers(alba)).toEqual(demoSuppliers());
    expect(await service.listIngredients(alba)).toEqual(INGREDIENTS);
  });

  it('shares the supplier but keeps terms, prices and deliveries per organization', async () => {
    const [theirPremio, ...rest] = await service.listSuppliers(other);
    expect(rest).toHaveLength(0);
    expect(theirPremio).toMatchObject({
      id: 'premio',
      name: 'Premio',
      contact: 'Someone else',
      paymentTerms: '7 ditë',
      items: [{ name: 'Vaj ulliri, ekstra i virgjër', unitPrice: 8.5 }],
      deliveries: [{ ref: 'X-1', amount: 99 }],
    });
    expect(theirPremio.alert).toBeUndefined();
    expect(await service.listIngredients(other)).toEqual([
      expect.objectContaining({
        supplierId: 'premio',
        unitPrice: 8.5,
        usedIn: ['their-dish'],
      }),
    ]);

    const ourPremio = (await service.listSuppliers(alba))[0];
    expect(ourPremio.items[0].unitPrice).toBe(9.2);
    expect(ourPremio.deliveries.map((d) => d.ref)).not.toContain('X-1');
  });

  it('shows nothing to an organization without supplier links', async () => {
    expect(await service.listSuppliers(stranger)).toEqual([]);
    expect(await service.listIngredients(stranger)).toEqual([]);
  });

  it('derives changePct and the price banner from the last 30 days of price history', async () => {
    const later = new Date(Date.now() + 31 * 86_400_000);
    const premio = (await service.listSuppliers(alba, later)).find((s) => s.id === 'premio')!;
    expect(premio.items.every((i) => i.changePct === 0)).toBe(true);
    expect(premio.alert).toBeUndefined();
    // A stored banner (late deliveries) stays when no price moved enough.
    const savory = (await service.listSuppliers(alba, later)).find((s) => s.id === 'savory')!;
    expect(savory.alert?.level).toBe('warn');
    expect((await service.listIngredients(alba, later)).every((g) => g.changePct === 0)).toBe(true);
  });

  it('reseeding keeps one shared copy of each supplier and the other links intact', async () => {
    await seedDemo(db, 'irrelevant-password');
    expect(await db.select().from(suppliers)).toHaveLength(SUPPLIERS.length);
    expect((await service.listSuppliers(other))[0].contact).toBe(
      'Someone else',
    );
  });

});
