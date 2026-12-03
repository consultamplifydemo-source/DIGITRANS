# Drop 23: spot and emergency purchases (design)

Agreed in chat with Amplify Consulting on 3 Dec 2026, from the meeting notes "Spot and Emergency Purchase Process".

## Why

Today spot and emergency are purchase-order tracks used by the Purchase department (`purchase_order.track` spot / emergency in
Purchase.gs: spot needs a justification, `purchase.spot_min_quotes` quotes, a registered vendor and approval one tier up;
emergency needs an oral approver, is approved at once and confirmed in writing within `purchase.emergency_record_hours`). The
business means something else: an ordinary employee buys a small thing themselves, often paying out of pocket, because it is
needed now (a part during a trip, a tarpaulin when a vehicle breaks down near Kollam, a client gift). These must be rare,
approved, capped, recorded in the store, and paid back properly, without making every shop a vendor.

## Goals

1. One new document, the **spot or emergency purchase** ("quick purchase" in code), raised by any employee, replacing the two
   purchase-order tracks.
2. **Spot:** proposer (the junior who needs it) + approver (a senior); approved in the system before buying; no quotes, no vendor,
   no item listing needed but the item always recorded; spending cap; capital items refused; a second spot buy of the same item by
   anyone in the company within the period refused.
3. **Emergency:** raised during or after the event, approver named and asked through the system (time-stamped), the buyer need
   not wait; confirmed afterwards; bill within 24 hours, no exceptions; invoice date may precede the record.
4. **Limits per person:** at most N spot and emergency purchases in a period (settings), rare by design.
5. **Paying:** the employee paid (Accounts records the bill against the purchase and repays by bank or with salary — not an
   expense claim), or Accounts pays the shop directly (above an amount, or by choice).
6. **Store record, always:** the store makes the entry when told, even when the goods never reach the store; who holds the item is
   recorded (issued to a person, employee asset in HR, or used up); gate details may be added later.
7. **Review** of every emergency after a set number of days, with what would prevent a repeat; a report by vehicle and kind for
   maintenance planning.
8. **Vendors:** a shop used more than three times in a period becomes a vendor waiting for registration.

## Non-goals

- Fuel, EV charging and travel costs: expense claims (refused here, with a pointer).
- Quotes, rate contracts, RFQs, three-way matching: the purchase-order route stays for everything planned.
- Payments in foreign currency; TDS on these bills (amounts are small; a shop above TDS limits should become a vendor).

## Anti-goals

- A spot purchase bought before its approval.
- A purchase that never reaches the store record, or an item whose holder is unknown.
- A late emergency bill silently accepted with no consequence.
- Every shop turned into a vendor record.
- A second meaning of "spot" or "emergency" left on the purchase order screen.

## Constraints

CLAUDE.md rules: one write path (`Tx.run`), the dictionary is the schema (new tables and columns in `spec_tables.py`, captions in
`wb.py` in en, hi, ml, `DT.DD_VERSION` raised, `setupAll`), soft delete, icon-first screens with at most six main actions, Help for
every screen (help guards), free-account quotas. Built on `main` after Drop 22 is merged (Drop 22 touches the same purchase
screens). Belongs to the Purchase desk part of Drop 22's products (and is hidden with it).

## Approaches considered

1. **Its own document (chosen by Amplify).** One record carries request, approval, bill, payment, store entry, holder and review.
2. Ask to buy → purchase order with a one-time vendor → goods receipt → supplier bill. Rejected: four documents and a vendor per
   shop, against "no vendor, no quotes, no item listing".
3. Expense claims with extra fields. Rejected: the notes say it is not an expense claim; a claim carries no store entry, holder or
   direct payment to a shop.

## Decided

### The document

