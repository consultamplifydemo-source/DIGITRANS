/**
 * Drop 17.2 (design work/drop17/doc-expiry-design.md): party documents that expire.
 * A document can be marked as expiring with its last valid day (mdm.party_document.expires, expires_on). From the next day it has
 * expired until a newer file of the same kind (and, for other documents, the same label) replaces it. Setting parties.expired_docs:
 *   block — new business with the party is refused (dtDocGate_) unless an exception is running;
 *   warn  — it goes through with a note; off — nothing.
 * New business = a new or confirmed sales order (not one made from a running agreement), a quotation, a POS sale, a new or submitted
 * purchase order, an RFQ invitation, a new rate contract. What is already agreed carries on.
 * Exceptions (mdm.party_doc_exception): anyone dealing with the party asks to carry on until a date with a reason; people holding
 * mdm.party.expiry_exception at a level named in parties.expiry_exception_levels decide in Approvals (EXPIRY_SOURCE_), never the asker.
 * Nightly (dtDocExpiryNightly_, job documents): a reminder parties.expiry_remind_days ahead and a notice on the day, to the party by
 * e-mail and to the staff who deal with it; exceptions past their day end.
 */
var DOC_EXPIRY_ACTIONS = {
  'parties.expiryAsk': { fn: function (p, u) { return apiDocExceptionAsk_(p, u); }, any: ['mdm.party.create', 'mdm.party.edit', 'mdm.customer.create', 'mdm.customer.edit', 'mdm.vendor.create', 'mdm.vendor.edit', 'sales.sales_order.create', 'sales.quotation.create', 'purchase.purchase_order.create', 'purchase.rfq.create'] },
  'parties.docExpiry': { fn: function (p, u) { return apiDocExpirySet_(p, u); }, any: ['mdm.party.create', 'mdm.party.edit', 'mdm.customer.create', 'mdm.customer.edit', 'mdm.vendor.create', 'mdm.vendor.edit', 'mdm.party.verify'] }
};
var DX_LEVELS_ = ['L1', 'L2', 'L3'];
var DT_NOTES_ = null;   // set to [] by api() for each call; warnings that do not stop a save go back to the screen as notes

function dtDxMode_(user) { var m = dtSetting_(user, 'parties.expired_docs', 'warn'); return ['block', 'warn', 'off'].indexOf(m) >= 0 ? m : 'warn'; }
function dtDxLevels_(user) { return dtSetting_(user, 'parties.expiry_exception_levels', 'L1,L2').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return DX_LEVELS_.indexOf(x) >= 0; }); }
/** May this person decide exceptions: the right, and a level named in the setting. */
function dtDxDecider_(user, ctx) { var c = ctx || user; return c.can('mdm.party.expiry_exception') && dtDxLevels_(user).indexOf(c.level) >= 0; }
function dtDxRemindDays_(user) { var n = parseInt(dtSetting_(user, 'parties.expiry_remind_days', '30'), 10); return isNaN(n) || n < 0 ? 30 : n; }

