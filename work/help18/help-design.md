# Drop 18 — Help that explains what is missing and how to do a task (design)

Status: draft for approval, 28 Nov 2026. Decided in chat: readers are shop-floor and office staff looking for a task; approach 1 (audit, fill the gaps group by group, a "How do I…" list, a test that keeps gaps closed).

## Why
The Help (144 topics, about 1,100 steps and what-ifs, three languages) describes each screen's main path. It does not say why a button or field is missing, or how to do a task that is not one screen's main path.

The example that started this: Ask to buy's **Not in the list (describe it)** button appears only when the person's department allows items outside the list (Departments › Non-catalogue allowed). The Help step mentions the button but not that it can be missing, nor what to do instead.

About 350 buttons (and more fields and choices) appear only under a condition:
- the person's rights;
- a module;
- a company or department setting;
- the state of the record.

## Goals
- **Why don't I see…** Every control that can be missing is explained in its topic: what makes it appear, and **who to ask**, in plain words. For example: "ask your department head or the Super admin to allow items not in the list for your department".
- **How do I…** Tasks staff look for are answered as questions in their own words. Each question opens the topic at the right step. Search finds them first.
- **Fuller steps** where a screen has more choices than its topic covers. Each choice gets what it means, in a line.
- **Every drop in English, Hindi and Malayalam.** The existing rule stays: a translated topic is shown only while it matches the English entry for entry.
- **Gaps stay closed:** a test fails when a screen of a finished group gains a conditional control with no Help entry.

## Non-goals
- No change to how the screens behave. A button that is missing stays missing; the Help explains why. Where a missing control is a real flaw, it is listed for a separate fix, not changed here.
- No video, no pictures of screens (they go stale with every drop).
- No Help written for admins first. Setting-up topics exist already; staff entries only name who to ask.

## Anti-goals
- Entries that name settings, codes or rights staff cannot see ("set `purchase.non_catalogue`"). Staff are told who to ask, never what to change.
- Long paragraphs. An entry is a question or title plus two or three short sentences, like today's what-ifs.
- A Help that drifts from the screens. Each entry is tied to the control it explains (below), so the test notices when the control changes.

## Approach (picked: 1)
1. **The audit (a tool, in the tests)**
   - `tests/sim/helpaudit.js` reads `src/Index.html` and lists, page by page, every button, field and choice whose drawing depends on a condition. Each control gets its label (from its caption key, `T('…')` / `I('…')`), the condition expression, and a kind:
     - `right`: `can.*`, `user.can`, `canEdit`;
     - `module`;
     - `setting`: data from settings or department rules, such as `d.nonCatalogue`;
     - `record`: status and state;
     - `other`.
   - It maps pages to topics through `HELP_TOPICS[].pages`. It writes `work/help18/audit.json` and a readable `work/help18/audit.md`: each topic, its controls, and whether the Help covers each one.
   - A sorted first draft of the gap list comes from this, not from memory.
2. **Tying entries to controls**
   - A what-if may carry a third element: the control keys it explains, e.g. `['It is not in the list', '…', ['requestForm:field.non_catalogue']]`.
   - A control's key is `page:captionKey` (or `page:fn` when it has no caption).
   - Rights-only controls are covered once per topic by a standard what-if, *A button is missing*. Its text is shared, its wording per topic: "Only people allowed to approve see Approve; ask your Super admin to give you that right". It covers every `right` control of the topic, so 150 buttons do not need 150 entries.
   - Record-state controls are covered by the topic's steps when the step names when the button shows ("A draft shows Post…"), or by an entry. The few that are obvious go on a reviewed list with the reason (`work/help18/allow.json`).
3. **"How do I…"**
   - `HELP_HOWTO` in Help.gs: `{ id, q, topic, step, kw, g }`, where `step` is the step or what-if to open at. For example, "I need something that isn't in the item list", "Who approves my request?", "How do I return goods to a vendor?".
   - The Help home shows *How do I…* first, searchable; the person sees only the questions whose topic they can open (as topics today).
   - Translations go in `HELPHOWTO_TR_HI_` and `_ML_`, by id. An untranslated question shows in English and is marked, as for topics.
4. **The guard test**
   - `tests/sim/helpaudit.js` is also in `npm test`. For every group marked done in `HELP_AUDIT_DONE`, every audited control must be covered: by an entry key, by the topic's *A button is missing* entry (rights), or by `allow.json` with a reason.
   - Also checked:
     - every key in an entry still exists on its page;
     - every how-to opens an existing topic and step;
     - translations of the finished groups match the English by count (the rule `help802.js` already checks).
