/**
 * Drop 17.3 (design work/drop17/party-check-design.md). Cross-checks on parties.
 *  - At entry (dtIdChecks_, dtDocNoCheck_): the GSTIN's check character, the PAN's holder letter against the party type, the PAN inside the GSTIN,
 *    the number on the GST certificate, PAN card and cancelled cheque against what was entered. Setting parties.strict_ids (hidden; the older tests switch it off).
 *  - Bank accounts of a party (mdm.party_bank_account): dtBanksIn_, dtBanksWrite_, dtBanksOut_; the account number is sealed and typed twice.
 *  - Reading the files (dtDocRead_): Drive's own conversion to a Google Doc reads photos and PDFs (typed or scanned); only what was found is kept
 *    (read_found), never the whole text. Read after the save within a few seconds (dtDocReadNow_), the rest by jobDispatcher (dtDocReadJob_).
 *    A clear difference is a note to the person entering; reading never refuses. Setting parties.read_documents.
 *  - Accounts' checklist (dtVerifyItems_, dtVerifyCheck_) and Send back (parties.sendBack); each outcome is a row of mdm.party_verification.
 *    Setting parties.verify_checklist (hidden).
 */
var VERIFY_ACTIONS = {
  'parties.sendBack': { fn: function (p, u) { return apiPartySendBack_(p, u); }, p: 'mdm.party.verify' },
  'parties.readDocs': { fn: function (p, u) { return apiPartyReadDocs_(p, u); }, any: ['mdm.party.verify', 'mdm.party.create', 'mdm.party.edit', 'mdm.customer.create', 'mdm.vendor.create'] },
  // Drop 17.5: one Verify tile, each person sees what they may check; payment terms Accounts adds
  'verify.list': { fn: function (p, u) { return apiVerifyList_(p, u); }, any: ['mdm.party.verify', 'mdm.item.tax.edit', 'mdm.employee.bank_verify', 'hr.tax_declaration.verify'] },
  'terms.add': { fn: function (p, u) { return apiTermAdd_(p, u); }, p: 'mdm.payment_term.create' }
};

function dtPvOn_(user, key) { return String(Config.setting(user.companyId, key, 'yes')) !== 'no'; }
function dtNote_(msg) { if (typeof DT_NOTES_ !== 'undefined' && DT_NOTES_) DT_NOTES_.push(msg); }

/* ---------------------------------------------------------------- numbers */
var B36_ = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** The GSTIN's 15th character worked out from the first 14. */
function dtGstinCheck_(g) {
  var s = 0;
  for (var i = 0; i < 14; i++) { var p = B36_.indexOf(g.charAt(i)) * (i % 2 ? 2 : 1); s += Math.floor(p / 36) + p % 36; }
  return B36_.charAt((36 - s % 36) % 36);
}
/** The 4th letter of a PAN tells who holds it; the party types it may go with. */
var PAN_HOLDER_ = { P: 'person', C: 'company', H: 'Hindu undivided family', F: 'firm', E: 'limited liability partnership', A: 'association of persons', B: 'body of individuals', G: 'government', J: 'artificial juridical person', L: 'local authority', T: 'trust', K: 'krish (agricultural) entity' };
var PAN_TYPES_ = { individual: 'P', proprietorship: 'P', partnership: 'F', llp: 'EF', company: 'C', nbfc: 'C', government: 'GLA', trust_society: 'TAJ', bank: 'CAJG' };
function dtPanTypeOk_(pan, type) { return !PAN_TYPES_[type] || PAN_TYPES_[type].indexOf(pan.charAt(3)) >= 0; }
var IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

/** Entry checks on the identity: {gst, pan, panTyped, type}. Pushes to errs. */
function dtIdChecks_(user, x, errs) {
  if (!dtPvOn_(user, 'parties.strict_ids')) return;
  if (x.gst && GSTIN_RE.test(x.gst) && dtGstinCheck_(x.gst) !== x.gst.charAt(14))
    errs.push({ field: 'gstin', message: 'This GST number is not valid: its last character should be ' + dtGstinCheck_(x.gst) + ' for the first 14. Check each digit against the GST certificate' });
  if (x.gst && x.panTyped && PAN_RE.test(x.panTyped) && GSTIN_RE.test(x.gst) && x.gst.substr(2, 10) !== x.panTyped)
    errs.push({ field: 'pan', message: 'The GST number carries the PAN ' + x.gst.substr(2, 10) + ', not this PAN' });
  if (x.pan && PAN_RE.test(x.pan) && !dtPanTypeOk_(x.pan, x.type))
    errs.push({ field: 'party_type', message: 'The PAN\'s 4th letter (' + x.pan.charAt(3) + ') is for a ' + (PAN_HOLDER_[x.pan.charAt(3)] || 'different kind of holder') + ': pick the party type that fits, or check the PAN' });
}
function dtMaskNo_(v) { v = String(v || ''); return v.length > 4 ? '******' + v.slice(-4) : v; }
function dtDigits_(v) { return String(v || '').replace(/[^0-9]/g, ''); }

