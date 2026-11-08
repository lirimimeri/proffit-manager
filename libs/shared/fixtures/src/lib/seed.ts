import type {
  Expense,
  ExpenseCategory,
  Ingredient,
  Location,
  MenuItem,
  PurchaseOrder,
  Role,
  StaffMember,
  StockItem,
  Supplier,
  Task,
  User,
} from '@pm/models';

// Mock data ported from the Claude Design prototype. The NestJS API will
// replace this; the shapes are the shared @pm/models entities.

/** The prototype's frozen "now": Tuesday 13 October 2026, 08:12. */
export const TODAY = new Date(2026, 9, 13, 8, 12);
export const NOW_HHMM = '08:12';
export const RESTAURANT = 'Taberna Alba';

/** Olive oil price per litre before and after Premio's +15 % on 12 October. */
export const OIL_PRICE_OLD = 8.0;
export const OIL_PRICE_NEW = 9.2;
/** Litres in stock at the old price when the new delivery (40 L) arrived. */
export const OIL_LOTS = [
  { qty: 12, price: OIL_PRICE_OLD },
  { qty: 40, price: OIL_PRICE_NEW },
];

export const USERS: Record<Role, User> = {
  owner: {
    id: 'u-owner',
    name: 'Elena Navarro',
    firstName: 'Elena',
    initials: 'EN',
    role: 'owner',
    title: 'Pronare · të gjitha lokacionet',
    shortName: 'Elena N.',
  },
  manager: {
    id: 'u-manager',
    name: 'Daniel Ortega',
    firstName: 'Daniel',
    initials: 'DO',
    role: 'manager',
    title: 'Menaxher restoranti',
    shortName: 'Daniel O.',
  },
  employee: {
    id: 'u-employee',
    name: 'Lucía Romero',
    firstName: 'Lucía',
    initials: 'LR',
    role: 'employee',
    title: 'Kuzhiniere · turni i hapjes',
    shortName: 'Lucía R.',
  },
};

export const LOCATIONS: (Location & { scale: number })[] = [
  {
    id: 'ruzafa',
    label: 'Ruzafa, Valencia',
    inventoryValue: 18420,
    lowStockCount: 4,
    scale: 1,
  },
  {
    id: 'cabanyal',
    label: 'El Cabanyal, Valencia',
    inventoryValue: 11960,
    lowStockCount: 2,
    scale: 0.65,
  },
];

type ItemSeed = Omit<MenuItem, 'recipe' | 'stockUse'> & {
  recipe: [string, number][];
};

