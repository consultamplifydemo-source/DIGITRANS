# Drop 10: Accounts and finance, up to audit, P&L and balance sheet (design for approval)

Status: proposal, 22 Nov 2026. Nothing built yet.
Scope: everything an SME's Accounts department needs after the operational modules have posted, through month-end and
year-end, to a trial balance, profit and loss account, balance sheet and an audit file. Modules: **C1 Accounting**,
**C2 Tax and statutory compliance**, **C5 Receivables and payables**, **X2 Fixed assets**, **X7 Budgets** (the last two
are switched on per company).

## 1. What already exists

| Area | DigiTrans today |
|---|---|
| Journal engine | `Ledger.post`: balanced double entry, GST tax lines per component (`journal_tax_line`), party on control-ledger lines, refused in a closed year or a locked month (`Ledger.checkOpen`, `fin.period_lock`). Journals are kept in one file per financial year |
| Chart of accounts | 15 ledger groups seeded (five roots: assets, liabilities, equity, income, expenses; ten below them) and 54 ledgers on a new install, added by the drops, each tied to a setting (`ledger.*`). `mdm.ledger` has `ledger_type` and `allow_manual_posting`. No screen |
| What posts by itself | Sales bills and receipts; supplier bills (three-way match) and vendor payments; credit and debit notes; advances with GST and refunds; cheque bounces; TDS on vendor bills; landed cost and freight (and freight held for inspection); goods received, issues, COGS, stock adjustments and counts, job work; payroll and full-and-final settlements; staff transfers, trading and settlements between group companies |
| Sub-ledgers | `fin.open_item` and `fin.allocation` for every customer and vendor document; reminders of what is due |
| Controls | Nightly integrity check (journals balance, open items = allocations, stock = stock ledger, edit-log chain); hash-chained edit log (`wf.audit_log`); maker-checker on most documents; Internal Auditor role (reads everything, changes nothing) |
| Registers | Purchase 10.01–10.28, sales credit side 11.01–11.05, stock 13.01–13.10; group report (8.6.4) |
| Tables with nothing using them | `mdm.cost_centre`, budget settings on the department (`budget_tolerance_pct`, `overspend_approver`), `journal_line.asset_id` (points at an asset table not yet built), `fin.receipt.tds_deducted` (always 0) |

## 2. What is missing, and the plan

