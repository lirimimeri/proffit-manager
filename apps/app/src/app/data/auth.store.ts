import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { AuthTokens, LoginRequest, SessionInfo } from '@pm/models';
import { firstValueFrom } from 'rxjs';

export type LoginResult = 'ok' | 'invalid' | 'throttled' | 'offline';

/**
 * Access token and session for the signed-in user. The access token lives only in memory; the refresh
 * token is an httpOnly cookie the browser sends to /api/auth, so a reload restores the session via `restore()`.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly http = inject(HttpClient);

  readonly accessToken = signal<string | null>(null);
  readonly session = signal<SessionInfo | null>(null);
  readonly signedIn = computed(() => this.session() !== null);

  private restoring?: Promise<boolean>;
  private refreshing?: Promise<boolean>;

  async login(credentials: LoginRequest): Promise<LoginResult> {
    try {
      const t = await firstValueFrom(
        this.http.post<AuthTokens>('/api/auth/login', credentials, {
          withCredentials: true,
        }),
      );
      this.accessToken.set(t.accessToken);
      await this.loadSession();
      this.restoring = Promise.resolve(true);
      return 'ok';
    } catch (err) {
      this.clear();
      if (
        err instanceof HttpErrorResponse &&
        (err.status === 401 || err.status === 400)
      )
        return 'invalid';
      if (err instanceof HttpErrorResponse && err.status === 429)
        return 'throttled';
      return 'offline';
    }
  }

  /** Restores the session from the refresh cookie once per page load. Resolves false when signed out. */
  restore(): Promise<boolean> {
    this.restoring ??= this.refresh().then(async (ok) => {
      if (!ok) return false;
      try {
        await this.loadSession();
        return true;
      } catch {
        this.clear();
        return false;
      }
    });
    return this.restoring;
  }

  /** Swaps the refresh cookie for a new access token. Concurrent callers share one request. */
  refresh(): Promise<boolean> {
    this.refreshing ??= firstValueFrom(
      this.http.post<AuthTokens>('/api/auth/refresh', null, {
        withCredentials: true,
      }),
    )
      .then((t) => {
        this.accessToken.set(t.accessToken);
        return true;
      })
      .catch(() => {
        this.accessToken.set(null);
        return false;
      })
      .finally(() => (this.refreshing = undefined));
    return this.refreshing;
  }

  /** Ends the session and reloads, so no store keeps the previous user's data in memory. */
  async logout(): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post('/api/auth/logout', null, { withCredentials: true }),
      );
    } finally {
      this.clear();
      location.assign('/login');
    }
  }

  /** The session can't be renewed (refresh token expired or revoked): send the user to sign in again. */
  expire(): void {
    this.clear();
    location.assign(
      '/login?expired=1&returnUrl=' +
        encodeURIComponent(location.pathname + location.search),
    );
  }

  private async loadSession(): Promise<void> {
    this.session.set(
      await firstValueFrom(this.http.get<SessionInfo>('/api/me')),
    );
  }

  private clear(): void {
    this.accessToken.set(null);
    this.session.set(null);
    this.restoring = undefined;
  }
}