const ITEM_SEED: ItemSeed[] = [
  {
    id: 'focaccia',
    name: 'Focaccia me perime të pjekura',
    shortName: 'Focaccia',
    category: 'Antipasta',
    price: 7.5,
    oilLitres: 0.07,
    soldPerMonth: 450,
    recipe: [
      ['Miell (00)', 0.25],
      ['Perime të pjekura', 0.6],
      ['Rozmarinë dhe kripë', 0.08],
    ],
  },
  {
    id: 'salad',
    name: 'Sallatë mesdhetare',
    shortName: 'Sallatë',
    category: 'Antipasta',
    price: 11.5,
    oilLitres: 0.06,
    soldPerMonth: 620,
    recipe: [
      ['Djathë feta', 0.95],
      ['Domate', 0.7],
      ['Kastravec dhe qepë e kuqe', 0.4],
      ['Ullinj Kalamata', 0.45],
    ],
  },
  {
    id: 'burrata',
    name: 'Burrata me domate fshati',
    shortName: 'Burrata',
    category: 'Antipasta',
    price: 13.0,
    oilLitres: 0.03,
    soldPerMonth: 380,
    recipe: [
      ['Burrata', 2.6],
      ['Domate fshati', 0.9],
      ['Borzilok', 0.15],
    ],
  },
  {
    id: 'hummus',
    name: 'Humus me pita të ngrohtë',
    shortName: 'Humus',
    category: 'Antipasta',
    price: 8.0,
    oilLitres: 0.04,
    soldPerMonth: 700,
    recipe: [
      ['Qiqra', 0.35],
      ['Tahini', 0.45],
      ['Pita', 0.3],
      ['Limon dhe hudhër', 0.1],
    ],
  },
  {
    id: 'shrimp',
    name: 'Pasta me karkaleca dhe hudhër',
    shortName: 'Pasta karkaleca',
    category: 'Pjata kryesore',
    price: 18.5,
    oilLitres: 0.05,
    soldPerMonth: 540,
    recipe: [
      ['Karkaleca', 4.2],
      ['Linguine', 0.45],
      ['Hudhër dhe djegës', 0.25],
      ['Majdanoz', 0.1],
    ],
  },
  {
    id: 'chicken',
    name: 'Tas me pulë në skarë',
    shortName: 'Tas pule',
    category: 'Pjata kryesore',
    price: 14.0,
    oilLitres: 0.025,
    soldPerMonth: 820,
    recipe: [
      ['Gjoks pule', 2.4],
      ['Oriz', 0.45],
      ['Perime', 0.8],
      ['Salcë', 0.55],
      ['Erëza', 0.1],
    ],
  },
  {
    id: 'bream',
    name: 'Koce në skarë',
    shortName: 'Koce',
    category: 'Pjata kryesore',
    price: 22.0,
    oilLitres: 0.04,
    soldPerMonth: 310,
    recipe: [
      ['Koce', 6.8],
      ['Patate', 0.4],
      ['Limon dhe erëza', 0.3],
    ],
  },
  {
    id: 'kofta',
    name: 'Qofte qengji',
    shortName: 'Qofte',
    category: 'Pjata kryesore',
    price: 19.0,
    oilLitres: 0.03,
    soldPerMonth: 290,
    recipe: [
      ['Mish qengji i grirë', 3.9],
      ['Bukë e sheshtë', 0.35],
      ['Humus', 0.55],
      ['Sallatë anësore', 0.4],
    ],
  },
  {
    id: 'cake',
    name: 'Kek me vaj ulliri',
    shortName: 'Kek',
    category: 'Ëmbëlsira',
    price: 7.0,
    oilLitres: 0.035,
    soldPerMonth: 260,
    recipe: [
      ['Miell dhe sheqer', 0.25],
      ['Vezë', 0.3],
      ['Agrume', 0.2],
      ['Mascarpone', 0.4],
    ],
  },
  {
    id: 'tiramisu',
    name: 'Tiramisu',
    shortName: 'Tiramisu',
    category: 'Ëmbëlsira',
    price: 7.5,
    oilLitres: 0,
    soldPerMonth: 300,
    recipe: [
      ['Mascarpone dhe krem', 1.2],
      ['Savoiardi', 0.35],
      ['Kafe dhe kakao', 0.4],
    ],
  },
  {
    id: 'lemonade',
    name: 'Limonadë e shtëpisë',
    shortName: 'Limonadë',
    category: 'Pije',
    price: 4.0,
    oilLitres: 0,
    soldPerMonth: 900,
    recipe: [
      ['Limonë', 0.35],
      ['Sheqer dhe mendër', 0.2],
    ],
  },
];

/** Stock consumed per portion, keyed by StockItem.key. */
const STOCK_USE: Record<string, Record<string, number>> = {
  focaccia: { oil: 0.07, flour: 0.12 },
  salad: { oil: 0.06, feta: 0.06, tomato: 0.12 },
  burrata: { oil: 0.03, burrata: 1, tomato: 0.15 },
  hummus: { oil: 0.04, chick: 0.08, lemon: 0.02 },
  shrimp: { oil: 0.05, shrimp: 0.16 },
  chicken: { oil: 0.025, chicken: 0.18, rice: 0.09 },
  bream: { oil: 0.04, bream: 0.38, lemon: 0.03 },
  kofta: { oil: 0.03, lamb: 0.2, chick: 0.03 },
  cake: { oil: 0.035, flour: 0.05, masc: 0.03 },
  tiramisu: { masc: 0.08 },
  lemonade: { lemon: 0.06 },
};

export const MENU_ITEMS: MenuItem[] = ITEM_SEED.map((i) => ({
  ...i,
  recipe: i.recipe.map(([name, cost]) => ({ name, cost })),
  stockUse: STOCK_USE[i.id] ?? {},
}));

export const MENU_CATEGORIES = [
  'Antipasta',
  'Pjata kryesore',
  'Ëmbëlsira',
  'Pije',
] as const;

