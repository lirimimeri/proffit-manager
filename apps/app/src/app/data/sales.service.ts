import { Injectable, signal } from '@angular/core';
import { SALES_UPLOADS } from './seed';

export interface SalesUpload {
  date: string;
  meta: string;
  by: string;
}

/** History of POS reports imported into stock. */
@Injectable({ providedIn: 'root' })
export class SalesService {
  readonly uploads = signal<SalesUpload[]>(SALES_UPLOADS);

  record(upload: SalesUpload) {
    this.uploads.update((u) => [upload, ...u.filter((x) => x.date !== upload.date)]);
  }
}
