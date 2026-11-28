import type { MenuItem, PurchaseOrder, SalesRow, StockLevel } from './entities';

// Business rules for gross profit, menu engineering, stock and targets.
// "Gross" always means after ingredient cost only: labour, rent and
// utilities are not included, so none of these is net profit.

export const FOOD_COST_TARGET = 0.3;
export const CARD_FEE_RATE = 0.015;
export const EMPLOYER_CONTRIBUTION_RATE = 0.3;
/** Supplier price moves at or above this ratio raise an alert. */
export const PRICE_ALERT_THRESHOLD = 0.1;
/** Price changes are compared over this many days (supplier `changePct`, price alerts). */
export const PRICE_WINDOW_DAYS = 30;
/** Stock is "near minimum" below this multiple of the minimum. */
export const NEAR_MIN_FACTOR = 1.4;

export function recipeCost(item: Pick<MenuItem, 'recipe' | 'oilLitres'>, oilPricePerLitre: number): number {
  return item.recipe.reduce((sum, l) => sum + l.cost, 0) + item.oilLitres * oilPricePerLitre;
}

/** Price move in percent: 8 → 9,20 gives 15. */
export function priceChangePct(oldPrice: number, newPrice: number): number {
  return oldPrice ? ((newPrice - oldPrice) / oldPrice) * 100 : 0;
}

/** A price move (in percent) large enough to raise an alert, up or down. */
export function isPriceAlert(changePct: number): boolean {
  return Math.abs(changePct) >= PRICE_ALERT_THRESHOLD * 100 - 1e-9;
}

/** (price − cost) ÷ price */
export function grossMargin(price: number, cost: number): number {
  return (price - cost) / price;
}

export type MenuClass = 'star' | 'workhorse' | 'puzzle' | 'dog';

/** Classic menu-engineering quadrant against the menu's averages. */
export function menuClass(sold: number, margin: number, avgSold: number, avgMargin: number): MenuClass {
  if (sold >= avgSold) return margin >= avgMargin ? 'star' : 'workhorse';
  return margin >= avgMargin ? 'puzzle' : 'dog';
}

export function stockLevel(qty: number, min: number): StockLevel {
  if (qty <= 0) return 'out';
  if (qty < min) return 'below';
  if (qty < min * NEAR_MIN_FACTOR) return 'near';
  return 'ok';
}

/** Weighted average cost used to value inventory; past purchases are never repriced. */
export function weightedAverageCost(lots: { qty: number; price: number }[]): number {
  const units = lots.reduce((a, l) => a + l.qty, 0);
  return units ? lots.reduce((a, l) => a + l.qty * l.price, 0) / units : 0;
}

/** Lowest price (rounded up to 10 cents) that brings the margin back to `targetMargin`. */
export function restorePrice(cost: number, targetMargin: number): number {
  return Math.ceil((cost / (1 - targetMargin)) * 10 - 1e-9) / 10;
}

/** Price for a target margin, rounded up to the next half euro. */
export function priceForMargin(cost: number, targetMargin: number): number {
  return Math.ceil((cost / (1 - targetMargin)) * 2) / 2;
}

export interface ProfitTargetInput {
  fixedCosts: number;
  netGoal: number;
  /** Food cost as a ratio of revenue (0.30). */
  foodCostRatio: number;
  openDays: number;
  /** Gross profit already made on each past open day this month. */
  grossProfitByDay: number[];
}

export interface ProfitTarget {
  /** Share of revenue left after food cost and card fees. */
  marginAfterVariable: number;
  breakEvenRevenuePerDay: number;
  /** Fixed costs + goal, the gross profit the month must produce. */
  needed: number;
  baseDailyTarget: number;
  /** Today's target, recomputed from what is still missing. */
  adjustedDailyTarget: number;
  monthToDate: number;
  /** Positive when ahead of the straight-line pace. */
  pace: number;
  projectedNet: number;
  daysLeft: number;
}

export function profitTarget(i: ProfitTargetInput): ProfitTarget {
  const marginAfterVariable = 1 - i.foodCostRatio - CARD_FEE_RATE;
  const needed = i.fixedCosts + i.netGoal;
  const daysDone = i.grossProfitByDay.length;
  const daysLeft = i.openDays - daysDone;
  const monthToDate = i.grossProfitByDay.reduce((a, b) => a + b, 0);
  const baseDailyTarget = needed / i.openDays;
  return {
    marginAfterVariable,
    breakEvenRevenuePerDay: i.fixedCosts / marginAfterVariable / i.openDays,
    needed,
    baseDailyTarget,
    adjustedDailyTarget: daysLeft > 0 ? Math.max(0, (needed - monthToDate) / daysLeft) : 0,
    monthToDate,
    pace: monthToDate - baseDailyTarget * daysDone,
    projectedNet: daysDone ? (monthToDate / daysDone) * i.openDays - i.fixedCosts : -i.fixedCosts,
    daysLeft,
  };
}

/** Lower-case, accent-free, punctuation-free form used to match POS names to menu items. */
export function normalizeName(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchMenuItem<T extends Pick<MenuItem, 'name' | 'shortName'>>(name: string, items: T[]): T | undefined {
  const n = normalizeName(name);
  return (
    items.find((i) => normalizeName(i.name) === n) ??
    items.find((i) => n.includes(normalizeName(i.shortName)) || normalizeName(i.name).includes(n))
  );
}

/**
 * Parses a POS export: one line per item with name, quantity and an optional
 * price. The separator (`;`, tab or `,`) is detected per line, decimals may use
 * a comma, and rows without a numeric quantity (such as the header) are skipped.
 */
export function parseSalesCsv(text: string, items: Pick<MenuItem, 'id' | 'name' | 'shortName' | 'price'>[]): SalesRow[] {
  const rows: SalesRow[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/^\uFEFF/, '');
    if (!line) continue;
    const sep = line.includes(';') ? ';' : line.includes('\t') ? '\t' : ',';
    const cells = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
    const qty = parseFloat((cells[1] ?? '').replace(',', '.'));
    if (!cells[0] || isNaN(qty)) continue;
    const price = parseFloat((cells[2] ?? '').replace(',', '.'));
    const item = matchMenuItem(cells[0], items);
    rows.push({
      name: cells[0],
      qty,
      price: isNaN(price) ? (item?.price ?? 0) : price,
      menuItemId: item?.id ?? null,
    });
  }
  return rows;
}

/** Total stock used by a set of sales rows, keyed by stock item. */
export function stockUsage(rows: SalesRow[], items: Pick<MenuItem, 'id' | 'stockUse'>[]): Record<string, number> {
  const used: Record<string, number> = {};
  for (const row of rows) {
    const item = row.menuItemId ? items.find((i) => i.id === row.menuItemId) : undefined;
    if (!item) continue;
    for (const [key, perPortion] of Object.entries(item.stockUse)) {
      used[key] = (used[key] ?? 0) + perPortion * row.qty;
    }
  }
  return used;
}

/** An order still waiting for its delivery. */
export function isOpenOrder(p: Pick<PurchaseOrder, 'status'>): boolean {
  return p.status === 'sent' || p.status === 'today';
}

/** What the supplier billed: received quantities at invoice prices (ordered values while still open). */
export function orderTotal(p: Pick<PurchaseOrder, 'lines'>): number {
  return p.lines.reduce((a, l) => a + (l.receivedQty ?? l.orderedQty) * (l.invoicePrice ?? l.unitPrice), 0);
}
