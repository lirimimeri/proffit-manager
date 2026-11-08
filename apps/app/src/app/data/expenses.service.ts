import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPLOYER_CONTRIBUTION_RATE, Expense, ExpenseCategory, profitTarget } from '@pm/models';
import { SessionService } from '../core/session.service';
import { EXPENSES, FOOD_COST_SERIES, OPEN_DAYS, REVENUE_BY_DAY, STAFF } from './seed';

/** Monthly fixed costs and the profit target they imply. */
@Injectable({ providedIn: 'root' })
export class ExpensesService {
  private readonly session = inject(SessionService);

  readonly netGoal = signal(6000);
  readonly added = signal<Expense[]>([]);

  /** Smaller locations scale the prototype's figures (rounded to tens). */
  private readonly scale = computed(() => (this.session.locationId() === 'cabanyal' ? 0.65 : 1));
  private x(n: number) {
    return Math.round((n * this.scale()) / 10) * 10;
  }

  readonly staff = computed(() => STAFF.map((p) => ({ ...p, grossMonthly: this.x(p.grossMonthly) })));

  readonly all = computed<Expense[]>(() => {
    const gross = this.staff().reduce((a, p) => a + p.grossMonthly, 0);
    const contrib = Math.round(gross * EMPLOYER_CONTRIBUTION_RATE);
    return [
      { name: 'Pagat bruto të stafit', category: 'staff', frequency: 'Mujore · ' + STAFF.length + ' punonjës', due: '30 Tet', status: 'due', amount: gross, previousAmount: gross },
      { name: 'Kontributet e punëdhënësit (30%)', category: 'staff', frequency: 'Mujore · sigurimet shoqërore', due: '30 Tet', status: 'due', amount: contrib, previousAmount: contrib },
      ...EXPENSES.map((e) => ({ ...e, amount: this.x(e.amount), previousAmount: this.x(e.previousAmount) })),
      ...this.added(),
    ];
  });

  readonly fixed = computed(() => this.all().reduce((a, e) => a + e.amount, 0));
  readonly foodCostRatio = FOOD_COST_SERIES[89] / 100;

  readonly target = computed(() => {
    const margin = 1 - this.foodCostRatio - 0.015;
    return profitTarget({
      fixedCosts: this.fixed(),
      netGoal: this.netGoal(),
      foodCostRatio: this.foodCostRatio,
      openDays: OPEN_DAYS.length,
      grossProfitByDay: REVENUE_BY_DAY.map((r) => this.x(r) * margin),
    });
  });

  revenueOn(dayIndex: number) {
    return this.x(REVENUE_BY_DAY[dayIndex]);
  }

  add(name: string, category: ExpenseCategory, amount: number) {
    this.added.update((a) => [...a, { name, category, frequency: 'Shtuar manualisht', due: '—', status: 'due', amount, previousAmount: amount }]);
  }
}
