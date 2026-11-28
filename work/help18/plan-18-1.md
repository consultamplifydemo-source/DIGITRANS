# Drop 18.1 Implementation Plan — Help that explains what is missing (tool, framework, first group)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Help explains every button and field that can be missing (who to ask) and answers "How do I…" questions, starting with Ask to buy, Give from store and Purchase, in three languages, with a test that keeps gaps closed.

**Architecture:**
- An audit script reads `src/Index.html` for conditional controls and maps them to Help topics by `pages`.
- What-ifs carry the control keys they explain, and a guard in `npm test` checks every finished group.
- `help.guide` becomes slim (titles and search words). `help.topic` sends a topic's full text when it is opened.
- A `HELP_HOWTO` list opens topics at a named step.

**Tech Stack:** Apps Script (V8), Node simulator (`tests/sim`), Playwright UI tests.

**Spec:** `work/help18/help-design.md` (including "Settled after the builder check").

## Global Constraints
- **Readers:** shop-floor and office staff. Entries lead with what to tap. Never name settings, codes or rights; name who to ask:
  - a right: "ask whoever looks after users (your Super admin)";
  - a department rule: "ask your department head or the Super admin";
  - a company setting: "ask your manager or the Super admin";
  - a module that is off: "this part is not switched on for your company; ask your manager";
  - a record's state: what to do to the record.
- Never name DigiTrans.
- An entry is a title plus two or three short sentences. Button names are exactly as on screen.
- English, Hindi and Malayalam ship together. A translated topic must keep the same number of steps, what-ifs and tips as the English (`dtHelpTopicTr_`).
- A what-if's optional third element (control keys) is English-only data and never sent to the page.
- Group 18.1 topics: `request`, `issue`, `buy`, `po`, `quotes`, `rfq`, `contracts`, `vendors`.

## Review Focus
- A topic opened from search or a how-to before its text has loaded must show its text, not an empty page (Task 3 test: open by how-to on a cold page).
- Help in Hindi or Malayalam for a topic with new entries must not fall back to English (Task 5: `help802.js` group check extended to the 18.1 topics).
- The sign-in screen's public Help (no session) must still work after the slim guide (Task 3 test: `help.public` and its topic text).
- Search must still find a word that appears only inside a step or what-if (Task 3 test: search for a word found only in a what-if text).
- A how-to whose topic the person may not open is not shown (Task 4 test: a storekeeper does not see a Purchase-only how-to).

---

### Task 1: The audit

**Files:** Create `tests/sim/helpaudit.js` (exports `audit()`, runs the guard when executed), `work/help18/extra.json` (`[]`), `work/help18/allow.json` (`{}`).

**Interfaces:**
- Produces: `audit() -> [{ page, key, kind, label, cond }]`.
  - `kind` is one of `right | module | setting | record | other`.
  - The key is `page:captionKey`, or `page:icon:fn`.
- It writes `work/help18/audit.json` and `work/help18/audit.md`, both per topic.

- [ ] Step 1: Write `audit()`: split `Index.html` into page bodies (`PAGES.<name> = function` up to the next `PAGES.` / top-level `function draw…` helper used by that page), find conditional controls (`(cond ? '<button` …, `chk(`/`fld(`/`sel(` inside `cond ?`, `data-needs`) and classify `cond` by the patterns in the design (settled point 2). Run `node tests/sim/helpaudit.js --report`; expected: `work/help18/audit.md` lists `requestForm:field.non_catalogue` with kind `setting`.
- [ ] Step 2: Commit.

### Task 2: Keys on what-ifs, the guard

**Files:** Modify `src/Help.gs` (strip keys in `dtHelpTopicOut_`; `HELP_AUDIT_DONE = ['request','issue','buy','po','quotes','rfq','contracts','vendors']`), `tests/sim/helpaudit.js` (guard), `package.json` (add `node tests/sim/helpaudit.js` before `help.js`).

- [ ] Step 1: The guard checks, for each topic in `HELP_AUDIT_DONE`, that each audited control of its pages is covered by:
  - a what-if key;
  - the topic's rights entry (its key list contains `*right`, and the control's kind is `right` only);
  - or `allow.json[key]` with a reason.

  It also checks that every key on a what-if exists in the audit or in `extra.json`. Run it; expected: FAIL, listing the uncovered controls of the eight topics.
- [ ] Step 2: `dtHelpTopicOut_` sends `ifs` as `[title, text]` only. `help.js` checks that no third element reaches the page.

