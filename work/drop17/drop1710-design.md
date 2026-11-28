# Drop 17.10 — leave encashment provision (short design)

Status: draft for approval, 28 Nov 2026.

## Why
Earned leave that people have not yet taken is a liability: it will be taken as paid time off or paid out when they leave. Drop 17.7 provides for gratuity at month and year end, but not for this. Without it the balance sheet understates what the company owes its staff, and the cost lands all at once when someone leaves.

## What it does
- **Who and what:** everyone still working on the day. The leave counted is what a settlement would pay on leaving (`dtExitLeave_` in Exit.gs): leave earned by work, plus every paid leave type marked encashable. It is the balance in the leave ledger on that day, in that leave year, counting only entries up to the day.
- **Value:** the days × the day's wages. The day's wages are the Labour Code wages for the month (`dtExitWages_`) ÷ the pay-days basis, the same rate a settlement uses (`w.wages / B`, 26 unless the work rule says otherwise). Rounded to the rupee.
- **Books:**
  - A new liability ledger, 2475 *Provision for leave encashment* (setting `ledger.leave_liability`), on Schedule III short-term provisions.
  - A new expense ledger, 5425 *Leave encashment* (setting `ledger.leave_encash`).
  - Both go to every company through `DROP14_` (seed step 55).
  - Only the change is posted, as for gratuity: Dr 5425 / Cr 2475, or back. Leave paid out at an exit or encashed in service stays an expense where it is today, and the next run brings the provision down.
- **The same steps as gratuity:**
  - It is a draft (`fin.provision_run`, kind `leave_encash`), posted by someone other than the person who raised it. The rights are `fin.stock_nrv.create` and `fin.stock_nrv.post`.
  - The list per person (leave type, days, day's wages, amount) is shown only to those with `hr.payroll_run.view`.
- **Screen:** Month and year end › Gratuity becomes *Staff provisions*, with a card each for gratuity and leave encashment. Each card has its own as-on date, working, draft and Post.
- **Year-end check:** `c_leave` asks for the provision to be brought up to the year's last day where payroll is on and people work here, beside `c_gratuity`.

## Approaches
- **Picked:** generalise Provisions.gs. One engine has a working function per kind (gratuity, leave_encash), with the same draft, post, drop and standing. The gratuity actions stay as they are and the new kind gets `pe.leave*` actions. This keeps one tested path and adds one table choice.
- **Rejected:**
  - A separate leave module copying the gratuity code: two copies of the same rules.
  - An actuarial valuation: it needs assumptions (salary growth, attrition, discount rate) that small clients do not have. The CA can override the figure with a voucher.

## Dictionary
dd-1.77:
- `fin.provision_run.kind` gains `leave_encash`.
- Captions for the card, the check and the column headings.
- No new tables.

## Tests
- A new `tests/sim/drop1710.js`, with figures worked out by hand:
  - two people, one with earned leave and one with an encashable type;
  - a person who joined after the day, and one who exited, are left out;
  - a past as-on date counts only the entries up to it;
  - the draft can't be posted by the person who raised it;
  - only the change is posted, and a second run posts only the difference;
  - leave encashed on exit brings the next run down;
  - the year-end check.
- `drop177b` (gratuity) keeps passing unchanged.
- `ui1710.js`: phone, Malayalam.
- Help topic *period_end* gains a what-if in three languages.

## For the CA to confirm
- Whether all of it is short-term, or the part beyond twelve months is long-term.
- The day's rate: wages ÷ 26, the settlement's rule.