| Need | Plan |
|---|---|
| **Chart of accounts screen** | Groups and ledgers as a tree: add, rename, move, stop (never delete a ledger with postings); control, tax and stock ledgers protected (no manual posting); each group mapped to a line of Schedule III (§10.8) |
| **Opening balances** | One cut-over date per company. Opening trial balance entered (or imported from Excel / Tally export); it must balance, any difference shown as "Opening balance difference" until cleared. Opening customer and vendor dues already import (Drop 7); opening stock exists. All three are checked against the control ledgers |
| **Vouchers by hand** | Journal, contra (cash ↔ bank, bank ↔ bank), payment and receipt to a ledger (not a party), with narration, cost centre where the ledger asks for one, attachments in Drive. Raised by one person, posted by another (as every other document); above an amount, approval by the existing approval limits |
| **Expense bills without an order** | Rent, power, telephone, fees, subscriptions, repairs: a bill from a vendor straight to an expense ledger, with GST input (and its eligibility: blocked credit under s.17(5) goes to cost), reverse charge where it applies, TDS (Drop 5.3 rules), and a payable due by the payment term |
| **Petty cash and expense claims** | A petty-cash float per branch with a custodian, vouchers against it, top-up; employee expense claims (travel, local purchases) with receipts, approval by the line manager and Accounts, paid with salary or by bank |
| **Books and statements** | Ledger view with running balance, drill down to the document; day book, cash book, bank book; customer and vendor statements (print, PDF, WhatsApp link, e-mail within the daily cap); receivable and payable ageing by bucket, with MSME vendors and the 45-day rule marked |
| **Bank reconciliation** | Statement import (CSV/Excel of the common Indian banks, a column map kept per account); automatic matching by amount, date and reference, manual matching; bank charges, interest and direct credits entered from the statement; reconciliation statement; register of cheques issued and post-dated cheques |
| **GST returns** | GSTR-1 data (B2B, B2CL, B2CS, credit and debit notes, exports, HSN summary, documents issued) as Excel and the portal's JSON; GSTR-3B summary; input credit register with eligibility; GSTR-2B import (the file the user downloads) matched to supplier bills, mismatches listed; the monthly set-off (output against input in the order the law sets, then cash) as a journal; GST paid by challan recorded; reverse-charge liability and its payment |
| **E-invoice and e-way bill** | Export of the e-invoice and e-way bill JSON for upload; the IRN and QR printed on the bill once entered back. A direct link to the government system needs a paid GSP account (decision 4) |
| **TDS and TCS** | Vendor TDS deposited by challan and mapped to the deductions; quarterly return data (Form 140, the old 26Q) and certificates; TDS deducted by customers on our bills, recorded on the receipt as TDS receivable and matched to the tax statement; TCS where the company must collect it |
| **Fixed assets (X2)** | Asset classes; register with tag, location, custodian; capitalised from a supplier bill, an expense bill or a journal, or from capital work in progress; depreciation under the Companies Act (Schedule II, straight line or WDV over useful life, 5 % residual) and the Income-tax blocks (WDV, half rate below 180 days) kept side by side; monthly or yearly run; transfer, sale or scrapping with profit or loss; physical verification with the labels and scanning of Drop 9.5 |
| **Month end** | Period-lock screen (per month and per area); accruals, provisions and prepaid expenses with automatic reversal next month; recurring vouchers; closing stock check (lower of cost and net realisable value) for slow, expired and damaged stock |
| **Year end** | New financial year (year, files, number series); closing entries (profit to reserves); balances carried into the new year; year closed, and reopened only with approval and a reason |
| **Final statements** | Trial balance (grouped, drill down); profit and loss account and balance sheet in Schedule III (Division I) form with the previous year beside them; the notes the schedule needs (share capital, reserves, borrowings, trade payables and receivables ageing with MSME dues, property plant and equipment, inventories, related parties from Drop 7); cash flow statement (indirect method); print, PDF, Excel; any date, not only year end |
| **Audit** | Statutory auditor sign-in, read-only and time-bound; audit-trail report from the edit log (the Companies Act audit-trail rule); attachments on every voucher; ledger scrutiny (manual entries to control ledgers, entries on holidays, round amounts, back-dated entries, large cash); audit queries and replies on a document; balance confirmation letters to customers and vendors; an audit pack (trial balance with groupings, schedules, registers, confirmations); data for the tax audit report (Form 3CD) and CARO |
| **Later** | Budgets and budget-versus-actual by cost centre (X7); loans and borrowings with interest and repayment schedules; investments; share capital entries beyond the opening; foreign currency (with EXIM); consolidated accounts of a group |

## 3. Stages

Each stage is its own drop: dictionary, seed step, code, screens, Help in three languages, tests, then push.

| Stage | Content |
|---|---|
| **10.1 Chart of accounts and vouchers** | Chart of accounts screen; Schedule III mapping of groups; opening balances at a cut-over date (entered or imported); journal, contra and ledger payment/receipt vouchers with maker-checker and attachments; expense bills without an order (GST eligibility, reverse charge, TDS) |
| **10.2 Books and statements** | Ledger view and drill down; day, cash and bank books; customer and vendor statements; ageing with MSME marks; petty cash and employee expense claims |
| **10.3 Trial balance, P&L and balance sheet** | Trial balance; Schedule III P&L and balance sheet with comparatives and the main notes; cash flow statement; any date; print, PDF, Excel |
| **10.4 Bank** | Statement import and column maps; automatic and manual matching; entries from the statement; reconciliation statement; cheque register and post-dated cheques |
| **10.5 GST returns** | GSTR-1 and GSTR-3B data and files; input credit register and eligibility; GSTR-2B matching; monthly set-off journal and challan; reverse charge; e-invoice and e-way bill JSON |
| **10.6 TDS and TCS** | Challan deposit and mapping; quarterly return data and certificates; TDS receivable from customers; TCS |
| **10.7 Fixed assets** (X2) | Asset register, capitalisation, CWIP; depreciation by the Companies Act and Income-tax side by side; transfer, sale, scrap; physical verification |
| **10.8 Month end and year end** | Period-lock screen; accruals, provisions, prepaid with reversal; recurring vouchers; stock at the lower of cost and net realisable value; new year, closing entries, carry forward, close and reopen |
| **10.9 Audit** | Auditor sign-in; audit-trail report; ledger scrutiny; queries and replies; balance confirmations; audit pack; Form 3CD and CARO data |
| later | Budgets (X7); loans and borrowings; investments; foreign currency; consolidated accounts |

