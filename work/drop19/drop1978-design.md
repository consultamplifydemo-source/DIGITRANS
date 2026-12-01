# Drop 19.78 — the vendor portal

Status: design, for Amplify's approval (1 Dec 2026). The online booking page (Drop 19.77, `drop1977-design.md`) is paused on one
question and is built separately.

## Intent

Vendors do five purchase steps themselves, from a link, without a DigiTrans sign-in: reply to RFQs, acknowledge purchase orders,
promise delivery dates, upload their invoices, and register as a new vendor. Today staff type all of these in from e-mails, calls
and paper; the portal takes that typing away while every step that touches money or the books still passes through the same
people and checks as now.

## Goals

1. One secret link per vendor; their page lists only their own open RFQs, purchase orders and bills.
2. **RFQ replies** go straight into the RFQ's quotes, marked *from the vendor*, **sealed until the reply-by date** (setting; when
   off, only holders of a new right see them early). A vendor may revise their quote until the reply-by date.
3. **Acknowledgement** of a purchase order counts at once (date and their reference).
4. **Promised delivery dates** per order line, changeable, kept as a history; the order's own date stays the measure of lateness.
5. **Invoice upload** lands in an inbox; Accounts turns it into a supplier bill through the usual screen and match, or turns it down
   with a reason the vendor sees. Nothing posts by itself.
6. **Registration** of a new vendor through a company link: a party and vendor at **Applied**, with documents, through the normal
   party save; Purchase takes it through the existing approval steps.
7. English, Hindi and Malayalam; phone-first.

## Non-goals

- Vendors seeing other vendors, prices or anything beyond their own records.
- Payment through the portal, or vendors changing bank details of a verified party (a change sends the party back to verification, as on the screen; see open points).
- Vendors editing a purchase order, a received quantity or a posted bill.
- E-mail or WhatsApp sent by the app automatically (staff send the link with the existing WhatsApp button / PDF send).
- Vendor statements of account on the portal (later; the data exists).

## Anti-goals

