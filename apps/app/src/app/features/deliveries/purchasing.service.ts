import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, computed, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import type { CreatePurchaseOrder, ReceivePurchaseOrder } from '@pm/contracts';
import type { PurchaseOrder } from '@pm/models';
import { type Observable, tap } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { type Loadable, whenLoaded } from '../../core/route-data';
import { AlertsService } from '../overview/alerts.service';
import { SuppliersService } from '../suppliers/suppliers.service';

/**
 * Purchase orders from the API: placing them, and receiving goods against them.
 * Provided per feature route via `withData()` next to `SuppliersService`, whose deliveries and prices it refreshes.
 */
@Injectable()
export class PurchasingService implements Loadable {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly suppliers = inject(SuppliersService);
  /** Provided on the shell route; optional so the service also works outside it. */
  private readonly alerts = inject(AlertsService, { optional: true });

  private readonly list = httpResource<PurchaseOrder[]>(() =>
    this.auth.signedIn() ? '/api/purchase-orders' : undefined,
  );
  private readonly status$ = toObservable(this.list.status);

  /** Newest first. */
  readonly orders = computed(() => (this.list.hasValue() ? this.list.value() : []));

  loaded(): Observable<void> {
    return whenLoaded(this.list, this.status$);
  }

  /** Places an order; it is listed first, and under the supplier's recent deliveries as sent. */
  create(body: CreatePurchaseOrder): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>('/api/purchase-orders', body).pipe(
      tap((order) => {
        this.list.update((os) => [order, ...(os ?? [])]);
        this.suppliers.reload();
      }),
    );
  }

  /** Confirms a delivery. Invoice prices become the prices paid, so suppliers and alerts reload too. */
  receive(ref: string, body: ReceivePurchaseOrder): Observable<PurchaseOrder> {
    return this.http
      .post<PurchaseOrder>(`/api/purchase-orders/${encodeURIComponent(ref)}/receive`, body)
      .pipe(
        tap((order) => {
          this.list.update((os) => os?.map((o) => (o.ref === ref ? order : o)));
          this.suppliers.reload();
          this.alerts?.reload();
        }),
      );
  }
}
