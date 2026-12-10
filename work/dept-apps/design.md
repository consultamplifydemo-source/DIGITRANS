# Department apps: design

Status: questions answered by Amplify Consulting, 11 Dec 2026; for approval. Branch `claude/dept-apps-9b4051`.

## 1. What and why

Amplify asked (11 Dec 2026): make each DigiTrans department an independent app, on the same Google Sheets structure, with HTML pages served by Google Apps Script. Derive the apps from today's code, but do not merge the departments. Give each department its own reports that can be exported to Excel. Carry over all the common admin features and visibility settings. When a customer buys a department on its own, they get that app, copied for them.

**Why (Amplify, 11 Dec 2026): to sell a department on its own.** A customer who buys Sales gets a Sales app, set up in its own Google account. They do not get the full DigiTrans with the other departments switched off.

**Approach chosen by Amplify (11 Dec 2026): B, a separate copy of the code for each department.** Two other approaches were considered and not taken (section 4).

## 2. Goals, non-goals, anti-goals

**Goals**
- Six apps, one per department: Finance, Sales, Purchase & Stores, Operations, HR, Workflow (section 5).
- Each app runs alone. It has its own Apps Script project, its own config file and its own data files in the customer's Google account, made with `startFresh()`, and it can be copied per customer.
- **The same Google Sheets structure.** Each app's dictionary is a strict subset of the full dictionary (dd-3.04 at the time of the cut). Every table and column name stays exactly as it is in the full system. Nothing is renamed or added (*call, plan:* except captions for the app's new reports, under the key group `app.`, which hold no data), so an app's data can later be moved into the full system or another app unchanged.
- **All common admin features**, the same as the full system:
  - sign-in by mobile number, e-mail or login with a PIN or password, the optional TOTP step, and the lock-out;
  - users, roles (system roles plus the job roles of the app's modules), access per person (module and feature overrides), settings (the groups of the app's modules), approval limits;
  - company, branches, departments, logo, colours, browser tab name and icon;
  - document numbers, archive, the edit log with its hash chain, notices, approvals, Excel import (the kinds the app uses), group companies;
  - the Modules page: DigiTrans switches the app's own modules; the client sees them read-only;
  - Help in English, Hindi and Malayalam for the app's own topics, with its flowcharts and glossary terms;
  - `startFresh()`, Copy this system, Reset, `healthCheck()`, `whereAmI()`;
  - the DigiTrans account hidden from the client (rule 6).
- **Reports in every app:** a Reports tile that lists the department's registers. Each register has filters, totals, a Print view and the one Download menu (Excel built in the browser, CSV, PDF), as in Drop 22. Departments with few registers today get new ones (section 7).
- Each app has its own tests, built from the full system's tests for its modules, and its own build and deploy (`tools/build.js`, `tools/deploy.js`).

**Non-goals**
- No link between two apps of the same customer. A customer who buys Sales and Purchase as two apps has two sets of parties and items. Moving them onto the full system is a separate task, which the shared structure makes possible.
- No change to the full system in `src/`. Amplify, 11 Dec 2026: "This build has nothing to do with the original effort that built the DigiTrans system. The development, testing, and commissioning of the DigiTrans system will continue without any changes in the plan." The department apps are a separate line of work; Drops 24.5, 25 and later go on as planned.
- No merge back into one code base. That would be approach A, which was not chosen.
- No changes to `../digitrans-purchase` (the Purchase system cut on 20 Nov 2026 from dd-1.20). It is left as it is; Purchase & Stores is cut fresh from today's code.
- No deployment to the demo, ABTEC or the test copy, and no push or merge, without Amplify's yes.

**Anti-goals** (failures even if everything runs)
- An app that renames, retypes or adds a table or column of the full dictionary. Its data could then no longer move.
- An app that loses an admin feature the full system has, or shows a raw code, or shows a caption in English only.
- An app that shows another department's screens, tiles or settings, or contains its code.
- A screen in an app that calls a function the app no longer has. This shows as a blank page or "is not defined" on Google.