/**
 * The number on each document against the party: {gst, pan, bankNo}. A blank number is filled in; the PAN and the account
 * are kept masked on the document (they are sealed on the party). Refuses a different number while parties.strict_ids is on.
 */
function dtDocNoCheck_(user, docs, ids, errs) {
  var strict = dtPvOn_(user, 'parties.strict_ids');
  docs.forEach(function (d) {
    var no = String(d.doc_no || '').toUpperCase().replace(/\s+/g, ''), field = 'doc_' + d.kind;
    if (d.kind === 'gst_certificate' && ids.gst) {
      if (!no) d.doc_no = ids.gst; else if (strict && no !== ids.gst) errs.push({ field: field, message: 'The number on the GST certificate must be the GST number entered (' + ids.gst + ')' });
    } else if (d.kind === 'pan_card' && ids.pan) {
      if (no && no.indexOf('******') !== 0 && strict && no !== ids.pan) errs.push({ field: field, message: 'The number on the PAN card must be the PAN entered (ending ' + ids.pan.slice(-4) + ')' });
      d.doc_no = dtMaskNo_(ids.pan);
    } else if (d.kind === 'cancelled_cheque' && ids.bankNo) {
      if (no && no.indexOf('******') !== 0 && strict && dtDigits_(no) !== ids.bankNo) errs.push({ field: field, message: 'The account number on the cheque must be the main bank account entered (ending ' + ids.bankNo.slice(-4) + ')' });
      d.doc_no = dtMaskNo_(ids.bankNo);
    }
  });
}
/** The party's PAN for the screen: in full for people who verify parties, masked for everyone else. */
function dtPartyPanOut_(pt, user) {
  if (pt.pan && user.can('mdm.party.verify')) return String(Crypto.dec(pt.pan)).toUpperCase();
  return pt.pan_last4 ? '******' + pt.pan_last4 : '';
}
/** A document's number, kept masked for a PAN card or a cheque: in full for people who verify, when it is the party's own PAN or bank account. */
function dtDocNoOut_(d, pt, user) {
  var no = String(d.doc_no || ''); if (no.indexOf('******') !== 0 || !user.can('mdm.party.verify')) return no;
  var full = d.doc_kind === 'pan_card' && pt.pan ? [String(Crypto.dec(pt.pan)).toUpperCase()] : d.doc_kind === 'cancelled_cheque' ? dtBanks_(pt.id).map(function (b) { return dtDigits_(Crypto.dec(b.account_no)); }) : [];
  return full.filter(function (v) { return dtMaskNo_(v) === no; })[0] || no;
}
/** The party's numbers in clear, for the checks: {gst, pan, bankNo, ifsc, legal}. */
function dtPartyIds_(pt) {
  var main = dtBankMain_(pt.id);
  return { gst: pt.gstin || '', pan: pt.pan ? String(Crypto.dec(pt.pan)).toUpperCase() : '', bankNo: main ? dtDigits_(Crypto.dec(main.account_no)) : '', ifsc: main ? main.ifsc || '' : '', legal: dtPartyLegal_(pt) };
}

