import type { HttpResourceRef } from '@angular/common/http';
import { inject, type ResourceStatus, type Type } from '@angular/core';
import type { CanActivateFn, Route } from '@angular/router';
import { ToastService } from '@pm/ui';
import { Observable, catchError, filter, forkJoin, map, of, take } from 'rxjs';

/** A feature data service backed by one or more `httpResource`s. */
export interface Loadable {
  /** Emits once the data can be read synchronously, or errors if it failed to load. */
  loaded(): Observable<void>;
}

type Res = Pick<
  HttpResourceRef<unknown>,
  'hasValue' | 'status' | 'reload' | 'error'
>;

/**
 * Waits until a resource has a value. One that already has a value (a revisited screen) is revalidated in the
 * background and does not hold up navigation; one that failed is retried. `status$` is `toObservable(res.status)`.
 */
export function whenLoaded(
  res: Res,
  status$: Observable<ResourceStatus>,
): Observable<void> {
  if (res.hasValue()) {
    res.reload();
    return of(undefined);
  }
  if (res.status() === 'error') res.reload();
  return status$.pipe(
    map(() => res.status()),
    filter((s) => s === 'resolved' || s === 'local' || s === 'error'),
    take(1),
    map((s) => {
      if (s === 'error') throw res.error();
    }),
  );
}

/**
 * Provides API-backed data services to one feature route and holds activation until they have loaded,
 * so the screen can read them synchronously.
 */
export function withData(
  ...services: Type<Loadable>[]
): Pick<Route, 'providers' | 'canActivate'> {
  return { providers: services, canActivate: [whenDataLoaded(...services)] };
}

/**
 * The guard of `withData()` on its own: holds activation until the services have loaded, for services
 * provided higher up (e.g. `AlertsService` on the shell route).
 */
export function whenDataLoaded(...services: Type<Loadable>[]): CanActivateFn {
  return () => {
    const toast = inject(ToastService);
    return forkJoin(services.map((s) => inject(s).loaded())).pipe(
      map(() => true),
      catchError(() => {
        toast.show(
          'Të dhënat nuk u ngarkuan. Kontrollo lidhjen dhe provo përsëri.',
        );
        return of(false);
      }),
    );
  };
}
