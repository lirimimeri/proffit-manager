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
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

// Every tenant-owned table carries `org_id`, and every query filters by the
// organization taken from the access token (see `CurrentUser`).

export const roleEnum = pgEnum('role', ['owner', 'manager', 'employee']);
export const alertLevelEnum = pgEnum('alert_level', ['warn', 'crit']);
export const ingredientStatusEnum = pgEnum('ingredient_status', [
  'ok',
  'low',
  'crit',
  'exp',
]);
export const deliveryStatusEnum = pgEnum('delivery_status', [
  'ok',
  'late',
  'pending',
  'sent',
]);
export const poStatusEnum = pgEnum('po_status', ['sent', 'today', 'ok', 'short']);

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
  /**
   * Platform operator: may call `/api/admin`. Not an organization role, and it
   * grants nothing inside an organization; tenant data still needs a membership.
   */
  superadmin: boolean('superadmin').notNull().default(false),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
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

// ---- Suppliers ----
// A supplier and its catalogue are global: many organizations buy from the same
// supplier. What belongs to an organization is the relationship (terms, prices
// paid, deliveries). Every buyer–supplier row carries both `org_id` and
// `supplier_id`, so a future supplier portal can list its customers' orders.

/** A supplier in the shared directory. */
export const suppliers = pgTable('supplier', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Used in URLs (`/suppliers?s=premio`) and as `Supplier.id` in the API contract. */
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  phone: text('phone').notNull().default(''),
  /** The supplier's own organization once it signs in to the platform (future portal). */
  accountOrgId: uuid('account_org_id').references(() => organizations.id, {
    onDelete: 'set null',
  }),
  /** Null for platform-curated entries; otherwise the organization that added it. */
  createdByOrgId: uuid('created_by_org_id').references(() => organizations.id, {
    onDelete: 'set null',
  }),
  createdAt: createdAt(),
});

/** What a supplier sells. Prices are per organization (`org_product`). */
export const supplierProducts = pgTable(
  'supplier_product',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    unit: text('unit').notNull(),
  },
  (t) => [
    unique().on(t.supplierId, t.name),
    // Target for composite FKs that pin a product to the supplier a row names.
    unique('supplier_product_id_supplier_uq').on(t.id, t.supplierId),
  ],
);

/** An organization buys from a supplier: its contact, terms and standing. */
export const orgSuppliers = pgTable(
  'org_supplier',
  {
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    contact: text('contact').notNull().default(''),
    paymentTerms: text('payment_terms').notNull().default(''),
    deliveryDays: text('delivery_days').notNull().default(''),
    /** Customer since, e.g. "2019". */
    since: text('since').notNull().default(''),
    position: integer('position').notNull().default(0),
    // Stored until deliveries and price history can derive them.
    spend30d: numeric('spend_30d', { precision: 12, scale: 2, mode: 'number' })
      .notNull()
      .default(0),
    onTimePct: integer('on_time_pct').notNull().default(100),
    alertLevel: alertLevelEnum('alert_level'),
    alertText: text('alert_text'),
    alertLinksToImpact: boolean('alert_links_to_impact'),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.supplierId] })],
);

/** A product an organization buys, at the price it pays. Also its ingredient list. */
export const orgProducts = pgTable(
  'org_product',
  {
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').notNull(),
    /** Denormalized so the relationship can be required (composite FKs below). */
    supplierId: uuid('supplier_id').notNull(),
    unitPrice: numeric('unit_price', {
      precision: 10,
      scale: 4,
      mode: 'number',
    }).notNull(),
    /** Price change over the last 30 days, in percent. */
    changePct: numeric('change_pct', { precision: 6, scale: 2, mode: 'number' })
      .notNull()
      .default(0),
    /** Set when listed under the supplier; orders the list. */
    itemPosition: integer('item_position'),
    /** Set when tracked as an ingredient; orders the ingredient list. */
    ingredientPosition: integer('ingredient_position'),
    /** Menu item ids that use this ingredient. */
    usedIn: text('used_in').array().notNull().default([]),
    ingredientStatus: ingredientStatusEnum('ingredient_status'),
  },
  (t) => [
    primaryKey({ columns: [t.orgId, t.productId] }),
    foreignKey({
      columns: [t.orgId, t.supplierId],
      foreignColumns: [orgSuppliers.orgId, orgSuppliers.supplierId],
    }).onDelete('cascade'),
    // The product must be sold by the supplier this row names.
    foreignKey({
      name: 'org_product_supplier_product_fk',
      columns: [t.productId, t.supplierId],
      foreignColumns: [supplierProducts.id, supplierProducts.supplierId],
    }).onDelete('cascade'),
  ],
);

// ---- Purchasing ----

