# Scenarios

Business stories run against DigiTrans through the same actions as the screens, with a step-by-step report.
Design: `work/scenarios/scenario-agent-design.md`.

```powershell
npm run scenarios -- cases/example-reject.js --target sim
npm run scenarios -- packs/manufacturing --target test --push
npm run scenarios -- packs/manufacturing --target test --resume
```

- `--target sim`: a fresh simulated system each run (any scenario).
- `--target test`: the hosted test copy (`.clasp.test.json`, clasp login `test`). It needs script property `ALLOW_SCENARIOS` = `yes` in the copy; the engine answers only the script's owner calling through `clasp run` (a visitor to the web app is refused) and never the demo. `--push` sends the code first; `--resume` carries on after a run that stopped (time limit, network): the engine keeps the run's state inside the script for 6 hours and skips the steps it already finished, so no save is repeated. Sessions stay inside the script.
- Reports go to `tests/scenarios/reports/` (not kept in git). The run exits 1 when any step did not do what was expected.

## Writing a scenario

A case file exports `{ title, story, target?, steps }`. Each step:

| Field | Meaning |
| --- | --- |
| `id` | short name |
| `as` | the login who acts, or `dt` (the DigiTrans account) |
| `do` | an `api()` action (`po.save`) or a read: `@row {table, id}`, `@stock {itemId}`, `@ledger {key}`, `@count {table, field, value}`, `@none {table, field, value}` (stops the run when such a row exists), `@integrity`; on the simulator only, `@clock {at: 'YYYY-MM-DDTHH:MM'}` (India time) or `@clock {hours: n}` moves the clock between steps |
| `with` | the payload; `"$name"` is a value an earlier step kept, `"${name}"` puts it inside a text; a value kept empty stops the step |
| `keep` | `{ name: 'path' }`, paths like `order.lines.0.id`, `pending[grn=${grnNo}].id` or `[order.no=X&status=Y].stepId` |
| `label`, `note`, `working` | what the report says: the step in plain words, why, and the figure worked out by hand |
| `expect` | default: done. `{ ok: false, field, message }` a refusal; `{ vars: { qty: 0 } }` kept values; `{ okOrDuplicate: true }` done or already there. A step that fails in the runner itself (an unknown value, an unknown login) never counts as the app's refusal |

`target: 'sim'` marks a scenario that needs the simulator (dates the copy cannot have). Made-up identity numbers come from `lib/ids.js`, dates from `lib/dates.js` (`day(-3)`).

The manufacturing pack is for a fresh copy: its first step stops the run when its customers are already there.
