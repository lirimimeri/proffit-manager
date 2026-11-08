import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ToastService } from '@pm/ui';
import { SessionService } from '../../core/session.service';
import { TasksService } from '../../data/tasks.service';
import { ISSUE_TYPES } from '../../data/seed';

/** Staff report a problem against a task; the manager on duty sees it at once. */
@Component({
  selector: 'pm-report-issue-dialog',
  imports: [MatButtonModule, MatButtonToggleModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Raporto një problem</h2>
    <mat-dialog-content class="content">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Cila detyrë?</mat-label>
        <mat-select [value]="taskId()" (valueChange)="taskId.set($event)">
          @for (t of options(); track t.id) {
            <mat-option [value]="t.id">{{ t.title }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <div class="pm-field">
        <span id="issue-type" class="label">Çfarë nuk shkon?</span>
        <mat-button-toggle-group aria-labelledby="issue-type" [hideSingleSelectionIndicator]="true" [value]="type()" (change)="type.set($event.value)">
          @for (t of types; track t) {
            <mat-button-toggle [value]="t">{{ t }}</mat-button-toggle>
          }
        </mat-button-toggle-group>
      </div>

      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Detajet</mat-label>
        <textarea matInput rows="3" placeholder="p.sh. Nuk ka gjoks pule në frigorifer, mungojnë 2 kg për drekë"
          [value]="note()" (input)="note.set($any($event.target).value)"></textarea>
      </mat-form-field>
      <p class="tone-neutral">Daniel Ortega (menaxheri në detyrë) njoftohet menjëherë.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="start">
      <button matButton="filled" (click)="submit()">Dërgo raportin</button>
      <button matButton="outlined" mat-dialog-close>Anulo</button>
    </mat-dialog-actions>
  `,
  styles: `
    .content { display: flex; flex-direction: column; gap: 16px; padding-top: 4px; }
    mat-button-toggle-group { width: 100%; --mat-button-toggle-height: 44px; --mat-button-toggle-label-text-size: 14px; }
    mat-button-toggle { flex: 1; }
    p { font-size: 13px; }
    mat-dialog-actions { --mat-button-filled-container-height: 48px; --mat-button-outlined-container-height: 48px; padding: 8px 24px 20px; }
  `,
})
export class ReportIssueDialog {
  private readonly store = inject(TasksService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly ref = inject(MatDialogRef<ReportIssueDialog>);

  protected readonly types = ISSUE_TYPES;
  protected readonly options = computed(() => {
    const open = this.store.tasks().filter((t) => !t.done);
    return open.length ? open : this.store.tasks();
  });
  protected readonly taskId = signal(this.options()[0]?.id ?? '');
  protected readonly type = signal(ISSUE_TYPES[0]);
  protected readonly note = signal('');

  protected submit() {
    this.store.report(this.taskId(), this.type(), this.note().trim(), this.session.user().name);
    this.ref.close();
    this.toast.show('Raporti iu dërgua Daniel Ortegës. Kalo te Menaxheri për ta parë.');
  }
}