export const SUPPLIERS: Supplier[] = [
  {
    id: 'premio',
    name: 'Premio',
    category: 'Vaj, drithëra & ushqime të thata',
    since: '2019',
    contact: 'Ilir Gashi',
    phone: '+355 69 204 1187',
    paymentTerms: '30 ditë',
    deliveryDays: 'E hënë, e enjte',
    spend30d: 3860,
    onTimePct: 91,
    alert: {
      level: 'crit',
      text: 'Vaji i ullirit ekstra i virgjër u rrit 15,0% (8,00 € → 9,20 €/L) më 12 tetor.',
      linksToImpact: true,
    },
    items: [
      {
        name: 'Vaj ulliri, ekstra i virgjër',
        unitPrice: 9.2,
        unit: 'L',
        changePct: 15.0,
      },
      { name: 'Oriz bomba', unitPrice: 2.4, unit: 'kg', changePct: 0 },
      { name: 'Miell, tip 00', unitPrice: 1.1, unit: 'kg', changePct: 0 },
      { name: 'Qiqra të thata', unitPrice: 2.1, unit: 'kg', changePct: -1.4 },
    ],
    deliveries: [
      { date: '12 Tet', ref: 'D-2291', amount: 1240, status: 'ok' },
      { date: '08 Tet', ref: 'D-2264', amount: 860, status: 'ok' },
      { date: '05 Tet', ref: 'D-2240', amount: 1110, status: 'late' },
    ],
  },
  {
    id: 'savory',
    name: 'Savory Meat',
    category: 'Mish & shpendë',
    since: '2021',
    contact: 'Marta Leka',
    phone: '+355 68 771 0452',
    paymentTerms: '15 ditë',
    deliveryDays: 'Çdo ditë pune',
    spend30d: 5420,
    onTimePct: 84,
    alert: {
      level: 'warn',
      text: '2 nga 12 dorëzimet e fundit erdhën me vonesë. Gjoksi i pulës është nën minimum në Ruzafa.',
    },
    items: [
      { name: 'Gjoks pule', unitPrice: 7.6, unit: 'kg', changePct: 4.1 },
      {
        name: 'Mish qengji, shpatull',
        unitPrice: 16.9,
        unit: 'kg',
        changePct: 2.4,
      },
      { name: 'Proshutë e regjur', unitPrice: 21.0, unit: 'kg', changePct: 0 },
      { name: 'Sallam chorizo', unitPrice: 11.4, unit: 'kg', changePct: 1.8 },
    ],
    deliveries: [
      { date: '13 Tet', ref: 'D-2296', amount: 980, status: 'pending' },
      { date: '11 Tet', ref: 'D-2283', amount: 1420, status: 'late' },
      { date: '09 Tet', ref: 'D-2270', amount: 1160, status: 'ok' },
    ],
  },
  {
    id: 'elkos',
    name: 'Elkos',
    category: 'Fruta & perime',
    since: '2018',
    contact: 'Besnik Duka',
    phone: '+355 69 330 8821',
    paymentTerms: '7 ditë',
    deliveryDays: 'Çdo ditë',
    spend30d: 2980,
    onTimePct: 98,
    items: [
      { name: 'Domate rrushi', unitPrice: 2.1, unit: 'kg', changePct: -6.0 },
      { name: 'Limonë', unitPrice: 2.2, unit: 'kg', changePct: -8.3 },
      { name: 'Patëllxhan', unitPrice: 2.3, unit: 'kg', changePct: 1.2 },
      { name: 'Qepë e kuqe', unitPrice: 1.15, unit: 'kg', changePct: 0 },
    ],
    deliveries: [
      { date: '13 Tet', ref: 'D-2295', amount: 310, status: 'ok' },
      { date: '12 Tet', ref: 'D-2289', amount: 285, status: 'ok' },
      { date: '11 Tet', ref: 'D-2281', amount: 342, status: 'ok' },
    ],
  },
  {
    id: 'kosmonte',
    name: 'Kosmonte',
    category: 'Bulmet & djathëra',
    since: '2020',
    contact: 'Arben Hoxha',
    phone: '+355 69 412 3301',
    paymentTerms: '30 ditë',
    deliveryDays: 'E hënë, e enjte',
    spend30d: 2140,
    onTimePct: 96,
    items: [
      { name: 'Djathë feta, DOP', unitPrice: 9.8, unit: 'kg', changePct: 3.2 },
      { name: 'Mocarela', unitPrice: 8.4, unit: 'kg', changePct: 0 },
      { name: 'Kos grek', unitPrice: 3.1, unit: 'kg', changePct: 1.6 },
    ],
    deliveries: [
      { date: '12 Tet', ref: 'D-2288', amount: 540, status: 'ok' },
      { date: '08 Tet', ref: 'D-2262', amount: 610, status: 'ok' },
      { date: '05 Tet', ref: 'D-2238', amount: 495, status: 'ok' },
    ],
  },
  {
    id: 'konson',
    name: 'Konson',
    category: 'Pije & ambalazhim',
    since: '2022',
    contact: 'Elira Shehu',
    phone: '+355 67 118 9034',
    paymentTerms: '30 ditë',
    deliveryDays: 'E mërkurë',
    spend30d: 1640,
    onTimePct: 100,
    items: [
      {
        name: 'Ujë mineral 0,5 L',
        unitPrice: 0.32,
        unit: 'copë',
        changePct: 0,
      },
      { name: 'Kuti take-away', unitPrice: 0.18, unit: 'copë', changePct: 5.9 },
      {
        name: 'Verë e bardhë e shtëpisë',
        unitPrice: 4.6,
        unit: 'L',
        changePct: 0,
      },
    ],
    deliveries: [
      { date: '08 Tet', ref: 'D-2266', amount: 720, status: 'ok' },
      { date: '01 Tet', ref: 'D-2219', amount: 690, status: 'ok' },
    ],
  },
];

