# Test copy: scenario diagnostic, 4 December 2026

The hosted test copy (`DigiTrans/test`, deployment @69, dictionary dd-2.91) as it stands today: what scenarios have put into it, what each did, which branches were tried, what was observed, and which departments have no scenario there yet. Every name and number in the scenarios is made up.

## 1. The test copy today

Read on 4 Dec 2026 with `healthCheck` (clasp, test login).

| Check | Result |
|---|---|
| Code and sheets | dd-2.91 both, so setupAll has run on the current code |
| Settings, ledgers and number series of the latest drops | All present (rule 37, loss reversal, booking, quick purchases; ledgers 1497, 2465, 2475, 2478, 5425; series TI, APT, BKG, QP) |
| Purchase order tracks | direct, standard, rfq (spot and emergency retired by Drop 23) |
| Background jobs | 46 recorded, every last run `ok` |
| Nightly integrity check (01:23 today) | 0 issues; edit-log chain 75 rows checked |
| Typed text starting with a small letter | none |

Each scenario run also ended with its own closing check: every save found in the edit log, books balanced to ₹0, stock account equal to stock value, integrity clean. All three passed.

## 2. Scenarios run on the test copy

| # | Scenario | When | Code then | Steps | Saves | Departments touched | Result |
|---|---|---|---|---|---|---|---|
| 1 | Manufacturing pack, Kerala Steelcraft Industries | 28 Nov 2026 | dd-1.75 → 1.76 | 228 + closing check | 419 | Setup, masters, purchase, stores, quality, production, sales, accounts, HR | All as expected (see 4.1 for the interruption) |
| 2 | RFQ comparison with weightage | 29 Nov 2026 | dd-2.04 | 45 + closing check | 39 | Purchase, stores, Accounts (vendor checks) | All as expected |
| 3 | Spot and emergency purchases (test-copy version) | 4 Dec 2026 | dd-2.91 | 85 + closing check | 50 | Purchase, stores, Accounts, HR, payroll | All as expected (see 4.2) |
| 4 | A delivery rejected | 4 Dec 2026 | dd-2.91 | 22 + closing check | 16 | Purchase, stores, quality | All as expected |
| 5 | A bill's rate over the order | 4 Dec 2026 | dd-2.91 | 31 + closing check | 16 | Purchase, Accounts | Behaviour right; 8 figure checks differed (see 3.4) |

411 steps in all and 540 saves, made by about 30 made-up people and the DigiTrans account.

## 3. What each scenario did, by department

### 3.1 Manufacturing pack (scenario 1)

A steel furniture maker near Kochi, set up and run for about three weeks.

**Setup (20 steps)**
- Actions: `modules.apply`, `settings.list/save`, `users.save` (15 people: owner, GM, Accounts manager, accountant, cashier, purchase executive, store manager, two storekeepers, two production supervisors, sales manager, two sales executives, HR manager), `imports.run`.
- Done: DigiTrans switched on production, material planning, batches, expiry, job work and quality checks; party documents set not required; item categories imported from Excel.

**Masters (75 steps)**
- Actions: `imports.run` (items in 5 parts, 15 vendors, 25 customers with credit limits and terms, opening stock in 5 parts, opening dues), `hsn.list/save`, `parties.list/verify`, `items.list`, `checklists.save`.
- Done: Accounts set 18 % on 14 HSN codes as checked (no item left with an unchecked rate); Accounts verified all 40 parties; 66 items opened at cost; 3 customers' and 2 vendors' old dues brought in; receiving checklists set on three CR sheet sizes.

**Purchase, stores and quality (39 steps)**
- Actions: `requests.save`, `quotes.save`, `po.save`, `approvals.list/decide`, `po.get`, `grn.create`, `inspect.pending/save`, `pbills.create`, `payments.create`.
- Branches tried:
  - Three quotes, the order placed on the lowest landed cost.
  - Approval by amount at two levels: orders under ₹2,00,000 approved by the store manager, the ₹2,05,320 sheet order by the owner.
  - Inspection outcomes: all accepted (grey powder, 100 kg); part rejected (ivory powder, 78 kg kept, 2 kg rejected for a torn bag); graded acceptable with an optional point left blank (CR sheet 1.2 mm at 1.13 mm); a mandatory point rejected (CR sheet 0.8 mm measured 0.71 mm), so the whole 2,000 kg was rejected and a return note made.
  - Goods received in two batches.
  - Supplier bill for the accepted quantity only, then a bank payment.
