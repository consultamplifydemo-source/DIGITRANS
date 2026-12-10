# Drop 24.5: lists kept on the device (design)

10 Dec 2026. Asked by Amplify after Drop 24.4 ("build the local data cache"); approach A chosen the same day.

## Why

Opening a screen waits for the server to read its spreadsheets every time: 4–10 s on a phone, and each read spends Google's quotas on a system that showed storage errors on 10 Dec 2026. Lists that rarely change (items, parties, the order and purchase lookups) are fetched again and again unchanged. Keeping them on the device makes screens draw at once, saves phone data and takes load off Google.

## What the user decided (10 Dec 2026)

- A screen draws from the device's copy at once and refreshes quietly.
- The copy is compared with the server **every time the screen opens**, **every 2 minutes** while it stays open, and **when the tab or phone comes back** to the app.
- The person's own save drops the copies it touches at once (as Find does since Drop 24.3).
- Others' changes show at the next check: at most about 2 minutes behind while working.
- A copy not opened for **7 days** is thrown away. **Sign-out and company switch** clear everything stored for that person and company.
- **Exact figures are never served from the device**: stock available, credit left, amounts due, waiting approvals. **Sensitive data is never stored** (sealed values, salaries, payroll, bank accounts, Aadhaar, PAN, health). **Saves are always checked on the server**, never against the device's copy.
- Approach **A**: the server itself answers "unchanged" from its per-table change marks.

## Approaches considered

- **A (chosen).** Each cached answer carries a stamp: the change marks of every table the action read, plus what else shapes the answer. The page sends the stamp back with the same call; if nothing changed the server answers `{same: true}` without reading any spreadsheet. Generic for any read action on an allow-list; saves the server's work and the phone's data.
- B. About ten hand-picked lists with their tables written into the code: less coverage, a table list to keep right by hand. Not chosen.
- C. Show the copy and always fetch everything again: instant screens but no saving on the server, data or quotas. Not chosen.

## How it works