/* ---------------------------------------------------------------- bank accounts */
function dtBanks_(partyId) { return Config.has('mdm.party_bank_account') ? Store.find('mdm.party_bank_account', function (b) { return b.party_id === partyId && b.status === 'active'; }) : []; }
function dtBankMain_(partyId) { var all = dtBanks_(partyId); return all.filter(function (b) { return dtBool_(b.is_primary); })[0] || all[0] || null; }
/** Bank accounts sent from the form: [{id, holder_name, account_no, account_no_confirm, ifsc, bank_name, branch_name, is_primary, remove}]. Unchanged numbers come back masked. */
function dtBanksIn_(list, errs, india) {
  var out = dtList_(list, 'banks').filter(function (b) { return b && (b.id || String(b.account_no || '').trim()); }).map(function (b, i) {
    var f = 'bank' + i, o = { id: b.id || '', version: b.version, remove: !!b.remove, holder_name: String(b.holder_name || '').trim(), ifsc: String(b.ifsc || '').toUpperCase().replace(/\s+/g, ''),
      bank_name: String(b.bank_name || '').trim(), branch_name: String(b.branch_name || '').trim(), is_primary: !!b.is_primary, account_no: null };
    if (o.remove) return o;
    var raw = String(b.account_no || '').trim();
    if (!(o.id && (!raw || raw.indexOf('******') === 0))) {
      var acc = raw.replace(/[\s-]/g, '');
      if (!/^\d{6,18}$/.test(acc) && india) errs.push({ field: f + '_account', message: 'An account number is 6 to 18 digits' });
      else if (!/^[A-Z0-9]{4,34}$/i.test(acc)) errs.push({ field: f + '_account', message: 'Check the account number' });
      else if (String(b.account_no_confirm || '').replace(/[\s-]/g, '') !== acc) errs.push({ field: f + '_again', message: 'The two account numbers are not the same' });
      o.account_no = acc.toUpperCase();
    }
    if (!o.holder_name) errs.push({ field: f + '_holder', message: 'msg.required' });
    if (india && !IFSC_RE.test(o.ifsc)) errs.push({ field: f + '_ifsc', message: 'IFSC looks like SBIN0001234 (4 letters, 0, then 6 letters or digits)' });
    return o;
  });
  var live = out.filter(function (b) { return !b.remove; });
  if (live.length && !live.some(function (b) { return b.is_primary; })) live[0].is_primary = true;
  var seen = false; live.forEach(function (b) { if (b.is_primary) { if (seen) b.is_primary = false; seen = true; } });
  return out;
}
/** Write the accounts; true when an account or its number, IFSC or main mark changed (a verified party goes back to verification). */
function dtBanksWrite_(tx, user, partyId, banks) {
  var changed = false;
  banks.forEach(function (b) {
    var old = b.id ? Store.get('mdm.party_bank_account', b.id) : null;
    if (b.id && (!old || old.party_id !== partyId)) throw new DtError('not_found', 'Not found');
    if (b.remove) { if (old) { tx.update('mdm.party_bank_account', old.id, { status: 'closed' }); changed = true; } return; }
    var row = { holder_name: b.holder_name, ifsc: b.ifsc, bank_name: b.bank_name, branch_name: b.branch_name, is_primary: b.is_primary };
    if (b.account_no) { row.account_no = Crypto.enc(b.account_no); row.account_no_last4 = b.account_no.slice(-4); row.account_hash = dtKeyHash_(b.account_no); }
    if (old) {
      if (b.account_no && old.account_hash !== row.account_hash || old.ifsc !== b.ifsc || dtBool_(old.is_primary) !== b.is_primary) changed = true;
      tx.update('mdm.party_bank_account', old.id, row, b.version);
    } else { row.party_id = partyId; row.status = 'active'; tx.insert('mdm.party_bank_account', row); changed = true; }
    if (b.account_no) {
      var other = Store.find('mdm.party_bank_account', function (x) { return x.account_hash === row.account_hash && x.party_id !== partyId && x.status === 'active'; })[0];
      if (other) { var op = Store.get('mdm.party', other.party_id); dtNote_('The same bank account (ending ' + row.account_no_last4 + ') is on ' + (op ? op.name : 'another party') + '. Check it is right.'); }
    }
  });
  if (changed) tx.log('mdm.party', partyId, 'update', 'Bank accounts changed');
  return changed;
}
/** Accounts for the screen; full numbers only for those who verify parties. */
function dtBanksOut_(partyId, user) {
  var full = user.can('mdm.party.verify');
  return dtBanks_(partyId).map(function (b) {
    return { id: b.id, version: b.version, holder_name: b.holder_name, account_no: full ? Crypto.dec(b.account_no) : '******' + (b.account_no_last4 || ''), last4: b.account_no_last4 || '', ifsc: b.ifsc || '',
      bank_name: b.bank_name || '', branch_name: b.branch_name || '', is_primary: dtBool_(b.is_primary) };
  });
}