- Observed: stock after each receipt as expected (grey powder 100 kg at ₹36,000; CR 1.0 mm 5,500 kg; CR 1.2 mm 4,000 kg; CR 0.8 mm unchanged at its opening 2,500 kg after the rejection); one return note to Cochin Iron and Steel.

**Production (43 steps)**
- Actions: `prod.bomSave/bomApprove`, `prod.woSave/woRelease`, `prod.issue`, `prod.output`, `prod.close`.
- Branches tried:
  - 8 bills of material, each approved by the GM (not the writer).
  - Material taken by the bill as output is made (backflush) and given by the store up front.
  - Output in two parts (40 then 20 panels).
  - Output with a reject (9 racks good, 1 weld crack).
  - A batch item taken from its batch (ivory powder).
  - A sub-assembly feeding the next order (panels into racks).
  - An order closed early with a reason (4 of 6 cabinets).
- Observed: 60 panels made, 10 left after racks; CR 0.8 mm down to 2,232.88 kg; ivory powder down to 70.5 kg; work in progress in the books back to ₹0 after the orders closed.

**Sales (30 steps)**
- Actions: `cq.save/send/order`, `orders.save/confirm/get`, `approvals.list/decide`, `receipts.create`, `deliveries.pending/create`, `invoices.create`, `credit.sources/save/awaited/receive/post`, `mrp.run/make`.
- Branches tried:
  - Quotation at 2 % off, sent, turned into the order.
  - Credit hold on confirmation (old bill unpaid), released by the Accounts manager once the customer paid the ₹1,18,000.
  - A discount of 8 % above the executive's limit, approved by the sales manager.
  - Delivery, bill and receipts by bank, cheque and UPI (one on account).
  - A sales return of one dented almirah: credit note, counted in by the store as damaged (not back into stock), posted by Accounts.
  - Material planning for an order of 10 six-shelf racks: 10 racks and 50 panels short, two planned work orders made.
- Observed: 7 racks left after sending 8; credit note ₹12,810.08; work orders WO/2026-27/0007 and 0008.

**Accounts (6 steps)**
- Actions: `vouchers.lookups/save/post`.
- Branches tried: an expense bill (machine servicing) and a bank payment voucher (telephone ₹2,360), each entered by the accountant and posted by the Accounts manager.

**People and HR (15 steps)**
- Actions: `imports.run` (designations, positions, 12 factory workers), `orgchart.get`, `positions.approve`, `employees.list`, `att.mark`.
- Branches tried: positions waiting until the GM opens them (7 opened); attendance marked by hand as present on shift A, late in on shift B, and absent.

### 3.2 RFQ comparison (scenario 2)

- Actions (22 kinds): `items.save/verifyTax`, `parties.save/verify`, `po.save/submit`, `grn.create`, `scores.compute`, `requests.save`, `rfq.save/issue/get/evaluate/weights/award`, `quotes.save` and others.
- Set-up: 5 people, an item, 3 vendors added by Purchase and verified by Accounts; one vendor delivered on time and one late this month, then ratings worked out (the third vendor is new, with no rating).
- Branches tried:
  - RFQ 1: three quotes differing in rate, freight, days and credit; Compare and choose shown with the company's weights; left waiting for a person to choose on the screen.
  - RFQ 2: its own weights (delivery 60, credit 10, vendor 30); awarding a quote that is not the lowest landed cost without a reason was refused ("This is not the lowest landed cost (₹34,250.00): say why"); awarded with a reason; the purchase order from the award sent.
- Observed: orders below the first approval limit were approved at once.

### 3.3 Spot and emergency purchases (scenario 3)

The test-copy version of the Drop 23 scenario (`tests/scenarios/cases/quick-buy-test.js`).

