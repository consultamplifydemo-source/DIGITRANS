# Drop 24.4: room to grow — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Push a project of about 5.5–6 MB instead of 9.33 MB, with the source unchanged in use: Help data packed (gzip + base64) and every pushed file minified, through one build and one deploy command, the built tree tested before any push.

**Architecture:** `src/` stays the readable source that developers and tests use. `tools/build.js` turns `src/` into `build/src/` (Help data packed into `HelpData.gs`, other Help data files reduced to a comment line, every `.gs` and the scripts and styles in the `.html` files minified with names kept). The simulator can load either tree (`DT_SRC`). `tools/deploy.js` builds from a clean copy of a commit and pushes `build/src/` with the system's clasp login.

**Tech Stack:** Node (tools and the simulator in `tests/sim`), terser (new dev dependency), clasp, Google Apps Script V8.

**Spec:** `work/drop24/design-24-4.md`

## Global Constraints

- Names are never shortened: terser runs with `mangle: false`, `keep_fnames: true`, `keep_classnames: true`; every top-level `function name(` of `src/` is a top-level function declaration in `build/src/` (doGet, api, triggers and `google.script.run` find functions by name).
- The build never writes into `src/`; `build/` is ignored by git.
- The build warns when the total pushed size is above 8,500,000 bytes and refuses (exit code not 0) above 9,500,000 bytes.
- Every built file keeps its file name, so Apps Script loads files in the same order as `src/`.
- Help data is packed as gzip + base64 and unpacked with `Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(Z), 'application/x-gzip')).getDataAsString('UTF-8')`, as `dtDictionary_` does (Dictionary.gs line 7), once per call.
- Deploys build from a commit (default HEAD) checked out in a temporary worktree; uncommitted changes in the shared checkout are never pushed. Deployment ids: demo `AKfycbwLktu7PmiPqc_5gdl0irSWmj60Zvsv0t7gHF_QTaXzi-L4o2p6G9IoTTrIb2iGZaHg`, test `AKfycbzzt-E3eWuNbEqTZ_ogOOB92WTlDrHOoqbKbODy7N-AKs7a5y9-YgJvUM80WRO211Hw`, abtec `AKfycbwwrX4LVSzYmN26888DgA3FGpNvuZ2_fqQ2-9zl7RCwcpn5xBko0LiVLiFq8Y1Jjmd4`; clasp: demo `clasp` (default login, `.clasp.json`), test `-u test -P .clasp.test.json`, abtec `-u abtec -P .clasp.abtec.json`.
- No change to screens, server behaviour or the dictionary (no DD_VERSION change, no setupAll needed).
- Git: add files by name (never `git add -A` or `commit -a`); commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Work happens in a worktree on branch `drop24-4`; another session works in the main checkout.

## Review Focus

1. Hindi and Malayalam Help text after the round trip: `help.guide` and `help.topic` for en, hi, ml give exactly the same answer from `build/src` as from `src` — pinned in Task 3 (`tests/build/same.js`).
2. A `//` or `/*` inside a string or regex (URLs, `FIND_DROP_RX_`) broken by minifying — Task 2 uses terser (a parser), never line stripping; Task 3 runs `ui4.js`, `ui243.js`, `uifind.js` on the built page.
3. A data file that stops being pure data later (someone adds a function to `HelpHi.gs`) — Task 2's build refuses with the file and name, tested with a fixture.
4. Load order and top-level code: a top-level statement in `Help.gs` that reads Help data at load time would see nothing in the built tree — Task 1 moves or guards it; Task 3 runs `loadorder.js` on `build/src`.
5. Pushing the wrong tree or system: `deploy.js` refuses an unknown system name and a dirty worktree of the commit, and `--dry-run` prints the system, clasp arguments, deployment id, commit and size without pushing — Task 4.

---

### Task 1: Help data apart from Help code

**Files:**
- Create: `src/HelpData.gs`
- Modify: `src/Help.gs`, `tests/sim/lib.js` (file list line 5), `tests/sim/run.js` (line 12), `tests/sim/upgrade7.js` (lines 46, 74), `tests/sim/helpaudit.js`, `tests/sim/helpfull.js` (wherever they read Help data text), any other test that names `Help.gs` for data
- Test: `tests/sim/help.js`, `help802.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js`, `loadorder.js`

