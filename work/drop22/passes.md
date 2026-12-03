# Drop 22: the five passes (Task 10)

Five passes over the Drop 22 products (desk, sales, accounts, full), each with a tool or test that stays in the repo.
Every finding got a failing test first (in `tests/sim/drop22d.js`), then the fix, then the test passed.

| Tool | What it runs | In `npm test` |
| --- | --- | --- |
| `tests/sim/partscrawl.js <test> <product> [--no-ui] [--no-calls]` | passes 1 and 2 on another test's data | `partscrawl.js drop6.js desk --no-ui` (about 7 s) |
| `tests/sim/drop22d.js` | the findings, passes 3, 4 and 5 (child runs of drop4 and drop5) | yes, after drop22c (about 45 s, 116 checks) |

The page part of partscrawl (Playwright, every tile, its buttons and records, as `buttoncrawl.js`) takes 4–9 minutes a run
with 6 buttons a screen and 1 record a list (`CRAWL_MAX_BTN`, `CRAWL_MAX_REC`), and 32 minutes with the defaults (30 and 2).
It is too slow for `npm test`, so it stays a tool: run it after a change to screens, tiles or parts.

## Pass 1, reachability

`partscrawl.js` runs a test for its data, sets the product with `parts.apply` as the DigiTrans account and signs in as every
client user. On the server it checks against its own oracles (the tile's `TILE_PARTS_` or the tables of its rights; a topic's
tiles): the tiles of `me`; every Help topic, related link, `open` screen, How do I…, glossary link and flowchart box
(`help.guide`, each `help.topic`); notices and `notices.ref`; registers (`REGISTER_PARTS_`, each one run). In the page it opens
Home, every tile, its buttons and its first records and fails when a call the page makes is refused because of the parts.

Server, 12 runs (desk, sales, accounts over drop5, drop51, drop6, drop101):

| Test | Product | People | Tiles | Topics | How do I… | Notices | Registers | Findings |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| drop5 | desk | 9 | 126 | 171 | 176 | 24 | 65 | 0 |
| drop51 | desk | 14 | 196 | 266 | 256 | 70 | 92 | 0 |
| drop51 | sales | 14 | 219 | 289 | 260 | 70 | 127 | 0 |
| drop51 | accounts | 14 | 279 | 349 | 249 | 70 | 40 | 0 |
| drop6 | desk | 6 | 85 | 115 | 117 | 16 | 41 | 0 |
| drop6 | sales | 6 | 109 | 139 | 152 | 16 | 70 | 0 |
| drop6 | accounts | 6 | 141 | 171 | 132 | 16 | 26 | 0 |
| drop101 | desk | 5 | 87 | 112 | 114 | 16 | 53 | 0 |
| drop101 | sales | 5 | 90 | 115 | 109 | 16 | 76 | 0 |
| drop101 | accounts | 5 | 128 | 153 | 114 | 16 | 21 | 0 |

(drop5 sales and accounts: see the page table below; the server part is the same run.) Noted, not a finding: the edit log and
register 10.13 list rows about tables of a part that is off; the edit log is CORE by design.

Page: 12 runs with 6 buttons a screen and 1 record a list (4–21 minutes each, three at a time):

| Test | Product | Tiles opened | Buttons | Calls | Page errors | Findings before the fixes | After |
| --- | --- | --- | --- | --- | --- | --- | --- |
| drop5 | desk | 125 | 462 | 1,617 | 0 (2 before) | GST rates, PO links, Import (7) | 0 |
| drop51 | desk | 194 | 863 | 2,871 | 0 | Change prices probe (27) | fixed, see 8 |
| drop6 | desk | 83 | 223 | 736 | 0 | Change prices probe (10) | 0 |
| drop101 | desk | 86 | 244 | 895 | 0 | | 0 |
| drop5 | sales | 131 | 505 | 1,661 | 0 | Stores dashboard → Stock alerts (3) | fixed, see 7 |
| drop51 | sales | 218 | 878 | 2,839 | 0 | Stores dashboard → Stock alerts (4) | fixed, see 7 |
| drop6 | sales | 108 | 452 | 1,518 | 0 | Stores dashboard → Stock alerts (1) | 0 |
| drop101 | sales | 89 | 331 | 1,141 | 0 | Stores dashboard → Stock alerts (2) | fixed, see 7 |
| drop5 | accounts | 164 | 657 | 1,859 | 0 | | 0 |
| drop51 | accounts | 279 | 1,130 | 3,229 | 0 | Change prices probe (26) | fixed, see 8 |
| drop6 | accounts | 141 | 567 | 1,521 | 0 | Change prices probe (10) | 0 |
| drop101 | accounts | 128 | 505 | 1,432 | 0 | | 0 |

