# Drop 9.6 — Stores dashboard, stock reports and the daily stores report (as built)

Status: built and tested, 22 Nov 2026; pushed and deployed on 22 Nov 2026 (deployment @32). Last stage of the warehouse work (wms-design.md, stage 9.6).

## Stores dashboard
Tile Stores dashboard (right `purchase.stock_balance.report`: owner, GM, Accounts, store manager, storekeeper, Purchase executive. Sales see stock but not its costs, so they get neither the dashboard nor the stock reports). Figures: stock value, items in stock, below the
critical level, at the reorder level, above the most to keep, expiring within `batch.expiry_warn_days`, expired and still held,
batches on hold or in quarantine, open pick lists and counts, storage problems today. Each figure opens its report or screen.
Charts drawn in the page: goods in and out per day over 30 days, stock value by category, the top 10 items by value, value
expiring in each of the next 12 weeks. A short list of what is short now. Today's e-mail report can be previewed.

## Stock reports (registers 13.01–13.10)
Kept as registers, so each has print and CSV. A register may list its own filters (as on, from, item, place with what is inside
it, category with its sub-categories, days); the purchase registers keep theirs.
- 13.01 Stock valuation on a date — Σ (in − out) × the unit cost each movement carried, from the stock ledger.
- 13.02 Stock ageing by receipt — what is held is taken to be the latest receipts; buckets 0–30, 31–60, 61–90, 91–180, over 180 days, valued at the average cost.
- 13.03 Stock ageing by expiry — batches held: expired, 0–30, 31–90, 91–180, over 180 days, no expiry.
- 13.04 Slow- and non-moving — held and not used (issues, deliveries, job work, scrap) for `stock.slow_days` (90) / `stock.non_moving_days` (180); never used counts from the first receipt.
- 13.05 ABC and XYZ — ABC by usage value over 12 months (`count.abc_a_pct` / `_b_pct`); XYZ by the variation of monthly usage (X ≤ 0.5, Y ≤ 1, Z above or none).
- 13.06 Item movement history — one item, the period, opening balance, each movement with place, batch, in, out, balance, cost and document.
- 13.07 Batch-wise stock, 13.08 Place-wise stock, 13.09 Near expiry (days asked, else the warning days; expired ones too), 13.10 Over-stock (usable stock above `max_stock`, valued at average cost).

## Daily stores report by e-mail
Nightly job `stores_report` (01:00), per company, when `stores.daily_report` = yes (seeded no): to active people holding a role
in `stores.report_roles` (seeded STORE_MGR, OWNER) whose sign-in is an e-mail address or whose employee record has a work e-mail.
Content: the dashboard figures, the day before's movements by kind, what is short, batches expiring soon. Sent only while more than
20 of the day's e-mails remain (the free account's 100, capped at 80). The manifest already has `script.send_mail`.

## Not in 9.6
Charts by store or branch; the reports read the ledger files kept in this DigiTrans (earlier years' files are read only when
Store reads them); the e-mail is in English; serial numbers and the outside API stay for later.
