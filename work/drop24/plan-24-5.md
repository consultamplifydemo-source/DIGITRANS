# Drop 24.5: lists kept on the device — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow-listed read screens draw at once from a copy in the browser's IndexedDB and are confirmed by a call the server answers `{same: true}` from its per-table change marks without reading any spreadsheet.

**Architecture:** The server records every table a call reads (new tracker in `Store`), makes a stamp from those tables' change marks plus a key (person, company, language, day, versions), and on a later call carrying the stamp answers `{same: true}` when nothing changed. The page keeps answers and stamps in IndexedDB, draws from them first, asks with the stamp, and clears them on any save, sign-out, company switch or session end.

**Tech Stack:** Google Apps Script (V8), CacheService, HtmlService page (`src/Index.html`), IndexedDB, the Node simulator (`tests/sim`), Playwright UI tests (`tests/sim/uikit.js`).

**Spec:** `work/drop24/design-24-5.md` (read the whole of "How it works" and "Decisions after the builder check": they are binding).

## Global Constraints

- Every write still goes through `Tx.run`; the cache serves reads only. Saves are always checked on the server, never against the device's copy.
- Never cached (design decision 7): an action whose recorded read set contains `purchase.stock_balance`, `purchase.stock_ledger`, `purchase.stock_lot`, `fin.open_item`, `fin.allocation`, `wf.approval_request`, `wf.approval_step`, `wf.notification`, any `hr.*` table, or any table with a sealed or masked column; or whose answer carries a numeric field named `available`, `onHand`, `balance`, `due`, `credit`, `overdue`, `waiting` or `unread`.
- Starting allow-list `CACHE_READS_` (Api.gs): `parties.list` and `items.list` (unfiltered, no `q`, no `archived`), `help.guide`, `help.topic`, and the form lookups that pass the guard (a lookup may be split into a cached part and a live part). Nothing else without Amplify's yes.
- Not cached when `payload.archived` is set or `dtAsideWants_` applies.
- Unknown is always "changed": a missing mark, a cache miss on the stamp, any error → the action runs normally.
- The stamp travels as a fourth argument to `api(action, payload, token, ifStamp)`, never inside `payload`.
- The key: company in scope, person, `DT_SEES_DT_`, language, the day in India from the server clock (`dtAttNow_` for tests), `DT.DD_VERSION`, and `DT_BUILD_ID` (written into the built tree by `tools/build.js`; `'dev'` in `src`). A stamp also carries a lifetime that ends at the earliest `valid_to` with a time among the person's roles and permissions that end today.
- Page: IndexedDB database `dt_cache`, keyed by system (the script URL), company, person, action and the parameters in a fixed key order; a copy not opened for 7 days is dropped at start; about 20 MB cap (oldest dropped); IndexedDB unavailable → behave exactly as today.
- Checks while a screen is open: every 2 minutes and on `visibilitychange`/`focus`; never redraw over what is being typed (reuse `findPaint` from Drop 24.3 where a screen has a Find box).
- Clearing: any call that is not a read by `findIsRead` (Drop 24.3, with `FIND_SAVES_`), sign-out, company switch, a `session`/expired answer, a must-change-PIN answer.
- Not stored: errors, answers with `notes`, must-change answers.
- Deploy only through `tools/deploy.js` (Drop 24.4); `tools/build.js` and its 7 checks must still pass.
- Git: work in worktree branch `drop24-5`; add files by name; messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Another session works in the main checkout and in branch `drop25`.

## Review Focus

1. Two people on one browser (a shared shop PC): the second must never see the first's lists, even for a moment before the server answers — pinned in Task 3 (`ui245.js` "second user sees nothing").
2. A save by someone else to a table behind a cached list, then the list reopened: the fresh list, not `{same: true}` — pinned in Task 2 (`drop245.js` "another person's save").
3. The day changes while a copy is held (lists with "late"/"due" depend on the day): full answer the next day — Task 2 ("next day").
4. A role ended mid-day (`valid_to` with a time): after that moment the stamp is not accepted — Task 2 ("role ends at noon").
5. IndexedDB missing or throwing (private browsing, iPhone storage cleared, quota full): the screen works exactly as today — Task 3 ("no IndexedDB").

---

### Task 1: Every table read is recorded, every write renews its mark

**Files:**
- Modify: `src/Core.gs` (Store: `all`, `get`, `tail`, `_years`/year files, archive reads via `Store.withArchive`), `src/Archive.gs`, `src/YearEnd.gs`, `src/YearsAside.gs`, `src/Caps.gs` (and any other file found writing a data tab outside `Store.apply`)
- Test: `tests/sim/drop245a.js` (new; add to `npm test`)