"After" is a rerun with the fix (drop5 desk and all of drop6); the others were not run again, the fix being the same lines.
The first page run of drop5 desk (defaults, 32 minutes) ended on an unhandled error from a call that threw; partscrawl now
catches it and records it as a page error.

**Findings of pass 1**

1. *Help sent every flowchart* (o2c, payroll, attendance, leave, recruitment, exit, grn, r2r to a Purchase desk user; p2p kept its
   receiving, bill and payment boxes). Fixed in Help.gs: `dtHelpTopicParts_`, `dtHelpFlowsFor_` leave out a flowchart whose
   topics are all hidden (or whose start is), drop the boxes of hidden topics, their arrows and links to flowcharts left out,
   and blank a topic's `flow` when its flowchart is left out. Test: drop22d, 12 checks (failed 10 before).
2. *The GST rates tile opened to a refusal* (desk: the Accounts manager and the accountant hold `mdm.item.tax.edit`, so the tile
   showed, but `hsn.list` was refused: `mdm.hsn_sac` is in module C2, so in the Accounts part). The design keeps GST rates in
   CORE. Fixed in Parts.gs: `CORE_TABLES_` (`mdm.hsn_sac`, `mdm.tax_code`, `mdm.gst_state`) belong to no part.
3. *A purchase order linked to its supplier bills and goods receipts on desk*, which then refused to open. Fixed in Purchase.gs:
   `po.get` lists no receipts or bills when their tables are hidden (the DigiTrans account still sees them).
4. *Import from Excel showed with nothing to import* (desk: the Accounts manager holds `cfg.import.run`, but opening dues and
   customers are hidden), and the page failed (`sp.cols` of no kind). Fixed: the Import tile has a test (`dtImportAny_`,
   `IMPORT_PERMS_` in Import.gs; drop22d checks the list matches every kind of `dtImportSpec_`).
   Findings 2–4: drop22d child run of the whole drop5 (`pageFinds`), 5 checks failed before.

7. *The Stores dashboard's critical and reorder figures opened Stock alerts* for people without that tile (sales: Stock on hand
   is on, the Purchase desk is off, so `stock.alerts` is refused). Fixed in Index.html: they open it only with the tile.
8. *Items asked `items.reprice` for the Change prices button* where the price list is hidden (desk, accounts): a refused call,
   nothing shown. Fixed in Index.html: asked only when Sales is on (`partOn('sales')`).
   Findings 7 and 8 are on the page only; their failing test is the partscrawl page run above, and drop6 with every product
   passes after the fix.

## Pass 2, direct calls

Every action of every `*_ACTIONS` map and `ACTIONS` (sign-in, copy, reset, years aside and running an import left out) called
with `{}` in check mode (`Tx._dry`) as each client user per product: an action whose right's table is hidden must answer
`no_access`; for actions with no right in their entry, the oracle `NOP_PARTS` in partscrawl names their parts. The DigiTrans
account must keep every right its roles give. Every part that is on must still have an action that answers.

drop5 desk: 8,937 calls (808 actions of hidden parts); drop51: 13,902 a product; drop6: 5,958; drop101: 4,965. 0 leaks after the fix.

**Finding of pass 2**

5. *Actions that check their rights inside answered whatever the parts*: about 106 actions have no `p`/`any` in their entry
   (pay.mine, att.requests, expclaims.list, exit.mine, loan.list, rec.home, comm.mine, bud.overList, jd.mine, grn.create,
   vendors.status…; drop5 desk: 685 calls in 77 groups). Fixed: `ACTION_PARTS_` and `ACTION_CORE_` (Parts.gs) and a guard in
   `api()` (Api.gs): an action whose parts are all off is refused. The request screen's Confirm the service (it makes a goods
   receipt) is hidden without Receiving (Purchase.gs). Test: drop22d (every such action placed, 11 refused on desk, failed 11
   before; the DigiTrans account still calls them).

## Pass 3, books unchanged

`drop22d.js` runs drop4 (order to cash) with full and with sales, and drop5 (request to order, to the first goods receipt) with
full and with desk, as child processes; ids replaced by what they name, times of entry left out. Journals (30 lines), tax lines,
stock ledger (6), open items (6), allocations, orders, deliveries, bills, receipts, requests, quotes, purchase orders and
approval requests and steps (7) equal row by row; drop5: journals (6 lines), stock ledger (3), approval steps (3).
`dtIntegrityCheck_` clean in all four runs. 0 findings.

## Pass 4, switching

