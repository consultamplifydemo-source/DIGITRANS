# Drop 22: products and parts — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** DigiTrans can be sold as Purchase desk, Sales, Accounts or Full system: the DigiTrans account picks a product (or single
parts) with one click, client users see nothing of the parts that are off, the books keep running underneath, and every register
and list comes out as Excel, PDF and an on-screen report.

**Architecture:** A new `src/Parts.gs` defines parts as lists of tables (module→part map plus table overrides) and products as sets
of parts; the company's choice is two hidden settings already fetched by every call. `Auth.user` (the signed-in person only, never
`Auth.context` used for lookups of others) wraps `can` so a right on a table of a hidden part counts as not held, unless the person
is the DigiTrans account. Everything that asks `user.can` (tiles, Help, actions, registers, buttons) follows; saves, postings and
jobs that tell no one are untouched.

**Tech Stack:** Google Apps Script (server, `src/*.gs`), one-page HTML UI (`src/Index.html`), Node simulator tests (`tests/sim`),
Playwright screen tests, SheetJS xlsx@0.18.5 (already loaded by `withXlsx` in Index.html), the dictionary generator
(`tools/dictionary`: `spec_tables.py`, `wb.py`, `export_gs.py`).

**Spec:** `work/drop22/editions-design.md` (approved 3 Dec 2026).

## Global Constraints

- One write path: every save through `Tx.run`; pages call only `api()`.
- The dictionary is the schema: captions (`cfg.ui_text`, `cfg.ui_action`) in en, hi, ml added in `wb.py`, then
  `python build.py && python wb.py && python export_gs.py dd-<next>` in `tools/dictionary`, and `DT.DD_VERSION` raised in Util.gs.
  No new table is needed; the two settings are rows of `cfg.settings`, added by a seed step.
- Module switches, rights, roles and the dictionary's modules are not changed.
- Only the DigiTrans account (`user.isDigiTrans`) changes parts; the client's Super admin sees them read-only; parts never limit
  the DigiTrans account.
- Parts limit only the signed-in person (`Auth.user`). `Auth.context` as called by `dtUsersWith_`, approver lookups and jobs stays
  as it is.
- No extra sheet read or cache trip per call: parts come from `cfg.settings` (in `DT_WARM_BASE_`) and constants in code.
- Every new screen and button gets a Help entry; `help.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js`, `captions.js` stay green.
- Icon-first, at most six main actions a screen, no raw codes shown (`opt()` captions).
- Push to the demo only on Amplify's word; after the build, push the test copy, run `setupAll` until `[]`, redeploy it.

## Review Focus

1. A notice, Help How do I…, search result or document link pointing at a record of a hidden part: it must not show or open
   (test in Task 2 and pass 1 of Task 10).
2. A save from a page that sends a column of a hidden part (a stale form, a crafted call): the old value is kept
   (test in Task 4).
3. The DigiTrans account approving or acting for a client while parts are off: it still reaches everything, and approvals routed
   to client people never change with the product (test in Task 2).
4. Switching a product while a person is signed in: their next call follows the new parts, no sign-out needed (test in Task 3).
5. A group of companies with different products: each company's people see their own company's parts after `company.switch`
   (test in Task 3).

---

### Task 1: Parts map and the guard

**Files:**
- Create: `src/Parts.gs`
- Test: `tests/sim/parts.js` (add to `package.json` test list after `loadorder.js`)

**Interfaces:**
- Produces:
  - `PARTS_`: ordered array of `{ code, modules: [moduleCode], tables: [full], cols: { 'schema.table': [column] } }` with codes
    `desk`, `receiving`, `bills`, `stores`, `onhand`, `sales`, `accounts`, `people`, `work`, `ops`.
  - `PRODUCTS_`: `{ desk: ['desk'], sales: ['sales','onhand'], accounts: ['accounts'], full: [all part codes] }`.
  - `dtPartsOfTable_(full) -> [partCode]` (empty = CORE, always visible).
  - `dtPartsOff_(companyId) -> { partCode: true }` from setting `product.parts_off` (comma list; blank = none off).
  - `dtTableHidden_(off, full) -> bool`: true when the table has parts and every one of them is off.
- Consumes: `Config.table`, the `module` of each `dd_table` row (`Config.dd()`), `Config.setting`.

