# Scenario agent and manufacturing pack Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run plain-word business scenarios against DigiTrans (simulator or the hosted test copy) and write a step-by-step report; fill a system with a made-up manufacturing company.

**Architecture:** One engine in the app (`src/Scenario.gs`: `scenarioRun(batch)`) runs steps through `api()` and returns answers with their edit-log entries. A Node runner (`tests/scenarios/run.js`) feeds scenario files to that engine in-process (simulator) or through `clasp run` (test copy), checks expectations and writes the report. Scenario files are plain data, so both targets run the same file.

**Tech Stack:** Apps Script (V8), Node 20 simulator (`tests/sim/run.js`), clasp 3.4.1 (`-u test -P .clasp.test.json`).

**Spec:** `work/scenarios/scenario-agent-design.md`

## Global Constraints
- Writes only through `api()`; the engine never touches a sheet itself (CLAUDE.md rule 3).
- `scenarioRun` refuses unless script property `ALLOW_SCENARIOS` = `yes` and (`dtClient_() !== DT.CLIENT` or the simulator flag `DT_SIM_` is defined). The demo never has either.
- A batch stops before 4 minutes (`240000` ms) and returns `next` (the step index to resume at).
- `clasp run --params` is one command line: a batch's JSON stays under 24,000 characters; import steps carry at most 40 rows.
- Made-up data only: names, phones, PAN, GSTIN, bank numbers in valid formats, never real people's.
- The copy sends no e-mail: the pack sets `stores.daily_report` no and leaves reminders off.

## Review Focus
- A step refused when the scenario expected success: the run goes on? No — it stops at the first unexpected answer and the report shows the refusal and every step before it (test in Task 2).
- A `$name` that no earlier step kept: the step fails with "unknown value $name", not an empty id sent to the app (Task 1).
- A run cut off by the 4-minute stop: resumed with `--from` it repeats no write (Task 2: steps before `next` are not resent).
- `clasp run` output that is not the engine's JSON (an Apps Script error, a sign-in expiry): the runner prints it and stops, never reports success (Task 3).
- The pack run twice on the same system: masters are not duplicated — the second run's duplicate refusals are expected and reported as "already there" (Task 4: pack steps that create masters carry `expect: { okOrDuplicate: true }`).

---

### Task 1: The engine

**Files:**
- Create: `src/Scenario.gs`
- Modify: `src/Core.gs` (end of `Tx.run`: `if (Tx.trace) Tx.trace.push(tx.id);` after `Tx._finish`)
- Modify: `tests/sim/run.js`, `tests/sim/lib.js` (load `Scenario.gs`)
- Test: `tests/sim/scenario.js` (added to `npm test`)

**Interfaces:**
- Produces: `scenarioRun(batch) -> string` (JSON). `batch = { steps: [Step], from: number, vars: {}, tokens: {} }`. `Step = { id, as, do, with, keep, label }`; `as` is a login, or `dt` for the DigiTrans account. `do` is an `api()` action or a read: `@ledger {key}` (debit − credit of the ledger a setting names), `@stock {itemId}` ({qty, value}), `@row {table, id}`, `@count {table, field, value}`, `@integrity` ({problems, booksDiff, stockDiff}). Answer: `{ results: [{ i, id, ok, errors, kept, txIds, audit: [{table, record, action}], ms }], vars, tokens, next }` (`next` = null when finished).
- `$name` anywhere in `with` (whole string) is replaced by `vars[name]`; `${name}` inside a longer string is interpolated. `keep: { name: 'path' }` with paths `a.b.0.c` and filters `list[k=v].id`.
- Sign-in: the engine makes a session for the login the way `Auth.signIn` does (session row, cache, an edit-log entry "Signed in by the scenario runner"); a user that must change their PIN gets a random one through `auth.changeSecret`. Tokens are returned and reused.

- [ ] Step 1: Write `tests/sim/scenario.js`: refused without `ALLOW_SCENARIOS`; with it and `DT_SIM_`, a batch that adds an item as `dt`, keeps its id, reads it back with `@row`, and `@integrity` → checks `ok`, `kept.itemId`, `txIds.length === 1`, `audit[0].table === 'mdm.item'`; an unknown `$x` gives an error naming `$x`; a batch with a `from` skips earlier steps.
- [ ] Step 2: Run `node tests/sim/scenario.js` → fails (`scenarioRun` not defined).
- [ ] Step 3: Write the engine and the `Tx.trace` line.
- [ ] Step 4: Run it → ALL PASSED; run `npm test` → every file ends ALL PASSED.
- [ ] Step 5: Commit.

### Task 2: The runner and the report (simulator)

**Files:**
- Create: `tests/scenarios/run.js`, `tests/scenarios/lib/report.js`, `tests/scenarios/lib/dates.js`, `tests/scenarios/cases/example-reject.js`, `tests/scenarios/README.md`
- Modify: `package.json` (`"scenarios": "node tests/scenarios/run.js"`), `.gitignore` (`tests/scenarios/reports/`)