/* ---------------------------------------------------------------- files */
function dtFileHash_(bytes) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
/** Other parties with the same file filed. */
function dtSameFile_(doc) {
  if (!doc.file_hash) return [];
  var seen = {};
  return Store.find('mdm.party_document', function (d) { return d.file_hash === doc.file_hash && d.party_id !== doc.party_id && d.status === 'active'; })
    .map(function (d) { var p = Store.get('mdm.party', d.party_id); return p && !seen[p.id] && (seen[p.id] = true) ? p.name : null; }).filter(Boolean);
}

/** The text of a file, read by Drive's own conversion (photos and PDFs). Throws when it cannot. */
function dtDocRead_(fileId) {
  if (typeof Drive === 'undefined' || !Drive.Files) throw new Error('The Drive service is not switched on for the script');
  var blob = DriveApp.getFileById(fileId).getBlob();
  var made = Drive.Files.create({ name: 'DigiTrans reading ' + fileId, mimeType: 'application/vnd.google-apps.document' }, blob, { ocrLanguage: 'en', fields: 'id' });
  try { return String(DocumentApp.openById(made.id).getBody().getText() || ''); }
  finally { try { DriveApp.getFileById(made.id).setTrashed(true); } catch (e) { /* binned already */ } }
}
var NAME_STOP_ = { MS: 1, M: 1, S: 1, THE: 1, AND: 1, PVT: 1, PRIVATE: 1, LTD: 1, LIMITED: 1, LLP: 1, CO: 1, COMPANY: 1, OF: 1 };
function dtNameWords_(s) { return String(s || '').toUpperCase().split(/[^A-Z0-9]+/).filter(function (w) { return w.length > 1 && !NAME_STOP_[w]; }); }
function dtUniq_(a) { var s = {}; return a.filter(function (x) { return !s[x] && (s[x] = true); }); }
/**
 * What the text shows for this document against the party (ids from dtPartyIds_): {number, ifsc, name, date}, each {state, found}.
 * state match / differs / not_found. PANs and account numbers found are kept masked.
 */
function dtDocReadMatch_(doc, ids, text) {
  var T = String(text || '').toUpperCase(), compact = T.replace(/[^A-Z0-9]/g, ''), words = {}, out = {};
  T.split(/[^A-Z0-9]+/).forEach(function (w) { words[w] = true; });
  var pick = function (re) { return dtUniq_(T.replace(/[ ]+(?=\d)/g, '').match(re) || []); };
  var judge = function (want, found, mask) {
    if (!want) return null;
    var hit = compact.indexOf(want) >= 0;
    var o = { state: hit ? 'match' : (found.length ? 'differs' : 'not_found'), found: found.slice(0, 3).map(function (v) { return mask ? dtMaskNo_(v) : v; }) };
    if (mask && o.state === 'differs') o.sealed = Crypto.enc(JSON.stringify(found.slice(0, 3)));   // in full for people who verify (dtDocReadOut_)
    return o;
  };
  if (doc.doc_kind === 'gst_certificate') out.number = judge(ids.gst, pick(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g));
  if (doc.doc_kind === 'pan_card') out.number = judge(ids.pan, pick(/\b[A-Z]{5}\d{4}[A-Z]\b/g), true);
  if (doc.doc_kind === 'cancelled_cheque') {
    if (ids.bankNo) out.number = { state: compact.indexOf(ids.bankNo) >= 0 ? 'match' : 'not_found', found: [] };   // a cheque carries other long numbers: never "differs"
    out.ifsc = judge(ids.ifsc, pick(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g));
  }
  var nw = dtNameWords_(ids.legal);
  if (nw.length) out.name = { state: nw.every(function (w) { return words[w] || compact.indexOf(w) >= 0; }) ? 'match' : 'not_found', found: [] };
  if (dtBool_(doc.expires) && doc.expires_on) {
    var d = dtDay_(doc.expires_on), z = function (n) { return ('0' + n).slice(-2); }, dd = z(d.getDate()), mm = z(d.getMonth() + 1), y = String(d.getFullYear());
    var mon = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()];
    var forms = [dd + '/' + mm + '/' + y, dd + '-' + mm + '-' + y, dd + '.' + mm + '.' + y, y + '-' + mm + '-' + dd, d.getDate() + ' ' + mon, dd + ' ' + mon, dd + '-' + mon + '-' + y];
    out.date = { state: forms.some(function (f) { return T.indexOf(f) >= 0; }) && T.indexOf(y) >= 0 ? 'match' : 'not_found', found: [] };
  }
  Object.keys(out).forEach(function (k) { if (!out[k]) delete out[k]; });
  return out;
}
var READ_TRIES_ = 3;
var READ_WHAT_ = { number: { gst_certificate: 'GST number', pan_card: 'PAN', cancelled_cheque: 'account number' }, ifsc: 'IFSC' };
/**
 * Read the waiting documents with these ids (or all waiting ones of the company), within budgetMs. Each read is saved; a clear
 * difference becomes a note. Returns the number read.
 */
