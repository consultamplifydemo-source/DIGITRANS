/**
 * Drop 7.1: documents filed with a party, and Accounts' list of parties to verify.
 * A new party (from the screen) needs its GST registration certificate (or a declaration that it is not registered),
 * its PAN card and, for a vendor, a cancelled cheque for the bank account, while the setting parties.require_documents
 * is yes. Files go to Drive (documents › parties › <party>), named "<party> - <document> - <date>"; a newer file of the
 * same kind replaces the older one in the list, and the older file stays in Drive. Accounts cannot verify a party whose
 * documents are missing. Drop 7.2: a document the party does not have can be waived — the person entering asks with a
 * reason (dtWaiversRecord_), top management (mdm.party.waive) decides in Approvals (WAIVER_SOURCE_). Opening a file needs the right "mdm.party.documents" and is written to the edit log.
 */
var DOC_ACTIONS = {
  'parties.docs': { fn: function (p, u) { return apiPartyDocs_(p, u); }, any: ['mdm.party.view', 'mdm.customer.view', 'mdm.vendor.view'] },
  'parties.docAdd': { fn: function (p, u) { return apiPartyDocAdd_(p, u); }, any: ['mdm.party.create', 'mdm.party.edit', 'mdm.customer.create', 'mdm.customer.edit', 'mdm.vendor.create', 'mdm.vendor.edit', 'mdm.party.verify'] },
  'parties.docUpload': { fn: function (p, u) { return apiPartyDocUpload_(p, u); }, any: ['mdm.party.create', 'mdm.party.edit', 'mdm.customer.create', 'mdm.customer.edit', 'mdm.vendor.create', 'mdm.vendor.edit'] },
  'parties.docGet': { fn: function (p, u) { return apiPartyDocGet_(p, u); }, p: 'mdm.party.documents' },
  'parties.unverified': { fn: function (p, u) { return apiPartiesUnverified_(p, u); }, p: 'mdm.party.verify' },
  'parties.waiverAsk': { fn: function (p, u) { return apiPartyWaiverAsk_(p, u); }, any: ['mdm.party.create', 'mdm.party.edit', 'mdm.customer.create', 'mdm.customer.edit', 'mdm.vendor.create', 'mdm.vendor.edit'] }
};

var DOC_KIND_LABEL_ = { gst_certificate: 'GST registration certificate', no_gst_declaration: 'declaration of no GST registration', pan_card: 'PAN card copy', cancelled_cheque: 'cancelled cheque',
  msme_udyam: 'Udyam (MSME) certificate', fssai: 'FSSAI licence', drug_licence: 'drug licence', pollution_consent: 'pollution control consent', trade_licence: 'trade licence', iso_certificate: 'ISO certificate', agreement: 'agreement', other: 'document' };
var DOC_MIMES_ = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
var DOC_MAX_KB_ = 5120;

function dtDocsRequiredOn_(user) { return String(Config.setting(user.companyId, 'parties.require_documents', 'no')) === 'yes'; }
/** The kinds a party must have: {gstin, isVendor}. */
function dtDocsRequired_(x) { return [x.gstin ? 'gst_certificate' : 'no_gst_declaration', 'pan_card'].concat(x.isVendor ? ['cancelled_cheque'] : []); }
/** Required kinds with neither a file nor an approved waiver. A waiver still waiting counts as missing (verification waits for it). */
function dtDocsMissing_(pt) {
  var have = {}; Store.find('mdm.party_document', function (d) { return d.party_id === pt.id && (d.status === 'active' || d.status === 'waived'); }).forEach(function (d) { have[d.doc_kind] = true; });
  return dtDocsRequired_({ gstin: pt.gstin, isVendor: dtBool_(pt.is_vendor) }).filter(function (k) { return !have[k]; });
}

