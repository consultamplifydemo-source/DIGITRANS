# Drop 19.77 — the online booking page

Status: approved 2 Dec 2026. Decided: a request holds until staff decide; escalation moves the decision up, every level keeps the right, whoever acts first decides; customer on confirm: matched by mobile or e-mail, else the online walk-in customer, with Make a customer beside Confirm. Plan work/drop19/plan-19-77.md.

## Intent

A business that uses Appointments (module APT: clinics, salons, consultants) or Reservations (module RES: rooms, halls, tables)
shares one link — on WhatsApp, Google Maps, a visiting card — and its customers book from their phone without a DigiTrans
sign-in. The request goes straight into the same register staff use, as **Provisional**, holding its slot. Staff confirm or
decline it. If nobody decides, the decision moves up the authority levels until someone does.

Why: today every appointment or booking is typed in by staff; the link takes the typing off the front desk and lets customers
book outside office hours, while the business keeps the final say on every booking.

## Goals

1. A public page per company, phone-first, in English, Hindi and Malayalam, showing only what the company has switched on (APT, RES or both).
2. A request is entered at once as Provisional in `ops.appointment` or `ops.booking` and holds its slot until staff decide.
3. **No overlap, under any condition**: two bookings (provisional or not) never hold the same provider's time or the same unit's days.
4. Staff confirm (choosing or making the customer) or decline (with a reason); the customer sees the outcome on a status link.
5. An undecided request moves up: level 1 (those who book) → level 2 (the next authority level that holds the right) → level 3 (up to the Owner or GM). Every level keeps the right to decide; whoever acts first decides.

## Non-goals

- Online payment or an advance from the page (advances stay at the counter, as now).
- SMS or WhatsApp sent by the app (staff use the WhatsApp button that opens a ready message, as elsewhere).
- Cancelling or moving a booking from the page (the customer calls; staff do it).
- Requests expiring by themselves (decided: a request holds until staff decide).
- Customers created from the public page (they are made only when staff confirm).

## Anti-goals (a failure even if it works)

- Any path that lets two bookings overlap — public, staff, confirm, move, edit, two people at the same second.
- Fake or repeated requests filling the customer list (no party is created before confirm).
- A raw code or English-only text on the public page.
- The DigiTrans account shown to the public or used as an escalation target (it never decides bookings).

## Constraints

- Apps Script on a free account: the web app runs "as me", public access ("Anyone") as for the candidate portal; 6 min a run;
  the 15-minute `jobDispatcher` is the shortest trigger, so escalation happens within ~15 minutes of its due time.
- One write path: everything through `Tx.run` under `LockService`; the public page calls `api()` with `portal.b.*` actions handled
  before the session check, running as `Jobs.sysUser()` (as `portal.c.*` / `portal.x.*`).
- The dictionary is the schema: new columns and the status choice go in `spec_tables.py`, captions in `wb.py`, dd bump, setupAll.
- Icon-first, at most 6 main actions a screen, captions through `T()`/`opt()` (the captions guard applies).

## Approaches (decided 1 Dec 2026)

| Choice | A (picked) | B (dropped) |
| --- | --- | --- |
| Where a request lives | A new status `provisional` in `ops.appointment` / `ops.booking`: one clash check, shows on the day list and month grid, keeps its number on confirm | A separate request table copied on confirm: every clash check looks in two places, where overlaps slip through |
| The public page | Its own small `Booking.html`, `doGet` on `?book=<token>`, built like the candidate portal | Extend `Portal.html`, which is built around one candidate per link |
| Escalation | Fields on the request (level, moved at, decided by) and the 15-minute job | Reuse `wf.approval_request`: it only tells the next level, has no customer choice on approve, and fills the Approvals inbox |

## Design

### Data (dictionary, dd-2.68)

`ops.appointment` and `ops.booking` gain:
- status choice `provisional` (first in the list; a request starts there);
- `customer_party_id` no longer required in the dictionary (blank only while provisional; every save except the public one still requires it);
- `requested_name`, `requested_phone` (E.164), `requested_email`, `request_note` — what the customer typed;
- `request_token_hash` — the hash of the customer's status link token;
- `request_source` — `online` or blank;
- `esc_level` (1, 2, 3), `esc_moved_at` (timestamptz), `decided_by`, `decided_at`, `decline_reason`.
- `ops.appointment` also `requested_at`; `ops.booking` also `requested_at`, `guests` already there.

