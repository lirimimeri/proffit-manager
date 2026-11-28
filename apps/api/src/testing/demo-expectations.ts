import { MENU_ITEMS, SUPPLIERS } from '@pm/fixtures';
import { type Supplier, eur, pct, shortDate } from '@pm/models';

/**
 * The demo suppliers as the API returns them right after `seedDemo`: the fixtures, plus Premio's banner,
 * which is derived from the seeded olive-oil price change (dated yesterday).
 */
export function demoSuppliers(now = new Date()): Supplier[] {
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  return SUPPLIERS.map((s) =>
    s.id === 'premio'
      ? {
          ...s,
          alert: {
            level: 'warn',
            text: `Vaj ulliri, ekstra i virgjër u rrit ${pct(0.15)} (${eur(8)} → ${eur(9.2)}/L) më ${shortDate(yesterday)}. Prek ${MENU_ITEMS.filter((i) => i.oilLitres > 0).length} artikuj të menusë.`,
            linksToImpact: true,
          },
        }
      : s,
  );
}
