# DigiTrans Sales app, `sales` (hand-off for Claude Code)

A separate copy of the DigiTrans full system, cut down to one department: sales, on Google Sheets (storage) and Google Apps
Script (application layer), icon-first pages in English, Hindi and Malayalam. Built on 11 Dec 2026 in the worktree branch
`claude/dept-apps-9b4051` (plan `work/dept-apps/plan-sales.md`, design `work/dept-apps/design.md`), after the Purchase & Stores
app (`../pstores`), which it follows.
**Read `../../CLAUDE.md` (the full system's) for the rules.** All of them apply here except the change below. This file says only what is different.

## Rule 1 is set aside for these apps (Amplify, 11 Dec 2026)
The full system's rule 1 is "one product: no code per business profile". For the department apps Amplify decided otherwise:
each is its own copy of the code with its own dictionary. Every other rule stands: the dictionary is the schema, one write path
(`Tx.run`), values only in data tabs, DigiTrans's own sign-in, the two Super admins, free-account quotas, icon-first UI,
parties not customers or vendors, tax from the item master, archive, deploy only through the tool. Changing the full system's
`src/` from here, or this copy's code from the full system, is a manual port: nothing is shared by a build step.

## What is in it
- **Modules (19, all on at install; only DigiTrans switches them):** CORE, C1, C2, C3 (sales), C5, C9 (leads), C12, X1 (stock on
  hand), X4, X6 (agreements), X10 (credit, owned by Finance: credit limits are checked on orders), POS (counter), ECM (online
  orders), DMS (distributors: beats and schemes), COM (commission), SUB (recurring billing), LOY (loyalty), FRN (franchise), PRP
  (property). Every dependency in dd-3.04 is inside the list.
- **Sales:** leads (C9) and quotations, customer orders with discount and credit approvals, deliveries with the dispatch checklist,
  bills (GST by place of supply; exports with IGST or under LUT, `sales.invoice.export_under_lut` and the setting `export.under_lut`
  on the Company page), the direct bill while stock is not kept (X1 off), receipts and cheques returned, refund vouchers, credit
  notes and returned goods, the counter sale, commission and monthly targets, agreements and recurring billing, shared credit limits.
- **Industry modules:** members and points (LOY), beats and schemes (DMS), franchise royalty (FRN), online store orders (ECM),
  properties, leases, listings and repairs (PRP).
- **Stock on hand:** the Stock list (no batches or expiry), Add stock (goods found), opening stock on the item form and from Excel.
  Stock alerts and To reorder are kept but stay empty in a Sales app on its own: no screen and no Excel column sets a reorder,
  critical or most-to-keep level (the item save still takes those fields if a call sends them, and keeps what an item has).
- **Masters and admin:** parties (customers, and vendors only as commission agents), items (selling side), GST rates, item
  categories, kinds of business, Excel import (nine kinds: customers, agents (the kind `vendors`, labelled Agents: category
  `service_provider` when blank, no TDS columns), items (the selling side: no reorder or stock levels, delivery tolerance,
  certificate or day-end count), item categories, branches, opening stock, opening dues (receivable only, rupees: `payable` is
  refused on its own column), checklists, leads), company with the Bank and cash accounts card, settings, departments,
  users and access, job roles, document numbers, archive, modules (read-only for the client), edit log, Verify (parties and tax
  rates only), customer statements and ageing, PDF documents (the customer kinds), copy and reset (DigiTrans only), Help in three
  languages (49 topics, 9 flowcharts, a glossary of 32 terms).
- **Tiles:** order, leads, quotes, deliver, bill, collect, credit_notes, bounces, registers (Reports), party, item, stock,
  add_stock, approve, company, hsn, settings, departments, numbers, archive, users, job_roles, switches, edit_log, dispose, refunds,
  checks, checklists, categories, imports, verify_parties, group_entities, statements, copy_system, reset_system, contracts2, pos,
  commission, members, beats, franchise, online, properties, send_docs (`TILES` in `Api.gs`).
- **Reports (tile Reports, three groups, with Excel, PDF and CSV; `REGISTERS_` in `Registers.gs`):**
  - *Sales:* 14.01 orders, 14.02 sales (bills), 14.03 receipts, 14.04 sales by customer, 14.05 sales by item, 14.06 customer
    dues by age (the ageing of Statements, `dtAgeing_` in `Books.gs`), 14.07 quotations and conversion, 14.08 leads by stage and
    source, 14.09 deliveries pending, 14.10 counter sales by day, 14.11 Output GST by bill (GSTR-1 tables 4A, 5, 6A, 7, 8, 9B, by
    the full system's GSTR-1 rules, worked out in this app by `output_gst` in `Registers.gs`; the B2C large limit is the setting
    `gst.b2cl_limit`, read with a default of ₹1,00,000 and not seeded or on the Settings page, so it cannot be changed here (ruling);
    for the customer's accountant: no GST return is filed from here, design Q2).
  - *Customers and money:* 11.01 credit notes, 11.02 cheques returned, 11.03 advances and GST on advances, 11.04 refund vouchers, 11.05 returned goods decisions.
  - *Checks:* 10.13 audit trail, 12.01 checks done, 12.02 related parties (sales side: bills, credit notes, money received).
  Each report is listed and run only for holders of its right (`dtRegAllowed_`).
- **Not here:** purchase and stores (orders to vendors, receiving, places, batches, serials, counts), HR and payroll, EXIM and
  currencies, finance screens (chart, vouchers, books, GST and TDS returns, bank reconciliation, fixed assets, budgets, year end),
  operations (production, service, projects and timesheets), tasks and messages, documents and licences, group trading.

## The dictionary is a strict subset of dd-3.12
- `tools/dictionary/source/dd-3.12.json` (dd-3.09 until 30 Dec 2026) is the full system's `tests/sim/dictionary.json` at 4a20296 (dd-3.08 until 22 Dec 2026, dd-3.04 until 13 Dec 2026; main's dd-3.10 adds only R&D, which this app does not have). `source/tables.txt` lists the tables
  kept (129 tables, 2,551 columns; 92 columns dropped from kept tables, 235 tables left out), `source/app.json` has `modules`,
  `text_drop` (caption groups of modules left out), `text_keep` (single captions of those groups a kept screen still names, such as
  the agreement screens' `bg.*`), `exclude`, `extra_perms`, `keep_perms` (exact rights kept though their module is not:
  `mdm.vendor.create` and `mdm.vendor.edit`, so agents can be made), `keep_columns` (columns kept though their module is not:
  `mdm.vendor` party_id, vendor_category, since, status, status_reason, payment_term_id; `sales.invoice.export_under_lut`) and `how`.
  `source/captions.json` holds the app's own captions, all three languages, only in the key group **`app.`** (47 today: agents,
  agents' commission, Reports and its groups, the GSTR-1 tables, leads by stage and source, `app.no_auto_buy`; and 26 page labels and messages of the full system's Lang 9); the cutter refuses
  any other key. `source/extract.json` and `EXTRACT.md` are written by the cutter (the review list; every dropped column and why).
