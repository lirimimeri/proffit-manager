import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSliderModule } from '@angular/material/slider';
import { RouterLink } from '@angular/router';
import { eur, eurSigned, grossMargin, pct, pp, restorePrice, weightedAverageCost } from '@pm/models';
import { EurPipe, EurSignedPipe, Meter, PctPipe, StatTile, ToastService, UiTone } from '@pm/ui';
import { CostedItem, MenuService } from '../menus/menu.service';
import { OIL_LOTS, OIL_PRICE_NEW, OIL_PRICE_OLD } from '../../data/seed';

type Metric = 'margin' | 'cost' | 'fc';
type Sort = 'impact' | 'pp' | 'cost' | 'name';

const COLUMNS: Record<Metric, [string, string, string]> = {
  margin: ['Marzhi më parë', 'Marzhi i ri', 'Ndryshimi'],
  cost: ['Kosto më parë', 'Kosto e re', 'Shtesë / porcion'],
  fc: ['Kosto ushqimi më parë', 'Kosto ushqimi tani', 'Ndryshimi'],
};

const SORTERS: Record<Sort, (a: CostedItem, b: CostedItem) => number> = {
  impact: (a, b) => a.monthlyImpact - b.monthlyImpact,
  pp: (a, b) => a.marginDelta - b.marginDelta,
  cost: (a, b) => b.costDelta - a.costDelta,
  name: (a, b) => a.name.localeCompare(b.name),
};

/** Price impact engine: what the olive-oil rise does to every dish, plus a what-if price test. */
@Component({
  selector: 'pm-impact-page',
  imports: [
    RouterLink, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatSliderModule,
    EurPipe, EurSignedPipe, Meter, PctPipe, StatTile,
  ],
  templateUrl: './impact-page.html',
  styleUrl: './impact-page.scss',
})
export default class ImpactPage {
  private readonly menu = inject(MenuService);
  private readonly toast = inject(ToastService);

  /** `?item=` from the URL selects a dish. */
  readonly item = input<string>();

  protected readonly metric = signal<Metric>('margin');
  protected readonly sort = signal<Sort>('impact');
  protected readonly selectedId = signal('salad');
  /** Test prices typed per dish, kept while moving between dishes. */
  private readonly testPrices = signal<Record<string, number>>({});

  protected readonly metrics: { id: Metric; label: string }[] = [
    { id: 'margin', label: 'Ndryshimi i marzhit' },
    { id: 'cost', label: 'Rritja e kostos' },
    { id: 'fc', label: 'Kosto e ushqimit %' },
  ];
  protected readonly sorts: { id: Sort; label: string }[] = [
    { id: 'impact', label: 'Ndikimi më i madh mujor' },
    { id: 'pp', label: 'Rënia më e madhe e marzhit' },
    { id: 'cost', label: 'Rritja më e madhe e kostos' },
    { id: 'name', label: 'Emri' },
  ];

  protected readonly affected = this.menu.affected;
  protected readonly wac = weightedAverageCost(OIL_LOTS);
  protected readonly columns = computed(() => COLUMNS[this.metric()]);

  constructor() {
    effect(() => {
      const id = this.item();
      if (id && this.affected.some((i) => i.id === id)) this.selectedId.set(id);
    });
  }

  protected readonly stats = computed(() => {
    const a = this.affected;
    const deltas = a.map((i) => i.costDelta);
    const avgPP = a.length ? a.reduce((s, i) => s + i.marginDelta, 0) / a.length : null;
    const monthly = a.reduce((s, i) => s + i.monthlyImpact, 0);
    const stats: { label: string; value: string; note: string; tone: UiTone }[] = [
      { label: 'Çmimi i blerjes', value: eur(OIL_PRICE_OLD) + ' → ' + eur(OIL_PRICE_NEW), note: 'për litër · +' + eur(OIL_PRICE_NEW - OIL_PRICE_OLD), tone: 'text' },
      { label: 'Ndryshimi', value: '+15,0 %', note: 'Mbi pragun e alarmit 10%', tone: 'crit' },
      { label: 'Artikuj të prekur', value: String(a.length), note: 'nga ' + this.menu.items.length + ' në menu', tone: 'text' },
      { label: 'Kosto shtesë / porcion', value: a.length ? '+' + eur(Math.min(...deltas)) + ' – ' + eur(Math.max(...deltas)) : '–', note: 'varet nga ml e përdorur', tone: 'text' },
      { label: 'Ndryshimi mesatar i marzhit', value: avgPP === null ? '–' : pp(avgPP), note: 'për artikujt e prekur', tone: 'crit' },
      { label: 'Fitimi bruto mujor', value: eurSigned(monthly), note: 'Vlerësim · vëllimi i shtatorit', tone: 'crit' },
    ];
    return stats;
  });