/* ---- Drop 7.2: waivers. The person entering the party asks, with a reason; top management (mdm.party.waive: Owner/MD, GM) decides in Approvals. ---- */
var WAIVER_KINDS_ = ['gst_certificate', 'no_gst_declaration', 'pan_card', 'cancelled_cheque'];
/** Check waiver asks sent from the screen: [{kind, reason}] → the same, cleaned. */
function dtWaiversIn_(list, errs) {
  return dtList_(list, 'waivers').filter(function (w) { return w && w.kind; }).map(function (w) {
    if (WAIVER_KINDS_.indexOf(w.kind) < 0) { errs.push({ field: 'doc_' + w.kind, message: 'Pick the document to waive' }); return null; }
    var reason = String(w.reason || '').trim();
    if (reason.length < 5) { errs.push({ field: 'waiver_' + w.kind, message: 'Say why the party cannot give the ' + DOC_KIND_LABEL_[w.kind] }); return null; }
    return { kind: w.kind, reason: reason.slice(0, 500) };
  }).filter(Boolean);
}
/** Record the asks and raise one approval each (kind "decision": anyone with mdm.party.waive except the asker). */
function dtWaiversRecord_(tx, user, pt, asks) {
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'document_waiver'; })[0];
  asks.forEach(function (w) {
    Store.find('mdm.party_document', function (d) { return d.party_id === pt.id && d.doc_kind === w.kind && ['waiver_requested', 'waiver_refused'].indexOf(d.status) >= 0; })
      .forEach(function (d) { tx.update('mdm.party_document', d.id, { status: 'replaced' }); dtWaiverWithdraw_(tx, d.id); });
    var row = tx.insert('mdm.party_document', { party_id: pt.id, doc_kind: w.kind, doc_no: '', file_ref: '', file_name: '', mime_type: '', size_kb: '', uploaded_by: user.id, uploaded_at: new Date(), status: 'waiver_requested', waiver_reason: w.reason });
    tx.log('mdm.party', pt.id, 'update', 'Waiver asked for: ' + DOC_KIND_LABEL_[w.kind] + ' · ' + w.reason);
    dtRaiseApprovalFor_(tx, user, tt, { table: 'mdm.party_document', id: row.id, no: pt.name, total: 0, hash: '', link: 'approvals' }, 0, '', 'D1', DOC_KIND_LABEL_[w.kind] + ': ' + w.reason);
  });
}
function dtWaiverWithdraw_(tx, docId) {
  Store.find('wf.approval_request', function (r) { return r.source_table === 'mdm.party_document' && r.source_id === docId && ['submitted', 'in_review'].indexOf(r.status) >= 0; })
    .forEach(function (r) { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: new Date() }); });
}
/** Ask for a waiver on an existing party: {partyId, kind, reason}. */
function apiPartyWaiverAsk_(p, user) {
  var pt = Store.get('mdm.party', p.partyId); if (!pt) throw new DtError('not_found', 'Not found');
  var errs = [], asks = dtWaiversIn_([{ kind: p.kind, reason: p.reason }], errs);
  if (!errs.length && Store.find('mdm.party_document', function (d) { return d.party_id === pt.id && d.doc_kind === p.kind && (d.status === 'active' || d.status === 'waived' || d.status === 'waiver_requested'); }).length)
    errs.push({ field: 'waiver_' + p.kind, message: 'This document is already filed, waived or waiting for a decision' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('party_waiver', user, function (tx) { dtWaiversRecord_(tx, user, pt, asks); });
  return apiPartyDocs_({ partyId: pt.id }, user);
}
/** Approvals: how a waiver shows and what deciding it means. */
var WAIVER_SOURCE_ = {
  link: 'parties',
  view: function (r, user) {
    var d = Store.get('mdm.party_document', r.source_id) || {}, pt = Store.get('mdm.party', d.party_id) || {};
    return { icon: 'gpp_maybe', order: { id: pt.id, no: DOC_KIND_LABEL_[d.doc_kind] || '', kind: d.doc_kind, customer: pt.name || '', total: null, status: d.status }, reason: d.waiver_reason || null, lines: [], waiver: true,
      party: { id: pt.id, gstin: pt.gstin || '', customer: dtBool_(pt.is_customer), vendor: dtBool_(pt.is_vendor) } };
  },
  decide: function (tx, user, r, decision, comment, now) {
    var d = Store.get('mdm.party_document', r.source_id), pt = Store.get('mdm.party', d.party_id) || {};
    if (d.status !== 'waiver_requested') { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: now }); return { status: d.status, no: pt.name, message: 'The document was filed or the waiver withdrawn meanwhile' }; }
    var ok = decision === 'approve';
    tx.update('wf.approval_request', r.id, { status: ok ? 'approved' : decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
    tx.update('mdm.party_document', d.id, { status: ok ? 'waived' : 'waiver_refused', decided_by: user.id, decided_at: now, decision_note: comment || '' });
    tx.log('mdm.party', pt.id, ok ? 'approve' : 'reject', 'Waiver ' + (ok ? 'approved' : 'refused') + ': ' + DOC_KIND_LABEL_[d.doc_kind] + (comment ? ' · ' + comment : ''));
    if (ok && pt.verification !== 'verified') dtUsersWith_(user, 'mdm.party.verify').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, pt.name + ': ' + DOC_KIND_LABEL_[d.doc_kind] + ' waived by ' + user.name + '. The party can be verified once nothing else is missing.', 'verify_parties|mdm.party|' + pt.id); });
    return { status: ok ? 'waived' : 'waiver_refused', no: pt.name + ' · ' + DOC_KIND_LABEL_[d.doc_kind] };
  }
};
function dtWaiversOut_(partyId) {
  var names = dtNames_();
  return Store.find('mdm.party_document', function (d) { return d.party_id === partyId && ['waiver_requested', 'waived', 'waiver_refused'].indexOf(d.status) >= 0; }).map(function (d) {
    return { id: d.id, kind: d.doc_kind, status: d.status, reason: d.waiver_reason || '', by: names[d.uploaded_by] || '', at: d.uploaded_at, decidedBy: names[d.decided_by] || '', decidedAt: d.decided_at || '', note: d.decision_note || '' };
  });
}