10.3 comes early on purpose: every document already posts to the journal, so the statements are useful as soon as the
opening balances (10.1) are in, before bank reconciliation or GST returns.

## 4. Decided (22 Nov 2026)

The suggested answers were accepted: (1) order 10.1, 10.2, 10.3, then 10.4–10.9; (2) expense bills without an order entered by
Accounts, approved by amount through the approval limits (a voucher type with its own tiers); (3) the Schedule III mapping is seeded
and the Accounts Manager can change it per company; (4) e-invoice and e-way bill as files to upload, no GSP link for now;
(5) depreciation by the Companies Act and the Income-tax Act side by side from 10.7; (6) one cut-over date per company, with last
year's trial balance brought in for the comparatives (10.3).

## 4a. The questions as asked

1. **Order.** Is 10.1 → 10.2 → 10.3, then 10.4–10.9, the right order? Or should GST returns (10.5) come earlier for a client
   who files monthly?
2. **Expense bills without an order.** Who may enter them (Accountant only, or also the department), and is approval by
   amount (the existing approval limits) enough, or should every one be approved?
3. **Schedule III mapping.** Seeded once and editable by the Accounts Manager per company, or fixed by DigiTrans?
4. **E-invoice and e-way bill.** Export the JSON for the user to upload on the government portal (no outside account), or
   plan a direct link through a GSP (a paid account per client)?
5. **Depreciation.** Keep both the Companies Act and the Income-tax figures from the start, or Companies Act only and the
   Income-tax blocks later?
6. **Opening balances.** One cut-over date per company (everything before it stays in the old system), or bring in last
   year's full trial balance too for the comparatives in 10.3?

The portal formats (GSTR-1 and e-invoice JSON, Form 140 layout) and the Schedule III notes should be checked against the
current official versions by the CA before 10.5, 10.6 and 10.3 are used for a real filing or audit.

## As built: 10.1 (dd-1.38)
- **Chart of accounts** (tile for Accounts; the Accounts Manager changes it): groups and ledgers as a tree with balances. A group takes
  its parent's kind and moves only under the same kind; the five main groups stay at the top. Each group and ledger may name a
  Schedule III line (`sch3_line`, 31 lines by nature); a ledger without one takes its group's, or the nearest group up. Ledger codes
  are unique; a ledger with postings cannot move to another kind of group. Control, tax and stock ledgers (`ACC_CONTROL_`) take no
  vouchers and cannot be switched to; ledgers the settings point at are kept (renamed or regrouped, never stopped); a ledger is stopped
  only at a nil balance and when no bank account uses it.
- **Seed step 40** (every company, once, marker `accounts.seeded_101`): number series MJ, CT, BP, BR, EB, OB; approval type `voucher`
  with tiers L3 ₹50,000 and L2 ₹2,00,000 (above: the owner); the seeded groups on their lines (`DROP101_GROUP_LINE_`) and the
  ledgers that need their own (`dtSch3ForLedger_`: control, bank, stock, advances, and salaries, interest and depreciation by name);
  vouchers allowed on general, bank and cash ledgers (`DROP101_MANUAL_TYPES_`).
- **Opening balances** (right `fin.voucher.post`): one cut-over date per company, written by the first posting and then fixed. Each
  posting is an opening voucher (OB) of only the changes from what is posted, balanced to the Opening balances ledger (3100).
  Customers, vendors and stock are read from the opening dues and opening stock already posted against 3100 and shown without boxes;
  when everything is in, 3100 is nil and the screen shows the difference as nil. Last year's trial balance for the comparatives
  comes with 10.3.
- **Vouchers**: journal (MJ; at least two lines, debits = credits), payment to ledgers (BP) and receipt from ledgers (BR) through a
  cash or bank account, contra (CT, two different accounts). Each line can carry a cost centre (required when the ledger says so) and
  a narration; files (PDF or photo, 5 MB) go to Drive › vouchers › month. Saved as a draft by the person raising it (only they change
  it); posted by someone else with `fin.voucher.post` (Accounts Manager, owner; the Accountant raises, does not post). Above what
  the poster may decide (`dtAmountRule_('voucher')`) it waits in Approvals and approving posts it; send back makes it a draft again.
  A posted journal, contra, payment or receipt is undone by Reverse (a new draft journal with the sides swapped); drafts are cancelled.