const OIL_ITEMS = MENU_ITEMS.filter((i) => i.oilLitres > 0).map((i) => i.id);

export const INGREDIENTS: Ingredient[] = [
  {
    name: 'Vaj ulliri, ekstra i virgjër',
    supplierId: 'premio',
    unitPrice: 9.2,
    unit: 'L',
    changePct: 15.0,
    usedIn: OIL_ITEMS,
    status: 'ok',
  },
  {
    name: 'Gjoks pule',
    supplierId: 'savory',
    unitPrice: 7.6,
    unit: 'kg',
    changePct: 4.1,
    usedIn: ['chicken'],
    status: 'crit',
  },
  {
    name: 'Karkaleca 16/20',
    supplierId: 'elkos',
    unitPrice: 14.8,
    unit: 'kg',
    changePct: 5.7,
    usedIn: ['shrimp'],
    status: 'ok',
  },
  {
    name: 'Koce e freskët',
    supplierId: 'elkos',
    unitPrice: 13.6,
    unit: 'kg',
    changePct: 2.0,
    usedIn: ['bream'],
    status: 'low',
  },
  {
    name: 'Mish qengji i grirë',
    supplierId: 'savory',
    unitPrice: 16.9,
    unit: 'kg',
    changePct: 2.4,
    usedIn: ['kofta'],
    status: 'ok',
  },
  {
    name: 'Djathë feta, DOP',
    supplierId: 'kosmonte',
    unitPrice: 9.8,
    unit: 'kg',
    changePct: 3.2,
    usedIn: ['salad'],
    status: 'exp',
  },
  {
    name: 'Burrata',
    supplierId: 'kosmonte',
    unitPrice: 4.8,
    unit: 'copë',
    changePct: 0,
    usedIn: ['burrata'],
    status: 'ok',
  },
  {
    name: 'Mascarpone',
    supplierId: 'kosmonte',
    unitPrice: 6.2,
    unit: 'kg',
    changePct: 1.0,
    usedIn: ['cake', 'tiramisu'],
    status: 'ok',
  },
  {
    name: 'Miell, tip 00',
    supplierId: 'premio',
    unitPrice: 1.1,
    unit: 'kg',
    changePct: 0,
    usedIn: ['focaccia', 'cake'],
    status: 'ok',
  },
  {
    name: 'Oriz bomba',
    supplierId: 'premio',
    unitPrice: 2.4,
    unit: 'kg',
    changePct: 0,
    usedIn: ['chicken'],
    status: 'ok',
  },
  {
    name: 'Qiqra të thata',
    supplierId: 'premio',
    unitPrice: 2.1,
    unit: 'kg',
    changePct: -1.4,
    usedIn: ['hummus', 'kofta'],
    status: 'ok',
  },
  {
    name: 'Domate rrushi',
    supplierId: 'elkos',
    unitPrice: 2.1,
    unit: 'kg',
    changePct: -6.0,
    usedIn: ['salad', 'burrata'],
    status: 'ok',
  },
  {
    name: 'Limonë',
    supplierId: 'elkos',
    unitPrice: 2.2,
    unit: 'kg',
    changePct: -8.3,
    usedIn: ['lemonade', 'hummus', 'bream'],
    status: 'low',
  },
];