- [ ] **Step 1: Write the failing test** `tests/sim/parts.js`:
  - every table that any `mdm.permission` code names (`schema.table` of `schema.table.verb`) is in CORE or `dtPartsOfTable_` gives
    at least one part;
  - `purchase.purchase_order`, `purchase.purchase_request`, `purchase.rfq`, `purchase.vendor_contract`, `mdm.vendor` → includes `desk`;
    `purchase.goods_receipt`, `purchase.gate_entry`, `purchase.lab_sample` → `receiving`; `purchase.supplier_bill`, `fin.payment`,
    `purchase.debit_note` → `bills`; `sales.invoice` → `sales` and `accounts`; `fin.receipt` → `sales` and `accounts`;
    `purchase.stock_balance` → `onhand` and `stores`; `fin.journal_entry`, `fin.voucher` → `accounts`; `hr.payroll_run` → `people`;
    `mdm.party`, `mdm.item`, `wf.approval_request`, `cfg.settings` → `[]`;
  - every part code in `PRODUCTS_` exists, `PRODUCTS_.full` holds every part;
  - `dtTableHidden_({desk:false, sales:true, accounts:true}, 'sales.invoice') === true`, and `false` with `accounts` not off.
- [ ] **Step 2: Run** `node tests/sim/parts.js` — Expected: FAIL (`dtPartsOfTable_ is not defined`).
- [ ] **Step 3: Implement `src/Parts.gs`.** Table → parts: overrides first (`tables` lists, a table may be in several parts), else
  the parts whose `modules` hold the table's module; module CORE and C12 → no part. Module map: desk C4 + X9; receiving QC; bills
  JOB, C4 tables of bills and payments by override; stores X1, WMS, EXP, SER, BAT; onhand by override only; sales C3, C9, X10, X4,
  POS, COM, DMS, LOY, ECM, MKP, SUB, X6; accounts C1, C2, C5, C6, C10, X2, X7, EXIM, LOAN, FUND; people C7, C8, PRF, TRN, WFP, FBK;
  work X5, X8, C11, LIC, TKT; ops PRD, MRP, SVC, FLD, PRJ, TMS, RNT, CTR, FLT, KOT, RES, APT, PAT, ENR, EVT, FRN, PRP, CRP, WST.
  Load-order safe (`loadorder.js`): constants only, no top-level calls.
- [ ] **Step 4: Run** `node tests/sim/loadorder.js && node tests/sim/parts.js` — Expected: ALL PASSED.
- [ ] **Step 5: Commit** `git commit -m "Drop 22: parts map"`

### Task 2: Hiding for the signed-in person

**Files:**
- Modify: `src/Core.gs` (`Auth.user`, after `Auth.context`), `src/Api.gs` (`apiMe_`, `dtMyTiles_`), `src/Sourcing.gs`
  (`dtMyNotices_`), `src/Help.gs` (How do I… filter), `src/Registers.gs` (`dtRegAllowed_`)
- Test: `tests/sim/drop22.js`

**Interfaces:**
- Consumes: `dtPartsOff_`, `dtTableHidden_`, `dtPartsOfTable_` (Task 1).
- Produces: `dtPartsApply_(ctx) -> ctx` (sets `ctx.partsOff`, wraps `ctx.can`; DigiTrans account unchanged); `me` returns
  `partsOff: {code: true}` and `product: code`; `REGISTER_PARTS_ = { '<id>': [part] }` for registers whose right is the shared
  `purchase.registers.view`; `dtTilePart_` for tiles with `test:` (map tile code → [part]).

