# Drop 24 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the ten problems Amplify found in use on 9 Dec 2026: dates, double taps, self-approval, stray buttons, messages under windows, refresh, self-cancel, freight box, storekeeper rights, record history.

**Architecture:** Google Apps Script server (`src/*.gs`) and one single-page UI (`src/Index.html`), tested with the Node simulator in `tests/sim/` (server tests `node tests/sim/<x>.js`, screen tests with Playwright through `tests/sim/uikit.js`). The dictionary is generated from `tools/dictionary/wb.py` and `spec_tables.py`; captions live in `wb.py` in English, Hindi and Malayalam.

**Tech Stack:** Apps Script (ES5 style: `var`, `function`), plain browser JS in Index.html, Node + Playwright for tests, Python for the dictionary.

**Spec:** `work/drop24/design-24.md`

## Global Constraints
- Read `CLAUDE.md` first; its non-negotiable rules bind every task (one write path `Tx.run`; dictionary is the schema; never show a raw code; captions in en/hi/ml).
- Dictionary change: edit `tools/dictionary/wb.py`, run `cd tools/dictionary && PYTHONIOENCODING=utf-8 PYTHONUTF8=1 python build.py && python wb.py && python export_gs.py dd-<v>`, raise `DT.DD_VERSION` in `src/Util.gs` to the same `<v>`. Versions in this drop: Task 4 `2.99`, Task 5 `3.00`, Task 6 `3.01`. Only those three tasks touch the dictionary.
- New settings go into `DROP14_` in `src/Seed.gs` (seed step 55 tops them up); hidden or shown per `SETTING_SPEC` in `src/Admin.gs`.
- Every changed behaviour a person can see gets a Help what-if in its topic in `src/Help.gs`, `src/HelpHi.gs`, `src/HelpMl.gs` (same count of steps / what-ifs / tips in all three). A button shown only sometimes is named in the third element of a what-if (`'page:captionKey'`), or `tests/sim/helpaudit.js` fails.
- New test files are added to the `test` script in `package.json`.
- The DigiTrans account shows as "System" to clients (Drop 22.2); never print it by name.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never `git commit -a`: add files by name.
- `purchase.self_approve_levels`: default `L1`; `none` = nobody; a comma list of levels.

## Review Focus
1. Double tap on a pop-up's save button (the button lives in the modal, not the page) — must still be guarded. Test in Task 2.
2. Refresh on a screen whose record was archived or is no longer allowed — must land on Home, not an error screen. Test in Task 3.
3. Asking to cancel an order that is still awaiting approval — the pending approval request is withdrawn when the cancel is approved, and a second cancel request while one waits is refused. Test in Task 4.
4. History asked for a record the person may not open — refused with `no_access`, nothing leaked. Test in Task 6.
5. Freight terms changed from Extra on the bill to Included after an amount was typed — the amount is not saved. Test in Task 1.

---

### Task 1: Dates in date boxes, messages on top, freight box

**Files:**
- Modify: `src/Index.html` (`poFollow` near line 3240; the request defer at `ask(T('field.defer_until'…` near line 3179; `#toasts` CSS line 71; PO form `po_fr` / `po_fre` near line 2536 and its save near 2627)
- Modify: `src/Purchase.gs` (`po.save`: ignore `freight_estimate` unless terms are `extra_on_bill` or `we_pay_transporter`; `po.followup` and the request defer action: refuse a value that is not `YYYY-MM-DD` on field `next_on` / `until`)
- Help: topics `buy` (follow-up date picker, freight box shown only when we pay) and `screens` (messages stay on top) in three languages
- Test: `tests/sim/drop24a.js`, `tests/sim/ui24a.js`

**Interfaces:**
- Produces: `datePrompt(title, label, start, done)` in Index.html — opens a modal with one `type="date"` box (`#dp_d`) and an OK button; calls `done('YYYY-MM-DD' | '')`; Cancel calls nothing. Later tasks may reuse it.