/** Stock at the main location (Ruzafa); other locations scale it. */
export const STOCK: StockItem[] = [
  {
    key: 'oil',
    name: 'Vaj ulliri',
    unit: 'L',
    qty: 38,
    min: 15,
    supplierId: 'premio',
  },
  {
    key: 'chicken',
    name: 'Gjoks pule',
    unit: 'kg',
    qty: 11.5,
    min: 15,
    supplierId: 'savory',
  },
  {
    key: 'shrimp',
    name: 'Karkaleca',
    unit: 'kg',
    qty: 9,
    min: 5,
    supplierId: 'elkos',
  },
  {
    key: 'bream',
    name: 'Koce',
    unit: 'kg',
    qty: 9,
    min: 6,
    supplierId: 'elkos',
  },
  {
    key: 'lamb',
    name: 'Mish qengji',
    unit: 'kg',
    qty: 8,
    min: 5,
    supplierId: 'savory',
  },
  {
    key: 'feta',
    name: 'Djathë feta',
    unit: 'kg',
    qty: 4.5,
    min: 3,
    supplierId: 'kosmonte',
  },
  {
    key: 'burrata',
    name: 'Burrata',
    unit: 'copë',
    qty: 28,
    min: 10,
    supplierId: 'kosmonte',
  },
  {
    key: 'masc',
    name: 'Mascarpone',
    unit: 'kg',
    qty: 4.5,
    min: 2,
    supplierId: 'kosmonte',
  },
  {
    key: 'flour',
    name: 'Miell tip 00',
    unit: 'kg',
    qty: 22,
    min: 10,
    supplierId: 'premio',
  },
  {
    key: 'rice',
    name: 'Oriz',
    unit: 'kg',
    qty: 14,
    min: 6,
    supplierId: 'premio',
  },
  {
    key: 'chick',
    name: 'Qiqra',
    unit: 'kg',
    qty: 9,
    min: 4,
    supplierId: 'premio',
  },
  {
    key: 'tomato',
    name: 'Domate',
    unit: 'kg',
    qty: 16,
    min: 8,
    supplierId: 'elkos',
  },
  {
    key: 'lemon',
    name: 'Limonë',
    unit: 'kg',
    qty: 6,
    min: 4,
    supplierId: 'elkos',
  },
];

/** Maps a purchase-order line name to the tracked stock item it refills. */
export function stockKeyFor(name: string): string | null {
  const rules: [RegExp, string][] = [
    [/vaj ulliri/i, 'oil'],
    [/pule/i, 'chicken'],
    [/karkalec/i, 'shrimp'],
    [/koce/i, 'bream'],
    [/qengji/i, 'lamb'],
    [/feta/i, 'feta'],
    [/burrata/i, 'burrata'],
    [/mascarpone/i, 'masc'],
    [/miell/i, 'flour'],
    [/oriz/i, 'rice'],
    [/qiqra/i, 'chick'],
    [/domate/i, 'tomato'],
    [/limon/i, 'lemon'],
  ];
  return rules.find(([re]) => re.test(name))?.[1] ?? null;
}

const po = (
  ref: string,
  supplierId: string,
  date: string,
  status: PurchaseOrder['status'],
  lines: [string, string, number, number, number?, number?][],
  note?: string,
): PurchaseOrder => ({
  ref,
  supplierId,
  date,
  status,
  note,
  lines: lines.map(
    ([name, unit, orderedQty, unitPrice, receivedQty, invoicePrice]) => ({
      name,
      unit,
      orderedQty,
      unitPrice,
      receivedQty,
      invoicePrice,
    }),
  ),
});