- **Expense bills** (EB): vendor, bill number and date (the same number from the same vendor refused in the year, across supplier
  bills, landed costs and expense bills), lines to expense or asset ledgers with GST by line (CGST + SGST or IGST by the vendor's state),
  input credit allowed or blocked (blocked GST goes into the line's cost), reverse charge (vendor owed the value only; GST owed under
  reverse charge and, when allowed, claimed back), TDS by the vendor's code (`dtTdsFor_`, worked again at posting). Posting makes the
  payable open item (`<bill no> (<EB no>)`, due by the vendor's payment term) and uses credits waiting for the vendor; Pay vendors
  settles it like any bill.
- Not in 10.1: journals to customers and vendors (their own documents), recurring and reversing accruals (10.8), the opening
  comparatives (10.3).

## As built: 10.2 (dd-1.39)
- **Books of account** (tile for anyone with `fin.journal_entry.view`): Ledger (any ledger, from / to within the open year; opening
  balance, each line with the running balance, closing balance), Day book (every journal of the period with its lines, 500 at most),
  Cash book and Bank book (the ledger of a cash or bank account). Each entry opens the document behind it (its own screen through
  `REF_OPEN`, a voucher through `vOpen`), else its journal lines.
- **Statements** (Statements and ageing; `fin.open_item.view`, with the receivable side for people who see sales bills or receipts and
  the payable side for those who see supplier bills or payments): a party's statement of account for a period from the journal lines
  on the party (opening, each document by its own number, running balance, closing) and the bills still unpaid with days late; printed,
  e-mailed to the party's main e-mail (stops when 20 of the day's e-mails are left) or opened in WhatsApp with the balance.
- **Ageing**: receivable or payable, as on any date (a past date reads the allocations made up to it), by days past the due date
  (not yet due, 1-30, 31-60, 61-90, 91-180, 180+), advances and credits as On account; a micro or small vendor's bill older than 45 days
  is marked MSME with the total in a banner (MSMED Act s.15; Income-tax s.43B(h)).
- **Petty cash**: a cash account (`mdm.bank_account` kind cash) carries a keeper (`custodian_user_id`) and a float (`float_amount`),
  set by whoever edits bank accounts; the keeper is told and gets the tile. The keeper pays from it (a draft payment voucher, BP, with
  the bill attached; not more than is in the box); Accounts posts it as any voucher. Top up makes a draft contra from the bank for the
  float less the balance.
- Not in 10.2: employee expense claims (10.2.1); statements in a foreign currency; ageing by bill date as well as by due date.

## As built: 10.2.1 (dd-1.40)
- **Expense claims** (tile Expense claims, `exp_claims`, in My work: every employee, and Accounts): a purpose and lines (date, kind:
  travel, own vehicle by km, lodging, food, phone, bought for work, other; what it was; amount, or km × `claim.km_rate`), a photo or
  PDF of the bill above `claim.bill_above` (filed in Drive › expense claims › month), spent within `claim.days_limit` days.
- **Checks** (`claim.route`: line manager then Accounts, or Accounts only): the line manager (skipped when there is none), then
  holders of `fin.expense_claim.approve` (Accounts Manager and Accountant; not the owner or GM), never the claimant. Accounts may
  allow less on a line with a reason and picks the expense ledger (kinds default to 5500 Travelling and conveyance, 5510 Staff
  welfare, 5520 Telephone and internet, 5310 Consumables, 5530 General expenses). Sent back: the employee changes it and sends it
  again, and the stages start afresh. Accounts' approval posts Dr the expenses / Cr 2470 Expense claims payable with the employee.
- **Repaid** by holders of `fin.expense_claim.pay` (not their own): by bank (Dr 2470 / Cr bank, with the reference) or with the
  next salary: payroll adds it to net pay outside the pay (gross, tax, PF, ESI and the ECR unchanged), the payslip shows it apart,
  and posting the payroll clears 2470 and marks the claim paid.
- Seed step 41: ledgers 2470, 5500, 5510, 5520, 5530 (`ledger.claims_payable`), ECL series, settings `claim.route`, `claim.km_rate` 5,
  `claim.bill_above` 200, `claim.days_limit` 60 (Settings › payments).
- Not in 10.2.1: GST input credit on claims; netting a claim against a travel advance; claims in a full and final settlement are
  repaid by bank.

## As built: 10.3 (dd-1.41)
- **Final statements** (tile for holders of `fin.statement.view`: Accounts Manager, Accountant, owner, GM): one screen with the
  period (from the start of the year to today by default; dates within one financial year) and five tabs: balance sheet (as on
  the end date), profit and loss, cash flow, trial balance, notes. Print (PDF from the print window) and Excel of the tab on screen.
- **Lines**: each ledger on its own Schedule III line, else its group's; a ledger with none is shown on the nearest line of its
  kind and listed on the screen. The balance sheet carries the profit of the year so far inside other equity (until the year is
  closed in 10.8). The difference, if any, is shown in red (by double entry there is none).
- **Trial balance**: by group, opening (entries before the period and the opening balances), debits and credits of the period,
  closing; totals of the debit and credit balances.
- **Last year**: the closing trial balance of the year before DigiTrans, entered once on Last year's figures (`fin.prior_balance`,
  must balance; a box per ledger); its income and expense ledgers give last year's profit and loss, the rest last year's balance
  sheet with that profit inside other equity. Year end (10.8) will fill it for later years.
