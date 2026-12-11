# Department apps: the cutter

Each app in `apps/<code>/` is a separate copy of the full system with a dictionary that is a strict subset of the full one (design `work/dept-apps/design.md`, sections 5 and 6).

In `apps/<code>/tools/dictionary`:

- `source/dd-<ver>.json`: a copy of the full system's `tests/sim/dictionary.json`.
- `source/app.json`: `{code, name, modules, text_drop, text_keep, extra_perms}`. `text_drop` lists caption groups (the part of a `ui_text` key before the first dot) that belong only to modules left out; `text_keep` lists single captions of such a group that a kept screen still names (Purchase orders' Order again uses `so.again`). `extra_perms` lists rights kept though no kept table carries them.
- `source/captions.json` (optional): the app's own captions, `[{key, en, hi, ml}]`, all three languages. The one exception to "nothing is added": only keys of the group `app.` are allowed; `subset.py` stops on any other key, on a key the full dictionary already has and on a key given twice, and `draw_extract.py` lists them in `EXTRACT.md` as app captions, key group `app.`.
- `source/tables.txt`: the tables kept, one `schema.table` a line (`schema.*` takes a schema; the `purchase` schema is added by the script for every module kept).
- `python ../../../../tools/apps/draw_extract.py` writes `source/extract.json` (the columns kept per table; a column goes when it points to a table not kept or belongs to a module not kept) and `apps/<code>/EXTRACT.md` (counts, how chosen, every dropped column and why).
- `python subset.py <version>` (a copy of `tools/apps/subset.py`, the same in every app) writes `src/Dictionary.gs` and `tests/sim/dictionary.json`. `Dictionary.gs` is packed as the full system's is, and ends with `DT_LEFT_OUT`, the full dictionary's tables that are not here. It stops when a module kept depends on a module not kept, and prints references to tables left out.

Change a table or column list by editing `tables.txt` (or `app.json`) and running both scripts again. Nothing is renamed, retyped or added (but the `app.` captions): `apps/<code>/tests/sim/<code>.js` checks that against the full dictionary.