/** Check files sent from the screen: [{kind, dataUrl, fileName, doc_no}] → [{kind, mime, bytes, ext, fileName, doc_no, kb}]. */
function dtDocsIn_(list, errs, party, user) {   // party: a party document (Drop 17.2: label and expiry); others only check the file. user: files picked before the save (d.ref, dtDocUp_) are taken too
  return dtList_(list, 'documents').filter(function (d) { return d && (d.dataUrl || (user && d.ref)); }).map(function (d) {
    if (!d.dataUrl) return dtDocUpIn_(d, errs, user);
    var m = /^data:([a-z\/+.-]+);base64,(.+)$/i.exec(String(d.dataUrl)), field = 'doc_' + d.kind;
    if (!DOC_KIND_LABEL_[d.kind]) { errs.push({ field: field, message: 'Pick what the document is' }); return null; }
    var mimes = party && typeof PARTY_MIMES_ !== 'undefined' ? PARTY_MIMES_ : DOC_MIMES_;   // Drop 17.5: party documents are PDF or JPEG
    if (!m || !mimes[m[1].toLowerCase()]) { errs.push({ field: field, message: party ? 'Attach a PDF or a JPEG photo' : 'Attach a PDF or a photo (JPG, PNG)' }); return null; }
    var bytes = Utilities.base64Decode(m[2]), kb = Math.ceil(bytes.length / 1024);
    if (kb > DOC_MAX_KB_) { errs.push({ field: field, message: 'The file is ' + Math.round(kb / 1024) + ' MB: at most 5 MB' }); return null; }
    var dx = party && typeof dtDocExpiryIn_ === 'function' ? dtDocExpiryIn_(d, errs, d.kind, false) : {};   // Drop 17.2: label of an other document, expiry
    return { kind: d.kind, mime: m[1].toLowerCase(), ext: DOC_MIMES_[m[1].toLowerCase()], bytes: bytes, kb: kb, fileName: String(d.fileName || ''), doc_no: String(d.doc_no || '').trim().toUpperCase(), dx: dx, hash: party && typeof dtFileHash_ === 'function' ? dtFileHash_(bytes) : '' };
  }).filter(Boolean);
}

