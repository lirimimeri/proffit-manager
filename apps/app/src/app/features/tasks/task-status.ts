import type { Task, TaskPriority } from '@pm/models';
import type { UiTone } from '@pm/ui';

export const PRIORITY_TONE: Record<TaskPriority, UiTone> = { high: 'crit', medium: 'warn', low: 'neutral' };

/** Issues first, then overdue, then open, then done; within each by due time. */
export function taskOrder(t: Task, overdue: boolean): number {
  return t.issue ? 0 : overdue ? 1 : !t.done ? 2 : 3;
}
