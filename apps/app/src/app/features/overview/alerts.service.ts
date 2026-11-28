import { httpResource } from '@angular/common/http';
import { Injectable, computed, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import type { AlertDto, PriceAlert } from '@pm/contracts';
import { type Alert, eur, signedPct } from '@pm/models';
import type { Observable } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { type Loadable, whenLoaded } from '../../core/route-data';
import { SessionService } from '../../core/session.service';

/**
 * The organization's alerts from `GET /api/alerts` (derived server-side on every read), worded for the
 * overview's "Kërkon vëmendje" cards and the header's notifications. Provided on the shell route, so the
 * shell, the overview and the screens that change prices share one instance; managers only.
 */
@Injectable()
export class AlertsService implements Loadable {
  private readonly auth = inject(AuthService);
  private readonly session = inject(SessionService);

  private readonly list = httpResource<AlertDto[]>(() =>
    this.auth.signedIn() && !this.session.isEmployee() ? '/api/alerts' : undefined,
  );
  private readonly status$ = toObservable(this.list.status);

  private readonly dtos = computed(() => (this.list.hasValue() ? this.list.value() : []));

  /** Sorted by the API: price rises first, then by how much of the menu they touch. */
  readonly all = computed<Alert[]>(() => this.dtos().map(toAlert));

  readonly critCount = computed(() => this.all().filter((a) => a.severity === 'crit').length);

  /** Dishes hit by a price rise shown on the impact screen (its nav badge); 0 hides the badge. */
  readonly priceImpactCount = computed(() => {
    const ids = new Set<string>();
    for (const a of this.dtos())
      if (a.kind === 'price' && a.onImpactScreen && a.changePct > 0) for (const d of a.dishes) ids.add(d.id);
    return ids.size;
  });

  loaded(): Observable<void> {
    return whenLoaded(this.list, this.status$);
  }

  /** Refetches after prices change (goods received at a new invoice price). */
  reload() {
    this.list.reload();
  }
}

function toAlert(a: AlertDto): Alert {
  return priceAlert(a);
}

function priceAlert(a: PriceAlert): Alert {
  const rise = a.changePct > 0;
  const n = a.dishes.length;
  const dishes = n === 1 ? '1 artikull' : `${n} artikuj`;
  const unit = '/' + a.product.unit;
  return {
    id: a.id,
    severity: rise ? 'warn' : 'info',
    category: 'Çmim furnitori',
    title: `${a.product.name} ${signedPct(a.changePct)}` + (n ? ` · ${dishes} të prekur` : ''),
    body:
      `${a.supplier.name} ${rise ? 'rriti' : 'uli'} çmimin nga ${eur(a.oldPrice)} në ${eur(a.newPrice)}${unit}. ` +
      (n
        ? rise
          ? 'Marzhi bruto bie në çdo pjatë që e përdor.'
          : 'Marzhi bruto rritet në çdo pjatë që e përdor.'
        : 'Nuk përdoret në asnjë pjatë të menusë.'),
    impact: n ? (n === 1 ? '1 pjatë' : `${n} pjata`) : 'Pa pjata',
    actionLabel: a.onImpactScreen ? 'Shiko ndikimin' : 'Shiko furnitorin',
    at: a.at,
    link: a.onImpactScreen ? { path: '/impact' } : { path: '/suppliers', query: { s: a.supplier.id } },
  };
}
