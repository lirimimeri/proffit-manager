import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSliderModule } from '@angular/material/slider';
import { Router, RouterLink } from '@angular/router';
import { IngredientStatus, MenuClass, eur, eurInt, grossMargin, int, pct, priceForMargin, signedPct } from '@pm/models';
import { ChipOption, EurIntPipe, EurPipe, FilterChips, PageHeader, PctPipe, Pill, Sparkline, StatTile, ToastService, UiTone } from '@pm/ui';
import { EngineeredItem, MenuService } from './menu.service';
import { MENU_CATEGORIES, OIL_PRICE_NEW } from '../../data/seed';
import { changeTone, priceHistory } from '../shared/price-trend';
import { SuppliersService } from '../suppliers/suppliers.service';

export const MENU_CLASS: Record<MenuClass, { label: string; tone: UiTone; color: string }> = {
  star: { label: 'Yll', tone: 'accent', color: 'var(--color-accent-500)' },
  workhorse: { label: 'Kalë pune', tone: 'warn', color: 'var(--warn)' },
  puzzle: { label: 'Enigmë', tone: 'puzzle', color: 'var(--puzzle)' },
  dog: { label: 'Për rishikim', tone: 'crit', color: 'var(--crit)' },
};

const STOCK_STATUS: Record<IngredientStatus, [string, UiTone]> = {
  ok: ['Në rregull', 'accent'],
  low: ['I ulët', 'warn'],
  crit: ['Nën minimum', 'crit'],
  exp: ['Skadon për 2 ditë', 'warn'],
};

/** Margin bands: ≥72 % healthy, ≥66 % watch, below that needs action. */
function marginTone(m: number): UiTone {
  return m >= 0.72 ? 'accent' : m >= 0.66 ? 'warn' : 'crit';
}

type View = 'menu' | 'ing';
type IngFilter = 'all' | 'up' | 'stock';

