# Drop 9.4: Counting (detail design)

Status: built and tested, 21 Nov 2026; pushed and deployed on 21 Nov 2026 (deployment @26). Stage 9.4 of `wms-design.md`: stock counts of a place (full, cycle, spot), a freeze on
the places being counted (decided 20 Nov 2026: only the stores being counted, not the whole company), blind counts,
recounts, variances turned into a stock adjustment with the usual approval, and a cycle plan driven by ABC classes.
The day-end count (`stock.mode = daily_count`, Drop 5.2) stays as it is; this works in either stock mode.

## 1. A count
`purchase.physical_count` (number `CNT/{FY}/####`, document type `physical_count`):
- **Kind:** `full` (everything held in the place and the places inside it; a periodic count is a full count done at
  month or year end), `cycle` (the items due by the cycle plan, or a category, or an ABC class), `spot` (a few items
  picked by hand when there is a doubt).
- **Place:** one place; the count covers it and every place inside it that holds stock (goods in transit, at a job worker
  or at a customer's are not there and are left out).
- **Blind** (setting `count.blind`, yes to start): the people counting do not see the book quantity; the reviewer does.
- **Freeze** (setting `count.freeze_full`, yes: full counts freeze; cycle and spot counts may): while the count is open,
  no goods of the counted items move in or out of the counted places (receipts, issues, deliveries, transfers,
  adjustments are refused with the count number). Other places and other items move as usual. Sending the count
  lifts the freeze.
- **Status:** `counting` → `review` (sent by the counter) → `adjusting` (the adjustment waits for approval) → `closed`;
  `cancelled` from counting or review. A recount sends chosen lines back to counting.

## 2. Lines
`purchase.physical_count_line`: item, place, batch, book quantity, counted quantity, counted by / at, first count (kept
when a recount is asked), variance quantity and value, found (a line the counter added), batch number and dates for
goods found of a batch item, status `pending` / `counted` / `recount`, note.
- When the count starts, a line is made for every item, place and batch holding stock in scope. An item in a cycle or
  spot count with no stock there gets one line at the place, book 0.
- The counter enters each line (saved as they go; 0 for nothing there) and may add goods found that are not listed.
- The book quantity is taken again when a line is counted, so a count without a freeze still compares like with like:
  the variance is counted − book at that moment, posted as a change, not a new balance.
- **Flagged:** a variance above `count.recount_above_pct` (5 %) of the book quantity, or any stock where the book has
  none or none where it has some. The reviewer sees the flags and may ask for a recount of any lines (blind again: the
  counter does not see the first count).

## 3. Closing a count
- `counts.close` by a holder of `purchase.physical_count.review` (store manager, owner, GM): every line counted; a note
  when there is a variance.
- No variance: the count is closed.
- Variances become one **stock adjustment** (`purchase.inventory_adjustment`, `physical_count_id`, reason
  count_correction), the reviewer as the person asking: goods short go out of that place and batch exactly, goods over
  come in at the average cost (a new batch for goods found of a batch item). Above `stock.adjust_approval_above` it waits
  in Approvals, decided by someone other than the reviewer; approved → the count closes; rejected or withdrawn → the
  count goes back to review.
- Closing sets `mdm.item.last_counted_on` for every item counted.

## 4. Cycle plan (ABC)
- **ABC classes** from usage over the last 365 days (value of goods issued, delivered, sent for job work, scrapped):
  items making up the first `count.abc_a_pct` (80 %) of the value are A, up to `count.abc_b_pct` (95 %) B, the rest C
  (no usage = C). Worked out each night on the 1st of the month into `mdm.item.abc_class` and `abc_value`, and on
  demand (Work out now).
- **Due:** an item is due when it was last counted more than `count.days_a` (30), `count.days_b` (90) or
  `count.days_c` (180) days ago, or never.
- `counts.plan` lists, for a place, the items held there with their class, last count and days overdue, A first; the
  first `count.cycle_per_day` (20) make **today's cycle count** with one press.

## 5. Rights, tiles, settings (seed step 33)
- Rights: `purchase.physical_count.create` (start; store manager, storekeeper), `.edit` (count), `.view`, and
  `purchase.physical_count.review` (recount, close; store manager, owner, GM).
- Tile **Stock counts** (X1). Pages: counts (list, plan, start), the count (count, review).
- Settings (group stock): `count.blind` yes, `count.freeze_full` yes, `count.recount_above_pct` 5, `count.abc_a_pct` 80,
  `count.abc_b_pct` 95, `count.days_a` 30, `count.days_b` 90, `count.days_c` 180, `count.cycle_per_day` 20.
- Dictionary dd-1.25: the two tables, item `abc_class`, `abc_value`, `last_counted_on`, adjustment
  `physical_count_id`, document type and number series CNT, edit-log action `count`.

## 6. Not in 9.4
- Counting by scanning labels (9.5).
- A count by several teams with a second, independent count of every line (one recount of chosen lines only).
- Counting stock at job workers and customers' sites.
- ABC from more than the current financial year: the classes read the year's ledger file (so 1 April is skipped and the
  classes kept until 1 May).
