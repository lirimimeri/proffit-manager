import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import type { ReceivePurchaseOrderLine as ReceivedLine } from '@pm/contracts';
import { PoStatus, PurchaseOrder, Supplier, eur, eurInt, initials, isOpenOrder, orderTotal, parseDecimal, qty } from '@pm/models';
import { AVATAR_TINTS, Avatar, ChipOption, EurIntPipe, EurPipe, FilterChips, Meter, PageHeader, Pill, QtyPipe, QtyStepper, StatTile, ToastService, UiTone } from '@pm/ui';
import { StockService } from '../../data/stock.service';
import { stockKeyFor } from '../../data/seed';
import { PurchasingService } from './purchasing.service';
import { SessionService } from '../../core/session.service';
import { SuppliersService } from '../suppliers/suppliers.service';

type Filter = 'open' | 'done' | 'all';

const STATUS: Record<PoStatus, [string, UiTone]> = {
  sent: ['Porositur', 'strong'],
  today: ['Pritet sot', 'warn'],
  ok: ['Marrë', 'accent'],
  short: ['Me mungesë', 'crit'],
};

interface LineTag {
  text: string;
  tone: UiTone;
}

/** Shortages, invoice price changes and damage spotted while receiving. */
function lineTags(ordered: number, received: number, orderedPrice: number, invoicePrice: number, damaged: boolean): LineTag[] {
  const tags: LineTag[] = [];
  if (received < ordered) tags.push({ text: 'Mungon ' + qty(ordered - received), tone: 'crit' });
  if (Math.abs(invoicePrice - orderedPrice) > 0.004) {
    const d = ((invoicePrice - orderedPrice) / orderedPrice) * 100;
    tags.push({
      text: 'Çmimi ' + (d > 0 ? '+' : '-') + Math.abs(d).toFixed(1).replace('.', ',') + ' %',
      tone: d >= 10 ? 'crit' : d > 0 ? 'warn' : 'accent',
    });
  }
  if (damaged) tags.push({ text: 'I dëmtuar', tone: 'crit' });
  return tags;
}

/** Purchase orders to suppliers and goods receiving. Every confirmed delivery adds stock and updates prices. */
@Component({
  selector: 'pm-deliveries-page',
  imports: [MatButtonModule, MatCheckboxModule, Avatar, EurIntPipe, EurPipe, FilterChips, Meter, PageHeader, Pill, QtyPipe, QtyStepper, StatTile],
  templateUrl: './deliveries-page.html',
  styleUrl: './deliveries-page.scss',
})
export default class DeliveriesPage {
  protected readonly purchasing = inject(PurchasingService);
  private readonly supplierService = inject(SuppliersService);
  private readonly session = inject(SessionService);
  private readonly stock = inject(StockService);
  private readonly toast = inject(ToastService);
  private readonly photoInput = viewChild<ElementRef<HTMLInputElement>>('photo');

  protected readonly filter = signal<Filter>('open');
  private readonly selectedRef = signal<string | null>(null);
  /** Lines being received for the selected order, or null when just viewing. */
  protected readonly receiving = signal<{ ref: string; lines: ReceivedLine[]; photo: string | null } | null>(null);

  /** Orders from the organization's own suppliers (purchase orders are still mock data until the deliveries slice). */
  protected readonly orders = computed(() => this.purchasing.orders().filter((p) => this.supplierService.supplier(p.supplierId)));

  protected readonly filters = computed<ChipOption<Filter>[]>(() => {
    const os = this.orders();
    const count = (f: Filter) => os.filter((p) => f === 'all' || (f === 'open' ? isOpenOrder(p) : !isOpenOrder(p))).length;
    return [
      { value: 'open', label: `Të hapura (${count('open')})` },
      { value: 'done', label: `Të marra (${count('done')})` },
      { value: 'all', label: `Të gjitha (${count('all')})` },
    ];
  });

  protected readonly visible = computed(() =>
    this.orders().filter((p) => this.filter() === 'all' || (this.filter() === 'open' ? isOpenOrder(p) : !isOpenOrder(p))),
  );

