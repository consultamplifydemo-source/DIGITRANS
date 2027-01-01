# DigiTrans Finance app, `finance` (hand-off for Claude Code)

A separate copy of the DigiTrans full system, cut down to one department: finance and accounts, on Google Sheets (storage) and
Google Apps Script (application layer), icon-first pages in English, Hindi and Malayalam. Built on 11–12 Dec 2026 in the worktree
branch `claude/dept-apps-9b4051` (plan `work/dept-apps/plan-finance.md`, design `work/dept-apps/design.md`, ledger
`.superpowers/sdd/plan-finance/progress.md`), after the Purchase & Stores app (`../pstores`) and the Sales app (`../sales`), which it
follows.
**Read `../../CLAUDE.md` (the full system's) for the rules.** All of them apply here except the change below. This file says only
what is different.

## Rule 1 is set aside for these apps (Amplify, 11 Dec 2026)
The full system's rule 1 is "one product: no code per business profile". For the department apps Amplify decided otherwise:
each is its own copy of the code with its own dictionary. Every other rule stands: the dictionary is the schema, one write path
(`Tx.run`), values only in data tabs, DigiTrans's own sign-in, the two Super admins, free-account quotas, icon-first UI,
parties not customers or vendors, tax from the item master, archive, deploy only through the tool. Changing the full system's
`src/` from here, or this copy's code from the full system, is a manual port: nothing is shared by a build step.

## Calls made in this plan (for Amplify to check)
1. **EXIM is left out** (ruling RF1). In dd-3.04 EXIM depends on C3 and C4 (Sales and Purchase), which this app does not have.
   Foreign currency (Forex.gs) and bills of entry stay in the full system: the books here are in rupees only.
2. **Expense claims are left out** (RF2). `fin.expense_claim.employee_id` is required and points to `mdm.employee` (HR), and the
   claim's route uses line managers from the org chart; they belong with the HR app. Report 15.10 is therefore **expense bills by
   vendor and ledger**.
3. **X10 (shared credit limits) comes in** (RF3): Finance owns it in the dictionary, and the direct bill checks credit limits.
4. **No stock** (RF4). X1 is not here: no stock tables, no closing-stock check (`pe.stock*`), no stock-loss input-GST reversal
   (17(5)(h)), no transfer invoices. Expense bills are the only purchase-side document (no supplier bills).
5. **HR provisions go** (RF4): gratuity and leave encashment (Provisions.gs) need employees and payroll.
6. **Sales-side money stays here too:** the direct bill to customers, receipts, cheques returned, refunds, credit notes on direct
   bills (no goods) and customer statements. Finance and Sales overlap here by design: each is sold alone.
7. **Accounts make customers and vendors** (RF7, the one departure from the dictionary subset; see below).
8. **Everyday expense ledgers are seeded** (RF8): 5500 Travelling and conveyance, 5510 Staff welfare, 5520 Telephone and internet,
   5530 General expenses, with the full system's Drop 10.2.1 values (group Indirect expenses, general, vouchers allowed). In the
   full system they come with expense claims, which are not here; expense bills need them.
9. **15.07 Fixed asset register needs `fin.depreciation_run.view`** (RF9), the right behind the Fixed assets screen's values,
   not `mdm.asset.view`, which nearly every role holds (book values would reach sales and stores roles).
10. **Document-expiry staff notices** (RF5) go to holders of `fin.payment.create` (vendors) and `sales.invoice.direct` /
    `sales.invoice.create` (customers), plus `mdm.party.verify` (`dtDxStaff_` in `DocExpiry.gs`); `parties.expiryAsk` takes the
    same bill rights, since the direct bill is the only business the expired-document gate stops here.
11. **Accounts keep items, prices and party phones** (RF10, final review). The `grant` (below) also gives ACC_MGR, ACCOUNTANT and
    FIN_CONTROLLER `mdm.item.create/edit`, `mdm.item_category.create`, `mdm.price_list_item.create/edit`,
    `mdm.item.floor_price.edit` and `mdm.party.contacts`: in dd-3.04 only the stores, purchase and sales roles hold them, and a
    finance-only company must add an item with its selling price to bill it, and change a party's phone after making it.
12. **15.03 Receipts and payments is read from the books** (RF11, final review): every journal line on a cash or bank account's
    ledger, not the receipt and payment documents, so loans, investments, donations, challans, cheques returned and reversals all
    show and an account's net is its ledger's movement less contras.
13. **Other departments' system roles stay listed on Users and Access** (RF12): system roles cannot be switched off (only job roles
    can), so SALES_*, STORE_*, PURCHASE_EXEC, HR_*, LAB, PROD_SUP and the others of dd-3.04 stay offered; their screens are not here.