- Nothing is renamed, retyped or added except `app.` captions. `tests/sim/sales.js` proves it against the full dictionary
  (and that `subset.py` is the shared cutter, byte for byte). `DT_LEFT_OUT` (end of `Dictionary.gs`) lists the full system's other
  tables: reading one gives no rows, writing one fails.
- **To change it from a newer full dictionary:** copy the full system's new `tests/sim/dictionary.json` to
  `tools/dictionary/source/dd-<ver>.json`; edit `tables.txt` / `app.json` / `captions.json` if the app needs more; run
  `python ../../../../tools/apps/draw_extract.py`, then `python subset.py sales-<next>` (both in `tools/dictionary`, standard
  library only; see `../../tools/apps/README.md`). This writes `src/Dictionary.gs`, `tests/sim/dictionary.json` and `EXTRACT.md`.
  Then raise `DT.DD_VERSION` in `Util.gs` to the same string, add a `DT_MIGRATIONS` entry in `Setup.gs` (empty today) for a
  renamed or dropped column of a tab holding data, run the tests (`sales.js` first), deploy, run `setupAll()`.
- **Version:** the dictionary is `sales-1.3` (30 Dec 2026: who changed what is verified); before, `sales-1.2` (22 Dec 2026, parity 26: the Owner holds `mdm.item_checklist.create` and `.edit`; was `sales-1.1` from 13 Dec 2026, `sales-1.0` before). The coordinator found that `dtSyncDictionary_`
  (Setup.gs) returns at once while the script property `DD_VERSION` equals the dictionary's version, and the captions are topped up
  from the config's `dd_ui_text` tab, which only that copy fills: on an unchanged version a live system (dtsales) would never get
  new captions or tables. So every change to the dictionary raises the version, here for the Lang 9 captions and the two dashboard
  tables (`tests/sim/upgrade11.js` proves the upgrade from the live code). The `app.` group stays in `captions.json`, minus the 26
  Lang 9 keys dd-3.08 now has with the same text.