function dtDocReadNow_(user, ids, budgetMs) {
  if (!Config.has('mdm.party_bank_account') || !dtPvOn_(user, 'parties.read_documents')) return 0;
  var start = Date.now(), want = ids ? {} : null; (ids || []).forEach(function (i) { want[i] = true; });
  var docs = Store.find('mdm.party_document', function (d) { return d.status === 'active' && d.file_ref && d.read_status === 'pending' && (!want || want[d.id]); });
  var done = [];
  docs.forEach(function (d) {
    if (Date.now() - start > budgetMs) return;
    var pt = Store.get('mdm.party', d.party_id); if (!pt) return;
    var ch;
    try { ch = { read_status: 'read', read_at: new Date(), read_found: JSON.stringify(dtDocReadMatch_(d, dtPartyIds_(pt), dtDocRead_(d.file_ref))) }; }
    catch (e) { var n = dtNum_(d.read_tries) + 1; ch = { read_tries: n, read_status: n >= READ_TRIES_ ? 'unreadable' : 'pending', read_at: new Date() }; }
    done.push({ d: d, pt: pt, ch: ch });
  });
  if (!done.length) return 0;
  Tx.run('party_doc_read', user, function (tx) { done.forEach(function (x) { tx.update('mdm.party_document', x.d.id, x.ch); }); });
  done.forEach(function (x) {
    if (x.ch.read_status !== 'read' || !want) return;
    var f = JSON.parse(x.ch.read_found), label = DOC_KIND_LABEL_[x.d.doc_kind];
    ['number', 'ifsc'].forEach(function (k) {
      if (f[k] && f[k].state === 'differs') dtNote_(x.pt.name + ': the ' + label + ' shows ' + f[k].found.join(', ') + ', not the ' + (k === 'ifsc' ? READ_WHAT_.ifsc : READ_WHAT_.number[x.d.doc_kind]) + ' entered. Check the file and what was typed.');
    });
  });
  return done.length;
}
/** jobDispatcher: documents still waiting to be read, once per company; and the files picked before a save go to their folders. */
function dtDocReadJob_(user) { var t = Date.now(), n = dtDocReadNow_(user, null, 4 * 60000); if (typeof dtDocsTidy_ === 'function' && Date.now() - t < 180000) dtDocsTidy_(); return n; }
/** Read a party's waiting documents now (the Read again button). */
function apiPartyReadDocs_(p, user) {
  var pt = Store.get('mdm.party', p.partyId); if (!pt) throw new DtError('not_found', 'Not found');
  var ids = Store.find('mdm.party_document', function (d) { return d.party_id === pt.id && d.status === 'active' && d.file_ref && d.read_status !== 'read'; }).map(function (d) { return d.id; });
  if (ids.length) Tx.run('party_doc_reread', user, function (tx) { ids.forEach(function (i) { tx.update('mdm.party_document', i, { read_status: 'pending', read_tries: 0 }); }); });
  dtDocReadNow_(user, ids, 20000);
  return apiPartyDocs_({ partyId: pt.id }, user);
}
/** The read result of a document for the screen. */
function dtDocReadOut_(d, user) {
  var f = null; if (d.read_found) { try { f = typeof d.read_found === 'string' ? JSON.parse(d.read_found) : d.read_found; } catch (e) { f = null; } }
  if (f) Object.keys(f).forEach(function (k) {
    var x = f[k]; if (!x || !x.sealed) return;
    if (user && user.can('mdm.party.verify')) x.found = JSON.parse(Crypto.dec(x.sealed));
    delete x.sealed;
  });
  return { status: d.read_status || '', found: f, sameAs: dtSameFile_(d) };
}

