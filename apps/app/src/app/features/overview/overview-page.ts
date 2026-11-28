import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { Router, RouterLink } from '@angular/router';
import { Alert, eurInt, pct, pp } from '@pm/models';
import { AlertCard, EurIntPipe, PageHeader, PctPipe, PpPipe, StatTile, ToastService, UiTone } from '@pm/ui';
import { MenuService } from '../menus/menu.service';
import { AlertsService } from './alerts.service';
import { SessionService } from '../../core/session.service';
import { FOOD_COST_SERIES, TODAY } from '../../data/seed';

type Range = 7 | 30 | 90;

const RANGE: Record<Range, { cmp: string; inventory: string; foodCost: string; ingredients: string }> = {
  7: { cmp: 'ndaj 7 ditëve të mëparshme', inventory: '+1,2 %', foodCost: '+0,5 pp', ingredients: '+1,9 %' },
  30: { cmp: 'ndaj 30 ditëve të mëparshme', inventory: '+3,1 %', foodCost: '+0,6 pp', ingredients: '+2,4 %' },
  90: { cmp: 'ndaj 90 ditëve të mëparshme', inventory: '+6,4 %', foodCost: '+0,9 pp', ingredients: '+4,1 %' },
};

interface Kpi {
  label: string;
  value: string;
  delta: string;
  tone: UiTone;
  note: string;
  spark?: number[];
  tip: string;
}

