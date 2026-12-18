# R&D department and lab module (RND): design

18 Dec 2026. Agreed with Amplify Consulting in conversation (approach A below). For the full DigiTrans system (branch main); first client ABTEC.

## Intent and why
ABTEC researches organic formulations: fertilisers, bio-fertilisers, bio-pesticides and insecticides. Its R&D team needs one place for its lab work, which today is not in DigiTrans:
- what each trial formulation was;
- how the trials were tested;
- how they held up over time.

Amplify's words: "Start with lab formulation, tests and shelf life. Developing the module further can be done at a later date." The department must exist before ABTEC's users and employee profiles are created ("Build the module before you create the users and the user profile. The department should be there.").

## Goals
1. A Research & Development department (D7) with its own job roles, so people can be placed in it.
2. R&D projects: the product being developed, its target specification and target cost.
3. Trials: versioned formulations (ingredients, amounts, method), each version linked to the one it came from, with cost worked out.
4. Tests: results against the project's specification, graded.
5. Shelf-life studies: a trial stored under a condition, checked on set days, with reminders when a check falls due.
6. Approval of a trial by someone other than its maker; reports with Excel and PDF; Help in English, Hindi and Malayalam.

## Non-goals (later, by Amplify's decision)
- culture or strain bank;
- pot, greenhouse and field trials;
- registration dossiers (Fertiliser Control Order, Central Insecticides Board);
- release of an approved trial to production (later: as a production formula, module BAT, when production is on);
- nutrition and labels;
- moving stock for trial materials. Materials reach R&D through Ask to buy and Give from store, as for any department, so a trial records what it used but posts no stock or journal.

## Anti-goals
- R&D drafts and failed trials must never appear as production formulas or bills of material.
- Must not need production (PRD), stock (X1) or accounts to be on: ABTEC runs the Purchase desk only.
- No figure typed twice: the cost comes from the items' own rates.

## Approaches considered
- **A. A new module with its own tables.** Chosen by Amplify (18 Dec 2026). Keeps experiments apart from production, works with production off, and each table has one job.
- **B. Stretch the existing production formulas (Formulas.gs, BAT)** with trial versions, using receiving checklists and lab samples for the tests. Rejected because:
  - it needs PRD on;
  - it mixes experiments with released formulas;
  - checklists and lab samples are built for goods received, not for trial results or tests due on day 30, 90 and 180.
- **C. A separate R&D department app.** Rejected for now: ABTEC runs the full system. It can be cut out later from A.

