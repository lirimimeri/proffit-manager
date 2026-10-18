import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ExpenseCategory, eurInt, parseDecimal, pct } from '@pm/models';
import { ChipOption, EurIntPipe, FilterChips, Meter, PageHeader, PctPipe, Pill, StatTile, ToastService, UiTone } from '@pm/ui';
import { ExpensesStore } from '../../data/expenses.store';
import { SessionStore } from '../../data/session.store';
import { EXPENSE_CATEGORIES, OPEN_DAYS, RESTAURANT, REVENUE_BY_DAY, TODAY } from '../../data/seed';
import { DatePipe } from '@angular/common';

const CATEGORY_IDS = Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[];

/** Fixed costs and the daily gross-profit target needed to hit the month's net goal. */
@Component({
  selector: 'pm-expenses-page',
  imports: [DatePipe, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, EurIntPipe, FilterChips, Meter, PageHeader, PctPipe, Pill, StatTile],
  templateUrl: './expenses-page.html',
  styleUrl: './expenses-page.scss',
})
export default class ExpensesPage {
  protected readonly store = inject(ExpensesStore);
  private readonly session = inject(SessionStore);
  private readonly toast = inject(ToastService);

  protected readonly today = TODAY;
  protected readonly categories = EXPENSE_CATEGORIES;
  protected readonly categoryIds = CATEGORY_IDS;

  protected readonly summary = computed(
    () => `Tetor 2026 · ${RESTAURANT} · ${this.session.location().label} · ${OPEN_DAYS.length} ditë pune (mbyllur të hënave)`,
  );

  protected readonly goals: ChipOption[] = [
    { value: '0', label: 'Pa humbje (0 €)' },
    { value: '3000', label: '3.000 €' },
    { value: '6000', label: '6.000 €' },
    { value: '9000', label: '9.000 €' },
  ];
  protected readonly goal = computed(() => String(this.store.netGoal()));
  protected setGoal(v: string) {
    this.store.netGoal.set(Number(v));
  }

  protected readonly t = this.store.target;
  protected readonly daysDone = REVENUE_BY_DAY.length;
  protected readonly openDays = OPEN_DAYS.length;

  protected readonly formula = computed(() => {
    const t = this.t();
    return `(${eurInt(this.store.fixed())} shpenzime fikse + ${eurInt(this.store.netGoal())} fitim i synuar) ÷ ${OPEN_DAYS.length} ditë = ${eurInt(t.baseDailyTarget)} fitim bruto në ditë. Objektivi i sotëm rillogaritet sipas asaj që është arritur deri tani.`;
  });

  protected readonly pace = computed(() => {
    const t = this.t();
    return t.pace >= 0
      ? { text: `Para ritmit me ${eurInt(t.pace)} · objektivi ditor ra nga ${eurInt(t.baseDailyTarget)}`, tone: 'accent' as UiTone }
      : { text: `Pas ritmit me ${eurInt(-t.pace)} · objektivi ditor u rrit nga ${eurInt(t.baseDailyTarget)}`, tone: 'warn' as UiTone };
  });

  protected readonly stats = computed(() => {
    const t = this.t();
    const fixed = this.store.fixed();
    const days = OPEN_DAYS.length;
    const netTone: UiTone = t.projectedNet >= this.store.netGoal() ? 'accent' : t.projectedNet >= 0 ? 'warn' : 'crit';
    return [
      { label: 'Pika e ekuilibrit', value: eurInt(t.breakEvenRevenuePerDay) + ' / ditë', note: 'Të ardhurat minimale për të mbuluar shpenzimet', tone: 'text' as UiTone },
      { label: 'Shpenzime fikse · muaj', value: eurInt(fixed), note: eurInt(fixed / days) + ' për çdo ditë pune', tone: 'text' as UiTone },
      { label: 'Marzhi pas kostove variabile', value: pct(t.marginAfterVariable), note: `Pas ushqimit ${pct(this.store.foodCostRatio)} dhe kartave 1,5 %`, tone: 'text' as UiTone },
      { label: 'Projeksioni i fitimit neto', value: eurInt(t.projectedNet), note: 'Nëse ritmi aktual vazhdon deri më 31 tetor', tone: netTone },
    ];
  });

