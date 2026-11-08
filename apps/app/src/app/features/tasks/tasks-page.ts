import { Component, inject } from '@angular/core';
import { SessionService } from '../../core/session.service';
import { TasksEmployee } from './tasks-employee';
import { TasksManager } from './tasks-manager';

/** Managers see the live checklist; staff get the tap-to-complete list. */
@Component({
  selector: 'pm-tasks-page',
  imports: [TasksManager, TasksEmployee],
  template: `
    @if (session.isEmployee()) {
      <pm-tasks-employee />
    } @else {
      <pm-tasks-manager />
    }
  `,
})
export default class TasksPage {
  protected readonly session = inject(SessionService);
}
