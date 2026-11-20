# DigiTrans Purchase Management System (hand-off for Claude Code)

The purchase module of DigiTrans, built as an independent system that can later grow back into the whole DigiTrans
product. It was extracted on 20 Nov 2026 from the full system (`../digitrans-app`, dictionary dd-1.20, Drop 8.5) and
keeps its architecture: Google Sheets as storage, Apps Script as the application layer, icon-first pages in English,
Hindi and Malayalam. **Read `../digitrans-app/CLAUDE.md` for the rules**; they all apply here. This file only says
what is different.

## What is in it
- **Purchase:** requests, quotes and RFQs, purchase orders on every track, rate contracts, the vendor lifecycle, gate
  entry, goods received, receiving checklists, inspection, lab sampling, quality claims, return notes, supplier bills
  with the three-way match, disputes, debit notes, landed cost, freight paid on arrival, TDS on vendor bills, vendor
  payments and the payment queue, job work, store issues, stock alerts, the day-end stock count, vendor scores, and the
  purchase registers 10.01–10.28 and 12.01.
- **What purchase reads:** sign-in, users, roles and rights, per-person access, settings, module switches, number series,
  approvals and limits, notices, checklists, the edit log, archive, nightly jobs, Excel import; company, branches,
  departments, locations, parties (vendor role), contacts, party documents, items, categories, units, HSN/SAC and GST rates.
- **What purchase writes for the books:** the stock ledger and balance, journals with their tax lines, payable open items,
  allocations and vendor payments (as real tables, so finance can later read them unchanged).

`EXTRACT.md` is the reviewed table-and-column list: 104 of the 167 tables of dd-1.20, 2,025 columns, 29 columns dropped.

## The dictionary is a strict subset of dd-1.20
- `tools/dictionary/source/dd-1.20.json` is the full dictionary as `export_gs.py` wrote it in the full system.
  `tools/dictionary/source/extract.json` lists the tables and columns kept.
- `npm run dictionary` (`python subset.py pms-1.0`, standard library only) writes `src/Dictionary.gs` and
  `tests/sim/dictionary.json`: the kept tables and columns, their rights, the 35 roles (18 system roles and the job roles
  of the purchase modules), the ten modules (CORE, C1, C2, C4, C5, C12, X1, X9, QC, JOB) and their captions. Every
  name is exactly as in the full dictionary; nothing is renamed or added. `tests/sim/pms.js` proves it.
- `DT_DICTIONARY.leftOut` lists the full system's other tables. `Store.all` / `find` / `get` of one of them gives no rows
  (shared code such as the party screen still asks for customers); writing one fails; any other unknown table is still an
  error. Writes by the save path use each tab's own header row, so a field of a dropped column is simply not stored.
- **To change the dictionary:** change it in the full system first (`spec_tables.py`, `wb.py`, `export_gs.py`), copy its
  `tests/sim/dictionary.json` here as `tools/dictionary/source/dd-<ver>.json`, add any new purchase table or column to
  `extract.json`, run `python subset.py pms-<next> source/dd-<ver>.json`, raise `DT.DD_VERSION`, push, run `setupAll()`.
- **To grow back:** add the next module's tables (and the columns dropped from shared tables) to `extract.json` and its
  modules to `MODULES` in `subset.py`, bring back its code files from the full system, and its blocks in `Index.html`.
  Data already in the sheets carries over, because names never changed.

## Code differences from the full system
- Files dropped: `Sales.gs`, `CreditNotes.gs`, `Receivables.gs`, `Returns.gs`, `Refunds.gs`, `Hr.gs`, `Attendance.gs`,
  `Leave.gs`, `Payroll.gs`, `PayInputs.gs`, `Recruit.gs`, `PortalApi.gs`, `Portal.html`, `Exit.gs`, `Statutory.gs`, `Repair.gs`.
- `src/Common.gs` (new): the shared lookups and the approvals engine moved from `Sales.gs` without the sales-order branches;
  every approval goes through `dtApprovalSource_`.
- `Util.gs`: client `pms`, Drive folder `DigiTrans › purchase`, config `pms_config`, `DD_VERSION` `pms-1.0`.
- `Setup.gs`: a fresh install makes its folders (config, data, documents, backup) and `pms_config` itself; no repair step;
  no sales or HR nightly steps. `Seed.gs`: no sales or HR seed rows; upgrade steps 5, 10, 16 and 21–28 (sales, HR) are out;
  the upgrade helpers skip tables that are not here and settings of modules that are not here. All ten modules start on.
- Sign-in by mobile number, email or login (not by employee ID: employees come with HR).
- `Api.gs`: purchase, stores, accounts, quality, masters, reports and admin tiles only. `Masters.gs`: vendors only (the
  customer role and price lists are off). `Archive.gs`: settled dues, approvals and notices, sign-ins; parties and items.
  `Checks.gs`: receiving, lab, job work and document events. `Registers.gs`: no sales or related-party registers.
  `Import.gs`: eight kinds (vendors, items, categories, locations, branches, opening stock, opening dues to vendors, checklists).
  `Help.gs`: purchase topics; flowcharts overview, request to pay, receiving and quality, parties, stock, approvals.
- `Index.html`: the sales, sales returns, refunds, group companies and HR screens are out; the item form has no selling
  price, MRP or lowest price; the Company page has no export LUT choice; Parties lists vendors.

## Deployment
- Google account: consult.amplify.demo@gmail.com. Script project **DigiTrans Purchase** (Script ID in `.clasp.json`).
- Push with `clasp push`, then run `setupAll()` once from the editor: it creates `DigiTrans › purchase` with `pms_config`
  and the data files `pms_mdm`, `pms_purchase`, `pms_purchase_<FY>`, `pms_fin`, `pms_fin_<FY>`, `pms_wf`, `pms_wf_<FY>`,
  seeds the starter data and the triggers. A second run changes nothing.
- Seeded DigiTrans Super admin: login `digitrans.admin`, temporary PIN `246810`, changed at first sign-in.

## Tests
`npm test` (Node simulator, fresh install each time): `pms` (the subset), `help`, `drop5`, `drop51`, `drop52`, `drop53`,
`drop61`, `drop7`, `drop71`, `drop72` — 542 checks. The full system's purchase suites were adapted where they used
customers, sales users or the full module catalogue (`lib.js` skips switching a module that is missing or already as asked).

`npm run test:ui` drives the real page in Chromium (Playwright, a development dependency) against the simulator: `ui3`, `ui41`,
`ui42`, `ui5`, `ui51`, `ui52`, `ui53`, `ui7` (Excel import with `xlsx@0.18.5`), `ui71`, `ui72`, `ui823`, `uihelp`, `uigate`,
`accesscrawl` and `gatecrawl` (the change-gate audit; it now finds the page's saving functions in `Index.html` itself). They were
adapted the same way (vendors instead of customers, purchase screens instead of sales ones, purchase modules and roles). Set
`SHOTS` to a folder to keep their screenshots and page files out of `tests/sim` (git ignores them there anyway).
Porting them found two faults, both fixed: the page's start-up call had gone with the HR block of `Index.html` (the page
stayed blank), and lists with "Include archived" ticked asked the archive for left-out tables (`Store.leftOut`).
The full system's own `ui53` waits for a "Work it out" button whose caption is now "Preview"; the purchase copy clicks it by
its action instead.