- **Cash flow** (indirect): start position = entries before the period plus the opening balances; profit before tax, add back
  depreciation and finance costs, the change in every other balance-sheet line as working capital, tax taken off; investing =
  fixed assets bought or sold (before depreciation) and investments; financing = capital and borrowings, finance costs paid. The
  total equals the change in cash and cash equivalents; anything not explained would show on its own line.
- **Notes**: a numbered note for every line with a figure, listing its ledgers this year and last; trade receivables ageing
  (not due, < 6 months, 6 months–1 year, 1–2, 2–3, > 3 years from the due date) and trade payables ageing (micro and small
  enterprises and others; not due, < 1 year, 1–2, 2–3, > 3 years), as on the end date.
- Not in 10.3: a previous-year cash flow column; disputed dues in the ageing; share capital and related-party notes beyond the
  ledger lists; earnings per share; years DigiTrans kept before the current one are not read back yet.

## As built: 10.4 (dd-1.42)
- **Statements** (tile Bank reconciliation): the bank's Excel or CSV file is read in the page, the rows are checked by the server.
  Columns come from the headings or the map kept on the account (`statement_map`); withdrawal and deposit columns, or one amount
  column (signed or with a Dr/Cr mark); dates day first or month first; newest or oldest first. A row that cannot be read stops the
  file. Lines already here are left out (`line_key`); a running balance that does not follow or a missing part needs accepting; lines
  older than the last one here are refused. The first statement fixes `recon_from` and `recon_opening`.
- **Matching** (`fin.bank_match`, one row per line of a group): automatic when the amount agrees and the cheque or reference number
  does (within `bank.match_ref_days`), else the amount within `bank.match_days`, and there is one possibility both ways; by hand, any
  lines on the two sides that come to the same amount (also an entry and its reversal alone). An earlier entry can be matched and then
  leaves the starting balance; a line clearing something inside the opening balance is marked Before we started.
- **Entering from a line**: charges, interest, another ledger, a transfer (draft vouchers; posting matches them; cancelling frees the
  line); a customer's receipt or a vendor's payment at once, matched in the same save.
- **Reconciliation statement** on any date: a group counts only when all its lines are up to the date. Finish
  (`fin.bank_recon.finish`, Accounts Manager): every line up to the date in the books; matches up to it then stay; Reopen with a reason.
- **Cheque register**: cheque payments and receipts with the day the bank passed them, out of date after `cheque.stale_days`;
  post-dated cheques (`fin.pdc`, PDC series) with no posting until deposited (receipt) or due (payment); nightly notice (job `cheques`).
- Seed step 42: ledgers 4940 Interest received, 5940 Interest paid to banks, PDC series, three settings (Settings > payments).
- Not in 10.4: direct bank feeds; GST input credit on bank charges (use an expense bill); password-protected files; PDF statements;
  statements that cross a financial year read only the current year's journals (10.8).

## As built: 10.5 (dd-1.43)
- **GST returns** (tile for holders of `fin.gst_return.view`), per GSTIN and month. GSTR-1 from bills and credit notes that reduce GST
  (B2B, B2CL above `gst.b2cl_limit`, B2CS net of notes, exports with or without IGST, notes, nil rated, advances received and used,
  HSN in two lists, documents with missing numbers pointed out), the portal's JSON, Excel and print; tax compared with the books.
