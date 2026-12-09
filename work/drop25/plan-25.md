# Drop 25 — Department dashboards: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Seven department dashboards whose widgets each person can show, hide and reorder, with defaults from their job roles and admin locks.

**Architecture:** One engine in a new `src/Dashboards.gs`: a registry `DASH_WIDGETS_`; each widget summarises the answer of the action behind its own screen, called as the person through `dtDashCall_`, so rights and narrowing are that screen's own. Defaults per company in `cfg.dashboard_widget`, person's choices and locks in `mdm.user_widget`. One page `PAGES.dash` in `Index.html`.

**Tech Stack:** Google Apps Script (server .gs), one HTML page (`src/Index.html`), Python dictionary generator (`tools/dictionary`), Node simulator tests (`tests/sim`), Playwright through `tests/sim/uikit.js`.

**Spec:** `work/drop25/dashboards-design.md` (read it first, including "Calls made after the builder check").

## Global Constraints

- Work in the git worktree `C:/Users/Leejoe/.claude/digitrans-app/.claude/worktrees/drop25` on branch `drop25` (made from main after the design commit). The main checkout has another session's uncommitted edits to `Api.gs`, `Index.html` and `CLAUDE.md`: never edit files there.

- CLAUDE.md rules 2, 3, 6, 7, 8 hold: schema only from `spec_tables.py`/`wb.py` then `python3 build.py && python3 wb.py && python3 export_gs.py dd-3.05` in `tools/dictionary`; `DT.DD_VERSION` '3.05' in `src/Util.gs` (if main already moved past 3.04 when rebasing, take the next free one).
- Every write goes through `Tx.run`; pages call only `api()`.
- Captions in en/hi/ml in `wb.py` (`tests/sim/captions.js` must pass); never a raw code on screen.
- The DigiTrans account shows as System (rule 6); it is never listed for others to set.
- A dashboard call must stay well under 10 s on the simulator's timing meter; read whole tabs once per call (`ctx` memo).
- Do not touch the Find code of `Index.html` (block FIND-ENGINE-START … END, `findCall`, `FIND_SPEC_`, `if*` item-picker functions); another session is changing it.
- Commits: add files by name, never `git add -A`; message ends `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No push, no deploy.
- Department codes: D1 → `mgmt`, D2 → `accounts`, D3 → `sales`, D4 → `purchase` and `stores`, D5 → `ops`, D6 → `hr`.

## Review Focus

1. A person whose screen is narrowed (line manager on Leave waiting, seller on My target) sees the same narrowed figure on the widget — test in Task 3/4 compares widget value with the screen action's answer for the same token.
2. A person who loses the right behind a widget that an admin locked as shown no longer gets it — test in Task 2.
3. A module switched off or hidden for the person (Users › Access) hides its widgets and, when nothing is left, the tile — test in Task 2.
4. One widget's function throwing leaves the other cards — test in Task 2 (inject a throwing widget through `DASH_WIDGETS_` in the test).
5. A second group company: defaults seeded for it from the registry, not copied from the first company's tuning; choices of a person kept per company — test in Task 2.

---

### Task 1: Dictionary, rights, tiles and captions

**Files:**
- Modify: `tools/dictionary/spec_tables.py` (new tables after `mdm.user_module`, and under cfg)
- Modify: `tools/dictionary/wb.py` (permissions, grants, tiles list near line 845, captions)
- Generated: `src/Dictionary.gs`, `tests/sim/dictionary.json`, the workbook
- Modify: `src/Util.gs` (`DD_VERSION: '3.05'`)
- Modify: `tests/sim/lib.js` (add `'Dashboards.gs'` to the file list after `'StockReports.gs'`)
- Create: `src/Dashboards.gs` (empty registry stub: `var DASH_WIDGETS_ = [];` and `var DASH_ACTIONS = {};`)
- Test: `tests/sim/drop25a.js`

**Interfaces:**
- Produces tables:
  - `mdm.user_widget` (company-scoped, standard columns): `user_id uuid Y mdm.user`, `widget_id varchar(40) Y`, `shown boolean Y`, `sort numeric`, `locked boolean Y`, `set_by uuid Y mdm.user`, `reason text`; unique `company_id,user_id,widget_id`; module C12.
  - `cfg.dashboard_widget` (company-scoped): `widget_id varchar(40) Y`, `dept text Y` (choices sales,purchase,stores,accounts,hr,ops,mgmt), `default_roles text` (comma-separated role codes), `sort numeric Y`, `tuned_by uuid mdm.user`, `tuned_at timestamp`, `tune_reason text`; unique `company_id,widget_id`.
- Produces rights: `mdm.user_widget.lock` (granted CLIENT_SUPER, GM; DT_SUPER has all), `wf.approval_request.view_all` (OWNER, GM). The usual `mdm.user_widget.view/create/edit` rights every role but STAT_AUDITOR holds (a person writes their own rows; `dash.arrange` checks ownership).
- Produces tiles (id, icon, en; module = the module of that department's other tiles in `wb.py`): `dash_sales` (`monitoring`), `dash_purchase` (`shopping_cart`), `dash_accounts` (`account_balance_wallet`), `dash_hr` (`groups`), `dash_ops` (`precision_manufacturing`, CORE), `dash_mgmt` (`insights`, CORE). Captions "Sales dashboard", "Purchase dashboard", "Accounts dashboard", "HR dashboard", "Production and operations", "Management dashboard" with hi/ml. Check each module code against the neighbouring tiles of that department in `wb.py`.
- Produces captions `dash.<widget_id>` for every widget id listed in Task 3 and 4, and `dash.arrange` Arrange, `dash.my_defaults` Back to my defaults, `dash.locked_by` Locked by {name}, `dash.failed` Could not be worked out, `dash.none` Nothing to show here, `dash.defaults_title` Dashboard defaults, `dash.starts_for` Starts on for, `dash.from_role` From role, `dash.lock` Lock, `dash.vs_last` against last month, `dash.notice_set` Your dashboard was changed by {name}, `dash.card_title` Dashboards; dept names `dash.dept_<dept>`.

- [ ] **Step 1: Write `tests/sim/drop25a.js`**: after `require('./lib.js')`, `check` that `Config.has('mdm.user_widget')` and `Config.has('cfg.dashboard_widget')`; that `DT.DD_VERSION === '3.05'`; that role GM and CLIENT_SUPER hold `mdm.user_widget.lock` (`Auth.user(signInAs(...)).can`, add users with `addUser`); OWNER and GM hold `wf.approval_request.view_all`, SALES_EXEC does not; the dictionary has caption `dash.arrange` with non-empty hi and ml (read `tests/sim/dictionary.json`).
- [ ] **Step 2: Run** `node tests/sim/drop25a.js` — expected: fails (tables missing).
- [ ] **Step 3: Edit `spec_tables.py`, `wb.py`, `Util.gs`, `lib.js`, create the stub `Dashboards.gs`; regenerate** with `cd tools/dictionary && python3 build.py && python3 wb.py && python3 export_gs.py dd-3.05`.
- [ ] **Step 4: Run** `node tests/sim/drop25a.js` and `node tests/sim/loadorder.js` — expected: ALL PASSED.
- [ ] **Step 5: Commit** the files above plus `src/Dictionary.gs`, `tests/sim/dictionary.json`, the workbook.

### Task 2: The engine: allowed, defaults, visible, choices, locks, seed

**Files:**
- Modify: `src/Dashboards.gs`
- Modify: `src/Api.gs` (register `DASH_ACTIONS` in the `api()` lookup chain beside the others; add tiles to `TILES` with `test: dtDashTile_('<dept>')`; `stores_dash` keeps its entry but gains `test: dtDashTile_('stores')` alongside its right and `page: 'dash'`, `pageArg: 'stores'` or however tiles pass a page argument today — check `dtMyTiles_` and how the page opens a tile)
- Modify: `src/Seed.gs` (step 67 in `dtUpgrade_`)
- Modify: `src/Group.gs` (`dtGroupTopUp_` calls the same seeding for the other companies)
- Modify: `src/Admin.gs` (`access.get` returns `widgets` for the Access card; see interface)
- Test: `tests/sim/drop25.js` (engine part)

**Interfaces:**
- Widget entry (Tasks 3, 4 fill the list): `{ id: string, dept: string, kind: 'figure'|'chart'|'list', src: string (an action name, e.g. 'invoices.list'), params: object, may: function(user)→bool (optional, extra condition beyond the action's own guard), mod: string (optional), part: string (optional), slow: bool, open: {page: string, args: object} (optional), roles: [role codes] (starting defaults), fn: function(answer, user, ctx) → {value, compare, unit, rows:[{label, value, sub}], series:[{label, value, value2}], note} }`.
- `dtDashCall_(user, action, params, ctx) → answer` — runs the action's handler as `user` after checking its `p`/`any` guard exactly as `api()` does (reuse the dispatcher's lookup; never a plain table read); memoised in `ctx` by action + JSON params; throws `no_access` when the guard fails.
- `dtDashAllowed_(user, w) → bool` — the action's guard passes, `w.may(user)` if given, module on and not in `user.hiddenModules`, part not off (`dtPartsAllOff_`).
- `dtDashDefaults_(companyId) → {widgetId: {dept, roles: [codes], sort}}` from `cfg.dashboard_widget`, falling back to the registry.
- `dtDashOnByDefault_(user, w, defaults) → bool` — a current role of the user in the widget's roles; else, when none of the user's roles appears in any widget's roles, the widget's dept matches the dept of one of the user's roles (mapping in Global Constraints; D4 → both purchase and stores); DT_SUPER and CLIENT_SUPER: Management defaults, every allowed widget on other dashboards.
- `dtDashLayout_(user, dept) → [{id, kind, shown, locked, lockedBy, sort, open}]` — every allowed widget of the dept with its effective state, in order (user's sort, else default sort).
- `dtDashTile_(dept) → function(user, emp)` — true when one allowed widget exists in the dept.
- Actions in `DASH_ACTIONS`:
  - `dash.get` {dept, slow: bool} → `{dept, layout, data: {widgetId: result | {failed: true}}, canLock: bool}`; only shown widgets get data; `slow: false` works out widgets without `slow`, `slow: true` the others. Each `fn` in try/catch.
  - `dash.arrange` {dept, items: [{id, shown, sort}], reset: bool} → layout. Refuses changing a locked widget (`field: 'locked'`); `reset` deletes the person's unlocked rows of that dept; through `Tx.run('dash_arrange', …)`.
  - `dash.setFor` {userId, items: [{id, shown, locked}], reason} (right `mdm.user_widget.lock`) → the target's widgets. Refuses: own user; target protected (DigiTrans); a GM (not a Super admin) setting someone at L1 or L2; missing reason; an id not allowed for the target. Writes rows with `set_by`, `reason`; notifies the target with `dtNotify_` (caption `dash.notice_set`). Item with `shown: null` and `locked: false` removes the row (back to From role).
  - `dash.defaults` {} (DigiTrans only) → every widget with dept and roles; `dash.defaultsSave` {widgetId, roles: [codes], reason} (DigiTrans only) sets `default_roles`, `tuned_by`, `tuned_at`, `tune_reason`, logged as `switch`.
- `dtDashSeed_(companyId, tab, add, upd)` used by seed step 67 and `dtGroupTopUp_`: adds a `cfg.dashboard_widget` row for each registry widget missing for the company; updates `default_roles`, `dept`, `sort` of rows with blank `tuned_by` when they differ from the registry.
- `access.get` adds `widgets: [{dept, id, shown, locked, fromRole: bool}]` for the person shown when the viewer holds `mdm.user_widget.lock`.

- [ ] **Step 1: Write the engine half of `tests/sim/drop25.js`** using two test widgets pushed into `DASH_WIDGETS_` at the top of the test (`t_sales` on `invoices.list`, roles `['SALES_MGR']`; `t_boom` dept sales whose `fn` throws; `t_pay` on an `hr` action guarded by `hr.payroll_run.view`). Checks:
  - SALES_MGR: `dash.get {dept:'sales'}` shows `t_sales` with data, `t_boom` as `{failed:true}`, both in layout; SALES_EXEC (not in roles, but the role is in no widget list → dept fallback) sees `t_sales` on.
  - STOREKEEPER: `t_sales` not in layout; `dtDashTile_('sales')` false for them.
  - `dash.arrange` hides `t_sales` → next `dash.get` has it `shown:false` and no data; `reset` brings it back.
  - GM `dash.setFor` on SALES_EXEC with `locked:true, shown:true` and reason → the exec's `dash.arrange` hiding it is refused; a notice reached the exec; a GM setting OWNER is refused; own user refused; missing reason refused.
  - Take `sales.invoice.view` from the exec with a user permission deny (Access screen API `access.save`) → `t_sales` gone although locked shown.
  - Switch module C2 off for the company (as DigiTrans via `modules.apply`) or hide it for the person → gone.
  - Run `setupAll()` twice: one `cfg.dashboard_widget` row per widget per company, second run adds nothing; `dash.defaultsSave` by DigiTrans then `setupAll()` keeps the tuned roles.
  - Add a second company (`companies.add` as in `drop861.js`): it has rows from the registry, not the tuning.
- [ ] **Step 2: Run** `node tests/sim/drop25.js` — expected FAIL.
- [ ] **Step 3: Implement** the interfaces above in `Dashboards.gs`, the registrations in `Api.gs`, step 67 in `Seed.gs` (comment `// 67. Drop 25: dashboard widget defaults for every company`), `Group.gs`, `Admin.gs`.
- [ ] **Step 4: Run** `node tests/sim/drop25.js`, `node tests/sim/drop25a.js`, `node tests/sim/loadorder.js`, `node tests/sim/drop861.js`, `node tests/sim/drop822.js` — expected ALL PASSED.
- [ ] **Step 5: Commit.**

### Task 3: Widgets for Sales, Purchase and Stores

**Files:**
- Modify: `src/Dashboards.gs` (add entries to `DASH_WIDGETS_`)
- Test: `tests/sim/drop25b.js` (builds data with `tests/sim/sales19.js` helpers and the drop5/drop51 style purchase flow; read those for how)

**Interfaces:** consumes Task 2's widget entry shape. Each widget's `src` is the action of its screen; `fn` only summarises that answer. Ids, sources and starting roles:

| id | kind | src (params) | roles |
| --- | --- | --- | --- |
| `sales_month` | figure (value this month, compare last month, before tax less credit notes) | `targets.get` or `invoices.list` — pick the one whose figure matches My sales this month | SALES_MGR |
| `sales_target` | figure (% of own target) | `targets.get {mine:true}` | SALES_MGR, SALES_EXEC |
| `sales_waiting` | list | `orders.list` filtered to waiting for approval / credit hold | SALES_MGR, SALES_EXEC |
| `sales_late` | list | `orders.list {late:true}` | SALES_MGR, SALES_EXEC |
| `sales_overdue` | list (total + top 5 customers) | `invoices.list {overdue:true}` | SALES_MGR, ACC_MGR |
| `sales_quotes_ending` | list | `cq.list {ending:true}` | SALES_MGR, SALES_EXEC |
| `sales_trend` | chart, slow | 12 months of billed sales; from `rpt.monthly_fact` measure `sales` through `mis.*` when C10 is on, else invoices | SALES_MGR |
| `pur_requests` | list | `requests.list` (the to-act-on filter the screen uses for Purchase) | STORE_MGR, PURCHASE_EXEC |
| `pur_waiting` | list | `po.list` waiting for approval | STORE_MGR, PURCHASE_EXEC |
| `pur_late` | list | `po.list {late:true}` | STORE_MGR, PURCHASE_EXEC |
| `pur_held_bills` | list | `pbills.list` on hold | STORE_MGR, ACC_MGR |
| `pur_spend` | list, slow | this month's posted supplier bills by vendor, top 5 (`po.dashboard` if it carries it, else `pbills.list`) | STORE_MGR |
| `pur_watch` | list | `vendors.list` status watch | STORE_MGR |
| `pur_trend` | chart, slow | 12 months of purchases | STORE_MGR |
| `st_value` | figure | `stores.dashboard` | STORE_MGR, STOREKEEPER |
| `st_short` | list | `stock.alerts` | STORE_MGR, STOREKEEPER, PURCHASE_EXEC |
| `st_expiry` | figure (expiring, expired) | `stores.dashboard` | STORE_MGR, STOREKEEPER |
| `st_on_hold` | figure | `stores.dashboard` | STORE_MGR, STOREKEEPER |
| `st_gate_today` | list | `gate.expected` | STOREKEEPER |
| `st_issue_waiting` | list | `issues.pending` | STOREKEEPER |
| `st_trend` | chart, slow | `stores.dashboard` 30-day in and out | STORE_MGR |

Each gets `open` to its screen (page name as used by the tile of that screen, with the filter argument where the page takes one). Batch widgets carry `mod` of batches (`EXP`) where the screen needs it; gate `may` follows the gate tile's own test.

- [ ] **Step 1: Write `tests/sim/drop25b.js`**: for each widget, for each of SALES_MGR, SALES_EXEC, STORE_MGR, STOREKEEPER, PURCHASE_EXEC, ACC_MGR users: if `dtDashCall_` guard passes the widget is allowed, else it is absent from `dash.get` layout ("never a figure without the right"). Figures by hand: two bills this month ₹1,000 + ₹500, one last month ₹1,200 → `sales_month` value 1500, compare 1200; a seller's `sales_target` equals the row `targets.get {mine:true}` gives them, not the team total; `sales_overdue` total equals `invoices.list {overdue:true}` total; `st_value` equals `stores.dashboard` stock value; `pur_late` count equals `po.list {late:true}` rows. Defaults: STOREKEEPER's stores dashboard shows exactly the widgets whose roles include STOREKEEPER and are allowed.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement the entries.** **Step 4: Run** `drop25b.js`, `drop25.js`, `drop96.js` — PASS. **Step 5: Commit.**

### Task 4: Widgets for Accounts, HR, Production and operations, Management

**Files:** Modify `src/Dashboards.gs`; Test `tests/sim/drop25c.js`.

| id | kind | src | roles |
| --- | --- | --- | --- |
| `acc_cash` | list (each bank and cash account, total) | `coa.get` banks (`dtBankRows_`) | ACC_MGR, ACCOUNTANT, CASHIER |
| `acc_receivable` | figure (receivable, overdue) | `statements.ageing` receivable | ACC_MGR, ACCOUNTANT |
| `acc_payable` | list (due this week, MSME first) | `payments.open` `soon` | ACC_MGR, ACCOUNTANT |
| `acc_tax_due` | list (GST and TDS due dates this month) | `gst.get` due dates and `tdsr.*` dues the TDS page lists | ACC_MGR |
| `acc_held_bills` | list | `pbills.list` on hold | ACC_MGR, ACCOUNTANT |
| `acc_profit` | figure, slow (this month, compare last) | `fs.get {from,to}` | ACC_MGR |
| `acc_bank_match` | figure (lines to match) | the bank reconciliation list action | ACC_MGR, ACCOUNTANT |
| `hr_headcount` | figure | `employees.list` people not exited | HR_MGR, HR_EXEC |
| `hr_today` | figure (present, absent, on leave) | `att.team` today | HR_MGR, HR_EXEC; line managers by fallback |
| `hr_leave_waiting` | list | `leave.team` waiting | HR_MGR, HR_EXEC |
| `hr_coming` | list | `employees.coming` | HR_MGR, HR_EXEC |
| `hr_payroll` | figure (this month's run and its status) | the payroll runs list action | HR_MGR |
| `hr_hiring` | figure (open requisitions, candidates) | `rec.home` | HR_MGR |
| `hr_notice` | list | `exit.home` people serving notice | HR_MGR |
| `ops_work_orders` | figure (open, late), mod PRD | the work orders list action | PROD_SUP |
| `ops_material_short` | list, slow, mod MRP | `mrp.run` shortages | PROD_SUP, STORE_MGR |
| `ops_output` | figure, mod PRD | this month's output from the work orders action | PROD_SUP |
| `ops_tickets` | figure (open, overdue), mod TKT | `ticket.*` list | PROD_SUP |
| `ops_service_jobs` | figure, mod SVC | `job.*` list | PROD_SUP |
| `mg_month` | figure, slow (sales, purchases, profit this month vs last) | `fs.get` and the sales/purchase sources above | OWNER, GM |
| `mg_cash` | figure | as `acc_cash` total | OWNER, GM |
| `mg_dues` | figure (receivable, payable) | as `acc_receivable`, `acc_payable` totals | OWNER, GM |
| `mg_stock` | figure | `stores.dashboard` value | OWNER, GM |
| `mg_people` | figure (headcount, last posted payroll cost) | `employees.list`, payroll runs | OWNER, GM |
| `mg_approvals` | figure (waiting across the company) | `approvals.list` for own; with `wf.approval_request.view_all` count every `wf.approval_request` status waiting of the company (new helper `dtApprovalsWaitingAll_(user)` in Dashboards.gs) | OWNER, GM |
| `mg_trend` | chart, slow (sales against purchases, 12 months) | as `sales_trend`, `pur_trend` | OWNER, GM |

Find each "list action" name by the screen's `call('…')` in `Index.html`; where an action is guarded inside its handler (no `p`), set `may` to the same condition its tile uses (`dtTeamTabs_`, `dtRecTile_`, `dtExitTile_` etc.).

- [ ] **Step 1: Write `tests/sim/drop25c.js`**: the allowed ⇒ guard check for ACC_MGR, ACCOUNTANT, CASHIER, HR_MGR, HR_EXEC, PROD_SUP, OWNER, GM, SALES_EXEC, STAFF; a line manager (build a small chart with `tests/sim/hr20.js`) sees `hr_today` and `hr_leave_waiting` with only their team (equal to `att.team` / `leave.team` for the same token) while HR sees all; `mg_approvals` for GM counts all waiting requests of the company, for SALES_MGR (no view_all, if given the widget by Access) only their own; `ops_*` absent while PRD/TKT/SVC are off and present after DigiTrans switches them on; `acc_profit` equals `fs.get` profit for the month; Management figures equal their Accounts counterparts.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** `drop25c.js`, `drop25b.js`, `drop25.js` — PASS. **Step 5: Commit.**

### Task 5: The screens

**Files:**
- Modify: `src/Index.html` — new block `/* Drop 25: dashboards */` placed after the Stores dashboard block (`PAGES.storesDash`, ~line 5119); Access card inside `PAGES.access` (~line 3316); Modules page card for DigiTrans.
- Test: `tests/sim/ui25.js` (uikit, as `ui236.js`)

**Interfaces:**
- `PAGES.dash(dept)` — `callAll` of `dash.get {dept, slow:false}` and `{dept, slow:true}`; draws `drawDash()` from `S.dash`.
- Cards: `dashCard(w, data)` → figure (big number, `dash.vs_last` with ▲/▼ and words, never colour alone), list (up to 5 rows + "more" opens the screen), chart (reuse `sdTrend` / `sdBars` from the Stores dashboard); padlock icon `lock` with `dash.locked_by` tooltip/text; failed → `dash.failed`; grid: one column under 600 px, two up to 1100, three above (CSS class `dashgrid`).
- Arrange: header button `dashArrange()` toggles edit mode: each card shows a switch (role=switch) and up/down buttons; locked cards show the padlock and no switch; Save through `dash.arrange`; Back to my defaults sends `reset:true`. Uses the change gate (`armGates`) like other saves.
- Tiles `dash_*` and `stores_dash` open `PAGES.dash` with their dept.
- Users › Access: card "Dashboards" (`dashAccessCard(d)`) when `d.widgets` is present: by dept, per widget a three-way chip From role / Show / Hide and a Lock tick; reason box (required); Update calls `dash.setFor`.
- Modules (DigiTrans only): card "Dashboard defaults" (`dashDefaultsCard()`), per widget the role chips, reason, Save through `dash.defaultsSave`.

- [ ] **Step 1: Write `tests/sim/ui25.js`**: phone (375 px), Malayalam, as SALES_EXEC: Home shows the Sales dashboard tile, not HR; opening it shows cards with Malayalam captions; fits the phone (`k.fits()`); Arrange, switch one off, Save → card gone and stays gone after reload; Back to my defaults → back. As GM on desktop: Users › Access of the exec → Dashboards card, lock one shown with a reason → exec sees the padlock and no switch on it. As DigiTrans: Modules › Dashboard defaults lists widgets. Screenshots `a25-*.png`.
- [ ] **Step 2: Run** `node tests/sim/ui25.js` — FAIL. **Step 3: Implement.** **Step 4: Run** `ui25.js`, `ui96.js` (Stores still opens), `uifind.js`, `ui243.js` (Find untouched) — PASS. **Step 5: Commit.**

### Task 6: Help, guards, test list and CLAUDE.md

**Files:**
- Modify: `src/Help.gs` (topic `dashboards`: `tiles` all seven dashboard tiles incl. `stores_dash` or the `stores_dash` topic points to it; `pages: ['dash']`; steps: Open your dashboard, Arrange, Back to my defaults; what-ifs: a widget is missing (your rights or a module), a padlock (set by the Super admin or GM), a card says Could not be worked out, how defaults are chosen; one How do I… "How do I hide something on my dashboard?"), `src/HelpHi.gs`, `src/HelpMl.gs` (same counts), glossary not needed.
- Modify: `work/help18/full-allow.json`, `work/help18/flow-allow.json` only if the guards need an entry, with the reason.
- Modify: `package.json` (`npm test`: add `drop25a.js`, `drop25.js`, `drop25b.js`, `drop25c.js`, `ui25.js` after `ui243.js`).
- Modify: `CLAUDE.md` (Files table row `src/Dashboards.gs`; Status entry "Drop 25 (… Dec 2026), department dashboards; not yet pushed; dd-3.05; run setupAll() once after pushing (step 67)").

- [ ] **Step 1: Run** `node tests/sim/help.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js`, `captions.js`, `help802.js` — expected FAIL on the new tiles and page.
- [ ] **Step 2: Write the topic in three languages and fix each guard's report.**
- [ ] **Step 3: Run** the six again plus `node tests/sim/buttoncrawl.js drop51.js` — PASS (no dashboard button refused by the server).
- [ ] **Step 4: Run the whole `npm test`** in the background — expected ALL PASSED except the failures CLAUDE.md lists as known before this drop (`ui81`, `ui82`, `ui42`, `ui1936` are not in `npm test`).
- [ ] **Step 5: Commit**, then rebase the `drop25` branch onto `main` (`git rebase main` in the worktree); on a conflict in `wb.py`/`spec_tables.py` keep both sides, regenerate the dictionary with the next free dd version, raise `DT.DD_VERSION` to match, and re-run the Task 1–6 tests.