  /** Null when there are no orders at all. */
  protected readonly selected = computed<PurchaseOrder | null>(() => {
    const vis = this.visible();
    return vis.find((p) => p.ref === this.selectedRef()) ?? vis[0] ?? this.orders()[0] ?? null;
  });

  private readonly delivered = computed(() => this.orders().filter((p) => !isOpenOrder(p)));

  protected readonly stats = computed(() => {
    const os = this.orders();
    const today = os.filter((p) => p.status === 'today');
    const open = os.filter(isOpenOrder);
    const delivered = this.delivered();
    return [
      { label: 'Pritet sot', value: String(today.length), note: today.map((p) => this.supplierOf(p).name).join(', ') || 'Asnjë dorëzim', tone: 'warn' as UiTone },
      { label: 'Porosi të hapura', value: eurInt(open.reduce((a, p) => a + orderTotal(p), 0)), note: open.length + ' porosi në pritje', tone: 'text' as UiTone },
      { label: 'Blerjet e marra · tetor', value: eurInt(delivered.reduce((a, p) => a + orderTotal(p), 0)), note: delivered.length + ' dorëzime', tone: 'text' as UiTone },
      { label: 'Dorëzime me problem', value: String(delivered.filter((p) => p.status === 'short').length), note: 'Mungesa, vonesa ose dëme', tone: 'crit' as UiTone },
    ];
  });

  protected readonly bySupplier = computed(() => {
    const rows = this.supplierService.suppliers.map((s, i) => ({
      name: s.name,
      index: i,
      value: this.delivered().filter((p) => p.supplierId === s.id).reduce((a, p) => a + orderTotal(p), 0),
    })).sort((a, b) => b.value - a.value);
    const max = rows[0]?.value || 1;
    return rows.map((r) => ({ ...r, share: r.value / max }));
  });
  protected readonly monthTotal = computed(() => {
    const d = this.delivered();
    return `${eurInt(d.reduce((a, p) => a + orderTotal(p), 0))} nga ${d.length} dorëzime`;
  });
  protected readonly tints = AVATAR_TINTS;

  // ---- detail -----------------------------------------------------------------

  protected readonly detail = computed(() => {
    const p = this.selected();
    if (!p) return null;
    const s = this.supplierOf(p);
    const rc = this.receiving()?.ref === p.ref ? this.receiving() : null;
    const open = isOpenOrder(p);
    const [label, tone] = rc ? (['Duke u marrë', 'strong'] as [string, UiTone]) : STATUS[p.status];

    let notices: string[] = [];
    let noticeTone: UiTone = 'warn';
    if (rc) {
      const changed = p.lines.filter((l, j) => lineTags(l.orderedQty, rc.lines[j].receivedQty, l.unitPrice, rc.lines[j].invoicePrice, rc.lines[j].damaged).length).length;
      if (changed) notices = [`${changed} artikuj me ndryshime nga porosia. Kontrolloni para konfirmimit.`];
    } else if (!open) {
      for (const l of p.lines) {
        if (l.invoicePrice != null && (l.invoicePrice - l.unitPrice) / l.unitPrice >= 0.1) {
          const d = (((l.invoicePrice - l.unitPrice) / l.unitPrice) * 100).toFixed(1).replace('.', ',');
          notices.push(`${l.name}: çmimi u rrit ${d} % (${eur(l.unitPrice)} → ${eur(l.invoicePrice)}/${l.unit}). Kostot e recetave u përditësuan.`);
        }
      }
      if (p.status === 'short') notices.push(p.note || 'Dorëzim me mungesë.');
      if (p.receiveMessage) {
        notices = [p.receiveMessage, ...notices];
        noticeTone = p.status === 'short' || notices.length > 1 ? 'warn' : 'accent';
      }
    }

    return {
      p,
      s,
      index: this.supplierService.suppliers.indexOf(s),
      initials: initials(s.name),
      status: label,
      tone,
      open,
      rc,
      meta: `${open ? 'Dorëzimi i pritur ' : 'Marrë '}${p.date} · ${this.session.location().label} · ${s.contact} ${s.phone}`,
      notices,
      noticeTone,
      lines: p.lines.map((l, j) => {
        const got = l.receivedQty != null;
        return {
          ...l,
          price: l.invoicePrice ?? l.unitPrice,
          total: (l.receivedQty ?? l.orderedQty) * (l.invoicePrice ?? l.unitPrice),
          short: got && l.receivedQty! < l.orderedQty,
          tags: rc
            ? lineTags(l.orderedQty, rc.lines[j].receivedQty, l.unitPrice, rc.lines[j].invoicePrice, rc.lines[j].damaged)
            : got
              ? lineTags(l.orderedQty, l.receivedQty!, l.unitPrice, l.invoicePrice!, false)
              : [],
        };
      }),
      footer: open
        ? `Totali i porositur: ${eurInt(orderTotal(p))}` + (p.note ? ' · Shënim: ' + p.note : '')
        : `Totali i faturuar: ${eurInt(orderTotal(p))}` + (p.note ? ' · ' + p.note : ''),
    };
  });

