# ABTEC Purchase desk install Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Install today's DigiTrans on the Google account systems.abtec@gmail.com as a stand-alone Purchase desk that can grow into the full system.

**Architecture:** No code fork. One new owner-only function `startFresh()` lets a script in an empty `DigiTrans › <code>` Drive folder build its own install; the rest is deployment (a third clasp target beside the demo and the test copy) and the app's own Modules page for the product.

**Tech Stack:** Google Apps Script, Sheets, clasp 3.4.1, the Node simulator in `tests/sim`.

**Spec:** `work/abtec/abtec-design.md`

## Global Constraints
- Client code `abtec`: folder `DigiTrans › abtec`, config sheet `abtec_config`, data files `abtec_<schema>`.
- Same `main` code as the demo; no ABTEC-only code paths.
- Never push to or write the demo's files or script (`.clasp.json`); ABTEC uses `.clasp.abtec.json` and clasp profile `abtec`.
- Scenario runs and the reset stay off (script properties `ALLOW_SCENARIOS`, `ALLOW_RESET` not set).
- The DigiTrans account stays (rule 6); the product is set to Purchase desk through `parts.apply` on the Modules page, with a reason.

## Review Focus
- `startFresh()` run in the demo's own folder (`DigiTrans › demo`): refused, nothing written.
- `startFresh()` run a second time after a successful start: refused with "started already"; `setupAll()` then changes nothing.
- A folder that is a copy (its config sheet already exists, made by Copy this system): refused, pointing to `startCopy()`.
- A script not inside `DigiTrans › <code>` (in My Drive, or under another parent): refused, nothing created.
- A start cut off by the 6-minute limit: running `setupAll()` again finishes it (setupAll is resumable).

---

### Task 1: `startFresh()` builds an install in an empty folder

**Files:**
- Modify: `src/Copy.gs` (beside `startCopy()`, line ~156)
- Create: `tests/sim/startfresh.js`
- Modify: `package.json` (add `node tests/sim/startfresh.js` to `npm test`, after `drop122.js`)
- Modify: `CLAUDE.md` (Copy.gs row: one sentence on `startFresh`)

**Interfaces:**
- Consumes: `dtProps_()`, `dtFolder_(names, create)`, `dtFindSheetFile_(folder, name)`, `DT.ROOT_PATH`, `DT.CLIENT`, `DT_CLIENT_`, `setupAll()`.
- Produces: `startFresh(): string[]` (setupAll's log), owner-run from the Apps Script editor.

- [ ] **Step 1: Write the failing test `tests/sim/startfresh.js`** following `drop122.js`'s `enter`/`leave`/`reset` pattern (own `G.props`, `global.__SCRIPT`). Cases, each a `check`:
  - script in `DigiTrans › demo`: throws `/for a new system only/`, `G.props` unchanged;
  - script directly in My Drive, and in `Other › abtec`: throws `/DigiTrans › <code>/`, no folder or file created;
  - script in a new empty folder `DigiTrans › abtec`: returns an array; `G.props.CLIENT_CODE === 'abtec'`; folders `config`, `data`, `documents`, `backup` exist under it; `G.files[G.props.CONFIG_ID].name === 'abtec_config'`; every `Config.files()` file name starts `abtec_`; `Store.all('mdm.user').length === 1` (the DigiTrans account); `Store.all('mdm.ledger').length > 50`; `ALLOW_SCENARIOS` and `ALLOW_RESET` not set;
  - `signInAs('digitrans.admin', '246810', '519730')` then `me` gives tiles;
  - second `startFresh()`: throws `/started already/`; then `setupAll()` returns `[]`;
  - a folder `DigiTrans › acme2` whose `config` already holds `acme2_config`: throws `/startCopy/`;
  - after `leave()`, the demo's files are byte-for-byte as before (the `ours()` comparison of drop122).
- [ ] **Step 2: Run** `node tests/sim/startfresh.js` — Expected: FAIL, `startFresh is not defined`.
- [ ] **Step 3: Implement `startFresh()` in `src/Copy.gs`.** Same folder test as `startCopy` (script's parent folder `code`, its parent named `DT.ROOT_PATH[0]`, `code !== DT.CLIENT`); refuse when `CLIENT_CODE` is already set (`started already`) or `<code>_config` exists in its `config` folder (use `startCopy()`); create the four folders, an empty spreadsheet `<code>_config` moved into `config`; clear the same script properties `startCopy` clears; set `CLIENT_CODE`; reset `DT_CLIENT_`; return `setupAll()`. JSDoc one line: owner runs it once from the editor.
- [ ] **Step 4: Run** `node tests/sim/startfresh.js` then `npm test` — Expected: all pass.
- [ ] **Step 5: Commit** `src/Copy.gs tests/sim/startfresh.js package.json CLAUDE.md` — "startFresh: a new system in its own Google account".

### Task 2: Install on systems.abtec@gmail.com (operational)

**Files:**
- Create: `.clasp.abtec.json` (`scriptId`, `rootDir: "src"`, same extensions as `.clasp.json`)
- Modify: `CLAUDE.md` (Deployment: ABTEC script id, web app deployment id, folder, account)

- [ ] **Step 1:** The user signs in to systems.abtec@gmail.com in the browser pane and turns on Google Apps Script API at script.google.com/home/usersettings.
- [ ] **Step 2:** `clasp -u abtec login` (the user completes the Google sign-in).
- [ ] **Step 3:** In the browser pane (new account): Drive folders `DigiTrans › abtec`; a new Apps Script project "DigiTrans ABTEC" created in `abtec` (or `clasp -u abtec create --type standalone --title "DigiTrans ABTEC" --parentId <abtec folder id> --rootDir src`, then move the id into `.clasp.abtec.json` and restore `.clasp.json` if clasp touched it). Expected: `git diff .clasp.json` empty.
- [ ] **Step 4:** `clasp -u abtec -P .clasp.abtec.json push -f`. Expected: all files pushed.
- [ ] **Step 5:** Apps Script editor (browser pane): run `startFresh`, approve the permissions as the user; then run `setupAll` until its log is `[]`. Expected: `DigiTrans › abtec › config › abtec_config` and the data files exist.
- [ ] **Step 6:** Deploy the web app (execute as me, anyone) from the editor or `clasp -u abtec -P .clasp.abtec.json deploy -d "ABTEC first install"`.
- [ ] **Step 7:** In the web app: the user signs in as `digitrans.admin` with PIN 246810 and sets a new PIN; Modules › Products › Purchase desk with reason "ABTEC: purchase desk". Expected: Home shows only the purchase, stores and quality tiles.
- [ ] **Step 8: Commit** `.clasp.abtec.json CLAUDE.md` — "ABTEC: Purchase desk on its own account".