`purchase.quick_purchase` (number series QP), kind `spot` or `emergency`, status:
`asked` → `approved` (spot) → `bought` (bill entered) → `stored` (store entry made) → `closed` (paid and, for emergency,
reviewed); also `turned_down`, `withdrawn`, `cancelled`. Emergency goes `asked` → `bought` directly (approval runs beside it).
Lines `purchase.quick_purchase_line`: item (from the list) or free text (description, unit), quantity, estimated rate, actual rate
from the bill, serial numbers (free text, one per piece), holder outcome.
Columns on the head include: proposer, approver, entered_by (when someone enters for another), reason, vehicle (free text, or a
fleet vehicle when FLT is on), purpose kind (repair, gift, safety, other: `quick.kinds` setting list), bill number, bill date, shop
name, shop phone, shop GSTIN, bill photo(s) (Drive, documents › quick purchases › YYYY-MM, as expense claims do), amount, GST on
the bill (input credit only when the shop's GSTIN is given and the bill is a tax invoice), paid_by (`employee` / `company`), the
employee owed, repayment way (bank / salary), stock reason (when the item is stocked), late flag, review fields.

### Spot rules

- Raised by any employee (right given to every role that can ask to buy) for themselves; the approver is chosen from people senior
  to the proposer: a higher authority level or the proposer's line manager (`dtLineManagers_`); never the proposer.
- Refused at once: amount over `quick.spot_cap` (₹5,000 to start); an item whose category's purchase class is capital (Drop 7's
  `dtPurchaseClass_`) or a free-text line the proposer marks as an asset; a purpose kind on `quick.refused_kinds` (fuel, EV
  charging: "Use an expense claim"); the person over `quick.per_person_limit` (2) spot + emergency purchases in
  `quick.period_days` (30); the same item (same item id, or the same free text by normalised words) bought as spot by anyone in the
  company within `quick.period_days` — "Ask to buy instead".
- Must be approved in the system before the bill: the bill date may not be before the approval time (the date, for bills that
  carry no time).
- The proposer or the approver enters the bill (number, date, shop, amount, photo).

### Emergency rules

- Raised by any employee, during or after the event, from a phone; or by someone else for them (`entered_by` recorded, the
  employee told).
