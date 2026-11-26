# Drop 17.3 — party cross-checks, bank details and document reading (design and plan)

Approved in chat, 26 Nov 2026.

## Why
Accounts verified a party with one click: only "someone else" and "the required files are there" were checked. Nothing tied the GSTIN, PAN or bank account typed in to the files, and nothing checked the files themselves. A wrong digit or a swapped bank account went straight through.

## What
1. **Bank accounts on every party** (`mdm.party_bank_account`): holder name, account number (sealed, last 4, keyed hash), IFSC, bank, branch, one main, active/closed. Entered on the party form (with the party's create right, or `mdm.party.edit`); the account number is typed twice. IFSC `^[A-Z]{4}0[A-Z0-9]{6}$`, account 6–18 digits. A change to the bank accounts of a verified party sends it back to verification.
2. **Checks at entry, refusing the save** (`dtIdChecks_` in `src/Verify.gs`, setting `parties.strict_ids` yes, hidden):
   - GSTIN check digit (base-36, factors 1/2 alternating, digit = (36 − Σ(⌊p/36⌋ + p mod 36) mod 36) mod 36);
   - PAN 4th letter by party type: individual, proprietorship P; partnership F; llp E or F; company, nbfc C; government G, L; trust_society T, A, J; bank C, A, J, G;
   - PAN inside the GSTIN; state from the GSTIN (both already there);
   - document number: GST certificate = GSTIN, PAN card = PAN (blank is filled in), cancelled cheque = the main bank account (blank filled in); also on documents added later.
   Warnings only: the same file already filed for another party (`file_hash`), the same bank account on another party.
3. **Reading the files** (`dtDocRead_`): after the save, outside the lock, Drive's own conversion (advanced service Drive v3, `ocrLanguage: 'en'`) makes a temporary Google Doc whose text DocumentApp reads; the temporary doc is binned. Images and PDFs, typed or scanned, go the same way. At most ~8 s in the save's call; the rest, and failures, are retried by `jobDispatcher` every 15 minutes (3 tries, then `unreadable`). Found values are kept on the document (`read_status` pending / read / unreadable / off, `read_at`, `read_tries`, `read_found` jsonb: number, name, date results), not the whole text. A clear mismatch is a warning (`DT_NOTES_`) to the person entering; OCR never refuses. Setting `parties.read_documents` yes (Settings › general).
4. **Accounts' checklist** (`parties.verify` with `checks`): per document `name` (name matches the legal name), `genuine` (right kind, readable, not altered); `number` for GST, PAN and cheque; `valid` when it expires; `portal` for the GST certificate (checked on the GST portal, active); `bank` for the cheque (account and IFSC match the bank details); and for the party `details` (name, type and address match the documents). Read results pre-tick `name`, `number`, `valid`, `bank` on the screen; a person still confirms. Verify is refused until every item is ticked. A vendor with a cheque needs a bank account to verify. Otherwise **Send back** (`parties.sendBack` {id, version, reason}): `verification` = `returned`, the creator is told; the next save of the party or a document added puts it back to `unverified` and tells the verifiers. Each outcome is a row of `mdm.party_verification` (outcome verified / sent_back, checks jsonb, note). Setting `parties.verify_checklist` yes (hidden). Parties verified before stay verified.
   The verifier sees the full account number; others see the last 4.

Not in 17.3: vendor bank details used in payment files; checking GSTINs on the portal automatically (no free API); reading Hindi or Malayalam text.

## Approaches considered
Drive's own conversion (picked: free, stays in the client's account, one new Docs permission); a paid OCR service (key, cost, PAN and bank documents leave the account); OCR in the browser (Tesseract, large and slow on phones).

## Plan (native, one session)
1. Dictionary dd-1.68: `mdm.party_bank_account`, `mdm.party_verification`; `mdm.party.verification` + returned, `returned_reason`; `mdm.party_document` `file_hash`, `read_status`, `read_at`, `read_tries`, `read_found`; captions `pv.*`; settings in DROP14_ (`parties.strict_ids`, `parties.verify_checklist`, `parties.read_documents`); `DD_VERSION` 1.68. appsscript.json: Drive v3 advanced service, documents scope.
2. `src/Verify.gs`: `dtGstinCheck_`, `dtPanTypeOk_`, `dtIdChecks_`, bank in/out/write (`dtBanksIn_`, `dtBanksWrite_`, `dtBanksOut_`), `dtFileHash_`, `dtDocRead_`, `dtDocReadMatch_`, `dtDocReadNow_(ids, budgetMs)`, `dtDocReadJob_`, `dtVerifyItems_`, `apiPartyVerify2_`, `apiPartySendBack_`.
3. Hooks: Masters.gs save (checks, banks, returned → unverified), `apiPartyVerify_` (checklist), party get (banks, verification history); Docs.gs (hash, doc number, read after filing, out with read results); Setup.gs dispatcher; Api.gs actions.
4. Index.html: Bank accounts card on the party form; read results on documents; Verify parties checklist with Send back; returned banner.
5. Help: party and verify_parties topics in three languages.
6. Tests `drop173.js` (checksum, PAN types, doc numbers, banks, reading with the simulator's OCR stub, checklist, send back, history) and `ui173.js` (phone, Malayalam); lib.js switches the new checks off for the older tests (as for party documents). Full suite.
