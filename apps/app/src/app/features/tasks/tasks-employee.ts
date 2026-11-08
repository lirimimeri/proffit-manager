import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { Task } from '@pm/models';
import { Meter, Pill, ToastService } from '@pm/ui';
import { SessionService } from '../../core/session.service';
import { TasksService } from '../../data/tasks.service';
import { PRIORITY_LABEL, TODAY } from '../../data/seed';
import { DatePipe } from '@angular/common';
import { ReportIssueDialog } from './report-issue-dialog';
import { PRIORITY_TONE } from './task-status';

/** Large tap targets for the kitchen: tick a task, add readings, report a problem. */
@Component({
  selector: 'pm-tasks-employee',
  imports: [DatePipe, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, Meter, Pill],
  templateUrl: './tasks-employee.html',
  styleUrl: './tasks-employee.scss',
})
export class TasksEmployee {
  protected readonly store = inject(TasksService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);

  protected readonly today = TODAY;
  protected readonly priorityLabel = PRIORITY_LABEL;
  protected readonly priorityTone = PRIORITY_TONE;

  protected readonly filter = signal<'mine' | 'all'>('mine');
  protected readonly expanded = signal<string | null>(null);
  protected readonly noteDraft = signal('');

  private readonly me = computed(() => this.session.user().shortName);
  private readonly mine = computed(() => this.store.tasks().filter((t) => t.assignee === this.me()));

  protected readonly filters = computed(() => [
    { id: 'mine', label: `Detyrat e mia (${this.mine().filter((t) => !t.done).length})` },
    { id: 'all', label: `Të gjitha (${this.store.left()})` },
  ]);

  protected readonly list = computed(() =>
    (this.filter() === 'mine' ? this.mine() : this.store.tasks())
      .slice()
      .sort((a, b) => Number(!!a.done) - Number(!!b.done) || a.due.localeCompare(b.due))
      .map((t) => {
        const overdue = this.store.isOverdue(t);
        return {
          task: t,
          overdue,
          meta: t.category + (t.assignee !== this.me() ? ' · ' + t.assignee : ''),
          state: t.done
            ? `Kryer ${t.doneAt}${t.doneBy !== this.me() ? ' nga ' + t.doneBy : ''}`
            : overdue
              ? 'Me vonesë · afati ' + t.due
              : 'Afati ' + t.due,
        };
      }),
  );

  protected tap(t: Task) {
    if (t.done) {
      this.store.reopen(t.id);
      this.toast.show('Shënuar si e pakryer: ' + t.title);
    } else if (t.requiresNote) {
      this.expanded.set(this.expanded() === t.id ? null : t.id);
      this.noteDraft.set('');
    } else {
      this.complete(t);
    }
  }

  protected confirm(t: Task) {
    const note = this.noteDraft().trim();
    if (!note) {
      this.toast.show('Shto leximet para se ta shënosh si kryer.');
      return;
    }
    this.complete(t, note);
  }

  protected cancel() {
    this.expanded.set(null);
    this.noteDraft.set('');
  }

  private complete(t: Task, note?: string) {
    const undo = this.store.markDone(t.id, this.me(), note);
    this.cancel();
    this.toast.show('Kryer: ' + t.title, undo);
  }

  protected report() {
    this.dialog.open(ReportIssueDialog, { width: '480px', maxWidth: 'calc(100vw - 32px)', autoFocus: false });
  }
}
