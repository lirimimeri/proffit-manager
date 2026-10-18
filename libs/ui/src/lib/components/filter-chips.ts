import { Component, input, model } from '@angular/core';
import { MatChipListbox, MatChipOption } from '@angular/material/chips';

export interface ChipOption<T extends string = string> {
  value: T;
  label: string;
  /** Optional colored dot before the label (CSS color). */
  dot?: string;
}

/** Single-select filter pills (M3 chip listbox). */
@Component({
  selector: 'pm-filter-chips',
  imports: [MatChipListbox, MatChipOption],
  template: `
    <mat-chip-listbox [value]="value()" (change)="select($event.value)"
      [hideSingleSelectionIndicator]="true" [attr.aria-label]="label()" [class.is-small]="small()">
      @for (o of options(); track o.value) {
        <mat-chip-option [value]="o.value" [selected]="o.value === value()">
          @if (o.dot) {
            <span class="pm-dot" [style.background]="o.dot"></span>
          }
          {{ o.label }}
        </mat-chip-option>
      }
    </mat-chip-listbox>
  `,
  styles: `
    :host { display: block; }
    .mat-mdc-chip-option.mdc-evdc-chip--selected, .mat-mdc-chip-option[aria-selected='true'] { font-weight: 600; }
    .pm-dot { margin-right: 6px; }
    .is-small { --mat-chip-container-height: 30px; --mat-chip-label-text-size: 13px; }
  `,
})
export class FilterChips<T extends string = string> {
  readonly options = input.required<ChipOption<T>[]>();
  readonly value = model.required<T>();
  readonly label = input('Filtro');
  readonly small = input(false);

  /** Ignores deselection so one option always stays selected. */
  protected select(v: T | null | undefined) {
    if (v !== null && v !== undefined) this.value.set(v);
  }
}