## What is in it
- **Modules (14, all on at install; only DigiTrans switches them):** CORE, C1, C2, C5, C6, C10 (reporting), C12, X2 (fixed assets),
  X7 (budgets), X10 (shared credit limits), LIC (licences), MKP (marketplace settlements), LOAN (loans given), FUND (funds and
  donations). X10 names C3 in `depends_on`; the app counts only dependencies it has (`dtDependsOn_` in `Api.gs`, test
  `modules.js`), so X10 switches freely.
- **Accounts:** chart of accounts and Schedule III lines, opening balances, vouchers (journal, contra, payment, receipt), expense
  bills (GST by line, input credit allowed or blocked, reverse charge, TDS, MSME deadline), books (ledger, day book, cash and bank
  books), statements and ageing for both sides, petty cash, final statements (trial balance, profit and loss, balance sheet, cash
  flow, notes, last year's figures), bank reconciliation and cheques (post-dated), GST returns (GSTR-1 from direct bills and
  credit notes, input credit from expense bills, GSTR-3B, set-off, challans, quarterly filing and corrections, e-invoice and e-way
  bill files, rule 37 hold-back and its interest), TDS and TCS (challans, quarterly returns, certificates, TDS kept back by
  customers, TCS on bills), fixed assets (register, capitalisation from journal lines, depreciation both ways, disposal, income-tax
  blocks, asset checks), month and year end (locks, reversals, recurring and prepaid vouchers, year close), audit room, budgets,
  loans taken and given, investments, consolidated accounts, reporting tables (MIS).
- **Money with customers and vendors:** the direct bill (`invoices.direct`, a bill without an order; credit limits and MRP checked;
  exports with IGST or under LUT), receipts, cheques returned, refund vouchers, credit notes with no goods, vendor payments, the
  payment queue and bank file (setting `purchase.payment_mode` = queue), payments returned and vendor refunds (`VendorMoney.gs`),
  MSME late payments (`Msme.gs`, on expense bills).
- **Industry modules:** marketplace settlements (MKP, matched by bill number), loans given (LOAN), funds and donations (FUND).
- **Masters and admin:** parties (customers and vendors), items (bill and expense lines; no stock side), GST rates, item
  categories, kinds of business, shared credit limits, Excel import (seven kinds: customers, vendors with TDS, items, item
  categories, branches, opening dues on both sides in rupees, fixed assets without a custodian), company with bank accounts, settings,
  departments (name and head only), users and access, job roles, document numbers, archive, modules (read-only for the client),
  edit log and History, Verify (parties and item tax / GST rates only), licences, group companies (switching; the link to a company
  here for consolidation), PDF documents (`PDF_KINDS_`: tax invoice, credit note, receipt, refund voucher, statement, payment
  advice), copy and reset (DigiTrans only), Help in three languages (58 topics, 7 flowcharts: overview, party, approvals, setup,
  r2r, mywork, industry2; 36 How do I…; a glossary of 53 terms).
- **Dashboards (Drops 25, 25.1; `Dashboards.gs`):** Home shows departments, and a department with cards opens on its dashboard
  with its tasks below under Work in {department}: Sales (Bills overdue), Accounts (cash and bank, to receive, to pay this week,
  returns and deposits due, profit this month, bank lines to match) and Management (the month from the books, cash, dues,
  approvals waiting, 12 months). 12 of main's 47 widgets: the others read screens this app does not have and are left out, not
  stubbed (`DASH_WIDGETS_` header). Arrange, Back to my defaults, Users › Access › Dashboards, People's dashboards (GM) and
  Modules › Dashboard defaults as in the full system. Tables `mdm.user_widget`, `cfg.dashboard_widget` (seeded by `dtUpgrade_`
  step 6 and `dtGroupTopUp_`); rights `mdm.user_widget.*`, `wf.approval_request.view_all`; the GM holds `fin.statement.view`.
  The setting `home.grouping` is retired (still seeded, hidden), `home.layout` and the Home switch are gone,
  `mdm.user.home_layout` is marked not used. No Purchase, Stores, People & HR or Production and operations department.
- **Lists kept on the device (Drop 24.5):** as in the full system: change marks per table (`Store._reads`, `Store.renew`,
  `dtFlushRenew_`), `api(action, payload, token, ifStamp)` with `CACHE_READS_` (stamp: help.guide, help.topic, a new item's
  items.get; draw: parties.list, items.list), the page's IndexedDB `dt_cache`. The order, quotation, purchase order and request
  lookups of main's list are not here.