- Actions (32 kinds): `jobroles.apply`, `users.save`, `worksites.save`, `designations.save`, `orgchart.get`, `positions.save`, `employees.save`, `items.save`, `quick.approvers/save/get/bill/toStore/store/account/review/repay/takeBack`, `approvals.list/decide`, `pay.salarySave/salaryDecide/calc/approve/authorise/post`, `registers.run`.
- Branches tried:
  - A spot approved by the line manager before buying, paid by the employee, issued to him, repaid by bank, later taken back into stock.
  - A spot with the shop's GSTIN on a tax invoice (input GST taken), used up, repaid with salary.
  - An emergency confirmed after it was raised, recorded as the employee's asset with a serial, reviewed by the Purchase head, repaid with salary.
  - An emergency above ₹10,000 paid by the company from the bank, reviewed, closed.
  - Refusals, each with its own message: a spot for diesel (expense claim instead); a spot over ₹5,000; the bill before the approval; Accounts before the store entry; the employee saying he paid above ₹10,000; Accounts without naming the bank; taking the same goods back twice.
- Observed: Owed to employees for purchases went ₹0 → ₹2,680 → ₹5,080 → ₹3,580 → ₹0; input CGST and SGST each up ₹990; the tarpaulin back in stock as 1 at ₹1,500; register 10.29 lists the 4 purchases.

### 3.4 The two cases first proven on the simulator (scenarios 4 and 5)

**A delivery rejected** (Vembanad Steels, 100 kg MS sheet 2 mm)
- Actions: `users.save`, `items.save`, `checklists.save`, `parties.save/verify`, `po.save/submit`, `grn.create`, `inspect.pending/save`, `@stock`, `@count`.
- Branch: thickness is a mandatory point (1.9–2.1 mm, good 1.95–2.05); measured 1.7 mm, so the whole 100 kg was rejected whatever the optional packing point said.
- Observed: nothing went into stock (0 kg, ₹0); one return note made.

**A bill's rate over the order** (Periyar Copper Works, 100 kg copper wire ordered at ₹250, billed at ₹254)
- Actions: `settings.list`, `items.save`, `parties.save/verify`, `po.save/submit`, `grn.create`, `pbills.create`, `pbills.release` (accepting the difference), `@ledger`, `@stock`.
- Branches: the tolerance is the larger of 0.5 % and ₹1 a unit (₹1.25), so ₹4 over held the bill; the Accounts manager who entered it was refused when accepting the difference ("someone else must accept"); accepting without a reason was refused; the Purchase manager accepted it with a reason and it posted.
- Observed, and why 8 figure checks differed:
  - **6 differed only because the test copy already holds other entries.** The case expected the balances of a fresh system. The changes were right: goods received, bill pending, went −₹25,000 then back; the payables rose by exactly ₹29,972 once the bill posted and not while it was held; input CGST and SGST each rose ₹2,286.
  - **2 differed because the case was written before Drop 19.84.** Since 19.84, a rate difference accepted on goods still in stock goes into their value, not to price differences. So the copper stands at ₹25,400 and price differences took ₹0, which is the current rule. The case failed the same way on the simulator; its expectations are now updated (`tests/scenarios/cases/bill-rate-over.js`) and it passes there again.

## 4. Observations

### 4.1 Things to know about the test copy's data
1. **November 2026 payroll is posted on the test copy.** Scenario 3 calculated, approved, released and posted the November run so Mini's purchases could be repaid with her salary. Only Mini had an approved salary, so the run has one payslip, but the month's run exists and November attendance is locked. A later November payroll test on this copy will meet that run.
2. **Data made under older rules.** Scenarios 1 and 2 ran on dd-1.76 and dd-2.04; the code is now dd-2.91. Their records have not been run again under the newer rules; the nightly integrity check (books, open items, stock, edit-log chain) still passes on them.
3. **Left open on purpose.** RFQ 1 is waiting for someone to choose; the Ernakulam Warehousing order and the two planned work orders from material planning are open; a filing-cabinet order was closed early. These are there to try on the screens.
4. **The pack runs once.** It stops at its first step if Lulu Office Systems already exists, so it cannot be run again on this copy without doubling every figure.