- The approver is named; the system sends a notice and a message (X8 messages when on) at once; the edit log time of the ask is
  the proof. The approver later confirms or turns down in Approvals (as today's oral emergency confirmation). Turned down after
  buying: the purchase stands as a record, the employee is not repaid by default, Accounts decides; the edit log keeps it.
- Refused: purpose kinds on `quick.refused_kinds`; amount over `quick.emergency_cap` (₹50,000 to start); the person over the
  per-person limit (shared with spot); the person blocked (below).
- Invoice date may be earlier than the record; only emergency allows it. The entry time is kept (`created_at`) and searchable;
  no backdating.
- **Bill within 24 hours, no exceptions:** the bill must be entered within `quick.bill_hours` (24) of the purchase being raised. A
  bill entered later is still taken (the record must exist), marked `late`, the approver and their manager are told, and the
  person is **blocked** from raising another spot or emergency purchase until the review is done. A person at level L1 or L2 may
  lift the block early with a reason (logged, `purchase.quick_purchase.unblock`). The nightly job tells the employee and the
  approver when 20 hours pass with no bill.
- Stocked item: a stock reason is required (`not_where_needed` / `store_unreachable`, plus a note); FIFO is not applied to that
  stock.
- Accounts pays the shop directly above `quick.company_pays_above` (₹10,000); below it either way.

### Paying

- `paid_by = employee`: on Accounts recording the bill: Dr stock (for a stocked item the store brings in) or the item's expense
  ledger / Cr `ledger.employee_purchases` (new ledger "Owed to employees for purchases", current liabilities, a free code near
  2470). Repaid by bank (Dr that ledger / Cr bank) or with salary (payroll adds it to net pay like expense claims: `dtEclForPay_`
  pattern, shown apart on the payslip as "Purchases repaid").
- `paid_by = company`: Accounts records a payment to the shop from bank or cash; no party is made for the shop.
- Input GST taken only with the shop's GSTIN and a tax invoice; otherwise the GST is part of the cost.
- Rights: `purchase.quick_purchase.account` (Accounts records and pays).

### The store record

- When the bill is in, the store is told; Stores › Quick purchases to record lists what waits. The storekeeper makes the entry:
  item (maps free text to an item, or makes a non-stock record), quantity, cost from the bill, serial numbers, place, and the
  holder outcome per line:
  - **issued to a person** (returnable): goods in to the store's books and out to the person in one save, shown as held by them;
    the store can take it back (`issues` return path);
  - **employee asset**: an HR asset row against the employee (`assets.issue`, Hr.gs), which appears in their exit clearance;
  - **used up**: consumed (expense), recorded only.
- Gate entry details may be added later (optional fields on the store entry).
- The purchase reaches `closed` only once the store entry exists (and paid, and reviewed for emergency).

### Review and analysis

- Every emergency is reviewed after `quick.review_days` (7) by the approver's line manager, else the Purchase head: what happened,
  what would prevent a repeat (free text), optional action (a task through X5 when on). Review clears the block.
- Report: quick purchases by kind, vehicle, item, person, month; a register in Registers (purchase part) with Excel and PDF as
  Drop 22 gives every register.

### Vendors

- Each bill keeps the shop's name, phone and GSTIN. When the same shop (GSTIN, else phone, else normalised name) appears more than
  `quick.vendor_after` (3) times in `quick.vendor_days` (90), it is flagged for registration (see call 6 below) and holders of `mdm.vendor.review` are told. Never more than once per shop.

### What happens to today's tracks

- `spot` and `emergency` leave `purchase.allowed_tracks` choices and the purchase order form; orders already on those tracks stay
  readable and their pending confirmations still work. Settings `purchase.spot_min_quotes`, `purchase.spot_repeat_limit`,
  `purchase.emergency_record_hours` are retired from the Settings page. Temporary vendors (one emergency order) are retired; existing
  ones keep their state.

### Screens

- Mywork tile "Spot or emergency buy" (icon `bolt`): New spot / New emergency, my list, approvals waiting, enter the bill (camera).
- Approvals: spot and emergency requests (spot: approve / turn down; emergency: confirm / turn down).
- Stores: "Quick purchases to record".
- Accounts: "Quick purchase bills" (record, pay, repay).
- Purchase: a list of all, with the vendor suggestions.
- Help topic in three languages; Hindi and Malayalam captions.

## Calls made after the builder check (Claude's, for Amplify to check)

1. **Order of steps:** bill entered (employee) → store entry (store: maps the item, picks the holder outcome) → Accounts records
   and pays or repays → closed (emergency: after the review). Accounts can act only after the store entry, so nothing is paid
   for a purchase the store has not recorded. Status order: asked → approved (spot) → bought → stored → accounted → closed.
2. **Books by holder outcome** (posted when Accounts records, from the store's choices):
   - used up, or issued to a person: Dr the item's expense ledger (or the category's) / Cr owed to employee or bank; the item is
     not put into stock. "Issued to a person" is a custody record; taking it back later posts Dr stock / Cr that expense ledger
     at the bill's cost into the store picked (goods in, average cost follows).
   - employee asset: recorded in HR's asset list against the person; the cost goes to `ledger.capital_goods` (waiting to
     capitalise, picked up by Fixed assets › To capitalise, Drop 10.7) when the item's category is of the capital purchase class,
     else to expense.
   So "FIFO is not applied" needs nothing special: the item never enters stock unless taken back.
3. **Review:** due within `quick.review_days` (7) of the bill; may be done any time after the bill; the nightly job flags reviews
   overdue. The block lasts until the review (or an L1/L2 lifts it).
4. **Input GST:** the shop's GSTIN is carried on the tax line; these bills appear in the input-GST listing and GSTR-2B matching like
   supplier and expense bills, so with `gst.itc_2b_only` = yes the credit is claimed only when matched.

5. **Emergency approver** (decided by Amplify, 3 Dec 2026): as for spot, anyone senior to the buyer — a higher authority level
   or their line manager. The old right `purchase.purchase_order.emergency` is no longer needed for it.
6. **A shop used more than `quick.vendor_after` times:** it is put on the Purchase head's list "Shops to register" (told once);
   one tap opens the vendor form filled with the shop's name, phone and GSTIN, completed through the usual party save. No vendor
   is made with missing fields (the notes' "automatically" is met by the automatic flag and the filled form).

## Left to the builder

- Exact column names, captions, icons and screen layout (phone first).
- The ledger code for `ledger.employee_purchases`.
- Normalising free-text item names and shop names for the repeat and vendor rules.
- How the store's "issued to a person" reuses the existing issue tables.