- **Tiles (`TILES` in `Api.gs`):** bill, collect, pay, credit_notes, bounces, queue, registers (Reports), party, item, approve,
  company, hsn, settings, departments, numbers, archive, users, job_roles, switches, edit_log, refunds, categories, imports,
  verify_parties, group_entities, coa, vouchers, expense_bills, opening, books, statements, petty_cash, investments, borrowings,
  dash_sales, dash_accounts, dash_mgmt (sent as `me.dashDepts`, never drawn as tiles), consol and mis (both under Management), copy_system, reset_system, licences, settlements, collections, funds, send_docs, budgets, audit_room, period_end,
  fixed_assets, tds_returns, gst_returns, bank_recon, cheques, finals.
- **Not here:** orders, deliveries, quotations, leads, counter sales, commission; purchase (requests, orders, receiving, supplier
  bills, debit notes); stock of any kind; HR, payroll, expense claims, staff provisions; EXIM and currencies; group trading
  (inter-company bills, notes, settlements, group report and balances); operations, tasks and messages, documents (C11).

## Reports (tile Reports; `REGISTERS_`, `REG_GROUP_` in `Registers.gs`; Excel, PDF and CSV with totals rows)
Each report is listed and run only for holders of its right (`dtRegAllowed_`); the tile shows when one of them may be opened.
- **15.01 Day book** (`fin.journal_entry.view`): every journal with type, source document, narration, debit, credit.
- **15.02 Voucher register** (`fin.voucher.view`): vouchers and expense bills, totals by status.
- **15.03 Receipts and payments** (`fin.receipt.view` or `fin.payment.view`; RF11): from the books, every journal line on the
  ledger of a cash or bank account (`mdm.bank_account`), one row per journal and account, by account with the net; a journal whose
  lines are all on cash and bank ledgers (a contra) is left out, so an account's net is its ledger's movement less contras
  (`reports.js` checks it against `books.ledger`). Each row names its document (`dtJournalSource_`) and shows **by its kind's
  right:** receipts `fin.receipt.view`; vendor payments and vendor refunds `fin.payment.view`; refund vouchers
  `fin.refund_voucher.view`; vouchers `fin.voucher.view`; every other kind (loans, investments, donations, GST and TDS challans,
  cheques returned, payments that came back) `fin.journal_entry.view`. A reversal is its own journal, so its own row.
- **15.04 Output GST by bill** (`sales.invoice.view`): GSTR-1 tables 4A, 5, 6A, 7, 8, 9B by the full system's rules.
- **15.05 Input GST by bill** (`fin.voucher.view` or `fin.gst_return.view`): per posted expense bill: eligible, 4(A)(3) reverse
  charge, 4(A)(5), blocked 17(5), held back under rule 37, GSTR-2B yes/no. No cess column (expense-bill lines carry none).
- **15.06 Receivables and payables by age** (`fin.receipt.view` or `fin.payment.view`): one ageing with Statements
  (`dtAgeing_` in `Books.gs`). **Each side only with its right** (receivables `fin.receipt.view`, payables `fin.payment.view`);
  MSME bills marked; totals per side, never together.
- **15.07 Fixed asset register** (`fin.depreciation_run.view`, RF9; module X2 on): as on a date, from `dtFaMoves_` (shared with
  `fa.schedule`); totals per class.
- **15.08 Budget and actual** (`fin.budget.view`; module X7 on): from `apiBudReport_`; no committed column.
- **15.09 Bank reconciliation status** (`fin.bank_recon.view`): from `dtBrcState_` / `dtBrcRecon_`.
- **15.10 Expense bills by vendor and ledger** (`fin.voucher.view`): subtotals per vendor and per ledger; a bill on several ledgers
  shares its TDS, paid and due by its lines. **Paid and due are as each bill stands today**, not as on the To date. Under reverse
  charge the total leaves the GST out (owed to the government).
- Also: 10.24 TDS deducted (expense bills), 11.01 credit notes, 11.02 cheques returned, 11.03 advances, 11.04 refund vouchers,
  10.13 audit trail, 12.02 related parties (bills, expense bills, money).

