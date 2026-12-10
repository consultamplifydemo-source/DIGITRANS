# Purchase & Stores app (`pstores`): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** cut the Purchase & Stores department out of the full DigiTrans system as an app of its own in `apps/pstores/`: same sheet structure, every admin feature, its own reports with Excel, built and tested in the simulator.

**Architecture:** a separate copy of the code (approach B). A strict subset of the dd-3.04 dictionary is written by a generic cutter (`tools/apps/subset.py`), the full `src/` is copied and cut down, and the shared helpers held by dropped files move into `src/Common.gs`. The method is the Purchase cut of 20 Nov 2026 (`../digitrans-purchase`, its `CLAUDE.md` and `tools/dictionary/subset.py`), applied to today's code.

**Tech stack:** Google Apps Script (V8), HTML Service, the Node simulator in `tests/sim/`, Python 3 (standard library) for the dictionary, terser for the build, Playwright for page tests, SheetJS (`XLSX_LIB` = an xlsx@0.18.5 package) for Excel read-back.

**Spec:** `work/dept-apps/design.md` (approved 11 Dec 2026). Read it and the repo's `CLAUDE.md` first.

## Global constraints
- The app's dictionary is a strict subset of dd-3.04: no table, column, permission, role, module or caption is renamed, retyped or added. A test proves it.
- Modules: CORE, C12, C4, X1, X9, JOB, SER, EXP, WMS, QC, and C1, C2, C5 underneath for the books. No EXIM (it depends on C3).
- App code `pstores`. Drive folder `DigiTrans › <code>`, config `<code>_config`, data files `<code>_<schema>`, made by `startFresh()`. `DT.DD_VERSION` = `pstores-1.0`.
- Every CLAUDE.md rule except rule 1 holds inside the app: `Tx.run` only, values only in data tabs, captions in en/hi/ml, `opt()` for codes, icon-first, the DigiTrans account shown as System.
- The full system in `src/`, `tests/`, `tools/` at the repo root is never changed by this plan, except for adding `tools/apps/`.
- Never deploy, push or merge. `apps/pstores/tools/deploy.js` knows no system yet.
- The built app is under 8,500,000 bytes.
- Commits add files by name and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review focus
1. A tile, button or page block that calls a server action or page function the app no longer has. Expect: none exists. `calls.js` (Task 3) and the crawls (Task 5) find it.
2. Include archived, notices, History or the edit log asking for a table that was left out. Expect: an empty list, never an error (Task 2, `leftout` checks).
3. The party form and the item form asking for customer or selling fields (price, MRP, credit). Expect: vendor fields only (Task 5, the `uipstores.js` form checks).
4. A nightly, hourly or 15-minute job step that reads a table that was left out. Expect: the step is gone, or it reads nothing and records ok (Task 4, `jobs` check runs every job once).
5. An Excel download showing a raw code or a number stored as text. Expect: words through `opt()` and typed cells (Task 6, read back with SheetJS).

---

### Task 1: The cutter and the app's dictionary

**Files:**
- Create: `tools/apps/subset.py`, `tools/apps/README.md`
- Create: `apps/pstores/tools/dictionary/source/dd-3.04.json` (copy of `tests/sim/dictionary.json`), `apps/pstores/tools/dictionary/source/app.json`, `apps/pstores/tools/dictionary/source/extract.json`, `apps/pstores/tools/dictionary/subset.py` (a copy of `tools/apps/subset.py`)
- Generated: `apps/pstores/src/Dictionary.gs`, `apps/pstores/tests/sim/dictionary.json`
- Test: `apps/pstores/tests/sim/pstores.js`

