import {
  grossMargin,
  isOpenOrder,
  isPriceAlert,
  priceChangePct,
  orderTotal,
  matchMenuItem,
  menuClass,
  parseSalesCsv,
  priceForMargin,
  profitTarget,
  recipeCost,
  restorePrice,
  stockLevel,
  stockUsage,
  weightedAverageCost,
} from './formulas';
import { alertTime, eur, eurInt, eurSigned, pct, pp, shortDate, signedPct } from './format';

const salad = {
  id: 'salad',
  name: 'Sallatë mesdhetare',
  shortName: 'Sallatë',
  price: 11.5,
  oilLitres: 0.06,
  recipe: [
    { name: 'Djathë feta', cost: 0.95 },
    { name: 'Domate', cost: 0.7 },
    { name: 'Kastravec dhe qepë e kuqe', cost: 0.4 },
    { name: 'Ullinj Kalamata', cost: 0.45 },
  ],
  stockUse: { oil: 0.06, feta: 0.06, tomato: 0.12 },
};

describe('recipe cost and margin', () => {
  it('prices the oil separately from the fixed recipe lines', () => {
    expect(recipeCost(salad, 8)).toBeCloseTo(2.98);
    expect(recipeCost(salad, 9.2)).toBeCloseTo(3.052);
  });

  it('computes gross margin as (price − cost) ÷ price', () => {
    expect(grossMargin(11.5, 3.052)).toBeCloseTo(0.7346, 4);
  });

  it('finds the price that restores the previous margin, rounded up to 10 cents', () => {
    const oldMargin = grossMargin(11.5, 2.98);
    expect(restorePrice(3.052, oldMargin)).toBe(11.8);
  });

  it('suggests a half-euro price for a target margin', () => {
    expect(priceForMargin(4.3, 0.72)).toBe(15.5);
  });
});

describe('menu engineering', () => {
  it('classifies the four quadrants against the averages', () => {
    expect(menuClass(900, 0.8, 500, 0.7)).toBe('star');
    expect(menuClass(900, 0.6, 500, 0.7)).toBe('workhorse');
    expect(menuClass(200, 0.8, 500, 0.7)).toBe('puzzle');
    expect(menuClass(200, 0.6, 500, 0.7)).toBe('dog');
  });
});

describe('stock', () => {
  it('flags out, below and near minimum', () => {
    expect(stockLevel(0, 10)).toBe('out');
    expect(stockLevel(6, 15)).toBe('below');
    expect(stockLevel(18, 15)).toBe('near');
    expect(stockLevel(38, 15)).toBe('ok');
  });

  it('values inventory at weighted average cost', () => {
    const wac = weightedAverageCost([
      { qty: 12, price: 8 },
      { qty: 40, price: 9.2 },
    ]);
    expect(eur(wac)).toBe('8,92 €');
  });
});

describe('profit target', () => {
  const t = profitTarget({
    fixedCosts: 30000,
    netGoal: 6000,
    foodCostRatio: 0.3,
    openDays: 27,
    grossProfitByDay: [1500, 1500],
  });

  it('derives the margin after food cost and card fees', () => {
    expect(t.marginAfterVariable).toBeCloseTo(0.685);
  });

  it('spreads fixed costs + goal over the open days and recomputes today', () => {
    expect(t.baseDailyTarget).toBeCloseTo(36000 / 27);
    expect(t.adjustedDailyTarget).toBeCloseTo((36000 - 3000) / 25);
    expect(t.pace).toBeCloseTo(3000 - (36000 / 27) * 2);
  });
});