## The dictionary is a subset of dd-3.12
- `tools/dictionary/source/dd-3.12.json` (dd-3.08 until 30 Dec 2026) is the full system's `tests/sim/dictionary.json` (dd-3.04 until 13 Dec 2026; the move added only the dashboard tables, rights and captions, the four `app.` captions of main's Reports 8 and Lang 9, and `fin.statement.view` for the GM and Director). `source/tables.txt` lists the tables
  kept (137 tables, 2,677 columns; 111 columns dropped from kept tables, 227 tables left out; 386 rights, 36 roles).
  `source/app.json` has `modules`, `text_drop`, `text_keep` (33 captions of dropped groups that kept screens name), `exclude`
  (expense claims, stock NRV, provision runs, inter-company notes and settlements, transfer invoices), `extra_perms`
  (`cfg.import`, `fin.statement`, `mdm.group`: rights with no table of their own; `fin.statement.view` is what the final
  statements, audit room and MIS income measures need), `keep_perms` and `keep_columns` (the `sales.invoice(_line)`,
  `sales.credit_note(_line)`, `mdm.customer`, `mdm.vendor`, `mdm.price_list(_item)` parts the direct bill and parties use;
  `mdm.item.sales_uom`, `floor_price`), `depends_ok` and `grant` (below) and `how`. `source/captions.json` holds the app's own
  captions, all three languages, only in the key group **`app.`** (32 today: Reports and its groups, GSTR-1 tables, item tax and
  price labels, `app.company_here`, `app.awaiting_approval`, sides of 15.06 and others). `EXTRACT.md` lists every dropped column and why.
- **`depends_ok`** ({"X10": ["C3"]}): X10 keeps its dd-3.04 `depends_on` C3, and the cutter is told not to stop on it.
- **`grant`, the one departure** (RF7): a finance-only company must bill customers and pay vendors without the Super admin, but in
  dd-3.04 only sales and purchase roles give a party its customer or vendor role. `grant` sets Y on these role cells only:
  `mdm.customer.create/edit` to ACC_MGR, ACCOUNTANT, FIN_CONTROLLER, AR_EXEC; `mdm.vendor.create/edit` to ACC_MGR, ACCOUNTANT,
  FIN_CONTROLLER, TREASURY_EXEC; `ops.policy.create` (insurance on a loan given) to ACC_MGR, LOAN_OFFICER. No right, role or name
  is new. `tests/sim/finance.js` proves the only role cells differing from dd-3.04 are exactly these 18; `install.js` proves
  setupAll's role sync keeps them and gives nothing more. **RF10 (final review)** adds to ACC_MGR, ACCOUNTANT and FIN_CONTROLLER
  `mdm.item.create/edit`, `mdm.item_category.create`, `mdm.price_list_item.create/edit`, `mdm.item.floor_price.edit` and
  `mdm.party.contacts` (all kept rights): 39 grant cells in all, which `finance.js` checks exactly; `install.js` proves an Accountant
  adds a category and an item in it with a selling price, and changes a customer's phone after making it. Remove the key to go
  back to dd-3.04's holders.
- Otherwise nothing is renamed, retyped or added except `app.` captions; `finance.js` proves it against the full dictionary, and
  that `subset.py` is the shared cutter byte for byte. `DT_LEFT_OUT` (end of `Dictionary.gs`) lists the full system's other
  tables: reading one gives no rows, writing one fails (`left_out`).
- **To change it from a newer full dictionary:** copy the full system's new `tests/sim/dictionary.json` to
  `tools/dictionary/source/dd-<ver>.json`; edit `tables.txt` / `app.json` / `captions.json` if the app needs more; run
  `python ../../../../tools/apps/draw_extract.py`, then `python subset.py finance-<next>` (both in `tools/dictionary`, standard
  library only; see `../../tools/apps/README.md`). This writes `src/Dictionary.gs`, `tests/sim/dictionary.json` and `EXTRACT.md`.
  Then raise `DT.DD_VERSION` in `Util.gs` to the same string, add a `DT_MIGRATIONS` entry in `Setup.gs` (empty today) for a
  renamed or dropped column of a tab holding data, run the tests (`finance.js` first), deploy, run `setupAll()`.
- **Version:** the dictionary is `finance-1.3` (30 Dec 2026: who changed what is verified); before, `finance-1.2`. `finance-1.0` was installed as dtfinance on 12 Dec 2026 (3cb14dd); 1.1 (13 Dec 2026)
  brings the Lang 9 captions; 1.2 (13 Dec 2026) is cut from dd-3.08 and brings the dashboards (Drops 25, 25.1). setupAll copies the dictionary into the config only when this version differs from the one it recorded
  (`dtSyncDictionary_`), so every dictionary change now raises it (`subset.py finance-<next>` and `DT.DD_VERSION`, then `setupAll()`).