Settings (group "Online booking", seed step 61, Settings page):
- `book.online` no (on/off; the page refuses when off),
- `book.link_hash` (hidden; the company link's token hash), set by `book.link` (right below),
- `book.days_ahead` 30,
- `book.open_per_phone` 2, `book.per_hour` 30,
- `book.escalate_minutes` 30 (per level; 0 = no escalation),
- `book.lead_minutes` 60 (the soonest an appointment may start from now when booked online),
- `book.terms` (shown on the page; blank = none).

Rights: `ops.appointment.confirm`, `ops.booking.confirm` (decide online requests): given to the roles that hold
`ops.appointment.create` / `ops.booking.create`, the Owner and GM; `cfg.settings` editors make the link.

### The public page (`src/Booking.html`, `src/BookingApi.gs`)

- `doGet(e)`: `?book=<token>` serves `Booking.html` (title the company's name, viewport, the company colours via `dtColours_`).
- Actions (before the session check in `api()`, running as `Jobs.sysUser()`, the company found from the link hash; refused
  when `book.online` is off or the link is unknown):
  - `portal.b.home {token, lang}` → company name, logo, colours, terms, what is on (APT services with minutes and price and their
    providers; RES units with kind, basis, capacity, rate), `daysAhead`.
  - `portal.b.slots {token, providerId, serviceId, on}` → free starts (the staff `dtAptFree_`, provisional counted as busy,
    and none before now + `book.lead_minutes`).
  - `portal.b.days {token, unitId, month}` → which days of the month the unit is free.
  - `portal.b.request {token, kind: 'appt'|'stay', …, name, phone, countryCode, email, note, lang}` → the provisional row and the
    customer's status token (shown once as a link, `?bs=<token>`).
  - `portal.b.status {token: <status token>}` → number, what, when, Provisional / Confirmed / Declined (with the reason).
- Checks on a request: the slot or days free *inside the lock*; date today or later and within `book.days_ahead`; name and a
  valid mobile (`dtIntlPhone_`, India default); at most `book.open_per_phone` provisional requests for the mobile; at most
  `book.per_hour` requests a company an hour (counted from `requested_at`); a request overlapping another open request from
  the same mobile refused; the service, provider or unit active.
- Page: pick Appointment or Stay (only what is on) → service, person, day (a two-week strip), time chips (APT); or unit, from, to,
  guests (RES) → name, mobile, e-mail (optional), note → Send. Then the reference and "Waiting for confirmation", with the status
  link to keep. Language picker (en, hi, ml) as on the sign-in screen. No sign-in, no cookies needed.

### No overlap, everywhere (the rule in one place)

- `dtAptBusy_` and `dtResClash_` count `provisional` as holding (they leave out only `cancelled`, `no_show` and declined, which is
  `cancelled` with `decline_reason`).
- Every save that places a booking re-checks the clash **inside `Tx.run`** (under the lock), not only before it: `apt.book`,
  `apt.move` (no time change today, but kept safe), `res.save`, `portal.b.request`, and confirm. Today `apiAptBook_` and
  `apiResSave_` check before the lock: both move into it. A helper `dtAptGuard_(tx, row, notId)` / `dtResGuard_(tx, unit, from, to, notId)`
  throws `invalid` with "That time was just taken: pick another" when the place is gone.
- The page's slot list is a convenience; the save is the judge.

### Staff side

- Appointments and Reservations screens: provisional rows in their own colour with "Waiting for confirmation" and, when moved up,
  "Escalated to level n · waited 45 min". A **Waiting for confirmation** card on top with a count; Home banner for people who may decide.
- Open a request: what the customer asked, name, mobile, note; **Confirm** and **Decline**.
  - Confirm: the customer is matched by mobile (then e-mail) among customers; when none, a new customer party is made from the
    name and mobile through `apiPartySave_` (segment `end_consumer`, kind of business "Individual" or the first, Indian address
    fields blank allowed for individuals — see open points); staff may pick another customer instead. The row becomes `booked`,
    `customer_party_id` set, `decided_by/at`; from here everything is as today.
  - Decline: a reason (required); status `cancelled`, `decline_reason`, `decided_by/at`; the slot is free at once.
  - A WhatsApp button opens a ready message (confirmed: number, day, time, place; declined: the reason) — `wa.me` as on other screens.
  - Whoever acts first decides: the row's `version` makes the second save fail with "Already decided by <name>".
- Notices (`dtNotify_`): on a request, to level 1; on each move up, to the new level (and level 1 again, "moved up").

### Escalation (`dtBookEscalate_`, in `jobDispatcher`, `Jobs.run('book_escalate')`)

- Levels by authority: level 1 = active holders of the confirm right at the **lowest** level among them (usually L4/L3 front
  desk); level 2 = the next level up among holders; level 3 = the next level up again, ending with the Owner or GM. The DigiTrans
  account is never a target. A level with nobody is skipped.
- A provisional row moves up when `now − (esc_moved_at || requested_at) ≥ book.escalate_minutes`, or — when the start is near —
  when half the time left to its start has passed (so a request for this evening does not wait 30 minutes at each level).
- At the top it stays; reminders repeat each `book.escalate_minutes` to the top level.
- A request whose start time has passed while still provisional is shown as "Time passed: decide" and still holds (decided:
  only staff decide).
- Each move is a `tx.update` logged in the edit log ("Moved up to level 2").

### Who sees what

- Public page: only names of services, providers (as entered), units, prices; never other customers or bookings (free/taken only).
- Status link: only its own request.
- Edit log: requests are entered by the system user ("System" to the client), decisions by the person.

### Help

Topics appointments and bookings: online requests, confirm/decline, escalation, the link; a new topic "Online booking" (page
setup, link, settings) with a flowchart box in industry1; three languages; Help audits pass.

### Tests

- `tests/sim/drop1977.js`: link and settings; page home; slots exclude provisional and past; a request becomes provisional and
  holds; a second request for the same time refused; two requests "at the same second" (the second save inside the lock fails);
  staff booking on a provisional slot refused; per-phone and per-hour limits; confirm matches a customer / makes one / version
  conflict; decline frees the slot; escalation at 30 min to level 2, then 3, sooner near the start, DigiTrans never a target;
  status link; module off / link off refusals; RES days the same way.
- `tests/sim/ui1977.js`: the public page on a phone in Malayalam (book an appointment), staff confirm in Hindi.

## Left to the builder

- Screen layout details, icons and captions (in three languages through `wb.py`).
- The exact message texts.
- The status token length and hashing (reuse `dtRandomToken_` / `dtRecHash_`).

## Calls I made (for Amplify to check)

1. Customers are made only on confirm, from the name and mobile; staff may pick an existing customer instead.
2. Limits: 2 open requests per mobile, 30 an hour per company, 30 days ahead, appointments at least 60 minutes from now.
3. Escalation every 30 minutes per level, faster when the start is near; the top level is reminded, not passed further.
4. A request past its time still holds until someone decides.
5. The online page is off until Settings › Online booking is switched on and a link is made.