/** "Qendra e kontrollit": what needs attention today and the headline numbers. */
@Component({
  selector: 'pm-overview-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatButtonToggleModule, AlertCard, PageHeader, StatTile, EurIntPipe, PctPipe, PpPipe],
  templateUrl: './overview-page.html',
  styleUrl: './overview-page.scss',
})
export default class OverviewPage {
  protected readonly session = inject(SessionService);
  protected readonly alerts = inject(AlertsService);
  protected readonly menu = inject(MenuService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly range = signal<Range>(30);
  protected readonly ranges: Range[] = [7, 30, 90];

  protected readonly attention = computed(() => this.alerts.all().slice(0, 4));
  protected readonly attentionSummary = computed(() => {
    const all = this.alerts.all();
    if (!all.length) return 'Lëvizje çmimi 10% ose më shumë shfaqen këtu';
    const crit = this.alerts.critCount();
    const warn = all.filter((a) => a.severity === 'warn').length;
    const info = all.length - crit - warn;
    return [crit && `${crit} kritike`, warn && `${warn} ${warn === 1 ? 'paralajmërim' : 'paralajmërime'}`, info && `${info} info`, 'renditur sipas ndikimit']
      .filter(Boolean)
      .join(' · ');
  });

  private readonly foodCost = computed(() => FOOD_COST_SERIES.slice(90 - this.range()));

  protected readonly kpis = computed<Kpi[]>(() => {
    const r = RANGE[this.range()];
    const loc = this.session.location();
    const items = this.menu.items;
    const affected = this.menu.affected;
    const avgNew = items.length ? items.reduce((a, i) => a + i.newMargin, 0) / items.length : null;
    const avgOld = items.length ? items.reduce((a, i) => a + i.oldMargin, 0) / items.length : null;
    const fc = this.foodCost();
    const step = Math.max(1, Math.floor(fc.length / 12));
    return [
      { label: 'Vlera e inventarit', value: eurInt(loc.inventoryValue), delta: r.inventory, tone: 'neutral', note: r.cmp,
        spark: [17.1, 17.4, 17.2, 17.9, 18.0, 17.8, 18.4], tip: 'Stoku në dispozicion me koston mesatare të ponderuar të blerjes' },
      { label: 'Kosto e ushqimit', value: pct(FOOD_COST_SERIES[89] / 100), delta: r.foodCost, tone: 'warn', note: r.cmp + ' · objektivi 30%',
        spark: [...fc.filter((_, i) => i % step === 0), FOOD_COST_SERIES[89]], tip: 'Kosto e përbërësve ÷ të ardhurat e menusë, sipas recetave' },
      { label: 'Marzhi bruto mesatar', value: avgNew === null ? '–' : pct(avgNew), delta: avgNew === null || avgOld === null ? 'Menuja pa pjata' : pp(avgNew - avgOld),
        tone: avgNew === null ? 'neutral' : 'crit', note: 'Që nga ndryshimi i çmimit më 12 tetor',
        spark: avgNew === null ? undefined : [70.9, 71.0, 70.8, 71.1, 70.9, 71.0, avgNew * 100], tip: '(Çmimi − kostoja e përbërësve) ÷ çmimi, mesatarja e menusë. Pa punën dhe shpenzimet e përgjithshme.' },
      { label: 'Ndryshimi i kostos së përbërësve', value: r.ingredients, delta: 'Shportë me 42 përbërës', tone: 'warn', note: r.cmp,
        spark: [100, 100.4, 100.6, 101.1, 101.3, 101.6, 102.4], tip: 'Ndryshimi i ponderuar i çmimeve të fundit të blerjes' },
      { label: 'Përbërës me stok të ulët', value: String(loc.lowStockCount), delta: '1 kritik', tone: 'crit', note: 'Nën pragun minimal',
        spark: [2, 1, 3, 2, 2, 3, loc.lowStockCount], tip: 'Përbërës nën nivelin minimal të stokut' },
      { label: 'Artikuj të prekur nga rritjet', value: String(affected.length), delta: 'nga ' + items.length + ' artikuj menuje', tone: 'warn', note: 'Lëvizje çmimi ≥ 10%',
        spark: [0, 0, 2, 2, 2, 2, affected.length], tip: 'Artikuj, receta e të cilëve përdor një përbërës që u rrit 10% ose më shumë' },
    ];
  });

  /** Food cost % line, drawn in a 600×180 box between 27,5 % and 31,5 %. */
  protected readonly chart = computed(() => {
    const series = this.foodCost();
    const n = series.length;
    const y = (v: number) => 180 - ((v - 27.5) / 4) * 180;
    const path = series.map((v, i) => (i ? 'L' : 'M') + ((i * 600) / (n - 1)).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
    const day = (back: number) => new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - back);
    return {
      path,
      area: path + ' L600 180 L0 180 Z',
      targetY: y(30),
      markX: ((n - 2) * 600) / (n - 1),
      last: FOOD_COST_SERIES[89] / 100,
      start: day(n - 1),
      end: day(0),
    };
  });

  protected readonly grossProfitBars = computed(() => {
    const rows = this.menu.items
      .map((i) => ({ name: i.name, value: (i.price - i.newCost) * i.soldPerMonth }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
    return rows.map((r) => ({ ...r, width: (r.value / (rows[0].value || 1)) * 100 }));
  });

  protected readonly priceChanges = [
    { name: 'Vaj ulliri, ekstra i virgjër', supplier: 'Premio', prev: '8,00 €/L', now: '9,20 €/L', change: '+15,0 % · alarm', tone: 'crit', impact: true },
    { name: 'Gjoks pule', supplier: 'Savory Meat', prev: '7,30 €/kg', now: '7,60 €/kg', change: '+4,1 %', tone: 'warn' },
    { name: 'Djathë feta, DOP', supplier: 'Kosmonte', prev: '9,50 €/kg', now: '9,80 €/kg', change: '+3,2 %', tone: 'neutral' },
    { name: 'Miell, tip 00', supplier: 'Premio', prev: '1,10 €/kg', now: '1,10 €/kg', change: '0,0 %', tone: 'neutral' },
    { name: 'Limonë', supplier: 'Elkos', prev: '2,40 €/kg', now: '2,20 €/kg', change: '-8,3 %', tone: 'accent' },
  ];

  protected readonly declines = [...this.menu.affected].sort((a, b) => a.marginDelta - b.marginDelta).slice(0, 4);

  protected openAlert(a: Alert) {
    if (a.link) this.router.navigate([a.link.path], { queryParams: a.link.query });
    else if (a.pendingMessage) this.toast.show(a.pendingMessage);
  }

  protected openPriceChange(impact?: boolean) {
    if (impact) this.router.navigateByUrl('/impact');
    else this.toast.show('Detajet e përbërësit nuk përfshihen në këtë fazë.');
  }

  protected soon(what: string) {
    this.toast.show(what + ' nuk përfshihet në këtë fazë.');
  }

}
