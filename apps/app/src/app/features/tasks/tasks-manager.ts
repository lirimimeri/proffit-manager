import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { Meter, PageHeader, Pill, ToastService, UiTone } from '@pm/ui';
import { SessionService } from '../../core/session.service';
import { TasksService } from '../../data/tasks.service';
import { CHECKLIST_HISTORY, PRIORITY_LABEL } from '../../data/seed';
import { taskOrder } from './task-status';

@Component({
  selector: 'pm-tasks-manager',
  imports: [MatButtonModule, MatCheckboxModule, Meter, PageHeader, Pill],
  templateUrl: './tasks-manager.html',
  styleUrl: './tasks-manager.scss',
})
export class TasksManager {
  protected readonly store = inject(TasksService);
  protected readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  protected readonly priorityLabel = PRIORITY_LABEL;

  protected readonly rows = computed(() =>
    [...this.store.tasks()]
      .sort((a, b) => taskOrder(a, this.store.isOverdue(a)) - taskOrder(b, this.store.isOverdue(b)) || a.due.localeCompare(b.due))
      .map((t) => {
        const overdue = this.store.isOverdue(t);
        const [status, tone]: [string, UiTone] = t.done
          ? [`Kryer ${t.doneAt} · ${t.doneBy}`, 'accent']
          : t.issue
            ? ['Problem i raportuar', 'crit']
            : overdue
              ? ['Me vonesë', 'crit']
              : ['Hapur', 'neutral'];
        return { task: t, status, tone };
      }),
  );

  protected readonly checklists = computed(() => {
    const tasks = this.store.tasks();
    const done = this.store.doneCount();
    const overdue = this.store.overdueCount();
    const safety = tasks.filter((t) => t.category === 'Siguria ushqimore');
    const safetyDone = safety.filter((t) => t.done).length;
    return [
      { name: 'Hapja', value: `${done} / ${tasks.length}`, share: done / tasks.length,
        note: overdue ? `${overdue} me vonesë` : this.store.left() ? 'Në rregull' : 'Përfunduar', crit: overdue > 0 },
      { name: 'Siguria ushqimore (kritike)', value: `${safetyDone} / ${safety.length}`, share: safetyDone / safety.length,
        note: safetyDone < safety.length ? 'Alarmi u dërgua në 07:30' : 'Përfunduar', crit: safetyDone < safety.length },
      { name: 'Mbyllja', value: '14 / 14', share: 1, note: 'Mbrëmë · nënshkruar 23:52', crit: false },
    ];
  });

  protected readonly history = computed(() =>
    [...CHECKLIST_HISTORY, ['Sot', Math.round(this.store.progress() * 100)] as [string, number]].map(([day, pct], i, all) => ({
      day,
      pct,
      color: i === all.length - 1 ? 'var(--color-accent-300)' : pct === 100 ? 'var(--color-accent)' : 'var(--warn)',
    })),
  );

  protected readonly issues = computed(() => [...this.store.issues()].reverse());

  protected editTemplate() {
    this.toast.show('Ndryshimi i shablloneve nuk përfshihet në këtë fazë.');
  }
}