- A quote readable before its reply-by date by anyone not allowed (the RFQ comparison, the award, registers, exports, the edit log's before/after values, Help counts — all of them).
- An uploaded invoice reaching the books without Accounts.
- A registration that makes a vendor orderable, or duplicates an existing party.
- Anything decided by a record id sent from the page rather than by the link's token.

## Constraints

- As the candidate portal (Drop 8.4): `doGet` serves `Portal.html`; `api()` sends `portal.*` before the session check to
  `dtPortalApi_`, running as `Jobs.sysUser()`; the token's hash is stored, a new link replaces the old one, every link has an end
  date; no record id from the page decides whose record it is.
- One write path (`Tx.run`), the dictionary is the schema, captions in three languages (captions guard), Help audits.
- Files: PDF or JPEG/PNG up to 5 MB, filed in Drive (documents › vendors › <party>) before the save, trashed if it fails (as `dtDocsToDrive_`).

## Approaches (decided 1 Dec 2026)

| Choice | A (picked) | B (dropped) |
| --- | --- | --- |
| The page | Extend `Portal.html` / `PortalApi.gs`: vendors `?v=<token>`, registration `?vr=<company link>` | A third page copying the token, language and layout code |
| Uploaded invoices | An inbox `purchase.vendor_invoice`, as `purchase.ic_bill`: Accounts opens it, the supplier-bill screen is filled from it | A draft supplier bill at once: a half-checked bill in the books' own table |
| Promised dates | A history table `purchase.po_promise`, one row a change | One column on the order line, overwritten |

## Design

### Data (dictionary dd-2.68 or the next free)

- `mdm.vendor`: `portal_token_hash`, `portal_expires_on`, `portal_sent_at`, `portal_last_seen_at`.
- `purchase.supplier_quote`: `source` (`staff` | `vendor`; blank = staff), `submitted_at`, `attachment_ref` (their quotation file),
  `revision` (0, 1, …).
- `purchase.purchase_order`: `vendor_ack_by` (`staff` | `vendor`), `vendor_ack_note`.
- New `purchase.po_promise`: `purchase_order_id`, `po_line_id`, `promised_on`, `note`, `source` (vendor | staff), `entered_at`.
- New `purchase.vendor_invoice`: `vendor_party_id`, `purchase_order_id`, `invoice_no`, `invoice_date`, `taxable_value`, `tax_total`,
  `total_value`, `file_ref`, `file_name`, `note`, `status` (waiting | taken | declined), `supplier_bill_id`, `decided_by`, `decided_at`,
  `decline_reason`, `uploaded_at`.
- Settings (seed step 61, Settings › purchase): `rfq.sealed` yes; `vendor.portal_days` 365 (a link's life); `vendor.register_link_hash`
  (hidden); `vendor.register_on` no; `vendor.register_per_hour` 10.
- Rights: `purchase.rfq.see_sealed` (see quotes before the reply-by date when `rfq.sealed` = no; Purchase head, Owner, GM);
  `mdm.vendor.portal` (make or replace a vendor's link; Purchase executive and head); `purchase.vendor_invoice.take` (Accounts: the
  supplier-bill rights); the registration link is made by holders of `mdm.vendor.create` with settings rights.

### Links

- `vendors.portalLink {partyId}` → a new token (`dtRandomToken_`), its hash (`dtRecHash_`) and end date on the vendor; the URL
  `<app>?v=<token>` is returned once, with a WhatsApp button (wa.me with the vendor's main mobile) and copy. A new link replaces the old.
  Only vendors at approved, active, watch or temporary get a link.
- `vendors.registerLink` → the company registration link (`?vr=`), replaceable; `vendor.register_on` must be yes.
- The Vendors screen shows "Portal: last seen on …" and Make a new link.

### The vendor's page (`portal.v.*`, token → vendor; refused when expired, replaced, or the vendor blacklisted, blocked or inactive)

- `portal.v.home` → company name and logo, the vendor's name, and four lists: RFQs open to them (issued, reply-by not passed, they
  are invited: `rfq.vendor_party_ids`), purchase orders to acknowledge or still to deliver (approved / part received, dispatched),
  their invoices in the inbox with status, and a note to keep their documents current.
- `portal.v.rfq {rfqId}` (checked: invited) → the RFQ's items (name, quantity, unit, specification), the reply-by date, their own
  quote if any. `portal.v.quote {rfqId, lines: [{requestLineId, rate, discountPct}], deliveryDays, freight, paymentTerms, validUntil,
  quoteRef, currency?, file?}` → saved through `apiQuoteSave_` as the system user with `source: vendor` (one quote per vendor per
  RFQ; a revision updates it and raises `revision`; refused after reply-by).
- `portal.v.po {poId}` (checked: theirs) → the order's lines, dates, terms, their PDF (`pdf.get` engine); `portal.v.ack {poId, ref, note}`
  → `vendor_ack_on/ref/by = vendor`; `portal.v.promise {poId, lines: [{lineId, date, note}]}` → `po_promise` rows (a date on or after
  today; only lines still to come).
- `portal.v.invoice {poId?, invoiceNo, invoiceDate, taxable, tax, total, file, note}` → `vendor_invoice` (waiting); duplicate invoice
  number for the vendor in the year refused (as supplier bills); the order must be theirs and still open for billing.
- Every portal save is logged in the edit log as the system user with "by the vendor's link".

### Sealed quotes (the rule in one place)

- `dtQuoteSealed_(user, quote)`: true while `rfq.sealed` = yes, the quote belongs to an RFQ whose reply-by date has not passed;
  when `rfq.sealed` = no, true for people without `purchase.rfq.see_sealed`. Staff-entered quotes on an RFQ follow the same rule
  (the one who entered it still sees their own).
- Every place that shows quote values goes through it: `rfq.get` (comparison: shows "3 quotes in, sealed until 05-12-2026"),
  `rfq.evaluate`, `rfq.award` (refused while sealed), the request's quotes list, `po.get`'s quote check, registers listing quotes,
  the edit log (`Tx._loggable` masks rate fields of a sealed quote: before/after shown as `***` until the date), Help counts.
- The vendor always sees their own quote.

### Staff side

- RFQ: replies marked *from the vendor* with when; sealed shown as such; after the date, the comparison as today.
- Purchase order: Acknowledged by the vendor (date, ref, note); each line shows *Promised 12-12-2026* beside its date, with the
  history on tap; a promise later than the order's date flagged.
- Supplier bills: an **Invoices from vendors** card (as Bills from group companies): open the file, **Make the supplier bill**
  (the screen filled: vendor, order, bill number, date, the file attached) or **Turn down** with a reason. Making the bill marks it
  taken in the same save.
- Vendors: the link, last seen; registrations arrive as vendors at Applied with source *registered online*, and holders of the
  approval step are told.
- Notices: a quote received (after the reply-by date, or at once to holders of the sealed right when the setting is off), an
  acknowledgement, a promise that moves a date later, an invoice uploaded, a registration.

### Registration (`portal.vr.*`)

- `portal.vr.home {token}` → company name, the party types, vendor categories, kinds of business, states, countries, and the
  documents asked for (`dtDocsRequired_` for vendors).
- `portal.vr.register {token, …}` → `apiPartySave_` as the system user with `isVendor`, `fromImport`-like duplicate behaviour
  (a duplicate by GSTIN, PAN, phone or e-mail answers "already registered with us: please contact Purchase", naming nothing), the
  documents through `dtDocsIn_`, the vendor at `applied`, `vendor.status_reason` "Registered online". Limited by
  `vendor.register_per_hour`. The page then says it waits for review; no link to the vendor portal is given until they are approved
  and Purchase makes one.

### Help and tests

- Help: topics rfq, buy, supplier_bill, vendors gain the portal; a new topic "Vendor portal" (links, what vendors can do, sealing,
  the inbox); flowchart p2p gains the vendor's boxes; three languages; audits pass.
- `tests/sim/drop1978.js`: link make/replace/expiry; home lists only theirs; another vendor's RFQ or order refused by id;
  quote before and after reply-by, revision, sealed for staff and in every view (comparison, evaluate, award, edit log), the setting
  off with and without the right; acknowledgement; promises and history, late flag; invoice inbox: take into a bill (match runs),
  decline with reason seen by the vendor, duplicate number refused; registration: applied, duplicates, limit, documents; nothing
  posts without staff.
- `tests/sim/ui1978.js`: the vendor's page on a phone in Malayalam (quote, acknowledge, promise, upload), staff take the invoice.

## Left to the builder

Layout, icons, captions in three languages, message wording, the exact notice texts.

## Calls I made (for Amplify to check)

1. A link lives a year (`vendor.portal_days` 365) and only vendors at approved, active, watch or temporary get one.
2. Sealing covers staff-entered RFQ quotes too; the person who entered one still sees it.
3. The award is refused while quotes are sealed.
4. A promised date never changes the order's own date; lateness is still measured against the order.
5. A registered vendor gets no portal link until approved; duplicates are answered without naming the party.
6. Bank details on registration: taken as entered (sealed), checked by Accounts as for any new party; a vendor cannot change bank
   details through the portal later.