5. **The rollout:** one department group per drop, each audited, filled, translated and guarded before the next.
   - **18.1:** the tool, the tie, How do I…, the guard. Group: **Ask to buy, Give from store, Purchase** (`mywork` request, `stores` issue, `purchase` buy/po/quotes/rfq/contracts/vendors). Your example is fixed here first.
   - **18.2:** Stores and quality (receive, inspect, gate, counts, batches, places, picks, labels).
   - **18.3:** Sales (orders, quotations, leads, delivery, bills, collect, credit notes, POS, service).
   - **18.4:** Accounts (vouchers, bills, payments, banking, GST, TDS, period end, assets, budgets).
   - **18.5:** People (attendance, leave, pay, claims, HR screens).
   - **18.6:** Masters and admin, and the everyday topics (sign-in, home, notices).

## How the entries read (for staff)
- **Why don't I see…:** the title names the thing missing in the screen's words. The text says (1) when it appears, (2) who to ask, (3) what to do meanwhile.
  - Example: **"Not in the list" is missing** — It shows only when your department may ask for things that are not in the item list. Ask your department head or the Super admin to allow it, or ask the store to add the item to the list first; then pick it here.
- **How do I…:** a question as staff would type it, answered by opening the topic at the step.
- **A fuller step:** keeps the button names exactly as on screen, with one line per choice, e.g. "Urgency: Normal, Urgent (needed within the week), Emergency (production stops without it)".

## Constraints
- Help.gs stays one file of data. `help.guide` already sends only the person's topics; the How-do-I list follows the same filter.
- The guide's size limit is 300 KB (`help.js`). If the fuller Help passes it, the guide is split by group, sent on demand.
- Translations are drafts for native speakers, as now.

## Settled after the builder check (my calls; correct any)
1. **What counts as covered.** Only controls whose sole condition is a right may share the topic's *A button is missing* entry. That entry is not generic: its text names those buttons, generated from the audit ("Approve, Post and Turn down show only for people allowed to …"). Any control that also depends on a setting, a department rule, a module or another flag needs its own entry, even if a right is part of the condition. `d.nonCatalogue` is a department rule, so it gets its own entry.
2. **The audit is best-effort, with a manual list.** It is a pattern reader over `Index.html` (conditional `<button`, `<input`, `<select`, `chk(`, `fld(`, `sel(` and `data-needs`), not a full parser. Controls it cannot see are added by hand in `work/help18/extra.json` (page, key, kind, condition) during each group's review. The button crawl (`tests/sim/buttoncrawl.js`) is run on each group's screens as a second look, to catch what the patterns miss.
3. **Keys.**
   - A control's key is `page:captionKey`, with the caption from `T('…')`, `I('…')` or `ms('icon')` + caption.
   - Without a caption, the key is `page:icon:onclick-function-name`.
   - When the name changes, the guard says the key is gone, and the entry is re-tied in the same change. This is intended: it keeps Help and screen in step.
4. **Scope of 18.1.** The topics are `request`, `issue`, `buy`, `po`, `quotes`, `rfq`, `contracts` and `vendors`, with the pages each topic lists under `pages`. Supplier bills, Pay vendors and the payment queue belong to Accounts (18.4).
5. **Where a how-to opens.** `step` is the English title of the step or what-if, not its position. The guard checks that the title exists. Translations keep their own order and need no ids.
6. **Translations ship in the same drop.** Hindi and Malayalam entries are written in the same drop as the English, so no topic falls back to English between drops. The guard checks the finished groups by count, as `help802.js` does.
7. **The third element of a what-if (the keys).** It is English data only. `dtHelpTopicTr_` compares counts, not shapes, so it is unaffected. Translations do not repeat the keys. The keys are dropped from what the page receives.
8. **Size.** The guide is 283 KB today against a 300 KB check, so a fuller Help does not fit in one call. 18.1 therefore changes what is sent:
   - `help.guide` sends each topic's title, summary, keywords, step and what-if titles, and the How do I… list, plus a compact list of each topic's search words, so search still finds words inside steps.
   - A topic's full text comes from `help.topic {id}` when it is opened, then is kept in the page.
   - `help.js` checks both sizes.
9. **Who to ask.**
   - A right: *ask whoever looks after users (your Super admin)*.
   - A department rule: *ask your department head or the Super admin*.
   - A company setting: *ask your manager or the Super admin*.
   - A module that is off: *this part is not switched on for your company; ask your manager*. DigiTrans is never named, since the client does not see the DigiTrans account.
   - A record's state: what to do to the record (for example, *save it as a draft first*).

## Left to the builder
- The exact audit patterns, beyond the kinds above.
- The wording of each entry, within the rules above.
- How the Help home lays out How do I… on a phone and on a desktop.
- The size split, if needed.

## Tests (each drop)
- `helpaudit.js` (guard, in `npm test`).
- `help.js` and `help802.js` (existing; translations).
- A phone check in Malayalam: How do I… search, a "missing" entry opened from a question.

## Findings outside Help
- Controls that look missing for no reason a person could act on go in `work/help18/findings.md`, for separate fixes.
