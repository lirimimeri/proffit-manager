# proffitmanager: UI design spec

Source: Claude Design export in `design/`, which is a read-only reference.
**Source of truth:** `design/proffitmanager.dc.html` (1844 lines: template plus the prototype script with mock data and logic).

| File | Status |
| --- | --- |
| `proffitmanager.dc.html` | **Current app.** Build from this. |
| `proffitmanager Brand.dc.html` | Logo rules only. Its blue (#2B62E8) is **not** used; the app's green wins (decided 2026-10-18). |
| `proffitmanager v1 (Modernist).dc.html` | Superseded (left sidebar, square corners, red accent). Reference only. |
| `_ds/modernist-…/styles.css`, `readme.md` | Base "Modernist" design system. The app overrides most of its tokens (see §1). |
| `version_original_clean-….jpg` | Unrelated photo of a "cpit" poster. Ignore. |
| `support.js` | The Claude Design runtime (`<x-dc>`, `sc-if`, `sc-for`). Not ported. |

Decisions:
- Green accent.
- Main-file layout.
- **Albanian only, hard-coded strings** (`lang="sq"`, `LOCALE_ID = 'sq'` for dates).
- **Numbers in German format** (`12.345,50 €`) via the shared pipes in `@pm/ui` (`eur`, `eurInt`, `pct`, …), configured once in `NUMBER_LOCALE` (`libs/shared/models/src/lib/format.ts`).
- The app is `apps/app`; `web` is reserved for the public site.
- Material 3 theming (`mat.theme`) is pinned to the tokens below.

---

## 1. Design tokens

The effective tokens are the base `styles.css` plus the app's `:root` overrides at `proffitmanager.dc.html:16-17`.

**Color**
| Token | Value | Use |
| --- | --- | --- |
| `--color-bg` | #f5f7fa | page |
| `--surface` | #ffffff | cards and panels |
| `--color-surface` | #eef1f5 | dialogs, subtle fills |
| `--color-text` | #1d2330 | ink |
| `--color-accent` | **#1f6b45** | brand green: primary actions, "good" |
| accent ramp 100→900 | #eaf4ee #d3e8db #acd2ba #74b08b #2f8a5a #185a3a #12482e #0d3622 #082417 | tints, hover (600), pressed (700), text on tints (700–800) |
| neutral ramp 100→900 | #f6f7f9 #e9ecf1 #d5dae2 #b6bdc8 #959dab #77808f #5b6372 #414857 #2b313d | muted text is 700, body-secondary is 800 |
| `--line` / `--line-strong` / `--color-divider` | text at 9% / 18% / 16% | 1px borders, table rules |
| `--warn` / `-bg` / `-fg` | #c98a10 / #fdf3dc / #7a4a00 | warnings, price rises |
| `--crit` / `-bg` / `-fg` | #d2452c / #fdeae5 / #a1260f | critical, margin drops |

Extra palettes found in the script:
- **Expense categories:** staff #2f8a5a, rent #3b63c4, utilities #14807e, ops #8a4fa0, admin #b8692a.
- **Supplier avatar tints** (bg/ink pairs): #e7f1ea/#1f6b45, #fbeee0/#8a4b12, #e6eefb/#24448a, #f3e8f6/#6b2d7a, #e5f3f3/#14605f.
- **Menu "puzzle" quadrant:** #8a4fa0 (ink #6b2d7a, bg #f3e8f6).

**Type:** Archivo (Google Fonts, weights 400/500/600/700), with headings at 700. Use `font-variant-numeric: tabular-nums` app-wide.
- Page h1: 30–34px.
- Section h3: 17px.
- KPI value: 26px/700 at −0.02em.
- Label: 12px in neutral-700.
- Eyebrow: 11–12px uppercase, letter-spacing 0.06–0.08em.

**Shape and elevation**
- Radii: `sm` 6, `md` 10, `lg` 16. Cards are 16, inner tiles 12–14, dialogs 20, pills 999.
- Shadows: `md` is `0 4px 14px` (text at 8%), `lg` is `0 16px 40px` (text at 14%).
- Spacing scale: 4, 8, 12, 16, 24, 32. Page padding is 28px 24px 64px, gaps between sections are 24–32px, and the gap between cards is 12px.

**Interaction:**
- Clickable cards: border goes to accent-300 and gains `shadow-md` on hover.
- Rows: accent-100 background on hover.
- Focus: `:focus-visible` gets a 2px accent outline.
- Disabled: opacity 0.45.
- Icons: Lucide, drawn as inline SVG with a 2px stroke.

**Logo** (an inline wordmark, not an image): lowercase "pro**ff**itmanager". "proffit" is weight 700 and "manager" is 400. The `ff` sits on an accent block with a 5px radius. The app icon is "ff" on an accent square.

## 2. Shell and roles

**Header** (sticky, background blurred, bottom border is `--line`):
- Row 1: logo · location select · date and time (only when width > 1100) · role switcher (a prototype-only segmented control) · notifications bell with count and dropdown · avatar button (goes to settings).
- Row 2: horizontally scrollable **pill nav** · the pinned "Detyrat ditore" button (a conic progress ring, "Detyrat ditore", and a done/total pill).
- The design has a prop with three task-indicator variants (A tab, **B pinned button = default**, C progress strip). Build B; C's strip markup is at lines 83-95 if needed.

**Roles:**
| Role | User (mock) | Nav |
| --- | --- | --- |
| `owner` (Pronari) | Elena Navarro · all locations | full |
| `manager` (Menaxheri) | Daniel Ortega · restaurant manager | full |
| `employee` (Stafi) | Lucía Romero · cook, opening shift | only "Detyrat e sotme" and "Inventari", no bell |

**Locations:** "Ruzafa, Valencia" and "El Cabanyal, Valencia". Switching location changes the inventory value and the low-stock count.

**Nav (routes):**
- overview "Përmbledhje"
- inventory "Inventari"\*
- sales "Shitjet ditore"
- deliveries "Dorëzimet & Blerjet"
- menus "Menutë & Përbërësit"
- impact "Përfitueshmëria"
- suppliers "Furnitorët"
- expenses "Shpenzimet"
- tasks "Detyrat ditore"
- reports "Raportet"\*
- settings "Cilësimet"\*

\* These three are placeholders in the design: a card with the title, the text "nuk përfshihet në fazën e parë…" and a "Kthehu" button.

**Global overlays:**
- Toast: bottom-left, dark, auto-hides after 4.5s, optional "Zhbëj" (undo).
- Notifications dropdown: 440px wide, uses the same item shape as the attention cards.
- Dialogs: report issue, create order.

## 3. Screens

### 3.1 Overview: "Qendra e kontrollit" (lines 100-222)
- **Header:** eyebrow, then "Mirëmëngjes, {first}", then a range control (7, 30 or 90 days).
- **Quick actions:**
  - Regjistro dorëzim (primary)
  - Shto përbërës
  - Krijo artikull menuje
  - Shiko detyrat
- **"Kërkon vëmendje" grid:** cards with a minimum width of 340px. Each card has a severity dot and label (Kritike/Paralajmërim/Info), a category, title, body, impact, and an action link.
- **6 KPI tiles**, each with a label, value, delta (toned), sparkline with area fill, and comparison text:
  - inventory value
  - food cost %
  - average gross margin
  - ingredient cost change
  - low-stock ingredients
  - items affected by price rises
- **Food cost % chart:** an area line over 90 days with a dashed 30% target line, a warn-colored marker at the price change, and a callout in the top-left.
- **"Fitimi bruto sipas artikullit":** horizontal bars with an "Vlerësim" (estimate) tag.
- **"Ndryshimet e çmimeve të përbërësve" table:** ingredient, supplier, previous, latest, change.
- **"Rëniet më të mëdha të marzhit" list:** item, change in percentage points, margin from → to.

### 3.2 Impact: price-change impact (lines 224-329)
- Back link, tags, and a sentence-style h1 ("Vaji i ullirit … u rrit 15,0%. Prek N artikuj…").
- Six stat tiles.
- **Affected items table:**
  - a metric segmented control: margin / cost / food cost (it changes the three middle column headers)
  - a sort select
  - rows that can be selected and are highlighted when selected
  - a monthly impact bar in crit color
- **Aside:** the selected item's recipe cost table (before → now, with the changed line highlighted), followed by the **what-if** panel:
  - a number input plus a range slider for the test price
  - current margin vs. test margin
  - gross profit per portion, the monthly change, and the price that restores the old margin
  - buttons: "Shëno për rishikim" (toggle), "Provo €X", "Rivendos"

### 3.3 Daily tasks, manager view (lines 331-404)
- Title "Lista e hapjes", shift info, and an "Ndrysho shabllonin" button.
- Checklist summary cards with a progress bar.
- **Task table:** task (category, priority, optional note or issue), assignee, due time, status tag.
- **Aside:** reported issues (with an empty state), a 7-day history bar chart, and a checkbox for "show checklist first on staff login".

### 3.4 Daily tasks, employee view (lines 406-456): mobile-first, max width 640px
- Progress card showing %, done, left, and overdue.
- Filter: "mine" or "all".
- Large tap rows (min height 72px) with a 32px checkbox.
- Tasks with `reqNote` expand to an inline note input and a "Shëno si kryer" button. Marking a task done shows a toast with undo.
- A "Raporto një problem" button opens the report dialog. The dialog has a task select, an issue-type segmented control and a textarea.

### 3.5 Suppliers (lines 458-562)
- Filter pills and four stat tiles.
- **Two panes:**
  - supplier cards: avatar tint, name, category, spend, status pill
  - detail: header with "Kontakto" and "Krijo porosi" buttons, an alert banner (warn or crit) with a "Shiko ndikimin" link, four fact tiles, a supplied-items table with a 30-day sparkline, and recent deliveries with status pills
- "Krijo porosi" opens the **order dialog**:
  - delivery date pills
  - lines with − / qty / + steppers
  - a note to the supplier
  - a sticky footer with the total (excl. VAT) and "Dërgo porosinë"
  - a success state

### 3.6 Expenses (lines 564-713)
- **Hero panel:**
  - today's gross profit target (44px) and the implied revenue
  - pace pill
  - net profit goal pills (€0 / 3k / 6k / 9k) and the formula text
  - four stat tiles: break-even per day, fixed costs per month, margin after variable costs, net projection
- **Daily gross profit bar chart** (October): above target in accent-500, below target in warn, future days as a faint tint, plus a dashed target line.
- **Month-to-date progress bar** with a black "where we should be" marker.
- **Expenses table:**
  - inline add form: name, category, amount per month
  - category filter chips with colored dots
  - columns: name+frequency, category, due, paid/due status, change, €/month
  - fixed-costs total row
- **Aside:** "Ku shkojnë paratë" stacked bar with a legend, and a staff list (cost = gross salary × 1.30).

### 3.7 Menus & ingredients (lines 715-868)
- View toggle (Menu / Ingredients) and four stat tiles.
- **Menu view:**
  - **menu-engineering scatter** (popularity × margin) with four tinted quadrants: Yje (stars), Kuaj pune (workhorses), Enigma (puzzles), Për rishikim (to review). Dots can be clicked.
  - dish detail: class pill, three facts, recipe cost bars (olive-oil lines in warn), and a "Provo një çmim tjetër" slider with "Apliko çmimin"
  - "Të gjitha pjatat" table with category pills
- **Ingredients view:** search box, filter pills, and a table with these columns:
  - ingredient
  - supplier (link)
  - price
  - 30-day sparkline with change
  - used-in chips (link to the dish)
  - stock status pill

### 3.8 Daily sales: POS CSV import (lines 870-992), a three-step wizard
1. **Upload:**
   - date pills
   - a drag-and-drop zone that also opens a file picker (`.csv` or `.txt`)
   - "Provo me skedarin shembull" and "Shkarko shabllonin CSV"
   - recent uploads list
2. **Review:**
   - file bar
   - four stats
   - parsed rows, with match status
   - stock impact bars: before, after, and a minimum marker
   - "Përditëso stokun"
3. **Done:** success card, plus a "Duhen porositur" (needs ordering) list with "Porosit" buttons.

CSV parsing:
- The separator is auto-detected: `;`, tab, or `,`.
- Columns are `artikulli;sasia;cmimi`, and price is optional.
- Decimals use a comma.
- Item names are matched after removing accents.

### 3.9 Deliveries & purchases (lines 994-1106)
- Filter pills and four stats.
- **Purchase-order cards:** supplier · ref, meta, total, status pill.
- **PO detail** has two modes:
  - Read-only: a lines table and a "Fillo marrjen e mallit" button.
  - **Receiving:** per line, ordered, a received stepper, the invoice price, and a damaged checkbox. Also a photo or PDF of the invoice, a comparison total, and "Konfirmo marrjen".
- "Blerjet sipas furnitorit · tetor" bar list.

## 4. Shared components → Angular

| Design pattern | Implementation |
| --- | --- |
| Header, pill nav, pinned task button | custom `pm-shell`, `pm-nav-pills` (`routerLinkActive`) |
| Location select, sort select | `mat-select` (themed: 10px radius, white fill) |
| Segmented control (`.seg`) | `mat-button-toggle-group` restyled |
| Filter pills | custom `pm-chip-filter` (or `mat-chip-listbox` restyled) |
| Card/panel (white, 1px line, 16px radius) | custom `pm-panel` |
| KPI / stat tile (+ optional sparkline) | `pm-stat-tile`, `pm-sparkline` (inline SVG) |
| Attention / notification card | `pm-alert-card` (severity: crit / warn / info) |
| Status pill / tag | `pm-pill` with `tone` = accent / warn / crit / neutral |
| Data table | `mat-table` restyled (11px uppercase header, 1px row rules, row hover) |
| Progress bar, bar list, stacked bar | `pm-progress`, `pm-bar-list` (CSS) |
| Charts: area line, daily bars, scatter quadrant, 7-day bars | custom SVG/CSS components, no chart library needed |
| Avatar / initials tile | `pm-avatar` (circle or rounded square, tint pair) |
| Qty stepper | `pm-stepper` |
| Range + number "what-if" | `mat-slider` and `matInput` |
| Dropzone | `pm-dropzone` |
| Dialogs | `MatDialog` (20px radius, `shadow-lg`) |
| Toast with undo | `MatSnackBar` with a custom dark component, bottom-left, 4.5s |
| Wizard steps | custom `pm-steps` pill indicator |

## 5. Data model (→ `libs/shared/models`, later the NestJS DTOs)

- `User { id, name, firstName, initials, role: 'owner'|'manager'|'employee', title }`
- `Location { id, label, inventoryValue, lowStockCount }`
- `Supplier { id, name, category, since, contact, phone, paymentTerms, deliveryDays, spend30d, onTimePct, alert?: { level: 'warn'|'crit', text, linkToImpact? } }`
- `SupplierItem { supplierId, name, unitPrice, unit, change30dPct, history[] }`
- `Ingredient { id, name, supplierId, unit, price, change30dPct, usedIn: menuItemId[], stockStatus: 'ok'|'low'|'crit'|'exp' }`
- `StockLevel { ingredientId, locationId, qty, min, unit }`, with status `Mbaroi` (≤0), `Nën minimum` (<min), `Afër minimumit` (<1.4×min) or `Në rregull`
- `MenuItem { id, name, shortName, category, price, soldPerMonth, recipe: RecipeLine[] }` · `RecipeLine { ingredientId|name, qtyPerPortion, cost }`
- `PurchaseOrder { ref, supplierId, date, status: 'sent'|'today'|'ok'|'short', note?, lines: { name, unit, orderedQty, unitPrice, receivedQty?, invoicePrice?, damaged? }[] }`
- `PriceChange { ingredientId, supplierId, prev, now, changePct, date, deliveryRef }`
- `Expense { id, name, category: 'staff'|'rent'|'util'|'ops'|'admin', frequency, due, status: 'paid'|'due', amountMonthly, prevAmount }`
- `StaffMember { name, role, grossMonthly }`
- `Task { id, title, category, priority: 'e lartë'|'mesatare'|'e ulët', assignee, due, requiresNote?, done?, doneAt?, doneBy?, note?, issue? }`
- `Issue { taskId, type, note, by, at }`
- `Alert { severity: 'Kritike'|'Paralajmërim'|'Info', category, title, body, impact, actionLabel, target }`
- `SalesUpload { date, fileName, rows: { name, qty, price, menuItemId? }[], portions, revenue, by }`

## 6. Business formulas (from the prototype script)

- Recipe cost = Σ ingredient cost per portion.
- **Gross margin** = (price − recipe cost) ÷ price.
- Food cost % = recipe cost ÷ price, with a target of 30%.
- Monthly impact = −Δcost × soldPerMonth (September POS volume).
- **Inventory valuation** is the weighted average cost, for example (12 L × €8,00 + 40 L × €9,20) ÷ 52. Past purchase records are never rewritten.
- Restore-margin price = cost ÷ (1 − old margin). The suggested price targets a 72% margin.
- **Menu engineering:**
  - sold ≥ average and margin ≥ average → Yll (star)
  - sold ≥ average and margin < average → Kalë pune (workhorse)
  - sold < average and margin ≥ average → Enigmë (puzzle)
  - otherwise → Për rishikim (to review)
- **Expenses:**
  - margin after variable costs = 1 − food cost % − 1.5% card fees
  - break-even revenue per day = fixed costs ÷ that margin ÷ open days
  - daily gross profit target = (fixed costs + net goal) ÷ open days, recalculated against what has been achieved month-to-date
- Staff cost = gross salary × 1.30 (employer contributions).
- Alerts fire on a price move of 10% or more, stock below minimum, or critical tasks left undone.

## 7. Out of scope for phase 1 (as in the design)
- Screens: Inventory, Reports, Settings.
- Actions that the design only answers with a "nuk përfshihet në këtë fazë" toast:
  - recording a delivery
  - adding an ingredient
  - the menu builder
  - editing task templates
- Real authentication. The role switcher stays as a dev-only control.