## 3. Constraints
- Every CLAUDE.md rule except rule 1 still applies inside each app: the dictionary is the schema, one write path (`Tx.run`), values only in data tabs, the app's own sign-in, the two Super admins, the free-account quotas, icon-first pages in three languages, parties rather than customers and vendors, tax through `Tax.forItem`, and archiving.
- **Rule 1 "One product" is set aside for these apps by Amplify's decision of 11 Dec 2026.** It still holds for the full system.
- Google's project limit is about 10 MB, and each app's build must stay under the build's warning at 8.5 MB. Each app is much smaller than the full system, which is 6.1 MB built.
- Apps Script loads the files in name order. Each app keeps the load-order test (`tests/sim/loadorder.js`).
- Departments call into each other today. From the main files (`Sales.gs` with its group, `Purchase.gs` with its group, HR, Finance), Sales calls 17 functions in other departments' files, Purchase 21, HR 10 and Finance 33. Shared helpers such as the approvals engine and `dtNames_` sit in department files. Each copy must move what it needs into its own common file, as the Purchase cut did (`Common.gs`).

## 4. Approaches considered

| | A: one source, a build per department | B: a separate copy per department (chosen) | C: Drop 22 products only |
|---|---|---|---|
| Sell one department alone | yes, only its code | yes, only its code | yes, but the whole code is delivered |
| Size per project | small | small | 6.1 MB and growing |
| Fixes and new features | once, reach every app | once per copy | once |
| Rule 1 | kept | set aside | kept |
| Second department for a customer | a bigger build on the same sheets | two apps side by side, or a move | switch a part on |
| Set-up work | largest | about a day of agent work per app | smallest |
| Upkeep | least | most: six code bases | least |

Amplify chose B on 11 Dec 2026, after seeing this table and the recommendation of A. The cost Amplify accepts: every fix or new feature in the full system is carried into each copy by hand, when Amplify asks for it.

## 5. The six apps

Modules go by their owning department in the dictionary (`module.owner_dept`), with four calls of mine, marked *call*. CORE and C12 (administration) are in every app.

