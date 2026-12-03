# Drop 23: spot and emergency purchases — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Any employee can raise a spot purchase (approved before buying, capped, no quotes or vendor) or an emergency purchase
(approved by phone and confirmed later, bill within 24 hours), the store records every one and who holds the item, Accounts repays
the employee or pays the shop, emergencies are reviewed, and the old spot and emergency purchase-order tracks are retired.

**Architecture:** One new document, `purchase.quick_purchase` with lines, in a new `src/QuickBuy.gs` (actions `quick.*`, approval
handler `QUICK_SOURCE_` plugged into `dtApprovalSource_`, nightly step `dtQuickNightly_`). Postings go through `Ledger.post` with
`fin.journal_tax_line` rows carrying the shop's GSTIN, so input GST and GSTR-2B matching pick them up unchanged. HR assets, payroll
repayment and stock goods-in reuse `apiAssetIssue_`, the `dtEclForPay_` pattern and `Stock.move`.

**Tech Stack:** Google Apps Script (`src/*.gs`), one-page UI `src/Index.html`, Node simulator tests `tests/sim`, Playwright screen
tests (`tests/sim/uikit.js`), dictionary generator `tools/dictionary` (`spec_tables.py`, `wb.py`, `export_gs.py`; run with
`python`).

**Spec:** `work/drop23/spot-emergency-design.md` (approved 3 Dec 2026).

## Global Constraints

- Built on `main` after Drop 22 is merged; branch `drop23`. Push to the demo only on Amplify's word; after the build: test copy
  push, `setupAll` until `[]`, redeploy.
- One write path (`Tx.run`); the dictionary is the schema (tables, columns, rights, series, captions in en, hi, ml; `DT.DD_VERSION`
  raised; upgrade step in `dtUpgrade_` for settings, ledger and series, each step checking before it writes).
- Settings (Settings › purchase), starting values: `quick.spot_cap` 5000, `quick.emergency_cap` 50000,
  `quick.company_pays_above` 10000, `quick.per_person_limit` 2, `quick.period_days` 30, `quick.bill_hours` 24,
  `quick.review_days` 7, `quick.vendor_after` 3, `quick.vendor_days` 90, `quick.kinds` (repair, gift, safety, other),
  `quick.refused_kinds` (fuel, ev_charging).
- Approver for both kinds: a person senior to the buyer (higher authority level, or a line manager from `dtLineManagers_`), never
  the buyer; never the DigiTrans account unless no client user qualifies.
- Spot: approved in the system before the bill (bill date not before the approval). Only emergency allows a bill date before the
  record. The entry time (`created_at`) is kept and searchable; no backdating.
- Late emergency bill (after `quick.bill_hours` from raising): taken, marked late, approver and their manager told, the person
  blocked from raising another until the review; L1 or L2 may lift the block with a reason (`purchase.quick_purchase.unblock`).
- Order: bought → stored (store) → accounted (Accounts) → closed (emergency also reviewed). Accounts cannot act before the store
  entry.
- Free text everywhere starts with a capital (`dtCapsRow_`); every new free-text column goes into `CAPS_NAMES_` or `CAPS_KEEP_`
  (`tests/sim/caps.js`).
- The new tables belong to the Purchase desk part of Drop 22 (`src/Parts.gs`), plus the store entry to `stores`/`onhand` and the
  Accounts step to `accounts`/`bills`.
- Icon-first, at most six main actions a screen, phone first; Help topic in three languages; all guards green.

## Review Focus

1. An emergency raised by someone else for an employee in hospital: the employee is the buyer, the limit and block count against
   the employee, the entry shows who entered it (Task 2 test).
2. A free-text spot item worded differently the second time ("Tarpaulin 10x12" / "tarpaulin 10 x 12"): still caught by the repeat
   rule (Task 2 test).
3. A bill photo upload that fails after the save: no half-saved bill (files saved before the lock, binned on failure, as expense
   claims do) (Task 3 test).
4. An approver turning down an emergency after the money was spent: the record stands, the employee is not repaid by default,
   Accounts may still repay with a reason (Task 5 test).
5. Two quick purchases from the same shop typed with and without its GSTIN: counted as one shop for the vendor rule when the phone
   matches (Task 6 test).

---

### Task 1: The tables, settings and skeleton

