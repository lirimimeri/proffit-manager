import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
  MenuClass,
  MenuItem,
  MenuItemPatch,
  grossMargin,
  menuClass,
  recipeCost,
} from '@pm/models';
import { ToastService } from '@pm/ui';
import { firstValueFrom } from 'rxjs';
import { OIL_PRICE_NEW, OIL_PRICE_OLD } from './seed';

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
  /** Current selling price. */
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

/**
 * Menu items from the API, with recipe costs before and after the olive-oil price change.
 * `load()` runs in a route guard before any manager screen renders, so `items` is filled when components read it.
 */
@Injectable({ providedIn: 'root' })
export class MenuStore {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);

  private readonly costed = signal<CostedItem[]>([]);
  private loading?: Promise<void>;

  private readonly affectedItems = computed(() =>
    this.costed().filter((i) => i.oilLitres > 0),
  );

  get items(): CostedItem[] {
    return this.costed();
  }

  /** Items whose recipe uses the ingredient that rose ≥ 10 %. */
  get affected(): CostedItem[] {
    return this.affectedItems();
  }

  /** Items flagged for a price review from the impact screen (no price change yet). */
  readonly priceReview = computed(() =>
    this.costed()
      .filter((i) => i.inPriceReview)
      .map((i) => i.id),
  );

  readonly engineered = computed<EngineeredItem[]>(() => {
    const rows = this.costed().map((i) => {
      const margin = grossMargin(i.price, i.newCost);
      return {
        ...i,
        currentPrice: i.price,
        margin,
        grossProfitMonthly: (i.price - i.newCost) * i.soldPerMonth,
      };
    });
    const avgSold = rows.reduce((a, i) => a + i.soldPerMonth, 0) / rows.length;
    const avgMargin = rows.reduce((a, i) => a + i.margin, 0) / rows.length;
    return rows.map((i) => ({
      ...i,
      menuClass: menuClass(i.soldPerMonth, i.margin, avgSold, avgMargin),
    }));
  });

  readonly averages = computed(() => {
    const rows = this.engineered();
    return {
      sold: rows.reduce((a, i) => a + i.soldPerMonth, 0) / rows.length,
      margin: rows.reduce((a, i) => a + i.margin, 0) / rows.length,
    };
  });

  /** Fetches the menu once; later calls reuse the result. A failed load can be retried. */
  load(): Promise<void> {
    this.loading ??= firstValueFrom(
      this.http.get<MenuItem[]>('/api/menu/items'),
    ).then(
      (items) => this.costed.set(items.map(cost)),
      (err) => {
        this.loading = undefined;
        throw err;
      },
    );
    return this.loading;
  }

  item(id: string): CostedItem {
    return this.items.find((i) => i.id === id) ?? this.items[0];
  }

  /** Changes the selling price right away and saves it; reverts with a toast if the save fails. */
  applyPrice(id: string, price: number) {
    this.save(id, { price });
  }

  /** Flags or unflags an item for price review. Returns whether it is now in review. */
  toggleReview(id: string): boolean {
    const inReview = !this.priceReview().includes(id);
    this.save(id, { inPriceReview: inReview });
    return inReview;
  }

  private save(id: string, patch: MenuItemPatch) {
    const before = this.costed().find((i) => i.id === id);
    if (!before) return;
    this.replace(cost({ ...before, ...patch }));
    // Keep the optimistic value on success: a late response must not overwrite a newer edit.
    this.http
      .patch<MenuItem>(`/api/menu/items/${encodeURIComponent(id)}`, patch)
      .subscribe({
        error: () => {
          this.replace(before);
          this.toast.show(
            `Ndryshimi për ${before.name} nuk u ruajt. Provo përsëri.`,
          );
        },
      });
  }

  private replace(item: CostedItem) {
    this.costed.update((all) => all.map((i) => (i.id === item.id ? item : i)));
  }
}
