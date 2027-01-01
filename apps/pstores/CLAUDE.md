# DigiTrans Purchase & Stores app, `pstores` (hand-off for Claude Code)

A separate copy of the DigiTrans full system, cut down to one department: purchase and stores, on Google Sheets (storage) and
Google Apps Script (application layer), icon-first pages in English, Hindi and Malayalam. Built on 11 Dec 2026 in the
worktree branch `claude/dept-apps-9b4051`; design `work/dept-apps/design.md`.
**Read `../../CLAUDE.md` (the full system's) for the rules.** All of them apply here except the change below. This file says only what is different.

## Rule 1 is set aside for these apps (Amplify, 11 Dec 2026)
The full system's rule 1 is "one product: no code per business profile". For the department apps Amplify decided otherwise:
each is its own copy of the code with its own dictionary. Every other rule stands: the dictionary is the schema, one write path
(`Tx.run`), values only in data tabs, DigiTrans's own sign-in, the two Super admins, free-account quotas, icon-first UI,
parties not customers or vendors, tax from the item master, archive, deploy only through the tool. Changing the full system's
`src/` from here, or this copy's code from the full system, is a manual port: nothing is shared by a build step.

## What is in it
- **Modules (13, all on at install; nobody switches them off except DigiTrans):** CORE, C1, C2, C4 (purchase), C5, C12, X1
  (day-end stock), X9, JOB (job work), SER (serial numbers), EXP (batches and expiry), WMS (client goods kept by us), QC.
- **Purchase:** requests, quotes and RFQs, orders on every track, rate contracts, the vendor lifecycle and the vendor portal
  (`?v=`, `?vr=`), gate entry, goods received, checklists, inspection, lab sampling, quality claims, return notes, supplier
  bills with the three-way match, disputes, debit notes, landed cost and freight, TDS on vendor bills, MSME, vendor payments
  and the payment queue and bank file, job work, vendor scores, spot and emergency buys (QuickBuy), vendor statements.
- **Stores:** places and put-away, move stock, adjustments, batches and expiry, serial numbers, counts and day-end count,
  pick lists (request based), labels and scanning, storage conditions and readings, stock alerts and the stores dashboard,
  Add stock, Give from store, client goods (WMS).
- **Departments and admin:** departments, approval limits, settings (purchase, indenting, receiving, sampling, stock, scoring,
  TDS, job work, matching, payments, general, documents), users and access, job roles, company and bank accounts, document
  numbers, archive, modules (read-only for the client), edit log, copy and reset (DigiTrans only), Excel import (ten kinds),
  PDF documents, Help in three languages with the glossary.
- **Reports (tile Reports, with Excel, PDF and CSV):** purchase 10.01–10.30 (10.30 is Input GST by bill, new here), checks
  12.01 and 12.02 (related parties, purchase side), stores 13.01–13.10. Only 11.xx is absent.
- **Not here:** customers and sales, HR and payroll, EXIM, finance screens (chart, vouchers, books, GST and TDS returns, bank
  reconciliation, fixed assets, budgets, year end), production, industry modules, tasks and messages, group companies and trading.

## The dictionary is a strict subset of dd-3.12
- `tools/dictionary/source/dd-3.12.json` (dd-3.10 until 30 Dec 2026) is the full system's `tests/sim/dictionary.json`. `source/tables.txt` lists the tables
  kept (152 tables; 54 columns dropped from kept tables), `source/app.json` has `modules`, `text_drop` (caption groups of
  modules left out), `text_keep` (single captions of those groups a kept screen still names), `exclude`, `extra_perms`.
  `source/captions.json` holds the app's own captions, all three languages, only in the key group **`app.`** (`app.reports`,
  `app.reports_purchase`, `app.reports_stores`, `app.reports_checks`, `app.not_checked`, `app.cs_record_bill`, `app.award_early`, and from pass 9 the page's own labels and messages that were written in English: `app.name_on_bills`, `app.cin_reg`, `app.district`, `app.idle_minutes`, `app.contrast_*`, `app.min`, `app.max`, `app.mod_*`, `app.needs`, `app.reset_pin*`, `app.pin_*`, `app.features`, `app.give_own`, `app.wait_verify` and others); the cutter refuses any other key.
  `source/extract.json` and `EXTRACT.md` are written by the cutter (the review list; every dropped column and why).
- Nothing is renamed, retyped or added except `app.` captions. `tests/sim/pstores.js` proves it against the full dictionary.
  `DT_LEFT_OUT` (end of `Dictionary.gs`) lists the full system's other tables: reading one gives no rows, writing one fails.
- **To change it from a newer full dictionary:** copy the full system's new `tests/sim/dictionary.json` to
  `tools/dictionary/source/dd-<ver>.json`; edit `tables.txt` / `app.json` / `captions.json` if the app needs more; run
  `python ../../../../tools/apps/draw_extract.py`, then `python subset.py pstores-<next>` (both in `tools/dictionary`,
  standard library only; see `../../tools/apps/README.md`). This writes `src/Dictionary.gs`, `tests/sim/dictionary.json` and
  `EXTRACT.md`. Then raise `DT.DD_VERSION` in `Util.gs` to the same string, add a `DT_MIGRATIONS` entry in `Setup.gs` for a
  renamed or dropped column of a tab holding data, run the tests, deploy, run `setupAll()`.
- **Version:** `pstores-1.5` (30 Dec 2026: who changed what is verified); before, `pstores-1.4` (22 Dec 2026: cut from dd-3.10; the owner holds `mdm.item_checklist.create` and `.edit` (main 4a20296); the setting `text.capitals` is seeded, not a dictionary row; the R&D captions of dd-3.10 are left out by `text_drop` `rnd`, though the choice lists of kept columns (department D7, number series `rnd_*`, `transaction_schema` rnd) and the action caption `grp_rnd` come with the columns and rows as they are in dd-3.10. 1.3, 13 Dec 2026: cut from dd-3.08; the dashboards' tables `mdm.user_widget`, `cfg.dashboard_widget`, their rights and captions; the Lang 9 `app.` captions now come from the full dictionary, so `captions.json` keeps six; 1.2 was pass 9's 28 `app.` captions, 1.1 pass 8's `app.award_early`), raised once dtstores was installed in the demo
  account with 1.0; run `setupAll()` after deploying. Raise it with every later change of the dictionary.

## Code differences from the full system
- **Files dropped (63, `git rm`):** Sales, Crm, CreditNotes, CreditGroups, Receivables, Refunds, Returns, Pos, Billing,
  Intercompany; Hr, Attendance, Leave, Payroll, PayInputs, Recruit, Exit, Statutory, People, Transfer, Provisions, Claims;
  Accounts, Banking, Finals, GstReturns, TdsReturns, FixedAssets, Budgets, Borrowings, Investments, Forex, Consol, Mis,
  AuditRoom, Customs; Production, Service, Records, Work and all industry module files; BookingPortal, Booking.html; Parts, Repair.
- **`Common.gs` (new):** what the kept code still needs from dropped files: `LEVELS_`, `dtParty_`, `dtGst_`, `dtRupeesInWords_`,
  `dtApprovers_`, `dtRaiseApprovalFor_`, the approvals list and decide (`COMMON_ACTIONS`: `approvals.*`, `banks.list`,
  `banks.save`), the bank-account helpers from Accounts.gs and small helpers from Attendance, Hr, Payroll, Work and Recruit.
  Every approval goes through `dtApprovalSource_`; there are no sales-order branches.
- **No parts or products** (Drop 22): all of it is gone. **No customers:** `mdm.customer` and `sales.*` (but `sales.package`) are
  left out; the party screen is vendors only, Masters has no customer role or price lists, and a customer in a save is refused.
  **No HR:** a user has no employee record; sign-in is by mobile, e-mail or login. **No EXIM, no finance screens, no budgets**:
  `bill_of_entry`, currency columns, budget gates and period locks are gone; `YearEnd.gs` only makes the new year's files.
- **QuickBuy without line managers:** there is no org chart, so a spot or emergency approver must be senior to the buyer by
  level (a buyer at a level on the setting `quick.no_approver_levels` needs none). An emergency is reviewed by the holders of the
  Purchase head job role (`PURCHASE_MGR`, while it is on), else by the holders of `purchase.quick_purchase.approve`; never the buyer,
  and the approver only when nobody else is left. One bought with no approver goes to the Purchase head, else to the holders of
  `purchase.quick_purchase.account` (`dtQuickReviewers_`). A repair names its asset in words (no asset register); no repaying
  with salary, no employee assets; the store step says issued or used up.
- **Client-stock (WMS) billing stops at the warehouse bill:** `cs.bill` records `ops.warehouse_bill` and does not make a sales
  order; clients are any active party. The Monthly bill screen says Record this month's bill and shows the amount and day
  billed. Whoever bills the client does so in another system. Open question for Amplify.
- **Cancelling an RFQ or a rate contract:** the rights `purchase.rfq.cancel` and `purchase.vendor_contract.cancel` are in no
  dictionary, so `rfq.cancel` is gated on `purchase.rfq.create` (a draft, issued or in-evaluation RFQ) and `contracts.cancel` on
  `purchase.vendor_contract.activate` (a draft or active contract); `rfq.get` sends `canCancel` (Sourcing.gs).
- **Sealed RFQs (Amplify, 12 Dec 2026):** with `rfq.sealed` = yes an RFQ is awarded, or an order made from one of its quotes,
  before the day after its reply-by date only by someone at L1 or L2 (`dtEarlyAwardWhy_`, `dtAwardWhy_` in VendorPortal.gs);
  `rfq.get` and `rfq.evaluate` send `awardWhy` and the page greys Award with the note `app.award_early`. Test `pass8.js`.
- **Reports (pass 8):** every register lists its own filters (6th element of `REGISTERS_`, the 5th its right or null) and the page
  shows only those; a status filter takes its choices from `REG_STATUS_`. Stock reports value each ledger row by its own `value`
  (`dtSrValue_`), so revaluations count. Test `pass8r.js` runs every report as every role over pass 6's and pass 7's data, against
  the records, with the page's Excel builder (SheetJS), its CSV and the server's PDF.
- **Recalls:** a batch recall tells the recall-right holders and also those who give goods from store (holders of
  `purchase.purchase_request.issue`), since there are no deliveries or customers to tell.
- **Pick lists** are request based only (no delivery lists, no packing). **Group.gs** keeps only company switching, not trading.
  **YearsAside.gs** keeps only the reading side. **Books.gs** keeps vendor statements. **Registers.gs** keeps purchase, checks
  and stores registers. **Import.gs** has ten kinds. **Seed.gs** seeds only what these modules use (155 settings, 31 ledgers,
  25 number series, 7 approval types) and has one idempotent upgrade routine; no old migrations.
- **Pages:** `Index.html` is 857 KB against 2.1 MB, cut by `tools/apps/pagecut.js` from `tools/pages-drop.txt`; Help (69 topics with Dashboards,
  11 flowcharts, glossary) by `tools/apps/helpcut.js`; the item form has no selling price, MRP, lowest price or sales unit; the
  Company page has the Bank and cash accounts card (moved from the chart of accounts); `Portal.html` serves only the vendor
  and registration pages.
- `Util.gs`: client `pstores`, Drive folder `DigiTrans › pstores`, config `pstores_config`, `DD_VERSION` `pstores-1.4`.
- **Drops 24.5, 25 and 25.1 (13 Dec 2026, ported from the full system):** lists kept on the device (`CACHE_READS_` without
  `orders.get` and `cq.get`); `Dashboards.gs` keeps the 16 widgets whose screen action is here (Purchase 7, Stores 7, Accounts:
  `acc_payable`, `acc_held_bills`), departments `purchase`, `stores`, `accounts` only (`DASH_DEPTS_`), no Management (the owner
  starts on Purchase and Stores); Home shows departments that open on their dashboards (no `ops` or `mgmt` group); seed step 6
  seeds `cfg.dashboard_widget`. Left out with the screens they summarise: Sales, HR, Production and operations, Management, and
  Accounts' cash, receivables, tax due, profit and bank matching.

## Install
No system exists yet. For the first one: make a Google account for it, make the folder `DigiTrans › <code>` (small letters and
digits; not `pstores`, the app's own default code, which `startFresh()` refuses as it refuses the demo's), put a new Apps Script
project in it, push the built tree (below), then run `startFresh()` once from the editor: it
makes config, data, documents, backup and `<code>_config`, sets `CLIENT_CODE`, and runs `setupAll()`. Run `setupAll()` again
(each run stops near the 6-minute limit) until its log is empty; a second full run changes nothing. The seeded DigiTrans account
`digitrans.admin` (temporary PIN `246810`, changed at first sign-in) is the one that switches modules.

## Build and deploy
- **Live: `dtstores` @11, 2 Jan 2027**, commit aa308b6: Settings fits a phone: rows of choices and long setting names wrap (`drawSettings`; from main b110a0e). No dictionary change, no setupAll. Test `uisetfit.js`.
- **Before: `dtstores` @10, 31 Dec 2026**, commit 6edf8bf: Home tells the DigiTrans account when a background job has stopped running (`dtJobsLate_`, `jobsLateBox`; from main 6adf46a). Dictionary `pstores-1.6` (captions `app.job_*`); `setupAll()` run in its editor on 31 Dec 2026 until it changed nothing. Tests `jobslate.js`, `uijobslate.js`.
- **Before: `dtstores` @9, 30 Dec 2026**, commit 20a4bcc: whoever added a party corrects it while Accounts has it sent back (from main 7ce4589). No dictionary change. Tests `sentback.js`, `uisentback.js`.
- **Before: `dtstores` @8, 30 Dec 2026**, commit 15087a1: nobody verifies a party or an item's tax they changed themselves (from main b8812ac). Dictionary `pstores-1.5`, cut from the full system's dd-3.12 (two columns, two captions); `setupAll()` run 30 Dec 2026, a second run changed nothing. Tests `selfverify.js`, `uiselfverify.js`.
- **Before: `dtstores` @7, 28 Dec 2026**, commit 907437b: Modules asks for `modules.list` and `dash.defaults` together (`dashDefaultsLoad`; from the HR app), so it opens in one round. No dictionary change, no setupAll. Test `uimodules.js`. `parity.js` looks for its changed figures standing on their own (`MONEY_RX`), so the digits of a time or an id no longer fail it.
- **Before: `dtstores` @6, 28 Dec 2026**, commit 29e0759: PDFs in a pop-up (`viewDoc`) are drawn by the page with pdf.js (`docBox`, `docDraw`; from main b9b55fb), as Chrome blocks its own viewer in Google's sandboxed frame; never put a PDF in an iframe on the page. No dictionary change, no setupAll. Test `uipdfview.js`.
- **Before: `dtstores` @5, 22 Dec 2026**, from merged commit c8d85d8 of `claude/dept-apps-9b4051` (main's fixes up to 44526e5, without R&D); `setupAll()` run twice in its editor on 22 Dec 2026 (the second run changed nothing). In the demo Google account, default clasp login.
- Before: `dtstores` @4, 14 Dec 2026, from merged commit 6dc4508 of `claude/dept-apps-9b4051` (parity with main: its security, bad-input, Lang 9, jobs and screen fixes, and Drops 24.5, 25 and 25.1 with this app's dashboards); `setupAll()` run in the editor afterwards. In the demo Google account, default clasp login.
- **Parity 26 (22 Dec 2026, branch `parity26-pstores`, not deployed):** main 44526e5 (from b73bdb9). Came: the owner keeps checklists (4a20296; test `ownerchecklist.js` with a job work checklist, as this app has no dispatch); setupAll's marks (238eb41, a846f05, 7664ef0): `SETUP_STEP`, `SETUP_TRAIL`, `healthCheck` shows `setup`, `SETUP_TABS` kept every 25 tabs, `dtUpgrade_`'s tab reads kept until it writes, the capitals of old rows (upgrade step 5) marked `CAPS_EXISTING` = done (test `setupmark.js`); a switched-off module's typed columns left out of `Tx.update` and the edit log, computed ones still written (df14e71 with aa81d0a: `purchase.stock_lot.expiry_warned_on`, EXP; test `modoff.js` on the item master, with a check that a missing module switch row comes back on with setupAll and a second run changes nothing); all capitals (824243b): setting `text.capitals` first | all, `first` seeded in `PS_SETTINGS_`, Caps.gs all-caps rule, the hourly `all_capitals` job, `dtNameIs_`, `dtSameText_`, `dtByNameMap_`, `dtLow_` at this app's call sites (Masters, Import, ClientStock, Common, Group, Seed), Settings codes left as typed, the vendor portal follows `caps` (tests `allcaps.js`, `uiallcaps.js`, `caps.js`). Left out: everything R&D of Drop 26 (91dba5f … e04f8a2, 80e9d76: tiles, department D7, tables, number targets, history, copy and Help of the R&D module; this app has none of it, and the other files those commits touch change only for R&D); seed step 68's module switch rows (this app's `dtUpgrade_` step 2 already adds a missing catalogue module, on); `uimodoff.js` and the employee form's `offCols` (no employee form here); the exit interview, price list, Seconds store, letter template and booking-page parts of the capitals tests (not in this app). Dictionary `pstores-1.4`; run `setupAll()` after deploying.
- `node tools/build.js` (in this folder) writes `build/src` (git-ignored) from `src`: Help data packed, code and pages minified,
  names never shortened, then the checks run on the built tree (load order, Help, the same answers as `src` in English, Hindi and
  Malayalam, and three page suites). The built tree is 2.57 MB; the build warns above 8,500,000 and refuses above 9,500,000 bytes.
- `node tools/deploy.js <system> "<description>" [--commit <ref>] [--setup] [--dry-run] [--new]` builds the commit in a detached
  worktree of the whole repository, pushes `build/src` with a temporary clasp project file and redeploys. **Its `SYSTEMS` table holds `dtstores` only**; any other name is refused: the demo, the test copy and ABTEC belong to
  the full system and are not this app's. To add one: make its script project, put its Script ID in `.clasp.<name>.json` in this
  folder (keep Script IDs out of public places), and add `name: { login, file, deployment }` to `SYSTEMS`; commit;
  then deploy only with the tool, never by hand (`clasp push` would send the unbuilt `src`). Run `setupAll()` afterwards when the
  dictionary changed. `DT_CLASP` and `DT_SYSTEMS` (honoured only together) let `tests/build/deploy.js` run the whole path with a stand-in clasp.

## Tests (run in this folder; they use the repo root's `node_modules`)
- `npm test`: build tests (`tests/build/build.js`, `same.js`, `deploy.js`), the dictionary and cut guards (`pstores.js`,
  `leftout.js`, `loadorder.js`, `calls.js`, `install.js`, `pageactions.js`), the Help, caption and caps guards, the server suites
  (drop5 … drop1988, `drop214.js` client stock, `sourcingcancel.js`, `reports.js`; parity 26: `ownerchecklist.js`, `setupmark.js`, `modoff.js`, `allcaps.js`), the Excel templates (`imports.js`, `xlsxfile.js`) and the PDF run (`pdfall.js`).
- `npm run test:ui`: the page suites in Playwright against the simulator (`uipstores.js`, `uipicks.js`, `ui5` … `ui96`, `ui23`,
  `ui233`, `ui235`, `uireports.js`, `ui214.js` client stock's monthly bill, `uiallcaps.js` all capitals while typing).
- `xlsxfile.js` needs `XLSX_LIB` pointing at an `xlsx@0.18.5` package (the sibling `digitrans-purchase/node_modules/xlsx` has
  it); without it it prints SKIPPED and passes.
- Root `src/`, `tests/` and `tools/` (other than `tools/apps/`) are the full system's; do not change them from here.

## Known, for Amplify
- Client-stock billing and QuickBuy review routing (above) are decisions made for lack of Sales and HR.
- The Hindi and Malayalam captions and Help drafts need a native speaker's check, as in the full system.
- The Input GST register (10.30) reads Not checked in the GSTR-2B column, since nothing here brings GSTR-2B in.
- Nothing has run on real Google yet: the first install should be tried on a blank account, as the copy tool was.