| App | Code | Modules | Notes |
|---|---|---|---|
| Purchase & Stores | `pstores` | C4, X1, X9, JOB, SER, EXP, WMS, QC, with C1, C2, C5 underneath for the books | *call:* QC (owned by Operations) comes in for receiving inspection and the lab. *Call (plan, 11 Dec 2026):* EXIM is left out, because in the dictionary it depends on C3 (Sales); import orders and the bill of entry stay in the full system. C1, C2 and C5 are kept as the Purchase cut kept them (C5 depends on C1), with only vendor statements, bank accounts and GST rates on screen. Requests to pay, receiving, quality, bills and payments to vendors, stores (places, batches, counts, picking, labels), the stock reports. Like the Purchase cut, but from today's code. |
| Sales | `sales` | C3, C9, X4, X6, X10, POS, ECM, DMS, COM, SUB, LOY, FRN, PRP | *call:* X10 (credit, owned by Finance) comes in, since credit limits are checked on orders. Leads, quotations, orders, deliveries, bills, receipts, credit notes, counter sale, commission, plus stock on hand (Add stock, the stock list, as Drop 22's Sales product). |
| Finance | `finance` | C1, C2, C5, C6, C10, X2, X7, LIC, MKP, LOAN, FUND, EXIM | *call:* C10 (MIS) and X7 (budgets), owned by Management, come here. The chart of accounts, vouchers, expense bills, books, statements, GST and TDS returns, banking, fixed assets, period end, audit, budgets, loans, investments, foreign currency, consolidation. As Drop 22's Accounts product: the direct bill to customers, expense bills and payments. *Call:* no supplier bills, since in today's code a supplier bill needs a purchase order and a receipt; a vendor's bill is entered as an expense bill. |
| Operations | `ops` | X3, PRD, BAT, MRP, SVC, WAR, RNT, PRJ, TMS, TKT, FLD, FLT, KOT, RES, APT, PAT, ENR, EVT, WST, CRP, CTR | Production, planning, service, projects and every industry module, plus stock on hand, and its own order, bill and receipt (Q1). |
| HR | `hr` | C7, C8, PRF, TRN, WFP, FBK | Employees, org chart, attendance, leave, payroll, recruitment, exit, statutory returns, reviews, training, workforce, feedback. |
| Workflow | `work` | X5, X8, C11 | *call:* the `wf` work that is not tied to a department: tasks and projects, messages and announcements, documents (C11), plus approvals, notices and checklists, which every app has anyway. |

Each app's dictionary keeps:
- the tables of its modules, plus CORE and C12;
- every table its kept code reads or writes, found as the Purchase cut found them: by reading the code, then proved by the tests;
- the books tables (journals, tax lines, open items, allocations) wherever the app posts. Departments that post journals (Sales bills, HR payroll, Purchase bills, Operations production) keep posting them as real tables, as the Purchase cut did, so Finance can later read them unchanged.

*Calls* on what the apps share:
- **Books underneath.** Every app that posts keeps what it needs to run: bank and cash accounts, the ledger settings, GST rates and TDS codes, opening dues of its own side, and Statements and ageing for its own side (customers in Sales, vendors in Purchase & Stores). The chart of accounts, vouchers and the period end stay in Finance. See Q2 on GST returns.
- **Parties and items** are in Sales, Purchase & Stores, Finance and Operations. HR and Workflow keep neither: HR has employees, and Workflow's tasks and messages link only to the records that app has (projects, tasks, documents, announcements). The links to orders and bills in `WK_RECORDS_` go.

Columns that point to a table left out, or that belong to a module left out, are dropped and listed in the app's `EXTRACT.md`.

## 6. How a copy is made (the cut)

The Purchase cut of 20 Nov 2026 is the method. For each app:

1. **Layout in this repo:** `apps/<code>/` with its own `src/`, `tests/`, `tools/` (`build.js`, `deploy.js` and `dictionary/subset.py` with `source/dd-3.04.json` and `source/extract.json`), `package.json`, `CLAUDE.md` (what differs from the full system) and `EXTRACT.md` (the reviewed table and column list). *Call:* the apps live here, not in sibling repos, so they sit on this branch. They can be moved into repos of their own later without change.
2. **Dictionary:** `subset.py` writes the app's `src/Dictionary.gs` and `tests/sim/dictionary.json` from the full dictionary and `extract.json`: the kept tables, columns, rights, roles, modules and captions. `DT_DICTIONARY.leftOut` lists the tables left out; reading one gives no rows and writing one fails (as in the Purchase system). The version is `<code>-1.0`.
3. **Code:** copy `src/`, drop the files of the departments left out, move the shared helpers they held into `src/Common.gs`, and take out the branches that only serve other departments. Drop `Parts.gs`: the app is its own product, and the Products card on Modules goes. `Util.gs` gets the app's code, folder `DigiTrans › <code>`, config `<code>_config` and its `DD_VERSION`. `Setup.gs` and `Seed.gs` keep only the app's seed rows, upgrade steps and nightly steps.
4. **Pages:** `Index.html` loses the blocks of the departments left out (tiles, pages, forms). `TILES` in `Api.gs` keeps the app's own tiles and the admin and report tiles.
5. **Help:** `HelpData.gs`, `HelpHi.gs`, `HelpMl.gs` and the glossary keep the app's topics, flowcharts and terms. Help guards (`help.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js`, `captions.js`) run on the app.
6. **Tests:** the full system's suites for the app's modules, adapted where they used another department, as the Purchase cut did. Plus a subset test (`<code>.js`: names match the full dictionary, nothing renamed or added), the load-order test, the build tests, a fresh install run twice, and a cross-call check: every function a kept file or page calls is defined in the app (a new test, `tests/sim/calls.js`).
7. **Deploy:** `tools/deploy.js` in each app knows only that app's systems; none is set up yet. *Call:* each app is proved first on a test copy that Amplify creates and approves (`DigiTrans/test-<code>`), never on the demo, ABTEC or the test copy.

## 7. Reports per app

Each app gets a Reports tile (Registers, renamed in the app as Reports) listing only its department's reports. Every report:
- takes filters (period, party, item, place, department, status, as it fits);
- shows totals;
- has Print and the one Download menu: Excel built in the browser (typed cells, codes shown through `opt()` as words), CSV, and PDF up to 2,000 rows, as Drop 22 did;
- needs a right (an entry's permission, as `dtRegAllowed_` does today);
- has its captions in three languages and a Help entry.

Proposed reports (*call*, for Amplify to check while reading). Existing ones keep their numbers; new ones take a new series per app.

| App | Existing | New |
|---|---|---|
| Purchase & Stores | 10.01–10.29, 12.01, 13.01–13.10 | 10.30 input GST by bill (Q2) |
| Sales | 11.01–11.05, 12.02 | 14.11 output GST by bill (Q2), 14.01 order register, 14.02 sales register (bills), 14.03 receipts, 14.04 sales by customer, 14.05 sales by item, 14.06 customer dues by age, 14.07 quotations and conversion, 14.08 leads by stage and source, 14.09 deliveries pending, 14.10 counter sales by day and way paid |
| Finance | 10.13 audit trail, 10.24 TDS, 11.02, 11.03; finals, books, statements, GST and TDS screens already download | 15.01 day book, 15.02 voucher register, 15.03 receipts and payments, 15.04 output GST by bill, 15.05 input GST by bill, 15.06 receivables and payables by age, 15.07 fixed asset register, 15.08 budget and actual, 15.09 bank reconciliation status, 15.10 expense claims |
| HR | attendance register (`att.register`) | 16.01 employee list, 16.02 joiners and leavers, 16.03 headcount by department and designation, 16.04 attendance summary, 16.05 leave taken and balances, 16.06 payroll register, 16.07 PF, ESI, PT and TDS by month, 16.08 overtime, 16.09 loans and advances, 16.10 recruitment funnel |
| Operations | none | 17.01 work orders, 17.02 material given and used, 17.03 output and yield, 17.04 service jobs, 17.05 tickets against the agreed times, 17.06 timesheets by project and person, 17.07 project billing, 17.08 bookings and appointments, 17.09 the active industry modules' own lists |
| Workflow | 12.01 checks done | 18.01 tasks by person and due date, 18.02 overdue tasks, 18.03 approvals: waiting and time taken, 18.04 documents and licences expiring, 18.05 announcements read |

Each new report is tested with figures worked out by hand, and its Excel file is read back with SheetJS (as `xlsxfile.js` does).

## 8. Order of work

The apps are independent. *Call:* build one app at a time and ask Amplify after each:
1. Purchase & Stores (the Purchase cut is the model). ABTEC stays on the full system: it is not moved to this app.
2. Sales;
3. Finance;
4. HR;
5. Operations;
6. Workflow.

Each stage ends with its app built and its section 7 reports done (the list as Amplify approves it with this design), its tests and report tests passing in the simulator, a build under 8.5 MB, and a report to Amplify. Nothing is deployed until Amplify says yes. *Call:* a stage is accepted on the simulator. A test copy is used when Amplify has set one up for that app (a Script ID, a clasp login and an OAuth client, as `.clasp.test.json` has today), and is not needed to finish a stage.

## 9. Left to the builder
- Exactly which tables and columns each app keeps, found from the code and proved by the tests, then written into the app's `EXTRACT.md`.
- Which branches of shared files serve only other departments, and how to cut them.
- Which full-system tests carry over and how they are adapted.
- Each report's columns and filters, within section 7.
- Where Help topics, flowcharts and terms that span departments are trimmed.

## 10. Questions for Amplify
**Q1. Operations: how is its work billed without the Sales app?** Most Operations modules end in a sales order today: service jobs, project and agreement billing, rentals, bookings, appointments, kitchen orders. MRP makes purchase requests, events make purchase orders. Proposed: Operations carries its own order, bill and receipt (the Sales engine, without leads, quotations, commission, counter sale or credit groups), and MRP and events stop at a list to buy, downloadable to Excel. **Decided by Amplify, 11 Dec 2026: as proposed.**

**Q2. Does a Sales or Purchase & Stores app on its own file GST?** Proposed: no GST return screens outside Finance; Sales gets 14.11 output GST by bill and Purchase & Stores 10.30 input GST by bill, in the GSTR-1 and GSTR-3B layout, as Excel for the customer's accountant. **Decided by Amplify, 11 Dec 2026: as proposed.**