/** The party's own Drive folder under documents › parties. */
function dtPartyFolder_(name) {
  var root = dtDocsRoot_();
  var it = root.getFoldersByName('parties'), parties = it.hasNext() ? it.next() : root.createFolder('parties');
  var clean = String(name).replace(/[\\\/:*?"<>|]/g, ' ').trim().slice(0, 80) || 'Party';
  var f = parties.getFoldersByName(clean);
  return f.hasNext() ? f.next() : parties.createFolder(clean);
}
/** Write the files to Drive before the save; returns what to record. A file picked before the save is in Drive already: the job moves it to the party's folder (dtDocsTidy_). */
function dtDocsToDrive_(docs, partyName) {
  var folder = docs.some(function (d) { return !d.up; }) ? dtPartyFolder_(partyName) : null, stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HHmm');
  return docs.map(function (d) {
    var label = partyName + ' - ' + String((d.dx && d.dx.label) || DOC_KIND_LABEL_[d.kind]).replace(/[\\\/:*?"<>|]/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }) + ' - ' + stamp + '.' + d.ext;
    if (d.up) return { kind: d.kind, fileId: d.up.fileId, name: label, mime: d.mime, kb: d.kb, doc_no: d.doc_no, dx: d.dx || {}, hash: d.hash || '', readFound: d.readFound || null, up: true };
    var f = folder.createFile(Utilities.newBlob(d.bytes, d.mime, label));
    try { f.setDescription('DigiTrans · ' + DOC_KIND_LABEL_[d.kind] + (d.doc_no ? ' · ' + d.doc_no : '') + (d.fileName ? ' · uploaded as ' + d.fileName : '')); } catch (e) { /* not essential */ }
    return { kind: d.kind, fileId: f.getId(), name: label, mime: d.mime, kb: d.kb, doc_no: d.doc_no, dx: d.dx || {}, hash: d.hash || '', readFound: d.readFound || null };
  });
}
function dtDocsTrash_(filed) { (filed || []).forEach(function (f) { if (f.up) return; /* picked before the save: kept for the next try */ try { DriveApp.getFileById(f.fileId).setTrashed(true); } catch (e) { /* already gone */ } }); }
function dtDocsRecord_(tx, user, partyId, filed) {   // returns the new rows' ids
  var reading = typeof dtPvOn_ === 'function' && Config.has('mdm.party_bank_account') ? (dtPvOn_(user, 'parties.read_documents') ? 'pending' : 'off') : '';
  return filed.map(function (f) {
    // a newer file replaces the one of the same kind; other documents only the one with the same label (Drop 17.2)
    var same = function (d) { return d.doc_kind === f.kind && (f.kind !== 'other' || String(d.label || '').toLowerCase() === String(f.dx.label || '').toLowerCase()); };
    Store.find('mdm.party_document', function (d) { return d.party_id === partyId && same(d) && ['active', 'waiver_requested', 'waived', 'waiver_refused'].indexOf(d.status) >= 0; })
      .forEach(function (d) { tx.update('mdm.party_document', d.id, { status: 'replaced' }); if (d.status === 'waiver_requested') dtWaiverWithdraw_(tx, d.id); });
    var extra = reading ? { file_hash: f.hash || '', read_status: reading, read_tries: 0 } : {};
    if (reading && f.readFound) { extra.read_status = 'read'; extra.read_at = new Date(); extra.read_found = JSON.stringify(f.readFound); }   // Drop 17.5: read before saving
    var row = tx.insert('mdm.party_document', Object.assign({ party_id: partyId, doc_kind: f.kind, doc_no: f.doc_no, file_ref: f.fileId, file_name: f.name, mime_type: f.mime, size_kb: f.kb, uploaded_by: user.id, uploaded_at: new Date(), status: 'active' }, f.dx || {}, extra));
    if (reading && f.hash) { var same = dtSameFile_({ file_hash: f.hash, party_id: partyId }); if (same.length) dtNote_('The same ' + (f.dx && f.dx.label || DOC_KIND_LABEL_[f.kind]) + ' file is filed for ' + same.join(', ') + '. Check it belongs to this party.'); }
    tx.log('mdm.party', partyId, 'update', 'Document filed: ' + (f.dx && f.dx.label || DOC_KIND_LABEL_[f.kind]) + ' (' + f.name + ')' + (f.dx && f.dx.expires ? ', valid until ' + dtYmd_(f.dx.expires_on) : ''));
    return row.id;
  });
}

function dtDocsOut_(partyId, user) {
  var names = dtNames_(), pt = Store.get('mdm.party', partyId) || {};
  var today = dtDay_(), remind = typeof dtDxRemindDays_ === 'function' ? dtDxRemindDays_(user) : 30;
  return Store.find('mdm.party_document', function (d) { return d.party_id === partyId && d.status === 'active'; }).map(function (d) {
    return { id: d.id, kind: d.doc_kind, label: DOC_KIND_LABEL_[d.doc_kind], title: d.label || '', no: typeof dtDocNoOut_ === 'function' ? dtDocNoOut_(d, pt, user) : d.doc_no || '', name: d.file_name, kb: dtNum_(d.size_kb), by: names[d.uploaded_by], at: d.uploaded_at,
      noFile: !d.file_ref, expires: dtBool_(d.expires), expiresOn: d.expires_on ? dtYmd_(d.expires_on) : '', state: typeof dtDocState_ === 'function' ? dtDocState_(d, today, remind) : '',
      read: typeof dtDocReadOut_ === 'function' && d.file_ref ? dtDocReadOut_(d, user) : null };
  });
}

function apiPartyDocs_(p, user) {
  var pt = Store.get('mdm.party', p.partyId); if (!pt) throw new DtError('not_found', 'Not found');
  var dx = typeof dtDocExpired_ === 'function' && Config.has('mdm.party_doc_exception');
  return { documents: dtDocsOut_(pt.id, user), waivers: dtWaiversOut_(pt.id), required: dtDocsRequired_({ gstin: pt.gstin, isVendor: dtBool_(pt.is_vendor) }), missing: dtDocsRequiredOn_(user) ? dtDocsMissing_(pt) : [],
    canRetrieve: user.can('mdm.party.documents'), mandatory: dtDocsRequiredOn_(user), kinds: Object.keys(DOC_KIND_LABEL_),
    expired: dx ? dtDocExpired_(pt.id) : [], exception: dx ? dtDocException_(pt.id) : null, expiryMode: dx ? dtDxMode_(user) : 'off' };
}

/** Add or replace one or more documents of an existing party: {partyId, documents:[{kind, dataUrl, fileName, doc_no}]}. */
function apiPartyDocAdd_(p, user) {
  var pt = Store.get('mdm.party', p.partyId); if (!pt) throw new DtError('not_found', 'Not found');
  var errs = [], docs = dtDocsIn_(p.documents, errs, true);
  if (!docs.length && !errs.length) errs.push({ field: 'documents', message: 'Attach a file' });
  if (docs.length && typeof dtDocNoCheck_ === 'function') dtDocNoCheck_(user, docs, dtPartyIds_(pt), errs);   // Drop 17.3
  if (docs.length && !errs.length && typeof dtDocsGuard_ === 'function') dtDocsGuard_(user, pt.id, docs, dtPartyIds_(pt), errs);   // Drop 17.5
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var filed = dtDocsToDrive_(docs, pt.name), ids = [];
  try { Tx.run('party_documents', user, function (tx) { ids = dtDocsRecord_(tx, user, pt.id, filed); dtDetailsChanged_(tx, user, pt.id); if (typeof dtPartyResubmit_ === 'function') dtPartyResubmit_(tx, user, pt); }); } catch (e) { dtDocsTrash_(filed); throw e; }
  if (ids.length && typeof dtDocReadNow_ === 'function') dtDocReadNow_(user, ids, 8000);
  return dtPartyDocsAfter_(pt, user);
}

/** The documents after one was added or dated, with the party's version before and now: the form that is open can still be saved. */
function dtPartyDocsAfter_(pt, user) { return Object.assign(apiPartyDocs_({ partyId: pt.id }, user), { partyVersion: { was: Number(pt.version), now: Number(Store.get('mdm.party', pt.id).version) } }); }

/** Fetch one document to show it (only for those allowed); the opening is written to the edit log. */
function apiPartyDocGet_(p, user) {
  var d = Store.get('mdm.party_document', p.id); if (!d) throw new DtError('not_found', 'Not found');
  var f;
  if (!d.file_ref) throw new DtError('not_found', 'No file was filed for this document yet');
  try { f = DriveApp.getFileById(d.file_ref); } catch (e) { throw new DtError('not_found', 'The file is no longer in Drive'); }
  var blob = f.getBlob();
  Tx.run('party_document_open', user, function (tx) { tx.log('mdm.party', d.party_id, 'export', 'Document opened: ' + d.file_name); });
  return { id: d.id, kind: d.doc_kind, name: d.file_name, mime: d.mime_type, label: DOC_KIND_LABEL_[d.doc_kind], dataUrl: 'data:' + d.mime_type + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

/* ---- 24 Dec 2026: files uploaded as they are picked on a new party. Filing and reading three files inside the save took over 20 s; now each
   is filed in one waiting folder and read when it is picked, and the save only links it. What the save needs is kept in the script cache for
   6 hours under a random reference, for the person and company that picked it; the text read is sealed, for it can show a PAN or an account. ---- */
var DOC_UP_FOLDER_ = 'waiting to be filed', DOC_UP_SECS_ = 21600, DOC_UP_TEXT_ = 8000;   // the numbers and names checked stand on the first page
/** A file picked: {kind, dataUrl, fileName, gstin, pan, ifsc, legal: as typed so far} → {ref, read, warn}. The save checks it again. */
function apiPartyDocUpload_(p, user) {
  var errs = [], d = WAIVER_KINDS_.indexOf(p.kind) < 0 ? null : dtDocsIn_([{ kind: p.kind, dataUrl: p.dataUrl, fileName: p.fileName }], errs, true)[0];
  if (!d) throw new DtError('invalid', 'invalid', errs.length ? errs : [{ field: 'documents', message: 'Attach a file' }]);
  var text = null, reading = dtPvOn_(user, 'parties.read_documents');
  if (reading) { try { text = dtDocReadBlob_(Utilities.newBlob(d.bytes, d.mime, 'reading.' + d.ext)).slice(0, DOC_UP_TEXT_); } catch (e) { text = null; } }   // not read now: the job reads it after the save
  var root = dtDocsRoot_(), it = root.getFoldersByName(DOC_UP_FOLDER_), folder = it.hasNext() ? it.next() : root.createFolder(DOC_UP_FOLDER_);
  var f = folder.createFile(Utilities.newBlob(d.bytes, d.mime, DOC_KIND_LABEL_[d.kind] + '.' + d.ext)), ref = dtRandomToken_();
  CacheService.getScriptCache().put('docup:' + ref, JSON.stringify({ u: user.id, c: user.companyId, kind: d.kind, fileId: f.getId(), mime: d.mime, ext: d.ext, kb: d.kb, hash: d.hash, fileName: d.fileName, text: text === null ? null : Crypto.enc(text) }), DOC_UP_SECS_);
  var out = { ref: ref, read: { status: !reading ? 'off' : text === null ? 'pending' : 'read', found: null }, warn: '' };
  if (text !== null) {
    var gst = String(p.gstin || '').toUpperCase().trim(), pan = String(p.pan || '').toUpperCase().trim();
    var found = dtDocReadMatch_({ doc_kind: d.kind }, { gst: GSTIN_RE.test(gst) ? gst : '', pan: PAN_RE.test(pan) ? pan : GSTIN_RE.test(gst) ? gst.substr(2, 10) : '', ifsc: String(p.ifsc || '').toUpperCase().replace(/\s+/g, ''), legal: String(p.legal || '').trim() }, text);
    out.warn = dtDocWrong_(d.kind, found);
    Object.keys(found).forEach(function (k) { delete found[k].sealed; });
    out.read.found = Object.keys(found).length ? found : null;
  }
  return out;
}
/** A document sent as a reference → what dtDocsIn_ gives for a file, with `up`. One that is gone asks the page to send the file itself. */
function dtDocUpIn_(d, errs, user) {
  var field = 'doc_' + d.kind, kept = CacheService.getScriptCache().get('docup:' + String(d.ref)), x = kept ? JSON.parse(kept) : null;
  if (!x || x.u !== user.id || x.c !== user.companyId || x.kind !== d.kind) { errs.push({ field: field, message: 'This file was picked too long ago. Save again to send it once more', resend: true }); return null; }
  var dx = typeof dtDocExpiryIn_ === 'function' ? dtDocExpiryIn_(d, errs, d.kind, false) : {};
  return { kind: d.kind, mime: x.mime, ext: x.ext, bytes: null, kb: x.kb, fileName: x.fileName, doc_no: String(d.doc_no || '').trim().toUpperCase(), dx: dx, hash: x.hash, up: { ref: String(d.ref), fileId: x.fileId, text: x.text } };
}
/** After the save: its references are used up. */
function dtDocUpsDone_(docs) { docs.forEach(function (d) { if (d.up) CacheService.getScriptCache().remove('docup:' + d.up.ref); }); }
/** jobDispatcher: files picked and saved go to their party's folder under their own names; those nobody saved within a day are binned. */
function dtDocsTidy_() {
  var root = dtDocsRoot_(), it = root.getFoldersByName(DOC_UP_FOLDER_), files = [], start = Date.now();
  while (it.hasNext()) { var fs = it.next().getFiles(); while (fs.hasNext() && files.length < 200) files.push(fs.next()); }
  if (!files.length) return 0;
  var rows = {}, n = 0;   // across the group: companies may share one documents folder
  Store.acrossCompanies(function () { Store.find('mdm.party_document', function (d) { return !!d.file_ref; }).forEach(function (d) { rows[d.file_ref] = { d: d, party: Store.get('mdm.party', d.party_id) }; }); });
  files.forEach(function (f) {
    if (Date.now() - start > 60000) return;   // the rest next time
    var r = rows[f.getId()];
    if (r && r.party) {
      f.setName(r.d.file_name); try { f.setDescription('DigiTrans · ' + DOC_KIND_LABEL_[r.d.doc_kind] + (r.d.doc_no ? ' · ' + r.d.doc_no : '')); } catch (e) { /* not essential */ }
      f.moveTo(dtPartyFolder_(r.party.name)); n++;
    } else if (!r && Date.now() - f.getDateCreated().getTime() > 86400000) { f.setTrashed(true); n++; }   // its reference ended long before
  });
  return n;
}

/** The party's billing address on one line, as entered, to compare with its documents. */
function dtPartyAddrLine_(partyId) {
  var a = dtBillAddr_(partyId); if (!a) return '';
  var st = a.state_code ? Store.find('mdm.gst_state', function (s) { return String(s.code) === String(a.state_code); })[0] : null;
  return [a.address_line1, a.address_line2, a.city, a.district, st ? st.name : a.region, a.pin_code].filter(Boolean).join(', ');
}

/** Accounts' list: parties waiting to be verified, with their documents. */
function apiPartiesUnverified_(p, user) {
  var names = dtNames_(), on = dtDocsRequiredOn_(user);
  return { canRetrieve: user.can('mdm.party.documents'), mandatory: on,
    parties: Store.find('mdm.party', function (x) { return x.company_id === user.companyId && x.verification !== 'verified' && x.status === 'active' && !x.merged_into_party_id; })
      .sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); }).map(function (x) {
        return { id: x.id, version: x.version, name: x.name, gstin: x.gstin || '', pan: dtPartyPanOut_(x, user), customer: dtBool_(x.is_customer), vendor: dtBool_(x.is_vendor),
          by: names[x.created_by] || '', at: x.created_at, mine: x.created_by === user.id, changed: dtChangedByMe_(x, 'details_changed_by', user), documents: dtDocsOut_(x.id, user), waivers: dtWaiversOut_(x.id), missing: on ? dtDocsMissing_(x) : [],
          // Drop 17.3: the checklist, the bank accounts in full, sent back
          legal: dtPartyLegal_(x), partyType: x.party_type, address: dtPartyAddrLine_(x.id), returned: x.verification === 'returned', returnedReason: x.returned_reason || '',
          items: typeof dtVerifyItems_ === 'function' ? dtVerifyItems_(x) : null, banks: typeof dtBanksOut_ === 'function' ? dtBanksOut_(x.id, user) : [], history: typeof dtVerifyHistory_ === 'function' ? dtVerifyHistory_(x.id) : [] };
      }), checklist: typeof dtPvOn_ === 'function' && Config.has('mdm.party_verification') && dtPvOn_(user, 'parties.verify_checklist') };
}
