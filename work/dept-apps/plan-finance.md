# Finance app (`finance`): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** cut the Finance department out of the full DigiTrans system as an app of its own in `apps/finance/`. It keeps the same sheet structure and every admin feature, adds its own reports with Excel, and is built and tested in the simulator.

**Architecture:** the third app of the six (approach B: a separate copy), made exactly as `apps/pstores` and `apps/sales` were:
- the cutter `tools/apps/subset.py` (with `keep_columns` and `keep_perms`) writes a strict subset of dd-3.04;
- the full `src/` is copied and cut down;
- shared helpers held by dropped files move into `src/Common.gs`.

Start from what the two finished apps proved: `apps/sales` is the nearer model (its `Store.leftOut`, `Common.gs`, `Seed.gs` with `SA_` lists, guards `calls.js`, `leftout.js`, `install.js`, `pageactions.js`, `helpwords.js`, `agents.js`-style focused tests, crawls with exit codes, build and deploy tools and build tests, `tools/help-patch.json`), and `apps/sales/CLAUDE.md` says how each was done.

**Tech stack:** Google Apps Script (V8) and HTML Service; the Node simulator; Python 3 for the dictionary; terser for the build; Playwright for page tests; SheetJS (`XLSX_LIB` = `C:/Users/Leejoe/.claude/digitrans-purchase/node_modules/xlsx`).

**Spec:** `work/dept-apps/design.md` (approved 11 Dec 2026), section 5 row Finance, section 7 row Finance, Q1 and Q2. Read it, the repo's `CLAUDE.md` and `apps/sales/CLAUDE.md` first.

