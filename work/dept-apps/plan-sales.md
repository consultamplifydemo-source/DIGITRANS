# Sales app (`sales`): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** cut the Sales department out of the full DigiTrans system as an app of its own in `apps/sales/`. It keeps the same sheet structure and every admin feature, adds its own reports with Excel, and is built and tested in the simulator.

**Architecture:** the second app of the six (approach B: a separate copy). It is made the way `apps/pstores` was:
- the cutter `tools/apps/subset.py` writes a strict subset of dd-3.04;
- the full `src/` is copied and cut down;
- shared helpers held by dropped files move into `src/Common.gs`.

Start from what the Purchase & Stores app already proved, rather than from scratch:
- its `Store.leftOut`, `Common.gs` and `Seed.gs` patterns;
- its guards: `calls.js`, `leftout.js`, `install.js`, `pageactions.js`, `helpwords.js`;
- its build and deploy tools and build tests;
- the cut tools in `tools/apps/`: `pagecut.js`, `helpcut.js`, `capscut.js`, `draw_extract.py`.

**Tech stack:**
- Google Apps Script (V8) and HTML Service;
- the Node simulator;
- Python 3 for the dictionary;
- terser for the build;
- Playwright for page tests;
- SheetJS (`XLSX_LIB` = an xlsx@0.18.5 package, e.g. `../digitrans-purchase/node_modules/xlsx`).

**Spec:** `work/dept-apps/design.md` (approved 11 Dec 2026), section 5 row Sales, section 7 row Sales, and Q2. Read it, the repo's `CLAUDE.md` and `apps/pstores/CLAUDE.md` first.