**Interfaces:**
- Produces: six pure-data files — `src/HelpData.gs`, `HelpHi.gs`, `HelpMl.gs`, `Glossary.gs`, `GlossaryHi.gs`, `GlossaryMl.gs` — each only `var NAME = <JSON-able literal>;` statements (comments allowed). `HelpData.gs` holds the data variables of `Help.gs` (`HELP_VERSION`, `HELP_GROUPS`, `HELP_TOPICS`, `HELP_FLOWS`, `HELP_HOWTO`, `HELP_AUDIT_DONE`, and any other pure literal). `HELP_ACTIONS` and every function stay in `Help.gs`.
- Produces: in `Help.gs`, `function dtHelpLoad_()` = `if (typeof dtHelpPack_ === 'function') dtHelpPack_();`, called first in every function that the outside reaches and that reads Help data (`apiHelp_`, `apiHelpTopic_`, `apiHelpPublic_`, and any other caller found by grep in `src/`). `dtHelpPack_` exists only in the built tree (Task 2).

- [ ] **Step 1:** Move the data variables from `Help.gs` to `src/HelpData.gs`, byte for byte. Any top-level statement in `Help.gs` that reads Help data at load time becomes lazy (inside a function called after `dtHelpLoad_()`).
- [ ] **Step 2:** Add `dtHelpLoad_()` and call it as stated in Interfaces.
- [ ] **Step 3:** Add `'HelpData.gs'` next to `'Help.gs'` in every test file list that loads Help, and point `helpaudit.js` / `helpfull.js` / others at `HelpData.gs` where they read Help data as text.
- [ ] **Step 4:** Run `node tests/sim/loadorder.js && node tests/sim/help.js && node tests/sim/help802.js && node tests/sim/helpaudit.js && node tests/sim/helpfull.js && node tests/sim/helpflow.js && node tests/sim/captions.js && node tests/sim/ui4.js`. Expected: all pass as on the base commit.
- [ ] **Step 5:** Commit `Drop 24.4 task 1: Help data in HelpData.gs, apart from Help code`.

### Task 2: The build

**Files:**
- Create: `tools/build.js`, `tests/build/build.js`, `tests/build/fixtures/impure/` (a copy-shaped tiny src with an impure `HelpHi.gs`)
- Modify: `package.json` (devDependency `terser`; script `"build": "node tools/build.js"`), `.gitignore` (`build/`)

**Interfaces:**
- Consumes: the six pure-data files from Task 1; `dtHelpLoad_()` calling `dtHelpPack_`.
- Produces: `node tools/build.js [--src <dir>] [--out <dir>]` (defaults `src`, `build/src`); exit 0 with a size report (bytes per part: Help, Index.html, other html, server code, dictionary; total), exit 1 on impure data, a terser error, or total > 9,500,000; prints a warning line starting `WARNING size` above 8,500,000. Also exports `build({src, out}) -> {total, parts, files}` for tests.
- Produces: `build/src/HelpData.gs` = `var DT_HELP_Z = "<base64>";` plus `function dtHelpPack_()` that, once per call, unpacks and assigns every Help data global (`HELP_VERSION`, `HELP_TOPICS`, …, `HELP_TR_HI_`, `HELPHOWTO_TR_HI_`, `GLOSSARY_TR_ML_`, `HELP_TERMS`, …) with `globalThis`/top-level assignment so `Help.gs` code sees the same names. The other five data files become `// packed into HelpData.gs` only. `appsscript.json` is copied unchanged.

- [ ] **Step 1: Write the failing tests** in `tests/build/build.js` (plain Node with `assert`, run by `node tests/build/build.js`):
  - `packs help`: build into a temp dir; evaluate built `HelpData.gs` in a vm with a `Utilities` stub (from `tests/sim/gas.js`), call `dtHelpPack_()`; each Help global deep-equals the one from evaluating the six `src/` data files.
  - `other help files are stubs`: built `HelpHi.gs` etc. are under 100 bytes.
  - `names kept`: every `^function (\w+)\(` name in `src/*.gs` matches `function <name>(` in the same built file; no built `.gs` contains `/**`.
  - `same files`: built file names equal `src/` file names.
  - `smaller`: built total < 6,500,000 bytes and Help part < 700,000.
  - `refuses impure`: build of `tests/build/fixtures/impure` throws/exits 1 with a message naming `HelpHi.gs`.
  - `refuses too big`: `build({src, out, limit: 1000})` refuses (the limit is an option for tests, default 9,500,000).
- [ ] **Step 2:** Run `node tests/build/build.js`. Expected: FAIL (tools/build.js not found).
- [ ] **Step 3:** Implement `tools/build.js`: evaluate data files with `vm` and check each top-level statement is a `var` of a literal (terser's or acorn's parse via terser is enough); JSON → gzip level 9 → base64; minify `.gs` with terser (`compress: false, mangle: false, format: {comments: false}, keep_fnames: true, keep_classnames: true`); in `.html` files minify each `<script>` body with the same options, strip CSS comments and leading whitespace in `<style>`, strip leading whitespace of other lines (no multi-line strings or `<pre>` content exists; assert none: refuse if a `<pre>`/`<textarea>` opens and closes on different lines). Install terser with `npm install --save-dev terser`.
- [ ] **Step 4:** Run `node tests/build/build.js` and `node tools/build.js`. Expected: PASS; report total between 5,000,000 and 6,500,000.
- [ ] **Step 5:** Commit `Drop 24.4 task 2: tools/build.js packs Help and minifies what is pushed`.