  protected readonly rows = computed(() => {
    const metric = this.metric();
    const maxMonthly = Math.max(...this.affected.map((i) => -i.monthlyImpact));
    return [...this.affected].sort(SORTERS[this.sort()]).map((i) => ({
      item: i,
      values:
        metric === 'margin'
          ? [pct(i.oldMargin), pct(i.newMargin), pp(i.marginDelta)]
          : metric === 'cost'
            ? [eur(i.oldCost), eur(i.newCost), '+' + eur(i.costDelta)]
            : [pct(1 - i.oldMargin), pct(1 - i.newMargin), pp(i.oldMargin - i.newMargin)],
      share: -i.monthlyImpact / maxMonthly,
    }));
  });

  /** The picked dish, else the first affected one; null when no dish uses the ingredient. */
  protected readonly selected = computed<CostedItem | null>(
    () => this.affected.find((i) => i.id === this.selectedId()) ?? this.affected[0] ?? null,
  );

  protected readonly recipeLines = computed(() => {
    const s = this.selected();
    if (!s) return [];
    return [
      { name: `Vaj ulliri (${Math.round(s.oilLitres * 1000)} ml)`, before: s.oilLitres * OIL_PRICE_OLD, now: s.oilLitres * OIL_PRICE_NEW, changed: true },
      ...s.recipe.map((l) => ({ name: l.name, before: l.cost, now: l.cost, changed: false })),
    ];
  });

  // ---- what-if ------------------------------------------------------------

  protected readonly testPrice = computed(() => {
    const s = this.selected();
    return s ? (this.testPrices()[s.id] ?? s.price) : 0;
  });
  protected readonly whatIf = computed(() => {
    const s = this.selected();
    if (!s) return null;
    const p = this.testPrice();
    const margin = grossMargin(p, s.newCost);
    const delta = margin - s.newMargin;
    const tone: UiTone = delta > 0.0005 ? 'accent' : delta < -0.0005 ? 'crit' : 'text';
    return {
      s,
      margin,
      delta: Math.abs(delta) < 0.0005 ? 'Pa ndryshim' : pp(delta) + ' ndaj çmimit aktual',
      tone: 'tone-' + (tone === 'text' ? 'neutral' : tone),
      grossProfit: p - s.newCost,
      monthly: (p - s.price) * s.soldPerMonth,
      restore: restorePrice(s.newCost, s.oldMargin),
      min: Math.floor(s.price * 0.85 * 2) / 2,
      max: Math.ceil(s.price * 1.25 * 2) / 2,
    };
  });

  protected readonly inReview = computed(() => {
    const s = this.selected();
    return !!s && this.menu.priceReview().includes(s.id);
  });
  protected readonly reviewNote = computed(() => {
    const n = this.menu.priceReview().length;
    const base = 'Çmimet e menusë ndryshojnë vetëm kur ndryshon artikullin e menusë.';
    return n ? `${n} artikuj në rishikimin e çmimeve. ${base}` : base;
  });

  protected setTestPrice(value: number | string) {
    const id = this.selected()?.id;
    const p = typeof value === 'number' ? value : parseFloat(String(value).replace(',', '.'));
    if (id && isFinite(p) && p > 0) this.testPrices.update((t) => ({ ...t, [id]: Math.round(p * 100) / 100 }));
  }

  protected resetTestPrice() {
    const id = this.selected()?.id;
    if (!id) return;
    this.testPrices.update((t) => Object.fromEntries(Object.entries(t).filter(([k]) => k !== id)));
  }

  protected toggleReview() {
    const s = this.selected();
    if (!s) return;
    const added = this.menu.toggleReview(s.id);
    this.toast.show(
      added ? `${s.name} me ${eur(this.testPrice())} u shtua në rishikimin e çmimeve. Çmimi i menusë nuk ndryshoi.` : `${s.name} u hoq nga rishikimi i çmimeve`,
    );
  }
}
