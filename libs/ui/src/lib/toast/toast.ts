import { Component, Injectable, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';

interface ToastData {
  message: string;
  undo?: () => void;
}

@Component({
  selector: 'pm-toast',
  template: `
    <span>{{ data.message }}</span>
    @if (data.undo) {
      <button type="button" (click)="undo()">Zhbëj</button>
    }
  `,
  styles: `
    :host { display: flex; gap: 16px; align-items: center; font-size: 14px; }
    button { background: transparent; border: 0; color: var(--color-accent-300); font-weight: 700; cursor: pointer; padding: 0; }
  `,
})
export class Toast {
  protected readonly data = inject<ToastData>(MAT_SNACK_BAR_DATA);
  private readonly ref = inject(MatSnackBarRef);

  protected undo() {
    this.data.undo?.();
    this.ref.dismiss();
  }
}

/** Bottom-left confirmation message with optional undo (4.5 s). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);

  show(message: string, undo?: () => void) {
    this.snackBar.openFromComponent(Toast, {
      data: { message, undo } satisfies ToastData,
      duration: 4500,
      horizontalPosition: 'start',
      verticalPosition: 'bottom',
    });
  }
}