### Task 3: Test the built tree

**Files:**
- Modify: `tests/sim/lib.js`, `tests/sim/run.js`, `tests/sim/loadorder.js`, `tests/sim/uikit.js` (and the UI tests' shared page loader if separate) — source dir from `process.env.DT_SRC` (default `src`); `tools/build.js` (after building, runs the checks below on the output unless `--no-check`)
- Create: `tests/build/same.js`
- Modify: `package.json` (`npm test` starts with `node tests/build/build.js`)

**Interfaces:**
- Consumes: `build()` from Task 2.
- Produces: `DT_SRC=<dir>` honoured by the simulator; `node tools/build.js` exit 1 if any check fails, naming it.

- [ ] **Step 1: Write the failing test** `tests/build/same.js`: build to a temp dir; in two simulator runs (`DT_SRC=src` and `DT_SRC=<built>`), sign in as the DigiTrans account and as one client user, call `help.guide` with lang en, hi, ml, `help.topic` for 3 topics (one per group) in each language, and `help.public` in each language; assert JSON-equal answers between the two trees.
- [ ] **Step 2:** Run `node tests/build/same.js`. Expected: FAIL (`DT_SRC` not honoured: both runs load `src`, or the built run fails to load).
- [ ] **Step 3:** Implement `DT_SRC` in the four loaders; in `tools/build.js` run, with `DT_SRC` set to the output: `tests/sim/loadorder.js`, `tests/sim/help.js`, `tests/sim/help802.js`, `tests/build/same.js` (pointed at the output), `tests/sim/ui4.js`, `tests/sim/ui243.js`, `tests/sim/uifind.js`.
- [ ] **Step 4:** Run `node tests/build/same.js && node tools/build.js`. Expected: PASS, every check named OK.
- [ ] **Step 5:** Commit `Drop 24.4 task 3: the built tree is tested before it is pushed`.

### Task 4: One deploy command, and the documentation

**Files:**
- Create: `tools/deploy.js`, `tests/build/deploy.js`
- Modify: `CLAUDE.md` (Deployment sections and a Status entry for Drop 24.4; the files table gains `tools/build.js`, `tools/deploy.js`, `src/HelpData.gs`)

**Interfaces:**
- Consumes: `tools/build.js` (with checks).
- Produces: `node tools/deploy.js <demo|test|abtec> "<description>" [--commit <ref>] [--setup] [--dry-run] [--new]`:
  - makes a detached worktree of the commit (default HEAD) under `../dt-build-<system>`, copies the `.clasp*.json` files, runs the build with checks there;
  - writes a temporary clasp project file with `rootDir: "build/src"` and the system's `scriptId`, runs `clasp [-u <login>] -P <tmp> push -f`, then `clasp ... deploy -i <deployment id> -d "<description>"` (`--new`: a new deployment instead of `-i`, for test addresses); prints the version and total size; copies the pushed `build/src` to `build/<system>/` in the main checkout (ignored by git) so a line in Google's error messages can be looked up; removes the worktree;
  - `--setup` on test runs `clasp -u test -P <tmp> run setupAll` until it returns without "Time limit near"; on demo and abtec prints that setupAll is run in the editor;
  - refuses an unknown system; `--dry-run` prints system, login, scriptId, deployment id, commit and built size, pushes nothing.

- [ ] **Step 1: Write the failing test** `tests/build/deploy.js`: `deploy.js bogus "x" --dry-run` exits 1 naming the systems; `deploy.js test "x" --dry-run` exits 0 and prints the test deployment id and `rootDir build/src`; nothing under `git status --porcelain src` changes.
- [ ] **Step 2:** Run it. Expected: FAIL (tools/deploy.js not found).
- [ ] **Step 3:** Implement `tools/deploy.js` as in Interfaces.
- [ ] **Step 4:** Run `node tests/build/deploy.js`. Expected: PASS.
- [ ] **Step 5:** Update CLAUDE.md: Deployment (demo), (ABTEC): push and redeploy only with `node tools/deploy.js …`; the source/build split in one paragraph; Status entry Drop 24.4 with the measured sizes. Commit `Drop 24.4 task 4: tools/deploy.js and the deploy notes`.

## Rollout (after the final review, by the controller with the user's yes per system)

1. `node tools/deploy.js test "Drop 24.4: room to grow" --setup`, then 60 parallel loads of the test address (as on 10 Dec 2026).
2. `node tools/deploy.js abtec "TEST ONLY: Drop 24.4" --new` beside the live @12, then the same load test on both.
3. With the user's yes: the demo, then ABTEC's live address.