  /** Daily bars: past days against the target, today dashed, remaining days faint. */
  protected readonly bars = computed(() => {
    const t = this.t();
    const margin = t.marginAfterVariable;
    const done = REVENUE_BY_DAY.length;
    const past = REVENUE_BY_DAY.map((_, i) => this.store.revenueOn(i) * margin);
    const max = Math.max(...past, t.adjustedDailyTarget, t.baseDailyTarget) * 1.18;
    return {
      targetBottom: (t.baseDailyTarget / max) * 100,
      days: OPEN_DAYS.map((d, i) => {
        const isPast = i < done;
        const isToday = i === done;
        const v = isPast ? past[i] : t.adjustedDailyTarget;
        return {
          label: isToday ? 'Sot' : String(d),
          height: (v / max) * 100,
          kind: isPast ? (v >= t.baseDailyTarget ? 'above' : 'below') : isToday ? 'today' : 'future',
          tip: `${d} tetor · ` + (isPast ? `fitim bruto ${eurInt(v)} (të ardhura ${eurInt(this.store.revenueOn(i))})` : `objektivi ${eurInt(v)}`),
        };
      }),
    };
  });

  // ---- table ---------------------------------------------------------------

  protected readonly categoryFilter = signal<'all' | ExpenseCategory>('all');
  protected readonly categoryChips: ChipOption<'all' | ExpenseCategory>[] = [
    { value: 'all', label: 'Të gjitha', dot: 'var(--color-neutral-500)' },
    ...CATEGORY_IDS.map((id) => ({ value: id, label: EXPENSE_CATEGORIES[id].label, dot: EXPENSE_CATEGORIES[id].color })),
  ];

  protected readonly rows = computed(() =>
    this.store
      .all()
      .filter((e) => this.categoryFilter() === 'all' || e.category === this.categoryFilter())
      .map((e) => {
        const d = e.previousAmount ? (e.amount - e.previousAmount) / e.previousAmount : 0;
        return {
          e,
          change: Math.abs(d) < 0.005 ? '—' : (d > 0 ? '+' : '-') + pct(Math.abs(d)),
          changeTone: d >= 0.05 ? 'tone-warn' : d < 0 ? 'tone-accent' : 'pm-muted',
        };
      }),
  );

  protected readonly split = computed(() => {
    const fixed = this.store.fixed();
    return CATEGORY_IDS.map((id) => {
      const amount = this.store.all().filter((e) => e.category === id).reduce((a, e) => a + e.amount, 0);
      return { id, ...EXPENSE_CATEGORIES[id], amount, share: amount / fixed };
    });
  });

  protected readonly staffTotal = computed(() => this.store.staff().reduce((a, p) => a + p.grossMonthly, 0) * 1.3);

  // ---- add form -----------------------------------------------------------

  protected readonly adding = signal(false);
  protected readonly draftName = signal('');
  protected readonly draftCategory = signal<ExpenseCategory>('ops');
  protected readonly draftAmount = signal('');
  protected readonly draftValid = computed(() => !!this.draftName().trim() && parseDecimal(this.draftAmount()) > 0);

  protected toggleAdd() {
    this.adding.update((a) => !a);
    this.draftName.set('');
    this.draftCategory.set('ops');
    this.draftAmount.set('');
  }

  protected addExpense() {
    if (!this.draftValid()) return;
    const name = this.draftName().trim();
    this.store.add(name, this.draftCategory(), Math.round(parseDecimal(this.draftAmount())));
    this.adding.set(false);
    this.toast.show(name + ' u shtua · objektivi ditor u rillogarit');
  }

  protected initials(name: string) {
    return name.split(' ').map((w) => w[0]).join('');
  }
}
