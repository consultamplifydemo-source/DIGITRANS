# Drop 25 — Department dashboards (design)

Agreed with Amplify Consulting on 10 Dec 2026 (approach, widget lists, defaults and who sets them).

## Intent

The owner's words: "each department requires its dashboard, and each element in the dashboard display must be controllable for visibility. default visibility is linked to the user profile".

Today only Stores has a dashboard (`stores.dashboard`, Drop 9.6) and Purchase has a card (`po.dashboard`, Drop 19.87). Managers of the other departments open several lists to see where things stand. Each department gets one screen with its figures, charts and short lists. Each person sees what fits their job without setting anything, can tidy it, and an admin can make sure a person keeps seeing what matters.

## Goals

- Seven dashboard tiles: Sales, Purchase, Stores, Accounts, HR, Production and operations, Management.
- Every widget can be shown or hidden per person.
- What a person sees first comes from their job roles.
- The person arranges their own; the Super admin and the GM can set and lock widgets for someone.
- A widget never shows a figure the person may not see.

## Non-goals

- No drag-and-drop layout designer, no widgets a client builds.
- No new figures that the app does not already work out somewhere; widgets reuse the existing functions.
- No e-mailed dashboards.

## Anti-goals (a failure even if it works)

- A figure shown to someone without the right behind it (a sales executive seeing profit, an employee seeing payroll cost).
- A dashboard that takes more than a few seconds to show something, or breaks the 6-minute / 10-second limits (rule 7).
- One widget failing makes the whole dashboard fail.
- A raw code or English-only text on screen (rule 8).

## Constraints

- CLAUDE.md rules 2 (dictionary), 3 (one write path), 6 (the DigiTrans account shows as System), 7 (quotas), 8 (icons, captions in en/hi/ml, colour never the only signal).
- Modules and parts: a widget of a module or part that is off never shows (`user.modules`, `user.hiddenModules`, `dtPartsAllOff_`).
- Group companies: figures are always of the company in scope.
- Drop 24.3 is reworking Find in `Index.html` at the same time: keep the dashboard page in its own block and do not touch the Find code.

## Approaches considered

- **A. One dashboard engine shared by every department (picked).** A list of widgets in code; one action works out the widgets a person may see and has on; preferences in one table; the Stores dashboard and Purchase at a glance become ordinary widgets. More work upfront; a new widget is one entry, and rights and visibility cannot drift between departments.
- B. A separate dashboard for each department, built like the Stores one. Free to tailor each, but seven copies of the rights and visibility code, which drift and leak.
- C. Everything from the monthly reporting tables (C10). Fast, but monthly totals only (no live lists such as overdue bills or approvals waiting), and only where C10 is on. A uses C10's figures for trend charts when C10 is on.

## The design (as decided)

### Widgets

Each widget is an entry in `DASH_WIDGETS_` (new file `src/Dashboards.gs`):
`{ id, dept, kind: 'figure'|'chart'|'list', right (string or list, any of), mod (module code, optional), part (optional), slow (bool), open (page to open on tap, optional), fn(user, ctx) }`.

`fn` returns `{ value, compare, unit, rows, series, note, empty }` by kind. `ctx` is a per-call memo so widgets of one dashboard share table reads.

Departments (`dept`): `sales`, `purchase`, `stores`, `accounts`, `hr`, `ops`, `mgmt`.

