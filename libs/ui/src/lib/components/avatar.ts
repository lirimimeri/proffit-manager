import { Component, computed, input } from '@angular/core';
import { AVATAR_TINTS } from '../tone';

/** Initials on a tinted tile (suppliers) or circle (people). */
@Component({
  selector: 'pm-avatar',
  template: `{{ text() }}`,
  host: {
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.font-size.px]': 'size() * 0.34',
    '[style.border-radius]': 'shape() === "circle" ? "50%" : size() * 0.27 + "px"',
    '[style.background]': 'colors()[0]',
    '[style.color]': 'colors()[1]',
  },
  styles: `
    :host { display: grid; place-items: center; flex: none; font-weight: 700; }
  `,
})
export class Avatar {
  readonly text = input.required<string>();
  /** Index into AVATAR_TINTS, or omit for the accent tint. */
  readonly tint = input<number>();
  readonly shape = input<'square' | 'circle'>('square');
  readonly size = input(44);

  protected readonly colors = computed(() => {
    const i = this.tint();
    return i === undefined ? ['var(--color-accent-100)', 'var(--color-accent-800)'] : AVATAR_TINTS[i % AVATAR_TINTS.length];
  });
}