export const PURCHASE_ORDERS: PurchaseOrder[] = [
  po('D-2296', 'savory', '13 Tet', 'today', [
    ['Gjoks pule', 'kg', 20, 7.6],
    ['Mish qengji, shpatull', 'kg', 6, 16.9],
  ]),
  po('D-2297', 'elkos', '13 Tet', 'today', [
    ['Domate rrushi', 'kg', 15, 2.1],
    ['Limonë', 'kg', 8, 2.2],
    ['Karkaleca 16/20', 'kg', 6, 14.8],
    ['Koce e freskët', 'kg', 8, 13.6],
  ]),
  po('P-1039', 'kosmonte', '15 Tet', 'sent', [
    ['Djathë feta, DOP', 'kg', 6, 9.8],
    ['Mascarpone', 'kg', 4, 6.2],
    ['Burrata', 'copë', 20, 4.8],
  ]),
  po('D-2291', 'premio', '12 Tet', 'ok', [
    ['Vaj ulliri, ekstra i virgjër', 'L', 40, 8.0, 40, 9.2],
    ['Oriz bomba', 'kg', 10, 2.4, 10, 2.4],
    ['Miell, tip 00', 'kg', 25, 1.1, 25, 1.1],
  ]),
  po('D-2289', 'elkos', '12 Tet', 'ok', [
    ['Domate rrushi', 'kg', 12, 2.1, 12, 2.1],
    ['Limonë', 'kg', 6, 2.2, 6, 2.2],
    ['Patëllxhan', 'kg', 10, 2.3, 10, 2.3],
  ]),
  po('D-2288', 'kosmonte', '12 Tet', 'ok', [
    ['Djathë feta, DOP', 'kg', 8, 9.5, 8, 9.8],
    ['Kos grek', 'kg', 10, 3.1, 10, 3.1],
    ['Mocarela', 'kg', 15, 8.4, 15, 8.4],
  ]),
  po(
    'D-2283',
    'savory',
    '11 Tet',
    'short',
    [
      ['Gjoks pule', 'kg', 25, 7.3, 21, 7.3],
      ['Mish qengji, shpatull', 'kg', 8, 16.9, 8, 16.9],
      ['Sallam chorizo', 'kg', 5, 11.4, 5, 11.4],
    ],
    'Erdhi 2 orë me vonesë · 4 kg pulë mungonin',
  ),
  po('D-2270', 'savory', '9 Tet', 'ok', [
    ['Gjoks pule', 'kg', 30, 7.3, 30, 7.3],
    ['Proshutë e regjur', 'kg', 4, 21.0, 4, 21.0],
  ]),
  po('D-2266', 'konson', '8 Tet', 'ok', [
    ['Ujë mineral 0,5 L', 'copë', 600, 0.32, 600, 0.32],
    ['Kuti take-away', 'copë', 1000, 0.17, 1000, 0.18],
    ['Verë e bardhë e shtëpisë', 'L', 30, 4.6, 30, 4.6],
  ]),
];

/** Delivery dates offered when placing an order. */
export const ORDER_DATES = [
  { id: '14', label: 'Nesër · E mër 14 Tet', long: 'e mërkurë, 14 tetor' },
  { id: '15', label: 'E enj 15 Tet', long: 'e enjte, 15 tetor' },
  { id: '16', label: 'E pre 16 Tet', long: 'e premte, 16 tetor' },
];

export const EXPENSE_CATEGORIES: Record<
  ExpenseCategory,
  { label: string; color: string }
> = {
  staff: { label: 'Personeli', color: 'var(--cat-staff)' },
  rent: { label: 'Qiraja', color: 'var(--cat-rent)' },
  util: { label: 'Shërbimet komunale', color: 'var(--cat-util)' },
  ops: { label: 'Operacionale', color: 'var(--cat-ops)' },
  admin: { label: 'Administrative', color: 'var(--cat-admin)' },
};