## Calls made in this plan (for Amplify to check; the spec is the authority, these settle what it leaves open or cannot do)
1. **EXIM is left out.** In the dictionary EXIM depends on C3 and C4 (Sales and Purchase), which this app does not have, as pstores and sales also found. Foreign currency (Forex.gs, bills of entry) stays in the full system. The books are in rupees.
2. **Expense claims are left out.** `fin.expense_claim.employee_id` is required and points to `mdm.employee` (HR), and the claim's route uses line managers from the org chart. They go to the HR app, where employees and payroll repayment live. Report 15.10 becomes **expense bills by vendor and ledger**.
3. **X10 (credit groups) comes in.** It is owned by Finance in the dictionary, and the direct bill checks credit limits.
4. **No stock.** X1 is not in this app: no stock tables, no closing-stock check (`pe.stock*`), no stock loss reversal (17(5)(h)), no transfer invoices. Expense bills are the only purchase-side document (the design's call: no supplier bills).
5. **HR provisions go.** Gratuity and leave encashment provisions (Provisions.gs) need employees and payroll; they stay in the HR app.
6. **Sales-side money stays in Finance too.** The direct bill to customers (Drop 22's Accounts product), receipts, cheques returned, refunds, credit notes on direct bills (no goods), and customer statements. The two apps overlap here by design: each is sold alone.

## Global constraints
- The app's dictionary is a strict subset of dd-3.04: no table, column, permission, role, module or caption is renamed, retyped or added. The only additions are the app's own captions under the key group `app.`, in `source/captions.json`. A test proves it. Tables and rights of a module not kept come in only through `keep_columns` / `keep_perms` (e.g. the `sales.invoice` tables and rights the direct bill uses), each listed in `EXTRACT.md` with why.
- Modules: CORE and C12; C1, C2, C5, C6, C10, X2, X7, X10, LIC, MKP, LOAN, FUND. Every one switched on by `setupAll()`.
- Modules left out: everything else, notably C3, C4, C7, C8, C9, C11, X1, X5, X8, EXIM, and every operations and industry module but MKP, LOAN and FUND.
- App code `finance`. Drive folder `DigiTrans › <code>`, config `<code>_config`, data files `<code>_<schema>`, made by `startFresh()`. `DT.DD_VERSION` = `finance-1.0`. Product name "DigiTrans Finance".
- Every CLAUDE.md rule except rule 1 holds inside the app: writes only through `Tx.run`; data tabs hold values only; captions in en, hi and ml; codes shown through `opt()`; icon-first screens; the DigiTrans account shown as System.
- **Stops at its own record.** A kept flow that ends in another department's document stops at its own record and shows it in a list that downloads to Excel. Known cases: budgets show no committed purchase orders; MIS measures of dropped departments are not offered; a lead or stock step anywhere is gone. The implementer lists every case in CLAUDE.md.
- The full system in `src/`, `tests/` and `tools/` at the repo root is never changed. `tools/apps/` may change only if `apps/pstores` and `apps/sales` dictionaries come out unchanged (their tests prove it). `apps/pstores` and `apps/sales` are not changed, except to copy shared tool changes back.
- Never deploy, push or merge. `apps/finance/tools/deploy.js` knows no system.
- The built app is under 8,500,000 bytes. Page suites exit 1 on a failed expectation; crawls exit 1 on findings.
- A ported check whose figures change is a fault to find, not a number to update.
- Commits add files by name and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review focus
1. **A screen offering a purchase, stock, HR or sales-pipeline step.** For example a purchase order or receipt behind a fixed asset, "Repay with salary", an employee picker, a lead, a stock adjustment, a currency picker. Expect: gone, or it stops at a record of this app (crawls, `calls.js`, `pageactions.js`).
2. **The direct bill and its credit check with X10 on.** Expect the same figures as the full system (drop22, drop221 and drop178 parts ported).
3. **GST returns built only from direct bills and expense bills.** GSTR-1, input credit, GSTR-3B and set-off give the full system's figures for the same documents; rule 37 holds back credit on unpaid expense bills (drop105, drop1712, drop177 parts ported).
4. **A nightly or 15-minute job step of a dropped module** (stock, HR, sales pipeline, booking, vendor portal). Expect: gone; every job runs once with each `cfg.job_state` row ok.
5. **An Excel download of a 15.xx report.** Codes as words, dates as dates, numbers as numbers, and a totals row matching the hand figures.

---

### Task 1: The app's dictionary

**Files:** create in `apps/finance/tools/dictionary/`: `source/dd-3.04.json` (copy), `source/app.json`, `source/tables.txt`, `source/extract.json` (drawn by `tools/apps/draw_extract.py`), `source/captions.json` (`[]`), `subset.py` (byte-identical copy of `tools/apps/subset.py`); `apps/finance/EXTRACT.md`. Generated: `apps/finance/src/Dictionary.gs`, `apps/finance/tests/sim/dictionary.json`. Test: `apps/finance/tests/sim/finance.js`, modelled on `apps/sales/tests/sim/sales.js` (including its `profile_module` and `keep_columns` checks).

- [ ] **Step 1: Write `finance.js`.** It checks: every kept row identical to dd-3.04 except `app.` captions; modules exactly CORE, C1, C2, C5, C6, C10, C12, X2, X7, X10, LIC, MKP, LOAN, FUND; `DT_LEFT_OUT` plus kept tables gives every table once; EXTRACT.md's dropped columns absent; every kept column of a module not kept is in `keep_columns`; every kept right of a module not kept is in `keep_perms`; the subset.py copy identical; rerunning pstores' and sales' cutters leaves their unpacked dictionaries unchanged.
- [ ] **Step 2: Run it.** Expect FAIL.
- [ ] **Step 3: Write `tables.txt` and `app.json`.** Tables: the kept modules' tables; `mdm` parties, customers, vendors, items (for bill lines and expense lines), categories, units, HSN/SAC, tax codes, price lists the direct bill reads, bank accounts, payment terms, cost centres, kinds of business, group entities; `sales.invoice(_line)`, `sales.credit_note(_line)` as the direct bill and its notes need; `fin.*` the kept files post or read; CORE, C12 and `wf` approvals, notices, checks; every table the kept files name (grep). Drop columns pointing to tables not kept (e.g. `sales_order_id`, `delivery_ids`, `payslip_id`).
- [ ] **Step 4: Run** `python subset.py finance-1.0`, then the test. Expect PASS with the counts printed.
- [ ] **Step 5: Commit.**

### Task 2: The code copy and left-out tables

**Files:** create `apps/finance/src/` (copy of `src/` without `Dictionary.gs`), `apps/finance/package.json`, `apps/finance/tests/sim/` (the simulator from `apps/sales/tests/sim`: `lib.js`, stubs, `loadorder.js`, `uikit.js`, `run.js` with Core.gs); modify `Core.gs` (`Store.leftOut` as in sales), `Seed.gs` and `Archive.gs` guards, `Util.gs` (`DT.CLIENT` `finance`, `DD_VERSION` `finance-1.0`, `PRODUCT_NAME` "DigiTrans Finance"), `Api.gs` product-name fallbacks. Test: `apps/finance/tests/sim/leftout.js` adapted (a stock table and `hr.payslip` read empty; inserting a `purchase.purchase_order` throws `left_out`; an unknown name still throws).

- [ ] Steps: write leftout.js; run (FAIL); implement; run (PASS); commit.

### Task 3: Cut the server code

**Files:** delete from `apps/finance/src/` the files of departments left out (`calls.js` decides the rest):
- **Purchase and stores:** Purchase (keep `payments.*` — `apiPaymentsOpen_`, `apiPaymentCreate_`, `apiPayments_` — and what they need, in Common.gs), Sourcing, Receiving, StockCount, Payables (keep nothing the payment queue needs only for supplier bills), VendorPortal, Msme (keep if expense bills carry the MSME deadline and the report runs on them; say which), QuickBuy, Customs, Scoring, Tds (keep `dtTdsFor_` and `TDS_CODES_` in Common.gs: expense bills deduct TDS), DebitNotes, LandedCost, JobWork, Freight, ItcReversal (keep the rule 37 part `dtItcHoldNightly_` for payable expense bills; drop loss reversal and transfer invoices), Stores, Batches, Storage, Counts, Picking, StockReports, StockAlerts, Serials, Checks (unless approvals need it), VendorMoney (keep `payments.return` and the vendor refund if they work on payments of expense bills; say which), Intercompany.
- **Sales pipeline:** Crm, Pos, Billing, Returns, CreditGroups stays (X10), Sales (keep the direct bill `invoices.direct*`, `invoices.get/list`, `receipts.*`, `dtCreditCheck_`, tax and round-off; drop orders, deliveries, confirmation stages, discounts approvals on orders), CreditNotes (non-stock notes on direct bills only), Receivables, Refunds stay.
- **HR:** Hr, Attendance, Leave, Payroll, PayInputs, Recruit, Exit, Statutory, People, Transfer, Provisions, Claims.
- **Operations and industry:** every file but Marketplace (MKP), Lending (LOAN), Funds (FUND) and Industry.gs's shared helpers they use.
- **Other:** Forex, Customs (EXIM), Parts, Repair, Work, Records' C11 documents (keep the licence part `lic.*`), Production, Service, BookingPortal, Booking.html, PortalApi and Portal.html.
- **Keep:** Accounts, Books (ledger, day book, statements for both sides, petty cash), Finals, Banking, GstReturns, TdsReturns, FixedAssets, YearEnd (without stock), AuditRoom, Budgets (without purchase-order commitments), Borrowings, Investments, Consol, Mis (measures of kept modules only), Documents (finance kinds: tax invoice of the direct bill, credit note, receipt, refund voucher, statement, payment advice), Masters, Group (switching companies; no group report or balances), Import, Registers, Archive, History, Copy, Reset, YearsAside, Admin, Org, Roles, Docs, DocExpiry, Verify, Caps, Help*, Glossary*.
- Create `apps/finance/src/Common.gs` from sales' and keep only what this app calls.
- Test: `apps/finance/tests/sim/calls.js` (copied from sales) and `loadorder.js`.

**Interfaces:**
- `TILES`: accounts tiles (chart of accounts, opening balances, vouchers, expense bills, books, statements, petty cash, finals, bank reconciliation, cheques, GST returns, TDS returns, fixed assets, period end, audit room, budgets, loans, investments, consolidation, reporting), the direct bill, collect, pay vendors, credit notes, cheques returned, refunds, licences, the three industry modules, masters, reports, admin.
- `dtApprovalSource_`: voucher, budget exception, document waiver, document expiry, and the direct bill's credit or discount sources if any.
- The direct bill is always available (no parts): `dtDirectBillOn_` true; who may use it: `sales.invoice.direct` (kept through `keep_perms` if it is not C1) and `sales.invoice.create`.

- [ ] **Step 1:** copy `calls.js`, run on the uncut copy (PASS). **Step 2:** delete files, run (FAIL). **Step 3:** move, cut, trim — remove branches, do not guard them. **Step 4:** `node tests/sim/calls.js && node tests/sim/loadorder.js` PASS. **Step 5:** commit.

### Task 4: Install, seed and jobs

**Files:** `apps/finance/src/Setup.gs`, `Seed.gs` (declarative `SA_SETTINGS_`, `SA_LEDGERS_`, `SA_GROUPS_`, `SA_SERIES_`, `SA_APPROVALS_`, values copied from the full system's seeds for the kept modules, one idempotent upgrade routine, empty `DT_MIGRATIONS`), `Jobs.gs`, `Copy.gs`, `Util.gs` healthCheck. Test: `apps/finance/tests/sim/install.js` adapted from sales.

- [ ] **Step 1: Write `install.js`:** setupAll twice (second run writes nothing); every kept tab with headers in dictionary order; the 14 modules on; `digitrans.admin` PIN 246810 must change; each job runs once with every `cfg.job_state` row ok (kept steps only: archiving, reminders of bills to pay and customers overdue, rule 37, cheques, budgets, borrowings, investments, licences, lending, rent of funds if any, MIS, year files, integrity, backup, recovery); `startFresh()` makes `acme_config` and refuses a folder named `finance`; healthCheck reports nothing missing; no seed touches a left-out table; a direct bill to receipt and an expense bill to payment post on the seeded ledgers.
- [ ] Steps 2–5: run (FAIL), trim and rewrite, run (PASS), commit.

### Task 5: Pages and Help

**Files:** `apps/finance/src/Index.html` with `tools/apps/pagecut.js` and `apps/finance/tools/pages-drop.txt`; Help, glossary and Caps with `tools/apps/helpcut.js` (`help-keep.json`, `help-patch.json`); `HELP_FLOWS` keeps overview, r2r, parties, approvals, setup, mywork and the parts of industry flowcharts of MKP, LOAN, FUND. Ported guards: `help.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js`, `captions.js`, `caps.js`, `helpwords.js` (WORDS: purchase order, goods received, GRN, inspection, batch, serial, stock count, employee record, payroll, line manager, org chart, lead, quotation, sales order, delivery, currency, exchange rate), `pageactions.js`, `opencrawl.js`, `gatecrawl.js`, `buttoncrawl.js` (crawl data sets from the ported suites), with `apps/finance/work/help18/` trimmed. Test: `apps/finance/tests/sim/uifinance.js` (uikit, phone width, Malayalam).

**Interfaces:**
- The party form keeps customers and vendors with Accounts' fields (credit limit, payment terms, TDS); no vendor lifecycle, portal or items.
- The item form keeps what a bill line or an expense line needs (name, HSN/SAC, GST, unit, selling rate for the direct bill); no stock, reorder, quality, storage or tracking.
- The direct bill form has no currency; LUT stays on the Company page.
- Modules lists the app's modules: DigiTrans switches them, the client sees them read-only.

- [ ] **Step 1: Write `uifinance.js`:** the Super admin sees accounts, money, GST, assets and reports tiles and no purchase, stock, HR or sales-pipeline tile; vouchers open; the direct bill form has no currency; Modules read-only; Users › Access lists only kept modules; Help opens at Vouchers and the r2r flowchart draws.
- [ ] Steps 2–5: run guards (FAIL); cut page, Help and glossary until every guard passes (fix text, never allow-list false text); run guards, `uifinance.js`, `opencrawl.js`, `gatecrawl.js`, `buttoncrawl.js` over two finance data sets (PASS); commit.

### Task 6: The full system's finance tests

**Files:** copy into `apps/finance/tests/sim/` and adapt. Starting list (add suites whose actions the app keeps, drop ones whose actions are all gone, saying why):
- **Server:** flow, drop101, drop1021 (left out: claims — drop it, say why), drop102, drop103, drop104, drop105, drop106, drop107, drop108, drop109, drop111, drop112, drop113, drop115 (needs two companies), drop121, drop122, drop123, drop124, drop125 (payroll: drop), drop126, drop1712, drop177 (rule 37 parts only), drop1913, drop1917, drop195 (leads: drop), drop2115, drop2116 and drop2118 (MKP, LOAN, FUND), drop22 and drop221 (direct bill parts), drop178 (credit groups), drop6 parts (receipts, cheque bounce, refunds), auditbreak, imports, xlsxfile, pdfall over the kept suites.
- **Page:** ui101, ui102, ui103, ui104, ui105, ui106, ui107, ui108, ui109, ui111, ui112, ui113, ui115, ui121, ui126, ui1712, ui22 (direct bill part).
- Modify `package.json` `test` and `test:ui`.

Where a test set up a supplier bill or a purchase, enter the same amounts as an expense bill to the same vendor and ledger; where it set up a sale by order and delivery, use a direct bill with the same lines; where it set up stock, drop that part with a comment. Later figures must stay the same.

- [ ] Steps: copy and run (record failures); fix the app or the test as the rules say, explaining every changed figure; `npm test` and `npm run test:ui` pass; commit.

### Task 7: Reports tile and the day book, vouchers, money, output and input GST

**Files:** `apps/finance/src/Registers.gs`, `Index.html`, Help files via help-patch, `captions.json` (rerun `subset.py`). Test: `apps/finance/tests/sim/reports.js`, `uireports.js`.

**Interfaces:**
- The `registers` tile is shown as Reports (`app.reports`), in groups: Books 15.01–15.03; Tax 15.04, 15.05, 10.24; Money and dues 15.06, 11.02, 11.03; Assets and budgets 15.07, 15.08; Banking 15.09; Bills 15.10; Checks 10.13. Each keeps its own right, Print and the Download menu (Excel with totals, CSV, PDF up to 2,000 rows), server-side subtotals reused everywhere, as in apps/sales.
- New registers, each `[id, key, title, description, right, filters]`:
  - **15.01 Day book** (`fin.journal_entry.view`; from, to, voucher type): every posted journal with date, number, type, source document (as `dtJournalSource_` names it), narration, debit, credit. Totals debit = credit.
  - **15.02 Voucher register** (`fin.voucher.view`; from, to, kind, status): number, date, kind, party, amount, status, raised by, posted by. Totals by status.
  - **15.03 Receipts and payments** (`fin.receipt.view` or `fin.payment.view`; from, to, bank account): receipts in, payments out, by bank or cash account, net.
  - **15.04 Output GST by bill** (`sales.invoice.view`; from, to, customer): as apps/sales 14.11 (same code path and GSTR-1 tables 4A, 5, 6A, 7, 8, 9B, as root `src/GstReturns.gs` `dtGstR1_`/`rates()`).
  - **15.05 Input GST by bill** (`fin.voucher.view` or `fin.gst_return.view`; from, to, vendor): one row per posted expense bill, minus for a reversal, with GSTIN, eligible IGST/CGST/SGST/cess (4(A)(5)), reverse charge (4(A)(3)), blocked credit (17(5)), rule 37 held back, GSTR-2B status per the document's own month — as apps/pstores 10.30 does for supplier bills.
- [ ] **Step 1: Write `reports.js` with figures worked out by hand.**
  - **15.04:** the apps/sales 14.11 fixture as direct bills: taxable ₹16,000, IGST ₹900, CGST ₹860, SGST ₹860; 4A ₹15,000, 7 ₹2,000, 9B −₹1,000.
  - **15.05:** expense bill P ₹10,000 at 18 % intra-state from a registered vendor (CGST ₹900, SGST ₹900, eligible); Q ₹5,000 at 18 % inter-state from a registered vendor (IGST ₹900, eligible); R ₹2,000 at 18 % intra-state marked blocked (CGST ₹180, SGST ₹180, blocked ₹360). Totals: eligible IGST ₹900, CGST ₹900, SGST ₹900; blocked ₹360; taxable ₹17,000.
  - **15.01:** a day with a journal of ₹5,000 and a contra of ₹2,000: debits ₹7,000 = credits ₹7,000.
  - **15.02:** three journals: one draft ₹1,000, one posted ₹2,000, one cancelled ₹500: totals by status draft ₹1,000, posted ₹2,000, cancelled ₹500.
  - **15.03:** a receipt of ₹11,600 (₹200 TDS kept back on an ₹11,800 bill) into the bank, and a payment of ₹5,900 from the bank: in ₹11,600, out ₹5,900, net ₹5,700.
  - **Access:** every listed register runs as `digitrans.admin` and as the client's Super admin; a role without `fin.journal_entry.view` does not see 15.01.
- [ ] **Step 2: Write `uireports.js`:** open Reports, run 15.05, download Excel and read it back with SheetJS (dates are dates, amounts numbers, blocked shown in words, totals row matches); check the CSV totals row.
- [ ] Steps 3–6: run (FAIL); implement registers, captions, Help (the Reports topic gains each report in three languages); run both and the guards (PASS); commit.

### Task 8: Dues by age, fixed assets, budgets, bank reconciliation, expense bills

**Interfaces:**
- **15.06 Receivables and payables by age** (`fin.receipt.view` for receivable, `fin.payment.view` for payable; as on, side, party): Books.gs ageing shared (`dtAgeing_` as apps/sales extracted it), `AGE_BUCKETS_`, past dates from allocations, MSME bills marked.
- **15.07 Fixed asset register** (`mdm.asset.view`; as on, class, place): asset, class, put to use, cost, depreciation to date, written-down value, as `fa.schedule` works them out (shared code, not a new formula).
- **15.08 Budget and actual** (`fin.budget.view`; year, cost centre): ledger, budget to date, actual, left, used % — from `apiBudReport_` (shared), no committed column.
- **15.09 Bank reconciliation status** (`fin.bank_recon.view` or the right Banking uses; as on, bank account): book balance, statement balance, entries not yet matched on each side, last finished date — from `dtBrcRecon_` (shared).
- **15.10 Expense bills by vendor and ledger** (`fin.voucher.view`; from, to, vendor, ledger): posted expense bills grouped by vendor with taxable, GST, TDS, total, paid, due; subtotals per vendor and per ledger.
- [ ] **Step 1: Extend `reports.js` with figures worked out by hand.**
  - **15.06:** receivable bills ₹1,000 due 10 days ago (₹500 received), ₹2,000 due 40 days ago, ₹3,000 due 100 days ago: 1–30 ₹500, 31–60 ₹2,000, 91–180 ₹3,000; a payable expense bill ₹4,000 due 50 days ago: payable 31–60 ₹4,000.
  - **15.07:** take the asset and figures drop107 works out by hand (copy them into the test with the same dates), and check the register equals `fa.schedule` for that asset.
  - **15.08:** budget ₹1,000 a month on one expense ledger; ₹2,500 spent in the first quarter: to date (3 months) budget ₹3,000, actual ₹2,500, left ₹500, used 83.3 %.
  - **15.09:** take drop104's hand figures for one account and check book, statement and unmatched totals.
  - **15.10:** two expense bills to vendor V (₹1,000 + 18 % = ₹1,180 paid; ₹2,000 + 18 % = ₹2,360 with ₹200 TDS, unpaid: due ₹2,160) and one to vendor W (₹500, no GST, paid): V taxable ₹3,000, GST ₹540, TDS ₹200, total ₹3,340, paid ₹1,180, due ₹2,160; W ₹500 paid; grand total ₹3,840.
  - Each register refused (not listed, not runnable) to a person without its right.
- [ ] **Step 2:** extend `uireports.js`: download 15.06 to Excel and read it back.
- [ ] Steps 3–6: run (FAIL); implement with captions and Help in three languages; `npm test` and `npm run test:ui` PASS; commit.

### Task 9: Build, deploy tool and hand-off

**Files:** `apps/finance/tools/build.js`, `tools/deploy.js` (copies of sales': `SYSTEMS` empty, `DT_SYSTEMS` only with `DT_CLASP`, worktree prefix `dt-build-finance-`, usage says no system added yet), `apps/finance/tests/build/` (copies adapted; the deploy test reads the prefix from the tool), `apps/finance/CLAUDE.md`, `.gitignore` (test screenshots), `.claspignore`; `package.json` so `npm test` starts with the build tests.

- `node tools/build.js` writes `build/src` under 8,500,000 bytes; the app's checks pass on the built tree; `node tools/deploy.js demo "x" --dry-run` exits 1 with "unknown system".
- `CLAUDE.md` follows `apps/sales/CLAUDE.md`: what is in it; rule 1 set aside; the calls above; the dictionary as a subset and how to change it; the code differences with every "stops at its own record" case; install (the client folder is never named `finance`); deploying once a system is added; the tests; open questions. Every statement checked against the code before commit.

- [ ] Steps: copy and adapt build tests (FAIL until the tools are copied); copy the tools and write CLAUDE.md; run `npm test`, `npm run test:ui`, `node tools/build.js` (PASS, size printed); commit.