/** Menu engineering (popularity × margin) and the ingredient price list. */
@Component({
  selector: 'pm-menus-page',
  imports: [
    RouterLink, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, MatSliderModule,
    EurIntPipe, EurPipe, FilterChips, PageHeader, PctPipe, Pill, Sparkline, StatTile,
  ],
  templateUrl: './menus-page.html',
  styleUrl: './menus-page.scss',
})
export default class MenusPage {
  protected readonly menu = inject(MenuService);
  private readonly supplierService = inject(SuppliersService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** `?dish=` from the URL selects a dish. */
  readonly dish = input<string>();

  protected readonly view = signal<View>('menu');
  protected readonly category = signal<string>('all');
  protected readonly selectedId = signal('chicken');
  /** Price on the "try another price" slider; null follows the current price. */
  protected readonly trialPrice = signal<number | null>(null);

  protected readonly classes = MENU_CLASS;
  protected readonly categoryChips: ChipOption[] = [{ value: 'all', label: 'Të gjitha' }, ...MENU_CATEGORIES.map((c) => ({ value: c, label: c }))];

  constructor() {
    effect(() => {
      const id = this.dish();
      if (id && this.menu.items.some((i) => i.id === id)) this.pick(id);
    });
  }

  protected readonly summary = `${this.menu.items.length} pjata · ${new Set(this.menu.items.map((i) => i.category)).size} kategori · kostot llogariten nga recetat me çmimet e fundit të furnitorëve`;

  protected readonly stats = computed(() => {
    const rows = this.menu.engineered();
    const gp = rows.reduce((a, i) => a + i.grossProfitMonthly, 0);
    const revenue = rows.reduce((a, i) => a + i.currentPrice * i.soldPerMonth, 0);
    const portions = rows.reduce((a, i) => a + i.soldPerMonth, 0);
    return [
      { label: 'Marzhi bruto mesatar', value: revenue ? pct(gp / revenue) : '–', note: 'I ponderuar sipas shitjeve', tone: 'text' as UiTone },
      { label: 'Fitimi bruto nga menuja · muaj', value: eurInt(gp), note: 'Nga ' + int(portions) + ' porcione', tone: 'text' as UiTone },
      { label: 'Pjata nën 66% marzh', value: String(rows.filter((i) => i.margin < 0.66).length), note: 'Kandidate për rritje çmimi ose recetë', tone: 'crit' as UiTone },
      { label: 'Prekur nga vaji i ullirit', value: String(this.menu.affected.length), note: '+15,0 % nga Premio më 12 tetor', tone: 'warn' as UiTone },
    ];
  });

  /** Scatter plot positions in percent of the plot box. */
  protected readonly plot = computed(() => {
    const rows = this.menu.engineered();
    const sold = rows.map((i) => i.soldPerMonth);
    const margins = rows.map((i) => i.margin);
    const [minS, maxS, minM, maxM] = [Math.min(...sold), Math.max(...sold), Math.min(...margins), Math.max(...margins)];
    // `|| 1` keeps a menu of one dish (or identical values) on the plot instead of dividing by zero.
    const px = (v: number) => 8 + ((v - minS) / (maxS - minS || 1)) * 80;
    const py = (v: number) => 10 + ((v - minM) / (maxM - minM || 1)) * 78;
    const avg = this.menu.averages();
    return {
      vx: px(avg.sold),
      hy: 100 - py(avg.margin),
      dots: rows.map((i) => ({
        item: i,
        x: px(i.soldPerMonth),
        y: py(i.margin),
        color: MENU_CLASS[i.menuClass].color,
        tip: `${i.name} · ${pct(i.margin)} · ${i.soldPerMonth} shitje/muaj`,
      })),
    };
  });

  /** Null when the menu has no dishes. */
  protected readonly selected = computed<EngineeredItem | null>(
    () => this.menu.engineered().find((i) => i.id === this.selectedId()) ?? this.menu.engineered()[0] ?? null,
  );

  protected readonly detail = computed(() => {
    const s = this.selected();
    if (!s) return null;
    const lines = [
      ...s.recipe.map((l) => ({ name: l.name, cost: l.cost, oil: false })),
      ...(s.oilLitres ? [{ name: `Vaj ulliri (${Math.round(s.oilLitres * 1000)} ml)`, cost: s.oilLitres * OIL_PRICE_NEW, oil: true }] : []),
    ].sort((a, b) => b.cost - a.cost);
    const maxLine = Math.max(...lines.map((l) => l.cost));
    const price = this.trialPrice() ?? s.currentPrice;
    const margin = grossMargin(price, s.newCost);
    const gp = (price - s.newCost) * s.soldPerMonth;
    const dGp = gp - s.grossProfitMonthly;
    return {
      s,
      lines: lines.map((l) => ({ ...l, share: l.cost / maxLine })),
      price,
      min: Math.max(1, Math.floor(s.newCost * 2)),
      max: Math.ceil(s.price * 1.5),
      margin,
      marginTone: marginTone(margin),
      gp,
      gpDelta: Math.abs(dGp) < 1 ? '' : `(${dGp > 0 ? '+' : '-'}${eurInt(Math.abs(dGp))})`,
      gpDeltaTone: dGp >= 0 ? 'tone-accent' : 'tone-crit',
      suggest: 'Për marzh 72%: ' + eur(priceForMargin(s.newCost, 0.72)),
    };
  });

  protected readonly rows = computed(() =>
    this.menu
      .engineered()
      .filter((i) => this.category() === 'all' || i.category === this.category())
      .sort((a, b) => b.grossProfitMonthly - a.grossProfitMonthly),
  );

  protected marginTone = marginTone;

  protected pick(id: string) {
    this.selectedId.set(id);
    this.trialPrice.set(null);
    this.view.set('menu');
  }

  protected apply() {
    const d = this.detail();
    if (!d) return;
    const { s, price } = d;
    this.menu.applyPrice(s.id, price);
    this.trialPrice.set(null);
    this.toast.show(`${s.name}: çmimi u ndryshua në ${eur(price)}`);
  }

  // ---- ingredients ----------------------------------------------------------

  protected readonly query = signal('');
  protected readonly ingFilter = signal<IngFilter>('all');
  protected readonly ingFilters: ChipOption<IngFilter>[] = [
    { value: 'all', label: 'Të gjithë' },
    { value: 'up', label: 'Çmim në rritje' },
    { value: 'stock', label: 'Stok i ulët' },
  ];

  protected readonly ingredients = computed(() => {
    const q = this.query().trim().toLowerCase();
    const f = this.ingFilter();
    return this.supplierService.ingredients.map((g, j) => ({ g, j }))
      .filter(({ g }) => (!q || g.name.toLowerCase().includes(q)) && (f === 'all' || (f === 'up' ? g.changePct > 0 : g.status === 'crit' || g.status === 'low')))
      .map(({ g, j }) => ({
        ...g,
        supplier: this.supplierService.suppliers.find((s) => s.id === g.supplierId)!.name,
        change: signedPct(g.changePct),
        tone: changeTone(g.changePct),
        history: priceHistory(g.changePct, j, 1.3),
        uses: g.usedIn.flatMap((id) => {
          const item = this.menu.item(id);
          return item ? [{ id, name: item.shortName }] : [];
        }),
        status: STOCK_STATUS[g.status],
      }));
  });

  protected goSupplier(id: string) {
    this.router.navigate(['/suppliers'], { queryParams: { s: id } });
  }
}