- [ ] **Step 1: Write the failing tests.** `drop24a.js` (server): `po.followup` with `next_on: 'abc'` → `!ok`, error field `next_on`; with `'2026-12-20'` → ok. Request defer with `until: 'next week'` → error field `until`. `po.save` with `freight_terms: 'included', freight_estimate: 500` → saved order's `freight_estimate` is blank/0; with `extra_on_bill, 500` → 500. `ui24a.js` (phone): on a PO, Log a follow-up opens a pop-up whose date box has `type=date`; on the PO form, `#po_fre` hidden for Included and Vendor pays, shown for Extra on the bill; open a modal then raise a toast: the toast's computed z-index is greater than the modal's and `document.elementFromPoint` at the toast's centre is inside the toast.
- [ ] **Step 2: Run them; expect FAIL** (`node tests/sim/drop24a.js`, `node tests/sim/ui24a.js`).
- [ ] **Step 3: Implement.** `#toasts` z-index 70 (above `.modal` 50, `.hlp` 60, `.busy` 8). `poFollow` and the defer use `datePrompt`. Freight box toggled on `change` of `#po_fr`.
- [ ] **Step 4: Run tests; expect PASS.** Also `node tests/sim/help.js`, `node tests/sim/helpaudit.js`, `node tests/sim/drop51.js`.
- [ ] **Step 5: Commit** (files by name).

### Task 2: A button greys out from the tap until the answer

**Files:**
- Modify: `src/Index.html` (`call()` line 413; the change-gate helpers `armGates` / `gateDone`)
- Help: topic `screens` what-if in three languages
- Test: `tests/sim/ui24b.js`

**Interfaces:**
- Produces: in `call()`, `var btn = callBtn_()` — the `button` that holds `document.activeElement` or the current `window.event` target (closest `button`); while the call is out, `btn.disabled = true` and `btn.dataset.wait = '1'`; on any answer the button is enabled again unless the change gate greyed it after a successful save. Calls started with no button (loads, `callAll`) are untouched.

- [ ] **Step 1: Write the failing test.** `ui24b.js`: delay the simulator's answers by 1.5 s (uikit has a hook; else wrap `google.script.run` in the page). Tap a save button twice quickly on (a) a page form (Ask to buy, Save) and (b) a modal save (Log a follow-up OK from Task 1, or the quick-add party pop-up): exactly one save reaches the server (count `api` calls for that action), the button is `disabled` during the wait, and enabled again after a refused save (show an error, then fix and save works).
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement** as in Interfaces.
- [ ] **Step 4: Run `ui24b.js`, `ui4.js`, `ui51.js`, `uigate.js`; expect PASS.**
- [ ] **Step 5: Commit.**

### Task 3: Refresh keeps the screen

**Files:**
- Modify: `src/Index.html` (`go()` line 456, `back()`, sign-in success near line 582, `signOutLocal` line 455, the start-up that opens Home after `me`)
- Help: topic `screens` what-if in three languages
- Test: `tests/sim/ui24c.js`

**Interfaces:**
- Produces: `whereSave_(page, arg)` (sessionStorage `dt_where` = JSON `{page, arg}`; only when `arg` is a string, number or null, else saved with `arg: null`), `whereBack_()` (called once after `me` loads: opens `{page, arg}` with `go(page, true, arg)` inside try/catch; Home when missing, when `PAGES[page]` is absent, or when the page draws an error). `signOutLocal` removes `dt_where`.