**Interfaces:**
- Produces: `Store._reads` — an object `{ <table full name>: true }` reset at the start of every `api()` call and filled by every read path (in memory or not): `Store.all`, `Store.get`, `Store.find`, `Store.tail`, archive reads, other year files. `Store._readsList()` returns the sorted names.
- Produces: the rule that every write to a data tab is followed in the same function by `Store.forget(full)` for that table.

- [ ] **Step 1: Write the failing tests** in `tests/sim/drop245a.js` (use `tests/sim/lib.js`, `signInAs`):
  - `reads recorded: warmed tables`: call `api('items.list', {}, token)`; `Store._readsList()` contains `mdm.item` and the sign-in tables `mdm.user`, `mdm.user_role`, `mdm.role_permission`.
  - `reads recorded: second call in memory`: same call twice in one context with `Store._memo` kept; the second call's list still contains `mdm.item`.
  - `reads recorded: tail and get`: an action that uses `Store.tail` (e.g. `editlog.list`) records `wf.audit_log`.
  - `writes renew marks`: for each function in `src/*.gs` (outside `Store.apply`) that calls `setValues`, `appendRow`, `deleteRow(s)`, `clear`/`clearContents` on a sheet of a dictionary table, the function also calls `Store.forget` (static scan of the source; a short allow-list with reasons for setup-only tabs like `cfg.*` copies made by `setupAll`, `cfg.job_state`, the dictionary sync). Fails listing the offenders.
- [ ] **Step 2:** Run `node tests/sim/drop245a.js`. Expected: FAIL (`Store._readsList` not a function; offenders listed).
- [ ] **Step 3:** Implement the tracker in Core.gs and add `Store.forget` calls where the scan names an offender.
- [ ] **Step 4:** Run `node tests/sim/drop245a.js && node tests/sim/drop1993.js && node tests/sim/drop4.js && node tests/sim/drop24f.js`. Expected: all pass.
- [ ] **Step 5:** Commit `Drop 24.5 task 1: every table read is recorded, every write renews its change mark`.

### Task 2: The stamp and the `{same: true}` answer

**Files:**
- Modify: `src/Api.gs` (`api()` signature and envelope, `CACHE_READS_`), `src/Core.gs` (stamp helpers), `tools/build.js` (write `var DT_BUILD_ID = '<commit or time>';` into a built `.gs`; `src` defines `DT_BUILD_ID = 'dev'` in `Util.gs` only if not defined), the lookups split in `src/Sales.gs` / `src/Purchase.gs` if a form lookup is to be cached
- Test: `tests/sim/drop245.js` (new; add to `npm test`), `tests/build/build.js` (build id present)

**Interfaces:**
- Consumes: `Store._reads`, `Store._readsList()` (Task 1).
- Produces: `api(action, payload, token, ifStamp)`; for an action in `CACHE_READS_` whose call may be cached, the envelope gains `stamp: <string>` (a hash; the server keeps `{key, marks, until}` under `cs:<hash>` in CacheService for 6 hours); when `ifStamp` is given and still valid, the envelope is `{ok: true, same: true}` with no `data`.
- Produces: `CACHE_READS_` (object of action names), `dtCacheMay_(action, payload) -> boolean`, `dtCacheKey_(user) -> string`, `dtCacheMarks_(tables) -> {table: mark}` (creating missing marks), `dtCacheStamp_(user, tables, marksBefore) -> string|null`, `dtCacheSame_(user, ifStamp) -> boolean`.

- [ ] **Step 1: Write the failing tests** in `tests/sim/drop245.js` (count spreadsheet reads by wrapping `getRange`/`getDataRange` of every sheet in the simulator, as `tests/sim/perf24f.js` does):
  - `first call carries a stamp`: `api('parties.list', {}, t)` → `stamp` is a non-empty string.
  - `unchanged → same with no read`: second call with that stamp → `{ok: true, same: true}`; 0 spreadsheet reads during it.
  - `another person's save`: user B saves a party (`parties.save`); A's stamp → full answer with the new party.
  - `role change`: A's role rows change → full answer.
  - `other company / language`: switching company or language → full answer.
  - `next day`: move `DT_NOW_` to the next day → full answer.
  - `role ends at noon`: A has a role with `valid_to` today 12:00; a stamp made at 10:00 is accepted at 11:59 and refused at 12:01.
  - `new build`: a different `DT_BUILD_ID` → full answer.
  - `not on the list / archived / searched`: `po.list`, `parties.list` with `archived: true`, `parties.list` with `q` → no stamp.
  - `stamp lost`: CacheService cleared → full answer.
  - `race`: a save to `mdm.party` injected between the marks fetch and the end of `parties.list` → no stamp on that answer.
  - `guard`: for every action in `CACHE_READS_`, run it as three roles (owner, sales executive, storekeeper) with drop4 data; its read set has no table from the Global Constraints deny-list and its answer no numeric field from the deny-list. Fails naming the action and table/field.
