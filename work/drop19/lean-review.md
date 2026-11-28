# Lean and responsive: the five-pass review (Drop 19.29, 30 Nov 2026)

Measured, not guessed: a profiler preloaded into the simulator (`node -r prof.js <test>`) timed every `api()` call and counted, per
action, the table reads and the distinct tables touched; ten tests (drops 4, 5, 5.1, 5.2, 7, 8.2, 8.3, 9.5, 13.2, 19.22) gave the
sample. On Apps Script every call starts with nothing in memory, so a distinct table touched is a tab read (or a cache hit for the
tables marked `cache`); that is the cost that matters on the live app.

## Pass 1: what the page carries

- `Index.html` is 1.58 MB (384 KB compressed), 1,908 functions, 221 screens. Only 2 functions were unused (`pPeriod`, `faClsName`):
  removed. No inline style attributes; 33 KB of CSS.
- **Fixed:** `doGet` passed the page through the template engine on every open although it has no template tags; it is now served
  as a file (`createHtmlOutputFromFile`). Test: drop1929 checks the page has no `<?` and the entry point serves it as a file.
- Later (not done): loading the screens of a department only when it is opened would cut the first load; it is a large change to the
  page and is left for a planned drop.

## Pass 2: reads per save

- Finding who holds a right (approvers, people to tell) built every user's rights from whole-table scans of roles, role rights and
  personal rights: 20–40 scans a save, growing with users × rows.
- **Fixed:** `Auth._index` builds the role and right lookups once and keeps them while those tables are unchanged in the call (a
  save drops a table's memo, so it is built again) and the company in scope is the same. Reads per save down about 25 % in the sample
  (purchase order send 297 → 212, order view 245 → 179, party save 212 → 155). Test: every user's rights from the index equal the old
  scan (drop1929).

## Pass 3: what a screen asks for when it opens

- The notices list looked each notice's document number up in about 30 tables, for up to 100 notices, on every list.
  **Fixed:** the number is sent as `refNo` and looked up when a notice is opened (`notices.ref`).
- Items asked for every item lookup only to decide whether to show Change prices; **fixed:** `items.reprice {probe}` gives the
  categories (the rights check decides the button).
- Orders worked out every seller's billed sales for the month on each open; **fixed:** `targets.get {mine}` answers with nothing
  when I have no target, and sums only when I have one; everyone's sums come when the pop-up opens.

## Pass 4: tables that only grow

- Every page open (`me`) read the whole year's notices tab to count the unread, and the notices list did the same. **Fixed:**
  `dtMyNotices_` reads the latest 3,000 rows of the tab (`Store.tail`), weeks of notices for a company; older notices are kept, not
  listed. Marking read and the critical-stock count use the same rows.
- Left as they are: the books and stock reports read their ledgers in full, as reports must.

## Pass 5: saves and forms

- A save takes the lock and reads the tables it checks again (the memo is dropped in `Tx.run` so nothing stale is written under
  the lock): kept, it is what makes two people saving at once safe.
- Heaviest form openings: purchase order (35 tables), RFQ (30), request (24): they send every list the form can pick from. Left for
  a later drop (send the lists a form needs only when it is drawn).
- Responsiveness on the page: searches are debounced, long lists are cut (100–500 rows), messages are at most four; nothing found
  that re-draws a whole screen on each key press.
