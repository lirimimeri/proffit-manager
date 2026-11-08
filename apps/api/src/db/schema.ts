import {
  boolean,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

// Every tenant-owned table carries `org_id`, and every query filters by the
// organization taken from the access token (see `CurrentUser`).

export const roleEnum = pgEnum('role', ['owner', 'manager', 'employee']);

const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

/** A restaurant group, e.g. Taberna Alba. */
export const organizations = pgTable('organization', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  createdAt: createdAt(),
});

export const locations = pgTable(
  'location',
  {
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    /** Slug, unique per organization (e.g. "ruzafa"). */
    id: text('id').notNull(),
    label: text('label').notNull(),
    position: integer('position').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.id] })],
);

export const users = pgTable('app_user', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Stored lower-cased. */
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  firstName: text('first_name').notNull(),
  /** Short name used on task assignments, e.g. "Lucía R.". */
  shortName: text('short_name').notNull(),
  disabled: boolean('disabled').notNull().default(false),
  createdAt: createdAt(),
});

/** A user's role in one organization. `locationIds` null means every location. */
export const memberships = pgTable(
  'membership',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    role: roleEnum('role').notNull(),
    /** Job title shown under the avatar, e.g. "Menaxher restoranti". */
    title: text('title').notNull().default(''),
    locationIds: text('location_ids').array(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.orgId] })],
);

/** Opaque refresh tokens, stored as SHA-256 hashes and rotated on every use. */
export const refreshTokens = pgTable(
  'refresh_token',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('refresh_token_user_idx').on(t.userId)],
);

export const menuItems = pgTable(
  'menu_item',
  {
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    /** Slug, unique per organization; used in URLs (`/menus?dish=focaccia`). */
    id: text('id').notNull(),
    name: text('name').notNull(),
    shortName: text('short_name').notNull(),
    category: text('category').notNull(),
    price: numeric('price', {
      precision: 10,
      scale: 2,
      mode: 'number',
    }).notNull(),
    soldPerMonth: integer('sold_per_month').notNull().default(0),
    oilLitres: numeric('oil_litres', {
      precision: 10,
      scale: 4,
      mode: 'number',
    })
      .notNull()
      .default(0),
    /** Stock consumed per portion, keyed by stock item key. */
    stockUse: jsonb('stock_use')
      .$type<Record<string, number>>()
      .notNull()
      .default({}),
    inPriceReview: boolean('in_price_review').notNull().default(false),
    position: integer('position').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.id] })],
);

export const recipeLines = pgTable(
  'recipe_line',
  {
    orgId: uuid('org_id').notNull(),
    menuItemId: text('menu_item_id').notNull(),
    position: integer('position').notNull(),
    name: text('name').notNull(),
    /** Cost per portion in EUR. */
    cost: numeric('cost', {
      precision: 10,
      scale: 4,
      mode: 'number',
    }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.orgId, t.menuItemId, t.position] }),
    foreignKey({
      columns: [t.orgId, t.menuItemId],
      foreignColumns: [menuItems.orgId, menuItems.id],
    }).onDelete('cascade'),
  ],
);