| Dept | Widgets (right: the one its own screen uses) |
| --- | --- |
| Sales | Sales this month against last month; My target; Orders waiting for approval; Late orders; Overdue bills (total and top 5 customers); Quotations ending soon; 12-month sales chart |
| Purchase | Requests to act on; Orders waiting for approval; Late purchase orders; Supplier bills on hold; This month's spend by vendor (top 5); Vendors on watch; 12-month purchases chart |
| Stores | Stock value; Short now (to reorder); Expiring and expired; Batches on hold; Goods expected at the gate today; Giving from store waiting; 30-day in and out chart |
| Accounts | Cash and bank balances; Receivable and overdue; Payable and due this week (MSME first); GST and TDS due dates; Bills on hold; Profit this month; Bank matching to do |
| HR | Headcount; Present and absent today; Leave waiting; Coming this week; This month's payroll and where it stands; Open hiring; People serving notice |
| Production / operations | Work orders open and late (PRD); Material short (MRP); Output this month (PRD); Tickets open and overdue (TKT); Service jobs open (SVC) |
| Management | Sales, purchases and profit, this month against last; Cash and bank; Receivable and payable; Stock value; Headcount and payroll cost; Approvals waiting across the company; Sales against purchases over 12 months |

Each widget's right is the right of the screen or register it summarises (e.g. Profit: `fin.statement.view`; payroll cost: `hr.payroll_run.view`; stock value: `purchase.stock_balance.report`; headcount: `mdm.employee.view`). A widget opens its screen when tapped, filtered where that screen can be (Overdue bills → Bills › Overdue).

A widget is **allowed** for a person when: they hold its right (any of), its module is on and not hidden for them, its part is on. Allowed is checked on the server for every call; nothing else can widen it.

### Defaults from the job roles

Each widget has a list of default role codes. They live in the dictionary (`wb.py` sheet `dash_widget`: widget id, department, default roles, order, captions in three languages) and are copied by setupAll into a cfg tab `cfg.dashboard_widget` (one row per widget per company: `widget_id`, `dept`, `default_roles`, `sort`, `tuned_by`, `tuned_at`). setupAll adds new widgets and updates rows nobody tuned; a row DigiTrans tuned (`tuned_by` set) is left alone.

