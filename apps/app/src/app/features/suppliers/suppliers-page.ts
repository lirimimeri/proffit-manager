import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { eurInt, initials, signedPct } from '@pm/models';
import { Avatar, ChipOption, EurPipe, FilterChips, PageHeader, Pill, Sparkline, StatTile, ToastService, UiTone } from '@pm/ui';
import { PurchasingStore } from '../../data/purchasing.store';
import { SessionStore } from '../../data/session.store';
import { RESTAURANT, SUPPLIERS } from '../../data/seed';
import { changeTone, priceHistory } from '../shared/price-trend';
import { openOrderDialog } from './order-dialog';
import type { Supplier, SupplierDeliveryStatus } from '@pm/models';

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
  private readonly session = inject(SessionStore);
  private readonly purchasing = inject(PurchasingStore);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);

  /** `?s=` from the URL selects a supplier. */
  readonly s = input<string>();

  protected readonly filter = signal<Filter>('all');
  protected readonly filters: ChipOption<Filter>[] = [
    { value: 'all', label: 'Të gjithë' },
    { value: 'alert', label: 'Kërkojnë vëmendje' },
    { value: 'ok', label: 'Në rregull' },
  ];
  private readonly selectedId = signal(SUPPLIERS[0].id);

  constructor() {
    effect(() => {
      const id = this.s();
      if (id && SUPPLIERS.some((x) => x.id === id)) {
        this.filter.set('all');
        this.selectedId.set(id);
      }
    });
  }

  protected readonly summary = computed(() => `${SUPPLIERS.length} furnitorë · ${RESTAURANT} · ${this.session.location().label}`);

  protected readonly stats = (() => {
    const spend = SUPPLIERS.reduce((a, p) => a + p.spend30d, 0);
    const onTime = Math.round(SUPPLIERS.reduce((a, p) => a + p.onTimePct * p.spend30d, 0) / spend);
    return [
      { label: 'Furnitorë aktivë', value: String(SUPPLIERS.length), note: SUPPLIERS.filter((p) => p.alert).length + ' kërkojnë vëmendje', tone: 'warn' as UiTone },
      { label: 'Shpenzimi · 30 ditë', value: eurInt(spend), note: '+4,8 % ndaj muajit të kaluar', tone: 'neutral' as UiTone },
      { label: 'Dorëzime në kohë', value: onTime + '%', note: 'E ponderuar sipas shpenzimit', tone: 'neutral' as UiTone },
      { label: 'Rritje çmimi ≥ 10%', value: '1', note: 'Premio · vaj ulliri', tone: 'crit' as UiTone },
    ];
  })();

  protected readonly visible = computed(() =>
    SUPPLIERS.map((s, index) => ({ s, index })).filter(({ s }) => this.filter() === 'all' || (this.filter() === 'alert' ? !!s.alert : !s.alert)),
  );

  protected readonly selected = computed(() => {
    const vis = this.visible();
    return vis.find((v) => v.s.id === this.selectedId()) ?? vis[0] ?? { s: SUPPLIERS[0], index: 0 };
  });

  protected readonly detail = computed(() => {
    const { s, index } = this.selected();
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
      deliveries: this.purchasing.deliveriesOf(s.id).map((d) => ({ ...d, label: DELIVERY_STATUS[d.status][0], tone: DELIVERY_STATUS[d.status][1] })),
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
    const s = this.selected().s;
    this.toast.show(`Po telefonohet ${s.contact} (${s.name})`);
  }

  protected order() {
    openOrderDialog(this.dialog, { supplierId: this.selected().s.id });
  }
}