  protected readonly invoice = computed(() => {
    const rc = this.receiving();
    const p = this.selected();
    if (!rc || !p || rc.ref !== p.ref) return null;
    const ordered = orderTotal(p);
    const total = p.lines.reduce((a, _, j) => a + (rc.lines[j].damaged ? 0 : rc.lines[j].receivedQty) * rc.lines[j].invoicePrice, 0);
    const d = total - ordered;
    return { total, label: `Totali për t'u paguar · porositur ${eurInt(ordered)}` + (Math.abs(d) >= 1 ? ` (${d > 0 ? '+' : '-'}${eurInt(Math.abs(d))})` : '') };
  });

  protected supplierOf(p: PurchaseOrder) {
    // `orders` only holds orders from the organization's suppliers, so the lookup always succeeds.
    return this.supplierService.supplier(p.supplierId) as Supplier;
  }

  protected supplierIndex(p: PurchaseOrder) {
    return this.supplierService.suppliers.findIndex((s) => s.id === p.supplierId);
  }

  protected statusOf(p: PurchaseOrder) {
    return STATUS[p.status];
  }

  protected initialsOf = initials;
  protected totalOf = orderTotal;

  protected select(ref: string) {
    this.selectedRef.set(ref);
  }

  protected startReceive() {
    const p = this.selected();
    if (!p) return;
    this.receiving.set({ ref: p.ref, photo: null, lines: p.lines.map((l) => ({ receivedQty: l.orderedQty, invoicePrice: l.unitPrice, damaged: false })) });
  }

  protected setLine(j: number, patch: Partial<ReceivedLine>) {
    this.receiving.update((rc) => rc && { ...rc, lines: rc.lines.map((l, k) => (k === j ? { ...l, ...patch } : l)) });
  }

  protected setInvoicePrice(j: number, text: string) {
    const v = parseDecimal(text);
    if (v > 0) this.setLine(j, { invoicePrice: v });
  }

  protected pickPhoto() {
    this.photoInput()?.nativeElement.click();
  }

  protected onPhoto(input: HTMLInputElement) {
    const f = input.files?.[0];
    if (f) this.receiving.update((rc) => rc && { ...rc, photo: f.name });
  }

  protected confirm() {
    const rc = this.receiving();
    if (!rc) return;
    this.purchasing.receive(rc.ref, { lines: rc.lines, ...(rc.photo && { invoicePhoto: rc.photo }) }).subscribe({
      next: (order) => {
        // Stock is still mock (root); it gets the good units from here until the stock slice.
        for (const l of order.lines) {
          const key = stockKeyFor(l.name);
          if (key && l.receivedQty) this.stock.add(key, l.receivedQty);
        }
        this.receiving.set(null);
        this.toast.show(rc.ref + ' u konfirmua · stoku u përditësua');
      },
      error: () => this.toast.show(rc.ref + ' nuk u konfirmua. Provo përsëri.'),
    });
  }

  protected price(v: number) {
    return v.toFixed(2).replace('.', ',');
  }
}
