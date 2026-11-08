import { Component, Injector, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { eurInt, initials, signedPct } from '@pm/models';
import { Avatar, ChipOption, EurPipe, FilterChips, PageHeader, Pill, Sparkline, StatTile, ToastService, UiTone } from '@pm/ui';
import { PurchasingService } from '../../data/purchasing.service';
import { SessionService } from '../../core/session.service';
import { changeTone, priceHistory } from '../shared/price-trend';
import { openOrderDialog } from './order-dialog';
import type { Supplier, SupplierDeliveryStatus } from '@pm/models';
import { SuppliersService } from './suppliers.service';

type Filter = 'all' | 'alert' | 'ok';

const DELIVERY_STATUS: Record<SupplierDeliveryStatus, [string, UiTone]> = {
  ok: ['Në kohë', 'accent'],
  late: ['Me vonesë', 'warn'],
  pending: ['Në rrugë', 'neutral'],
  sent: ['Porositur', 'strong'],
};

@Component({
  selector: 'pm-suppliers-page',
  imports: [RouterLink, MatButtonModule, Avatar, EurPipe, FilterChips, PageHeader, Pill, Sparkline, StatTile],
  templateUrl: './suppliers-page.html',
  styleUrl: './suppliers-page.scss',
})
export default class SuppliersPage {
  private readonly session = inject(SessionService);
  private readonly purchasing = inject(PurchasingService);
  private readonly supplierService = inject(SuppliersService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly toast = inject(ToastService);

  /** `?s=` from the URL selects a supplier. */
  readonly s = input<string>();

  protected readonly filter = signal<Filter>('all');
  protected readonly filters: ChipOption<Filter>[] = [
    { value: 'all', label: 'Të gjithë' },
    { value: 'alert', label: 'Kërkojnë vëmendje' },
    { value: 'ok', label: 'Në rregull' },
  ];
  private readonly selectedId = signal(this.supplierService.suppliers[0]?.id ?? '');

  constructor() {
    effect(() => {
      const id = this.s();
      if (id && this.supplierService.suppliers.some((x) => x.id === id)) {
        this.filter.set('all');
        this.selectedId.set(id);
      }
    });
  }

  protected readonly summary = computed(() => `${this.supplierService.suppliers.length} furnitorë · ${this.session.place()}`);

  protected readonly stats = (() => {
    const all = this.supplierService.suppliers;
    const spend = all.reduce((a, p) => a + p.spend30d, 0);
    const onTime = spend ? Math.round(all.reduce((a, p) => a + p.onTimePct * p.spend30d, 0) / spend) + '%' : '–';
    const rises = all.flatMap((s) => s.items.filter((i) => i.changePct >= 10).map((i) => `${s.name} · ${i.name.split(',')[0].toLowerCase()}`));
    return [
      { label: 'Furnitorë aktivë', value: String(all.length), note: all.filter((p) => p.alert).length + ' kërkojnë vëmendje', tone: 'warn' as UiTone },
      { label: 'Shpenzimi · 30 ditë', value: eurInt(spend), note: all.length ? '+4,8 % ndaj muajit të kaluar' : '', tone: 'neutral' as UiTone },
      { label: 'Dorëzime në kohë', value: onTime, note: 'E ponderuar sipas shpenzimit', tone: 'neutral' as UiTone },
      { label: 'Rritje çmimi ≥ 10%', value: String(rises.length), note: rises[0] ?? 'Asnjë', tone: (rises.length ? 'crit' : 'neutral') as UiTone },
    ];
  })();

  protected readonly visible = computed(() =>
    this.supplierService.suppliers.map((s, index) => ({ s, index })).filter(({ s }) => this.filter() === 'all' || (this.filter() === 'alert' ? !!s.alert : !s.alert)),
  );

  protected readonly selected = computed(() => {
    const vis = this.visible();
    const first = this.supplierService.suppliers[0];
    return vis.find((v) => v.s.id === this.selectedId()) ?? vis[0] ?? (first ? { s: first, index: 0 } : null);
  });

  /** Null when the organization has no suppliers yet. */
  protected readonly detail = computed(() => {
    const sel = this.selected();
    if (!sel) return null;
    const { s, index } = sel;
    const avg = s.items.reduce((a, i) => a + i.changePct, 0) / s.items.length;
    return {
      s,
      index,
      initials: initials(s.name),
      alert: s.alert ? s.alert.text + (s.alert.linksToImpact ? ' Prek 9 artikuj të menusë.' : '') : '',
      alertTone: (s.alert?.level === 'crit' ? 'crit' : 'warn') as UiTone,
      facts: [
        ['Kontakti', s.contact], ['Telefoni', s.phone], ['Pagesa', s.paymentTerms], ['Dorëzimet', s.deliveryDays],
        ['Shpenzimi 30 ditë', eurInt(s.spend30d)], ['Në kohë', s.onTimePct + '%'], ['Ndryshimi mesatar', signedPct(Math.round(avg * 10) / 10)],
      ],
      items: s.items.map((it, j) => ({ ...it, change: signedPct(it.changePct), tone: changeTone(it.changePct), history: priceHistory(it.changePct, j) })),
      deliveries: this.purchasing.deliveriesOf(s).map((d) => ({ ...d, label: DELIVERY_STATUS[d.status][0], tone: DELIVERY_STATUS[d.status][1] })),
    };
  });

  protected status(s: Supplier): [string, UiTone] {
    if (!s.alert) return ['Në rregull', 'accent'];
    return s.alert.level === 'crit' ? ['Alarm çmimi', 'crit'] : ['Vonesa', 'warn'];
  }

  protected initialsOf = initials;
  protected eurInt = eurInt;

  protected select(id: string) {
    this.selectedId.set(id);
  }

  protected contact() {
    const s = this.selected()?.s;
    if (!s) return;
    this.toast.show(`Po telefonohet ${s.contact} (${s.name})`);
  }

  protected order() {
    const s = this.selected()?.s;
    if (s) openOrderDialog(this.dialog, this.injector, { supplierId: s.id });
  }
}
