import { Component, Injector, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { SalesRow, StockLevel, eurInt, parseSalesCsv, qty, stockLevel, stockUsage } from '@pm/models';
import { ChipOption, EurIntPipe, FilterChips, Meter, PageHeader, Pill, StatTile, ToastService, UiTone } from '@pm/ui';
import { MenuService } from '../menus/menu.service';
import { SalesService } from '../../data/sales.service';
import { SessionService } from '../../core/session.service';
import { StockRow, StockService } from '../../data/stock.service';
import { SALES_DATES, SALES_SAMPLE_CSV } from '../../data/seed';
import { openOrderDialog } from '../suppliers/order-dialog';
import { SuppliersService } from '../suppliers/suppliers.service';

type Step = 'upload' | 'review' | 'done';

const LEVEL: Record<StockLevel, [string, UiTone]> = {
  out: ['Mbaroi', 'crit'],
  below: ['Nën minimum', 'crit'],
  near: ['Afër minimumit', 'warn'],
  ok: ['Në rregull', 'accent'],
};

interface StockImpact {
  row: StockRow;
  before: number;
  after: number;
  used: number;
  scale: number;
  level: StockLevel;
}

/** Daily POS import: upload the CSV, check what matched, deduct stock by recipe. */
@Component({
  selector: 'pm-sales-page',
  imports: [MatButtonModule, EurIntPipe, FilterChips, Meter, PageHeader, Pill, StatTile],
  templateUrl: './sales-page.html',
  styleUrl: './sales-page.scss',
})
export default class SalesPage {
  private readonly menu = inject(MenuService);
  private readonly supplierService = inject(SuppliersService);
  private readonly stock = inject(StockService);
  private readonly session = inject(SessionService);
  protected readonly sales = inject(SalesService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('file');

  protected readonly step = signal<Step>('upload');
  protected readonly steps: { id: Step; label: string }[] = [
    { id: 'upload', label: 'Ngarko' },
    { id: 'review', label: 'Kontrollo' },
    { id: 'done', label: 'Stoku u përditësua' },
  ];
  protected readonly stepIndex = computed(() => this.steps.findIndex((s) => s.id === this.step()));

  protected readonly dateId = signal(SALES_DATES[0].id);
  protected readonly dates: ChipOption[] = SALES_DATES.map((d) => ({ value: d.id, label: d.label }));
  private readonly date = computed(() => SALES_DATES.find((d) => d.id === this.dateId())!);

  protected readonly dragging = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly fileName = signal('');
  protected readonly rows = signal<SalesRow[]>([]);
  /** Stock before the confirmed import, kept to show what needs reordering. */
  private readonly before = signal<Record<string, number> | null>(null);
  private readonly done = signal<{ portions: number; revenue: number; ingredients: number } | null>(null);

  /** With no dishes on the menu, no CSV row can match a recipe. */
  protected readonly menuEmpty = this.menu.items.length === 0;

  protected readonly missing = computed(() =>
    this.sales.uploads().some((u) => u.date === '11 Tet') ? 'Të gjitha ditët e hapura janë ngarkuar.' : 'Mungon: e diel, 11 tetor. E hëna, 12 tetor ishte ditë pushimi.',
  );

  // ---- parsing ----------------------------------------------------------------

  protected pickFile() {
    this.fileInput()?.nativeElement.click();
  }

  protected onFile(input: HTMLInputElement) {
    this.read(input.files?.[0]);
    input.value = '';
  }

  protected onDrop(e: DragEvent) {
    e.preventDefault();
    this.dragging.set(false);
    this.read(e.dataTransfer?.files?.[0]);
  }

  protected onDragOver(e: DragEvent) {
    e.preventDefault();
    this.dragging.set(true);
  }

  private read(file: File | undefined) {
    if (!file) return;
    file.text().then((text) => this.load(text, file.name));
  }

  protected useSample() {
    this.load(SALES_SAMPLE_CSV, this.date().file);
  }

  private load(text: string, name: string) {
    const rows = parseSalesCsv(text, this.menu.items);
    if (!rows.length) {
      this.error.set('Skedari nuk u lexua. Kontrolloni që ka kolonat: artikulli; sasia');
      return;
    }
    this.rows.set(rows);
    this.fileName.set(name);
    this.error.set(null);
    this.step.set('review');
  }

  protected downloadTemplate() {
    const csv = '﻿artikulli;sasia;cmimi\n' + this.menu.items.map((i) => `${i.name};0;${i.price.toFixed(2).replace('.', ',')}`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'shablloni_shitjeve.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---- review -----------------------------------------------------------------

  private readonly matched = computed(() => this.rows().filter((r) => r.menuItemId));
  private readonly used = computed(() => stockUsage(this.rows(), this.menu.items));

  protected readonly fileMeta = computed(() => `${this.date().label} · ${this.rows().length} rreshta · ${this.session.location().label}`);

  protected readonly reviewRows = computed(() =>
    this.rows().map((r) => ({ ...r, match: r.menuItemId ? '✓ ' + (this.menu.item(r.menuItemId)?.name ?? r.name) : 'Pa recetë · nuk ndikon në stok' })),
  );

  private impactOf(levels: Record<string, number>, used: Record<string, number>): StockImpact[] {
    return this.stock
      .rows()
      .filter((r) => used[r.key])
      .map((row) => {
        const before = levels[row.key];
        const after = Math.max(0, before - used[row.key]);
        return { row, before, after, used: used[row.key], scale: Math.max(before, row.min) * 1.15, level: stockLevel(after, row.min) };
      })
      .sort((a, b) => a.after / a.row.min - b.after / b.row.min);
  }

  protected readonly impact = computed(() => this.impactOf(this.stock.levelsHere(), this.used()));

  protected readonly stats = computed(() => {
    const m = this.matched();
    const below = this.impact().filter((g) => g.level === 'below' || g.level === 'out').length;
    return [
      { label: 'Porcione të shitura', value: String(m.reduce((a, r) => a + r.qty, 0)), tone: 'text' as UiTone },
      { label: 'Të ardhurat nga menuja', value: eurInt(m.reduce((a, r) => a + r.qty * r.price, 0)), tone: 'text' as UiTone },
      { label: 'Artikuj të njohur', value: `${m.length} / ${this.rows().length}`, tone: 'text' as UiTone },
      { label: 'Përbërës nën minimum pas zbritjes', value: String(below), tone: 'crit' as UiTone },
    ];
  });

  protected level(l: StockLevel) {
    return LEVEL[l];
  }

  protected flow(g: StockImpact) {
    return `${qty(g.before, g.row.unit)} → ${qty(g.after, g.row.unit)} (−${qty(g.used, g.row.unit)})`;
  }

  protected confirm() {
    const portions = this.matched().reduce((a, r) => a + r.qty, 0);
    const revenue = this.matched().reduce((a, r) => a + r.qty * r.price, 0);
    this.before.set(this.stock.levelsHere());
    this.stock.deduct(this.used());
    this.done.set({ portions, revenue, ingredients: Object.keys(this.used()).length });
    this.sales.record({
      date: this.date().short,
      meta: `${this.fileName()} · ${portions} porcione · ${eurInt(revenue)}`,
      by: this.session.user().name,
    });
    this.step.set('done');
    this.toast.show('Stoku u përditësua nga shitjet e ' + this.date().label);
  }

  protected reset() {
    this.step.set('upload');
    this.rows.set([]);
    this.fileName.set('');
    this.error.set(null);
  }

  // ---- done -------------------------------------------------------------------

  protected readonly doneText = computed(() => {
    const d = this.done();
    return d ? `${d.portions} porcione · ${eurInt(d.revenue)} · ${d.ingredients} përbërës u zbritën nga stoku i ${this.session.location().label}` : '';
  });

  protected readonly toReorder = computed(() => {
    const before = this.before();
    if (!before) return [];
    return this.impactOf(before, this.used())
      .filter((g) => g.after < g.row.min * 1.4)
      // Stock is still mock data, so an item's supplier may not be one of this organization's: no order button then.
      .map((g) => ({ ...g, supplier: this.supplierService.supplier(g.row.supplierId)?.name ?? null }));
  });

  protected order(supplierId: string) {
    openOrderDialog(this.dialog, this.injector, { supplierId, note: 'Rimbushje pas shitjeve të ' + this.date().label });
  }
}