## Code differences from the full system
- **Files dropped (76, `git rm`):** Purchase, Sourcing, Receiving, StockCount, Payables, VendorPortal, Msme, QuickBuy, Customs,
  Scoring, Tds, DebitNotes, LandedCost, JobWork, Freight, ItcReversal, Stores, Batches, Storage, Counts, Picking, StockReports,
  Serials, VendorMoney, Intercompany; Hr, Attendance, Leave, Payroll, PayInputs, Recruit, Exit, Statutory, People, Transfer,
  Provisions, Claims; Accounts, Banking, Finals, GstReturns, TdsReturns, FixedAssets, Budgets, Borrowings, Investments, Forex,
  Consol, Mis, AuditRoom; Production, Service, Records, Work and the industry files not kept; Parts, Repair, PortalApi,
  Booking.html, Portal.html. 54 `.gs` files and `Index.html` stay.
- **`Common.gs` (new):** what the kept code still needs from dropped files: names and notices (`dtNames_`, `dtNotify_`,
  `notices.*`), `dtUsersWith_`, settings and checklist helpers, `dtApprovalSource_` with four sources (quotation, party document
  waiver, document expiry, stock adjustment; discount and credit release stay in `Sales.gs`), `dtTcsFor_`, `dtTdsCodes_`, item
  attributes, Add stock (`adjust.*`, goods in only), bank accounts (`banks.list`, `banks.save`, `dtBankLimitCheck_`).
- **PDF documents:** the nine customer kinds of `PDF_KINDS_` (`Documents.gs`); the page's `PDF_TITLES`, `PDF_ICONS` and `PDF_PAGES`
  name only those, and bills carry no serial numbers.
- **Rupees only:** every currency branch is gone from orders, quotations, bills, receipts and their PDFs. Exports are kept: place of
  supply 96, IGST or zero-rated under LUT (`export_under_lut`, kept by `keep_columns`).
- **Items:** tracking `none` only (a save with batch or serial tracking is refused on `tracking`); the item form keeps the selling
  side (rate, MRP, lowest price, units with Sell in) and has no purchase rate, reorder settings, storage, quality or lab block.
- **Vendors only as commission agents:** a party may be a customer and/or an agent (`mdm.vendor`, Agent on the party form, a
  handshake icon); an agent's `vendor_category` is `service_provider` when none is given, its status active or inactive, no payment
  days or TDS on screen. The rights `mdm.vendor.create` / `.edit` keep dd-3.04's holders: create DT_SUPER, CLIENT_SUPER, STORE_MGR,
  PURCHASE_EXEC; edit those and GM, DIRECTOR (so a Sales manager makes an agent only once given the right on Access).
- **No salesperson:** the customer's salesperson column is not in the dictionary, so the field is gone. Commission, targets and the
  Salesperson columns of 14.01 and 14.07 count by the maker of the order or quotation (`dtComWho_` in `Pos.gs` = `created_by`).
  The settings `commission.who` and `purchase.vendor_approval` are hidden (`SETTING_HIDDEN_` in `Admin.gs`), as is `tds.enabled`.
- **No group-company trading:** orders, bills, notes, refunds and payments between group companies are not mirrored; no group
  report or group balances. Switching between companies (`company.switch`, `companies.list/add` in `Group.gs`) stays.