### 4.2 How the runs went
1. **Scenario 1 was cut once.** The first run stopped at step 110 (entering Coastal's bill) with "session ended": the person's sign-in timed out during a long run. It was resumed from that step; no save was repeated.
2. **Scenario 3 needed a change for this copy.** The test copy already has an org chart with one top position (Shop supervisor, vacant), and only one position may report to nobody, so the first run was refused at step 12. The new supervisor's position was placed under it and the run resumed.
3. **The clock cannot be moved on the test copy.** The late bill (over 24 hours), the block on the buyer, the refusal to raise another and the lifting of the block by an L2 manager are proven on the simulator only.

### 4.3 Speed on the test copy
Times as the scenario engine measured them inside Apps Script, sign-in excluded.

| Kind of step | Usual time |
|---|---|
| Reads (`@stock`, `@ledger`, `@row`) | 0.2–2.5 s |
| Ordinary saves (orders, bills, approvals, quick purchases) | 5–15 s |
| Saves that post several journals (payroll post, credit note, order confirm) | 10–21 s |
| Excel imports of 15 rows | 1–3.5 min each |

Many ordinary saves are above the 10-second goal in CLAUDE.md. Part of it is the cold start of each `clasp run` batch, which a person on the web app pays less often; it is worth measuring on the screens before drawing conclusions.

### 4.4 Small things noticed
- The test-copy version of scenario 3 still labels step 44 "At 10:30 pm Mini raises an emergency" though the clock is not moved there.
- No finding in any of the three runs: every step did what it was expected to do, and every refusal tried was refused with a message a person can act on.

## 5. Scenarios run on the simulator only

| Scenario | Steps | What it proves | Why not on the test copy |
|---|---|---|---|
| Spot and emergency, full (`quick-buy.js`) | 77 | Everything in scenario 3 plus the late bill, the block and lifting it | Moves the clock |

## 6. What has no scenario on the test copy yet

Everything below works in the simulator tests (`npm test`), but none of it has records on the test copy from a scenario.

| Department | Not yet exercised there |
|---|---|
| Purchase | Rate contracts; vendor lifecycle and vendor portal; gate entry; lab sampling and quality claims; bill disputes, debit notes; landed cost and freight; job work; vendor scores beyond one month; advances against an order; MSME late payments; bill of entry (imports) |
| Stores | Locations, put-away, transfers between branches, stock adjustments, stock counts (cycle, full), pick lists and packing, labels, batch recall, storage readings, day-end count, serial numbers |
| Sales | Leads; point of sale; agreements and recurring billing; project billing and timesheets; tickets and service jobs; commission; direct bill (Drop 22.1); foreign-currency orders; cheque bounce, refunds |
| Accounts | Bank reconciliation, post-dated cheques; GST returns and e-invoice files; TDS and TCS returns; fixed assets and depreciation; month and year end; budgets; loans taken and given, investments; foreign currency; statements and ageing; petty cash; expense claims; final statements; audit room |
| People and HR | Leave; attendance by check-in with photo and place; overtime; loans and advances; recruitment; reviews, training, workforce plans, feedback, awards; exits and settlement; statutory returns; payroll for the factory workers (they have no salaries) |
| Group | A second company, staff transfers, trading between group companies, group report, consolidated accounts |
| Admin | Products and parts (Drop 22), copy and reset, archive, job roles switched, access overrides |
| Industry modules | All 21 (rentals, fleet, kitchen, bookings, appointments, patients, and the rest) and the online booking page |

## 7. Suggested next scenarios for the test copy

In the order they would add the most:
1. **A month-end pack for Accounts:** bank reconciliation against a statement, GST returns for November, TDS challan, depreciation, month lock. Builds on the pack's November books.
2. **An HR month:** salaries for the 12 factory workers, leave, overtime and a December payroll (November is already posted).
3. **A stores pack:** locations and put-away, a cycle count with a difference, a transfer, a pick list for a delivery.
4. **A sales pack beyond orders:** leads to quotation, a counter sale, a cheque bounce, a foreign-currency export order.