- [ ] **Step 1: Write the failing test.** `ui24c.js`: sign in, open Parties then a party, reload the page (`page.reload()`): the party screen is shown again (its name visible) without signing in; open an order and reload: same order; open a party, archive it from another context (server call), reload: Home; sign out and in again: Home.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement.** Pages that read their record from `S.*` set by a list (not from `arg`) must be reopened from an id: for those, `whereSave_` keeps `{page, id}` where the screen exposes it (use `WK_PAGES[page]()` which already returns `[table, id]` for record screens, plus each screen's own opener — e.g. `openParty(id)`, `openOrder(id)`; keep a small map `WHERE_OPEN_ = {page: function (id) {...}}` for the record screens in `WK_PAGES`). Other screens reopen with `go(page, true)`.
- [ ] **Step 4: Run `ui24c.js`, `ui4.js`, `uihelp.js`; expect PASS.**
- [ ] **Step 5: Commit.**

### Task 4: No self-approval, cancel through someone senior

**Files:**
- Modify: `src/Purchase.gs` (`apiPoSubmit_` near line 815: replace the `dtMayDecide_` short-cut; `apiPoCancel_` line 849; `dtApprovalSource_` line 897: handle table `purchase.po_cancel` or approval type `po_cancel`)
- Modify: `src/Sourcing.gs` (`apiPoAmend_` near line 494: same no-self rule)
- Modify: `src/Seed.gs` (`DROP14_`: setting `purchase.self_approve_levels` = `L1`; approval type `po_cancel`), `src/Admin.gs` (`SETTING_SPEC`: shown under purchase, kind text)
- Modify: `src/Index.html` (PO view: Cancel → Ask to cancel for those not on the setting; status chip Cancel asked; Approvals card for a cancel request)
- Modify: `tools/dictionary/wb.py` (captions `po.ask_cancel`, `po.cancel_asked`, `po.cancel_turned_down`, `opt.po_cancel`, `msg.no_approver_needed` if missing), dictionary `2.99`
- Help: topics `buy` and `approve` in three languages
- Test: `tests/sim/drop24d.js`

**Interfaces:**
- Produces: `dtSelfApproves_(user) -> boolean` (Purchase.gs): `user.isDigiTrans` false and `user.level` in the comma list of `purchase.self_approve_levels` (`none` → false). Used by submit, amend and cancel.
- Produces: cancel request = `wf.approval_request` raised by `dtRaiseApprovalFor_(tx, user, 'po_cancel', {table: 'purchase.purchase_order', id, no, total, link: 'buy', kind: 'cancel'}, total, need, 'D4', reason)` where `need` = one level above the asker (`L4`→`L3`, `L3`→`L2`, `L2`→`L1`); the PO keeps its status and gains nothing new in the dictionary (the pending request is found by `source_id` and type `po_cancel`).

- [ ] **Step 1: Write the failing tests** (`drop24d.js`), figures fixed: approval rules as seeded (L3 ₹50,000, L2 ₹2,00,000). (a) A Purchase manager (L2) sends a ₹10,000 order → `awaiting_approval`, the approver list excludes them. (b) The owner (L1) sends one → `approved`, edit log reason contains "No approver needed". (c) With `purchase.self_approve_levels` = `none`, the owner's order waits. (d) An amendment raising value by the PM → waits, not applied. (e) The PM asks to cancel their approved order without a reason → error field `reason`; with a reason → order still `approved`, one pending `po_cancel` request to an L1; a second ask → refused. (f) The owner approves the cancel → order `cancelled`, the request on the earlier approval withdrawn, the asker notified. (g) Turned down → order unchanged, asker notified. (h) A draft never sent: its maker cancels at once. (i) Ask to cancel an `awaiting_approval` order, approve the cancel → the order's original approval request is `withdrawn`. (j) The owner cancels an approved order at once with a reason.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement** per Interfaces. Approving the cancel runs the body of today's `apiPoCancel_` inside the decide's `tx` (extract it as `dtPoCancelIn_(tx, o, lines, reason)`).
- [ ] **Step 4: Run `drop24d.js`, `drop5.js`, `drop51.js`, `drop232.js`, `help.js`, `helpaudit.js`, `helpflow.js`, `captions.js`; expect PASS.** Older tests that relied on a self-approved order (a manager's order approved on sending) are updated to approve it through Approvals; list each changed test in the report.
- [ ] **Step 5: Commit.**

### Task 5: Storekeeper sees no RFQs or rate contracts, has the gate

**Files:**
- Modify: `tools/dictionary/wb.py` (STOREKEEPER: no `purchase.rfq.*`, `purchase.vendor_contract.*`, `purchase.rate_contract_line.*`; gets `purchase.gate_entry.view/create/edit`), dictionary `3.00`
- Help: none unless a topic says the storekeeper sees RFQs (check `rfq`, `contracts`, `gate`)
- Test: `tests/sim/drop24e.js`

- [ ] **Step 1: Write the failing test.** As a storekeeper: `me` tiles exclude `rfq` and `contracts`, include `gate`; `rfq.list` and `contracts.list` → `no_access`; `gate.expected` → ok. A Purchase executive still sees RFQs.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement**, regenerate, raise DD_VERSION.
- [ ] **Step 4: Run `drop24e.js`, `drop51.js`, `drop52.js`, `upgrade52.js`, `help.js`, `helpflow.js`; expect PASS.**
- [ ] **Step 5: Commit.**

### Task 6: History on every record screen

**Files:**
- Create: `src/History.gs` — `HISTORY_ACTIONS` registered through `api()` the way other `*_ACTIONS` maps are (check how `Api.gs` merges them); `apiHistoryGet_(p, user)`; `HISTORY_TABLES_` = {table: {get: right to open it, lines: [child tables with their parent column]}} covering every table in `WK_PAGES` plus the record screens that have a header (orders, bills, notes, receipts, payments, requests, quotations, parties, items, employees, quick purchases, vouchers…); `dtHistoryLine_(row, names) -> string`
- Modify: `src/Index.html` (`histBtn()` beside `wkBtn()` in `bar()`; `histOpen(table, id)` modal listing lines; the record screens map reuses `WK_PAGES` and adds the missing ones)
- Modify: `tools/dictionary/wb.py` (captions `hist.title`, `hist.none`, `hist.raised`, `hist.changed`, `hist.approved`… one per action word used), dictionary `3.01`
- Help: topic `screens` (History button) in three languages
- Test: `tests/sim/drop24f.js`, `tests/sim/ui24f.js`

**Interfaces:**
- Produces: action `history.get` {table, id} → `{lines: [{at: ISO, who: name, text: string}]}` newest first. Refused `no_access` unless the person holds `HISTORY_TABLES_[table].get` (or `user.isDigiTrans`); `not_found` for an unknown table. Includes audit rows whose `record_id` is the id or the id of one of its child rows. Text in the person's language from captions, e.g. `"Asha Nair raised it"`, `"Ravi Kumar changed qty from 10 to 12"`, `"Ravi Kumar approved it: within budget"`; masked values stay as the edit log masks them (`dtLogMask_`, `Tx._loggable`); names through `dtNames_()` so DigiTrans is "System".

- [ ] **Step 1: Write the failing tests.** `drop24f.js`: make and approve a PO (two people), `history.get` on it → at least two lines, newest first, the approver's line contains "approved"; as a sales executive without purchase view → `no_access`; as a client user, a line by the DigiTrans account says "System"; a sealed quote's figures are not in any line. `ui24f.js` (phone, Malayalam): the History button shows on a PO and on a party, opens a list, fits the phone width.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement** per Interfaces.
- [ ] **Step 4: Run both, plus `help.js`, `helpaudit.js`, `helpfull.js`, `captions.js`, `loadorder.js`, `drop222.js`; expect PASS.**
- [ ] **Step 5: Commit.**

### Task 7: Buttons only where they can act

**Files:**
- Modify: `tests/sim/buttoncrawl.js` (accept several data sets in one run; write `work/drop24/crawl.md`)
- Modify: `src/Index.html` (hide each refused button under the server's condition)
- Help: what-ifs for buttons that now hide, in the topics `helpaudit.js` names
- Test: `tests/sim/buttoncrawl.js` itself; add `node tests/sim/buttoncrawl.js drop51.js` style lines to `package.json` for the data sets used

- [ ] **Step 1: Run the crawl** with `CRAWL_AS` = every seeded role that has a test user in the data set, over `drop5.js`, `drop51.js`, `drop52.js`, `drop4.js`, `drop6.js`, `drop23.js` (the stages of purchase, receiving, sales, returns, quick buy). Record every refused button in `work/drop24/crawl.md` (screen, button, role, the server's reason).
- [ ] **Step 2: For each, hide the button** under the same condition the server checks (right in `S.me`, a flag the screen's get already sends such as `can.*`, the document status, a module or part). Where the get sends no flag, add one to the get (`can: {...}`), never a second call.
- [ ] **Step 3: Run the crawl again; expect no refused buttons** except those listed in `crawl.md` with why they stay (e.g. a refusal that depends on typed values).
- [ ] **Step 4: Run `npm test`; expect all PASS.**
- [ ] **Step 5: Commit**, and add the Drop 24 line to the CLAUDE.md Status (what changed, tests, dd-3.01, setupAll needed), committed with the code.
