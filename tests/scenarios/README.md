# Scenarios

Business stories run against DigiTrans through the same actions as the screens, with a step-by-step report.
Design: `work/scenarios/scenario-agent-design.md`.

```powershell
npm run scenarios -- cases/example-reject.js --target sim
npm run scenarios -- packs/manufacturing --target test --push
npm run scenarios -- packs/manufacturing --target test --resume
```

- `--target sim`: a fresh simulated system each run (any scenario).
- `--target test`: the hosted test copy (`.clasp.test.json`, clasp login `test`). It needs script property `ALLOW_SCENARIOS` = `yes` in the copy and refuses anything that answers as the demo. `--push` sends the code first; `--resume` carries on after a run that stopped on the time limit.
- Reports go to `tests/scenarios/reports/` (not kept in git). The run exits 1 when any step did not do what was expected.

## Writing a scenario

A case file exports `{ title, story, target?, steps }`. Each step:

| Field | Meaning |
| --- | --- |
| `id` | short name |
| `as` | the login who acts, or `dt` (the DigiTrans account) |
| `do` | an `api()` action (`po.save`) or a read: `@row {table, id}`, `@stock {itemId}`, `@ledger {key}`, `@count {table, field, value}`, `@integrity` |
| `with` | the payload; `"$name"` is a value an earlier step kept, `"${name}"` puts it inside a text |
| `keep` | `{ name: 'path' }`, paths like `order.lines.0.id` or `pending[grn=${grnNo}].id` |
| `label`, `note`, `working` | what the report says: the step in plain words, why, and the figure worked out by hand |
| `expect` | default: done. `{ ok: false, field, message }` a refusal; `{ vars: { qty: 0 } }` kept values; `{ okOrDuplicate: true }` done or already there |

`target: 'sim'` marks a scenario that needs the simulator (dates the copy cannot have). Made-up identity numbers come from `lib/ids.js`, dates from `lib/dates.js` (`day(-3)`).
