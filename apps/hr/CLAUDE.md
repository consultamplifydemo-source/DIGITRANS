# DigiTrans HR app, `hr` (hand-off for Claude Code)

A separate copy of the DigiTrans full system, cut down to one department: people and HR, on Google Sheets (storage) and Google
Apps Script (application layer), icon-first pages in English, Hindi and Malayalam. Built on 12 Dec 2026 in the worktree branch
`claude/dept-apps-9b4051` (plan `work/dept-apps/plan-hr.md`, design `work/dept-apps/design.md`, ledger
`.superpowers/sdd/plan-hr/progress.md`), the fourth app after Purchase & Stores (`../pstores`), Sales (`../sales`) and Finance
(`../finance`), which it follows.
**Read `../../CLAUDE.md` (the full system's) for the rules.** All of them apply here except the change below. This file says only
what is different.

## Rule 1 is set aside for these apps (Amplify, 11 Dec 2026)
The full system's rule 1 is "one product: no code per business profile". For the department apps Amplify decided otherwise:
each is its own copy of the code with its own dictionary. Every other rule stands: the dictionary is the schema, one write path
(`Tx.run`), values only in data tabs, DigiTrans's own sign-in, the two Super admins, free-account quotas, icon-first UI,
codes shown through `opt()`, the DigiTrans account shown as System, sealed fields (Aadhaar, PAN, date of birth, bank account,
salary components and bands) kept sealed, archive, deploy only through the tool. Changing the full system's `src/` from here, or
this copy's code from the full system, is a manual port: nothing is shared by a build step.

## Calls made in this plan (for Amplify to check)
1. **Books underneath are C1, C2 and C5, as modules.** Payroll, claims, provisions and transfers post journals and C5 holds the
   bank accounts wages are paid from. Only the books tables the kept code reads or writes are here: `fin.journal_entry`,
   `fin.journal_line`, `mdm.ledger_group`, `mdm.ledger`, `mdm.fiscal_year`, `fin.period_lock` (checked by `Ledger.checkOpen`; there
   is no screen to lock a month here) and `mdm.bank_account`. No chart of accounts, vouchers, books, tax lines, open items, cost
   centres or period-end screens. The job roles of C1, C2 and C5 (FIN_CONTROLLER, TAX_EXEC, TREASURY_EXEC) come in, switched off.
2. **Expense claims are in** (`Claims.gs`, `fin.expense_claim(_line)`; Finance left them out for HR, its RF2). Repaid by bank
   (Dr 2470 / Cr bank) or with salary (into the payslip). Ledgers 2470 and 5500–5530, series ECL and the four `claim.*` settings are
   seeded with the full system's step 41 values; the local-purchase kind posts to 5310 (seeded, below).
3. **No `grant`.** Every right and role cell is as in dd-3.04: payroll's approve and post, claims' approve and pay, loans' pay,
   statutory export and filing are Accounts' rights (ACC_MGR, ACCOUNTANT, FIN_CONTROLLER); the Owner holds payroll's approve,
   authorise and post. `install.js` proves a payroll run to pay dues, a loan to its first recovery, a statutory filing and a claim
   to repayment complete with only an HR Manager, an Owner and an Accounts Manager, never the Super admin. An HR-only company gives
   its accountant the Accounts Manager or Accountant role.
4. **Staff provisions are in** (`Provisions.gs`: gratuity and leave encashment, `fin.provision_run`). There is no Month and year end
   page, so they are a **Staff provisions** tab on the Payroll tile. Their rights are dd-3.04's `fin.stock_nrv.view/create/post`
   (kept through `keep_perms`; the table `fin.stock_nrv` is not kept). Ruling from Task 6: the Payroll tile and `pay.home` also open
   for holders of those rights alone (cashier, auditors, branch manager), and runs are listed only under `hr.payroll_run.view`
   (`apiPayHome_` in `Payroll.gs`; `can.provisions` shows the tab; the tile's `any` lists the same three rights `pay.home` accepts). The year-end checks `c_gratuity` / `c_leave` went with the
   period end.
5. **Awards are paid with the salary only.** The bank way (a draft payment voucher) is refused: "In this app a cash award is paid
   with the salary" (`People.gs`, `payHow` bank). Winners are told through notices (no announcements, X8 is Workflow's).
6. **Staff transfers between group companies stay** (`Transfer.gs`): journals to 1470, 2450, 2460 (seeded). Settling those amounts
   between the companies (Group balances, `ic.settle`) and the group report are Finance's: the amounts stop on those ledgers.
7. **Employee documents keep `hr.document`** (module C11) through `keep_columns` and `keep_perms` (`hr.document.view/create/edit`).
8. **Stops at its own record** (list under Code differences).
9. **No parties, no items.** Masters, Docs, DocExpiry, Documents and the party half of Verify are gone. Verify keeps Employee bank
   details and Tax declarations (`VERIFY_RIGHTS_` in `Verify.gs`). Phones and countries (`dtIntlPhone_`, `dtCountries_`) are in
   `Common.gs`. Payslips, offer letters and exit letters keep their own HTML.
10. **Portals: candidate and outside interviewer only.** `doGet` (`Api.gs`) serves `Portal.html` for `?c=` and `?x=`; any other
    portal kind (`?v=`, `?vr=`, `?book=`, `?bs=`) gets the small page's own "link not valid" message, never a sign-in or a blank page.
11. **Bank and cash accounts on Salary set-up** (`banks.list`, `banks.save` in `Common.gs`; no bank file layout, no Printed on bills
    box). Paying wages, the bank file and pay dues need a bank account and there is no chart of accounts screen. **The balance shown
    is only what this app paid out** (RH2): money coming in is recorded in Finance or the full system, so an account here usually
    stands below nil, and nothing warns or stops a payment for it.
12. **Reports** 16.01–16.10, the attendance register and 10.13 (below). New captions only under `app.`.
13. **Ported tests:** 31 server suites and 16 page suites of the full system (Tests below); drop863–866 (group trading) and drop1978
    (vendor portal) are left out. ui81 and ui82, which fail in the full system, pass here.

### Rulings and findings during the build (ledger `.superpowers/sdd/plan-hr/progress.md`)
- **RH1 (superseded by RH3): Approvals list only what HR can decide.** It left out a request whose document this app does not keep.
- **RH2 (final review): no bank-limit check.** HR records no money coming in (no receipts, vouchers or opening balances), so the
  full system's check in `Ledger.post` (`dtBankLimitCheck_`, setting `bank.overdraw`, Drop 19.13) warned "goes below nil" on every wage
  payment, loan payout, claim repayment and dues payment, and `block` would have refused them all. The call and the function are gone,
  `bank.overdraw` is neither seeded nor on Settings; `install.js` proves the loan payout, wages, PF, ESI and PT dues and a claim
  repayment give no note. Help (Salary set-up › Bank and cash accounts, three languages) says the balance is only what this app paid out.
- **RH3 (final review): no Approvals.** HR raises no approval request (its requests go by their own stages on their own screens), so the
  list could only be empty: the `approve` tile, `approvals.list` / `approvals.decide`, `apiApprovals_`, `apiApprovalDecide_`,
  `dtApprovalSource_`, the Approvals page (`pages-drop.txt`), Home's Waiting for you banner, the hourly job (`jobHourly`,
  `dtApprovalReminders_`, its trigger) and the settings `approvals.remind_hours` / `escalate_hours` are gone; `me.waiting` is always 0.
  The Help topic `approve` and its How do I… went with the tile (helpcut); the Approvals flowchart stays, describing the stages, its
  Decision box now opening Team attendance. A request row another app left (hrdata2 writes one) breaks nothing; exit clearance still
  lists any approval step waiting for the person (none in an independent install).
- **RH4 (final review): a provision run's lines are masked in the edit log.** `fin.provision_run.lines` holds per-person wages and
  amounts; `Tx._loggable` (`Core.gs`) writes `***` for it, as the full system masks message text, so holders of `wf.audit_log.view`
  without a pay right (STAT_AUDITOR, INT_AUDITOR) cannot read them through the edit log, History or 10.13 (test `drop177b.js`).
- **Staff provisions** open to `fin.stock_nrv.*` holders, runs only under `hr.payroll_run.view` (call 4).
- **Awards with the salary only** (call 5). drop207's figures changed accordingly: Babu's ₹1,500 spot award is on his payslip
  (gross ₹17,500), and the payroll journal debits Staff awards ₹3,500.
- **Ledger 5310 Consumables and stationery is seeded** (Task 4 fix round): `CLAIM_KINDS_` sends a local-purchase claim line there;
  seeded with the full system's step 18 values (Indirect expenses, general, vouchers allowed, no Schedule III line of its own).
- **16.08 shows the rate and amount only with a pay right** (`hr.payroll_run.view` or `hr.salary_structure.view`); others (the HR
  executive) get date, code, name, department, hours, status and paid in, on screen, Excel, CSV and PDF; salaries are not even read.
- **16.03 says Vacant today** (people as on the date, vacancies as they stand today); **16.01 says Line manager today**; **16.04**
  notes that people who have left since are not listed (as on Team attendance); **16.09**'s note says waivers and the status are as
  they stand today.

## What is in it
- **Modules (11, all on at install; only DigiTrans switches them):** CORE, C1, C2, C5, C7 (people, attendance, leave, recruitment,
  exits), C8 (payroll, statutory), C12, PRF (reviews and awards), TRN (training), WFP (workforce plan), FBK (feedback and surveys).
  PRF, TRN, WFP and FBK depend on C7, which is kept; `app.json` has no `depends_ok`. `dtDependsOn_` counts only dependencies this
  app has (test `modules.js`).
- **People:** employees (with documents, nominees, assets issued, bank check, sign-in given or linked), org chart, designations and
  job descriptions with KRAs, positions, work sites, profile changes, My profile; attendance (punch with photo and place, requests,
  roster, register), leave (types, balances, requests, encashment), recruitment (requisitions with the hiring route, candidates,
  interviews, outside interviewers, offers, onboarding, the candidate and outside links), exits and full-and-final settlements,
  staff transfers between group companies; reviews and awards, training, workforce plans, feedback and surveys.
- **Pay:** salary components and statutory rates, salaries, payroll (calculate, approve, authorise, post, bank file, mark paid, pay
  dues; full-and-final and bonus runs), overtime, loans and advances, canteen and facilities, suspension, tax declarations with
  surcharge and relief for arrears, payslips and My pay, statutory returns (PF ECR, ESI, PT, TDS, Form 130 statement, bonus), staff
  provisions, expense claims.
- **Admin:** company, settings (HR's groups only), departments (name and head), users and access, job roles, document numbers,
  archive, modules (read-only for the client), edit log and History, Verify, Excel import (five kinds: branches, designations, work
  sites, positions, employees), group companies (switching, adding a company, staff transfers), copy and reset (DigiTrans only),
  Help in three languages (44 topics, 11 flowcharts: overview, people, attendance, leave, payroll, recruitment, approvals, exit,
  setup, mywork, develop; 23 How do I…; a glossary of 27 terms). No Approvals screen (RH3).
- **Tiles (`TILES` in `Api.gs`):** registers (Reports), company, settings, departments, numbers, archive, users,
  job_roles, switches, edit_log, imports, verify_parties (Verify), employees, org_chart, work_sites, profile_changes, my_profile,
  my_attendance, my_leave, team_attendance, my_pay, payroll, overtime, pay_setup, recruitment, exits, my_exit, statutory,
  att_setup, group_entities, copy_system, reset_system, training, workforce, feedback, reviews, exp_claims.
- **Not here:** parties, items, stock, sales, purchase, accounts screens (chart, vouchers, books, GST, TDS returns, month end),
  budgets and cost centres, announcements and messages, tasks, documents and licences (C11's own screens), the group report and
  group balances, the vendor portal and booking pages, operations and industry modules.

## Reports (tile Reports, `app.reports`; `REGISTERS_`, `REG_GROUP_` in `Registers.gs`; Print and Download: Excel with totals, CSV, PDF up to 2,000 rows)
Each report is listed and run only for holders of its right (`dtRegAllowed_`); the tile shows when one may be opened. Each is worked
out by the screen's own code, every table read once; no sealed value in any column.
- **People:** **16.01 Employee list** (`mdm.employee.view`; as on a date, line manager today, counted by status), **16.02 Joiners and
  leavers** (`mdm.employee.view`), **16.03 Headcount by department and designation** (`mdm.employee.view`; vacant today).
- **Time:** **16.04 Attendance summary** (`hr.attendance.view`; as Team attendance's register adds it up), **the attendance register**
  without a number (people one looks after: `dtAttScope_`, the Team attendance screen's own scope and code `apiAttRegister_`),
  **16.05 Leave taken and balances** (`hr.leave_ledger.view`), **16.08 Overtime** (`hr.overtime_record.view`; rate and amount only
  with `hr.payroll_run.view` or `hr.salary_structure.view`; added up per status).
- **Pay:** **16.06 Payroll register** (`hr.payroll_run.view`; posted or paid runs, a cancelled run never; filter by kind of run),
  **16.07 PF, ESI, PT and TDS by month** (`hr.statutory_filing.view`; `dtStatMonth_`, stat.home's dues; a paid-on day held back only
  by a run of the month that owes that due), **16.09 Loans and advances** (`hr.employee_account.view`).
- **Hiring:** **16.10 Recruitment funnel** (`hr.candidate.view`; `apiRecReport_` with a requisition filter and how candidates closed).
- **Checks:** **10.13 Audit trail** (`wf.audit_log.view`; the HR Manager does not hold it, as in the full system).
- Titles and column labels are English, as in the full system's registers; the PDF is a plain table with the company name.

## The dictionary is a subset of dd-3.08
- `tools/dictionary/source/dd-3.08.json` is the full system's `tests/sim/dictionary.json` (was dd-3.04 until hr-1.2; `hr.js` and
  `calls.js` read the newest `source/dd-*.json`). `source/tables.txt` lists the tables
  kept (104 tables, 2,137 columns; 25 columns dropped from kept tables; 260 tables left out; 314 rights; 30 roles: 19 system roles,
  every one of dd-3.08's, and 11 job roles of the kept modules). `source/app.json` has `modules`, `text_drop`, `text_keep` (25
  captions of dropped groups the kept screens name: `acc.*` for the bank card, `pe.*` for staff provisions, `ic.company_here`,
  `fa.post`, `fa.else_posts`; `vi.move_up` and `acc.on_bills` went in the final review: no screen names them), `exclude` (the C1, C2, C5 tables not used, `mdm.tax_code`, `mdm.hsn_sac`,
  `mdm.cost_centre`, `purchase.transfer_invoice`), **`keep_columns`** (`hr.document`, module C11, call 7), **`keep_perms`**
  (`hr.document.view/create/edit`; `fin.stock_nrv.view/create/post`, call 4) and **`extra_perms`** (`cfg.import`, `hr.statutory`,
  `mdm.group`: rights with no table of their own: the Excel import, statutory export, group companies). **No `grant` and no
  `depends_ok`.** `source/captions.json` holds the app's own captions, all three languages, only in the key group **`app.`** (20:
  work rule, last day asked, joined, outside interviewer, requisition, scorecards, messages, Reports and its groups, joiners, leavers,
  leave year, leave type, kind of run, the funnel; Lang 9's 23 `app.` captions come from dd-3.08 itself). `EXTRACT.md` lists every dropped column and why.
- Nothing is renamed, retyped or added except `app.` captions; `tests/sim/hr.js` proves it against the full dictionary, that every
  right the kept code names is in it, and that `subset.py` is the shared cutter. `DT_LEFT_OUT` (end of `Dictionary.gs`) lists the
  full system's other tables: reading one gives no rows, writing one fails (`left_out`; `Store.leftOut`, test `leftout.js`).
- **To change it from a newer full dictionary:** copy the full system's new `tests/sim/dictionary.json` to
  `tools/dictionary/source/dd-<ver>.json`; edit `tables.txt` / `app.json` / `captions.json` if the app needs more; run
  `python ../../../../tools/apps/draw_extract.py`, then `python subset.py hr-<next>` (both in `tools/dictionary`, standard library
  only; see `../../tools/apps/README.md`). This writes `src/Dictionary.gs`, `tests/sim/dictionary.json` and `EXTRACT.md`. Then raise
  `DT.DD_VERSION` in `Util.gs` to the same string, add a `DT_MIGRATIONS` entry in `Setup.gs` (empty today) for a renamed or dropped
  column of a tab holding data, run the tests (`hr.js` first), deploy, run `setupAll()`.
- **Version:** `hr-1.2` (13 Dec 2026: cut from dd-3.08 for Drops 25 and 25.1: `mdm.user_widget`, `cfg.dashboard_widget`, their rights,
  `wf.approval_request.view_all`, the dashboard and department captions; hr-1.1 was the parity port's 23 `app.` captions). dtpeople,
  installed 12 Dec 2026, runs `setupAll()` after the deployment to bring them in. Raise it again with each dictionary change.

## Code differences from the full system
- **Files:** 46 of the full system's 131 files stay (43 `.gs`, `Index.html`, `Portal.html`, `appsscript.json`), plus the new `Common.gs`; 85 were dropped (the
  list is in `.superpowers/sdd/plan-hr/task-3-report.md`), among them every sales, purchase, stores, accounts, operations and
  industry file, `Masters`, `Docs`, `DocExpiry`, `Documents`, `Work`, `Parts`, `Repair`, `BookingPortal`, `Booking.html`,
  `VendorPortal`, `YearEnd` (its staff provisions actions moved to `PROVISION_ACTIONS` in `Provisions.gs`).
- **`Common.gs` (new):** `notices.*` (no approvals: RH3), `banks.list/save` (no bank-limit check: RH2), names and notices (`dtNames_`, `dtNotify_`), `dtUsersWith_`, settings and formatting helpers, phones and
  countries, `dtDocsIn_` (kind other), the year files and next financial year (`dtYearFiles_`, `dtPeNewYear_`).
- **Month locks:** areas `bank` (C5) and `payroll` (C8) (`PE_AREA_` in `Ledger.gs`); no screen sets a lock here.
- **Where a flow stops at this app's own record** (17 cases):
  1. **Exit clearance** (`dtExitClearBuild_`, `Exit.gs`) keeps assets issued (`hr.asset_issue`), loans and advances, approvals waiting,
     delegations and the sign-in; no rows for fixed assets in the person's care, open purchase requests or customers they look after.
  2. **Payroll** has no "Purchases repaid outside the pay" (quick purchases are Purchase's; net = gross − deductions + claims) and no
     cost centre on its journal lines; the settlement adds no purchases to net.
  3. **Expense claims** post with no cost centre.
  4. **Awards**: a cash award is paid with the salary only; winners are told through notices, not announcements.
  5. **Workforce plan** shows no budget figure.
  6. **Group companies:** group entities name no party (no related-party register); no group report; a new company copies only
     HR's set-up tables (`CLONE_TABLES_` in `Group.gs`), with no main store and no bank party.
  7. **Ledger:** journals only: no GST tax lines, no party on a journal line, no stock or tax objects; old years set aside carry
     journals only.
  8. **Integrity check** (`Jobs.gs`): journals balance and the edit-log chain; no open-item or stock step; no payment reminders.
  9. **Verify:** employee bank details and tax declarations only.
  10. **Import:** branches, designations, work sites, positions, employees only.
  11. **Registers:** 16.01–16.10, the attendance register and 10.13 only.
  12. **Archive:** approvals (none are raised here, RH3) and notices (CORE, 180 days) and sign-ins and the save log (C12, 30 days) only; `archive.record` and
      `archive.restore` have no screen here.
  13. **Settings:** `SETTING_SPEC` holds only the settings of this app's screens and jobs (`dtSettingOurs_`); departments: name and
      head only (no head approval or allowed items); no approval limits of its own (`LIMIT_CODES_` empty, no limits screen).
  14. **History** of employees and expense claims.
  15. **Help:** no parts filtering; a topic opens for all, for employees, or by tile.
  16. **Portal:** candidate (`?c=`) and outside interviewer (`?x=`) only.
  17. **Scenario engine:** no `@stock` read; `@integrity` reports no stock difference.
- **Pages:** `Index.html` is 623,735 bytes against 2,107,652, cut by `tools/apps/pagecut.js` from `tools/pages-drop.txt` (63 pages
  kept), with hand edits for each branch naming another department; `Portal.html` keeps the candidate and outside interviewer pages.
  Help by `tools/apps/helpcut.js` from `tools/help-keep.json` and `tools/help-patch.json` (edits in three languages, idempotent).
  `aside.set` / `aside.back` (old years set aside) and `archive.record` / `archive.restore` stay on the server without a screen.
- `Util.gs`: client `hr`, Drive folder `DigiTrans › hr`, config `hr_config`, `DD_VERSION` `hr-1.2`, product name `DigiTrans HR`.

## Drops ported from the full system after the build (13 Dec 2026, Amplify said yes to all three)
- **Drop 24.5, lists and Help kept on the device** (main d352744, with its review fixes). Server: `Store._reads`, change marks renewed
  after the flush (`Store._dirty`, `Store.renew`, `dtFlushRenew_` in every entry point; stamps on their own mark `Store._sk`, which a
  sign-in's quiet write leaves alone), `Store._copyOk`; `api(action, payload, token, ifStamp)` with `CACHE_READS_` cut to the app's
  actions: mode `stamp` for `help.guide` and `help.topic` (`{same:true}` with no spreadsheet read; key with person, company,
  `DT_SEES_DT_`, language, day, `DT.DD_VERSION`, `DT_BUILD_ID` from `tools/build.js`, `CACHE_PROPS_`); no `draw` reads (the app
  has no parties, items or order forms). Page: IndexedDB `dt_cache` (`dcCall`, `dcKeep`), cleared on any save, sign-in, sign-out
  (local first), company switch and error answers, 7-day sweep. Help topic screens gains the what-if in three languages. Tests
  `drop245a.js`, `drop245.js`, `ui245.js`; `tests/build/build.js` checks the built tree's build id.
- **Drop 25, the People & HR dashboard** (main bef5012). `src/Dashboards.gs`: the full system's engine (`dtDashAllowed_`,
  `dtDashDefaults_`, `dtDashLayout_`, `dtDashCall_`, budget `DASH_BUDGET_MS_` 8 s with test hook `DT_DASH_BUDGET_MS_`), actions
  `dash.get/arrange/setFor/people/widgetsFor/defaults/defaultsSave` (`DASH_ACTIONS`, found by `dtActionSpec_` in Api.gs), tables
  `mdm.user_widget`, `cfg.dashboard_widget`, rights `mdm.user_widget.*` (lock: GM and the Super admins), seed step 9 in
  `dtUpgrade_` (`dtDashSeed_`, also in `dtGroupTopUp_` for a new group company). `DASH_DEPTS_` is `['hr']` only, and D1 (owner,
  GM) takes the HR dashboard (`DASH_DEPT_OF_`). **Widgets kept (7), each its screen's action:** hr_headcount (employees.list),
  hr_today (att.team), hr_leave_waiting (leave.team), hr_coming (employees.coming), hr_payroll (pay.home), hr_hiring (rec.home),
  hr_notice (exit.home). **Left out (40), not stubbed:** the Sales, Purchase, Stores, Accounts and Production widgets (their screens'
  actions, e.g. orders.list, po.list, stores.dashboard, coa.get, statements.ageing, fs.get, prod.home, are not in this app); the
  Management widgets mg_month, mg_cash, mg_dues, mg_stock, mg_trend (fs.get, coa.get, stores.dashboard not here), mg_approvals
  (approvals.list gone, RH3) and mg_people (its screen is here but the app has no Management department: no group report,
  consolidation or reporting tile). Screens: the dashboard cards, Arrange, Users › Access › Dashboards, People's dashboards
  (`PAGES.dashPeople`, `PAGES.dashFor`), Modules › Dashboard defaults; no chart card and no full Stores dashboard button.
- **Drop 25.1, a department opens on its dashboard** (main 4e94ccc). `me` sends `dashDepts` and no dashboard tile (`dash_hr` stays
  in `TILES` for Help and its test); `me.layout` is always grouped; `PAGES.group` draws the cards then the department's tasks under
  Work in People & HR (`deptTiles`), `PAGES.dash` redirects there, Back and a refresh keep the department (`whereSave_` keeps
  `S.grp`), the side menu's headings are buttons, `dashForget` on sign-out and company switch. Retired: `home.grouping` (the
  setting is hidden by `SETTING_HIDDEN_` and no longer seeded), the Home switch and `home.layout` (`mdm.user.home_layout` marked not
  used). No `ops` or `mgmt` department: this app has no tiles for them. Help topics start (departments) and dashboards (new, with
  How do I hide something on my dashboard?), the Everyday work flowchart's dashboard box, in three languages.
- **Tests:** `drop25a.js` (dictionary, rights, me), `drop25.js` (the engine with test widgets), `drop25c.js` (the seven widgets
  against their screens, every role), `ui25.js` (phone in Malayalam, desktop in Hindi); `tilenav.js` (from main) for a page test that
  taps a task's tile on Home. An install made with dtpeople's live code (09822b9, hr-1.0) and used, then upgraded with `setupAll()`,
  gets the two tables, the dictionary, captions and seven dashboard defaults, loses no row, and a second run writes nothing (checked by
  hand for this port).

## Parity with main 44526e5 (22 Dec 2026; dictionary unchanged, still hr-1.2)
- **setupAll fits in six minutes** (main 238eb41, a846f05, 7664ef0): `dtSetupMark_` keeps script properties `SETUP_STEP` and
  `SETUP_TRAIL` as setupAll goes (`healthCheck` shows them with `SETUP_TABS` and `SETUP_DONE_AT` as `setup`); the tabs checked are
  saved every 25 tabs; `dtUpgrade_` reads a tab once until it writes to it (67 reads to 64 here: the HR upgrade is short); upgrade step
  8 (capital first letters of old rows, the full system's step 61) is marked done once a pass has gone through every tab
  (`CAPS_EXISTING`) and stops on setup's own clock. Test `setupmark.js`.
- **Fields of a switched-off module** (main df14e71 with aa81d0a, never the first alone): `Tx.update` leaves a column of a module off
  out of the change and the edit log, but never a computed one (an employee's `exit_date` is still written with C7 off);
  `hr.lookups` sends `offCols` (`dtOffCols_`) and the employee form hides those fields (`efHideOff`). Tests `modoff.js`,
  `uimodoff.js`.
- **All capitals for a company that wants them** (main 824243b): setting `text.capitals` (first | all, default first, Settings ›
  general; seeded through `SA_SETTINGS_`); `Caps.gs`'s all-capitals block with its lists cut to this app's dictionary
  (`CAPS_ALL_CODES_`, `CAPS_ALL_TABLE_` `mdm.work_site.code`, `CAPS_ALL_NEVER_`, `CAPS_ALL_JSON_` exit interview answers,
  `CAPS_ALL_SETTINGS_` `rec.signatory_name`, `rec.signatory_title`, `rec.criteria`); `me.caps` and the portal's answers tell the
  pages (Index.html and Portal.html type in capitals; Settings, sign-in and change-PIN are left as typed). Old records are converted
  by job step `all_capitals` in **`jobDispatcher`** (every 15 minutes, at most 60 s a run), as this app has no hourly job (RH3).
  Names compared without case (`dtSameText_`, `dtNameIs_`, `dtLow_`, `dtByNameMap_` in Util.gs): the designation rename log
  (Hr.gs), the bank ledger rename (Common.gs), ledger groups looked up by name in `dtUpgrade_` and `dtGroupTopUp_`, a
  statutory filing's reference (Statutory.gs), a review's Overall line (Index.html). Help what-if on screens and `jobs.json` in three
  languages. Tests `allcaps.js`, `uiallcaps.js` (the employee form and the outside interviewer's page), `caps.js` (the done mark).
- **Module switch rows:** the full system's seed step 68 is not ported; this app's upgrade step 2 already adds a missing catalogue
  module's row, on. `setupmark.js` checks that PRF, TRN, WFP and FBK come back on after their rows are removed, and that a second run
  changes nothing.
- **Left out:** Drop 26 (R&D: Rnd.gs, RndRegs.gs, module RND, department D7, roles RND_*, schema rnd, registers 14.xx, its Help and
  glossary, seed step 68) and 4a20296 (the Owner's checklist rights: this app has no `mdm.item_checklist`). The dictionary stays
  hr-1.2 from dd-3.08: dd-3.09 and dd-3.10 change only checklist rights and R&D, none of it in this app. Run `setupAll()` once after
  deploying, for the `text.capitals` setting row.

## Install and seed
- **dtpeople** (12 Dec 2026) is the first system: DigiTrans › dtpeople in the demo Google account, `.clasp.dtpeople.json`, in
  `tools/deploy.js`'s `SYSTEMS`. For another one: make a Google account for it, make the folder `DigiTrans › <code>` (small letters and
  digits; **never `hr`**, the app's own default code, which `startFresh()` refuses), put a new Apps Script project in it, push the
  built tree (below), then run `startFresh()` once from the editor: it makes config, data, documents, backup and `<code>_config`, sets
  `CLIENT_CODE`, and runs `setupAll()`. Run `setupAll()` again until its log is empty; a second full run changes nothing. The seeded
  DigiTrans account `digitrans.admin` (temporary PIN `246810`, changed at first sign-in) is the one that switches modules.
- **Deploy the web app for "Anyone"**: the candidate (`?c=`) and outside interviewer (`?x=`) links carry no sign-in. Set the
  setting `rec.app_url` when the deployment's address differs from `ScriptApp.getService().getUrl()`, and fill `rec.signatory_name`
  and `rec.signatory_title` before the first offer letter (none of the three is seeded, as in the full system).
- `Seed.gs` seeds only what these modules read, copied from the full system's steps (never invented), one idempotent `dtUpgrade_`
  and no old migrations: `SA_SETTINGS_` (70, plus a `ledger.*` setting for 22 of the ledgers), `SA_GROUPS_` (10), `SA_LEDGERS_` (29:
  1200 cash, 1210 bank, 1460, 1470, 2400–2475, 4910, 4920, 5310, 5400–5450, 5500–5530), `SA_SERIES_` (4: JV, REQ, CAN, ECL),
  `SA_APPROVALS_` (0: HR raises no approval request, RH3), `SA_REASONS_` (30: regularisation, candidate rejection, separation),
  `SA_TEMPLATES_` (12: nine recruitment, relieving and experience letters with `{{RECOGNITION}}`, transfer letter),
  `SA_WORK_RULES_` (2), `SA_SHIFTS_` (4), `SA_LEAVE_TYPES_` (7), `SA_COMPONENTS_` (8), `SA_RATES_` (45, with the income-tax slabs of
  2023-24 and 2024-25 for arrears), `SA_ONBOARDING_` (19); two bank accounts (cash, and a current account "[BANK NAME]"), one job
  designation per job role, departments D1–D6, GST states and countries. Every module is switched on. `install.js` greps the kept
  code for every ledger setting, setting key and number series it reads and fails on one not seeded.
- **Jobs kept:** `jobDispatcher` (every 15 minutes): recovery, all_capitals (22 Dec 2026). `jobNightly`: recovery, year_files (1 April), then per company
  settings, period_end (the next financial year), hr_moves_exits, attendance, recruitment, leave, exits, transfers, integrity,
  archive; then backup. No `jobHourly` (RH3: its only step was approval reminders).

## Build and deploy
- **Live: `dtpeople` @7, 2 Jan 2027**, commit aa308b6: Settings fits a phone: rows of choices and long setting names wrap (`drawSettings`; from main b110a0e). No dictionary change, no setupAll. Test `uisetfit.js`.
- **Before: `dtpeople` @6, 31 Dec 2026**, commit 6edf8bf: Home tells the DigiTrans account when a background job has stopped running (`dtJobsLate_`, `jobsLateBox`; from main 6adf46a). Dictionary `hr-1.3` (captions `app.job_*`); `setupAll()` run in its editor on 31 Dec 2026 until it changed nothing. Tests `jobslate.js`, `uijobslate.js`.
- **Before: `dtpeople` @5, 28 Dec 2026**, commit daf658a: Modules opens in one round: `dashDefaultsLoad` asks for `dash.defaults` together with `modules.list` (it waited for the list before); the list never waits for the Dashboard defaults card. No dictionary change, no setupAll. Tests `uimodules.js`, `opencrawl.js`. The full system and the other department apps have it too since 28 Dec 2026.
- **Before: `dtpeople` @4, 28 Dec 2026**, commit 29e0759: PDFs in a pop-up (`viewDoc`) are drawn by the page with pdf.js (`docBox`, `docDraw`; from main b9b55fb), as Chrome blocks its own viewer in Google's sandboxed frame; never put a PDF in an iframe on the page. No dictionary change, no setupAll. Test `uipdfview.js`.
- **Before: `dtpeople` @3, 22 Dec 2026**, from merged commit c8d85d8 of `claude/dept-apps-9b4051` (main's fixes up to 44526e5, without R&D); `setupAll()` run twice in its editor on 22 Dec 2026 (the second run changed nothing). In the demo Google account, default clasp login.
- Before: `dtpeople` @2, 14 Dec 2026, from merged commit 6dc4508 of `claude/dept-apps-9b4051` (parity with main: its security, bad-input, Lang 9, jobs and screen fixes, and Drops 24.5, 25 and 25.1 with this app's dashboards); `setupAll()` run in the editor afterwards. In the demo Google account, default clasp login.
- `node tools/build.js` (in this folder) writes `build/src` (git-ignored) from `src`: Help data packed, code and pages minified,
  names never shortened, `Portal.html`'s template scriptlets kept byte for byte, then the checks run on the built tree (load order,
  Help, the same answers as `src` in English, Hindi and Malayalam, and three page suites: `uihr.js` (with the built `Portal.html`),
  `ui83.js`, `ui84.js`). The built tree is 1,861,709 bytes (src 2,823,779); the build warns above 8,500,000 and refuses above
  9,500,000 bytes.
- `node tools/deploy.js <system> "<description>" [--commit <ref>] [--setup] [--dry-run] [--new]` builds the commit in a detached
  worktree of the whole repository (`../dt-build-hr-<system>` beside it), pushes `build/src` with a temporary clasp project file
  and redeploys. **Its `SYSTEMS` table holds `dtpeople` only**; any other name is refused: the demo, the test copy and ABTEC belong to the full system, `dtstores`, `dtsales` and `dtfinance` to
  the other apps. **To add one:** make its Google account folder and script project, put its Script ID in `.clasp.<name>.json` in
  this folder, add `name: { login, file, deployment }` to `SYSTEMS` (the deployment id once the first `clasp deploy` has made one),
  commit, then deploy only with the tool, never by hand (`clasp push` would send the unbuilt `src`). Run `setupAll()` in the editor
  afterwards when the dictionary changed. `DT_CLASP` and `DT_SYSTEMS` (honoured only together) let `tests/build/deploy.js` run the
  whole path with a stand-in clasp.

## Tests (run in this folder; they use the repo root's `node_modules`)
- `npm test`: the build tests (`tests/build/build.js`, `same.js`, `deploy.js`; `deploy.js` builds the committed HEAD, so commit
  first), the dictionary and cut guards (`calls.js`, `loadorder.js`, `hr.js`, `leftout.js`, `modules.js`, `install.js`,
  `pageactions.js`), the Help, caption and caps guards (`help`, `help802`, `helpaudit`, `helpfull`, `helpflow`, `captions`, `caps`,
  `helpwords`), the server suites ported from the full system (`flow.js`, drop8, drop81, drop82, drop822, drop823, drop83, drop84,
  drop85, drop861, drop862, drop1021, drop125, drop177b, drop1710, drop1962, drop1967, drop1973, drop1990, drop201–drop207, drop222,
  drop239, drop245a, drop245, drop25a, drop25, drop25c, `setupmark.js`, `modoff.js`, `allcaps.js`, `auditbreak.js`; each check of another department removed with a comment, every changed figure explained in
  `.superpowers/sdd/plan-hr/task-6-report.md`), `reports.js` (16.01–16.10 by hand against the screens' own actions, and refusals),
  the Excel templates (`imports.js`, `xlsxfile.js`).
- `npm run test:ui`: the page suites in Playwright against the simulator (`uihr.js`, ui8, ui81, ui82, ui823, ui83, ui84 (renders
  `Portal.html`), ui85, ui861, ui862, ui1021, ui125, ui1947, ui1949, ui1990, `uiorg.js`, ui802 (Help in Hindi and Malayalam),
  `uireports.js`, ui245, ui25, uimodoff, uiallcaps); each exits 1 on a failed check. Screenshots go next to the tests (or to `SHOTS`) and are git-ignored.
- `npm run test:crawl`: over the app's data sets `hrdata.js` and `hrdata2.js`, `opencrawl.js --fail` (every tile opens in one
  round), `gatecrawl.js pass2` (no save button active before a change), `buttoncrawl.js` (every button as the DigiTrans account
  and every role) and `capscrawl.js`; each exits 1 on findings.
- `xlsxfile.js` and `uireports.js` need `XLSX_LIB` pointing at an `xlsx@0.18.5` package (the sibling
  `digitrans-purchase/node_modules/xlsx` has it); without it `xlsxfile.js` prints SKIPPED and passes.
- Root `src/`, `tests/` and `tools/` (other than `tools/apps/`) are the full system's; do not change them from here.

## Known
- **Faults found here that were also in the full system** (fixed here; fixed in the full system on main in dd69963, 12 Dec 2026): a
  leave request read "4 Days" (`lvDays` now lower-cases the unit; `field.days` is a heading caption), and the candidate's Scorecards
  row ran off a phone in Malayalam (now `row wrap`).
- `dtAwBankInYear_` (awards paid by bank in the tax projection) is gone: no award is paid by bank here (call 5); drop207's figures are
  unchanged.
- **`fin.provision_run.lines` in the edit log** (per-person wages to holders of `wf.audit_log.view`): this app masks them (RH4); the
  full system hides them from anyone without `hr.payroll_run.view` since 39d1c8b on main (12 Dec 2026, `dtLogMask_`).
- Users and Access list every system role of dd-3.04 (Sales, Stores, Purchase, Lab and others): system roles cannot be switched off,
  so they can be given, though their screens are not here; Help may name them where their rights reach a screen (a clearance row).
- Nothing has run on real Google yet: the first install should be tried on a blank account.

## Open questions for Amplify and the CA
- **The CA should check** the payroll figures (rates, components counted as wages, ESI on code wages, subsistence outside PF/ESI,
  surcharge and relief for arrears), gratuity, bonus and the full-and-final settlement, and the ECR and ESI file layouts against the
  current portals before the first real filing, as in the full system; challan payment is recorded, not made.
- **Call 3 (no `grant`):** an HR-only client must give someone the Accounts Manager or Accountant role for payroll and claim
  money decisions; giving them to HR would be a `grant` in `app.json`, which Amplify must ask for.
- The Hindi and Malayalam captions and Help drafts need a native speaker's check, as in the full system.
