# Drop 26: R&D department and lab module (RND) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Research & Development department (D7, schema `rnd`) with three job roles, and a lab module RND for projects, a parameter library and specification, versioned trials with cost, graded tests, shelf-life studies with nightly reminders, approval, screens, registers and Help.

**Architecture:** New tables in schema `rnd` (own data file `<client>_rnd`, made by setupAll from the dictionary). Server code in one new file `src/Rnd.gs` (plus `src/RndRegs.gs` for the registers), registered as an industry-style module through `dtIndRegister_` and gated by `dtIndOn_(user, 'RND', 'rnd.project')`. Every write goes through `Tx.run`. Pages in one Index.html block "Drop 26". RND belongs to no product part (always available once DigiTrans switches it on), so ABTEC's Custom product with ops off still gets it.

**Tech Stack:** Google Apps Script (src/*.gs, src/Index.html), Python dictionary generator (tools/dictionary), Node simulator tests (tests/sim), Playwright for the screen test.

**Spec:** `work/rnd/rnd-design.md` (approved by Amplify, 18 Dec 2026; "Amplify's answers" at its end bind every task). Read it before your task. Also read CLAUDE.md "Non-negotiable rules".

## Global Constraints

- Drop number **26**. Branch `drop26-rnd`. Never touch branches `drop24-5` or `drop25`. Never push, merge or deploy.
- Dictionary version **dd-3.09**; `DT.DD_VERSION` = `'3.09'` in `src/Util.gs`. Every task that changes `spec_tables.py` or `wb.py` regenerates with `cd tools/dictionary && python3 build.py && python3 wb.py && python3 export_gs.py dd-3.09` (on Windows `python` if `python3` is missing) and commits `src/Dictionary.gs`, `tests/sim/dictionary.json` and the workbook with it.
- Never add a column in code; tabs and columns only from the dictionary.
- Every write through `Tx.run(name, user, fn)`; never change a row from `Store.find`/`get` before `tx.update` (work on a copy).
- Every caption in English, Hindi and Malayalam (`wb.py` `UI_TEXT` / `UI_ACTION`); caption keys start with `rnd.` (tile `rnd_lab`, group `grp_rnd`). Choice codes are shown through `opt.<code>` captions in sentence case; never a raw code.
- Module **RND** "Research and development (lab)", department D7, depends on CORE only (`DEPENDS["RND"] = []`), off by default; only DigiTrans switches it. Not in any `PARTS_` entry.
- Secrecy (Amplify answer 1): only R&D staff, OWNER and GM hold any `rnd.*` right. CLIENT_SUPER and every other role hold none. `RND_LAB_TECH` never holds `rnd.trial_line.view`; without that right the server never sends trial lines, quantities, rates, amounts, `cost_total`, `cost_per_unit` or the project's `target_cost` — in answers, registers, PDFs, Excel, History and the edit log.
- Approving: holder of `rnd.trial.approve` (RND_HEAD, OWNER, GM), never the trial's `made_by_user_id` nor its `created_by`. A reason is required to approve a failed trial or one with a rejected mandatory shelf-life result (Amplify answer 3).
- Rights checks with `user.can(...)`; module check `dtIndOn_` at the top of every action function.
- Nothing posts stock or journals. No budgets or cost centres.
- Phone: everything fits 375 px in Malayalam; save buttons grey until something changes (Drop 8.1.1 gate); a button shows only where the server would accept it.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Each new test goes in `tests/steps.txt` (one `node tests/sim/<file>.js` line, before the `pdfall` lines).

## Decisions left to the builder (recorded here)

- Drop number 26; registers **14.01, 14.02, 14.03**.
- Home: a new department group `rnd` (caption `grp_rnd` "Research and development", icon `science`), placed after `ops` in `TILE_GROUPS` and `GROUP_ORDER`. No department dashboard (D7 maps to no dashboard), so the department tile opens its one task, R&D lab.
- `pct` is shown only when the batch unit and every line's base unit are all mass (`KGS` 1, `GMS` 0.001) or all volume (`LTR` 1, `MLT` 0.001); otherwise blank.
- `version_no` of a new version = the highest `version_no` in the project + 1 (unique within the project even when two versions branch from one parent).
- Files: Drive `dtDocsRoot_()` › `rnd` › `<trial_no>`, validated with `dtVoucherFilesIn_`, kept as JSON `[{fileId, name, mime, kb}]` in `rnd.trial.files`, served by `rnd.file` (logged `export`), as quick purchases do.
- Trial lines hold catalogue items only.
- A shelf-life point is **done** once every active spec line of the project has a result at that point; skipped with a reason by hand. The shelf-life flag is worked out (any rejected mandatory result at a point), not stored.
- Help topic id `rnd`, Help group `quality`; flowchart id `rnd`.
- New group companies get the parameter library by adding `rnd.parameter` to `CLONE_TABLES_` (Group.gs) and get the series through `dtGroupTopUp_` as usual.

## Review Focus

1. **A lab technician probing for cost.** `rnd.trialGet`, `rnd.projectGet`, registers 14.01/14.02 (run, PDF, Excel), `history.get` and `editlog.list` all asked as RND_LAB_TECH must contain no ingredient item, quantity, rate, amount or cost. (Task 6 tests every one.)
2. **Approving one's own trial through a second account path.** The maker as RND_HEAD, and the person who saved the draft (created_by) but did not make it, are both refused. (Task 6.)
3. **Units that cannot be converted.** A line in a unit the item lacks is refused (`dtLineUnit_` throws); a batch in `NOS` with lines in `KGS` saves with `pct` blank and a cost per NOS. (Task 3.)
4. **Results on a trial that is still a draft, dropped or rejected, or on a retired spec line, or a non-number for a number parameter** are refused with a field error. (Task 4.)
5. **Clock and repeats in reminders.** Running the nightly step twice on the same day tells nobody twice; a point due while RND is switched off is told once RND is on again; a stopped study's points are never told. (Task 5.)

---

### Task 1: Department D7, schema rnd, module RND, the tables and the three job roles

The part Amplify needs first: after this task, setupAll on a fresh or existing install has department D7 and the job roles, so ABTEC's people can be placed in R&D.

**Files:**
- Modify: `tools/dictionary/spec_tables.py` (department code choices add `D7`, `transaction_schema` choices add `rnd`, `cfg.dashboard_widget.dept` unchanged; the eight tables below)
- Modify: `tools/dictionary/deck.json` (`MODULES.RND = ["Research and development (lab)", "D7"]`; add `RND` to profile M2 Process manufacturing's module list)
- Modify: `tools/dictionary/build.py` (`DEPENDS["RND"] = []`)
- Modify: `tools/dictionary/wb.py` (P row `rnd.trial.approve`; grants; JOB_ROLES; UI_ACTION `rnd_lab` and `grp_rnd`; `opt.*` captions for every new choice; `dash.dept_*` untouched)
- Modify: `tools/dictionary/permission_matrix.py` (depts `D7`)
- Modify: `src/Seed.gs` (fresh-install department list; `dtUpgrade_` step 68; constant `RND_PARAMS_`)
- Modify: `src/Ledger.gs` (`NUMBER_TARGETS.rnd_project = ['rnd.project','code']`, `NUMBER_TARGETS.rnd_trial = ['rnd.trial','trial_no']`)
- Modify: `src/Group.gs` (`CLONE_TABLES_` add `'rnd.parameter'`)
- Modify: `src/Roles.gs` (`DEPT_NAMES_` D7), `src/Dashboards.gs` (`DASH_DEPT_OF_.D7 = []`), `src/Exit.gs` (clearance map: D7 → `['RND_HEAD']`), `src/Api.gs` (`TILE_GROUPS` add `'rnd'` after `'ops'`), `src/Index.html` (`GROUP_ORDER`, `Store_depts()` fallback, `EX_DEPT` add D7 / rnd)
- Modify: `src/Util.gs` (`DD_VERSION: '3.09'`)
- Test: `tests/sim/drop26a.js`, `tests/sim/upgrade26.js`

**Tables** (all `t("rnd", …, owner "D7", module "RND", comp True, br False, split "none", row_filter "company", cache False)`; columns exactly as the design's "Tables (schema rnd)" section plus `rnd.parameter`):
- `rnd.parameter`: `name|text|Y`, `unit|text`, `kind|text|Y||number,pass_fail,text`, `method|text`, `status|text|Y||active,retired`
- `rnd.project`: numbering `code`; columns per design; `product_type`, `form`, `stage` choices verbatim from the design; `owner_user_id` → `mdm.user`; `approved_trial_id` → `rnd.trial`; `target_uom` → `mdm.uom`.
- `rnd.spec_line`: per design plus `parameter_id|uuid||rnd.parameter`.
- `rnd.trial`: numbering `trial_no`; per design; `files|jsonb`.
- `rnd.trial_line`, `rnd.stability_study`, `rnd.stability_point`, `rnd.test_result`: per design. `test_result.file|text` (a Drive file id).

**Rights** (generated per table by the usual rules, then assigned in `grants()` / `JOB_ROLES`):
- `RND_HEAD` "R&D Head", D7, L2, module RND, reports to GM, `"RND:full"`, extra `rnd.trial.approve,wf.approval_request.approve`, desc "Heads R&D: projects, trials, tests and shelf life; approves trials".
- `RND_SCIENTIST` "R&D Scientist / Formulator", D7, L3, RND, reports to RND_HEAD, `"RND:work"`, desc "Projects, trial formulations, tests and shelf-life studies".
- `RND_LAB_TECH` "R&D Lab Technician", D7, L4, RND, reports to RND_HEAD, mods `""`, extra = `.view` of `rnd.project, rnd.spec_line, rnd.parameter, rnd.trial, rnd.stability_study, rnd.stability_point, rnd.test_result` plus `rnd.test_result.create, rnd.test_result.edit`; removed `rnd.trial_line.*`.
- OWNER and GM: every `rnd.*.view` plus `rnd.trial.approve`. No other system role gets any `rnd.*` right (add an explicit skip in `grants()` before any generic rule could give them, e.g. CLIENT_SUPER's all-rights rule).

**Seed step 68** (in `dtUpgrade_`, each part checks before it writes):
- `mdm.department` D7 "Research & Development", `transaction_schema: 'rnd'` when missing (shared table, one row).
- For every non-deleted company: number series `['rnd_project','RDP/{FY}/####']` and `['rnd_trial','RDT/{FY}/####']` for the newest open year when the company has none of that type (same code path as `DROP14_.series` in step 55 — reuse it by adding the two rows to `DROP14_.series` if step 55's loop is re-run each setupAll; otherwise loop here).
- For every company with no `rnd.parameter` rows: `RND_PARAMS_` = `[['Cell count','CFU/g','number','Serial dilution and plate count'], ['pH','','number','pH meter, 1:10 suspension'], ['Moisture','%','number','Loss on drying at 105 °C'], ['Particle size','µm','number','Sieve analysis'], ['Contamination','','pass_fail','Plate for contaminants'], ['Active content','%','number','As per the product method'], ['Viscosity','cP','number','Brookfield viscometer']]`, status active. Fresh installs get the same through the same step.
- Job-role designations `JR-RND_HEAD` etc. come from the existing step 25 logic; verify it adds new job roles on a re-run (if not, extend it), off, with RND_HEAD's line to the GM's designation.

- [ ] **Step 1: Write `tests/sim/drop26a.js`** (fresh install through the usual `require('./lib.js')` set-up): checks
  - `Store.find('mdm.department', d => d.code === 'D7')[0]` has name "Research & Development", schema `rnd`;
  - `cfg.files` has a row with schema `rnd` and the spreadsheet holds all eight tabs;
  - roles RND_HEAD (L2, reports_to GM), RND_SCIENTIST (L3), RND_LAB_TECH (L4) exist with kind job and status off, and designations `JR-RND_*` exist, off;
  - RND_LAB_TECH holds `rnd.test_result.create` and not `rnd.trial_line.view`; RND_HEAD and GM and OWNER hold `rnd.trial.approve`; CLIENT_SUPER, SALES_MGR, STORE_MGR, ACC_MGR hold no `rnd.` right;
  - number series `rnd_project` pattern `RDP/{FY}/####` and `rnd_trial` `RDT/{FY}/####` for the company;
  - seven `rnd.parameter` rows (names as `RND_PARAMS_`), Contamination kind `pass_fail`;
  - module RND listed in `modules.list`, off, depends on nothing;
  - `employees.list`' department choices (or `departments.list`) include D7;
  - a second `setupAll()` (after `Store._memo = {}; Store._known = {};`) adds no department, series, parameter, role or designation row.
- [ ] **Step 2: Write `tests/sim/upgrade26.js`**: extract the current main into a temp dir (`git archive 1efbeb9 src tests/sim/dictionary.json | tar -x -C <os.tmpdir()/up26>`), build an install with that old src and dictionary as `upgrade7.js` does with its legacy folder, add a company user and an item, then load the new `src` and run `setupAll()` twice; check D7, the roles, the series, the parameters, the `rnd` file, and that the second run adds nothing and old data is untouched.
- [ ] **Step 3: Run both** — `node tests/sim/drop26a.js` and `node tests/sim/upgrade26.js`. Expected: FAIL (no D7).
- [ ] **Step 4: Make the dictionary, seed and list changes above; regenerate dd-3.09.**
- [ ] **Step 5: Run both again.** Expected: every check passes. Also run `node tests/sim/loadorder.js`, `node tests/sim/flow.js` (or the first steps of steps.txt), `node tests/sim/drop823.js`, `node tests/sim/drop25a.js`, `node tests/sim/parts.js` and `node tests/sim/captions.js`: all pass.
- [ ] **Step 6: Add both tests to `tests/steps.txt`; commit** "Drop 26.1: department D7 Research & Development, schema rnd, module RND and its tables, job roles RND_HEAD, RND_SCIENTIST, RND_LAB_TECH; seed step 68".

---

### Task 2: Projects, the parameter library and the specification (server)

**Files:**
- Create: `src/Rnd.gs`
- Modify: `src/History.gs` (`HISTORY_TABLES_['rnd.project'] = { get: 'rnd.project.view', lines: [['rnd.spec_line','project_id']] }`)
- Modify: `src/Index.html` only if a read action needs adding to `FIND_READS_` (none in this task)
- Test: `tests/sim/drop26b.js`

**Interfaces — Produces** (`RND_ACTIONS` registered with `dtIndRegister_`; every fn starts with `dtRndOn_(user)` = `dtIndOn_(user, 'RND', 'rnd.project')`):
- `rnd.home` {p: `rnd.project.view`} ({q?}) → `{projects: [{id, code, name, stage, productType, form, trials, approvedNo}], due: [] (filled in Task 5), can: {project: bool, param: bool}}`
- `rnd.projectGet` ({id}) → `{project: {…all columns; targetCost only with rnd.trial_line.view}, spec: [{id, seq, parameterId, parameter, unit, kind, min, max, target, method, mandatory, status, hasResults}], trials: [] (Task 3), can: {edit, spec, trial, stage}}`
- `rnd.projectSave` (any create/edit) ({id?, version?, name, productType, form, objective, targetCost, targetUom, ownerUserId, startOn, targetOn, note}) → project; new project: `code` from `Numbers.next(tx, user, 'rnd_project', startOn||today)`, stage `idea`. `targetCost` ignored unless the person holds `rnd.trial_line.view`.
- `rnd.projectStage` (`rnd.project.edit`) ({id, stage: 'on_hold'|'dropped'|'trials', reason}) — reason required for on_hold and dropped; `trials` only from on_hold.
- `rnd.params` (`rnd.parameter.view`) → `{params: [...], can}`; `rnd.paramSave` (create/edit) ({id?, name, unit, kind, method, status}) — name unique (case-insensitive) among active parameters; retired never deleted.
- `rnd.specSave` (`rnd.spec_line.create|edit`) ({projectId, id?, parameterId, unit?, min?, max?, target?, method?, mandatory}) — the parameter brings `parameter`, `unit`, `kind`, `method`; the line may change limits and method; `min ≤ max` when both; `kind` is the parameter's and never changes on a line with results; `seq` = max + 1.
- `rnd.specRetire` ({id, reason}) — a line with results is retired; one without results is soft-deleted.
- Helper `dtRndGrade_(kind, min, max, value) -> {grade: 'good'|'rejected'|'', number: Number|null, error: ''}` exported for Task 4.
- Helper `dtRndSeesCost_(user) = user.can('rnd.trial_line.view')`.

- [ ] **Step 1: Write `tests/sim/drop26b.js`** (set-up: `sales19('26b')`-style company, `modules.apply` RND on, users RND_HEAD Hari, RND_SCIENTIST Sona, RND_LAB_TECH Lalu, a SALES_MGR Sam; job roles must be switched on first with `jobroles.apply` as DigiTrans). Checks:
  - with RND off, `rnd.home` answers `module_off`;
  - Sona saves project "Neem bio-pesticide" (product_type biopesticide, form wettable_powder, target cost 120 per KGS): code matches `/^RDP\/\d{4}-\d{2}\/0001$/`, stage idea;
  - Sam is refused `rnd.home` (no right); Lalu sees the project without `targetCost`;
  - `rnd.params` lists the seven seeded; Sona adds "Spore count" (CFU/g, number); a second "spore COUNT" is refused;
  - spec lines: Cell count min 1e8 mandatory; pH min 6.5 max 7.5 mandatory; Contamination mandatory; Moisture max 8 optional; a line with min 9 max 7 is refused;
  - `dtRndGrade_('number', 6.5, 7.5, '7.0').grade === 'good'`; `'8'` rejected; `'abc'` gives an error; `dtRndGrade_('pass_fail', null, null, 'fail').grade === 'rejected'`; text `'clear'` good, `''` is an error;
  - on_hold without a reason refused; with reason set; back to trials;
  - `history.get` {table: 'rnd.project', id} lists the saves.
- [ ] **Step 2: Run: `node tests/sim/drop26b.js`.** Expected: FAIL.
- [ ] **Step 3: Implement the actions above in `src/Rnd.gs`.**
- [ ] **Step 4: Run drop26b, drop26a, loadorder.js.** Expected: PASS.
- [ ] **Step 5: Add to steps.txt; commit** "Drop 26.2: R&D projects, parameter library and specification".

---

### Task 3: Trials, versions, cost and files (server)

**Files:**
- Modify: `src/Rnd.gs`
- Modify: `src/History.gs` (`'rnd.trial': { get: 'rnd.trial.view', lines: [['rnd.trial_line','trial_id'],['rnd.test_result','trial_id']] }`)
- Test: `tests/sim/drop26c.js`

**Interfaces — Consumes:** Task 2 actions; `dtLineUnit_(item, asked, dflt) -> {uom, factor}` (throws on a unit the item lacks), `dtItemUnits_(item)` (Masters.gs); `dtDocsRoot_()`, `dtVoucherFilesIn_(files, errs)`.
**Produces:**
- `dtRndRate_(item) -> Number`: company stock_balance value ÷ qty where qty > 0 (all places), else `last_purchase_rate`, else `purchase_rate`, else 0 — per base unit.
- `dtRndPlan_(lines, batchSize, batchUom) -> {lines: [{itemId, seq, role, qty, uom, factor, rate, amount, pct}], total, perUnit}`: amount = round2(qty × factor × rate); total = Σ amount; perUnit = round2(total ÷ batchSize); pct = round2(base-qty-in-family ÷ batch-in-family × 100) only when every unit is in one family (mass `KGS:1, GMS:0.001`; volume `LTR:1, MLT:0.001`), else null.
- `rnd.lookups` (`rnd.trial_line.view`) → `{items: [{id, name, code, uom, units}], uoms}` (key ends in `items` so the page's item picker registers them).
- `rnd.trialSave` (`rnd.trial.create|edit` and `rnd.trial_line.create|edit`) ({projectId, id?, version?, batchSize, batchUom, method, changes, lines: [{itemId, qty, uom, role, note}]}) — draft only; rates refreshed on every save; new trial: `trial_no` = `Numbers.next(…'rnd_trial'…)`, `version_no` = max in project + 1 (1 for the first), status draft; project stage idea → trials. At least one line; qty > 0; `changes` required when `parent_trial_id` is set.
- `rnd.trialVersion` ({id, changes}) — copies lines (rates refreshed), method, batch into a new draft with `parent_trial_id`; `changes` required.
- `rnd.trialMade` ({id, madeOn}) — draft → made, `made_by_user_id` = user, rates frozen (no refresh after); madeOn ≤ today.
- `rnd.trialDrop` ({id, reason}) — the maker, the creator or a holder of `rnd.trial.approve`; before approval; reason required.
- `rnd.trialFile` ({id, files}) and `rnd.file` ({id, fileId}) as described in Decisions.
- `rnd.trialGet` ({id}) → `{trial: {…, costTotal, costPerUnit, target (project target_cost) — only with cost right}, lines (only with cost right), parent: {id, no, version}, children, files, tests: (Task 4), studies: (Task 5), can: {edit, made, version, drop, approve, reject, test, study, file}}`.
- `rnd.projectGet.trials` now: `[{id, no, version, parentNo, status, madeOn, costPerUnit?, approved: bool}]` ordered by version.

- [ ] **Step 1: Write `tests/sim/drop26c.js`.** Items: Neem cake (base KGS, other unit BAG = 50 KGS, `last_purchase_rate` 20 per KGS), Talc (base KGS, `purchase_rate` 8), Trichoderma culture (base GMS, `purchase_rate` 0.5). Checks, figures by hand:
  - trial 1: batch 10 KGS; Neem cake 0.1 BAG (active), Talc 4.5 KGS (carrier), Trichoderma 500 GMS (active) → amounts 100.00, 36.00, 250.00; total 386.00; per unit 38.60; pct 50, 45, 5;
  - trial_no matches `RDT/…/0001`, version 1, draft; project stage now trials;
  - a line in LTR for Talc is refused naming the unit; qty 0 refused;
  - give Talc stock of 100 KGS valued 700 (opening stock through the usual action) and save the draft again → Talc rate 7, amount 31.50, total 381.50;
  - `rnd.trialMade` → made, made_by Sona; then stock value changes but `trialGet` still shows 381.50;
  - `rnd.trialVersion` without `changes` refused; with "Less talc" → version 2, parent trial 1, draft, same three lines;
  - a batch of 1 NOS with the same lines → pct null for every line, perUnit = total;
  - Lalu's `trialGet` has no `lines` key and no `costTotal`, `costPerUnit` or `target`; Lalu's `trialSave` refused;
  - `rnd.trialDrop` without a reason refused; Sam refused; Sona with a reason → dropped;
  - a file (a small PNG data URL) added: `rnd.file` returns it to Hari; refused to Sam.
- [ ] **Step 2: Run it; expected FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run drop26c, drop26b: PASS.**
- [ ] **Step 5: steps.txt; commit** "Drop 26.3: R&D trials with versions, cost from the items' own rates, and files".

---

### Task 4: Tests with grading and the trial's pass or fail

**Files:** Modify `src/Rnd.gs`; Test `tests/sim/drop26d.js`.

**Interfaces — Consumes:** `dtRndGrade_` (Task 2); trial states (Task 3).
**Produces:**
- `rnd.result` (`rnd.test_result.create`) ({trialId, specLineId, pointId?, value, testedOn?, note?, file?}) → `{result, trialStatus}`: trial must be made, testing, passed, failed or approved (not draft, dropped, rejected); the spec line active and of the trial's project; the value graded (`number_value` set for numbers); a new row every time (earlier ones stay; the latest by `created_at` counts). For a first test (no `pointId`) the trial status is worked out again when it is made/testing/passed/failed: all active mandatory lines with a latest first-test result `good` → passed; any active mandatory line latest `rejected` → failed; else testing.
- `dtRndTests_(trialId) -> {lines: [{specLineId, parameter, unit, kind, mandatory, min, max}], cols: [{pointId|null, day, dueOn, status}], cells: {'<specLineId>|<pointId or 0>': {value, grade, testedOn, by, count}}}` — included in `rnd.trialGet` as `tests` for every viewer.
- `dtRndShelfFlag_(trialId) -> bool`: any latest result at a point on an active mandatory line is rejected.

- [ ] **Step 1: Write `tests/sim/drop26d.js`** (reuse the project and spec of drop26b's set-up through a shared helper `tests/sim/rnd26.js` exporting `setup(tag) -> {ok, dt, users: {hari, sona, lalu, sam, gm}, project, spec, items}` and `trial(...)`; create that helper in this task and refactor drop26b/c to use it only if cheap). Checks:
  - a result on a draft trial is refused; after made, Lalu enters pH 7.0 → good, trial testing;
  - Cell count "abc" refused with a field error; `2e8` good; Contamination "pass" good → all mandatory good → passed (Moisture optional, not entered);
  - Moisture 9 (optional, rejected) keeps passed;
  - pH again 8.0 → rejected → failed; the earlier 7.0 row is still in `rnd.test_result` (2 rows for pH), the cell shows 8.0 with count 2;
  - a result against a retired spec line refused; against another project's spec line refused;
  - Sam refused; the edit log has both pH rows.
- [ ] **Step 2: Run: FAIL. Step 3: implement. Step 4: run drop26b–d: PASS.**
- [ ] **Step 5: steps.txt; commit** "Drop 26.4: R&D test results graded against the specification; a trial passes or fails".

---

### Task 5: Shelf-life studies and nightly reminders

**Files:** Modify `src/Rnd.gs`, `src/Setup.gs` (`jobNightlyFor_`: `if (typeof dtRndNightly_ === 'function') run('rnd', function () { return dtRndNightly_(user); });   // Drop 26`), `work/help18/jobs.json` (`"rnd": {"topic": "rnd", "says": "<a regex matching the topic's reminder words>"}`). Test `tests/sim/drop26e.js`.

**Interfaces — Produces:**
- `rnd.studyStart` (`rnd.stability_study.create`) ({trialId, condition, conditionNote?, startOn, days: '0,30,90,180'}) — the trial made or later (not draft, dropped, rejected); days: whole numbers 0–3650, unique, sorted, at least one; one `rnd.stability_point` per day with `due_on` = startOn + day, status due; project stage idea/trials → shelf_life. `conditionNote` required when condition is `other`.
- `rnd.studyStop` ({id, reason}) — running → stopped, reason required; its due points are skipped with that reason.
- `rnd.pointSkip` ({id, reason}) — due → skipped.
- After every `rnd.result` with a `pointId`: the point is done (`done_on`) once every active spec line has a result there; the study is done when every point is done or skipped.
- `rnd.due` / `rnd.home.due`: points of running studies, status due, `due_on` ≤ today + 7 → `[{pointId, studyId, trialId, trialNo, projectName, condition, day, dueOn, late: dueOn < today}]`, oldest first.
- `dtRndNightly_(user) -> 'off' | {told: n}`: `'off'` when `user.modules.RND === false || !Config.has('rnd.stability_point')`; otherwise each due point of a running study with `due_on ≤ today` and blank `told_on` → one notice (`dtNotify_`, link `'rndTrial|rnd.trial|<trialId>'` following the existing `page|table|id` form) to the trial's maker and every `dtUsersWith_(user, 'rnd.test_result.create')` (each person once), then `told_on` = today, all in one `Tx.run('rnd_told', …)`.

- [ ] **Step 1: Write `tests/sim/drop26e.js`** with `DT_NOW_` moved: study on a made trial, condition c54_accelerated, start 2026-12-01, days "0,14" → 2 points due 2026-12-01 and 2026-12-15; project stage shelf_life; days "0,0" and "-3" refused; condition other without a note refused;
  - clock 2026-12-01: nightly tells Sona (maker) and Lalu once each about day 0; a second run the same day tells nobody;
  - results for all four active spec lines at day 0 → point done; day 14 not yet; `rnd.due` on 2026-12-10 lists day 14 (not late); on 2026-12-16 late;
  - pH rejected at day 14 → `dtRndShelfFlag_` true; trial status unchanged (still passed);
  - all lines at day 14 → study done;
  - a second study stopped with a reason → its points skipped; clock moved past them → never told;
  - RND switched off: nightly returns 'off' and writes nothing; switched on again the next day → an untold due point is told.
- [ ] **Step 2: FAIL. Step 3: implement. Step 4: run drop26b–e and `node tests/sim/helpflow.js` (jobs.json entry): PASS.**
- [ ] **Step 5: steps.txt; commit** "Drop 26.5: R&D shelf-life studies, check points and nightly reminders".

---

### Task 6: Approval, secrecy everywhere, group companies and RND off

**Files:** Modify `src/Rnd.gs`, `src/VendorPortal.gs` (`dtLogMask_`: `RND_LOG_MASK_ = {'rnd.trial_line': ['item_id','qty','uom','pct','rate','amount','note'], 'rnd.trial': ['cost_total','cost_per_unit'], 'rnd.project': ['target_cost']}`, masked with `dtKeysLogMask_` when `!user.can('rnd.trial_line.view')`). Test `tests/sim/drop26f.js`.

**Interfaces — Produces:**
- `rnd.approve` (`rnd.trial.approve`) ({id, reason?}) — refused to the trial's `made_by_user_id` and its `created_by`; status passed, or failed with a reason; a passed trial with `dtRndShelfFlag_` true needs a reason; sets trial approved, `decided_by/at`, `decision_note`; project stage approved, `approved_trial_id`; a trial approved earlier in the project goes back to the status its first tests give (`passed`/`failed`).
- `rnd.reject` (`rnd.trial.approve`) ({id, reason}) — made/testing/passed/failed → rejected; reason required; never the maker.
- `can.approve` / `can.reject` in `rnd.trialGet` exactly mirror these rules (button only where the server accepts).

- [ ] **Step 1: Write `tests/sim/drop26f.js`:**
  - Sona made trial 1 (passed): Sona (even given RND_HEAD as a second role) refused; a scientist who only saved the draft refused; Sam refused; Hari approves without reason → approved, project approved with approved_trial_id;
  - Hari approves trial 2 (passed) → trial 1 back to passed, project points at trial 2;
  - a failed trial: GM without reason refused, with reason approved; a passed trial with a shelf flag needs a reason;
  - reject without a reason refused; with one → rejected; results then refused;
  - secrecy as Lalu (RND_LAB_TECH): `rnd.trialGet`, `rnd.projectGet`, `history.get` for the trial and the project, `editlog.list` {q: trial no}, contain none of the strings "Neem cake", "Talc", "381.5", "38.15", "120" in cost fields (assert on JSON of each answer: no `lines`, no `costTotal`, and edit-log `after` of `rnd.trial_line` rows is `***`-masked);
  - CLIENT_SUPER: `rnd.home` refused, and the R&D lab tile not in `me.tiles`;
  - group companies: add a second company (`companies.add` as in drop861.js) → it has the seven parameters, series RDP and RDT; a project made there is not listed in the first company;
  - RND switched off: `rnd.home` answers `module_off`, the tile disappears from `me`.
- [ ] **Step 2: FAIL. Step 3: implement. Step 4: run drop26b–f, drop1978.js (other masking unchanged), drop24a.js (History): PASS.**
- [ ] **Step 5: steps.txt; commit** "Drop 26.6: R&D approval by someone else, secrecy of formulations and cost, group companies".

---

### Task 7: Registers 14.01–14.03

**Files:** Create `src/RndRegs.gs` (`RND_REG_FN_ = {rnd_trials, rnd_results, rnd_shelf}`); Modify `src/Registers.gs` (three `REGISTERS_` rows; `registers.list/run/pdf` `any` add `rnd.trial.view`, `rnd.test_result.view`, `rnd.stability_study.view`; runner lookup `REGISTER_FN_[id] || STOCK_REG_FN_[id] || (typeof RND_REG_FN_ !== 'undefined' && RND_REG_FN_[id])`; `REG_STATUS_` `rnd_trials: 'rnd.trial.status'`); filters: add `project`, `param`, `grade`, `condition` to the filter kinds the page draws (Index.html `regFilters`, with captions). Test `tests/sim/drop26g.js`.

- `['14.01','rnd_trials','Trials register','Project, trial, version, made on, status, cost per unit against target, approved by','rnd.trial.view',['from','to','project','status']]` — columns project, trial, version (k num), made on (date), status, cost per unit (money) and target (money) only with `rnd.trial_line.view`, approved by (names through `dtNames_()`, so the DigiTrans account shows as System).
- `['14.02','rnd_results','Test results', …,'rnd.test_result.view',['from','to','project','param','grade']]` — trial, parameter, point (day, blank = first test), value, grade (status kind, shown in words), tested by, tested on.
- `['14.03','rnd_shelf','Shelf-life checks', …,'rnd.stability_study.view',['from','to','project','condition','status']]` — project, trial, condition, day, due on, status due/done/skipped and late (due past today, not done), done on.

- [ ] **Step 1: Write `tests/sim/drop26g.js`** reusing `rnd26.js`: 14.01 as Hari shows trials 1 and 2 with cost per unit 38.15 / target 120 and approved by Hari; as Lalu the cost and target columns are absent; 14.02 filtered by grade rejected lists only the rejected pH rows; 14.03 lists due/done/skipped and marks late; `registers.pdf` for 14.01 as Lalu contains no "38.15"; Sam sees none of the three in `registers.list`.
- [ ] **Step 2: FAIL. Step 3: implement. Step 4: run drop26g, reports8.js, drop96.js: PASS.**
- [ ] **Step 5: steps.txt; commit** "Drop 26.7: R&D registers 14.01 trials, 14.02 test results, 14.03 shelf-life checks".

---

### Task 8: The R&D lab screens (Index.html) and the phone test in Malayalam

**Files:** Modify `src/Index.html` (block `// ---- Drop 26: R&D lab ----`), `tools/dictionary/wb.py` (every caption the block names; regenerate dd-3.09), `src/Api.gs` (tile `{ a: 'rnd_lab', p: 'rnd.project.view', mod: 'RND', g: 'rnd', page: 'rnd' }`). Test `tests/sim/ui26.js`.

**Pages** (names fixed; behaviour per the design's "Screens" section):
- `PAGES.rnd` — tabs Projects (Find box through `findCall('rnd.home', {}, 'rnd_q', drawRnd)` with `FIND_SPEC_['rnd.home'] = { f: ['code','name','productType','stage'], cap: 500, say: 'name' }`; stage chips; New project) · Due checks (overdue in red, with the word Late as well as the colour) · Parameters · Reports (opens registers 14.01–14.03 with `openRegister`).
- `PAGES.rndProject` — details and stage (Put on hold / Drop / Resume with `ask()` reason), specification card (add, edit, retire), trials list by version with parent, status chip, cost against target (only when sent), approved marked; New trial.
- `PAGES.rndTrialForm` — lines with the item picker (select with `itemOpts(...)` so `ifEnhanceAll` adds the Find box), quantity, unit picker from the item's units, role, live % and amount (same rules as `dtRndPlan_`, re-done in the page), batch size and unit, method, what changed (required for a version).
- `PAGES.rndTrial` — header with History; lines and cost (only when sent); files; Mark as made; tests grid (spec lines down, first test and each point across; a cell opens a small pop-up to enter value, date, note; grade chip; the grid scrolls inside its card: `overflow-x:auto`); Start shelf-life study pop-up (condition, note, start, days); New version; Approve / Reject / Drop, each shown only when `can.*` says so, reason asked through `ask()` where the server needs one.
- Read actions `rnd.home`, `rnd.projectGet`, `rnd.trialGet`, `rnd.params`, `rnd.lookups`, `rnd.due` added to `FIND_READS_` if `FIND_READ_RX_` does not match them.
- Notices with link `rndTrial|rnd.trial|<id>` open the trial (`REF_OPEN['rnd.trial']`).

- [ ] **Step 1: Write `tests/sim/ui26.js`** (uikit, phone 375 px, Hari in Malayalam): data from `rnd26.js`; open Home → the R&D department tile → R&D lab list shows the project; open the project; open trial 1: grid shows pH cell and its grade; Approve button visible to Hari on a passed trial made by Sona, hidden on Sona's own screen; Lalu's trial screen shows no cost and no "Talc"; the trial form: the Save button grey until a quantity changes; `await k.fits()` true on each screen; screenshots `1-projects`, `2-project`, `3-trial`, `4-form`.
- [ ] **Step 2: Run: FAIL. Step 3: implement the pages and captions; regenerate. Step 4: run ui26, captions.js, tests/sim/opencrawl.js-style crawl is in Task 9: PASS.**
- [ ] **Step 5: steps.txt; commit** "Drop 26.8: R&D lab screens in three languages".

---

### Task 9: Help, glossary, audits, crawls, CLAUDE.md and the full suite

**Files:** Modify `src/HelpData.gs` (topic `rnd`: g `quality`, tiles `['rnd_lab']`, icon `science`, pages `['rnd','rndProject','rndTrial','rndTrialForm']`, `by` the rnd rights, steps, `ifs` naming every conditional control as `'page:captionKey'` or `'*right'`, tips, rel; flowchart `rnd`: project → spec → trial → made → test → decision passed? → (failed → new version) → shelf life → approve, linked from the `quality` or `make` flow; `HELP_AUDIT_DONE` add `'rnd'`; a How do I… "Record a test result" and "Start a shelf-life study"), `src/HelpHi.gs`, `src/HelpMl.gs` (topic, flow nodes, how-tos), `src/Glossary.gs`, `src/GlossaryHi.gs`, `src/GlossaryMl.gs` (terms `formulation`, `carrier`, `cfu`, `shelf_life`, `accelerated_study`, g `quality`, lead/rel `rnd`), `work/help18/docs.json` (`rnd.trial`, `rnd.project`, `rnd.stability_study`, `rnd.stability_point` → `rnd`), `work/help18/allow.json` / `full-allow.json` only with a reason, `CLAUDE.md` (Files table rows for `src/Rnd.gs` and `src/RndRegs.gs`; Status entry "Drop 26 (18 Dec 2026), R&D department and lab; built and tested, not deployed; run setupAll twice after pushing (dd-3.09: department D7, schema rnd, eight tables, three job roles, seed step 68)").

- [ ] **Step 1: Run** `node tests/sim/help.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js`, `help802.js`, `captions.js`: expected FAIL on the new topic, pages and statuses.
- [ ] **Step 2: Write the Help content, glossary and translations; fix until all six pass.** Every status of `rnd.trial`, `rnd.project`, `rnd.stability_study`, `rnd.stability_point` named in the topic; the verbs approve, reject, drop said.
- [ ] **Step 3: Crawls with RND on:** `node tests/sim/buttoncrawl.js drop26f.js` (`CRAWL_AS` defaults: every role) — no button the server refuses; `node tests/sim/opencrawl.js drop26f.js` — no screen waits on more than one round; `node tests/sim/capscrawl.js drop26f.js` — free-text fields hinted. Every new free-text column decided in `CAPS_NAMES_` or `CAPS_KEEP_` (Caps.gs) so `caps.js` passes.
- [ ] **Step 4: Run the whole suite: `npm test`.** Expected: every step passes (it takes long; run in the background and read the end).
- [ ] **Step 5: Update CLAUDE.md; commit** "Drop 26.9: Help, glossary and audits for the R&D lab; notes".

### Final: whole-branch review

A fresh reviewer reads `git diff main...drop26-rnd` against `work/rnd/rnd-design.md` and this plan's Global Constraints and Review Focus; fixes go in as their own commits, then `npm test` again.