**Interfaces:**
- Consumes: `scenarioRun` (Task 1).
- Produces: a scenario module `{ title, story, target: 'any'|'sim', steps: [Step + { note, working, expect }] }`; `expect` = `{ ok: false, field }` | `{ vars: { name: value } }` | `{ okOrDuplicate: true }` (default `{ ok: true }`). `run.js <case|pack> --target sim|test [--from n] [--out dir]` writes `reports/<name>-<target>-<yyyymmdd-hhmm>.md` and exits 1 on any unmet expectation. `dates.js`: `day(n)` → `YYYY-MM-DD` in India time.
- Report sections in this order: Preparation (target, `whereAmI`, users signed in), Walkthrough (per step: number, who, plain label, what was sent in one line, the answer: ok or the errors, kept values, document numbers, edit-log entries, the `working` text and the figure read), Verification (every txId found in the edit log; `@integrity` result), Findings (every unmet expectation, slow steps over 5 s), Rerun (the command line).

- [ ] Step 1: Write `example-reject.js`: an item with a receiving checklist (thickness mandatory 1.9–2.1, good 1.95–2.05), a PO, a GRN with thickness 1.7 → expect the line fully rejected and a return note; `@stock` shows 0; working: "1.7 is below 1.9, a mandatory point: the whole 100 kg is rejected".
- [ ] Step 2: `npm run scenarios -- cases/example-reject.js --target sim` → fails (no runner).
- [ ] Step 3: Write the runner and report; on an unmet expectation stop after that step.
- [ ] Step 4: Run it → report written, exit 0; edit one expected value → exit 1 and the finding names it; undo.
- [ ] Step 5: Commit.

### Task 3: The test copy target

**Files:**
- Modify: `tests/scenarios/run.js` (target `test`)

**Interfaces:**
- Runs `clasp -u test -P .clasp.test.json run scenarioRun -p <json>` with batches of steps under 24,000 characters; first `whereAmI` and refuses unless `client !== 'demo'`; parses the engine's JSON from clasp's output (a quoted string), else prints the output and stops; loops while `next` is not null, carrying `vars` and `tokens`.
- Before pushing, `run.js --target test --push` runs `clasp -u test -P .clasp.test.json push -f`.

- [ ] Step 1: The user sets `ALLOW_SCENARIOS` = `yes` in the copy's script properties (Project settings › Script properties).
- [ ] Step 2: `npm run scenarios -- cases/example-reject.js --target test --push` → report with the same walkthrough as the simulator; the edit-log entries found on the copy.
- [ ] Step 3: Commit.

### Task 4: The manufacturing pack

**Files:**
- Create: `tests/scenarios/packs/manufacturing/index.js` (runs the parts in order), `data.js` (the made-up company: people, parties, items, BOMs, checklists), `01-setup.js` (modules PRD, MRP, BAT, EXP, JOB, QC on; settings; company details; users), `02-masters.js` (parties and items through `imports.run` in chunks of 40, HSN rates, verification by Accounts, opening stock and dues), `03-production.js` (BOMs approved by the GM, work orders, issue, output in parts, a rejection, one closed early, MRP run), `04-buying.js` (request → quotes → PO → gate → GRN with graded checklists: one full reject, one acceptable, job work out and back, supplier bills, a payment), `05-selling.js` (quotation → order with a discount approval and a credit hold → pick → deliver → bill → receipt → a credit note for a return), `06-accounts.js` (expense bills and vouchers), `07-people.js` (employees, work rule, shifts; attendance today).
- Values (spec): 25 people, 15 vendors, 25 customers, ~120 items, about 3 weeks of dated activity (`day(-21)` … today).

- [ ] Step 1: Write `01` and `02`; run on the simulator → all steps as expected; `@integrity` clean.
- [ ] Step 2: Write `03`–`05`; run; every figure step carries its `working`.
- [ ] Step 3: Write `06`, `07`; run the whole pack; a second run of `02` reports duplicates as "already there".
- [ ] Step 4: Commit.

### Task 5: The agent and the docs

**Files:**
- Create: `.claude/agents/scenario-tester.md`
- Modify: `CLAUDE.md` (Files table: `src/Scenario.gs`, `tests/scenarios/`; a status line)

**Interfaces:**
- The agent: given a plain-word scenario, reads CLAUDE.md and the code for the actions, writes `tests/scenarios/cases/<name>.js` with `note` and `working` on every step, runs it on the simulator, runs on the test copy only when asked, and answers with the report path and the findings. Never targets the demo; never edits `src/` to make a scenario pass (a refusal is a finding).

- [ ] Step 1: Write the agent and the CLAUDE.md lines.
- [ ] Step 2: Ask it for one new scenario ("a supplier bill over the order rate is held") → a case file and a report.
- [ ] Step 3: Commit.

### Task 6: Run the pack on the test copy
- [ ] Step 1: `npm run scenarios -- packs/manufacturing --target test --push` (resumes with `--from` across runs).
- [ ] Step 2: Publish the report as a page for the user; commit nothing from `reports/`.