- **Input credit**: every input posting by document; GSTR-2B JSON brought in (several wrappings read), matched by supplier GSTIN, number
  and amounts within `gst.match_tolerance`; by hand with a note, never taking more than the statement. With `gst.itc_2b_only` a bill's
  credit goes to the return of `claim_period` (not before the bill or the statement, never a closed month); reverse charge and our debit
  notes follow the books. Blocked credit is shown in 4(A) and taken off in 4(B).
- **Set-off** (`fin.gst_return.post`): sections 49A, 49B, rule 88A; the IGST split can be chosen; cash from challans head by head
  (`fin.gst_challan`, ledger 1490); interest and late fees to 5950; dated the last day of the month; refused while the books differ or
  a challan is short; undone by a reversing journal until GSTR-3B is marked filed.
- **E-invoice** (setting `gst.einvoice`) and **e-way bill** (`gst.eway_limit`): JSON to upload, the portal's answer brought back or
  typed, IRN and QR printed on the bill; credit notes too.
- Seed step 43. The JSON layouts follow the published descriptions; no official schema was found, so the first file of each kind must
  be tried in the portal's own tool.
- Not in 10.5: amendments of earlier returns (GSTR-1 tables 9, 10), SEZ and deemed exports, import of goods, quarterly filing (QRMP),
  rule 42/43 reversals, rounding of tax to the rupee, GSTR-3B JSON, GSTR-9; credit reclaimed across a financial year (10.8).

## As built: 10.6 (dd-1.44)
- **Deposits**: deductions are the journal tax lines (TDS deducted by us, TCS collected), grouped by section and due date (7th of the
  next month; TDS of March by 30 April) with suggested interest (`tds.interest_pct` / `tcs.interest_pct` a month or part, from the month
  deducted). A challan (`fin.tds_challan`, `fin.tds_deposit`) covers whole deductions of one section: Dr payable and interest / Cr bank.
  Cancelled by a reversing journal (`fin.tds_challan.cancel`, Accounts Manager) until its quarter is filed.
- **Returns**: the data of Form 140 (TDS) and Form 143 (TCS) per quarter as Excel (deductees with full PAN, or PAN from the GSTIN;
  challans), what is missing, the acknowledgement (refused while something is not deposited), certificate numbers, a printable
  statement. Payment codes are entered by Accounts from the official list.
- **Kept back by customers**: `fin.receipt.tds_deducted`; money and TDS settle the bills together (also TDS alone); taken back with a
  returned cheque. Our tax statement (Excel or CSV) is brought in (`fin.tds_credit`) and matched by the customer's TAN and amount.
- **TCS** (`tcs.enabled`, off): on goods with `mdm.item.tcs_tax_code_id`, on the value with GST, not from customers with
  `tcs_declaration`; no PAN: the higher of twice the rate and 5 %. In the bill's total, `ledger.tcs_payable`, OthChrg on the e-invoice.
  The seeded scrap rate (2 %) comes from secondary sources: to be confirmed by the CA and changed on the screen if needed.
- Fixed: expense bills now count towards a vendor's yearly TDS limit and appear in register 10.24.
- Seed step 44. Not in 10.6: the return utility's own file format, corrections of filed returns, TCS on credit notes, TDS on
  payments to non-residents (Form 144), interest for late deduction, TDS receivable adjusted against income tax (10.8).

## As built: 10.7 (dd-1.45)
- **Capitalising**: capital goods received or billed (1500) and building or installing (1510, capital work in progress) wait by entry; the
  bill, freight, installation and credits that make one asset are ticked, whole or in part. Draft, then posted by someone else
  (`mdm.asset.post`): Dr the class's ledger. More cost goes to an asset in use the same way.
- **Already had**: listed one by one (or from Excel) with the depreciation up to the cut-over date; no journal, the totals are in Opening
  balances; the asset schedule shows any difference between the register and the ledgers.
- **Depreciation** (Companies Act): straight line by days of the life, or written-down value by days of the year; useful lives of
  Schedule II and 5 % kept, per class and changeable per asset; a run up to a day (month or year), saved and posted by someone else; the
  last run can be cancelled; runs catch up what an earlier one missed; a year is finished before the next. A change of life, method or
  cost counts from its date.
