// Domain entities for proffitmanager. These are the contract between the
// Angular app (mock services today) and the NestJS API later.

export type Role = 'owner' | 'manager' | 'employee';

export interface User {
  id: string;
  name: string;
  firstName: string;
  initials: string;
  role: Role;
  /** Job title shown under the avatar, e.g. "Menaxher restoranti". */
  title: string;
  /** Short name used on task assignments, e.g. "Lucía R.". */
  shortName: string;
}

export interface Location {
  id: string;
  label: string;
  inventoryValue: number;
  lowStockCount: number;
}

export type Severity = 'crit' | 'warn' | 'info';
export type Tone = 'accent' | 'warn' | 'crit' | 'neutral';

export interface SupplierItem {
  name: string;
  unitPrice: number;
  unit: string;
  /** Price change over the last 30 days, in percent (15 = +15%). */
  changePct: number;
}

export type SupplierDeliveryStatus = 'ok' | 'late' | 'pending' | 'sent';

export interface SupplierDelivery {
  date: string;
  ref: string;
  amount: number;
  status: SupplierDeliveryStatus;
}

export interface Supplier {
  id: string;
  name: string;
  category: string;
  since: string;
  contact: string;
  phone: string;
  paymentTerms: string;
  deliveryDays: string;
  spend30d: number;
  onTimePct: number;
  alert?: { level: 'warn' | 'crit'; text: string; linksToImpact?: boolean };
  items: SupplierItem[];
  deliveries: SupplierDelivery[];
}

export type MenuCategory = 'Antipasta' | 'Pjata kryesore' | 'Ëmbëlsira' | 'Pije';

export interface RecipeLine {
  name: string;
  /** Cost per portion in EUR. */
  cost: number;
}

export interface MenuItem {
  id: string;
  name: string;
  shortName: string;
  category: MenuCategory;
  price: number;
  soldPerMonth: number;
  /** Olive oil per portion in litres; priced separately because it is the tracked price change. */
  oilLitres: number;
  recipe: RecipeLine[];
  /** Stock consumed per portion, keyed by StockItem.key. */
  stockUse: Record<string, number>;
  /** Flagged from the impact screen for a price review (no price change yet). */
  inPriceReview?: boolean;
}

/** Body of `PATCH /api/menu/items/:id`. */
export interface MenuItemPatch {
  price?: number;
  inPriceReview?: boolean;
}

export type IngredientStatus = 'ok' | 'low' | 'crit' | 'exp';

export interface Ingredient {
  name: string;
  supplierId: string;
  unitPrice: number;
  unit: string;
  changePct: number;
  usedIn: string[];
  status: IngredientStatus;
}

export interface StockItem {
  key: string;
  name: string;
  unit: string;
  qty: number;
  min: number;
  supplierId: string;
}

export type StockLevel = 'out' | 'below' | 'near' | 'ok';

export type PoStatus = 'sent' | 'today' | 'ok' | 'short';

export interface PoLine {
  name: string;
  unit: string;
  orderedQty: number;
  unitPrice: number;
  receivedQty?: number;
  invoicePrice?: number;
}

export interface PurchaseOrder {
  ref: string;
  supplierId: string;
  date: string;
  status: PoStatus;
  note?: string;
  receiveMessage?: string;
  lines: PoLine[];
}

export type ExpenseCategory = 'staff' | 'rent' | 'util' | 'ops' | 'admin';

export interface Expense {
  name: string;
  category: ExpenseCategory;
  frequency: string;
  due: string;
  status: 'paid' | 'due';
  amount: number;
  previousAmount: number;
}

export interface StaffMember {
  name: string;
  role: string;
  grossMonthly: number;
}

export type TaskPriority = 'high' | 'medium' | 'low';

export interface TaskIssue {
  type: string;
  note: string;
}

export interface Task {
  id: string;
  title: string;
  category: string;
  priority: TaskPriority;
  assignee: string;
  due: string;
  requiresNote?: boolean;
  done?: boolean;
  doneAt?: string;
  doneBy?: string;
  note?: string;
  issue?: TaskIssue;
}

export interface ReportedIssue {
  type: string;
  taskTitle: string;
  note: string;
  by: string;
  at: string;
}

export interface Alert {
  severity: Severity;
  category: string;
  title: string;
  body: string;
  impact: string;
  actionLabel: string;
  time: string;
  /** Router link to open; when absent the action shows `pendingMessage` instead. */
  link?: { path: string; query?: Record<string, string> };
  pendingMessage?: string;
}

export interface SalesRow {
  name: string;
  qty: number;
  price: number;
  menuItemId: string | null;
}

// ---- API session contract ----

/** Response of `POST /api/auth/login` and `POST /api/auth/refresh`. The refresh token travels in an httpOnly cookie. */
export interface AuthTokens {
  accessToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/** Response of `GET /api/me`: who is signed in, in which organization, and which locations they may see. */
export interface SessionInfo {
  user: User;
  organization: { id: string; name: string };
  locations: { id: string; label: string }[];
}