## Code differences from the full system
- **Files dropped (68, `git rm`):** the purchase and stores files (Purchase, Sourcing, Receiving, StockCount, Payables, VendorPortal,
  QuickBuy, Customs, Scoring, Tds, DebitNotes, LandedCost, JobWork, Freight, Stores, Batches, Storage, Counts, Picking,
  StockReports, StockAlerts, Serials, Checks, Intercompany), the sales pipeline (Crm, Pos, Billing, Returns), HR (Hr, Attendance,
  Leave, Payroll, PayInputs, Recruit, Exit, Statutory, People, Transfer, Provisions, Claims), Forex, Parts, Repair, Work,
  Production, Service, every industry file but Marketplace, Lending and Funds, BookingPortal, Booking.html, PortalApi,
  Portal.html. 62 `.gs` files and `Index.html` stay.
- **`Common.gs` (new):** what the kept code needs from dropped files: names and notices (`dtNames_`, `dtNotify_`, `notices.*`),
  `dtUsersWith_`, settings and formatting helpers, `dtApprovalSource_` with three sources (voucher, party document waiver,
  document expiry), vendor payments (`payments.*`), the payment queue and bank file with its layout, TDS (`dtTdsFor_`,
  `dtTdsCodes_`), `dtIcCo_` / `dtIcLinks_` for consolidation.
- **Rupees only:** no currency on the direct bill, receipts, payments or their PDFs. Exports keep place of supply 96 and IGST or LUT.
- **Items:** no stock, tracking, storage, quality or purchase-rate columns (not in the dictionary); the form keeps the bill side
  (rate, MRP, lowest price, units with Sell in, tax).
- **Credit notes take no goods back:** `goods_status` 'not_needed', `return_stock` false (both required by the dictionary).
- **Month locks:** areas `all`, `sales` (C3, X10) and `bank` (C5) (`PE_AREA_`, `PE_AREAS_` in `YearEnd.gs`); the page offers the same.
- **Expense-bill purchases are dated by `vendor_bill_date`, falling back to `voucher_date`** when blank: MIS purchases
  (`Mis.gs`), the audit room's related-party purchases and GST spend (`AuditRoom.gs`). The TDS limit uses the bill date.
- **Asset tags cannot be printed here** (labels left out with the stores). Asset checks › Scan a tag finds an asset by its asset
  number, its serial number or a `DT:A:<id>` tag printed elsewhere: `faScan` in `Index.html` matches the code on the page
  (there is no `scan.resolve`).
