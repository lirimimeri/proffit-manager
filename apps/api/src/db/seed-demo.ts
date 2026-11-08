import { LOCATIONS, MENU_ITEMS, RESTAURANT, USERS } from '@pm/fixtures';
import type { Role } from '@pm/models';
import { eq, inArray } from 'drizzle-orm';
import { addMember, createOrganization } from '../accounts/accounts';
import type { Db } from './db';
import {
  locations,
  menuItems,
  organizations,
  recipeLines,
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
  // Start clean: the organization cascades to locations, memberships and menu data.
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

  return orgId;
}