- **Disposal**: charge up to the day, profit or loss. A sale needs our bill (an item not kept in stock), so GST, e-invoice and dues are
  the usual ones; its value moves from Sales to the disposal. Scrapped or lost may bring money without a bill.
- **Income tax**: blocks with opening value, additions (half rate under 180 days), sales, short-term gain or loss, carried from year to
  year; nothing posted.
- **Checks**: tags printed (Drop 9.5 labels), scanned, condition and place; what was not found goes to the posters. Assets kept by a
  person are in their exit clearance.
- Seed step 45. Not in 10.7: part of an asset sold, revaluation and impairment, component accounting, shift allowance, additional
  depreciation for tax, deferred tax, leases, loans against assets, maintenance and insurance, transfer to another GSTIN (needs a bill).
  (Entries on 1500 and 1510 of an earlier year are read since 10.8.)

## As built: 10.8 (dd-1.46)
- **Years**: the files of every year are read together, so balances, dues, stock, reconciliations and capital goods carry on by themselves
  and no opening journal is needed. A new year's files are made on 1 April (until then the last ones are used), the financial year a
  month before; number series begin again from the same patterns. Files hold what was entered in that year; reports go by date.
- **Months**: locked for everything or for sales, purchase and stock, payroll or receipts and payments, with a list of what is still to
  do; opened again with a reason while the year is open.
- **Accruals** reverse themselves on their day. **Recurring** journals, payments, receipts and contras, and prepaid amounts spread over
  months, come as drafts in the name of who set them up and are posted by someone else.
- **Closing stock**: the write-down to what stock would fetch is a provision; each check restates it and posts the change.
- **Year end**: locked by the Accounts Manager when nothing is waiting, closed by management: profit to retained earnings. Opened again
  with a reason (reversing entry) while the next year is open. Statements of the year leave its closing entry out; until it is closed
  the next year shows the profit as not yet closed. Last year's column comes from these books.
- Seed step 46. Not in 10.8: setting old years aside, dividends and appropriations (a journal), income tax and deferred tax provision
  (a journal), an automatic checklist for GST credit reclaimed across years, recurring expense bills.

## As built: 10.9 (dd-1.47)
- **Outside auditor**: a sign-in with the role Statutory Auditor, read-only, given by management until a date (at most 400 days), extended
  or ended; the role ends by itself. No HR or payroll screens (payroll totals are in the books).
- **Queries** on an entry, a ledger or anything; Accounts answers with papers; closed by the auditor.
- **Scrutiny**: by hand into kept ledgers, raised and posted by one person, entered late, Sundays and holidays, round amounts, cash paid
  and received above the limits, cash below nil, no papers, the same twice in a day.
- **Audit trail**: the edit log by date, person, kind and record, the whole chain checked, Excel.
- **Balance confirmations** per side and date, printed or e-mailed, replies with the reason of a difference.
- **Audit data** by topic for Form 26 (the tax audit report of tax year 2026-27, in place of Forms 3CA, 3CB and 3CD) and CARO 2020, with
  the company's note and the auditor's remark; **audit pack** as one Excel file.
- Seed step 47. Not in 10.9: the report forms themselves and their clause numbers or utilities, loans and deposits by party, quantity
  details by item, sampling, e-mail bounce tracking.

## As built: 11.1 budgets (X7, dd-1.48)
- **Budgets** per financial year (this one or the next) for the whole company or a cost centre with those under it; a line per income,
  expense or fixed asset ledger, twelve months; started empty, from last year's actual or budget with a percentage, or from Excel.
  Prepared by Accounts, approved by the owner or the GM (not who prepared it); a revision replaces the old one when approved.
- **Cost centres** (department, default, under another): while X7 is on, material given, services and other non-stock receipts on a
  request, expense claims and payroll go to the department's (or position's) cost centre; vouchers pick theirs.
- **Budget and actual** up to a month: budget, actual, difference, on order, budget and rest of the year, expected for the year (actual to
  date + the budget of the months left); months per ledger; print, Excel. Without a company line the cost centres are added up.
- **On order**: requests and orders for things not kept in stock, and vouchers waiting for approval. Stock counts when it is used.
- **The check** (off, warn, block) when a request or order is sent or a voucher posted; block = the owner or the GM allows it (who asked
  sends it again; a larger amount asks again). Emergency orders are only recorded. Nightly notice at 80 % and above 100 %.