- **Where a flow stops at this app's own record:**
  1. **Credit check:** a customer's exposure counts its open receivable items, no unbilled orders (`dtCustExposure_`); over the limit the
     direct bill is refused (no order to hold).
  2. **Budgets:** "committed" is vouchers awaiting approval only (`dtBudCommitted_`), headed "Awaiting approval"; no purchase
     orders or requests.
  3. **Vendor payments:** settle expense bills; no PO advances, no supplier bills, no lab hold or quality claims on the payment
     queue; expense bills take no waiting debit notes.
  4. **Marketplace settlements** are matched by bill number only (no order's PO number).
  5. **TDS yearly limit** counts expense bills and loan interest only.
  6. **GST:** inward GST from expense bills only; no input-GST reversal for stock losses and no transfer invoices; e-invoice and
     e-way bill files without a shipping address or transporter; the imports row of GSTR-3B 4(A)(1) stays nil.
  7. **Fixed assets:** no custodian, no repairs bought as spot purchases on the asset page; capitalised from journal lines on the
     capital-goods and CWIP ledgers (no purchase orders or receipts behind them).
  8. **Year end:** no closing stock, payroll, gratuity, leave, held supplier bills or goods-received-not-billed checks; old years
     set aside without a stock ledger.
  9. **Consolidation:** no profit-in-stock elimination.
  10. **MIS:** measures of kept modules only (sales, purchases from expense bills, received, paid, income, expense, profit,
      receivable, overdue, payable); no orders, margin, stock, headcount or payroll.
  11. **Integrity check** without the stock step; reminders are bills to pay (expense bills, MSME first) and overdue customers.
  12. **Group companies:** switching and adding companies (a new one gets no main store); no group report, group balances or
      mirrored bills, notes and payments.
  13. **History** of finance records only; **Records** keeps licences only; **archive** of bills (C1) in place of orders.
  14. **Audit room** without stock or supplier-bill figures; related-party purchases from expense bills.
  15. **PDFs:** the six kinds above; the payment advice lists expense bills.
  16. **Verify:** parties, item tax and GST rates (`VERIFY_RIGHTS_`); employee bank details and tax declarations are HR's.
  17. **Departments:** name and head; the purchase request rules are not here.
- **Smaller:** `Sales.gs` keeps the direct bill, bill list and view, receipts, approvals and the credit check; `Books.gs` both
  sides (payables by `fin.payment.view`); `ItcReversal.gs` rule 37 and its interest only; `Records.gs` licences; `Industry.gs`
  the helpers MKP, LOAN and FUND use; `Admin.gs` settings groups of this app's screens and jobs, approval limits for vouchers only.
- **Pages:** `Index.html` is 805 KB against 2.1 MB, cut by `tools/apps/pagecut.js` from `tools/pages-drop.txt`; Help by
  `tools/apps/helpcut.js` from `tools/help-keep.json` and `tools/help-patch.json` (edits in three languages, idempotent; to
  reproduce: check out the root Help files into `src`, then run helpcut). No portal pages.
- `Util.gs`: client `finance`, Drive folder `DigiTrans › finance`, config `finance_config`, `DD_VERSION` `finance-1.2`, product
  name `DigiTrans Finance` (the browser tab until the company has a name).

## Install and seed
- No system exists yet. For the first one: make a Google account for it, make the folder `DigiTrans › <code>` (small letters and
  digits; **never `finance`**, the app's own default code, which `startFresh()` refuses as it refuses the demo's), put a new Apps
  Script project in it, push the built tree (below), then run `startFresh()` once from the editor: it makes config, data,
  documents, backup and `<code>_config`, sets `CLIENT_CODE`, and runs `setupAll()`. Run `setupAll()` again (each run stops near
  the 6-minute limit) until its log is empty; a second full run changes nothing. The seeded DigiTrans account `digitrans.admin`
  (temporary PIN `246810`, changed at first sign-in) is the one that switches modules.
- `Seed.gs` seeds only what these modules read, with one idempotent `dtUpgrade_` and no old migrations: `SA_SETTINGS_` (61, plus a
  `ledger.*` setting for each seeded ledger), `SA_GROUPS_` (20), `SA_LEDGERS_` (86, including 5500–5530, RF8, and the 16
  fixed-asset class ledgers), `SA_SERIES_` (19: INV, RCT, JV, PAY, CN, RV, MJ, CT, BP, BR, EB, OB, PDC, FA, LN, IV, STL, DON, VRF),
  `SA_APPROVALS_` (3: voucher with tiers L3 ₹50,000 and L2 ₹2,00,000, party document waiver, expired documents), 5 item categories (no reason codes:
  nothing here reads them),
  5 income-tax blocks and 9 asset classes, the TDS codes (393(1) rows from 1 April 2025; 5(iii) for loan interest, was 194A, from 1 April 2026 as in the full system) and the TCS scrap code. Every
  module is switched on.
- **Ledger groups are seeded only when the `mdm.ledger_group` tab is empty**; later ledgers go into groups found by name.
- **Jobs kept:** `jobDispatcher` (every 15 minutes): recovery, doc_read. `jobNightly`: recovery, year_files, gst_rates, backup,
  settings, period_end, reporting, investments, borrowings, records (licences), budgets, cheques (post-dated cheques, and the
  follow-up and credit hold, both under one `cfg.job_state` row as in the full system), itc_180, documents, lending, reminders,
  integrity, archive. `jobHourly`: all_capitals (old records of a company on all capitals, Caps.gs), approval_reminders.

## Build and deploy
- **Live: `dtfinance` @9, 2 Jan 2027**, commit aa308b6: Settings fits a phone: rows of choices and long setting names wrap (`drawSettings`; from main b110a0e). No dictionary change, no setupAll. Test `uisetfit.js`.
- **Before: `dtfinance` @8, 31 Dec 2026**, commit 6edf8bf: Home tells the DigiTrans account when a background job has stopped running (`dtJobsLate_`, `jobsLateBox`; from main 6adf46a). Dictionary `finance-1.4` (captions `app.job_*`); `setupAll()` run in its editor on 31 Dec 2026 until it changed nothing. Tests `jobslate.js`, `uijobslate.js`.
- **Before: `dtfinance` @7, 30 Dec 2026**, commit 20a4bcc: whoever added a party corrects it while Accounts has it sent back (from main 7ce4589). No dictionary change. Tests `sentback.js`, `uisentback.js`.
- **Before: `dtfinance` @6, 30 Dec 2026**, commit 15087a1: nobody verifies a party or an item's tax they changed themselves (from main b8812ac). Dictionary `finance-1.3`, cut from the full system's dd-3.12 (two columns, two captions); `setupAll()` run 30 Dec 2026, a second run changed nothing. Tests `selfverify.js`, `uiselfverify.js`.
- **Before: `dtfinance` @5, 28 Dec 2026**, commit 907437b: Modules asks for `modules.list` and `dash.defaults` together (`dashDefaultsLoad`; from the HR app), so it opens in one round. No dictionary change, no setupAll. Test `uimodules.js`.
- **Before: `dtfinance` @4, 28 Dec 2026**, commit 29e0759: PDFs in a pop-up (`viewDoc`) are drawn by the page with pdf.js (`docBox`, `docDraw`; from main b9b55fb), as Chrome blocks its own viewer in Google's sandboxed frame; never put a PDF in an iframe on the page. No dictionary change, no setupAll. Test `uipdfview.js`.
- **Before: `dtfinance` @3, 22 Dec 2026**, from merged commit c8d85d8 of `claude/dept-apps-9b4051` (main's fixes up to 44526e5, without R&D); `setupAll()` run twice in its editor on 22 Dec 2026 (the second run changed nothing). In the demo Google account, default clasp login.
- Before: `dtfinance` @2, 14 Dec 2026, from merged commit 6dc4508 of `claude/dept-apps-9b4051` (parity with main: its security, bad-input, Lang 9, jobs and screen fixes, and Drops 24.5, 25 and 25.1 with this app's dashboards); `setupAll()` run in the editor afterwards. In the demo Google account, default clasp login.
- **Parity 26 (22 Dec 2026), with main 44526e5 (from b73bdb9); built and tested, not deployed; no dictionary change (still `finance-1.2`).** Came: setupAll's marks (script properties `SETUP_STEP`, `SETUP_TRAIL`, shown by `healthCheck` with `SETUP_TABS` and `SETUP_DONE_AT`; `dtSetupMark_` in Setup.gs), `SETUP_TABS` saved every 25 tabs, the upgrade (`dtUpgrade_`) reading a tab once until it writes to it, part 5 (capital first letters of old rows) stopping once a whole pass is done (`CAPS_EXISTING` = done) and on setup's clock (main 238eb41, a846f05, 7664ef0); a column of a module switched off left out of the edit log on a save, a computed column still written (main df14e71 with aa81d0a, `modOff` in `Tx.update`); setting `text.capitals` (first | all, Settings › general, seeded `first` through `SA_SETTINGS_`): with all every typed text and code is saved and shown in capitals, old records converted by the hourly job `all_capitals`, names the app looks up compared without case (`dtNameIs_`, `dtSameText_`, `dtByNameMap_`, `dtLow_` in Util.gs, at every call site this app has), and codes on Settings, sign-in, copy and reset no longer get a capital on the page (main 824243b). Left out: the Owner's checklist rights (4a20296: no `mdm.item_checklist` here), the R&D module of Drop 26 (no general change in it), seed step 68's module switch rows (the app's `dtUpgrade_` part 2 already adds a missing catalogue module's row on; `setupmark.js` checks it), main's `uimodoff.js` and its employee-form hiding (no employee form here; `modoff.js` uses the credit limit, X10, and a bank account's computed last four digits, C5). Tests `setupmark.js`, `modoff.js`, `allcaps.js` (in `npm test`), `uiallcaps.js` (in `npm run test:ui`), `caps.js` checks the done mark.
- `node tools/build.js` (in this folder) writes `build/src` (git-ignored) from `src`: Help data packed, code and pages minified,
  names never shortened, then the checks run on the built tree (load order, Help, the same answers as `src` in English, Hindi and
  Malayalam, and three page suites: `uifinance.js`, `ui101.js`, `ui22.js`). The built tree is 2,272,193 bytes (src 3,391,334);
  the build warns above 8,500,000 and refuses above 9,500,000 bytes.
- `node tools/deploy.js <system> "<description>" [--commit <ref>] [--setup] [--dry-run] [--new]` builds the commit in a detached
  worktree of the whole repository (`../dt-build-finance-<system>` beside it), pushes `build/src` with a temporary clasp project
  file and redeploys. **Its `SYSTEMS` table holds `dtfinance` only**; any other name is refused: the demo, the test copy and ABTEC belong to the full system, `dtstores` and `dtsales` to the
  other apps. **To add one:** make its Google account folder and script project, put its Script ID in `.clasp.<name>.json` in this
  folder (keep Script IDs out of public places), add `name: { login, file, deployment }` to `SYSTEMS` (the deployment id once the
  first `clasp deploy` has made one), commit, then deploy only with the tool, never by hand (`clasp push` would send the unbuilt
  `src`). Run `setupAll()` in the editor afterwards when the dictionary changed. `DT_CLASP` and `DT_SYSTEMS` (honoured only
  together) let `tests/build/deploy.js` run the whole path with a stand-in clasp.

## Tests (run in this folder; they use the repo root's `node_modules`)
- `npm test`: the build tests (`tests/build/build.js`, `same.js`, `deploy.js`; `deploy.js` builds the committed HEAD, so commit
  first), the dictionary and cut guards (`finance.js`, `leftout.js`, `loadorder.js`, `calls.js`, `modules.js`, `install.js`,
  `pageactions.js`), the Help, caption and caps guards (`help`, `helpaudit`, `helpfull`, `helpflow`, `captions`, `caps`,
  `helpwords`), the server suites ported from the full system (`flow.js`, drop101 … drop126, drop245a, drop245, drop25a, drop25, drop25c, drop25u (setupAll on a finance-1.1 install), drop1712, drop177 (rule 37 part),
  drop178, drop1913, drop1917, drop2115, drop2116, drop2118, drop22b, drop221, drop6, `auditbreak.js`, `setupmark.js`, `modoff.js`, `allcaps.js` (parity 26); sales and purchases made
  into direct bills and expense bills with the same figures; each check of another department removed with a comment; every
  figure that changed is explained in `.superpowers/sdd/plan-finance/task-6-report.md`), `reports.js` (15.01–15.10 by hand and
  refusals), the Excel templates (`imports.js`, `xlsxfile.js`) and the PDF run (`pdfall.js` over drop6, drop22b, drop104, drop105,
  drop106). drop2115, drop2116 and drop2118 need Playwright.
- `npm run test:ui`: the page suites in Playwright against the simulator (`uifinance.js`, ui101 … ui126, ui1712, ui22,
  `uireports.js`, ui245, ui25); each exits 1 on a failed check. Screenshots are written next to the tests (or to `SHOTS`) and git-ignored.
- `xlsxfile.js` and `uireports.js` need `XLSX_LIB` pointing at an `xlsx@0.18.5` package (the sibling
  `digitrans-purchase/node_modules/xlsx` has it); without it `xlsxfile.js` prints SKIPPED and passes, `uireports.js` looks for the
  sibling itself and fails when it is missing.
- Crawls, run by hand over the app's own data sets `findata.js` and `findata2.js`: `opencrawl.js findata.js --fail` (every tile
  opens in one round), `gatecrawl.js pass2 findata.js` (no save button active before a change), `buttoncrawl.js findata.js
  findata2.js` (every button as the DigiTrans account and every role; 0 refusals at the end of Task 5).
- Root `src/`, `tests/` and `tools/` (other than `tools/apps/`) are the full system's; do not change them from here.

## Known, for Amplify and the CA
- **The CA should check the GST and TDS reports and returns** before the first real filing: 15.04 (the full system's GSTR-1 rules,
  including a credit note on nil-rated lines as a minus row in table 8), 15.05, GSTR-3B from expense bills, rule 37 interest,
  10.24 and the TDS returns; the portal files are untried on the portals, as in the full system.
- **The `grant` (RF7, RF10)** gives Accounts roles customer and vendor creation, insurance policies on loans given, and items,
  categories, selling and lowest prices and party phones; Amplify may want other roles or none. Kinds of business
  (`mdm.business_category.create`) stay with the Super admins and the Sales manager, as in dd-3.04.
- **Users and Access still list the system roles of departments left out** (SALES_*, STORE_*, PURCHASE_EXEC, HR_*, LAB,
  PROD_SUP and others of dd-3.04; RF12): system roles cannot be switched off, so they can be given, though their screens are not here.
- **Voucher reversals** follow the full system's fix 5c80b9d (ported in the final review): `vouchers.reverse` sets
  `reversed_voucher_id` on the original inside the lock, so it is not reversed twice and the Reverse button hides; cancelling the
  reversing draft clears the mark (drop101's four checks).
- **No opening-stock path:** a client whose books carry stock enters it as an opening on a general ledger.
- **15.10** shows paid and due as of today; **15.07** is limited to holders of `fin.depreciation_run.view` (RF9).
- The Hindi and Malayalam captions and Help drafts need a native speaker's check, as in the full system.
- Nothing has run on real Google yet: the first install should be tried on a blank account.