**Files:**
- Modify: `tools/dictionary/spec_tables.py` (tables `purchase.quick_purchase`, `purchase.quick_purchase_line`; document type
  `quick_purchase`; rights `purchase.quick_purchase.view/create/edit/approve/unblock/store/account/review`), `tools/dictionary/wb.py`
  (role rights: every role that can ask to buy gets view/create; store manager and storekeeper `store`; Accounts manager and
  accountant `account`; L1/L2 roles `unblock`; tile `quick_buy` group mywork icon `bolt`; captions `qb.*`), `src/Util.gs`
  (`DT.DD_VERSION`), `src/Seed.gs` (upgrade step: settings above, series QP `QP/{FY}/####`, ledger "Owed to employees for purchases"
  `ledger.employee_purchases` in current liabilities at a free code near 2470)
- Create: `src/QuickBuy.gs` (`QUICK_ACTIONS` registered in `api()` like the other `*_ACTIONS`; `quick.list`)
- Test: `tests/sim/drop23.js` (add to `package.json` after drop22 tests); `tests/sim/loadorder.js` passes

**Interfaces:**
- Produces: tables with head columns: `qp_no`, `kind` (spot/emergency), `status` (asked, approved, bought, stored, accounted,
  closed, turned_down, withdrawn, cancelled), `buyer_user_id`, `entered_by`, `approver_user_id`, `approved_at`, `decision_note`,
  `purpose_kind`, `reason`, `vehicle`, `stock_reason`, `stock_note`, `est_amount`, `bill_no`, `bill_date`, `bill_entered_at`,
  `shop_name`, `shop_phone`, `shop_gstin`, `bill_files`, `amount`, `gst_amount`, `paid_by` (employee/company), `repay_way`
  (bank/salary), `late`, `blocked`, `unblocked_by`, `unblock_reason`, `stored_by`, `stored_at`, `gate_ref`, `journal_entry_id`,
  `repaid_at`, `review_due`, `reviewed_by`, `reviewed_at`, `review_note`, `vendor_flagged`; lines: `quick_purchase_id`, `line_no`,
  `item_id`, `description`, `uom_code`, `qty`, `est_rate`, `rate`, `tax_code_id`, `serials`, `outcome` (issued/asset/used),
  `holder_user_id`, `asset_issue_id`, `taken_back_at`, `taken_back_loc_id`.
- Produces: `quick.list {mine?, status?, kind?}` → rows for the person's scope (own; approver's waiting; store's waiting; Accounts'
  waiting; Purchase sees all with `purchase.quick_purchase.approve` or view-all).

- [ ] **Step 1:** test: after setup the two tabs exist, the settings read their starting values, series QP and the ledger exist,
  `quick.list` answers `[]`, a second `setupAll` changes nothing.
- [ ] **Step 2:** run `node tests/sim/drop23.js` — Expected FAIL.
- [ ] **Step 3:** implement; regenerate the dictionary (`python build.py && python wb.py && python export_gs.py dd-<next>`).
- [ ] **Step 4:** run drop23.js, loadorder.js, captions.js, caps.js, upgrade7.js — Expected PASS.
- [ ] **Step 5:** commit `Drop 23: quick purchase tables and settings`.

### Task 2: Raising and approving

**Files:** `src/QuickBuy.gs` (`quick.save`, `quick.submit`, `quick.withdraw`, `QUICK_SOURCE_`), `src/Purchase.gs`
(`dtApprovalSource_` returns `QUICK_SOURCE_` for `purchase.quick_purchase`)
**Interfaces:**
- Produces: `quick.save {id?, kind, buyerId?, approverId, purposeKind, reason, vehicle?, lines:[{itemId?|description, uom, qty,
  estRate}], stockReason?, stockNote?}` → `{id, no}`; `quick.approvers {buyerId}` → people who may approve; `dtQuickSenior_(buyer,
  person) -> bool`; `dtQuickCount_(buyerId, now) -> number` (spot + emergency raised in `quick.period_days`, not withdrawn or
  turned down before buying); `dtQuickItemKey_(line) -> string` (item id, else normalised words of the description: lower case,
  letters and digits, spaces removed between a number and x).

- [ ] **Step 1:** tests (spot): proposer L4 asks approver L3 → approval raised to that approver only; approver L4 or self refused;
  ₹5,001 refused (cap); an item of a capital-class category refused; purpose `fuel` refused with "expense claim"; a third purchase
  in 30 days refused; a second spot of "Tarpaulin 10x12" by another person within 30 days refused ("Ask to buy instead"), and of
  "tarpaulin 10 x 12" too; approve → status approved; turn down → turned_down. (emergency): raised and at once `bought`-ready
  (status `asked`, the bill may follow), the approver told with a notice (and an X8 message when X8 is on), `quick.save` by a
  colleague with `buyerId` = the employee counts the limit against the employee and records `entered_by`; ₹50,001 refused; a
  stocked item without a stock reason refused; confirm / turn down in Approvals after the bill.