- [ ] **Step 1: Write the failing test** `drop22.js` section 1 (set `product.parts_off` through `Config` test helper as in
  drop1954's settings save, for the `desk` product = all parts but desk):
  - a Purchase executive's `me` tiles hold `buy`, `rfq`, `contracts`, `vendors`, `request`, `approve`, `party`, `item`, and none of
    `receive`, `gate`, `inspect`, `supplier_bill`, `pay`, `stock`, `order`, `bill`, `coa`, `vouchers`, `employees`, `payroll`;
  - `api('grn.pending')`, `api('pbills.list')`, `api('vouchers.list')`, `api('orders.list')` refused `no_access`;
    `api('po.list')`, `api('rfq.list')` work;
  - `help.guide` has no topic `receive`, `supplier_bill`, `coa`; no How do I… whose topic is hidden;
  - `registers.list` gives 10.01, 10.02, 10.07–10.10, 10.14–10.16 and none of 10.03–10.06, 10.12, 10.17–10.27;
  - a notice whose `link` table is `purchase.goods_receipt` is not in `notices.list`;
  - the DigiTrans account's `me` still has every tile;
  - `dtUsersWith_(user, 'purchase.goods_receipt.create')` returns the same people as with no parts off (lookups unchanged);
  - parts off → `Sales` product: `order`, `bill`, `collect`, `deliver`, `stock`, `add_stock` there; `buy`, `coa` not.
- [ ] **Step 2: Run** `node tests/sim/drop22.js` — Expected: FAIL.
- [ ] **Step 3: Implement.** In `Auth.user` return `dtPartsApply_(Auth.context(...))`. `can(code)`: table = first two dot parts of
  the code; false when `dtTableHidden_(off, table)`. Tiles with `test:` pass also through `dtTilePart_`. `dtRegAllowed_` also
  requires `REGISTER_PARTS_[id]` not all off. Notices: drop rows whose `link` names a table that is hidden. `Jobs.sysUser` and
  `Auth.context` callers untouched.
- [ ] **Step 4: Run** `node tests/sim/drop22.js` and the full suite (`node scratchpad runall.js` equivalent: `npm test`) — Expected:
  drop22 section 1 PASS, suite unchanged (no parts off by default).
- [ ] **Step 5: Commit** `git commit -m "Drop 22: parts hide what the signed-in person sees"`

### Task 3: Products card on the Modules page

**Files:**
- Modify: `src/Api.gs` (`apiModules_`, new `apiPartsApply_`, `ACTIONS['parts.apply']`), `src/Seed.gs` (`DROP14_` settings
  `product.code` = full, `product.parts_off` = '' as hidden settings, so seed step 55 tops up every company), `src/Admin.gs`
  (`settings.list/save` never show or take `product.*`), `src/Index.html` (Modules page card `ptCard`, `ptApply`),
  `tools/dictionary/wb.py` (captions `pt.*`, part names `part.<code>`, product names `product.<code>`, three languages), `src/Util.gs`
  (`DT.DD_VERSION`)
- Test: `tests/sim/drop22.js` section 2; `tests/sim/ui22.js` (phone, Malayalam)

**Interfaces:**
- Produces: `modules.list` answer gains `parts: [{code, on}]`, `product: code`, `products: {code: [parts]}`, `canParts: bool`;
  action `parts.apply {product?: code, parts?: {code: bool}, reason}` → same answer as `modules.list` plus `applied`.
- Consumes: `PARTS_`, `PRODUCTS_` (Task 1).

- [ ] **Step 1: Failing tests:** `parts.apply` by the client Super admin refused `no_access`; by DigiTrans with `{product:'desk',
  reason:'sold'}` sets `product.parts_off` to every part but desk and `product.code` desk, one edit-log row `modules` naming the
  product; a single part `{parts:{receiving:true}}` turns `product.code` to `custom`; no reason refused; nothing changed refused
  "Nothing to change"; a signed-in Purchase executive's next `me` (same token) loses `receive` and gains it back after the next
  apply; with two companies, company B on `sales` and A on `full`, `company.switch` to B gives B's tiles.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the action (writes the two settings through `Tx.run`, `Store.forget` follows); the card: four product
  buttons (icon + caption, current one marked), the parts as switches, Update with reason (the page's change gate), read-only for
  the client's Super admin. Regenerate the dictionary (dd-next).
- [ ] **Step 4: Run** drop22.js, ui22.js, captions.js — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Drop 22: products card on Modules"`

### Task 4: Sections inside shared screens, and their columns kept

**Files:**
- Modify: `src/Parts.gs` (`cols` per part), `src/Core.gs` (`Tx.insert`/`Tx.update` copy for page saves), `src/Api.gs`
  (`api()` marks page saves), `src/Index.html` (`partOn(code)` and the item form, party form, Settings groups, Approval limits
  types, Departments rules)
- Test: `tests/sim/drop22.js` section 3; `ui22.js`

**Interfaces:**
- Produces: `dtPartCols_(off, full) -> {column: true}` hidden columns of a table; `DT_PAGE_SAVE_` (true while `api()` runs an
  action from the page); page helper `partOn(code) -> bool` from `S.me.partsOff`.
- Item form columns by part: stores (`reorder_level`, `reorder_qty`, `safety_stock`, `is_critical`, `max_stock`, storage columns,
  `tracking`, `shelf_life_days`, `retest_interval_days`, `pick_rule`, `abc_class`), receiving (`qc_required`, `coa_required`,
  `lab_testable`, `sampling_rate_pct`, `lab_sample_qty`, `qty_tolerance_pct`); party/customer columns of `accounts`
  (`payable_ledger_id`, `receivable_ledger_id`, `tds_section`, TDS certificate columns) and `sales` (`credit_limit`,
  `credit_group_id`, `credit_status`). Setting groups by part (`SETTING_SPEC` group → part).

- [ ] **Step 1: Failing tests:** with `desk` product, `items.save` from the page carrying `reorder_level: 99` on an item at 10
  keeps 10; the same through `Tx.run` directly (an import or a job) writes 99; `settings.list` has no stock, payroll or sampling
  groups; `items.get` answers no `suppliers`… sections the page hides (or `partsOff` lets the page hide them).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the keep in the same place `Rules.check` keeps switched-off module columns, only when `DT_PAGE_SAVE_`;
  page sections wrapped in `partOn(...)`.
- [ ] **Step 4: Run** drop22.js, ui22.js and the suite — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Drop 22: shared screens follow the parts"`

### Task 5: Purchase desk ends at the order; notices and jobs of parts that are off

**Files:**
- Modify: `src/Purchase.gs` (`po.list`, `po.get`: `lateDays`, Late chip and lateness chase only when `receiving` is on),
  `src/Index.html` (Late chip, `poChase`), `src/Setup.gs` / `src/Jobs.gs` (`Jobs.run` steps that only tell people skip when their
  part is off for the company), `src/StockAlerts.gs`, `src/StockReports.gs`, `src/Jobs.gs` (`dtReminders_`), `src/Msme.gs`,
  `src/VendorPortal.gs`
- Test: `tests/sim/drop22.js` section 4

**Interfaces:**
- Consumes: `dtPartsOff_`.
- Produces: `dtPartOn_(companyId, code) -> bool`.

- [ ] **Step 1: Failing tests:** desk product: an approved order past its date has no `lateDays`, `po.list {late:true}` empty; a
  request for a stock item appears on `buy.pending` at once (confirm today's behaviour; if the store step holds it back, route it
  when `stores` is off); a stock move below the reorder level writes no `stock_reorder` notice; the stores e-mail job and vendor
  payment reminders do nothing for that company; `dtIntegrityCheck_`, backups and GST rate promotion still run.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** with `dtPartOn_` checks at the top of each telling-only step.
- [ ] **Step 4: Run** drop22.js and the suite — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Drop 22: purchase desk and quiet jobs"`

### Task 6: Add stock (Stock on hand)

**Files:**
- Modify: `src/Api.gs` (`TILES`: `add_stock`, group stores, right `purchase.inventory_adjustment.create`, parts onhand), `src/Stores.gs`
  (`adjust.list {inOnly}` returns in reasons only), `src/Index.html` (`PAGES.addStock`: item, quantity, unit cost, reason
  found/other, note; calls `adjust.save` with `dir: 'in'`), `src/Parts.gs` (`purchase.inventory_adjustment(_line)` in `onhand` and
  `stores`), `src/Help.gs` + HelpHi/HelpMl (topic `add_stock`), `wb.py` captions
- Test: `tests/sim/drop22.js` section 5; `ui22.js`

- [ ] **Step 1: Failing test:** Sales product, storekeeper: `add_stock` tile there, `adjustments` tile not; adding 10 at ₹50 posts
  Dr stock ₹500 / Cr 4930, stock 10; an out adjustment through `adjust.save` from the page is refused while `stores` is off;
  above `stock.adjust_approval_above` it waits in Approvals as today.
- [ ] **Step 2–4:** run (FAIL), implement, run (PASS) with help.js and helpfull.js.
- [ ] **Step 5: Commit** `git commit -m "Drop 22: add stock"`

### Task 7: The direct sales bill

**Files:**
- Modify: `src/Sales.gs` (new `apiInvoiceDirect_`, action `invoices.direct`, right `sales.invoice.create`; shares the posting of
  `apiInvoiceCreate_` through a helper `dtInvoicePost_(tx, user, head, lines)` taken out of it, no behaviour change for order
  bills), `src/Index.html` (Bills › New bill without an order, the order form's line block as the quotation form reuses it),
  `src/Help.gs` (+hi, ml), `wb.py`
- Test: `tests/sim/drop22b.js` (figures by hand); `ui22.js`

**Interfaces:**
- Produces: `invoices.direct {customerId, date, lines: [{itemId, description, qty, uom, rate, discount}], taxInclusive, lut}` →
  `{id, no}`; the bill reads back through `invoices.get` like any bill.
- Offered only when `stores` and `onhand` are both off (`dtPartOn_`); refused otherwise.

- [ ] **Step 1: Failing test:** Accounts product, customer in Kerala, company in Kerala: 2 × ₹1,000 at 18 % → taxable ₹2,000,
  CGST ₹180, SGST ₹180, total ₹2,360; journal Dr customer 2,360 / Cr sales 2,000 / Cr output CGST 180 / Cr output SGST 180; open
  item ₹2,360 due by the payment term; no `stock_ledger` row; GSTR-1 B2B lists it; a receipt of ₹2,360 settles it; tax-included
  ₹2,360 gives the same figures; a customer from Tamil Nadu gives IGST ₹360; over the credit limit refused with the reason; a
  rate with GST above the MRP refused; offered while `onhand` is on → refused; drop4's order bills unchanged (run drop4).
- [ ] **Step 2–4:** run (FAIL), implement, run drop22b, drop4, drop105, drop106 (PASS).
- [ ] **Step 5: Commit** `git commit -m "Drop 22: direct sales bill"`

### Task 8: Excel and PDF from every register and list

**Files:**
- Modify: `src/Index.html` (`exportMenu(name, cols, rows)`: Excel and PDF; `xlsxDownload(name, cols, rows)` with `withXlsx`, money
  and number columns as numbers, dates as dates; replace `csvBtn` uses and `regCsv`), `src/Registers.gs` (action `registers.pdf`
  same filters as `registers.run`, same right; builds HTML with the document letterhead and `dtPdfBlob_`-style conversion,
  returns base64 and file name), `wb.py` captions (`action.excel`, `action.pdf_report`)
- Test: `tests/sim/drop22c.js`; `tests/sim/xlsxfile.js` extended

- [ ] **Step 1: Failing tests:** for each register of drop5's data, `registers.pdf` returns a PDF whose text (simulator HTML)
  holds every row's number and the totals of `registers.run`; refused without the register's right and for a register of a hidden
  part; the page's `xlsxDownload` (run with SheetJS, `XLSX_LIB`) gives a workbook whose cells equal the rows, money as numbers.
- [ ] **Step 2–4:** run (FAIL), implement, run (PASS).
- [ ] **Step 5: Commit** `git commit -m "Drop 22: Excel and PDF reports"`

### Task 9: Help, captions and the record

**Files:**
- Modify: `src/Help.gs`, `src/HelpHi.gs`, `src/HelpMl.gs` (topic `modules`: what-ifs for products and parts; every topic whose
  screen gains Export: one tip), `work/help18/*` allow lists if a guard needs it, `CLAUDE.md` (Files rows for Parts.gs; Status
  entry Drop 22)
- Test: `help.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js`, `captions.js`

- [ ] **Step 1–2:** run the guards after Tasks 1–8 — Expected: they name what is missing.
- [ ] **Step 3:** add the entries in three languages.
- [ ] **Step 4:** guards PASS.
- [ ] **Step 5: Commit** `git commit -m "Drop 22: Help and captions"`

### Task 10: The five passes

**Files:**
- Create: `tests/sim/partscrawl.js` (passes 1 and 2), `tests/sim/drop22d.js` (passes 3 and 4)
- Uses: the cost meter (scratchpad `cost.js`) for pass 5

- [ ] **Pass 1, reachability:** `partscrawl.js <test> <product>` runs a test for its data, sets the product, signs in as every
  client user, opens every tile, list record, button (as `buttoncrawl.js`), Help topic, How do I…, notice and document link;
  fails on anything of a hidden part. Run for desk, sales, accounts over drop5, drop51, drop6, drop101. Expected: 0 found.
- [ ] **Pass 2, direct calls:** every action in every `*_ACTIONS` map called as each client user per product: an action whose
  right's table is hidden is refused; one per visible part still answers. Expected: 0 leaks.
- [ ] **Pass 3, books unchanged:** drop4 order to cash and drop5 request to order run with `full` and with `sales` / `desk`:
  journals, stock ledger and open items equal row by row; `dtIntegrityCheck_` clean.
- [ ] **Pass 4, switching:** desk → full → desk, sales → accounts, single part off and on, with open records: every record still
  opens after switching back, the edit log has one row per switch, a client user's `parts.apply` refused.
- [ ] **Pass 5, speed and outputs:** the cost meter over drop4, drop5 with `desk` and `full`: cache trips and reads a call not
  higher than Drop 19.93's figures; every register of each product exported to xlsx and PDF equals the screen.
- [ ] Full suite `npm test` green; findings fixed with a failing test first; commit `Drop 22: five passes`.
- [ ] Test copy: `clasp -u test -P .clasp.test.json push -f`, `run setupAll` until `[]`, deploy; `healthCheck` clean.