### Task 3: Slim guide, topic text on demand

**Files:** Modify `src/Help.gs` (`apiHelp_`, `apiHelpPublic_`, new `apiHelpTopic_(p, user)`, `HELP_ACTIONS['help.topic']`), `src/Api.gs` (`help.topic` before sign-in for `pub` topics), `src/Index.html` (`helpTopicLoad(id, then)`, used by every place that draws or guides a topic), `tests/sim/help.js`.

**Interfaces:**
- `help.guide` topic shape: `{ id, g, t, icon, pages, kw, sum, rel, flow, who, open, en, heads: { steps:[titles], ifs:[titles] }, words }`.
  - `words` is the lower-case unique words of steps, what-ifs and tips, over 3 letters.
- `help.topic {id}` returns `{ id, steps, ifs, tips }`, in the person's language. It refuses topics the person may not see.

- [ ] Step 1: Tests in `help.js`:
  - the guide is under 200 KB, and the guide plus all topics under 600 KB;
  - `help.topic` gives the same steps as before for `request`;
  - `help.topic` is refused for a topic the person cannot see;
  - `help.public` plus `help.topic` works for the sign-in topic without a session.

  Run them; expected: FAIL.
- [ ] Step 2: Implement. The page keeps loaded topics in `HELP.body[id]`. Search matches titles, keywords, heads and words, and shows the matching head when it can. Run `help.js`, `uihelp.js`, `ui176.js` and `ui802.js`; expected: PASS.
- [ ] Step 3: Commit.

### Task 4: How do I…

**Files:** Modify `src/Help.gs` (`HELP_HOWTO`, sent in `help.guide` filtered by `seen`), `src/HelpHi.gs` / `src/HelpMl.gs` (`HELPHOWTO_TR_HI_` / `_ML_` by id), `src/Index.html` (Help home: a *How do I…* card first; search lists how-tos first; opening one loads the topic and scrolls to the step or what-if whose title matches `step`), `tools/dictionary/wb.py` (captions `help.howto` "How do I…", `help.missing` "A button is missing").

**Interfaces:**
- `HELP_HOWTO` entry: `{ id, q, topic, step, kw }`, where `step` is the English title of a step or what-if in `topic`.
- Translations: `{ q, kw }` by id.

- [ ] Step 1: Tests in `helpaudit.js`:
  - every how-to's `topic` exists;
  - its `step` is a step or what-if title of that topic;
  - every how-to of a done group is translated in both languages;
  - a storekeeper's guide lacks a how-to whose topic is Purchase-only.
- [ ] Step 2: Implement. Regenerate the dictionary as dd-1.79 and raise `DT.DD_VERSION`.

### Task 5: The 18.1 content

**Files:** Modify `src/Help.gs`, `src/HelpHi.gs` and `src/HelpMl.gs`, for the eight topics.

- [ ] Step 1: For each uncovered control from the guard:
  - a setting, module or other condition: a "missing" what-if keyed to it (title in the screen's words, then when it shows, who to ask, and what to do meanwhile), e.g. `["\"Not in the list\" is missing", "…", ["requestForm:field.non_catalogue"]]`;
  - rights only: one *A button is missing* what-if per topic, naming those buttons, key `['*right']`;
  - a record's state: name it in the step text and list it in `allow.json` with the step that says it, or give it an entry.
- [ ] Step 2: Fuller steps where the screen has choices the topic does not explain (one line per choice).
- [ ] Step 3: About ten how-tos for these topics. The first is "I need something that isn't in the item list" → `request`, at the new missing entry.
- [ ] Step 4: Hindi and Malayalam for every new or changed step, what-if, tip and how-to, keeping the counts equal. Run `helpaudit.js`, `help.js` and `help802.js` (extend `DONE` checks to the how-tos); expected: PASS.
- [ ] Step 5: Commit.

### Task 6: Screen check, docs, suite, deploy to the test copy

**Files:** Create `tests/sim/uihelp181.js`. Modify `CLAUDE.md` (Help.gs row, status), `package.json`.

- [ ] Step 1: `uihelp181.js`, phone, Malayalam:
  - Help home shows How do I…;
  - typing "list" finds the not-in-the-list question;
  - opening it shows the topic at the missing entry, translated;
  - a topic opened cold shows its steps;
  - the page fits the width.

  Run it; expected: UI PASSED.
- [ ] Step 2: `npm test` passes. Commit. Update the test copy: push, `setupAll()` until `[]`, redeploy its web app.