- [ ] **Step 2:** run — FAIL. **Step 3:** implement. **Step 4:** run drop23.js, drop5.js, drop51.js, drop1953.js — PASS.
- [ ] **Step 5:** commit `Drop 23: raise and approve`.

### Task 3: The bill, lateness and the block

**Files:** `src/QuickBuy.gs` (`quick.bill`, `quick.unblock`, `quick.file`, `dtQuickNightly_`), `src/Setup.gs` (nightly and
dispatcher step `quick` through `Jobs.run`)
**Interfaces:** `quick.bill {id, billNo, billDate, shopName, shopPhone?, shopGstin?, amount, gstAmount?, paidBy, lines:[{id,
rate, serials?}], files:[{name, data, mime}]}`; `dtQuickBlocked_(buyerId) -> row|null`.

- [ ] **Step 1:** tests: spot bill dated before approval refused; emergency bill dated the day before raising accepted; bill
  entered 25 hours after raising → `late`, `blocked`, approver and approver's line manager told, the buyer's next `quick.save`
  refused naming the block; `quick.unblock` by L3 refused, by L2 with a reason works and is logged; paid_by forced to company above
  ₹10,000; a failed file save leaves no bill (simulate a Drive failure as drop1021 does); nightly at 20 hours with no bill tells the
  buyer and approver once.
- [ ] **Step 2–4:** FAIL, implement, PASS (drop23.js, drop1021.js, drop61.js).
- [ ] **Step 5:** commit `Drop 23: bills and the 24-hour rule`.

### Task 4: The store entry

**Files:** `src/QuickBuy.gs` (`quick.toStore`, `quick.store`, `quick.takeBack`), uses `apiAssetIssue_` (Hr.gs) and `Stock.move`
**Interfaces:** `quick.store {id, lines:[{id, itemId?, outcome, holderId?, serials?, locId?}], gateRef?}` → status `stored`;
`quick.takeBack {lineId, locId}`.

- [ ] **Step 1:** tests: the store is told when a bill is entered and `quick.toStore` lists it; storing maps a free-text line to an
  item; outcome `asset` creates an HR asset row for the holder that appears in `exit.get` clearance; `issued` records the holder;
  `used` records only; no stock moves on storing; `takeBack` of an issued line moves the quantity into the store at the bill's rate
  (Dr stock / Cr the expense ledger it was booked to) — only after Accounts recorded it; Accounts' actions refused before stored.
- [ ] **Step 2–4:** FAIL, implement, PASS (drop23.js, drop85.js, drop91.js).
- [ ] **Step 5:** commit `Drop 23: store entry and holders`.

### Task 5: Accounts records, pays and repays

**Files:** `src/QuickBuy.gs` (`quick.account`, `quick.repay`), `src/Payroll.gs` (repayment with salary, as `dtEclForPay_`),
`src/Exit.gs` (a settlement carries unpaid repayments like claims)
**Interfaces:** `quick.account {id, ledgerByLine?, note?}` posts one journal: Dr per line (expense ledger of item/category; outcome
`asset` with a capital-class category → `ledger.capital_goods`) and input GST (journal_tax_line with `party_gstin` = shop GSTIN, only
with a GSTIN) / Cr `ledger.employee_purchases` (paid_by employee) or the bank or cash account chosen (company); status `accounted`.
`quick.repay {ids, way: 'bank'|'salary', bankAccountId?}`; `dtQuickForPay_(emp)`, `dtQuickPaid_(tx, d, slipId, date, jeId)`.

- [ ] **Step 1:** tests (figures by hand): a ₹1,180 bill with GSTIN, 18 %: Dr expense ₹1,000, input CGST ₹90, SGST ₹90 / Cr owed
  ₹1,180; listed in input GST for the month with the shop's GSTIN; without GSTIN: Dr expense ₹1,180; repay by bank: Dr owed / Cr
  bank; repay with salary: payslip shows "Purchases repaid ₹1,180" outside gross, posting clears the owed ledger; company paid:
  Cr bank, nothing owed; an emergency turned down after buying is not repayable without a reason, then repayable; a capital laptop
  bought as emergency asset posts to capital goods and shows in Fixed assets › To capitalise.
