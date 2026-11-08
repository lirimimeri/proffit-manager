import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, computed, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import type { MenuItemPatch } from '@pm/contracts';
import {
  MenuClass,
  MenuItem,
  grossMargin,
  menuClass,
  recipeCost,
} from '@pm/models';
import { ToastService } from '@pm/ui';
import type { Observable } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { type Loadable, whenLoaded } from '../../core/route-data';
import { OIL_PRICE_NEW, OIL_PRICE_OLD } from '../../data/seed';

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

function mean(values: number[]): number {
  return values.length ? values.reduce((a, v) => a + v, 0) / values.length : 0;
}

/**
 * Menu items from the API, with recipe costs before and after the olive-oil price change.
 * Provided per feature route via `withData()`, whose guard waits for `loaded()`, so `items` is filled when components read it.
 */
@Injectable()
export class MenuService implements Loadable {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  private readonly menu = httpResource<MenuItem[]>(() =>
    this.auth.signedIn() ? '/api/menu/items' : undefined,
  );
  private readonly status$ = toObservable(this.menu.status);

  private readonly costed = computed<CostedItem[]>(() =>
    this.menu.hasValue() ? this.menu.value().map(cost) : [],
  );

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
    const avgSold = mean(rows.map((i) => i.soldPerMonth));
    const avgMargin = mean(rows.map((i) => i.margin));
    return rows.map((i) => ({
      ...i,
      menuClass: menuClass(i.soldPerMonth, i.margin, avgSold, avgMargin),
    }));
  });

  /** Menu averages; 0 when the menu has no items. */
  readonly averages = computed(() => {
    const rows = this.engineered();
    return {
      sold: mean(rows.map((i) => i.soldPerMonth)),
      margin: mean(rows.map((i) => i.margin)),
    };
  });

  loaded(): Observable<void> {
    return whenLoaded(this.menu, this.status$);
  }

  item(id: string): CostedItem | undefined {
    return this.items.find((i) => i.id === id);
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
    const before = this.menu.value()?.find((i) => i.id === id);
    if (!before) return;
    this.replace({ ...before, ...patch });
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

  private replace(item: MenuItem) {
    this.menu.update((all) => all?.map((i) => (i.id === item.id ? item : i)));
  }
}
