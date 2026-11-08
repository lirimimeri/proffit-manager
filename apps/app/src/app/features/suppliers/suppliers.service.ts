import { httpResource } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import type { Ingredient, Supplier } from '@pm/models';
import { type Observable, forkJoin, map } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { type Loadable, whenLoaded } from '../../core/route-data';

/**
 * The organization's suppliers (with its own terms, prices and recent deliveries) and its ingredients, from the API.
 * Provided per feature route via `withData()`, whose guard waits for `loaded()`, so both lists are filled when components read them.
 */
@Injectable()
export class SuppliersService implements Loadable {
  private readonly auth = inject(AuthService);

  private readonly supplierList = httpResource<Supplier[]>(() =>
    this.auth.signedIn() ? '/api/suppliers' : undefined,
  );
  private readonly ingredientList = httpResource<Ingredient[]>(() =>
    this.auth.signedIn() ? '/api/ingredients' : undefined,
  );
  private readonly supplierStatus$ = toObservable(this.supplierList.status);
  private readonly ingredientStatus$ = toObservable(this.ingredientList.status);

  get suppliers(): Supplier[] {
    return this.supplierList.hasValue() ? this.supplierList.value() : [];
  }

  get ingredients(): Ingredient[] {
    return this.ingredientList.hasValue() ? this.ingredientList.value() : [];
  }

  supplier(id: string): Supplier | undefined {
    return this.suppliers.find((s) => s.id === id);
  }

  /** Refetches suppliers after a change elsewhere (an order placed or received); the current list stays readable meanwhile. */
  reload() {
    this.supplierList.reload();
  }

  loaded(): Observable<void> {
    return forkJoin([
      whenLoaded(this.supplierList, this.supplierStatus$),
      whenLoaded(this.ingredientList, this.ingredientStatus$),
    ]).pipe(map(() => undefined));
  }
}
