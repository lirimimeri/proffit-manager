// Number and money formatting shared by every app (Angular pipes wrap these,
// and the API can use them for PDFs and emails).
//
// Text and dates are Albanian, but numbers follow the German convention:
// dot thousands separator, decimal comma, € after the amount
// (12.345,50 €). Change NUMBER_LOCALE to switch the whole platform.

export const NUMBER_LOCALE = 'de-DE';
export const CURRENCY = 'EUR';

const cache = new Map<string, Intl.NumberFormat>();
function nf(options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = JSON.stringify(options);
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(NUMBER_LOCALE, options);
    cache.set(key, f);
  }
  return f;
}

const money = (digits: number, signed = false) =>
  nf({
    style: 'currency',
    currency: CURRENCY,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: signed ? 'exceptZero' : 'auto',
  });

/** 7,50 € · -0,12 € · 1.234,50 € */
export function eur(v: number): string {
  return money(2).format(v);
}

/** 18.420 € (rounded to whole euros) */
export function eurInt(v: number): string {
  return money(0).format(Math.round(v));
}

/** +1.234 € · -560 € · 0 € (rounded, signed when non-zero) */
export function eurSigned(v: number): string {
  return money(0, true).format(Math.round(v));
}

/** 0.7346 → 73,5 % */
export function pct(v: number, digits = 1): string {
  return nf({ style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
}

/** -0.0063 → -0,6 pp (difference of two ratios, in percentage points) */
export function pp(v: number): string {
  return nf({ minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'always' }).format(v * 100) + ' pp';
}

/** 15 → +15,0 % · -8.3 → -8,3 % · 0 → 0,0 % (input already in percent) */
export function signedPct(v: number): string {
  return nf({ style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(v / 100);
}

/** 1234.56 → 1.234,6 · with a unit: 11,5 kg */
export function qty(v: number, unit = ''): string {
  const n = nf({ maximumFractionDigits: 1 }).format(v);
  return unit ? n + ' ' + unit : n;
}

/** Plain grouped integer: 4560 → 4.560 */
export function int(v: number): string {
  return nf({ maximumFractionDigits: 0 }).format(v);
}

/** Parses user input that may use a decimal comma. Returns NaN when empty. */
export function parseDecimal(input: string | number | null | undefined): number {
  return parseFloat(String(input ?? '').replace(',', '.'));
}

export function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const SHORT_MONTHS = ['Jan', 'Shk', 'Mar', 'Pri', 'Maj', 'Qer', 'Kor', 'Gus', 'Sht', 'Tet', 'Nën', 'Dhj'];

/** Short day label used on orders and deliveries: 13 Tet */
export function shortDate(d: Date): string {
  return d.getDate() + ' ' + SHORT_MONTHS[d.getMonth()];
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** When an alert was raised, relative to `now`: Sot 08:12 · Dje 16:40 · 12 Tet 16:40 */
export function alertTime(at: Date, now: Date): string {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(now) - day(at)) / 86_400_000);
  const label = days === 0 ? 'Sot' : days === 1 ? 'Dje' : shortDate(at);
  return label + ' ' + pad2(at.getHours()) + ':' + pad2(at.getMinutes());
}
