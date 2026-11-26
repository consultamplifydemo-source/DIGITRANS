# Party document expiry and labels: implementation plan

> For agentic workers: use superpowers:executing-plans. Steps use checkboxes.

**Goal:** party documents can expire. The party and staff are told. New business stops (or only warns), with exceptions decided in Approvals. "Other" documents carry a label. Vendor documents are folded into party documents.

**Architecture:** a new file `src/DocExpiry.gs` holds the gate, the exceptions, the nightly job and the folding step. `Docs.gs` takes the label and the expiry. Callers in Sales, Crm, Pos, Intercompany, Purchase and Sourcing call `dtDocGate_` at the points where new business starts.

**Tech stack:** Apps Script and Sheets (simulator in `tests/sim`), Python dictionary tools.

**Spec:** `work/drop17/doc-expiry-design.md`

## Global constraints
- `setupAll()` is run by the user only. Raise `DT.DD_VERSION` to 1.67, which was already raised for the trade and legal name.
- Captions in en/hi/ml. No raw codes. At most 20 e-mails left stops e-mail.
- Default `parties.expired_docs` = warn. Default `parties.expiry_exception_levels` = L1,L2. Default `parties.expiry_remind_days` = 30.

## Review focus
1. A document renewed (a new file of the same kind and label) ends the block the same day. Test: block, then add a new file, then the order saves.
2. An "other" document with a new label does not replace another "other". Test: two labels, both active.
3. Exception levels L3 set: an L3 Purchase executive can decide, and the raiser never can. Test.
4. Orders from agreements (contract bill, project, service job) are not stopped. Test with a service job order.
5. The nightly job runs twice on one day and tells the party only once. Test.

## Tasks

### Task 1: dictionary
**Files:** `tools/dictionary/spec_tables.py`, `wb.py`, `src/Dictionary.gs`, tests/sim/dictionary.json
- `mdm.party_document`:
  - add `label` text, `expires` boolean, `expires_on` date, `expiry_warned_on` date, `expiry_told_on` date
  - doc_kind choices + msme_udyam, fssai, drug_licence, pollution_consent, trade_licence, iso_certificate, agreement
  - status + `record_only` is not needed: a moved row without a file is active with blank file_ref
- New `mdm.party_doc_exception`: party_id, until_on date, reason, asked_by, status waiting/approved/refused/ended, decided_by, decided_at, note.
- Mark `mdm.vendor_document` as not used.
- Transaction type `document_expiry` (kind decision) is seeded.
- Right `mdm.party.expiry_exception` goes to every role at L1–L3 and to their job roles.
- Captions `dx.*`, plus the `opt.*` captions for the new kinds.
- Edit-log action: reuse `update`/`approve`.
- Run: `bash dd.sh dd-1.67`, expecting the 275-table summary.

### Task 2: server (`src/DocExpiry.gs`, Docs.gs, Seed.gs DROP14_ settings and seed step 56)
**Produces:**
- `dtDocExpired_(partyId, onDate) -> [{id, kind, label, expiresOn}]`: active documents with `expires` and `expires_on` before onDate, where no newer active row of the same kind and label exists.
- `dtDocGate_(user, partyId, what)`:
  - with off: does nothing
  - with warn: pushes a note to `DT_NOTES_`
  - with block: throws a DtError with field `documents_expired` and `docExpired: {partyId, name, docs, canAsk}`, unless an approved exception is running (`until_on >= today`)
- `parties.expiryAsk {partyId, until, reason}`: raises the approval. Approvers hold `mdm.party.expiry_exception`, are at a level in the setting, and are not the raiser.
- `EXPIRY_SOURCE_`: the approval handler, added to `dtApprovalSource_`.
- `dtDocExpiryNightly_(user)`: the reminder before (`expires_on - remind_days == today`, `expiry_warned_on` not today), the told-on-the-day e-mail (`expires_on <= today` and `expiry_told_on` blank), and exceptions ended.
- Seed step 56: fold `mdm.vendor_document` rows into party documents once (marker `cfg.settings` `docs.vendor_folded`), checking before each write.

Docs.gs:
- `dtDocsIn_` takes `label`, `expires`, `expires_on`.
- An expiry date in the past is refused.
- An "other" document needs a label.
- `dtDocsRecord_` replaces by kind and label.
- `dtDocsOut_` returns label, expiresOn, state (`ok`/`soon`/`expired`), and a no-file flag.
- `apiPartyDocs_` returns `expired` and `exception`.

Api.gs: `DT_NOTES_` is reset per call and returned as `notes`.

Gates go at these points:
- `apiOrderSave_` when new and not `p._agreed`
- `apiOrderConfirm_` unless `dtOrderFromAgreement_(o)`
- `apiCqSave_` new with a customer
- `apiPosSell_` with a named customer
- `apiPoSave_` new
- `apiPoSubmit_`
- `apiRfqIssue_` for each vendor
- `apiContractSave_` new

Billing and Service pass `_agreed: true`.

Vendor page:
- `apiVendorGet_` returns the party documents.
- `vendors.document` adds a party document (a file is optional for the moved rows).
- `docsDue` comes from party documents.
- The nightly vendor-document alert goes; the new job replaces it.

### Task 3: screens and help
Index.html:
- Document inputs get a label (for Other), "Expires" and a date.
- The document list shows expiry chips.
- The party banner shows "Documents expired" with "Ask to carry on".
- `call()` shows `r.notes` as a toast.
- `showErrors` opens the expired pop-up for `docExpired` (what expired, Upload the new document, Ask to carry on).
- Approvals shows exception requests.
- The vendor page uses the party document list.
- Settings › Parties shows the three settings.

Help: the topics party and vendors gain an expiry what-if in three languages.

### Task 4: tests and close
- `tests/sim/drop172.js` grows the review-focus cases, plus block/warn/off, reminders, e-mail to the party, and the vendor fold.
- `ui172.js` grows the form and the banner.
- Run `npm test`: everything passes.
- Update CLAUDE.md for the expiry part.
- Commit.
