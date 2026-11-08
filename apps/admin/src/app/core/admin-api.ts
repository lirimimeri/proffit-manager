import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  AddMemberRequest,
  AdminMember,
  AdminOrganizationDetail,
  AdminUser,
  CreateOrganizationRequest,
} from '@pm/contracts';
import type { Observable } from 'rxjs';

/** Mutations on `/api/admin`. Reads use `httpResource` in the pages. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  createOrganization(body: CreateOrganizationRequest): Observable<AdminOrganizationDetail> {
    return this.http.post<AdminOrganizationDetail>('/api/admin/organizations', body);
  }

  addMember(orgId: string, body: AddMemberRequest): Observable<AdminMember> {
    return this.http.post<AdminMember>(`/api/admin/organizations/${orgId}/members`, body);
  }

  setDisabled(userId: string, disabled: boolean): Observable<AdminUser> {
    return this.http.patch<AdminUser>(`/api/admin/users/${userId}`, { disabled });
  }
}

/** The API's message for a 400, or a generic one. */
export function apiError(err: unknown): string {
  const body = (err as { error?: { message?: unknown } } | null)?.error;
  const msg = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
  return typeof msg === 'string' && msg ? msg : 'Diçka shkoi keq. Provo përsëri.';
}