**Server (Api.gs, Core.gs).**
- During a call the server already notes the tables it reads (`Store._late`, used by `dtWarmLearn_` since Drop 19.93). For an action on the allow-list it records **every** table the call read (cached or not; the builder makes sure tables read outside the cache are counted too) and returns, with the answer, a stamp: `{marks: {table: mark}, key}` where `key` covers what else shapes the answer: the company in scope, the person and their rights (role and permission rows are tables, so their marks are part of it), the language, the day in India (lists showing "late" or "due" change at midnight), the dictionary version and the code version (the deployment).
- A table without a mark (Google's cache keeps marks 6 hours; a table not written since may have none) gets a new mark when the stamp is made, so the next check can compare. A save renews its tables' marks as it does now.
- When a call arrives with `ifStamp` for an allow-listed action, the server checks, before running the action and after sign-in and rights (`api()` as usual), that every mark and the key are unchanged: then `{same: true}`. One cache read; no spreadsheet read. Anything unknown counts as changed and the action runs normally.

**Allow-list (Api.gs, one list, `CACHE_READS_`).** Read actions only, chosen by the builder from the lists people open most: the parties, items and stock-free lookups of the order, quotation, purchase order, request and direct-bill forms; `parties.list`, `items.list`; the Help guide; `me` is excluded (it carries counts). Never: anything returning exact figures (stock on hand or available, credit, dues, approvals, notices, counts), anything with sealed or sensitive values, payroll, HR records, audit. A test fails when a listed action returns a field from a deny-list of sensitive names or reads a sensitive table.

**Page (Index.html).**
- Stored in the browser's database (IndexedDB), keyed by system, company, person, action and the call's parameters; the answer and its stamp; the time stored and last opened.
- Opening a screen whose call is cached: draw from the copy at once, then send the call with `ifStamp`; on `{same: true}` nothing changes; otherwise redraw with the fresh answer and store it. While the screen is open, the same check every 2 minutes and on the tab or phone coming back (`visibilitychange`, `focus`). It never covers what is being typed (Find's own keep-the-box drawing from Drop 24.3 is reused where a screen has a Find box).
- A save (any call that is not a read, the same test as Find's `findIsRead`) clears the stored copies of the person and company (simple and safe; the next opens refetch once).
- Sign-out and company switch clear the person's and company's copies; copies not opened for 7 days are dropped when the app starts.
- If IndexedDB is not available (private browsing, blocked storage, an iPhone's storage cleared), everything works as today.

**Devices.** Same code on PC and phone. An iPhone may clear the copies after 7 days without opening; the app then refetches once.

## Goals, non-goals

- Goal: allow-listed screens draw at once on a second open; an unchanged list costs one small call and no spreadsheet read; results identical to today's.
- Not in this drop: offline use, caching the page itself (needs the page hosted outside Apps Script), live push of others' changes, caching saves.
- Anti-goals: a person seeing another person's or company's list; a stale exact figure; sensitive values left on a shared device.

## Constraints

- Rule 3 unchanged: every write through `Tx.run`; the cache serves reads only.
- Rule 6: the DigiTrans account's name stays hidden: a cached answer was already passed through `dtJsonSafe_` for that viewer, and the key includes the person.
- Free-account quotas: the check must cost one CacheService call and stay under 1 s.
- Deploy through `tools/deploy.js` (Drop 24.4); size stays well under 9.5 MB.

## Tests the builder must include

- Server: a cached answer with an unchanged stamp gives `{same: true}` with no spreadsheet read (count reads in the simulator); a save to any table the action read, a change of the person's role, another company, another language, the next day, a new deployment each give a full answer.
- Page: second open draws before the server answers; a save clears copies; sign-out clears; another user on the same browser sees nothing of the first; a screen with a Find box keeps what is typed during a refresh.
- The sensitive-field and exact-figure guard on the allow-list.

## Decisions after the builder check (10 Dec 2026, Claude's calls)

1. **A new read-tracker, not `Store._late`.** `_late` misses tables already in memory (the warmed and base tables) and reads that bypass `Store.all` (`Store.tail`, `Store.get` from `_known`, archive files, carry files, other year files). The tracker records every table read in the call by any path. Actions whose answer depends on archive or old-year files (`payload.archived`, `dtAsideWants_`) are not cached: the call is served normally when either applies.
2. **Marks must cover every write.** `Store.apply` (every `Tx` save) calls `Store.forget`, which renews the table's mark. Writes outside it (Archive.gs moves and restores, YearEnd.gs, YearsAside.gs, Caps.gs, Setup.gs and Seed.gs, Repair.gs, Reset.gs, Copy.gs) must call `Store.forget` for each table they write; a test fails when a `setValues`/`appendRow`/`deleteRow`/`clear` on a data tab is not followed by `forget` in the same function. A copy of the system has its own files, so another script never writes these tables.
3. **No race.** The marks are fetched before the action reads anything; a missing mark is created **before** the read. If a mark changes between that fetch and the end of the call, the answer is sent without a stamp (not cached). Unknown is always "changed".
4. Marks are per table for the whole group; the company is in the key. A save in another company only causes a needless refetch.
5. **The key**: company in scope, person, the marks of the tables that decide who may see what (they are read during sign-in and so are in the tracker), whether the viewer is DigiTrans (`DT_SEES_DT_`), language, the day in India from the server's clock (`dtAttNow_` for tests), `DT.DD_VERSION`, and a build id that `tools/build.js` writes into the built tree (in `src` it is `dev`). A role or permission that ends during the day (`valid_to` with a time) is caught by giving the stamp a lifetime that stops at the earliest such moment for that person; past it the answer is full.
6. **Cost of a check.** Sign-in and rights run as now (cache trips, no spreadsheet reads when warm), then the mark check (one cache trip), then `{same: true}`. No spreadsheet read; the target is under 1 s, measured in the simulator's meter (Drop 19.93) and on the test copy. "One CacheService call" in Constraints means one for the check itself.
7. **The guard on what may be cached** is the recorded read set: a listed action fails its test if it reads `purchase.stock_balance`, `purchase.stock_ledger`, `purchase.stock_lot`, `fin.open_item`, `fin.allocation`, `wf.approval_request`, `wf.approval_step`, `wf.notification`, any `hr.*` table, or any table with a sealed or masked column; and if its answer carries a field named available, onHand, balance, due, credit, overdue, waiting or unread with a number. Both checks run.
8. **Allow-list to start**: `parties.list` and `items.list` (unfiltered, without `archived`), `help.guide` and `help.topic`, and the form lookups that pass check 7 once figures like available stock are left out of the cached form (the builder may split a lookup into a cached part and a live part; the live part keeps today's behaviour). Prices and MRP may be cached (they change only by a save, which changes the marks). Nothing else without Amplify's yes.
9. **Parameters**: the store key is the action plus its parameters in a fixed order; searched or filtered calls are not cached (Find filters in the browser already). IndexedDB is the cold start for `findCall`: Find keeps its 5-minute memory and fills it from the device's copy on the first open.
10. **Clearing** reuses Find's rule (`findIsRead`, `FIND_SAVES_`, checked by drop243): any call that is not a read clears the person's and company's copies. Also cleared when the server answers that the session ended or timed out, on sign-out, on company switch, and on a must-change-PIN answer.
11. **What is stored** is the final answer as the page received it (after `dtStampTimes_`, after the DigiTrans name was hidden for that viewer). Errors, notes (`res.notes`) and must-change answers are never stored. Captions stay in their own store (`dt_ui`, Drop 19.93).
12. **The stamp travels as a fourth argument to `api()`** (`google.script.run` passes it), never inside the payload, so no action sees it. It is a short string: a hash of the key and the marks, with the table list kept on the server under that hash for 6 hours.

## Left to the builder

The exact allow-list (within the rules above); how the stamp's key is made; how parameters are normalised for the store key; IndexedDB layout and size cap (drop the oldest beyond about 20 MB); whether the 2-minute check pauses when the tab is hidden.
