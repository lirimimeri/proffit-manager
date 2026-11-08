import { Component, Injector, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { eur, initials, orderTotal, signedPct } from '@pm/models';
import { Avatar, FilterChips, Pill, QtyStepper, ToastService } from '@pm/ui';
import { PurchasingService } from '../deliveries/purchasing.service';
import { SessionService } from '../../core/session.service';
import { ORDER_DATES } from '../../data/seed';
import { SuppliersService } from './suppliers.service';

export interface OrderDialogData {
  supplierId: string;
  note?: string;
}

/**
 * Opens the order form with suggested quantities for the supplier's items. `injector` is the opening screen's,
 * so the dialog sees the `SuppliersService` and `PurchasingService` that route provides.
 */
export function openOrderDialog(dialog: MatDialog, injector: Injector, data: OrderDialogData) {
  return dialog.open(OrderDialog, { data, injector, width: '720px', maxWidth: 'calc(100vw - 32px)', maxHeight: 'calc(100vh - 32px)', autoFocus: false });
}

@Component({
  selector: 'pm-order-dialog',
  imports: [MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, Avatar, FilterChips, Pill, QtyStepper],
  templateUrl: './order-dialog.html',
  styleUrl: './order-dialog.scss',
})
export class OrderDialog {
  private readonly data = inject<OrderDialogData>(MAT_DIALOG_DATA);
  private readonly purchasing = inject(PurchasingService);
  private readonly supplierService = inject(SuppliersService);
  private readonly toast = inject(ToastService);
  protected readonly session = inject(SessionService);

  protected readonly supplierIndex = this.supplierService.suppliers.findIndex((s) => s.id === this.data.supplierId);
  protected readonly supplier = this.supplierService.suppliers[this.supplierIndex];
  protected readonly initials = initials(this.supplier.name);
  protected readonly dates = ORDER_DATES.map((d) => ({ value: d.id, label: d.label }));
  protected readonly date = signal(ORDER_DATES[0].id);
  protected readonly note = signal(this.data.note ?? '');
  protected readonly qty = signal(
    this.supplier.items.map((it, j) => (/pule/i.test(it.name) ? 20 : it.unit === 'copë' ? 200 : ([10, 6, 4, 3][j] ?? 2))),
  );
  protected readonly done = signal<{ ref: string; total: string; count: string; date: string } | null>(null);

  protected readonly lines = computed(() =>
    this.supplier.items.map((it, j) => ({ ...it, qty: this.qty()[j], step: it.unit === 'copë' ? 50 : 1, flag: it.changePct >= 10 ? signedPct(it.changePct) + ' këtë javë' : '' })),
  );
  protected readonly total = computed(() => this.lines().reduce((a, l) => a + l.unitPrice * l.qty, 0));
  protected readonly count = computed(() => {
    const n = this.lines().filter((l) => l.qty).length;
    return n + (n === 1 ? ' artikull' : ' artikuj');
  });

  protected readonly eur = eur;

  protected setQty(j: number, v: number) {
    this.qty.update((q) => q.map((x, k) => (k === j ? v : x)));
  }

  protected submit() {
    if (!this.total()) return;
    const lines = this.lines()
      .filter((l) => l.qty)
      .map((l) => ({ name: l.name, orderedQty: l.qty }));
    const count = this.count();
    const date = ORDER_DATES.find((d) => d.id === this.date())!;
    this.purchasing.create({ supplierId: this.supplier.id, date: date.id + ' Tet', note: this.note(), lines }).subscribe({
      next: (o) => this.done.set({ ref: o.ref, total: eur(orderTotal(o)), count, date: date.long }),
      error: () => this.toast.show('Porosia nuk u dërgua. Provo përsëri.'),
    });
  }
}
