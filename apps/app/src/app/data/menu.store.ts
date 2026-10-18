import { Injectable, computed, signal } from '@angular/core';
import { MenuClass, MenuItem, grossMargin, menuClass, recipeCost } from '@pm/models';
import { MENU_ITEMS, OIL_PRICE_NEW, OIL_PRICE_OLD } from './seed';

export interface CostedItem extends MenuItem {
  oldCost: number;
  newCost: number;
  oldMargin: number;
  newMargin: number;
  marginDelta: number;
  costDelta: number;
  /** Estimated monthly gross-profit change from the oil price rise (negative). */
  monthlyImpact: number;
}

export interface EngineeredItem extends CostedItem {
  /** Current selling price, including any applied override. */
  currentPrice: number;
  margin: number;
  grossProfitMonthly: number;
  menuClass: MenuClass;
}

function cost(item: MenuItem): CostedItem {
  const oldCost = recipeCost(item, OIL_PRICE_OLD);
  const newCost = recipeCost(item, OIL_PRICE_NEW);
  const oldMargin = grossMargin(item.price, oldCost);
  const newMargin = grossMargin(item.price, newCost);
  return {
    ...item,
    oldCost,
    newCost,
    oldMargin,
    newMargin,
    marginDelta: newMargin - oldMargin,
    costDelta: newCost - oldCost,
    monthlyImpact: -(newCost - oldCost) * item.soldPerMonth,
  };
}

/** Menu items with recipe costs before and after the olive-oil price change. */
@Injectable({ providedIn: 'root' })
export class MenuStore {
  readonly items: CostedItem[] = MENU_ITEMS.map(cost);
  /** Items whose recipe uses the ingredient that rose ≥ 10 %. */
  readonly affected = this.items.filter((i) => i.oilLitres > 0);

  /** Selling prices changed from the menu screen. */
  readonly priceOverrides = signal<Record<string, number>>({});
  /** Items flagged for a price review from the impact screen (no price change yet). */
  readonly priceReview = signal<string[]>([]);

  readonly engineered = computed<EngineeredItem[]>(() => {
    const overrides = this.priceOverrides();
    const rows = this.items.map((i) => {
      const currentPrice = overrides[i.id] ?? i.price;
      const margin = grossMargin(currentPrice, i.newCost);
      return { ...i, currentPrice, margin, grossProfitMonthly: (currentPrice - i.newCost) * i.soldPerMonth };
    });
    const avgSold = rows.reduce((a, i) => a + i.soldPerMonth, 0) / rows.length;
    const avgMargin = rows.reduce((a, i) => a + i.margin, 0) / rows.length;
    return rows.map((i) => ({ ...i, menuClass: menuClass(i.soldPerMonth, i.margin, avgSold, avgMargin) }));
  });

  readonly averages = computed(() => {
    const rows = this.engineered();
    return {
      sold: rows.reduce((a, i) => a + i.soldPerMonth, 0) / rows.length,
      margin: rows.reduce((a, i) => a + i.margin, 0) / rows.length,
    };
  });

  item(id: string): CostedItem {
    return this.items.find((i) => i.id === id) ?? this.items[0];
  }

  applyPrice(id: string, price: number) {
    this.priceOverrides.update((o) => ({ ...o, [id]: price }));
  }

  toggleReview(id: string): boolean {
    const inReview = this.priceReview().includes(id);
    this.priceReview.update((r) => (inReview ? r.filter((x) => x !== id) : [...r, id]));
    return !inReview;
  }
}