On drop4's data (11 records of 4 kinds) and drop5's (15 of 5): desk → full → desk → sales → accounts → full → Receiving off →
on, with the same sign-ins kept. After every switch: one edit-log row (`switch`); each record opens for every holder whose roles
let them unless its part is off (then `no_access`); never refused to the DigiTrans account. After: no row of the records changed
(25 tables), every record opens again on full. `parts.apply` refused to every client user and a new client Super admin. A form
opened on full and saved after switching to sales keeps the item's reorder level (Stores, off). Two companies: B on desk hides
B's sales and stores tiles for a person working in both, A (full) unchanged after switching back. 0 findings.

## Pass 5, speed and outputs

**Outputs.** Every register each product gives a client user is run, made into the PDF (`registers.pdf`: title, rows, totals)
and into Excel through the page's own `xlsxCell`/`xlsxDownload`, and read back cell by cell (headings, numbers, dates,
times, statuses as captions, text). drop4: full 45 registers (1,274 rows, 7,664 cells), desk 14, sales 18, accounts 7;
drop5: the same registers, 1,293–1,327 rows.

6. *Excel lost the time of date-and-time columns* (10.13 audit trail, the edit-log list): only the day was written. Fixed in
   Index.html `xlsxCell`: a datetime is an Excel serial with its time in India and format `dd-mm-yyyy hh:mm`. Test: drop22d pass 5
   (failed for every product before).

**Speed.** The cost meter (scratchpad `cost.js`, every call cold as Apps Script runs it, sheet and cache calls charged) over
drop4 and drop5, main (Drop 19.93, 3e29fb5) against Drop 22:

| Run | Calls | ms a call | Cache trips | Reads | Tab look-ups |
| --- | --- | --- | --- | --- | --- |
| main drop4 | 98 | 1,823 | 14.1 | 8.3 | 6.5 |
| Drop 22 full drop4 | 98 | 1,823 | 14.1 | 8.3 | 6.5 |
| Drop 22 sales drop4 | 98 | 1,811 | 14.0 | 8.2 | 6.4 |
| main drop4, first 40 calls | 40 | 1,951 | 17.4 | 8.9 | 6.7 |
| Drop 22 accounts drop4 (stops at call 40: no orders) | 40 | 1,868 | 16.5 | 8.5 | 6.4 |
| main drop5 | 114 | 1,933 | 14.9 | 10.5 | 7.9 |
| Drop 22 full drop5 | 114 | 1,934 | 14.9 | 10.5 | 7.9 |
| main drop5 to the first receipt | 85 | 1,969 | 15.7 | 10.3 | 7.8 |
| Drop 22 full, same | 85 | 1,969 | 15.7 | 10.3 | 7.8 |
| Drop 22 desk, same | 84 | 1,918 | 15.8 | 10.0 | 7.4 |

Full costs what main costs, to the call. Sales and accounts cost less. Desk makes one call fewer and fewer reads; its cache trips
in all are fewer (1,327 against 1,334), the 0.1 more a call is the one call fewer. Per action, `me` is cheaper on desk (8.7 trips
against 9.7, 1.3 reads against 5.7); items.get, requests.save, parties.save, issues.create and modules.apply take one trip more:
traced, each is a cache miss (`putAll` after a miss) on a reference table main found already cached because another call came
first, not work Drop 22 adds. The Drop 19.93 figures (1,539 ms, 13.1 trips, 7.6 reads) were the average of 11 tests; drop4 and
drop5 alone run higher on main too, so the comparison is with main on the same tests. 0 findings.

## The review focus

1. A hidden part reachable from a notice, How do I…, flowchart or document link: pass 1 (findings 1, 3, 7).
2. A form opened before a switch and saved after: pass 4, the stale form.
3. The DigiTrans account never limited, approval steps unchanged: pass 2 (its rights kept), pass 3 (approval requests and steps
   equal row by row), pass 4 (records always open for it).
4. The same sign-in across a switch: pass 4 (sessions kept through eight switches).
5. Two companies with different products: pass 4.

## Findings: 8, all fixed

Help flowcharts (1), GST rates tile (2), purchase order links (3), Import tile (4), Stores dashboard links (7), Change prices probe (8),
actions checking rights inside (5), Excel times (6).

## Full suite

Found by the full `npm test`, not by a pass: `tests/sim/flow.js` (it loads only Core, Api and Parts on top of run.js) failed on
`me` since Drop 22's direct bill (a82d113): `apiMe_` calls `dtDirectBillOn_` in Sales.gs. It failed the same on HEAD before this
task (checked in a worktree); fixed by loading Sales.gs in flow.js. `tests/sim/parts.js`'s guard now accepts `CORE_TABLES_`.
