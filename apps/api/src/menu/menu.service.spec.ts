import { NotFoundException } from '@nestjs/common';
import { MENU_ITEMS } from '@pm/fixtures';
import { createOrganization } from '../accounts/accounts';
import type { Db } from '../db/db';
import { menuItems, recipeLines } from '../db/schema';
import { seedDemo } from '../db/seed-demo';
import { createTestDb } from '../testing/test-db';
import { MenuService } from './menu.service';

describe('MenuService', () => {
  let db: Db;
  let close: () => Promise<void>;
  let alba: string;
  let other: string;
  let menu: MenuService;

  beforeAll(async () => {
    ({ db, close } = await createTestDb());
    alba = await seedDemo(db, 'irrelevant-password');
    // A second tenant that happens to use the same dish slug.
    other = await createOrganization(db, 'Casa Otra');
    await db
      .insert(menuItems)
      .values({
        orgId: other,
        id: 'focaccia',
        name: 'Focaccia rivale',
        shortName: 'Focaccia',
        category: 'Antipasta',
        price: 99,
      });
    await db
      .insert(recipeLines)
      .values({
        orgId: other,
        menuItemId: 'focaccia',
        position: 0,
        name: 'Secret',
        cost: 1,
      });
    menu = new MenuService(db);
  });

  afterAll(() => close());

  it('returns the seeded menu exactly as the fixtures define it', async () => {
    const items = await menu.list(alba);
    const withoutFlag = items.map((i) => {
      const copy = { ...i };
      delete copy.inPriceReview;
      return copy;
    });
    expect(withoutFlag).toEqual(MENU_ITEMS);
    expect(items.every((i) => i.inPriceReview === false)).toBe(true);
  });

  it('only returns the caller organization items', async () => {
    const theirs = await menu.list(other);
    expect(theirs).toHaveLength(1);
    expect(theirs[0]).toMatchObject({
      name: 'Focaccia rivale',
      price: 99,
      recipe: [{ name: 'Secret', cost: 1 }],
    });
    expect((await menu.get(alba, 'focaccia')).price).toBe(7.5);
  });

  it('updates the price, rounded to cents, and the review flag', async () => {
    const updated = await menu.update(alba, 'salad', {
      price: 12.499,
      inPriceReview: true,
    });
    expect(updated).toMatchObject({
      id: 'salad',
      price: 12.5,
      inPriceReview: true,
    });
    expect((await menu.get(alba, 'salad')).price).toBe(12.5);
  });

  it('cannot touch another organization item, even with the same id', async () => {
    await menu.update(alba, 'focaccia', { price: 8 });
    expect((await menu.get(other, 'focaccia')).price).toBe(99);

    await expect(
      menu.update(other, 'salad', { price: 1 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(menu.get(other, 'salad')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect((await menu.get(alba, 'salad')).price).toBe(12.5);
  });
});
