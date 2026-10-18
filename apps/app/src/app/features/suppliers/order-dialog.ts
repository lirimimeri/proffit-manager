import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { eur, initials, signedPct } from '@pm/models';
import { Avatar, FilterChips, Pill, QtyStepper } from '@pm/ui';
import { PurchasingStore } from '../../data/purchasing.store';
import { SessionStore } from '../../data/session.store';
import { ORDER_DATES, SUPPLIERS } from '../../data/seed';

export interface OrderDialogData {
  supplierId: string;
  note?: string;
}

/** Opens the order form with suggested quantities for the supplier's items. */
export function openOrderDialog(dialog: MatDialog, data: OrderDialogData) {
  return dialog.open(OrderDialog, { data, width: '720px', maxWidth: 'calc(100vw - 32px)', maxHeight: 'calc(100vh - 32px)', autoFocus: false });
}

@Component({
  selector: 'pm-order-dialog',
  imports: [MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, Avatar, FilterChips, Pill, QtyStepper],
  templateUrl: './order-dialog.html',
  styleUrl: './order-dialog.scss',
})
export class OrderDialog {
  private readonly data = inject<OrderDialogData>(MAT_DIALOG_DATA);
  private readonly purchasing = inject(PurchasingStore);
  protected readonly session = inject(SessionStore);

  protected readonly supplierIndex = SUPPLIERS.findIndex((s) => s.id === this.data.supplierId);
  protected readonly supplier = SUPPLIERS[this.supplierIndex];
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
      .map((l) => ({ name: l.name, unit: l.unit, orderedQty: l.qty, unitPrice: l.unitPrice }));
    const { ref, total } = this.purchasing.create(this.supplier.id, this.date(), lines, this.note());
    this.done.set({ ref, total: eur(total), count: this.count(), date: ORDER_DATES.find((d) => d.id === this.date())!.long });
  }
}