## Global constraints
- The app's dictionary is a strict subset of dd-3.04: no table, column, permission, role, module or caption is renamed, retyped or added. The only additions are the app's own captions under the key group `app.`, in `source/captions.json`. A test proves it.
- Modules:
  - CORE and C12;
  - C3, C9, X4, X6, X10, POS, ECM, DMS, COM, SUB, LOY, FRN and PRP;
  - C1, C2 and C5 underneath for the books;
  - X1 for stock on hand (Add stock, the stock list, deliveries; as Drop 22's Sales product: parts `sales` + `onhand`).
- Modules left out:
  - EXIM (it depends on C4), so orders and quotations are in rupees only;
  - EXP, SER, WMS and BAT, so there are no batches, serials, places inside a store or pick lists;
  - MKP (Finance).
- App code `sales`. Drive folder `DigiTrans › <code>`, config `<code>_config`, data files `<code>_<schema>`, made by `startFresh()`. `DT.DD_VERSION` = `sales-1.0`. Product name "DigiTrans Sales".
- Every CLAUDE.md rule except rule 1 holds inside the app:
  - writes only through `Tx.run`;
  - data tabs hold values only;
  - captions in en, hi and ml;
  - codes shown through `opt()`;
  - icon-first screens;
  - the DigiTrans account shown as System.
- **Stops at its own record.** A kept flow that ends in another department's document stops at its own record and shows it in a list that downloads to Excel, as Q1 and the pstores client-stock ruling do. The other department's documents are purchase orders, purchase requests, payment or expense vouchers, and employee records. The known cases are commission to outside agents (no expense bill voucher) and property repairs or brokerage paid to vendors; the implementer lists any more in CLAUDE.md.
- **Vendors are kept only as commission agents.** Parties may have the vendor role so that a customer can name its agent (`mdm.customer.agent_party_id`). There are no vendor screens, bills or payments.
- The full system in `src/`, `tests/` and `tools/` at the repo root is never changed by this plan. `tools/apps/` may change, but it must still produce `apps/pstores` byte for byte: rerunning pstores' `subset.py` gives the same `Dictionary.gs`.
- `apps/pstores` is not changed, except to copy shared tool changes back.
- Never deploy, push or merge. `apps/sales/tools/deploy.js` knows no system.
- The built app is under 8,500,000 bytes.
- Page suites exit 1 on a failed expectation.
- A ported check whose figures change is a fault to find, not a number to update.
- Commits add files by name and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review focus
1. **A screen offering a purchase, HR or finance step.** For example:
   - "Make a purchase request" from a low-stock alert;
   - "Return to vendor" on returned goods (11.05);
   - the agent's expense bill;
   - a supplier on the item form;
   - an employee picker for the salesperson.

   Expect: the step is gone, or it stops at a record of this app. The crawls (Task 5) and `calls.js` (Task 3) find it.
2. **A customer form, order or bill asking for a currency, a batch or a serial number.** Expect: none of these. Items are saved with tracking `none` only (Task 5 form checks).
3. **The credit check on an order, counter sale or quotation with credit groups (X10) on and off.** Expect: the same figures as the full system (Task 6, drop178 and drop1955 ported).
4. **A nightly or 15-minute job step of a dropped module.** For example, booking escalation, the purchase reminders, the vendor portal, the stores report. Expect: the step is gone; every job runs once with each `cfg.job_state` row ok (Task 4).
5. **An Excel download of a 14.xx report.** Expect: codes shown as words, dates as dates, numbers as numbers, and a totals row matching the hand figures (Tasks 7 and 8, read back with SheetJS).

---

### Task 1: The app's dictionary

**Files:**
- Create in `apps/sales/tools/dictionary/`:
  - `source/dd-3.04.json`, a copy of pstores' source;
  - `source/app.json`;
  - `source/tables.txt`;
  - `source/extract.json`, drawn by `tools/apps/draw_extract.py`;
  - `source/captions.json`, empty `[]` for now;
  - `subset.py`, a byte-identical copy of `tools/apps/subset.py`.
- Create `apps/sales/EXTRACT.md`.
- Generated: `apps/sales/src/Dictionary.gs` and `apps/sales/tests/sim/dictionary.json`.
- Test: `apps/sales/tests/sim/sales.js`, modelled on `apps/pstores/tests/sim/pstores.js`.

**Interfaces:**
- Consumes: `python subset.py <version>` and `python ../../../../tools/apps/draw_extract.py` as `tools/apps/README.md` describes.
- Produces: a dictionary with the module codes in the Global constraints and `DT_LEFT_OUT`.

- [ ] **Step 1: Write `sales.js`.** It checks:
  - every kept table, column, permission, role and caption is identical to dd-3.04, except `ui_text` keys starting `app.`;
  - the module codes are exactly CORE, C1, C2, C3, C5, C9, C12, X1, X4, X6, X10, POS, ECM, DMS, COM, SUB, LOY, FRN, PRP;
  - `DT_LEFT_OUT` together with the kept tables gives every table of dd-3.04, with none twice;
  - every column on EXTRACT.md's dropped list is absent;
  - `tools/apps/subset.py` and the app's copy are identical;
  - rerunning pstores' cutter leaves `apps/pstores/src/Dictionary.gs` unchanged.
- [ ] **Step 2: Run** `node apps/sales/tests/sim/sales.js`. Expect FAIL: no dictionary.
- [ ] **Step 3: Write `tables.txt` and `app.json`.** Draw tables from:
  - the `sales` schema;
  - `mdm` parties, customers, vendors (agents only), items, categories, units, price lists, schemes, credit groups, kinds of business;
  - the module tables of LOY, DMS, ECM, FRN, PRP, SUB and X6;
  - the stock-on-hand tables (`purchase.stock_balance`, `purchase.stock_ledger`, `purchase.inventory_adjustment(_line)`, and `purchase.stock_lot` only if `Ledger.gs` needs it);
  - the books tables the kept code posts to (`fin.journal_*`, `fin.open_item`, `fin.allocation`, `fin.receipt`, `fin.refund_voucher`, the TCS and TDS-kept-back tables, `fin.ic_note` only if Group needs it);
  - CORE, C12 and `wf` approvals, notices and checks;
  - every table the kept files name (grep, as pstores did).

  Drop a column when it points to a table not kept or belongs to a module not kept. `text_drop` takes the caption groups of dropped departments. Write EXTRACT.md as pstores' does.
- [ ] **Step 4: Run** `python subset.py sales-1.0` in `apps/sales/tools/dictionary`, then the test. Expect PASS, with the counts printed.
- [ ] **Step 5: Commit.**

### Task 2: The code copy and left-out tables

**Files:**
- Create `apps/sales/src/`, a copy of `src/` without `Dictionary.gs`.
- Create `apps/sales/package.json`.
- Create `apps/sales/tests/sim/`: the simulator (`lib.js`, stubs, `loadorder.js`, `uikit.js`) copied from `apps/pstores/tests/sim`, with paths for `apps/sales`, and the pstores `lib.js` wrapper that skips a missing module, logging one line.
- Modify `apps/sales/src/Core.gs` (`Store.leftOut`, ported from `apps/pstores/src/Core.gs`) and `Util.gs`.
- Test: `apps/sales/tests/sim/leftout.js`, adapted from pstores.

**Interfaces:**
- Produces: `Store.leftOut(full) -> boolean`, with the same behaviour as pstores:
  - reads of a left-out table give `[]` or `null`;
  - writes throw `left_out: <table>`;
  - an unknown name still throws.
- `Util.gs`: `DT.CLIENT` default `sales`, `DT.DD_VERSION` `sales-1.0`, tab title fallback "DigiTrans Sales".

- [ ] **Step 1: Write `leftout.js`.** On a fresh install it checks:
  - `Store.all('purchase.purchase_order')` is `[]`;
  - `Store.get('hr.payslip', 'x')` is `null`, with and without `Store.withArchive`;
  - inserting into `purchase.supplier_bill` throws `left_out`;
  - `Store.all('nope.table')` still throws.
- [ ] **Step 2: Run it.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run it.** Expect PASS.
- [ ] **Step 5: Commit.**

### Task 3: Cut the server code

**Files:**
- Delete from `apps/sales/src/`. Starting list; `calls.js` decides the rest:
  - **Purchase and stores:** Purchase, Sourcing, Receiving, StockCount, Payables, VendorPortal, Msme, QuickBuy, Customs, Scoring, Tds, DebitNotes, LandedCost, JobWork, Freight, ItcReversal, Stores, Batches, Storage, Counts, Picking, StockReports (keep any stock-list helper a kept file calls, in Common.gs), Serials, Checks (keep only what dispatch checklists need, if kept), VendorMoney, Intercompany.
  - **HR:** Hr, Attendance, Leave, Payroll, PayInputs, Recruit, Exit, Statutory, People, Transfer, Provisions, Claims.
  - **Finance screens:** Accounts, Banking, Finals, GstReturns, TdsReturns (keep `dtTcsFor_` and TDS kept back on receipts in Common.gs), FixedAssets, Budgets, Borrowings, Investments, Forex, Consol, Mis, AuditRoom.
  - **Operations and industry:** Production, Service, Records, Work, Rentals, Deployment, Fleet, Kitchen, Bookings, BookingPortal, Booking.html, Appointments, Patients, Enrolment, Events, Marketplace, Lending, Funds, Crops, Waste, Formulas, ClientStock.
  - **Other:** Parts, Repair, VendorPortal pages in PortalApi and Portal.html (the candidate pages go too; keep the file only if nothing is left, otherwise drop it).
- Keep:
  - Sales, Crm, CreditNotes, CreditGroups, Receivables, Refunds, Returns (without return to vendor), Pos, Billing (agreements and recurring billing only: project billing and timesheets are Operations);
  - Industry and the files of LOY, DMS, ECM, FRN and PRP;
  - Documents (sales kinds only);
  - Books (`statements.*` for customers only; `petty.*` goes);
  - YearEnd, as pstores kept it;
  - Masters, Group (switching companies), Import, Registers, Archive and History.
- Create `apps/sales/src/Common.gs`. Start from pstores' and keep only what this app calls: bank accounts (`banks.save`, `dtBankRows_`), and any helper the dropped files held.
- Test: `apps/sales/tests/sim/calls.js`, copied from pstores (undefined calls, literal tables not in the app, typeof guards on undefined names), and `loadorder.js`.

**Interfaces:**
- `TILES` keeps:
  - the sales, CRM, counter, commission, agreements, credit, customer statements, stock-on-hand (Stock, Add stock) and industry tiles of the kept modules;
  - the masters (parties, items, categories, units, GST rates, price lists, kinds of business);
  - the reports and admin tiles.
- `dtApprovalSource_` keeps the sales sources only: discount, credit release, quotation, document waiver, document expiry, stock adjustment.
- Commission agents: `comm.agentBills` and `dtComAgentBills_` go. The commission month shows each agent's amount and downloads it, and Help says Accounts books it.

- [ ] **Step 1: Copy `calls.js` and run it on the uncut copy.** Expect PASS (0 missing).
- [ ] **Step 2: Delete the files.** Run `calls.js`. Expect FAIL with the missing names.
- [ ] **Step 3: Move, cut and trim until both tests pass.** Remove a branch that only serves a dropped department; do not just guard it.
- [ ] **Step 4: Run** `node tests/sim/calls.js && node tests/sim/loadorder.js`. Expect PASS.
- [ ] **Step 5: Commit.**

### Task 4: Install, seed and jobs

**Files:**
- Modify `apps/sales/src/Setup.gs`, `Seed.gs`, `Jobs.gs` and `Copy.gs`.
- Test: `apps/sales/tests/sim/install.js`, adapted from pstores.

**Interfaces:**
- Seed.gs follows pstores' rewrite: declarative `SA_SETTINGS_`, `SA_LEDGERS_`, `SA_SERIES_` and `SA_APPROVALS_`, with values copied from the full system's seeds for the kept modules. There is one idempotent upgrade routine, and `DT_MIGRATIONS` is empty.
- `jobNightly`, `jobHourly` and `jobDispatcher` keep only steps of kept modules: archiving, receivables reminders, credit hold, CRM, contracts, loyalty, rent, integrity, backup, recovery.
- `healthCheck()` lists the app's settings, ledgers and series.

- [ ] **Step 1: Write `install.js`.** It checks:
  - `setupAll()` twice: the second run writes no row and no tab;
  - every kept table has its tab with headers in dictionary order;
  - the modules seeded are those of Task 1, all on;
  - `digitrans.admin` signs in with PIN 246810 and must change it;
  - each job runs once with every `cfg.job_state` row ok;
  - `startFresh()` in `DigiTrans › acme` makes `acme_config`;
  - `healthCheck()` reports nothing missing;
  - no seed touches a left-out table.
- [ ] **Step 2: Run it.** Expect FAIL.
- [ ] **Step 3: Trim and rewrite.**
- [ ] **Step 4: Run it.** Expect PASS.
- [ ] **Step 5: Commit.**

### Task 5: Pages and Help

**Files:**
- Modify `apps/sales/src/Index.html` with `tools/apps/pagecut.js` and `apps/sales/tools/pages-drop.txt`. Remove the blocks of dropped departments:
  - purchase, stores beyond stock on hand, quality, vendors;
  - HR, payroll, recruitment;
  - finance screens other than customer statements and bank accounts;
  - operations, industry modules not kept;
  - work and records, consolidation, group report and group balances;
  - the Products card.
- Modify `HelpData.gs`, `HelpHi.gs`, `HelpMl.gs`, the three glossary files and `Help.gs`, with `tools/apps/helpcut.js` (`help-keep.json`, `help-patch.json`). `HELP_FLOWS` keeps overview, o2c, lead2order, parties, approvals, setup, mywork and the industry flowchart parts of kept modules.
- Test: `apps/sales/tests/sim/uisales.js`. Port the guards `help.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js`, `captions.js`, `caps.js`, `helpwords.js` (WORDS for this app: purchase order, supplier, vendor bill, GRN, inspection, batch, serial, employee record, line manager, org chart, payroll, chart of accounts, voucher, currency), `pageactions.js`, `opencrawl.js`, `gatecrawl.js` and `buttoncrawl.js`, with the `work/help18` files they read copied into `apps/sales/work/help18/` and trimmed.

**Interfaces:**
- The party form has Customer, and Vendor only as an agent. It has no vendor payment or TDS fields.
- The item form has selling price, MRP, lowest price and sales unit. It has no purchase rate, reorder, quality, storage or tracking fields.
- The Company page keeps export under LUT (exports are in rupees).
- Modules lists the app's modules: DigiTrans switches them, and the client sees them read-only.

- [ ] **Step 1: Write `uisales.js`** (uikit, phone width, Hindi). It checks:
  - the Super admin sees the sales, CRM, counter, reports and admin tiles and no purchase, HR or finance tile;
  - the party form has no vendor payment fields;
  - the item form has a selling price and no reorder level;
  - Modules shows the app's modules read-only;
  - Users › Access lists only kept modules;
  - Help opens at Customer orders and the o2c flowchart draws.
- [ ] **Step 2: Run the guards and `uisales.js`.** Expect FAIL.
- [ ] **Step 3: Cut the page, Help and glossary** until every guard passes. Fix text rather than allow-listing false text.
- [ ] **Step 4: Run** the guards, `uisales.js`, `opencrawl.js drop4.js`, `gatecrawl.js` and `buttoncrawl.js drop4.js drop131.js`. Expect PASS: no screen calls a missing action, and no refusal outside `ALLOW_`.
- [ ] **Step 5: Commit.**

### Task 6: The full system's sales tests

**Files:**
- Copy into `apps/sales/tests/sim/` and adapt. This is a starting list; add any suite whose actions the app keeps, and drop one whose actions are all gone, saying why in the report:
  - **Server:** flow, drop4, drop41, drop42, drop6, drop61, drop131, drop153 (agreements and recurring billing parts), drop162 (counter and commission parts), drop171 (sales PDF kinds), drop172–drop175 (parties: customer side), drop178 (credit groups), drop1913, drop1914, drop1919, drop1921, drop1922, drop1925, drop1926, drop195, drop197, drop199, drop1939, drop1946, drop1950, drop1952, drop1953, drop1955, drop1956, drop1958, drop1961, drop1965, drop1971, drop2111, drop2112, drop2113, drop2114, drop2117, drop221, drop222, imports, xlsxfile, pdfall (over the kept suites).
  - **Page:** ui4, ui41, ui42, ui6, ui131, ui153, ui162, ui1916, ui1919, ui192, ui1921, ui1922, ui1925, ui1926, ui1932, ui1933, ui1935, ui1945, ui197, ui199.
- Modify the `apps/sales/package.json` `test` and `test:ui` scripts.

Adapt as pstores did. Where a test used a vendor, purchase or store step to set up stock, give the stock with Add stock (`stock.add`) at the same cost, so later figures stay the same. A check that needs a dropped department is removed, with a comment naming it.

- [ ] **Step 1: Copy the suites and run** `npm test` in `apps/sales`. Record the failures.
- [ ] **Step 2: Fix each failure.** Fix the app's code when the app is wrong, or the test when it used a dropped department. Explain every changed figure in the report.
- [ ] **Step 3: Run** `npm test` and `npm run test:ui`. Expect every suite to pass, with each page suite exiting 1 when an expectation fails.
- [ ] **Step 4: Commit.**

### Task 7: Reports tile and output GST, orders, bills, receipts, sales by customer and item

**Files:**
- Modify `apps/sales/src/Registers.gs` and `Index.html`, and `HelpData.gs` plus Hi and Ml.
- Modify `apps/sales/tools/dictionary/source/captions.json` (`app.` captions in en, hi and ml) and rerun `subset.py`.
- Test: `apps/sales/tests/sim/reports.js` and `apps/sales/tests/sim/uireports.js`.

**Interfaces:**
- The tile `registers` is shown as Reports (`app.reports`). Groups:
  - Sales 14.xx;
  - Customers and money 11.01–11.05;
  - Checks 12.02 (related parties, sales side: bills, credit notes and receipts with parties linked to group entities).

  11.05 shows no "sent back to the supplier" outcome. Each register keeps its own right, Print and the Download menu (Excel with a totals row, CSV, PDF up to 2,000 rows).
- New registers, each `[id, key, title, description, right, filters]`:
  - **14.11 Output GST by bill** (`sales.invoice.view`; from, to, customer). One row per posted bill, and per credit note as minus, from the output tax lines. Columns: date, document, customer, customer GSTIN, place of supply, GSTR-1 table (4A B2B, 7 B2C, 6A export under LUT or with IGST, 9B credit notes), taxable value, IGST, CGST, SGST, cess, and TCS when kept. Totals per GSTR-1 table and overall.
  - **14.01 Order register** (`sales.sales_order.view`; from, to, customer, status): number, date, customer, salesperson, value before tax, tax, total, status, delivered %.
  - **14.02 Sales register** (`sales.invoice.view`; from, to, customer): bills with taxable value, tax, round off, total, due, status.
  - **14.03 Receipts** (`fin.receipt.view`; from, to, customer, way paid): receipt, date, customer, way, reference, amount, TDS kept back, set against.
  - **14.04 Sales by customer** and **14.05 Sales by item** (`sales.invoice.view`; from, to): billed less credit notes before tax, quantity (item), tax, number of bills, share of the total.

- [ ] **Step 1: Write `reports.js` with figures worked out by hand.**
  - **14.11:** bill A ₹10,000 at 18 % intra-state to a registered customer (CGST ₹900, SGST ₹900, table 4A); bill B ₹5,000 at 18 % inter-state to a registered customer (IGST ₹900, 4A); bill C ₹2,000 at 5 % intra-state to an unregistered customer (CGST ₹50, SGST ₹50, table 7); a credit note of ₹1,000 at 18 % on bill A (minus ₹90 each, 9B). Totals: taxable ₹16,000, IGST ₹900, CGST ₹860, SGST ₹860; table 4A ₹15,000, table 7 ₹2,000, table 9B −₹1,000.
  - **14.04 and 14.05** on the same data: the registered customer ₹14,000 and the other ₹2,000.
  - **14.03:** ₹11,800 received with ₹200 TDS kept back shows amount ₹11,600 and TDS ₹200.
  - **Access:** every register listed runs as `digitrans.admin` and as the client's Super admin on drop4's data, and a counter cashier without `sales.invoice.view` does not see 14.11.
- [ ] **Step 2: Write `uireports.js`.** It opens Reports, runs 14.11, downloads Excel and reads it back with SheetJS: dates are dates, amounts are numbers, the GSTR-1 table shows in words, and the totals row matches. It also checks the CSV totals row.
- [ ] **Step 3: Run both.** Expect FAIL.
- [ ] **Step 4: Implement** the tile caption, the registers, the captions and the Help entries (the Reports topic gains each new report in three languages).
- [ ] **Step 5: Run both and the Help and caption guards.** Expect PASS.
- [ ] **Step 6: Commit.**

### Task 8: Dues, quotations, leads, deliveries and counter sales

**Files:**
- Modify `Registers.gs`, `Index.html`, the Help files and `captions.json`.
- Test: extend `reports.js` and `uireports.js`.

**Interfaces:**
- **14.06 Customer dues by age** (`fin.receipt.view`; as on, customer): open bills in the buckets of `AGE_BUCKETS_`, with past dates from allocations as Books.gs does.
- **14.07 Quotations and conversion** (`sales.quotation.view`; from, to, salesperson): quotations with status and value, ordered or not, and the conversion % by salesperson. Optional lines are left out of value, as on the quotation.
- **14.08 Leads by stage and source** (`sales.lead.view`, whose rows follow `dtCrmSees_`; from, to): counts and expected value by stage and by source.
- **14.09 Deliveries pending** (`sales.delivery.create` or `sales.sales_order.view`; customer): confirmed order lines with quantity still to send, days since the promised date.
- **14.10 Counter sales by day and way paid** (`sales.pos_session.view`; from, to): per day, totals by cash, card, UPI and credit, with bills and the drawer difference.

- [ ] **Step 1: Extend `reports.js` with figures worked out by hand.**
  - **14.06:** bills of ₹1,000 due 10 days ago, ₹2,000 due 40 days ago and ₹3,000 due 100 days ago, with ₹500 received against the first. Buckets 1–30 ₹500, 31–60 ₹2,000, 91–180 ₹3,000.
  - **14.07:** three quotations by one person, one ordered, gives 33.3 %.
  - **14.08:** two leads from Walk-in, one won.
  - **14.09:** an order of 10 with 4 delivered shows 6 pending.
  - **14.10:** a day with cash ₹2,360 and UPI ₹1,180.
  - Each register is refused to a person without its right.
- [ ] **Step 2: Extend `uireports.js`.** Download 14.06 to Excel and read it back.
- [ ] **Step 3: Run.** Expect FAIL.
- [ ] **Step 4: Implement** with captions and Help in three languages.
- [ ] **Step 5: Run** `npm test` and `npm run test:ui`. Expect PASS.
- [ ] **Step 6: Commit.**

### Task 9: Build, deploy tool and hand-off

**Files:**
- Create `apps/sales/tools/build.js` and `apps/sales/tools/deploy.js`, copies of pstores' (`SYSTEMS` empty; `DT_SYSTEMS` honoured only with `DT_CLASP`).
- Create `apps/sales/tests/build/`, copies adapted.
- Create `apps/sales/CLAUDE.md`, `apps/sales/.gitignore` and `.claspignore`.
- Modify `apps/sales/package.json`, so that `npm test` starts with the build tests.

**Interfaces:**
- `node tools/build.js` in `apps/sales` writes `build/src` under 8,500,000 bytes, and the app's checks (load order, Help same answers in en/hi/ml) pass on the built tree.
- `node tools/deploy.js demo "x" --dry-run` exits 1 with "unknown system".
- `CLAUDE.md` follows `apps/pstores/CLAUDE.md`:
  - what is in it;
  - rule 1 set aside;
  - the dictionary as a subset and how to change it;
  - the code differences, including every "stops at its own record" case;
  - install, noting that the client folder is never named `sales`;
  - deploying once a system is added;
  - the tests.

  Every statement is checked against the code before commit.

- [ ] **Step 1: Copy and adapt the build tests.** Run them. Expect FAIL until the tools are copied.
- [ ] **Step 2: Copy the tools and write `CLAUDE.md`.**
- [ ] **Step 3: Run** `npm test`, `npm run test:ui` and `node tools/build.js`. Expect PASS, with the size printed.
- [ ] **Step 4: Commit.**
