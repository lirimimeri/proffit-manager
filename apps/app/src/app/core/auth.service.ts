import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { AuthTokens, LoginRequest, SessionInfo } from '@pm/contracts';
import {
  Observable,
  catchError,
  finalize,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
} from 'rxjs';

export type LoginResult = 'ok' | 'invalid' | 'throttled' | 'offline';

function loginError(err: unknown): LoginResult {
  if (!(err instanceof HttpErrorResponse)) return 'offline';
  if (err.status === 401 || err.status === 400) return 'invalid';
  if (err.status === 429) return 'throttled';
  return 'offline';
}

/**
 * Access token and session for the signed-in user. The access token lives only in memory; the refresh
 * token is an httpOnly cookie the browser sends to /api/auth, so a reload restores the session via `restore()`.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  readonly accessToken = signal<string | null>(null);
  readonly session = signal<SessionInfo | null>(null);
  readonly signedIn = computed(() => this.session() !== null);

  private restoring?: Observable<boolean>;
  private refreshing?: Observable<boolean>;

  login(credentials: LoginRequest): Observable<LoginResult> {
    return this.http
      .post<AuthTokens>('/api/auth/login', credentials, {
        withCredentials: true,
      })
      .pipe(
        tap((t) => this.accessToken.set(t.accessToken)),
        switchMap(() => this.loadSession()),
        map((): LoginResult => {
          this.restoring = of(true);
          return 'ok';
        }),
        catchError((err: unknown) => {
          this.clear();
          return of(loginError(err));
        }),
      );
  }

  /** Restores the session from the refresh cookie once per page load. Emits false when signed out. */
  restore(): Observable<boolean> {
    this.restoring ??= this.refresh().pipe(
      switchMap((ok) =>
        ok
          ? this.loadSession().pipe(
              map(() => true),
              catchError(() => {
                this.clear();
                return of(false);
              }),
            )
          : of(false),
      ),
      shareReplay(1),
    );
    return this.restoring;
  }

  /** Swaps the refresh cookie for a new access token. Concurrent callers share one request. */
  refresh(): Observable<boolean> {
    this.refreshing ??= this.http
      .post<AuthTokens>('/api/auth/refresh', null, { withCredentials: true })
      .pipe(
        map((t) => {
          this.accessToken.set(t.accessToken);
          return true;
        }),
        catchError(() => {
          this.accessToken.set(null);
          return of(false);
        }),
        finalize(() => (this.refreshing = undefined)),
        shareReplay(1),
      );
    return this.refreshing;
  }

  /** Ends the session and reloads, so no service keeps the previous user's data in memory. */
  logout(): void {
    this.http
      .post('/api/auth/logout', null, { withCredentials: true })
      .pipe(catchError(() => of(null)))
      .subscribe(() => {
        this.clear();
        location.assign('/login');
      });
  }

  /** The session can't be renewed (refresh token expired or revoked): send the user to sign in again. */
  expire(): void {
    this.clear();
    location.assign(
      '/login?expired=1&returnUrl=' +
        encodeURIComponent(location.pathname + location.search),
    );
  }

  private loadSession(): Observable<void> {
    return this.http
      .get<SessionInfo>('/api/me')
      .pipe(map((s) => void this.session.set(s)));
  }

  private clear(): void {
    this.accessToken.set(null);
    this.session.set(null);
    this.restoring = undefined;
  }
}