- [ ] **Step 2:** Run `node tests/sim/drop245.js`. Expected: FAIL (no `stamp` in the envelope).
- [ ] **Step 3:** Implement as in Interfaces and the design ("How it works", decisions 3, 5, 6, 8, 11, 12). The mark fetch happens before `spec.fn` runs; missing marks are created then. The `same` check runs after sign-in and rights as today.
- [ ] **Step 4:** Run `node tests/sim/drop245.js && node tests/sim/drop245a.js && node tests/sim/drop222.js && node tests/sim/drop1993.js && node tests/build/build.js`. Expected: all pass.
- [ ] **Step 5:** Commit `Drop 24.5 task 2: the server answers unchanged from its change marks`.

### Task 3: The page keeps answers on the device

**Files:**
- Modify: `src/Index.html` (a block "Drop 24.5": `dcOpen`, `dcGet`, `dcPut`, `dcClear`, `dcSweep`; `call()` and `findCall` integration; sign-out, company switch, session-end hooks; the 2-minute check)
- Test: `tests/sim/ui245.js` (new; Playwright through `tests/sim/uikit.js`; add to `npm test`)

**Interfaces:**
- Consumes: `api(action, payload, token, ifStamp)` and the `stamp` / `same` envelope (Task 2).
- Produces: `dcCall(action, payload, draw)` — draws from the stored copy at once when one exists, then calls with the stamp; on `same` does nothing more; on a full answer stores it (if it has a `stamp`) and draws again. Screens of the allow-listed actions call `dcCall` (or `findCall`, which uses `dcCall` as its cold start).

- [ ] **Step 1: Write the failing tests** in `tests/sim/ui245.js`:
  - `second open draws before the server`: open Parties, go Home, delay the server's answers by 2 s (uikit hook), open Parties again → the list is on screen within 300 ms.
  - `unchanged costs no read`: the second open's server call returned `same`.
  - `save clears`: save a party, reopen Parties → the new party is listed on first draw.
  - `second user sees nothing`: sign out, sign in as another user on the same browser → the IndexedDB has no entry of the first user; Parties draws only after the server answers.
  - `refresh while typing keeps the text`: type in Parties' Find box, trigger the 2-minute check (test hook) with a changed answer → the box keeps its text and caret.
  - `no IndexedDB`: with `indexedDB` removed from the page → Parties works as today.
  - `7 days`: an entry with last-opened 8 days ago is gone after reload.
  - `phone width, Malayalam`: the flow above works at 375 px in Malayalam.
- [ ] **Step 2:** Run `node tests/sim/ui245.js`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `node tests/sim/ui245.js && node tests/sim/ui243.js && node tests/sim/uifind.js && node tests/sim/ui4.js && node tests/sim/drop243.js`. Expected: all pass.
- [ ] **Step 5:** Commit `Drop 24.5 task 3: lists kept on the device and checked on every open`.

### Task 4: Help, CLAUDE.md and the full run

**Files:**
- Modify: `src/HelpData.gs` (topic `screens`: a what-if "A list shows at once, then changes" in English), `src/HelpHi.gs`, `src/HelpMl.gs` (the same what-if in Hindi and Malayalam), `CLAUDE.md` (Files row for the cache, Status entry "Drop 24.5 … built and tested, not yet deployed"), `package.json` (`npm test` runs drop245a, drop245, ui245)
- Test: `tests/sim/help.js`, `help802.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js`, `captions.js`; then `node tools/build.js` (7 checks)

- [ ] **Step 1:** Add the what-if (plain words: the list is the one kept on this device; it is checked at once and every 2 minutes; saving clears it; nothing shown is used when saving).
- [ ] **Step 2:** Run the Help tests listed and `node tools/build.js`. Expected: all pass, 7 checks OK, total under 8,500,000 bytes.
- [ ] **Step 3:** Run the full `npm test` (long). Expected: pass, apart from tests listed in CLAUDE.md as failing on the code before (name them in the report).
- [ ] **Step 4:** Commit `Drop 24.5 task 4: Help in three languages and the notes`.

## Rollout (controller, after the final review)

`node tools/deploy.js test "Drop 24.5: lists kept on the device" --setup` (as the user's standing rule asks), then the same 60-load test as Drop 24.4 and a check that a second open of Parties on the test copy is answered `same`. The demo and ABTEC only with the user's yes.