export const STAFF: StaffMember[] = [
  { name: 'Javier Ortiz', role: 'Shef kuzhine', grossMonthly: 3100 },
  { name: 'Carmen Vidal', role: 'Sous-chef', grossMonthly: 2450 },
  { name: 'Marta Ruiz', role: 'Menaxhere salle', grossMonthly: 2600 },
  { name: 'Lucía Romero', role: 'Kuzhiniere', grossMonthly: 1950 },
  { name: 'Pablo Ferrer', role: 'Kuzhinier', grossMonthly: 1950 },
  { name: 'Daniel Ortega', role: 'Ndihmës kuzhine', grossMonthly: 1600 },
  { name: 'Sofía Gil', role: 'Kamariere', grossMonthly: 1750 },
  { name: 'Hugo Marín', role: 'Kamarier', grossMonthly: 1750 },
  { name: 'Irene Soler', role: 'Kamariere', grossMonthly: 1750 },
  { name: 'Andrés Pons', role: 'Pjatalarës', grossMonthly: 1500 },
];

const exp = (
  name: string,
  category: ExpenseCategory,
  frequency: string,
  due: string,
  status: Expense['status'],
  amount: number,
  previousAmount: number,
): Expense => ({
  name,
  category,
  frequency,
  due,
  status,
  amount,
  previousAmount,
});

export const EXPENSES: Expense[] = [
  exp(
    'Qiraja e lokalit',
    'rent',
    'Mujore · kontratë deri 2029',
    '01 Tet',
    'paid',
    5200,
    5200,
  ),
  exp(
    'Energjia elektrike',
    'util',
    'Mujore · Iberdrola',
    '18 Tet',
    'due',
    1650,
    1540,
  ),
  exp('Ngrohja & gazi', 'util', 'Mujore · Naturgy', '22 Tet', 'due', 720, 580),
  exp('Uji', 'util', 'Dymujore, e ndarë për muaj', '28 Tet', 'due', 290, 290),
  exp(
    'Mbeturinat & riciklimi',
    'util',
    'Mujore · taksa komunale',
    '15 Tet',
    'due',
    180,
    180,
  ),
  exp('Interneti & telefoni', 'util', 'Mujore', '05 Tet', 'paid', 95, 95),
  exp(
    'Sigurimi i biznesit',
    'admin',
    'Vjetore, e ndarë për muaj',
    '01 Tet',
    'paid',
    340,
    340,
  ),
  exp(
    'Licencat & taksat lokale',
    'admin',
    'Vjetore, e ndarë për muaj',
    '31 Dhj',
    'paid',
    210,
    210,
  ),
  exp('Kontabiliteti', 'admin', 'Mujore', '10 Tet', 'paid', 280, 280),
  exp(
    'Softueri (POS, proffitmanager)',
    'admin',
    'Mujore',
    '03 Tet',
    'paid',
    160,
    160,
  ),
  exp(
    'Mirëmbajtja & riparimet',
    'ops',
    'Mesatare mujore',
    '—',
    'due',
    420,
    380,
  ),
  exp('Pastrimi & higjiena', 'ops', 'Mujore', '20 Tet', 'due', 310, 310),
  exp(
    'Lavanderia (çarçafë, përparëse)',
    'ops',
    'Javore',
    'Çdo të premte',
    'due',
    260,
    250,
  ),
  exp(
    'Marketingu & rrjetet sociale',
    'ops',
    'Mujore',
    '25 Tet',
    'due',
    450,
    450,
  ),
  exp('Licenca e muzikës', 'admin', 'Mujore', '01 Tet', 'paid', 70, 70),
];

/** Open days in October 2026 (closed on Mondays). */
export const OPEN_DAYS = [
  1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24,
  25, 27, 28, 29, 30, 31,
];
/** Revenue for the open days so far this month. */
export const REVENUE_BY_DAY = [
  2240, 2490, 2670, 2030, 2150, 2530, 2430, 2370, 1960, 2330,
];

/** Daily food cost % for the last 90 days (index 89 is today). */
export const FOOD_COST_SERIES = Array.from(
  { length: 90 },
  (_, i) =>
    29.1 +
    0.45 * Math.sin(i / 7) +
    0.25 * Math.sin(i / 2.2) +
    i * 0.004 +
    (i >= 88 ? 0.55 : 0),
);

