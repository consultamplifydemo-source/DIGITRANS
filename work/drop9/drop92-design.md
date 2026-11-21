# Drop 9.2: Batches and expiry (detail design)

Status: built, pushed and deployed on 21 Nov 2026 (deployment @23). This is stage 9.2 of `wms-design.md`, which was approved on 20 Nov 2026.
Decided there: earliest expiry first is **not strict by default**. Picking another batch is allowed with a reason, and a setting can make it strict.

## What is already in place
- `purchase.stock_lot` (item, lot_no, mfg, expiry, mrp, vendor, GRN, status). It was unused until now.
- `lot_id` on `stock_ledger`, `stock_balance` and `delivery_line`.
- `batch_no`, `expiry_date` and `coa_ref` on the GRN line.
- `mdm.item.tracking`: none / batch / serial / batch_expiry. It is always saved as `none` today.
- `shelf_life_days` (EXP).

So stock is already keyed by (item, place, batch). What is missing is the logic and the screens.

## Item
- **How it is tracked** (`tracking`):
  - No batches;
  - By batch (module X1);
  - By batch with expiry (module EXP).
  Serial numbers come later (SER).
- **Shelf life (days)**: when a receipt gives a manufacturing date but no expiry, the expiry is worked out from it.
- **Retest every (days)**: new column `retest_interval_days` (EXP). A batch's retest date is the manufacturing date (or the receipt date) plus this interval.
- **Take out first**: new column `pick_rule`, either earliest expiry (`fefo`, the default for items with expiry) or oldest first (`fifo`).
- Switching tracking on while stock without a batch is held is allowed. That stock shows as **No batch** and goes out first.
  Switching tracking off while batches still hold stock is refused.

## Batch (`purchase.stock_lot`)
- **New columns:**
  - `received_on`: the first receipt, used for oldest-first;
  - `retest_date`;
  - `coa_ref`;
  - `status_reason`, `status_by`, `status_at`;
  - `expiry_warned_on`.
- **Status:**
  - `available` (released);
  - `quarantine`: waiting for release (setting `batch.quarantine_on_receipt`);
  - `on_hold`: the retest is due, or someone held it;
  - `rejected`;
  - `expired`;
  - `recalled`.
  The old choice `blocked` is kept for compatibility.
- **Usable**: status available, the expiry date not passed and the retest date not passed. Only usable batches are picked
  automatically, counted as available or reserved, and counted for reorder levels.

## Stock engine (Ledger.gs)
- **Goods out of a tracked item without a named batch:**
  - The batches are taken in pick order (earliest expiry, then the oldest receipt; No batch first) across the place and the usable places inside it.
  - Only usable batches are taken.
  - The result is one combined row with `_parts`, as for bins in 9.1.
- **Goods out with a named batch** (`lot_id`): taken from that batch in the place, then in its insides. Its status is not checked here: callers check it.
  This lets expired goods be written off and quarantined goods be moved.
- **Goods out with chosen batches** (`lots: [{lot_id, qty}]`): one move per batch.
- **Fresh-life rule** (`minLifePct`): the customer's minimum remaining shelf life. Batches with less life left are skipped.
- **`Stock.parts(row)`**: the parts of a move. `Stock.follow(tx, user, outRow, template)` makes the matching goods-in moves, batch by batch, at the same cost.
  It is used by transfers, put-away, job work and returns, so goods keep their batch when they move.
- **`Stock.available` and `Stock.reserve`**:
  - They count usable batches only.
  - A reservation is kept on the item row (no batch), as before.
- **Cost per batch**: each batch balance carries its own value, so a batch leaves at its own cost.
  An item with no batches keeps its moving average as before.

## Where batches come in
- **Receiving (GRN):**
  - A tracked item needs a batch number.
  - An item with expiry needs an expiry date, or a manufacturing date with the item's shelf life.
  - New GRN-line column `mfg_date`.
  - The batch is found or made (the same batch number for the same item adds to it; a different expiry on it is refused).
  - With `batch.quarantine_on_receipt` = yes, the batch starts in quarantine.
- **Opening stock**: batch number, manufacturing and expiry dates.
- **Stock adjustments:**
  - Goods out name a batch, or the system picks one.
  - Goods in name a batch, or a new batch number.
  - New columns `lot_id` and `batch_no` on `inventory_adjustment_line`.
- **Sales returns (credit note count-in)**: the goods return to the batch that was delivered on that bill (new column `credit_note_line.lot_id`).
- **Debit notes (goods back to the vendor)**: the batch received on that order, or a chosen one (new column `debit_note_line.lot_id`).

## Picking another batch
- **Issues from the store and deliveries:**
  - The screen shows the batches in pick order with expiry dates and the suggested split.
  - The person may choose other batches, but must give a reason, which is kept on the movement (new column `stock_ledger.pick_reason`).
- **Strict mode**: with `batch.fefo_strict` = yes, only holders of `purchase.stock_lot.override` may pick out of order.
- **Customers**: new column `mdm.customer.min_shelf_life_pct` (EXP). A delivery never takes a batch with less life left than that.
  A shortfall says so ("only X with at least N % life left").

## Batch screen (tile Batches)
- **List:**
  - batch, item, expiry, days left, status, stock;
  - filters: expiring within 30/60/90 days, status, item.
- **Batch view:**
  - stock by place;
  - where it came from: vendor, GRN, CoA;
  - where it went: issues, deliveries to customers, job work, transfers, returns (from the stock ledger);
  - the history of its status.
- **Actions:**
  - **Release**: quarantine or on hold → available. Needs `purchase.stock_lot.release` and cannot be done by the person who held it.
  - **Hold** and **Reject**, each with a reason.
  - **Retest**: passed sets a new retest date, failed rejects the batch.
  - **Edit dates**: mfg, expiry, retest, CoA. Needs `purchase.stock_lot.edit`, and a reason is logged.
- **Recall** (`purchase.batch_recall`, `purchase.batch_recall_line`):
  - Raised from a batch, with a reason. Needs `purchase.stock_lot.recall`.
  - The batch's remaining stock becomes recalled, so it is not usable.
  - One line per customer who received it, with the quantity delivered less returned.
  - Each customer is marked as contacted, with a note.
  - The recall is closed when everyone has been contacted.
  - Owner, GM and the Stores manager are told.

## Nightly (`dtBatchNightly_`, job `batches`)
- Batches past their expiry with stock become expired. The store and Purchase are told once.
- Batches past their retest date become on hold.
- Batches with fewer than `batch.expiry_warn_days` (30) days left get one notice to the store (`expiry_warned_on`).

## Settings (seed step 30, group stock)
- `batch.fefo_strict` no;
- `batch.expiry_warn_days` 30;
- `batch.quarantine_on_receipt` no.

## Rights
- `purchase.stock_lot.view`: store roles, Purchase, QC, Accounts.
- `purchase.stock_lot.edit`: store manager.
- `purchase.stock_lot.release`: store manager, Production supervisor (QC), Lab.
- `purchase.stock_lot.recall`: Owner, GM, store manager.
- `purchase.stock_lot.override`: store manager.

## Not in 9.2
- Unit conversion on entry (purchase unit vs stock unit): its own small drop, 9.2.1.
- Serial numbers (SER) come later.
- Reservation by batch is not built; the delivery picks the batch.