- **No parts or products** (Drop 22's `Parts.gs`): the direct bill shows wherever stock is not kept (X1 off) to holders of
  `sales.invoice.create` or `sales.invoice.direct`.
- **Where a flow stops at this app's own record:**
  1. **Agents' commission:** the month lists each agent's line and total and downloads them ("Download the agents' commission",
     `cmAgentsCsv`) for Accounts to book and pay in another system. No expense bill is raised (`comm.agentBills` is gone);
     approving the month and Record the payment cover the staff only.
  2. **Returned goods:** restock, rework, seconds or scrap; no return to vendor (no debit note), and 11.05 never shows one.
  3. **Low stock:** an item with a reorder level would tell the holders of the Add stock right (`purchase.inventory_adjustment.create`;
     the GM too when critical) and say to tell Purchase (`app.no_auto_buy`); there is no Ask to buy and nothing is requested (`canAsk`
     false in `StockAlerts.gs`). Nothing in this app sets a level (see Stock on hand), so on its own no alert is raised; Help (topic
     stock) says so in three languages.
  4. **Add stock:** goods found only (reasons found and other); taking stock out and write-offs are refused (`no_access`); counts
     are not in this app. Both belong to the Purchase & Stores app. Opening stock is entered on the item form or from Excel.
  5. **Property:** a repair records its cost on `ops.maintenance` and goes no further (whoever pays the repairer does so
     elsewhere); a brokerage is billed to the party as a draft sales order.
  6. **Statements and ageing:** customers only; no vendor statements, books of account or petty cash.
  7. **Group companies:** see above; their purchase or finance side is elsewhere.
- **Users:** roles of departments this app leaves out (purchase, stores, HR and others of dd-3.04) can still be given on Users and
  Access (ruling).
- **Smaller:** `Billing.gs` keeps agreements and recurring billing (no project billing or timesheets); `Checks.gs` keeps dispatch,
  return inspection, gate out and document out; `Verify.gs` parties and tax rates; `History.gs` the sales records (no batches, no purchase-order cancel asks); `Books.gs` the
  customer side; `Jobs.gs` reminders for overdue customers only; `YearEnd.gs` and `YearsAside.gs` the reading side and the new
  year's files; the category form keeps purchase class and ledger because the server requires `purchase_class`.
- **Pages:** `Index.html` is 643 KB against 2.1 MB, cut by `tools/apps/pagecut.js` from `tools/pages-drop.txt`; Help by
  `tools/apps/helpcut.js` from `tools/help-keep.json` and `tools/help-patch.json` (edits in three languages, idempotent); the
  Company page has the Bank and cash accounts card (moved from the chart of accounts). No portal pages.
- **Register PDFs** show a code by the same caption as the screen, Excel and CSV (`<pre>.<code>`, else `opt.<code>`, else
  `app.<x>` in `cfg.ui_text`), so 11.05 reads Back to the store, not Restock.
- `Util.gs`: client `sales`, Drive folder `DigiTrans › sales`, config `sales_config`, `DD_VERSION` `sales-1.2`, product name
  `DigiTrans Sales` (the browser tab until the company has a name).

## Install and seed
- No system exists yet. For the first one: make a Google account for it, make the folder `DigiTrans › <code>` (small letters and
  digits; **never `sales`**, the app's own default code, which `startFresh()` refuses as it refuses the demo's), put a new Apps
  Script project in it, push the built tree (below), then run `startFresh()` once from the editor: it makes config, data,
  documents, backup and `<code>_config`, sets `CLIENT_CODE`, and runs `setupAll()`. Run `setupAll()` again (each run stops near
  the 6-minute limit) until its log is empty; a second full run changes nothing. The seeded DigiTrans account `digitrans.admin`
  (temporary PIN `246810`, changed at first sign-in) is the one that switches modules.
- `Seed.gs` seeds only what these modules read, with one idempotent `dtUpgrade_` and no old migrations: `SA_SETTINGS_` (43, plus a
  `ledger.*` setting for each seeded ledger), `SA_LEDGERS_` (24, in the 16 groups of `SA_GROUPS_`), `SA_SERIES_` (14: orders,
  deliveries, bills, receipts, journals, credit notes, refund vouchers, stock adjustments, leads, quotations, agreements,
  memberships, online orders, leases) and `SA_APPROVALS_` (5: sales discount with tiers L4 2 %, L3 5 %, L2 10 %, credit hold
  release, stock adjustment, party document waiver, expired documents). Every module is switched on.
- **Ledger groups are seeded only when the `mdm.ledger_group` tab is empty** (`dtSeed_`); later ledgers go into groups found by
  name. A ledger added later in a group that does not exist yet needs a top-up step in `dtUpgrade_` that adds the group first.
- **Jobs kept:** `jobDispatcher` (every 15 minutes): recovery, doc_read. `jobNightly`: recovery, year_files, gst_rates, backup,
  settings, period_end, contracts2, crm, documents, cheques (follow-up and credit hold), quarantine, loyalty, rent, reminders
  (overdue customers), integrity, archive. `jobHourly`: approval_reminders.

## Build and deploy
- **Live: `dtsales` @9, 2 Jan 2027**, commit aa308b6: Settings fits a phone: rows of choices and long setting names wrap (`drawSettings`; from main b110a0e). No dictionary change, no setupAll. Test `uisetfit.js`.
- **Before: `dtsales` @8, 31 Dec 2026**, commit 6edf8bf: Home tells the DigiTrans account when a background job has stopped running (`dtJobsLate_`, `jobsLateBox`; from main 6adf46a). Dictionary `sales-1.4` (captions `app.job_*`); `setupAll()` run in its editor on 31 Dec 2026 until it changed nothing. Tests `jobslate.js`, `uijobslate.js`.
- **Before: `dtsales` @7, 30 Dec 2026**, commit 20a4bcc: whoever added a party corrects it while Accounts has it sent back (from main 7ce4589). No dictionary change. Tests `sentback.js`, `uisentback.js`.
- **Before: `dtsales` @6, 30 Dec 2026**, commit 15087a1: nobody verifies a party or an item's tax they changed themselves (from main b8812ac). Dictionary `sales-1.3`, cut from the full system's dd-3.12 (two columns, two captions); `setupAll()` run 30 Dec 2026, a second run changed nothing. Tests `selfverify.js`, `uiselfverify.js`.
- **Before: `dtsales` @5, 28 Dec 2026**, commit 907437b: Modules asks for `modules.list` and `dash.defaults` together (`dashDefaultsLoad`; from the HR app), so it opens in one round. No dictionary change, no setupAll. Test `uimodules.js`.
- **Before: `dtsales` @4, 28 Dec 2026**, commit 29e0759: PDFs in a pop-up (`viewDoc`) are drawn by the page with pdf.js (`docBox`, `docDraw`; from main b9b55fb), as Chrome blocks its own viewer in Google's sandboxed frame; never put a PDF in an iframe on the page. No dictionary change, no setupAll. Test `uipdfview.js`.
- **Before: `dtsales` @3, 22 Dec 2026**, from merged commit c8d85d8 of `claude/dept-apps-9b4051` (main's fixes up to 44526e5, without R&D); `setupAll()` run twice in its editor on 22 Dec 2026 (the second run changed nothing). In the demo Google account, default clasp login.
- Before: `dtsales` @2, 14 Dec 2026, from merged commit 6dc4508 of `claude/dept-apps-9b4051` (parity with main: its security, bad-input, Lang 9, jobs and screen fixes, and Drops 24.5, 25 and 25.1 with this app's dashboards); `setupAll()` run in the editor afterwards. In the demo Google account, default clasp login.
- `node tools/build.js` (in this folder) writes `build/src` (git-ignored) from `src`: Help data packed, code and pages minified,
  names never shortened, then the checks run on the built tree (load order, Help, the same answers as `src` in English, Hindi and
  Malayalam, and three page suites: `uisales.js`, `ui4.js`, `ui162.js`). The built tree is 1.81 MB; the build warns above
  8,500,000 and refuses above 9,500,000 bytes.
- `node tools/deploy.js <system> "<description>" [--commit <ref>] [--setup] [--dry-run] [--new]` builds the commit in a detached
  worktree of the whole repository, pushes `build/src` with a temporary clasp project file and redeploys. **Its `SYSTEMS` table holds `dtsales` only**; any other name is refused: the demo, the test copy and ABTEC belong to
  the full system and are not this app's. To add one: make its script project, put its Script ID in `.clasp.<name>.json` in this
  folder (keep Script IDs out of public places), and add `name: { login, file, deployment }` to `SYSTEMS`; commit; then deploy
  only with the tool, never by hand (`clasp push` would send the unbuilt `src`). Run `setupAll()` afterwards when the dictionary
  changed. `DT_CLASP` and `DT_SYSTEMS` (honoured only together) let `tests/build/deploy.js` run the whole path with a stand-in clasp.

## Tests (run in this folder; they use the repo root's `node_modules`)
- `npm test`: the build tests (`tests/build/build.js`, `same.js`, `deploy.js`; `deploy.js` builds the committed HEAD, so commit
  first), the dictionary and cut guards (`sales.js`, `install.js`, `leftout.js`, `agents.js`, `loadorder.js`, `calls.js`,
  `pageactions.js`), the Help, caption and caps guards (`help`, `helpaudit`, `helpfull`, `helpflow`, `captions`, `caps`,
  `helpwords`), the server suites ported from the full system (`flow.js`, drop4 … drop2310, `auditbreak.js`, `lockflush.js`; each
  check of another department removed with a comment naming it), `reports.js`, the Excel templates (`imports.js`, `xlsxfile.js`)
  the Drop 24.5, 25 and 25.1 suites (`drop245a`, `drop245`, `drop25a`, `drop25`, `drop25b`), the upgrade from the live code
  (`upgrade11.js`: `tests/sim/legacy/s-b60b2ee/src` installed first through `DT_UPGRADE_FROM` in `run.js`, data put in through its
  api, then this code and setupAll twice) and the PDF run (`pdfall.js` over drop4, drop6, drop131, drop153, drop162, drop1921).
- `npm run test:ui`: the page suites in Playwright against the simulator (`uisales.js`, `ui245`, `ui25`, `ui4` … `ui199`, `uireports.js`).
  Screenshots are written next to the tests and git-ignored (`.gitignore`).
- `xlsxfile.js` and `uireports.js` need `XLSX_LIB` pointing at an `xlsx@0.18.5` package (the sibling
  `digitrans-purchase/node_modules/xlsx` has it); without it `xlsxfile.js` prints SKIPPED and passes.
- Crawls, run by hand: `opencrawl.js drop4.js` (every tile opened), `gatecrawl.js` (no save button active before a change),
  `buttoncrawl.js drop4.js drop131.js` (every button as the DigiTrans account and every role; 0 refusals today).
- Root `src/`, `tests/` and `tools/` (other than `tools/apps/`) are the full system's; do not change them from here.

## Parity with the full system (13 Dec 2026)
- Ported from main's fixes made after dd-3.04 (`tests/sim/parity.js`, in `npm test`): a customer or agent editor is refused a change
  to who the party is and an edit keeps the Udyam number (9af158d); Approve grey while a party document is missing (24a8127); a refresh
  waits for a slow screen, messages never cover buttons, Checks opens for the GM (5ba5ccd); bad input refused cleanly (`dtList_`,
  `dtDateBad_`, `dtShown_`; ff66e70); `dtMayManageUser_` (6e662fe); Lang 9 (`dtWordOf_`, `app.` captions, phone CSS; 3406417);
  reminders once a day and `dtSetupDropCaches_` (606c136).
- **Drops 24.5, 25 and 25.1** (Amplify said yes, 13 Dec 2026; from d352744, bef5012, 4e94ccc and the review fixes 74576da, 74f48de,
  ee0807f, 884e978, 9601c47). 24.5: lists kept on the device and change marks on the server, as the full system, with `CACHE_READS_`
  and the page's `DC_ACTIONS_` cut to the app's actions (help.guide, help.topic, items.get; parties.list, items.list, orders.get,
  cq.get). 25: `src/Dashboards.gs` with the nine widgets whose screens the app holds: Sales (sales this month, my target, orders
  waiting, late orders, bills overdue, quotations ending, 12 months), Stores (Items running short, `stock.alerts`) and Accounts
  (To receive, `statements.ageing`). Left out, not stubbed, with the action the app lacks: every Purchase widget (requests.list,
  po.list, pbills.list, vendors.list, po.dashboard); stock value, expiry, on hold and 30 days (stores.dashboard), expected at the
  gate (gate.expected), requests to give (issues.pending); cash and bank (coa.get), to pay (payments.open), returns due (gst.get),
  bills on hold (pbills.list), profit (fs.get), bank lines (brc.home); every HR, operations and Management widget (employees.list,
  att.team, leave.team, employees.coming, pay.home, rec.home, exit.home, prod.home, mrp.run, ticket.home, job.home, fs.get,
  coa.get, stores.dashboard; Approvals waiting has its action but the app has no Management department). `fin.statement.view` is
  not in the app (no final statements), so the GM gets nothing from it; the GM sees no sales screen here and has no dashboard.
  25.1: Home is departments; no ops or mgmt departments (no tiles for them); `home.grouping` is no longer seeded and is hidden
  from Settings (old rows stay), `home.layout` is gone, `mdm.user.home_layout` stays not used. Seed step 6 writes the dashboard
  defaults. Help: the dashboards topic and the start topic in three languages. drop25c (HR, operations, Management) is not ported.

## Parity with the full system (22 Dec 2026, parity 26: main b73bdb9..44526e5)
- **Came:** the Owner makes and changes checklists (4a20296; dictionary `sales-1.2` from dd-3.09; `ownerchecklist.js`). setupAll keeps
  where it has got to (238eb41, a846f05, 7664ef0): `dtSetupMark_` writes script properties `SETUP_STEP` and `SETUP_TRAIL`, `SETUP_TABS`
  is saved every 25 tabs, healthCheck shows `setup`; `dtUpgrade_` (Seed.gs) reads a tab once until it writes to it (memo, emptied by
  step 5's capitals); `dtCapsExisting_` marks `CAPS_EXISTING` = done after a whole pass and runs on setup's clock (`setupmark.js`,
  `caps.js`). A column of a module switched off is left out of the edit log in `Tx.update`, never a computed column (df14e71 with
  aa81d0a; `modoff.js`, on the customer's agent (COM) and the item's ABC class (X1), as the app has no employee form). Setting
  `text.capitals` (first or all; seeded first in `SA_SETTINGS_`, Settings › general) with Caps.gs as main's (824243b) cut by
  `capscut.js` and the all-capitals lists trimmed to this app's tables and settings, the hourly job `all_capitals`, `me.caps`, the
  page's typing in capitals and Settings left as typed, `dtSameText_`, `dtNameIs_`, `dtLow_`, `dtByNameMap_` and their call sites
  here (Masters, Common (bank account ledger name), Industry, Online, Returns, Sales, Seed step 3, Group top-up), Help's what-if
  (`allcaps.js`, `uiallcaps.js`; `DT_CAPS_ALL=1` runs any test on all capitals).
- **Left out, and why:** main's seed step 68 (switch rows for the catalogue): this app's upgrade step 2 already adds a missing switch
  row, on, and `dtGroupTopUp_` copies it to the other companies; `setupmark.js` proves a row taken away comes back on and a second
  run changes nothing. `uimodoff.js` and the employee form's `offCols` (HR only; no employee form here). Drop 26 (R&D, dd-3.10): every
  change of it is for R&D (tables, tiles, registers 14.01–14.03, numbers, captions, nightly step) or other departments' files; nothing
  general to take. The booking-page part of `uiallcaps.js` (no booking page). Notes-only commits.

## Known, for Amplify and the CA
- **14.11 Output GST by bill** follows the full system's rules: a credit note on nil-rated lines is a minus row in table 8 (GSTR-1
  table 8 holds supplies; should such notes go to 9B?), and a credit note on a B2C bill reduces table 7. The CA should confirm both.
- **14.08** counts leads made in the period by the stage they are at today, not the stage they were at then.
- **14.10** puts a drawer's cash short or over on the day the session closed (a session over midnight counts on the closing day).
- **Agents' commission** is listed and downloaded, not booked: Accounts books and pays it elsewhere.
- **STORE_MGR and PURCHASE_EXEC** hold the rights to make agents (dd-3.04's holders, kept as they are); the Sales manager does not
  until given on Access.
- Seven settings read by the code have no Settings entry, as in the full system: credit.check, stock.reservation,
  cash.receipt_limit, parties.strict_ids, parties.verify_checklist, pos.customer, pos.location.
- The Hindi and Malayalam captions and Help drafts need a native speaker's check, as in the full system.
- Nothing has run on real Google yet: the first install should be tried on a blank account.
