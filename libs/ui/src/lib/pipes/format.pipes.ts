import { Pipe, PipeTransform } from '@angular/core';
import { eur, eurInt, eurSigned, int, pct, pp, qty, signedPct } from '@pm/models';

// Template pipes for the shared number formats (see @pm/models format.ts).

/** {{ 7.5 | eur }} → 7,50 € */
@Pipe({ name: 'eur' })
export class EurPipe implements PipeTransform {
  transform(v: number): string {
    return eur(v);
  }
}

/** {{ 18420 | eurInt }} → 18.420 € */
@Pipe({ name: 'eurInt' })
export class EurIntPipe implements PipeTransform {
  transform(v: number): string {
    return eurInt(v);
  }
}

/** {{ -560 | eurSigned }} → -560 € */
@Pipe({ name: 'eurSigned' })
export class EurSignedPipe implements PipeTransform {
  transform(v: number): string {
    return eurSigned(v);
  }
}

/** {{ 0.735 | pct }} → 73,5 % */
@Pipe({ name: 'pct' })
export class PctPipe implements PipeTransform {
  transform(v: number, digits = 1): string {
    return pct(v, digits);
  }
}

/** {{ -0.006 | pp }} → -0,6 pp */
@Pipe({ name: 'pp' })
export class PpPipe implements PipeTransform {
  transform(v: number): string {
    return pp(v);
  }
}

/** {{ 15 | signedPct }} → +15,0 % */
@Pipe({ name: 'signedPct' })
export class SignedPctPipe implements PipeTransform {
  transform(v: number): string {
    return signedPct(v);
  }
}

/** {{ 11.5 | qty: 'kg' }} → 11,5 kg */
@Pipe({ name: 'qty' })
export class QtyPipe implements PipeTransform {
  transform(v: number, unit = ''): string {
    return qty(v, unit);
  }
}

/** {{ 4560 | int }} → 4.560 */
@Pipe({ name: 'int' })
export class IntPipe implements PipeTransform {
  transform(v: number): string {
    return int(v);
  }
}

export const FORMAT_PIPES = [EurPipe, EurIntPipe, EurSignedPipe, PctPipe, PpPipe, SignedPctPipe, QtyPipe, IntPipe] as const;