export const TASKS: Task[] = [
  {
    id: 't1',
    title: 'Kontrollo temperaturat e frigoriferit dhe ngrirësit',
    category: 'Siguria ushqimore',
    priority: 'high',
    assignee: 'Lucía R.',
    due: '07:30',
    requiresNote: true,
  },
  {
    id: 't2',
    title: 'Inspekto freskinë e përbërësve dhe datat e skadimit',
    category: 'Siguria ushqimore',
    priority: 'high',
    assignee: 'Lucía R.',
    due: '08:00',
  },
  {
    id: 't4',
    title: 'Kontrollo pastërtinë dhe higjienën e kuzhinës',
    category: 'Pastrimi',
    priority: 'medium',
    assignee: 'Marco P.',
    due: '07:45',
    done: true,
    doneAt: '07:41',
    doneBy: 'Marco P.',
  },
  {
    id: 't6',
    title: 'Kontrollo pajisjet e gatimit',
    category: 'Pajisjet',
    priority: 'high',
    assignee: 'Marco P.',
    due: '08:15',
    done: true,
    doneAt: '08:02',
    doneBy: 'Marco P.',
  },
  {
    id: 't3',
    title: 'Verifiko që përbërësit kryesorë janë në stok',
    category: 'Inventari',
    priority: 'high',
    assignee: 'Lucía R.',
    due: '08:30',
  },
  {
    id: 't5',
    title: 'Përgatit vendet e punës',
    category: 'Përgatitja',
    priority: 'medium',
    assignee: 'Lucía R.',
    due: '08:45',
  },
  {
    id: 't7',
    title: 'Rishiko rezervimet dhe numrin e pritur të klientëve',
    category: 'Shërbimi',
    priority: 'low',
    assignee: 'Daniel O.',
    due: '09:00',
    done: true,
    doneAt: '07:55',
    doneBy: 'Daniel O.',
    note: '64 klientë për drekë, dy tavolina me 8 veta',
  },
  {
    id: 't8',
    title: 'Konfirmo specialitetet e ditës dhe disponueshmërinë e menusë',
    category: 'Shërbimi',
    priority: 'medium',
    assignee: 'Daniel O.',
    due: '09:15',
  },
];

export const PRIORITY_LABEL: Record<Task['priority'], string> = {
  high: 'e lartë',
  medium: 'mesatare',
  low: 'e ulët',
};

export const ISSUE_TYPES = ['Mungon përbërësi', 'Defekt pajisjeje', 'Tjetër'];

/** Opening checklist completion for the previous six days. */
export const CHECKLIST_HISTORY: [day: string, pct: number][] = [
  ['Mër', 100],
  ['Enj', 100],
  ['Pre', 88],
  ['Sht', 100],
  ['Die', 75],
  ['Hën', 100],
];

export const SALES_DATES = [
  {
    id: '11',
    label: 'E diel, 11 Tet',
    short: '11 Tet',
    file: 'shitjet_2026-10-11.csv',
  },
  {
    id: '10',
    label: 'E shtunë, 10 Tet',
    short: '10 Tet',
    file: 'shitjet_2026-10-10.csv',
  },
  {
    id: '9',
    label: 'E premte, 9 Tet',
    short: '9 Tet',
    file: 'shitjet_2026-10-09.csv',
  },
];

export const SALES_UPLOADS = [
  {
    date: '10 Tet',
    meta: 'shitjet_2026-10-10.csv · 236 porcione · 3.412 €',
    by: 'Marta Ruiz',
  },
  {
    date: '9 Tet',
    meta: 'shitjet_2026-10-09.csv · 214 porcione · 3.088 €',
    by: 'Marta Ruiz',
  },
  {
    date: '8 Tet',
    meta: 'shitjet_2026-10-08.csv · 198 porcione · 2.870 €',
    by: 'Elena Navarro',
  },
];

export const SALES_SAMPLE_CSV = [
  'artikulli;sasia;cmimi',
  'Focaccia me perime të pjekura;16;7,50',
  'Sallatë mesdhetare;22;11,50',
  'Burrata me domate fshati;13;13,00',
  'Humus me pita të ngrohtë;24;8,00',
  'Pasta me karkaleca dhe hudhër;18;18,50',
  'Tas me pulë në skarë;28;14,00',
  'Koce në skarë;10;22,00',
  'Qofte qengji;9;19,00',
  'Kek me vaj ulliri;8;7,00',
  'Tiramisu;11;7,50',
  'Limonadë e shtëpisë;31;4,00',
  'Kafe ekspres;40;1,60',
  'Ujë mineral 0,5 L;35;2,00',
].join('\n');