/* ---------------------------------------------------------------- Accounts' checklist */
/** The checks Accounts ticks: {party: ['details'], documents: [{id, items}]}. */
function dtVerifyItems_(pt) {
  var docs = Store.find('mdm.party_document', function (d) { return d.party_id === pt.id && d.status === 'active' && d.file_ref; });
  return { party: ['details'], documents: docs.map(function (d) {
    var it = ['name', 'genuine'];
    if (['gst_certificate', 'pan_card', 'cancelled_cheque'].indexOf(d.doc_kind) >= 0) it.push('number');
    if (dtBool_(d.expires)) it.push('valid');
    if (d.doc_kind === 'gst_certificate') it.push('portal');
    if (d.doc_kind === 'cancelled_cheque') it.push('bank');
    return { id: d.id, kind: d.doc_kind, items: it };
  }) };
}
/** Refuse a verification whose checks are not all ticked; returns what to record. checks: {party: [...], documents: {id: [...]}}. */
function dtVerifyCheck_(user, pt, checks) {
  if (!dtPvOn_(user, 'parties.verify_checklist') || !Config.has('mdm.party_verification')) return null;
  if (pt.verification === 'returned') throw new DtError('invalid', 'invalid', [{ field: 'checks', message: 'This party was sent back for correction: it can be verified once it has been corrected and saved again' }]);
  var need = dtVerifyItems_(pt), c = checks || {}, got = c.documents || {}, miss = [];
  need.party.forEach(function (k) { if ((c.party || []).indexOf(k) < 0) miss.push('the party: ' + k); });
  need.documents.forEach(function (d) { d.items.forEach(function (k) { if ((got[d.id] || []).indexOf(k) < 0) miss.push(DOC_KIND_LABEL_[d.kind] + ': ' + k); }); });
  var errs = [];
  if (miss.length) errs.push({ field: 'checks', message: 'Tick every check to verify (' + miss.length + ' left)', missing: miss });
  if (need.documents.some(function (d) { return d.kind === 'cancelled_cheque'; }) && !dtBankMain_(pt.id)) errs.push({ field: 'banks', message: 'Enter the bank account shown on the cheque before verifying' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var rec = { party: need.party, documents: {} }; need.documents.forEach(function (d) { rec.documents[d.id] = d.items; });
  return rec;
}
/** Send a party back to the person who entered it: {id, version, reason, checks}. */
function apiPartySendBack_(p, user) {
  var pt = Store.get('mdm.party', p.id); if (!pt) throw new DtError('not_found', 'Not found');
  if (pt.created_by === user.id) throw new DtError('sod', 'Someone other than the person who created this party checks it');
  if (pt.verification === 'verified') throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'This party is verified already' }]);
  var reason = String(p.reason || '').trim();
  if (reason.length < 5) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say what needs correcting' }]);
  Tx.run('party_send_back', user, function (tx) {
    tx.update('mdm.party', pt.id, { verification: 'returned', returned_reason: reason.slice(0, 500) }, p.version);
    tx.insert('mdm.party_verification', { party_id: pt.id, outcome: 'sent_back', checks: JSON.stringify(p.checks || {}), note: reason.slice(0, 500) });
    tx.log('mdm.party', pt.id, 'update', 'Sent back for correction: ' + reason);
    var to = {}; [pt.created_by, pt.updated_by].forEach(function (u) { if (u && u !== user.id) to[u] = true; });
    // when none of them can correct it (they left, or it came from the registration page), those who keep the parties are told
    var company = Store.get('mdm.company', user.companyId), able = Object.keys(to).some(function (id) {
      var u = Store.get('mdm.user', id); if (!u || u.status !== 'active') return false;
      var c = Auth.context(u, company, ''); return c.can('mdm.party.edit') || (id === pt.created_by && c.can('mdm.party.create'));
    });
    if (!able) dtUsersWith_(user, 'mdm.party.edit').forEach(function (u) { if (u.id !== user.id) to[u.id] = true; });
    Object.keys(to).forEach(function (u) { dtNotify_(tx, u, 'Party sent back by ' + user.name + ': ' + pt.name + ' · ' + reason, 'verify_parties|mdm.party|' + pt.id); });
  });
  return apiPartyGet_({ id: pt.id, noLookups: true }, user);
}
/** A sent-back party that is saved again goes back to Accounts. Call inside the save's transaction. */
function dtPartyResubmit_(tx, user, pt) {
  if (!pt || pt.verification !== 'returned') return;
  tx.update('mdm.party', pt.id, { verification: 'unverified', returned_reason: '' });
  dtUsersWith_(user, 'mdm.party.verify').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Corrected party to verify: ' + pt.name + ' (by ' + user.name + ')', 'verify_parties|mdm.party|' + pt.id); });
}
/** The last outcomes, newest first. */
function dtVerifyHistory_(partyId) {
  if (!Config.has('mdm.party_verification')) return [];
  var names = dtNames_();
  return Store.find('mdm.party_verification', function (v) { return v.party_id === partyId; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }).slice(0, 5)
    .map(function (v) { return { outcome: v.outcome, by: names[v.created_by] || '', at: v.created_at, note: v.note || '' }; });
}

