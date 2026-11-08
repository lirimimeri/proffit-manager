import { Injectable, computed, signal } from '@angular/core';
import type { ReportedIssue, Task } from '@pm/models';
import { NOW_HHMM, TASKS } from './seed';

/** Today's opening checklist and the issues staff report against it. */
@Injectable({ providedIn: 'root' })
export class TasksService {
  readonly tasks = signal<Task[]>(TASKS);
  readonly issues = signal<ReportedIssue[]>([]);
  /** The prototype clock advances one minute per action so timestamps differ. */
  private minute = 13;

  readonly doneCount = computed(() => this.tasks().filter((t) => t.done).length);
  readonly total = computed(() => this.tasks().length);
  readonly left = computed(() => this.total() - this.doneCount());
  readonly overdueCount = computed(() => this.tasks().filter((t) => this.isOverdue(t)).length);
  readonly progress = computed(() => (this.total() ? this.doneCount() / this.total() : 0));

  isOverdue(t: Task): boolean {
    return !t.done && t.due < NOW_HHMM;
  }

  private stamp(): string {
    const at = '08:' + String(this.minute).padStart(2, '0');
    this.minute = Math.min(this.minute + 1, 59);
    return at;
  }

  /** Marks a task done and returns a function that undoes it. */
  markDone(id: string, by: string, note?: string): () => void {
    const before = this.tasks();
    const doneAt = this.stamp();
    this.tasks.update((ts) => ts.map((t) => (t.id === id ? { ...t, done: true, doneAt, doneBy: by, note: note || t.note } : t)));
    return () => this.tasks.set(before);
  }

  reopen(id: string) {
    this.tasks.update((ts) => ts.map((t) => (t.id === id ? { ...t, done: false, doneAt: undefined, doneBy: undefined } : t)));
  }

  report(taskId: string, type: string, note: string, by: string) {
    const task = this.tasks().find((t) => t.id === taskId);
    if (!task) return;
    const at = this.stamp();
    this.tasks.update((ts) => ts.map((t) => (t.id === taskId ? { ...t, issue: { type, note } } : t)));
    this.issues.update((is) => [...is, { type, taskTitle: task.title, note, by, at }]);
  }
}