- Not in 11.1: cost centre on an order without a request; amendments; claims, freight and payroll are counted but not checked; transfers
  between ledgers (Revise).

## As built: 11.2 loans taken (dd-1.49)
- **Loan**: lender, kind, amount, rate, security, how it is paid back (EMI, equal principal, interest with the principal at the end, on
  demand), every 1, 3, 6 or 12 months, interest only at the start; entered by Accounts, approved by the owner or the GM; its own ledger on
  the long-term borrowings line. A loan already had posts nothing: its balance is in Opening balances and the two are compared.
- **Entries** raised and posted by different people: received (charges kept back), interest, instalment (the lender's own split), early
  payment and new rate (keep the instalment or the number), closing; the last one can be undone.
- **Interest** by days on the balance, taking what the lender charged up to the last payment as settled; booking is cumulative and an
  instalment books what was missing. TDS for lenders that are parties (393(1) 5(iii), was 194A, above ₹10,000 a year), in the TDS returns.
- **Balance sheet**: principal due within twelve months is under short-term borrowings. Month end asks for the interest; audit data and the
  audit pack list the loans by lender, and instalments overdue (CARO).
- No cash for loans of ₹20,000 or more (sections 185 and 188 of the 2025 Act). Reminder 7 days before an instalment and once when late.
- Not in 11.2: loans given, overdraft and cash credit limits, GST on charges, interest added to the cost of an asset, foreign currency.

## As built: 11.3 investments and loans given (dd-1.50)
- **Investments**: deposits, funds, shares, bonds and others, entered by Accounts and approved by the owner or the GM; at cost (with charges) in
  the ledger of the kind. Already had: cost in Opening balances, compared on the list. Entries raised and posted by different people.
- **Income**: deposit interest compounding quarterly or by days, booked at month end; received interest and dividends with TDS kept back,
  matched with the tax statement. Broken early: what was booked too much is taken back.
- **Value**: a current investment is carried at the lower of cost and market price (the fall is taken back, never above cost); a long-term one
  only when the fall is not temporary (AS 13). Sold at the average cost; the gains list is first bought, first sold with the long-term line.
- **Balance sheet**: what matures or will be sold within a year is current investments; profit, loss and fall are under investing.
- **Loans given**: the loans engine the other way round (instalments, interest, early payment, new rate, write-off), long-term and short-term
  loans and advances; TDS kept back by the borrower.
- Not in 11.3: deposits as cash and bank balances (the CA may move the ledger's line), property and gold, mergers, rates of tax on gains.

## As built: 11.4 foreign currency (EXIM, dd-1.51)
- **Rates** entered by Accounts; the latest on or before a day. Customer and purchase orders in a currency (prices before tax); limits,
  credit, stock and budgets work in rupees at the order's rate. Bills at the rate of their own day, typed or found.
- **Settlement** in the currency on its own screen: the amount, the rupees in or out of the bank, the charges; the difference between the
  rupees of the bill and of the money is the exchange gain or loss, in the party's ledger and open items. What is left waits on account.
- **Purchase**: stock at the order's rate, the bill at its day's, the difference to exchange; no GST on a bill from abroad.
- **Month end**: open items at the closing rate, a draft journal (other person posts) that reverses the next day.
- **FEMA**: export bills not received within 9 months (setting) are marked. The 15 months of Nov 2025 went back to 9 in 2026.
- Not in 11.4: currency bank accounts and loans, forward contracts, quotes in a currency, TDS on payments abroad, rates fetched.

## As built: 11.5 consolidated accounts (dd-1.52)
- Seen from the company one works in; subsidiaries in full with minority interest, joint ventures by share of every line, associates by our
  share in one line. Set-up by the Accounts Manager, approved by the owner or the GM. Nothing is posted.
- Goodwill (or capital reserve) from the cost of the shares and the equity on the day they were bought; step-down companies by our share in
  all and the subsidiary that holds the shares. A company bought in the year counts from that day.
- Taken out: sales within the group, profit in stock held (estimate; the minority bears its share of what its own company sold), balances,
  staff transfers, loans and their interest. What the two sides disagree on is shown, not hidden.
- Adjustments by Schedule III line, approved, kept in later years when asked. Worksheet, print, Excel; last year when the books have it.
- Not in 11.5: companies kept elsewhere, foreign subsidiaries, changes of share, deferred tax, notes, Form AOC-1.
