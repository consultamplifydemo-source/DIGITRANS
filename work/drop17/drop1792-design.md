# Drop 17.9.2 — checklist template gaps (short design)

Status: draft for approval, 28 Nov 2026.

## Why
The Excel Checklists template (Drop 17.8, graded in 17.9) imports every point of a checklist together, but some of what the screens can do is missing or silently lost, so a company onboarding its checklists from Excel cannot set them up fully.

## What changes
1. **Applies from.** A new column, *Applies from* (dd-mm-yyyy; blank = today), becomes the version's `effective_from`. The Checklists page (any event) gets the same date box; until now it always saved from today. The item's own checklist page already has it.
2. **Target and sample size.** Two new columns per parameter: *Target* (numbers only; must lie inside the minimum and maximum) and *Sample size* (as written, e.g. 5 pieces or 3 points; the column is text). The table already has `target` and `sample_size`. The check goes in the shared validation (`dtCheckParamsIn_`), so every screen enforces it. The Checklists page gains both boxes and keeps them; today a save there silently drops them.
3. **One checklist, one set of settings.** Rows with the same checklist name must agree on *When it is used*, *Applies to*, *Which item, category or party*, *Must be filled* and *Applies from*. A later row may leave them blank (= the same); a different value is refused on that row, naming the first row. Today the first row wins silently.
4. **Lab checklists.** *When it is used* may be *lab*, for an item or a category only, with answers number, pass / fail or grade (what the lab report reads). They are found the way the lab already finds them (item, then category).

## Not changing
- The Checklists page still leaves *lab* to the item's own checklist page.
- No new columns: `target`, `sample_size` and `effective_from` exist. As built, dd-1.76 adds 13 captions the Checklists page showed in English only.

## Approaches
- **Picked:** extend the existing import kind and the shared validation. One save path stays (`apiChecklistSaveAny_`), and the screens and Excel enforce the same rules.
- **Rejected:** a separate *lab checklists* import kind, which would be a second template for one table; and leaving the screens alone, which would keep losing target and sample on a screen save.

## Tests
- A new `tests/sim/drop1792.js` covers:
  - the date;
  - target outside the range refused;
  - sample size not a whole number refused;
  - conflicting settings refused with the row named;
  - blanks on later rows accepted;
  - lab imported and used by a lab sample;
  - a screen re-save keeping target and sample.
- `drop178b` (the template test) follows the new columns.
- One UI check on a phone in Malayalam.
- Help topic *checklists* gets one what-if in three languages.
