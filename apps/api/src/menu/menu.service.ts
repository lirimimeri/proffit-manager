import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { MenuItemPatch } from '@pm/contracts';
import type { MenuCategory, MenuItem } from '@pm/models';
import { and, asc, eq } from 'drizzle-orm';
import { DB, type Db } from '../db/db';
import { menuItems, recipeLines } from '../db/schema';

/** Menu items with their recipes. Every method is scoped to one organization. */
@Injectable()
export class MenuService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list(orgId: string): Promise<MenuItem[]> {
    const [items, lines] = await Promise.all([
      this.db
        .select()
        .from(menuItems)
        .where(eq(menuItems.orgId, orgId))
        .orderBy(asc(menuItems.position)),
      this.db
        .select()
        .from(recipeLines)
        .where(eq(recipeLines.orgId, orgId))
        .orderBy(asc(recipeLines.menuItemId), asc(recipeLines.position)),
    ]);
    const recipes = Map.groupBy(lines, (l) => l.menuItemId);
    return items.map((i) => toMenuItem(i, recipes.get(i.id) ?? []));
  }

  async get(orgId: string, id: string): Promise<MenuItem> {
    const [item] = await this.db
      .select()
      .from(menuItems)
      .where(and(eq(menuItems.orgId, orgId), eq(menuItems.id, id)));
    if (!item) throw new NotFoundException();
    const lines = await this.db
      .select()
      .from(recipeLines)
      .where(and(eq(recipeLines.orgId, orgId), eq(recipeLines.menuItemId, id)))
      .orderBy(asc(recipeLines.position));
    return toMenuItem(item, lines);
  }

  async update(
    orgId: string,
    id: string,
    patch: MenuItemPatch,
  ): Promise<MenuItem> {
    const set: Partial<typeof menuItems.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (patch.price !== undefined)
      set.price = Math.round(patch.price * 100) / 100;
    if (patch.inPriceReview !== undefined)
      set.inPriceReview = patch.inPriceReview;

    const updated = await this.db
      .update(menuItems)
      .set(set)
      .where(and(eq(menuItems.orgId, orgId), eq(menuItems.id, id)))
      .returning({ id: menuItems.id });
    if (!updated.length) throw new NotFoundException();
    return this.get(orgId, id);
  }
}

function toMenuItem(
  i: typeof menuItems.$inferSelect,
  lines: (typeof recipeLines.$inferSelect)[],
): MenuItem {
  return {
    id: i.id,
    name: i.name,
    shortName: i.shortName,
    category: i.category as MenuCategory,
    price: i.price,
    soldPerMonth: i.soldPerMonth,
    oilLitres: i.oilLitres,
    recipe: lines.map((l) => ({ name: l.name, cost: l.cost })),
    stockUse: i.stockUse,
    inPriceReview: i.inPriceReview,
  };
}