A widget is **on by default** for a person when one of their current roles is in its default roles. For a role in none of the lists (a client's own role), every allowed widget of the dashboard of that role's department is on (D1 → mgmt, D2 → accounts, D3 → sales, D4 → purchase and stores, D5 → ops, D6 → hr). Starting lists: the department's roles of `DEPT_ROLES` for its own dashboard; OWNER and GM for Management; job roles (`JOB_ROLES`) by their department.

DigiTrans tunes a client's defaults on the Modules page (a card "Dashboard defaults": per widget, the roles it starts on for; DigiTrans only, a reason, logged as switch).

### Preferences and locks

New table `mdm.user_widget` (company-scoped, standard columns): `user_id`, `widget_id`, `shown` (bool), `sort` (number, blank = the default order), `locked` (bool), `set_by` (user), `reason` (text, needed when an admin sets or locks). Unique `user_id, widget_id`.

Visible = allowed AND (row ? row.shown : on by default). A locked row cannot be changed by the person. Locked hidden means the person cannot show it; locked shown means they cannot hide it (still only while allowed).

- **The person:** Arrange on the dashboard: a switch per allowed widget, up and down to reorder, Back to my defaults (removes their own unlocked rows). Action `dash.arrange` {dept, items: [{id, shown, sort}]}, through `Tx.run`.
- **Admin:** new right `mdm.user_widget.lock` (CLIENT_SUPER, GM; the DigiTrans account by being DigiTrans). On Users › Access, a Dashboards card lists the person's allowed widgets by dashboard: From role / Show / Hide, and a Lock tick; reason required. Action `dash.setFor` {userId, items: [{id, shown, locked}], reason}. Nobody sets their own locks; the DigiTrans account is not listed (as on Access); the person is told by a notice.

### Tiles and the page

Tiles `dash_sales`, `dash_purchase`, `dash_stores`, `dash_accounts`, `dash_hr`, `dash_ops`, `dash_mgmt`, in a Dashboards group on Home (or each in its department's group, builder's call). A tile shows when the person has at least one allowed widget there. The existing `stores_dash` tile becomes `dash_stores` (its old page stays reachable from it as its widgets).

One page `PAGES.dash` {dept}: cards in a grid (one column on a phone, two or three on desktop), each card with an icon, caption, the figure or chart or up to 5 rows, and a padlock when locked. Arrange button and Help in the header.

Two calls (`callAll`): `dash.get {dept, slow: false}` returns the layout (visible widgets in order) and the quick widgets' data; `dash.get {dept, slow: true}` the slow ones (charts, 12-month series). Each widget's `fn` is wrapped: an error gives that card "Could not be worked out" and the rest still show. Charts drawn in SVG in the page as the Stores dashboard does (`sdTrend`, `sdBars`); 12-month series from `rpt.monthly_fact` when C10 is on, else worked out.

### Captions, Help, names

Captions `dash.*` (widget names, Arrange, Back to my defaults, Locked by …, Could not be worked out) in en/hi/ml in `wb.py`. One Help topic `dashboards` (tiles: all seven; pages: dash) with steps and what-ifs (why a widget is missing, a padlock, Back to my defaults, who can lock), in three languages; glossary not needed. Names through `dtNames_()` (rule 6).

### Tests

- `tests/sim/drop25.js`: for each of the starting roles, the visible widgets equal the defaults; no widget without its right (crawl every widget for every role: allowed ⇒ right held); module off hides; person hide/show/reorder; locked cannot be changed by the person; admin lock with reason; DigiTrans tuned defaults survive setupAll; one failing widget leaves the rest; figures of a few widgets checked by hand against their screens.
- `tests/sim/ui25.js` (Playwright, uikit): phone in Malayalam and desktop; Arrange, Back to my defaults, padlock, Users › Access card.
- Existing tests still pass (`help.js`, `helpfull.js`, `captions.js`, `buttoncrawl.js`).

## Calls made after the builder check (10 Dec 2026)

1. **Figures follow each screen's own narrowing.** A widget shows what its screen would show this person, not a company-wide total: a line manager's Leave waiting and Present today are their team's, HR's everyone's; My target is the seller's own row unless they may set targets; Requests to act on are the ones the person's screen lists; budgets by `dtBudScope_`. Each widget calls the screen's own function (or its narrowing helper) with the person, never a plain table read. The crawl test checks each widget's figure equals what its screen gives the same person.
2. **Approvals waiting across the company** needs a new right `wf.approval_request.view_all` (OWNER, GM). Without it the Management card counts only the person's own waiting approvals.
3. **Who may set and lock for whom** follows the Access screen: nobody sets their own; the DigiTrans account is never listed; a GM may set only people below their level (L3, L4), the Super admins anyone. Setting shown does not widen anything: allowed is still checked for the person at every call, so a locked-shown widget they lose the right to simply disappears.
4. **The Stores tile keeps its id `stores_dash`** (no change to saved home layouts, Help topic or registers); it now opens the new page with `dept: 'stores'`, and the old Stores dashboard's pieces become its widgets. The six new tiles are `dash_sales`, `dash_purchase`, `dash_accounts`, `dash_hr`, `dash_ops`, `dash_mgmt`. The `stores_dash` Help topic is folded into the new `dashboards` topic or kept pointing at it (builder's call, as long as helpfull and helpaudit pass).
5. **Defaults per company:** `cfg.dashboard_widget` rows carry `company_id`; setupAll seeds every company from the dictionary (a group company added later gets the dictionary's defaults, not another company's tuning; `dtGroupTopUp_` adds missing rows), and leaves tuned rows alone.
6. **The Super admins:** the DigiTrans account and CLIENT_SUPER take the Management defaults; on other dashboards every allowed widget is on for them. Only one dashboard is worked out per call, so this stays within the time limit.

## Left to the builder

- Exact figures' functions reused for each widget, and which are slow.
- Whether the tiles sit in their own Dashboards group or in each department's group.
- Card look and chart sizes within the existing style.
- dd version: the next after main's at the time (dd-3.05 if 24.3 stays at dd-3.04), and the upgrade step number.