**Interfaces:**
- Produces: `python subset.py <version>`, run in `apps/<code>/tools/dictionary`. It reads `source/dd-*.json`, `source/app.json` (`{"code", "name", "modules": [...], "text_drop": [...], "extra_perms": [...]}`) and `source/extract.json` (`{"tables": [{"table": "schema.name", "keep": [columns]}]}`), and writes `src/Dictionary.gs` in today's packed form: `DT_DICTIONARY_VERSION`, `DT_DICTIONARY_Z`, `dtDictionary_()` as `tools/dictionary/export_gs.py` writes them, plus `var DT_LEFT_OUT = [...]` (the full dictionary's tables not kept).
- Rules, from the Purchase cut's `subset.py`: tables and columns from extract.json; a module whose `depends_on` names a module not kept stops the run; permissions kept when their table is kept (or listed in `extra_perms`) and their module is kept; job roles kept when their module is kept; `role_permission` columns only for kept roles; `ui_text` without the `text_drop` groups; references to left-out tables printed.

- [ ] **Step 1: Write `apps/pstores/tests/sim/pstores.js`.** It loads both dictionaries and checks:
  - every kept table and column exists in dd-3.04 with the same type, `ref`, required flag and choices;
  - every kept permission, role and caption is identical to dd-3.04;
  - the module codes are exactly CORE, C1, C2, C4, C5, C12, X1, X9, JOB, SER, EXP, WMS, QC;
  - `DT_LEFT_OUT` together with the kept tables gives every table of dd-3.04, with none twice;
  - every column of `EXTRACT.md`'s "dropped" list is absent.
- [ ] **Step 2: Run** `node apps/pstores/tests/sim/pstores.js`. Expect FAIL: no dictionary.
- [ ] **Step 3: Write `tools/apps/subset.py` and the pstores sources.** Draw extract.json up from:
  - the `purchase` schema;
  - the stores tables of X1, WMS, EXP, SER and QC;
  - CORE and C12;
  - the books tables the kept code posts to (`fin.journal_*`, `fin.open_item`, `fin.allocation`, `fin.payment`, `fin.vendor_refund`, the TDS and ITC tables);
  - every table the kept files name (grep `Store.(all|find|get|tail)\('` and `tx.(insert|update)\('` in the Task 3 keep list).
  
  Drop a column when it points to a table not kept or belongs to a module not kept. Write `apps/pstores/EXTRACT.md` as the Purchase cut's `EXTRACT.md` does: counts, how chosen, a table of dropped columns with the reason.
- [ ] **Step 4: Run** `python subset.py pstores-1.0` in `apps/pstores/tools/dictionary`, then the test. Expect PASS, and the script's table counts printed.
- [ ] **Step 5: Commit.**

### Task 2: The code copy and left-out tables

**Files:**
- Create: `apps/pstores/src/` (copy of `src/` without `Dictionary.gs`, which Task 1 wrote), `apps/pstores/package.json`, `apps/pstores/tests/sim/` (copy of the simulator: `lib.js`, the stubs, `loadorder.js`)
- Modify: `apps/pstores/src/Core.gs`, `apps/pstores/src/Util.gs`
- Test: `apps/pstores/tests/sim/leftout.js`

**Interfaces:**
- Produces: `Store.leftOut(full) -> boolean` (true for a name in `DT_LEFT_OUT`). `Store.all`, `find`, `tail` give `[]` and `get` gives `null` for such a table, live, archived or set aside. `tx.insert` or `tx.update` of one throws `Error('left_out: <table>')`. `Archive.find` and `Store.withArchive` skip such tables. A name that is neither kept nor left out still throws as today. Port this from `../digitrans-purchase/src/Core.gs:77-102`.
- `Util.gs`: `DT.CLIENT` default `pstores`, `DT.DD_VERSION` `pstores-1.0`, product name "DigiTrans Purchase & Stores" for the tab title fallback.

- [ ] **Step 1: Write `leftout.js`.** On a fresh simulator install it checks that:
  - `Store.all('sales.sales_order')` is `[]` and `Store.get('sales.invoice', 'x')` is `null`, with and without `Store.withArchive`;
  - inserting into `hr.payslip` throws `left_out`;
  - `Store.all('nope.table')` still throws.
- [ ] **Step 2: Run it.** Expect FAIL.
- [ ] **Step 3: Implement** in Core.gs and Util.gs.
- [ ] **Step 4: Run it.** Expect PASS.
- [ ] **Step 5: Commit.**

### Task 3: Cut the server code

