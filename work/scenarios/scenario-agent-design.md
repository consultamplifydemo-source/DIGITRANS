# Scenario agent and the manufacturing data pack — design

Status: draft for approval, 28 Nov 2026.

## Why
Amplify wants to ask for a business scenario in plain words ("a vendor delivers short and a mandatory check fails") and get it run end to end in DigiTrans, with a report that walks through every step the agent took and every figure it checked, so a person can follow and trust the result. It must also be able to fill a system with a realistic company to test on and, later, to show.

## Goals
- An agent (`.claude/agents/scenario-tester.md`) that turns a request into a scenario file, runs it, and writes the report.
- One scenario format that runs in two places: the simulator (fast, any date, `npm run scenarios`) and the hosted **test copy** (`DigiTrans/test`, Script ID in `.clasp.test.json`).
- A standing **manufacturing data pack** that builds a lived-in company through the app's own front door.
- A report per run: preparation, each step (who, what, the answer, the document number, the edit-log entry), the expected figures worked out by hand, then findings and the line to run it again.

## Non-goals
- Not the demo. Nothing here ever runs against `demo_config`; putting the pack in the demo is a separate decision.
- Not a replacement for `npm test`: scenarios are stories, the drop tests stay the guard.
- No screen driving on the hosted copy (Playwright stays for the simulator's UI tests).

## Anti-goals (a failure even if it works)
- Writing to a sheet any other way than `api()` (rule 3). If the system refuses data, that is a finding, not something to get round.
- A run that can reach the demo. The runner refuses unless `whereAmI().client` is not the demo's and the copy has `ALLOW_SCENARIOS = yes`.
- Real people's data: names, phones, PAN, GSTIN, bank numbers are made up in valid formats.
- A report that claims a figure it did not read back from the system.

## Constraints
- Free-account quotas: 6 min per run, ~30 s per `clasp run` call kept short; e-mail off in the copy (pack sets the reminder and report settings to no).
- The hosted copy has no test clock: dated saves (orders, bills, receipts, vouchers, opening) take past dates in the open year; sign-ins, attendance, approvals, notices and nightly jobs are today. Year-end and 180-day stories run in the simulator only.
- Sign-in on the copy: scenario users get known PINs at creation; the server runner signs them in with `Auth.signIn` like a person.

## Approaches
1. **Scenario files + one runner, two targets (picked).** A scenario is a JS file: a list of steps `{as, do, with, expect, note}` where later steps can use earlier answers. `tests/scenarios/run.js` runs it in-process against the simulator, or sends it in batches to a guarded `scenarioRun(batch)` in the copy via `clasp run`. Same file, same report. Repeatable, diffable, cheap.
2. Agent improvises API calls each time, no files. Quick to start, but nothing to rerun or compare; the report can't be regenerated.
3. Drive the screens with Playwright. Closest to a person, but slow, brittle, and can't sign in to the hosted copy without a browser session.

## Design
- **`src/Scenario.gs`** (new): `scenarioRun(batch)` — refuses unless the copy is not the demo and `ALLOW_SCENARIOS = yes`; signs in the named users (cached tokens per run), calls `api()` per step, returns each answer with its `tx_id`, document numbers and the edit-log rows of that `tx_id`; stops a batch at 4 minutes and says where. `scenarioRead(q)` — read-only figures for checks (ledger balance by setting key, stock of an item, a row by number).
- **`tests/scenarios/`**: `run.js` (the runner: `--target sim|test`, `--from <step>` to resume), `lib/` (step logger, report writer, expected-figure helpers), `packs/manufacturing/` (the data pack as scenarios), `cases/` (one file per scenario), `reports/` (Markdown, kept out of git except examples).
- **Report** (Markdown, also published as a page when asked): 1 Preparation (target, dd version, users made, settings changed); 2 Walkthrough, one block per step: who, action, what was sent (short), the answer, document numbers, edit-log entries, and the by-hand working for any figure checked; 3 Verification: every `tx_id` found in `wf.audit_log`, books balance, stock ledger = stock; 4 Findings (refusals that should not happen, figures that differ, slow calls); 5 Rerun line.
- **The agent**: asks nothing it can answer from CLAUDE.md and the code; writes the scenario file, runs it on the simulator first, then on the test copy only when asked, and writes the report.

## The manufacturing pack (proposal — correct anything)
**Kerala Steelcraft Industries** (made up), a steel furniture and storage maker near Kochi: one branch, one factory store with racks and bins, one finished-goods store.
- **People (25):** owner, GM, Accounts manager, accountant, purchase executive, store manager, 2 storekeepers, production supervisor, 2 sales executives, QC inspector, HR executive, 12 factory workers on shifts A/B. Factory work rule and shifts, a month's attendance from today back where allowed.
- **Masters:** 15 vendors (steel, hardware, powder paint, packaging, transport, a powder-coating job worker), 25 customers (dealers, two institutions, one export buyer), ~120 items in categories (raw steel sheet and pipe in KGS bought in bundles, hardware in NOS bought in boxes, powder paint batch with expiry, packing, consumables, ~20 finished products), HSN codes with GST, price list, opening stock and opening dues.
- **Production:** BOMs for the finished products (some with sub-assemblies), approved by the GM; work orders released, material given, output in parts, one rejected piece, one closed early; an MRP run that makes a draft request.
- **Buying:** requests, quotes, POs, gate entry, receiving with graded checklists (thickness and coating as mandatory numbers with a good band, packing optional), one full reject on a mandatory failure, one acceptable lot, job work out and back for powder coating, supplier bills with the three-way match, a payment.
- **Selling:** quotations, orders with a discount needing approval, a credit hold released, pick, deliver, bill, receipts, one credit note for a return.
- **Accounts:** a few expense bills and vouchers, a bank statement to match.
- **Size and time:** about 3 weeks of activity; on the copy it goes in batches (expect 10–20 `clasp run` calls), each resumable.

## Left to the builder
File and function names inside `tests/scenarios/`, report layout details, how many records per master beyond the numbers above, which made-up names and numbers to use.