describe('sales import', () => {
  const items = [salad, { id: 'cake', name: 'Kek me vaj ulliri', shortName: 'Kek', price: 7, oilLitres: 0.035, recipe: [], stockUse: { oil: 0.035 } }];

  it('matches names without accents and by short name', () => {
    expect(matchMenuItem('SALLATE MESDHETARE', items)?.id).toBe('salad');
    expect(matchMenuItem('Kek', items)?.id).toBe('cake');
    expect(matchMenuItem('Kafe ekspres', items)).toBeUndefined();
  });

  it('parses semicolon CSV with decimal commas and skips the header', () => {
    const rows = parseSalesCsv('artikulli;sasia;cmimi\nSallatë mesdhetare;22;11,50\nKafe ekspres;40;1,60', items);
    expect(rows).toEqual([
      { name: 'Sallatë mesdhetare', qty: 22, price: 11.5, menuItemId: 'salad' },
      { name: 'Kafe ekspres', qty: 40, price: 1.6, menuItemId: null },
    ]);
  });

  it('falls back to the menu price when the price column is missing', () => {
    expect(parseSalesCsv('Kek me vaj ulliri,8', items)[0].price).toBe(7);
  });

  it('sums the stock used by matched rows only', () => {
    const used = stockUsage(parseSalesCsv('Sallatë mesdhetare;10\nKek;2\nKafe;5', items), items);
    expect(used['oil']).toBeCloseTo(0.67);
    expect(used['feta']).toBeCloseTo(0.6);
  });
});

describe('formatting', () => {
  it('uses dot thousands, decimal comma and € after the amount', () => {
    expect(eur(-0.12)).toBe('-0,12 €');
    expect(eurInt(3860)).toBe('3.860 €');
    expect(eurInt(18420)).toBe('18.420 €');
    expect(eurSigned(-1234.4)).toBe('-1.234 €');
    expect(eurSigned(560)).toBe('+560 €');
    expect(pct(0.7346)).toBe('73,5 %');
    expect(pp(-0.0063)).toBe('-0,6 pp');
    expect(signedPct(15)).toBe('+15,0 %');
    expect(signedPct(0)).toBe('0,0 %');
  });

  it('labels order dates with the Albanian short month', () => {
    expect(shortDate(new Date(2026, 9, 13))).toBe('13 Tet');
    expect(shortDate(new Date(2026, 10, 8))).toBe('8 Nën');
  });
});

describe('purchase orders', () => {
  const lines = [
    { name: 'Vaj', unit: 'L', orderedQty: 40, unitPrice: 8 },
    { name: 'Oriz', unit: 'kg', orderedQty: 10, unitPrice: 2.4 },
  ];

  it('totals ordered values while open, and received quantities at invoice prices once received', () => {
    expect(orderTotal({ lines })).toBeCloseTo(344);
    expect(orderTotal({ lines: [{ ...lines[0], receivedQty: 38, invoicePrice: 9.2 }, { ...lines[1], receivedQty: 0, invoicePrice: 2.4 }] })).toBeCloseTo(349.6);
  });

  it('treats sent and expected-today orders as open', () => {
    expect([isOpenOrder({ status: 'sent' }), isOpenOrder({ status: 'today' }), isOpenOrder({ status: 'ok' }), isOpenOrder({ status: 'short' })]).toEqual([true, true, false, false]);
  });
});

describe('price changes', () => {
  it('measures a move in percent', () => {
    expect(priceChangePct(8, 9.2)).toBeCloseTo(15);
    expect(priceChangePct(2.4, 2.2)).toBeCloseTo(-8.333, 2);
    expect(priceChangePct(0, 5)).toBe(0);
  });

  it('alerts at 10 % or more, either way', () => {
    expect(isPriceAlert(15)).toBe(true);
    expect(isPriceAlert(priceChangePct(10, 11))).toBe(true);
    expect(isPriceAlert(-10)).toBe(true);
    expect(isPriceAlert(9.9)).toBe(false);
    expect(isPriceAlert(-8.3)).toBe(false);
  });

  it('labels when an alert was raised', () => {
    const now = new Date(2026, 9, 13, 8, 12);
    expect(alertTime(new Date(2026, 9, 13, 6, 5), now)).toBe('Sot 06:05');
    expect(alertTime(new Date(2026, 9, 12, 16, 40), now)).toBe('Dje 16:40');
    expect(alertTime(new Date(2026, 9, 6, 9, 0), now)).toBe('6 Tet 09:00');
  });
});
