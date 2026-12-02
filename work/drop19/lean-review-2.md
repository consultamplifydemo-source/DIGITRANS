# Lean and responsive, second review: ten passes (Drop 19.93, 3 Dec 2026)

Measured, not guessed. A meter preloaded into the simulator starts every `api()` call cold, as Apps Script does (no file open,
no dictionary, no table in memory), and charges each service call by a rough model of Apps Script latencies: opening a file
150 ms, finding a tab 15 ms, a read 60 ms plus 4 µs a cell, a write 80 ms plus 10 µs a cell, last row or column 30 ms, a cache
trip 15 ms. The model ranks the costs; it is not a promise of live timings. Sample: eleven tests (drops 4, 5, 5.1, 5.2, 8.3, 9.2,
9.5, 13.1, 19.22, 19.77, 19.78), 1,797 calls.

| | before | after |
| --- | --- | --- |
| modelled time a call | 2,478 ms | 1,539 ms |
| cache trips a call | 43.4 | 13.1 |
| tab reads a call | 12.2 | 7.6 |
| last row / column asked | 7.0 | 2.0 |
| tab look-ups | 9.4 | 6.0 |

| action | before | after |
| --- | --- | --- |
| orders.confirm | 5.3 s | 2.9 s |
| invoices.create | 5.2 s | 3.0 s |
| grn.create | 5.3 s | 3.0 s |
| inspect.save | 6.3 s | 3.7 s |
| approvals.decide | 4.1 s | 2.3 s |
| receipts.create | 2.8 s | 1.5 s |
| me (every page open) | 1.9 s | 1.4 s, and 217 KB of captions no longer sent |
| parties.list | 0.8 s | 0.4 s |

The sample's save log is small. On a live system the save log holds 30 days of saves, each with its redo plan; finishing a save
read that whole tab twice, so the live gain on saves is larger than the table shows.

## The passes

1. **Cache entries in one trip.** `Cache_.get` asked for an entry's part count, then for its parts: two trips for every cached
   table. `Cache_.getMany` asks for the count and the first part together, for any number of entries at once; entries in several
   parts take one more trip, all together.
2. **A call's cached tables together.** Every call read 10–40 cached tables one by one (about 40 trips). `dtWarmCall_` (api())
   fetches, in one trip, the dictionary, the file list, the tables every call reads to know who is asking (`DT_WARM_BASE_`) and the
   list of other tables this action read last time (`w<dd>:<action>`, learnt by `dtWarmLearn_`); a second trip fetches those.
3. **The save log finished in place.** `Tx._finish` read the whole `cfg.tx_log` tab to find the row it had just written, and
   `Store.apply` read it again to find its row number. `Store.apply` now returns the row its inserts began at; the row is rewritten
   there under the same lock.
4. **The edit log appended without reading again.** `Audit.append` reads the header (one read, `'1:1'`) and the last row for the
   hash chain, and hands both to `Store.apply`, which writes with nothing read again.
5. **Writes by what was read under the lock.** A tab read in the call under the save lock gives its header and row count
   (`Store._meta`), so nothing is read before writing. Other updates are checked with one read of the id column instead of one read
   per row; rows next to each other are written in one `setValues`; rows are added to a tab only when it is full (the size was asked
   on every save).
6. **Year-split rows in their own year file.** Each row of a year-split table remembers its file (`_ys`); an update is written
   there. Before, every update read every year's tab again.
7. **The session's last activity at its row.** Touching a session (every 10 minutes) wrote the row after reading the whole
   session tab a second time; it now writes at the row it read.
8. **What a save read before the lock is kept when nothing wrote it since.** A save re-read under the lock every tab it had read
   before (needed: another save may have written it). Each write now gives the table a new change mark in the cache (`v:<table>`,
   `Store.forget`); the marks of the tables an action reads are fetched at the start of the call, before the tabs are read. Under the
   lock one cache trip compares them: an unchanged tab is rebuilt from the values it gave (`Store._raw`, `dtRowsOf_`), so a row a
   screen changed in memory is never taken for the tab's; a changed or unmarked tab is read again as before.
9. **Rows by id from an index.** `Store.get` scanned the whole table for each look-up (1,595 places call it, many in loops). It now
   uses an id index built once per read of the table and rebuilt whenever the table in memory changes.
10. **Captions kept on the device.** Every page open sent the 217 KB caption bundle. The page keeps the last bundle with its
    fingerprint and sends the fingerprint (`uiv`); `me`, `company.switch`, `user.language` and `ui.texts` answer `{same: true}` when
    it is still right (`uiBundleFor_`; the fingerprint is dropped when a caption is written or the dictionary version changes). A
    tab is also found once a call (`Store._sh`).

Also, from the same measurements:
- Confirming an order read four project and service tabs for every order to see whether it came from an agreement; it now asks
  only when one of the customer's documents has expired, the only case where the answer matters (`dtDocGate_` takes `exempt`).
- Screens that opened in two or three server trips one after the other (measured by `tests/sim/opencrawl.js`, which opens every tile
  with each call taking 250 ms): Collect, Pay vendors, Debit notes, Credit notes, Deliver, Group companies, Statements, Employees and
  Settings now ask together (`callAll`, and quiet loads started with the screen); 12 of 91 tiles before, 5 after (Checks, Deliver's
  dispatch checklists, Settings' sampling rates, Budgets and Team attendance need the first answer to ask the second). Collect asked
  for group-company payments on every tap and Pay vendors for payments made on every redraw; both are asked once a screen.
  The busy sign counts calls, so it stays on until the last one comes back.

## Left as they are

- Opening files (about three a call): each schema is its own file; merging them is a design change.
- Reading a saved record again to answer the screen after a save: the rows would have to be built as Sheets gives them back
  (numbers, dates, JSON text), which is easy to get wrong; the tab is read again.
- One cache trip per table written (its change mark): batching them to the end of a save would leave a window where a crash
  leaves a table changed without a new mark.
- Settings still asks for the sampling rates after it is drawn (only some companies show them); Budgets needs the year first.

## Checks

`tests/sim/drop1993.js` pins each pass against the long way (cache parts, learnt warming, the save log, the edit-log chain,
updates at a wrong row found the long way, year files, the session row, the change marks with a row changed in memory, the id
index, captions). The whole suite was also run with every call starting cold (`node -r cost.js`), which is how Apps Script runs.