/* ---------------------------------------------------------------- Drop 17.5: one Verify tile */
var VERIFY_RIGHTS_ = ['mdm.party.verify', 'mdm.item.tax.edit', 'mdm.employee.bank_verify', 'hr.tax_declaration.verify'];
function dtMayVerify_(user) { return VERIFY_RIGHTS_.some(function (r) { return user.can(r); }); }
/**
 * Everything waiting for this person to check, by heading; a heading appears only for those who may check it:
 * parties (mdm.party.verify), item tax and HSN/SAC rates (mdm.item.tax.edit), employee bank details (mdm.employee.bank_verify),
 * tax declarations (hr.tax_declaration.verify). Every check is made by the action of its own screen, which records who checked and when.
 */
function apiVerifyList_(p, user) {
  var names = dtNames_(), out = {};
  if (user.can('mdm.party.verify')) out.parties = apiPartiesUnverified_({}, user);
  if (user.can('mdm.item.tax.edit')) {
    var tax = {}; Store.all('mdm.tax_code').forEach(function (t) { tax[t.id] = t; });
    var items = Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status !== 'inactive'; });
    out.items = items.filter(function (i) { return i.tax_status !== 'verified'; }).map(function (i) {
      var t = tax[i.tax_code_id];
      return { id: i.id, version: i.version, code: i.code, name: i.name, hsn: i.hsn_sac || '', gst: t ? dtNum_(t.gst_rate) : null, taxName: t ? t.name : '', ended: !!(t && t.valid_to && dtDay_(t.valid_to) < dtDay_()),
        by: names[i.updated_by || i.created_by] || '', at: i.updated_at || i.created_at, mine: i.created_by === user.id, changed: dtChangedByMe_(i, 'tax_changed_by', user) };
    });
    var uses = {}; items.forEach(function (i) { if (i.hsn_sac) uses[i.hsn_sac] = (uses[i.hsn_sac] || 0) + 1; });
    out.hsn = Store.find('mdm.hsn_sac', function (h) { return h.rate_status !== 'verified'; }).map(function (h) {
      var t = tax[h.tax_code_id]; return { id: h.id, code: h.code, description: h.description || '', gst: t ? dtNum_(t.gst_rate) : null, items: uses[h.code] || 0 };
    });
  }
  if (user.can('mdm.employee.bank_verify')) out.banks = Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.bank_last4 && !e.bank_verified_by && e.status !== 'exited'; })
    .map(function (e) { return { id: e.id, version: e.version, code: e.employee_code, name: dtEmpName_(e), last4: e.bank_last4, ifsc: e.bank_ifsc || '', by: names[e.updated_by] || '', at: e.updated_at }; });
  if (user.can('hr.tax_declaration.verify') && Config.has('hr.tax_declaration')) out.tax = apiPayTaxList_({}, user).filter(function (t) { return t.status === 'submitted'; });
  return out;
}
/** Tell those who check item tax that an item's tax waits for them (new item, or its tax changed). */
function dtItemTaxNotice_(tx, user, item, isNew) {
  dtUsersWith_(user, 'mdm.item.tax.edit').forEach(function (u) {
    if (u.id !== user.id) dtNotify_(tx, u.id, (isNew ? 'New item' : 'Tax changed') + ', tax to check: ' + item.name + ' (by ' + user.name + ')', 'verify_parties|mdm.item|' + item.id);
  });
}

/* ---------------------------------------------------------------- Drop 17.5: payment terms Accounts adds */
/** terms.add {days, basis}: a payment term of any number of days; the same days and basis once only. */
function apiTermAdd_(p, user) {
  var days = Number(p.days), basis = ['invoice_date', 'month_end'].indexOf(p.basis) >= 0 ? p.basis : 'invoice_date';
  if (!(days >= 0 && days <= 365 && Math.floor(days) === days)) throw new DtError('invalid', 'invalid', [{ field: 'days', message: 'Enter a whole number of days from 0 to 365' }]);
  var same = Store.find('mdm.payment_term', function (t) { return t.company_id === user.companyId && Number(t.days) === days && (t.basis || 'invoice_date') === basis; })[0];
  if (same) return { id: same.id, name: same.name, days: days, existed: true, terms: dtTermsOut_(user) };
  var name = days === 0 ? 'Immediate' : days + ' days' + (basis === 'month_end' ? ' from month end' : '');
  var row;
  Tx.run('payment_term_add', user, function (tx) { row = tx.insert('mdm.payment_term', { name: name, days: days, basis: basis, early_payment_discount_pct: '', msme_capped: true }); });
  return { id: row.id, name: name, days: days, terms: dtTermsOut_(user) };
}
function dtTermsOut_(user) {
  return Store.find('mdm.payment_term', function (t) { return t.company_id === user.companyId; }).sort(function (a, b) { return Number(a.days) - Number(b.days); }).map(function (t) { return { id: t.id, name: t.name }; });
}

