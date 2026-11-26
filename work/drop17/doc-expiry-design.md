# Drop 17.2 (with trade and legal name): party documents that expire, labels for other documents

Asked 26 Nov 2026. Ships in one deployment with the trade name and legal name change (commit 19d38db).

## Why
A party's licences and certificates lapse (FSSAI, drug licence, trade licence, ISO). Business with a party whose document has lapsed should
not start afresh until it is renewed, but what is already under way must finish. Whether lapsed documents stop anything is senior
management's choice. Documents other than the three required ones need a name of their own, not just "Other".

## Goals
- A document can be marked as one that expires, with its expiry date.
- The party is e-mailed before the date and on it; our staff who deal with them get a notice.
- From the expiry date, new business with the party stops (or is only warned, by setting) until a valid replacement is uploaded.
- Senior management may let one party carry on until a date, with a reason (an exception), decided in Approvals.
- Who may decide exceptions is configurable for levels L1 to L3.
- "Other" documents carry a label, e.g. "Factory licence".
- One list of documents per party: the Vendors screen's separate list is folded in.

## Not goals
- Business already agreed is never stopped by an expired document.
- No automatic reading of expiry dates from files.

## Decisions (yours)
- Approach (b): a company setting to stop or only warn, plus an exception per party, decided in Approvals.
- The right to decide exceptions can be held at any level from L1 to L3, configurable.

## Design (my calls; correct anything)

**Data** (dictionary dd-1.67):
- `mdm.party_document` gains:
  - `label`: the name of an "other" document
  - `expires`: yes/no
  - `expires_on`: date
  - `expiry_warned_on`: date the last reminder went out
  - `expiry_told_on`: date the party was told it had expired
- `doc_kind` gains the vendor kinds: msme_udyam, fssai, drug_licence, pollution_consent, trade_licence, iso_certificate, agreement.
- New table `mdm.party_doc_exception`:
  - party_id, until (date), reason, asked_by, status (waiting / approved / refused / ended), decided_by, decided_at, note.
- A document of the same kind replaces the older one. For "other" documents, it is the same kind and the same label that replace.

**Folding in vendor documents:**
- An upgrade step copies each `mdm.vendor_document` row into `mdm.party_document`: kind, number, valid_to as expires_on, verified.
- Those rows have no file (the old list never had one). They show "No file yet" so a scan can be added.
- The Vendors screen then shows and adds the party's documents.
- `mdm.vendor_document` is no longer written (marked not used, kept for history).

**Settings** (Settings › Parties):
- `parties.expired_docs`: block / warn / off. Default warn, so nothing stops on the day this is deployed.
- `parties.expiry_remind_days`: default 30. The party is reminded this many days ahead; 0 means no reminder ahead.
- `parties.expiry_exception_levels`: which levels may decide exceptions, any of L1, L2, L3. Default L1, L2.
- Only someone who may change settings (owner, GM) can change these.

**Right:** `mdm.party.expiry_exception`.
- Given to every role at L1, L2 and L3.
- An approver must hold it **and** be at a level named in the setting.
- Users › Access can still deny it to a person.
- Nobody decides their own request, and the DigiTrans account decides only when no client user can.

**What "new business" means.** These stop (or warn) when a document has expired:

| | Stopped |
|---|---|
| Customer | saving a new sales order, confirming an order, a new quotation, a POS sale to that customer, making an order from a group company's order |
| Vendor | a new purchase order, sending a PO for approval, inviting to an RFQ, a new rate contract |

These carry on:
- deliveries, bills and receipts of money against orders already confirmed
- goods received, supplier bills and payments against POs already approved
- credit and debit notes
- orders made from an agreement or project that is already running

A draft saved before the expiry stops at confirmation or submission, because that is when the business is agreed.

**When stopped:**
- The message names the document and its expiry date.
- It offers "Ask to carry on" (an exception: until date and reason), or uploading the renewed document.
- With warn, the same message shows and the save goes through.

**Nightly job** (`documents`, per company):
1. **Reminder before:** when expires_on minus the reminder days is today, the party gets an e-mail at their main address and the staff get a notice (Purchase for vendors, Sales for customers, Accounts for both).
2. **On the day:** an e-mail and a notice that the document has expired and that new business stops (or that renewal is due, under warn).
3. Exceptions past their until date are ended.

- E-mail stops when 20 or fewer of the day's e-mails are left, as elsewhere.
- Each document is told once per date (`expiry_warned_on`, `expiry_told_on`).

**Screens:**
- On the party form and when adding documents:
  - an "Other" document asks for its label
  - every document has "Expires" with an expiry date
- Each document's line shows its expiry, with a chip: expiring soon, or expired.
- A party with an expired document shows a red banner with what expired, the exception if any, and "Ask to carry on".
- Approvals shows exception requests (party, documents, until date, reason).
- Help for Parties and Vendors is updated in three languages.

**Tests:**
- `drop172.js` grows:
  - expiry on the day and before it
  - block / warn / off
  - an exception approved by an L3 when L3 is in the setting, and refused when it is not
  - existing orders carry on
  - the vendor list is folded in
  - labels
- `ui172.js` grows the form and the banner.

## Left to the builder
Exact caption wording, chip colours and the order of fields.