## How it fits (decided)
- **Module RND**, "Research and development (lab)". It depends on CORE only, is off by default, and only DigiTrans switches it on (rule 1). It is added to the module catalogue the way the industry modules were (build.py `DEPENDS`, the deck's MODULES list, profile modules where sensible).
- **Department D7.** Department D7 "Research & Development", transaction_schema `rnd`, is a new schema with its own data file `<client>_rnd`, made by setupAll as `ops` was in Drop 14.1.
  - It is seeded on a fresh install.
  - It is added to existing installs by a new idempotent `dtUpgrade_` step, and to every group company through `dtGroupTopUp_`.
- **Job roles** (wb.py `JOB_ROLES`, department D7). Their designations follow the usual `JR-` rule: off until switched on.
  - `RND_HEAD` "R&D Head": L2, reports to GM, module RND full, approves trials.
  - `RND_SCIENTIST` "R&D Scientist / Formulator": L3, reports to RND_HEAD, RND work (projects, trials, studies, results).
  - `RND_LAB_TECH` "R&D Lab Technician": L4, reports to RND_HEAD, may see trials and enter test results only.
  - OWNER and GM get RND view. Everyone, as today, may Ask to buy.
- **Rights.** The usual table rights, plus `rnd.trial.approve` (RND_HEAD, OWNER, GM).

## Tables (schema rnd)
Standard columns on every row as always (rule 4). Choice values are stored as codes and shown through captions.

- **rnd.project**
  - `code` (number series RDP, pattern `RDP/{FY}/####`), `name`
  - `product_type`: fertiliser, biofertiliser, biopesticide, insecticide, fungicide, growth_promoter, other
  - `form`: powder, granule, liquid, wettable_powder, emulsion, suspension, other
  - `objective` (text), `target_cost` (per unit of the product), `target_uom`
  - `owner_user_id`, `start_on`, `target_on`
  - `stage`: idea, trials, shelf_life, approved, on_hold, dropped
  - `stage_reason`, `approved_trial_id`, `note`
- **rnd.spec_line** (the project's specification)
  - `project_id`, `seq`, `parameter`, `unit`
  - `kind`: number, pass_fail, text
  - `min_value`, `max_value`, `target_value`, `method`, `mandatory` (yes/no)
  - `status`: active, retired. A spec line with results is retired, never deleted.
- **rnd.trial**
  - `project_id`, `trial_no` (number series RDT, `RDT/{FY}/####`), `version_no` (1, 2, 3 … within the project), `parent_trial_id`
  - `batch_size`, `batch_uom`, `method` (text), `changes` (what changed from the parent; required for a version)
  - `made_on`, `made_by_user_id`
  - `status`: draft, made, testing, passed, failed, approved, rejected, dropped
  - `cost_total`, `cost_per_unit`
  - `decided_by`, `decided_at`, `decision_note`
  - `files`: photos and reports in Drive › documents › rnd › <trial no>, as quick purchases keep bill photos
- **rnd.trial_line**
  - `trial_id`, `seq`, `item_id`
  - `role`: active, carrier, additive, solvent, other
  - `qty`, `uom` (any unit of the item, as on orders), `pct` (worked out: share of the batch by weight or volume where the units allow, else blank)
  - `rate` (the cost of one base unit at the time of saving: the item's average cost in stock if it has stock, else its last purchase rate, else its purchase rate), `amount`, `note`
- **rnd.stability_study**
  - `trial_id`
  - `condition`: ambient, c25, c30, c40, c54_accelerated, refrigerated, other; `condition_note`
  - `start_on`, `days` (the check days, e.g. `0,30,90,180`)
  - `status`: running, done, stopped; `stop_reason`
- **rnd.stability_point**
  - `study_id`, `day`, `due_on` (= start_on + day)
  - `status`: due, done, skipped; `done_on`, `told_on`, `skip_reason`
- **rnd.test_result**
  - `trial_id`, `spec_line_id`, `point_id` (blank = the trial's first test)
  - `value` (as entered), `number_value`
  - `grade`: good, rejected; worked out by the rule below
  - `tested_on`, `tested_by_user_id`, `method_note`, `file`

Grading: a number inside min–max (either may be blank) is good, outside is rejected. Pass is good and fail is rejected. Text is good once entered. Entering a result again for the same spec line and point keeps the earlier one, which the edit log shows, and the latest counts.

## Behaviour
- **Trial states.**
  - A trial is saved as a draft.
  - Made: it was made in the lab, which records made_on and made_by.
  - Results entered: it moves to testing.
  - When every active mandatory spec line has a good first-test result, it is **passed**. If any mandatory line is rejected, it is **failed**. Optional lines are shown but do not decide.
- **New version.** This copies a trial's lines, method and batch into a new draft, with `parent_trial_id` and `version_no` + 1. Saying what changed is required.
- **Shelf life.** Starting a study on a made trial creates one point per day, and a result can be entered against a point.
  - Once every point is done or skipped, the study is done.
  - A rejected mandatory result at a point is flagged on the trial and the project. It is not blocking, but approval then needs a reason.
- **Approval.**
  - **Approve:** by a holder of `rnd.trial.approve` who is not the trial's maker (`made_by_user_id`) nor who saved it. It needs a passed trial; a failed one only with a reason. It sets the project `stage` approved and `approved_trial_id`; another trial already approved for the project goes back to passed.
  - **Reject:** with a reason.
  - **Drop:** the maker or the head, with a reason, before approval.
- **Project stage.** It moves on its own from idea to trials at the first trial, and to shelf_life when a study starts. On hold and dropped are set by hand with a reason.
- **Cost.** Line amount = qty × factor to the base unit × rate, rounded to paise. Cost per unit = total ÷ batch size in the batch unit. Each trial shows its cost against the project's target. Rates are refreshed each time a draft is saved and frozen once the trial is made.
- **Reminders.** The nightly job gets a step `rnd` through `Jobs.run`, quiet when RND is off.
  - Points due today or overdue and not yet told: a notice to the trial's maker and the holders of `rnd.test_result.create` in the company, once (`told_on`).
  - The Due checks list shows overdue points in red.
- **Separation and rights** through `user.can` as everywhere. The DigiTrans account shows as System to the client (Drop 22.2). History (Drop 24) covers project and trial.

## Screens (Index.html), icon-first, in three languages
- **Tile "R&D lab"** (module RND) for holders of `rnd.project.view`.
  - **Projects:** a Find box (the Drop 24.3 engine), stage chips, and New project.
  - **Due checks:** shelf-life points due this week or overdue.
- **Project page:**
  - details and stage;
  - the specification (add, edit, retire lines);
  - trials as a list by version, showing the parent of each version, its status chip, cost against target, and the approved trial marked;
  - New trial.
- **Trial page:**
  - lines, using the item picker with a Find box, quantity in any unit, role, and a live % and cost;
  - method, what changed, and files;
  - Mark as made;
  - a tests grid: spec lines down the side; the first test and each shelf-life point across the top; each cell takes a value and shows its grade, and the grid scrolls inside its card on a phone;
  - Start shelf-life study (condition and days);
  - New version;
  - Approve, Reject and Drop.
- Save buttons are grey until something changes (Drop 8.1.1). Buttons show only where the server would accept them (Drop 24 (4)). Everything must fit a 375 px phone in Malayalam.

## Reports (registers, with the 6th-element filters; Excel and PDF like the others)
Numbered 19.01–19.03, or the next free series:
1. **Trials register:** project, trial, version, made on, status, cost per unit against target, approved by.
2. **Test results:** trial, parameter, point, value, grade, tested by and on. Filters: project, parameter, grade.
3. **Shelf-life checks:** due, done, skipped and late, by project and condition.

## Help
- A topic `rnd` with steps, what-ifs, tips, and a flowchart: project, spec, trial, made, test, passed or failed, new version, shelf life, approve.
- Terms in the glossary: formulation, carrier, CFU (as an example parameter), shelf life, accelerated study.
- English, Hindi and Malayalam. Covered by the audit tests: help.js, helpaudit.js, helpflow.js and helpfull.js.

## Tests
- A drop test, `drop<N>.js`, with figures worked by hand: cost of a trial with items in bags and kg; pass/fail grading; version chain; approval refused to the maker and to someone without the right; a shelf-life study's points and reminders over a moved clock; group companies; RND off hides everything.
- Fresh install and upgrade from the current dictionary: department D7, job roles, series RDP and RDT, schema file. A second setupAll changes nothing.
- A screen test at phone width in Malayalam.
- buttoncrawl, opencrawl and captions.js pass with RND on.
- Added to `npm test`.

## Left to the builder (decide and record)
- the next free drop number (do not touch branches drop24-5 or drop25);
- the exact caption keys;
- whether `pct` is shown when the line units differ in kind;
- the register numbers;
- where the tile sits in the home groups;
- how the files are stored (follow quick purchases);
- whether trial lines may hold an item not yet in the catalogue (a free-text ingredient, as on requests). Default: items only; R&D may add items (needs `mdm.item.create`) or ask Purchase.

## Rollout
- Build in its own worktree off main.
- Commit, but never push or merge without Amplify's yes.
- Deploy to the test copy, the demo and ABTEC only with Amplify's yes; then run setupAll there twice. DigiTrans then switches RND on for ABTEC on Modules with a reason.

## Amplify's answers (18 Dec 2026, "go with yours")
1. **Secrecy.** Only R&D staff, the owner and the GM see R&D at all (RND rights only on their roles). The R&D Lab Technician sees projects, trials (number, version, status, method) and the tests, and enters results, but never the ingredient lines, quantities or cost: no `rnd.trial_line.view`, and `rnd.trial` cost columns are hidden from anyone without it. History, registers, PDFs and Excel exports follow the same rule, so the edit log masks trial lines for anyone without that right, as `dtLogMask_` does.
2. **Parameter library.** A new table `rnd.parameter` holds a seeded starter list, each with unit, kind and a usual method:
   - cell count (CFU/g)
   - pH
   - moisture %
   - particle size (µm)
   - contamination (pass/fail)
   - active content %
   - viscosity (cP)

   R&D may add their own parameters. A spec line picks a parameter, which brings its unit, kind and method; the line may change the limits and method. Retired, never deleted.
3. **Approval of a trial that failed a shelf-life check, or failed outright.** Only holders of `rnd.trial.approve` (R&D Head, owner, GM; never the maker) may approve it, and a reason is always required.
4. **Budgets and cost centres** for trial materials stay out (builder's call, accepted).