/** A purchase order from an organization to one of its suppliers, and later the goods received against it. */
export const purchaseOrders = pgTable(
  'purchase_order',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id').notNull(),
    supplierId: uuid('supplier_id').notNull(),
    /** Per organization, e.g. "P-1042" (see `purchase_order_counter`). */
    ref: text('ref').notNull(),
    /** Display label for now: the expected delivery day while open, the day received afterwards. */
    date: text('date').notNull(),
    status: poStatusEnum('status').notNull(),
    note: text('note'),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    receivedBy: uuid('received_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    receivedAt: timestamp('received_at', { withTimezone: true }),
    /** File name of the invoice photo; the file itself waits for file storage. */
    invoicePhoto: text('invoice_photo'),
    /** Orders list newest first. */
    createdAt: createdAt(),
  },
  (t) => [
    unique().on(t.orgId, t.ref),
    // Target for composite FKs: rows that point at an order must share its organization and supplier.
    unique('purchase_order_tenant_uq').on(t.id, t.orgId, t.supplierId),
    foreignKey({
      columns: [t.orgId, t.supplierId],
      foreignColumns: [orgSuppliers.orgId, orgSuppliers.supplierId],
    }).onDelete('cascade'),
    index('purchase_order_supplier_idx').on(t.supplierId),
  ],
);

export const purchaseOrderLines = pgTable(
  'purchase_order_line',
  {
    orderId: uuid('order_id').notNull(),
    position: integer('position').notNull(),
    orgId: uuid('org_id').notNull(),
    supplierId: uuid('supplier_id').notNull(),
    /** The supplier's catalogue product, when the line matches one. Name and unit are kept as ordered. */
    productId: uuid('product_id').references(() => supplierProducts.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    unit: text('unit').notNull(),
    orderedQty: numeric('ordered_qty', {
      precision: 12,
      scale: 3,
      mode: 'number',
    }).notNull(),
    /** The organization's price when ordering. */
    unitPrice: numeric('unit_price', {
      precision: 10,
      scale: 4,
      mode: 'number',
    }).notNull(),
    /** Units delivered, damaged ones included (see `damaged`). */
    receivedQty: numeric('received_qty', {
      precision: 12,
      scale: 3,
      mode: 'number',
    }),
    invoicePrice: numeric('invoice_price', {
      precision: 10,
      scale: 4,
      mode: 'number',
    }),
    damaged: boolean('damaged').notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.orderId, t.position] }),
    foreignKey({
      name: 'purchase_order_line_order_fk',
      columns: [t.orderId, t.orgId, t.supplierId],
      foreignColumns: [
        purchaseOrders.id,
        purchaseOrders.orgId,
        purchaseOrders.supplierId,
      ],
    }).onDelete('cascade'),
    index('purchase_order_line_org_idx').on(t.orgId),
  ],
);

/** The next purchase-order number per organization, taken atomically. */
export const purchaseOrderCounters = pgTable('purchase_order_counter', {
  orgId: uuid('org_id')
    .primaryKey()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  next: integer('next').notNull(),
});

/** Invoice prices that differed from the price paid so far; the start of each product's price history. */
export const productPriceChanges = pgTable(
  'product_price_change',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id').notNull(),
    supplierId: uuid('supplier_id').notNull(),
    productId: uuid('product_id').notNull(),
    orderId: uuid('order_id'),
    oldPrice: numeric('old_price', {
      precision: 10,
      scale: 4,
      mode: 'number',
    }).notNull(),
    newPrice: numeric('new_price', {
      precision: 10,
      scale: 4,
      mode: 'number',
    }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      columns: [t.orgId, t.productId],
      foreignColumns: [orgProducts.orgId, orgProducts.productId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'product_price_change_supplier_product_fk',
      columns: [t.productId, t.supplierId],
      foreignColumns: [supplierProducts.id, supplierProducts.supplierId],
    }).onDelete('cascade'),
    // NO ACTION, not SET NULL: SET NULL would also null org_id. Orders are only deleted by cascades
    // that remove these rows in the same statement.
    foreignKey({
      name: 'product_price_change_order_fk',
      columns: [t.orderId, t.orgId, t.supplierId],
      foreignColumns: [
        purchaseOrders.id,
        purchaseOrders.orgId,
        purchaseOrders.supplierId,
      ],
    }),
    index('product_price_change_supplier_idx').on(t.supplierId),
  ],
);

/**
 * A supplier's recent deliveries to an organization, as listed on the supplier. Orders placed in the app
 * add a row when sent and update it when received (`purchase_order_id`); older rows are imported history.
 */
export const supplierDeliveries = pgTable(
  'supplier_delivery',
  {
    orgId: uuid('org_id').notNull(),
    supplierId: uuid('supplier_id').notNull(),
    ref: text('ref').notNull(),
    purchaseOrderId: uuid('purchase_order_id'),
    /** Display label for now, e.g. "12 Tet". */
    date: text('date').notNull(),
    amount: numeric('amount', {
      precision: 12,
      scale: 2,
      mode: 'number',
    }).notNull(),
    status: deliveryStatusEnum('status').notNull(),
    position: integer('position').notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.orgId, t.ref] }),
    foreignKey({
      columns: [t.orgId, t.supplierId],
      foreignColumns: [orgSuppliers.orgId, orgSuppliers.supplierId],
    }).onDelete('cascade'),
    // NO ACTION for the same reason as on `product_price_change`.
    foreignKey({
      name: 'supplier_delivery_order_fk',
      columns: [t.purchaseOrderId, t.orgId, t.supplierId],
      foreignColumns: [
        purchaseOrders.id,
        purchaseOrders.orgId,
        purchaseOrders.supplierId,
      ],
    }),
    index('supplier_delivery_supplier_idx').on(t.supplierId),
  ],
);