**Files:**
- Delete from `apps/pstores/src/`, starting list:
  - **Sales:** Sales, Crm, CreditNotes, CreditGroups, Receivables, Refunds, Returns, Pos, Billing, Intercompany;
  - **HR:** Hr, Attendance, Leave, Payroll, PayInputs, Recruit, Exit, Statutory, People, Transfer, Provisions, Claims;
  - **Finance screens:** Accounts, Banking, Finals, GstReturns, TdsReturns, FixedAssets, Budgets, Borrowings, Investments, Forex, Consol, Mis, AuditRoom, Customs;
  - **Operations and industry:** Production, Service, Records, Work, Rentals, Deployment, Fleet, Kitchen, Bookings, BookingPortal, Booking.html, Appointments, Patients, Enrolment, Events, Loyalty, Distributors, Franchise, Online, Marketplace, Lending, Property, Funds, Crops, Waste, Formulas;
  - **Other:** Parts, Repair.
- Keep (by need): YearEnd (only `dtYearFiles_`, `dtPeNewYear_`, the month locks behind `Ledger.checkOpen`), Books (only `statements.*` for vendors, `petty.*` out), Industry (only `dtIndRegister_` and the helpers ClientStock uses), ClientStock (WMS), PortalApi and Portal.html (vendor and registration pages only; the candidate and outside-interviewer pages go), and Group (one company or several).
- Create: `apps/pstores/src/Common.gs`. It holds the shared functions that dropped files held and kept files call: the approvals engine of `Sales.gs` (`dtRaiseApprovalFor_`, `approvals.list/decide` without the sales-order branches), `dtNames_` if its file goes, `banks.save` and `dtBankRows_` from Accounts.gs, and any other the test finds.
- Test: `apps/pstores/tests/sim/calls.js`, `apps/pstores/tests/sim/loadorder.js`

**Interfaces:**
- Produces: `node tests/sim/calls.js`. It parses every `.gs` (acorn, as `tests/build` does) and lists every called identifier that matches `/^(dt|api)[A-Z]/` or is a top-level `var` object method used as `X.y(` (Store, Tx, Ledger, Stock, Tax, Numbers, Auth, Config, Jobs, Archive) and is defined nowhere in the app. It also lists every action name in `api()`'s dispatch tables whose handler is undefined. It exits 1 with the list.
- Every `typeof X !== 'undefined'` guard on a dropped module may stay. A branch that only serves a dropped department is removed, not guarded.

- [ ] **Step 1: Write `calls.js`. Run it on the uncut copy.** Expect PASS (0 missing). This proves the test against today's code.
- [ ] **Step 2: Delete the files.** Run `calls.js`. Expect FAIL with the missing names.
- [ ] **Step 3: Move, cut and trim** until `calls.js` and `loadorder.js` pass. `TILES` in Api.gs keeps the purchase, stores, quality, vendor, masters (parties as vendors, items, categories, units, GST rates), reports and admin tiles. `dtApprovalSource_` keeps only purchase sources.
- [ ] **Step 4: Run** `node tests/sim/calls.js && node tests/sim/loadorder.js`. Expect PASS.
- [ ] **Step 5: Commit.**

### Task 4: Install, seed and jobs

**Files:**
- Modify: `apps/pstores/src/Setup.gs`, `Seed.gs`, `Jobs.gs`, `Copy.gs`
- Test: `apps/pstores/tests/sim/install.js`

**Interfaces:**
- `setupAll()` on an empty simulator makes `pstores_config` and one data file per kept schema (plus the year files of split tables), seeds only kept tables, and runs `dtUpgrade_` steps that touch only kept tables (an `add`/`upd` of a left-out table is skipped). A second run changes nothing.
- `jobNightly`, `jobHourly` and `jobDispatcher` run only steps whose tables are kept.
- `startFresh()` works for a folder `DigiTrans › <code>`.