/** A document's name for people: its label, else its kind. */
function dtDocName_(d) { var s = String(d.label || DOC_KIND_LABEL_[d.doc_kind] || d.doc_kind || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
/** ok, soon (within the reminder days) or expired, on a day; '' for documents that do not expire. */
function dtDocState_(d, day, remind) {
  if (!dtBool_(d.expires) || !d.expires_on) return '';
  var on = dtDay_(d.expires_on);
  if (on < day) return 'expired';
  return on <= dtAddDays_(day, remind) ? 'soon' : 'ok';
}
/** The party's current documents that have expired before the day: [{id, kind, name, expiresOn}]. */
function dtDocExpired_(partyId, day) {
  day = day || dtDay_();
  return Store.find('mdm.party_document', function (d) { return d.party_id === partyId && d.status === 'active' && dtBool_(d.expires) && d.expires_on && dtDay_(d.expires_on) < day; })
    .map(function (d) { return { id: d.id, kind: d.doc_kind, name: dtDocName_(d), expiresOn: dtYmd_(d.expires_on) }; });
}
/** The party's exception that counts now (approved, through today), else one waiting, else null. */
function dtDocException_(partyId, day) {
  day = day || dtDay_();
  var rows = Store.find('mdm.party_doc_exception', function (x) { return x.party_id === partyId; });
  var run = rows.filter(function (x) { return x.status === 'approved' && dtDay_(x.until_on) >= day; })[0];
  var wait = rows.filter(function (x) { return x.status === 'waiting'; })[0];
  var x = run || wait; if (!x) return null;
  return { id: x.id, status: x.status, until: dtYmd_(x.until_on), reason: x.reason, by: dtUserName_(x.asked_by), decidedBy: x.decided_by ? dtUserName_(x.decided_by) : '', running: !!run };
}

/**
 * The check where new business with a party starts. what = a few words for the message, e.g. 'a new order'.
 * block: throws; warn: a note for the screen (DT_NOTES_); off, nothing expired or an exception running: nothing.
 */
function dtDocGate_(user, partyId, what, exempt) {
  if (!partyId || !Config.has('mdm.party_doc_exception')) return;
  var mode = dtDxMode_(user); if (mode === 'off') return;
  var exp = dtDocExpired_(partyId); if (!exp.length) return;
  var ex = dtDocException_(partyId); if (ex && ex.running) return;
  if (exempt && exempt()) return;   // Drop 19.93: asked only when a document has expired (it reads four tables)
  var pt = Store.get('mdm.party', partyId) || {};
  var list = exp.map(function (d) { return d.name + ' (valid until ' + dtFmt_(d.expiresOn) + ')'; }).join(', ');
  if (mode === 'warn') { if (typeof DT_NOTES_ !== 'undefined' && DT_NOTES_) DT_NOTES_.push(pt.name + ': expired ' + list + '. Ask the party for the renewed documents.'); return; }
  throw new DtError('invalid', 'invalid', [{ field: 'documents_expired', message: pt.name + ': ' + list + ' expired. New business with them (' + what + ') is stopped until the renewed documents are uploaded.',
    docExpired: { partyId: partyId, name: pt.name, docs: exp, waiting: !!(ex && ex.status === 'waiting') } }]);
}
/** Orders made from a running agreement, project or service job carry on. */
function dtOrderFromAgreement_(o) {
  var has = function (t) { return Config.has(t) && Store.find(t, function (x) { return x.sales_order_id === o.id; }).length > 0; };
  return has('sales.contract_bill') || has('ops.milestone') || has('ops.timesheet') || has('ops.service_job');
}

/** Ask to carry on: {partyId, until, reason}. */
function apiDocExceptionAsk_(p, user) {
  var pt = Store.get('mdm.party', p.partyId); if (!pt) throw new DtError('not_found', 'Not found');
  var until = p.until ? dtDay_(p.until) : null, reason = String(p.reason || '').trim(), errs = [], today = dtDay_();
  if (!until || until < today) errs.push({ field: 'until', message: 'Give a day from today on' });
  if (reason.length < 5) errs.push({ field: 'reason', message: 'Say why business should carry on' });
  var remind = dtDxRemindDays_(user);
  if (!Store.find('mdm.party_document', function (d) { return d.party_id === pt.id && d.status === 'active' && ['expired', 'soon'].indexOf(dtDocState_(d, today, remind)) >= 0; }).length)
    errs.push({ field: 'reason', message: 'No document of this party has expired or is about to' });
  if (Store.find('mdm.party_doc_exception', function (x) { return x.party_id === pt.id && x.status === 'waiting'; }).length) errs.push({ field: 'reason', message: 'A request to carry on is already waiting for a decision' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'document_expiry'; })[0];
  var out = {};
  Tx.run('party_doc_exception', user, function (tx) {
    var row = tx.insert('mdm.party_doc_exception', { party_id: pt.id, until_on: until, reason: reason.slice(0, 500), asked_by: user.id, status: 'waiting' });
    tx.log('mdm.party', pt.id, 'update', 'Asked to carry on until ' + dtYmd_(until) + ' although documents expired: ' + reason);
    var req = dtRaiseApprovalFor_(tx, user, tt, { table: 'mdm.party_doc_exception', id: row.id, no: pt.name, total: 0, hash: '', link: 'approvals' }, 0, '', 'D1', 'carry on until ' + dtFmt_(until) + ': ' + reason);
    out.to = req._names;
  });
  return { sentTo: out.to, docs: apiPartyDocs_({ partyId: pt.id }, user) };
}
/** Approvals: how an exception shows and what deciding it means. */
var EXPIRY_SOURCE_ = {
  link: 'parties',
  view: function (r, user) {
    var x = Store.get('mdm.party_doc_exception', r.source_id) || {}, pt = Store.get('mdm.party', x.party_id) || {};
    var docs = dtDocExpired_(pt.id, dtAddDays_(dtDay_(), 1)).map(function (d) { return d.name + ' · ' + dtFmt_(d.expiresOn); });
    return { icon: 'event_busy', order: { id: pt.id, no: pt.name, customer: pt.name || '', total: null, status: x.status }, reason: 'Carry on until ' + dtFmt_(x.until_on) + ': ' + (x.reason || '') + (docs.length ? ' · Expired: ' + docs.join(', ') : ''),
      lines: [], expiry: true, party: { id: pt.id, gstin: pt.gstin || '', customer: dtBool_(pt.is_customer), vendor: dtBool_(pt.is_vendor) } };
  },
  decide: function (tx, user, r, decision, comment, now) {
    var x = Store.get('mdm.party_doc_exception', r.source_id), pt = Store.get('mdm.party', x.party_id) || {};
    if (!dtDxDecider_(user)) throw new DtError('no_access', 'Exceptions for expired documents are decided at levels ' + dtDxLevels_(user).join(', ') + ' (Settings › general)');
    if (x.status !== 'waiting') { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: now }); return { status: x.status, no: pt.name }; }
    var ok = decision === 'approve';
    tx.update('wf.approval_request', r.id, { status: ok ? 'approved' : decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
    tx.update('mdm.party_doc_exception', x.id, { status: ok ? 'approved' : 'refused', decided_by: user.id, decided_at: now, note: comment || '' });
    tx.log('mdm.party', pt.id, ok ? 'approve' : 'reject', 'Carry on with expired documents ' + (ok ? 'allowed until ' + dtYmd_(x.until_on) : 'refused') + (comment ? ' · ' + comment : ''));
    if (x.asked_by !== user.id) dtNotify_(tx, x.asked_by, pt.name + ': ' + (ok ? 'business may carry on until ' + dtFmt_(x.until_on) + ' (' + user.name + ')' : 'carrying on was refused by ' + user.name + (comment ? ': ' + comment : '')), 'parties|mdm.party|' + pt.id);
    return { status: ok ? 'approved' : 'refused', no: pt.name };
  }
};

/** Mark an existing document as expiring (or not), with its last valid day; an other document's label. {id, expires, expires_on, label} */
function apiDocExpirySet_(p, user) {
  var d = Store.get('mdm.party_document', p.id); if (!d || d.status !== 'active') throw new DtError('not_found', 'Not found');
  var errs = [], ch = dtDocExpiryIn_(p, errs, d.doc_kind, true);
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var pt = Store.get('mdm.party', d.party_id), dated = !dtSameDetail_(dtBool_(d.expires), !!ch.expires) || (d.expires_on ? dtYmd_(d.expires_on) : '') !== (ch.expires_on ? dtYmd_(ch.expires_on) : '');
  Tx.run('party_document_expiry', user, function (tx) {
    if (dated) dtDetailsChanged_(tx, user, pt.id);
    if (ch.expires_on && (!d.expires_on || dtYmd_(d.expires_on) !== dtYmd_(ch.expires_on))) { ch.expiry_warned_on = ''; ch.expiry_told_on = ''; }
    tx.update('mdm.party_document', d.id, ch);
    tx.log('mdm.party', d.party_id, 'update', dtDocName_(Object.assign({}, d, ch)) + (ch.expires ? ': valid until ' + dtYmd_(ch.expires_on) : ': does not expire'));
  });
  return dtPartyDocsAfter_(pt, user);
}
/** Label and expiry sent from a screen → the columns. past = a day already gone is allowed (marking an old file). */
function dtDocExpiryIn_(d, errs, kind, past) {
  var out = {}, field = 'doc_' + kind;
  if (kind === 'other') {
    var label = String(d.label || '').trim();
    if (label.length < 2) errs.push({ field: 'label_' + kind, message: 'Say what the document is' }); else out.label = label.slice(0, 80);
  } else if (d.label !== undefined) out.label = '';
  var ex = d.expires === true || d.expires === 'true' || d.expires === 'yes';
  out.expires = ex;
  if (ex) {
    var on = d.expires_on ? dtDay_(d.expires_on) : null;
    if (!on || isNaN(on.getTime())) errs.push({ field: 'expires_on_' + kind, message: 'Give the last day it is valid' });
    else if (!past && on < dtDay_()) errs.push({ field: 'expires_on_' + kind, message: 'This document has already expired: upload the renewed one' });
    else out.expires_on = on;
  } else out.expires_on = '';
  return out;
}

/** Who deals with the party: Purchase for vendors, Sales for customers, Accounts for both. */
function dtDxStaff_(user, pt) {
  var ids = {}, out = [];
  var add = function (perm) { dtUsersWith_(user, perm).forEach(function (u) { if (!ids[u.id]) { ids[u.id] = 1; out.push(u); } }); };
  if (dtBool_(pt.is_vendor)) add('purchase.purchase_order.create');
  if (dtBool_(pt.is_customer)) add('sales.sales_order.create');
  add('mdm.party.verify');
  return out;
}
function dtDxMail_(user, pt, docs, ahead) {
  var to = (dtPartyContacts_(pt.id) || {}).email; if (!to) return false;
  try { if (MailApp.getRemainingDailyQuota() <= 20) return false; } catch (e) { return false; }
  var co = dtCompanyNow_() || {}, from = co.trade_name || co.legal_name || 'DigiTrans', esc = function (s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); };
  var list = docs.map(function (d) { return '<li>' + esc(dtDocName_(d)) + (d.doc_no ? ' (' + esc(d.doc_no) + ')' : '') + ': valid until ' + dtFmt_(d.expires_on) + '</li>'; }).join('');
  MailApp.sendEmail({ to: to, name: from, subject: (ahead ? 'Documents to renew soon' : 'Documents expired') + ' · ' + from,
    htmlBody: '<p>Dear ' + esc(dtPartyLegal_(pt)) + ',</p><p>' + (ahead ? 'These documents you gave us are valid only until the date shown:' : 'These documents you gave us have expired:') + '</p><ul>' + list + '</ul><p>' +
      (ahead ? 'Please send us the renewed documents before then' : 'Please send us the renewed documents') + (!ahead && dtDxMode_(user) === 'block' ? ': we cannot take new business with you until they are in our records' : '') + '.</p><p>' + esc(from) + '</p>' });
  return true;
}
/** Nightly (job documents): reminders ahead and on the day; exceptions past their day end. */
function dtDocExpiryNightly_(user) {
  if (!Config.has('mdm.party_doc_exception')) return 0;
  var today = dtDay_(), remind = dtDxRemindDays_(user), ahead = {}, expired = {}, n = 0;
  Store.find('mdm.party_document', function (d) { return d.status === 'active' && dtBool_(d.expires) && d.expires_on; }).forEach(function (d) {
    var on = dtDay_(d.expires_on);
    if (on < today && !d.expiry_told_on) (expired[d.party_id] = expired[d.party_id] || []).push(d);
    else if (remind > 0 && on >= today && on <= dtAddDays_(today, remind) && !d.expiry_warned_on) (ahead[d.party_id] = ahead[d.party_id] || []).push(d);
  });
  var ended = Store.find('mdm.party_doc_exception', function (x) { return x.status === 'approved' && dtDay_(x.until_on) < today; });
  var parties = Object.keys(ahead).concat(Object.keys(expired).filter(function (k) { return !ahead[k]; }));
  if (!parties.length && !ended.length) return 0;
  var mode = dtDxMode_(user);
  Tx.run('documents_nightly', user, function (tx) {
    parties.forEach(function (pid) {
      var pt = Store.get('mdm.party', pid); if (!pt || pt.status === 'merged') return;
      [[ahead[pid], true], [expired[pid], false]].forEach(function (a) {
        var docs = a[0], soon = a[1]; if (!docs || !docs.length) return;
        var mailed = dtDxMail_(user, pt, docs, soon);
        docs.forEach(function (d) { tx.update('mdm.party_document', d.id, soon ? { expiry_warned_on: today } : { expiry_told_on: today }); });
        var names = docs.map(function (d) { return dtDocName_(d) + ' (' + dtFmt_(d.expires_on) + ')'; }).join(', ');
        var text = pt.name + ': ' + (soon ? names + ' to be renewed soon' : names + ' expired' + (mode === 'block' ? '. New business is stopped until renewed documents are uploaded' : '. Ask for the renewed documents')) + (mailed ? ' · the party was told by e-mail' : ' · no e-mail address to tell the party');
        dtDxStaff_(user, pt).forEach(function (u) { dtNotify_(tx, u.id, text, 'parties|mdm.party|' + pt.id); });
        n += docs.length;
      });
    });
    ended.forEach(function (x) { tx.update('mdm.party_doc_exception', x.id, { status: 'ended' }); n++; });
  });
  return n;
}