/* ---------------------------------------------------------------- Drop 17.5: party files: PDF or JPEG, no file twice, read before saving */
var PARTY_MIMES_ = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg' };
/**
 * Before files are filed: the same file twice in one save, or a file this party already has under another document, is refused;
 * a GST certificate, PAN card or cheque whose text clearly shows another number than the party's is refused (read through Drive);
 * what was read is kept on the document so it is not read again. ids: dtPartyIds_ shape. Pushes to errs.
 */
function dtDocsGuard_(user, partyId, docs, ids, errs) {
  var seen = {};
  docs.forEach(function (d) {
    var field = 'doc_' + d.kind, title = (d.dx && d.dx.label) || DOC_KIND_LABEL_[d.kind];
    if (!d.hash) return;
    if (seen[d.hash]) { errs.push({ field: field, message: 'This is the same file as the ' + seen[d.hash] + ': attach the right file for each document' }); return; }
    seen[d.hash] = title;
    if (partyId) {
      var had = Store.find('mdm.party_document', function (x) { return x.party_id === partyId && x.status === 'active' && x.file_hash === d.hash; })[0];
      if (had && !(had.doc_kind === d.kind && String(had.label || '').toLowerCase() === String((d.dx && d.dx.label) || '').toLowerCase()))
        errs.push({ field: field, message: 'This file is already filed with this party as the ' + (had.label || DOC_KIND_LABEL_[had.doc_kind]) + ': attach the right file' });
    }
  });
  if (errs.length || !dtPvOn_(user, 'parties.read_documents') || !Config.has('mdm.party_bank_account')) return;
  docs.forEach(function (d) {
    var text;
    if (d.up) { if (d.up.text === null) return; text = Crypto.dec(d.up.text); }   // read when it was picked
    else { if (!DOC_READ_FIRST_[d.kind]) return; try { text = dtDocReadBlob_(Utilities.newBlob(d.bytes, d.mime, 'reading.' + d.ext)); } catch (e) { return; } }   // not read now: read later, never refused for that
    var f = dtDocReadMatch_({ doc_kind: d.kind, expires: d.dx && d.dx.expires, expires_on: d.dx && d.dx.expires_on }, ids, text);
    d.readFound = f;
    var wrong = dtDocWrong_(d.kind, f);
    if (wrong) errs.push({ field: 'doc_' + d.kind, message: wrong });
  });
}
var DOC_READ_FIRST_ = { gst_certificate: 'GST number', pan_card: 'PAN', cancelled_cheque: 'IFSC' };
/** Why a file read (dtDocReadMatch_) is not this party's, or ''. */
function dtDocWrong_(kind, f) {
  var bad = ['number', 'ifsc'].filter(function (k) { return f[k] && f[k].state === 'differs'; })[0];
  return bad ? 'This file shows ' + f[bad].found.join(', ') + ', not the ' + (bad === 'ifsc' ? 'IFSC' : DOC_READ_FIRST_[kind]) + ' entered: it looks like another party\'s ' + DOC_KIND_LABEL_[kind] + '. Attach the right file, or correct what was entered' : '';
}
/** The text of a file not yet filed. */
function dtDocReadBlob_(blob) {
  if (typeof Drive === 'undefined' || !Drive.Files) throw new Error('The Drive service is not switched on for the script');
  var made = Drive.Files.create({ name: 'DigiTrans reading', mimeType: 'application/vnd.google-apps.document' }, blob, { ocrLanguage: 'en', fields: 'id' });
  try { return String(DocumentApp.openById(made.id).getBody().getText() || ''); }
  finally { try { DriveApp.getFileById(made.id).setTrashed(true); } catch (e) { /* binned already */ } }
}