- [ ] **Step 2–4:** FAIL, implement, PASS (drop23.js, drop83.js, drop1021.js, drop105.js, drop107.js).
- [ ] **Step 5:** commit `Drop 23: accounts and repayment`.

### Task 6: Review, report and shops to register

**Files:** `src/QuickBuy.gs` (`quick.review`, `quick.shops`, `dtQuickShopKey_`), `src/Registers.gs` (register 10.28 Quick
purchases, filters from/to/kind/person/vehicle), `src/Parts.gs` (the new tables' parts)
**Interfaces:** `quick.review {id, note, action?}` (approver's line manager, else holders of the Purchase head job role);
`quick.shops` → shops used more than `quick.vendor_after` times in `quick.vendor_days`, each with a `prefill` for the party form.

- [ ] **Step 1:** tests: review due 7 days after the bill; overdue flagged by the nightly job; review clears the block and closes an
  accounted emergency; the register lists kind, vehicle, purpose, amount, late; a shop on four bills (two with GSTIN, two without but
  the same phone) is flagged once and its holders of `mdm.vendor.review` told once; parts: hidden in the Sales product, visible in
  Purchase desk.
- [ ] **Step 2–4:** FAIL, implement, PASS (drop23.js, drop22.js, drop52.js).
- [ ] **Step 5:** commit `Drop 23: review, register, shops`.

### Task 7: Retire the old tracks

**Files:** `src/Purchase.gs` (tracks `spot`/`emergency` refused on new orders; orders already on them readable, their pending oral
confirmation still decided), `src/Admin.gs` (settings `purchase.spot_min_quotes`, `purchase.spot_repeat_limit`,
`purchase.emergency_record_hours` off the page; `purchase.allowed_tracks` choices without spot/emergency), `src/Sourcing.gs`
(temporary vendors: no new ones), `src/Index.html` (track picker), `src/Help.gs` (+hi, ml: buy topic), seed step (drop spot and
emergency from each company's `purchase.allowed_tracks` value)
- [ ] **Step 1:** tests: `po.save` with track spot refused pointing to Spot or emergency buy; an existing emergency order's
  confirmation still works; settings page lacks the three keys; drop51 updated where it raised spot/emergency orders (move those
  checks to drop23 equivalents).
- [ ] **Step 2–4:** FAIL, implement, PASS (drop23.js, drop51.js, drop5.js, help.js, helpaudit.js, helpflow.js).
- [ ] **Step 5:** commit `Drop 23: old tracks retired`.

### Task 8: Screens and Help

**Files:** `src/Index.html` (`PAGES.quickBuy`: New spot / New emergency, mine, to approve; `PAGES.quickForm` phone-first with
camera for the bill; `PAGES.quickView`; Stores › Quick purchases to record; Accounts › Quick purchase bills with record, pay,
repay; Purchase › all and Shops to register opening the party form filled), `src/Help.gs`, `HelpHi.gs`, `HelpMl.gs` (topic
`quick_buy`, how-tos, the p2p flowchart box), `wb.py` captions
- Test: `tests/sim/ui23.js` (phone, Malayalam employee raises an emergency at night with a photo; Hindi approver confirms; store
  records; Accounts repays; no sideways scroll)
- [ ] **Step 1–4:** ui23 FAIL, implement, PASS with help.js, helpaudit.js, helpfull.js, helpflow.js, captions.js, capscrawl.js.
- [ ] **Step 5:** commit `Drop 23: screens and help`.

### Task 9: Passes and the test copy

- [ ] Pass 1: the whole flow of each kind by several roles through `api()` (scenario case `tests/scenarios/cases/quick-buy.js`).
- [ ] Pass 2: every refusal of the design reached once from the screen (`buttoncrawl.js` over drop23 data).
- [ ] Pass 3: books: integrity check clean; owed ledger = unpaid repayments; input GST equals the bills with GSTIN.
- [ ] Pass 4: products: hidden in Sales and Accounts products except the Accounts step; visible in Purchase desk.
- [ ] Pass 5: cost meter: no extra reads or cache trips on other actions.
- [ ] Full suite green; CLAUDE.md Files row for QuickBuy.gs and a Status entry; test copy push, `setupAll` until `[]`, deploy,
  `healthCheck` clean; commit `Drop 23: passes`.
