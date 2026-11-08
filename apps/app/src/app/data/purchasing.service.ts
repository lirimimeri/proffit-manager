import { Injectable, inject, signal } from '@angular/core';
import type { PoLine, PurchaseOrder, Supplier, SupplierDelivery } from '@pm/models';
import { qty as fmtQty } from '@pm/models';
import { StockService } from './stock.service';
import { PURCHASE_ORDERS, STOCK, stockKeyFor } from './seed';

export interface ReceivedLine {
  receivedQty: number;
  invoicePrice: number;
  damaged: boolean;
}

export const isOpenOrder = (p: PurchaseOrder) => p.status === 'sent' || p.status === 'today';

/** What the supplier billed: received quantities at invoice prices (ordered values while still open). */
export const orderTotal = (p: PurchaseOrder) =>
  p.lines.reduce((a, l) => a + (l.receivedQty ?? l.orderedQty) * (l.invoicePrice ?? l.unitPrice), 0);

/** Purchase orders: creating them, and receiving goods against them. */
@Injectable({ providedIn: 'root' })
export class PurchasingService {
  private readonly stock = inject(StockService);

  readonly orders = signal<PurchaseOrder[]>(PURCHASE_ORDERS);
  /** Orders placed this session, shown under each supplier's recent deliveries. */
  readonly sentBySupplier = signal<Record<string, SupplierDelivery[]>>({});
  private seq = 0;

  /** Orders placed this session first, then the supplier's recent deliveries. */
  deliveriesOf(supplier: Supplier): SupplierDelivery[] {
    return [...(this.sentBySupplier()[supplier.id] ?? []), ...supplier.deliveries];
  }

  create(supplierId: string, dateId: string, lines: PoLine[], note: string): { ref: string; total: number } {
    const ref = 'P-' + (1042 + this.seq++);
    const total = lines.reduce((a, l) => a + l.orderedQty * l.unitPrice, 0);
    const date = dateId + ' Tet';
    this.orders.update((os) => [{ ref, supplierId, date, status: 'sent', note, lines }, ...os]);
    this.sentBySupplier.update((m) => ({ ...m, [supplierId]: [{ date, ref, amount: total, status: 'sent' }, ...(m[supplierId] ?? [])] }));
    return { ref, total };
  }

  /** Confirms a delivery: adds good units to stock and records shortages and invoice prices. */
  receive(ref: string, received: ReceivedLine[], receivedBy: string, invoicePhoto: string | null) {
    const order = this.orders().find((o) => o.ref === ref);
    if (!order) return;
    const hasIssue = order.lines.some((l, i) => received[i].receivedQty < l.orderedQty || received[i].damaged);
    const added: string[] = [];
    const lines = order.lines.map((l, i) => {
      const r = received[i];
      const good = r.damaged ? 0 : r.receivedQty;
      const key = stockKeyFor(l.name);
      if (key && good) {
        this.stock.add(key, good);
        added.push('+' + fmtQty(good, l.unit) + ' ' + (STOCK.find((s) => s.key === key)?.name.toLowerCase() ?? l.name));
      }
      return { ...l, receivedQty: good, invoicePrice: r.invoicePrice };
    });
    const receiveMessage =
      'Marrë sot nga ' + receivedBy + (invoicePhoto ? ' · fatura e bashkangjitur' : '') + '. Stoku u rrit: ' + (added.join(', ') || 'asnjë përbërës i ndjekur') + '.';

    this.orders.update((os) =>
      os.map((o) =>
        o.ref === ref
          ? { ...o, status: hasIssue ? 'short' : 'ok', date: '13 Tet', lines, receiveMessage, note: hasIssue ? 'Mungesa ose dëme të shënuara gjatë marrjes' : o.note }
          : o,
      ),
    );
    this.sentBySupplier.update((m) =>
      Object.fromEntries(Object.entries(m).map(([k, ds]) => [k, ds.map((d) => (d.ref === ref ? { ...d, status: hasIssue ? 'late' : 'ok' } : d))])),
    );
  }
}