- [ ] **Step 1: Write `install.js`.** It checks:
  - `setupAll()` twice: the second run writes no row and no tab;
  - every kept table has its tab with headers in dictionary order;
  - the modules seeded are the 13 of Task 1, all on;
  - `digitrans.admin` signs in with PIN 246810 and must change it;
  - each of `jobNightly`, `jobHourly`, `jobDispatcher` runs once with every `cfg.job_state` row ok;
  - `startFresh()` in `DigiTrans › acme` makes `acme_config`;
  - `healthCheck()` returns no missing settings, ledgers or series.
- [ ] **Step 2: Run it.** Expect FAIL.
- [ ] **Step 3: Trim** setup, seeds, upgrade steps and job steps.
- [ ] **Step 4: Run it.** Expect PASS.
- [ ] **Step 5: Commit.**

### Task 5: Pages and Help

**Files:**
- Modify: `apps/pstores/src/Index.html` (remove the blocks of dropped departments: sales, POS, CRM, credit groups, HR, payroll, recruitment, exit, finance screens other than vendor statements and bank accounts, operations, industry, work, records, consolidation, group report and group balances, the Products card), `HelpData.gs`, `HelpHi.gs`, `HelpMl.gs`, `Glossary*.gs`, `Help.gs` (`HELP_FLOWS` keeps overview, p2p, receiving, parties, stock, warehouse, batches, approvals, setup, control, mywork; the overview's links point only to kept flowcharts)
- Test: `apps/pstores/tests/sim/uipstores.js`; ported `help.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js`, `captions.js`, `caps.js`, `opencrawl.js`, `gatecrawl.js`, `buttoncrawl.js` with their `work/help18` files copied into `apps/pstores/work/help18/` and trimmed

**Interfaces:**
- Consumes: the Task 3 `TILES`.
- The party form lists the vendor role only, with no customer fields. The item form has no selling price, MRP, lowest price or sales unit. The Company page has no export LUT choice. The Modules page lists the 13 modules: DigiTrans switches them, the client sees them read-only.

- [ ] **Step 1: Write `uipstores.js`** (Playwright with `tests/sim/uikit.js`, phone width, Malayalam). It checks:
  - the Super admin sees the purchase, stores, reports and admin tiles and no sales, HR or finance tile;
  - the party form has no Customer tick;
  - the item form has no selling price;
  - Modules shows 13 modules read-only;
  - Users › Access lists only kept modules;
  - Help opens at the Ask to buy topic and its flowchart draws.
- [ ] **Step 2: Run the guards and `uipstores.js`.** Expect FAIL.
- [ ] **Step 3: Cut the page, Help and glossary** until every guard passes.
- [ ] **Step 4: Run** the guards, `uipstores.js`, `opencrawl.js drop51.js`, `gatecrawl.js` and `buttoncrawl.js drop51.js drop23.js`. Expect PASS: no screen calls a missing action; no refusal outside `ALLOW_`.
- [ ] **Step 5: Commit.**

### Task 6: The full system's purchase and stores tests

**Files:**
- Copy into `apps/pstores/tests/sim/` and adapt:
  - **Server:** flow, drop5, drop51, drop52, drop53, drop531, drop61, drop7 (purchase parts), drop71, drop72, drop73, drop91–drop96, drop921, drop922, drop198, drop23, drop23f, drop23p, drop231, drop232, drop233, drop234, drop235, drop237, drop239, drop1978, drop1981–drop1988, imports, xlsxfile, pdfall;
  - **Page:** ui5, ui51, ui52, ui53, ui91–ui96, ui921, ui922, ui23, ui233, ui235.
- Modify: `apps/pstores/package.json` `test` and `test:ui` scripts.

Adapt as the Purchase cut did:
- vendors instead of customers;
- purchase roles;
- `lib.js` skips switching a module that is missing;
- a check that needs a dropped department is removed, with a comment naming it.

A check whose figures change is a fault to find, not a number to update.

- [ ] **Step 1: Copy the suites and run** `npm test` in `apps/pstores`. Record the failures.
- [ ] **Step 2: Fix each failure** in the app's code when the app is wrong, or in the test when it used a dropped department.
- [ ] **Step 3: Run** `npm test` and `npm run test:ui` (`XLSX_LIB` set). Expect every suite to pass.
- [ ] **Step 4: Commit.**

### Task 7: Reports with Excel

**Files:**
- Modify: `apps/pstores/src/Registers.gs`, `apps/pstores/src/Index.html`, `apps/pstores/src/HelpData.gs` (plus Hi, Ml)
- Create: `apps/pstores/tools/dictionary/source/captions.json` (the app's own new captions in en/hi/ml, merged by `subset.py` into `ui_text`; the only additions the subset allows, and only under the key group `app.`)
- Test: `apps/pstores/tests/sim/reports.js`, `apps/pstores/tests/sim/uireports.js`

**Interfaces:**
- The tile `registers` is shown as Reports (caption `app.reports`) and lists the registers in `REGISTERS_` that the person may see, grouped as Purchase 10.xx, Stores 13.xx, Checks 12.01. 11.xx goes (sales) and 12.02 goes (related parties).
- New register 10.30 Input GST by bill, `['10.30', 'input_gst', ...]`, right `purchase.supplier_bill.view`, filters from/to/vendor. It has one row per posted supplier bill, debit note (as minus), landed cost and freight with input GST. Columns: date, document, vendor, vendor GSTIN, place of supply, taxable value, IGST, CGST, SGST, cess, ITC eligible, ITC blocked, matched with GSTR-2B (yes/no). It is laid out in GSTR-3B 4(A)(5) order, with totals.
- Every register keeps Print and the Download menu (Excel, CSV, PDF up to 2,000 rows).

Because the design says nothing may be added to the dictionary, `captions.json` is a one-line exception: put it in `apps/pstores/EXTRACT.md` as "app captions, key group `app.`". The subset test (Task 1) allows `ui_text` rows with keys starting `app.` and nothing else.

- [ ] **Step 1: Write `reports.js`.** It checks:
  - **10.30 figures by hand:** two supplier bills (₹10,000 at 18 % intra-state gives CGST ₹900 and SGST ₹900; ₹5,000 at 18 % inter-state gives IGST ₹900), one debit note of ₹1,000 at 18 % intra-state (minus ₹90 each), and a landed cost of ₹2,000 at 18 % intra-state. Totals: taxable ₹16,000, IGST ₹900, CGST ₹990, SGST ₹990.
  - every register listed for the Super admin runs without error on drop51's data;
  - the storekeeper does not see 10.30.
- [ ] **Step 2: Write `uireports.js`.** It opens Reports, runs 10.30 and downloads Excel, then reads the file back with SheetJS: dates are dates, amounts are numbers, the status shows in words, and the totals row matches.
- [ ] **Step 3: Run both.** Expect FAIL.
- [ ] **Step 4: Implement** the tile caption, 10.30, the captions and the Help entry (the Reports topic gains 10.30 in three languages).
- [ ] **Step 5: Run both and the Help guards.** Expect PASS.
- [ ] **Step 6: Commit.**

### Task 8: Build, deploy tool and hand-off

**Files:**
- Create: `apps/pstores/tools/build.js`, `apps/pstores/tools/deploy.js` (copies of the repo's, `SYSTEMS` empty, so every system is refused), `apps/pstores/tests/build/` (copies, adapted), `apps/pstores/CLAUDE.md`, `apps/pstores/.gitignore` (`build/`)
- Modify: `apps/pstores/package.json` (`npm test` starts with the build tests)

**Interfaces:**
- `node tools/build.js` in `apps/pstores` writes `apps/pstores/build/src`, under 8,500,000 bytes, and the checks pass on the built tree.
- `node tools/deploy.js demo "x" --dry-run` exits 1 with "unknown system".
- `CLAUDE.md` follows the Purchase cut's: what is in it, how the dictionary is a subset and how to change it, code differences, how to deploy once a system is added, and the tests.

- [ ] **Step 1: Copy and adapt the build tests.** Run them. Expect FAIL until the build tool is copied.
- [ ] **Step 2: Copy the tools and write `CLAUDE.md`.**
- [ ] **Step 3: Run** `npm test` in `apps/pstores`, then `node tools/build.js`. Expect PASS, and the size printed under 8.5 MB.
- [ ] **Step 4: Commit.**
