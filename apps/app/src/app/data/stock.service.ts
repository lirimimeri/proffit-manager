import { Injectable, computed, inject, signal } from '@angular/core';
import { SessionService } from '../core/session.service';
import { LOCATIONS, STOCK } from './seed';

export interface StockRow {
  key: string;
  name: string;
  unit: string;
  qty: number;
  min: number;
  supplierId: string;
}

/** On-hand stock per location; sales imports deduct from it and deliveries add to it. */
@Injectable({ providedIn: 'root' })
export class StockService {
  private readonly session = inject(SessionService);

  private readonly levels = signal<Record<string, Record<string, number>>>(
    Object.fromEntries(LOCATIONS.map((l) => [l.id, Object.fromEntries(STOCK.map((s) => [s.key, s.qty * l.scale]))])),
  );

  /** Stock at the current location, with minimums scaled to its size. Empty for a location the demo stock doesn't cover. */
  readonly rows = computed<StockRow[]>(() => {
    const loc = this.session.location();
    const qty = this.levels()[loc.id];
    if (!qty) return [];
    return STOCK.map((s) => ({ ...s, qty: qty[s.key], min: s.min * (LOCATIONS.find((l) => l.id === loc.id)?.scale ?? 1) }));
  });

  levelsHere(): Record<string, number> {
    return { ...this.levels()[this.session.locationId()] };
  }

  deduct(used: Record<string, number>) {
    this.change((key, q) => Math.max(0, q - (used[key] ?? 0)));
  }

  add(key: string, amount: number) {
    this.change((k, q) => (k === key ? q + amount : q));
  }

  private change(fn: (key: string, qty: number) => number) {
    const loc = this.session.locationId();
    if (!this.levels()[loc]) return;
    this.levels.update((all) => ({
      ...all,
      [loc]: Object.fromEntries(Object.entries(all[loc]).map(([k, q]) => [k, fn(k, q)])),
    }));
  }
}
