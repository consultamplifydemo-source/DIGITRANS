/**
 * Drop 24 (spec item 10): History on every record screen. history.get {table, id} gives one plain line per action of the edit log
 * (wf.audit_log) on the record, its own lines and its approval decisions, newest first: who, when and what, in the person's language.
 * Anyone who may open the record sees it (the right the screen's own get uses, and the get's own rule for which rows a person sees),
 * without the edit-log right. Archived lines and approvals are read too. The edit log is read newest first in chunks, each row once,
 * until the record's first row (its insert) is found, reading only the record_id column of the rest; values it masks stay masked (Tx._loggable sealed fields and messages,
 * dtLogMask_ sealed quotes); names through dtNames_(), so the DigiTrans account is System to the client (Drop 22.2).
 */
var HISTORY_ACTIONS = {
  'history.get': { fn: function (p, u) { return apiHistoryGet_(p, u); } }
};

/** {table: {get: right (or a list, any of them; null: none, may decides) the screen's own get uses, may(user, rec): the get's own rule
 *  for which records a person sees (refused as not found, as the get does), lines: [[child table, its column naming the parent, via]]}}.
 *  A line with via names a grandchild: its column points at a row of the via table, itself a line of the record. */
var HISTORY_TABLES_ = {
  // the record screens with the Talk and tasks button (WK_PAGES)
  'mdm.licence': { get: 'mdm.licence.view', lines: [['mdm.licence_event', 'licence_id']] },
  'sales.contract': { get: 'sales.contract.view', lines: [['sales.contract_line', 'contract_id']] },
  'ops.service_job': { get: 'ops.service_job.view', lines: [['ops.service_part', 'service_job_id']] },
  'ops.ticket': { get: 'ops.ticket.view', lines: [] },
  'ops.work_order': { get: 'ops.work_order.view', lines: [['ops.wo_line', 'work_order_id']] },
  'sales.sales_order': { get: 'sales.sales_order.view', lines: [['sales.so_line', 'sales_order_id']] },
  'sales.quotation': { get: 'sales.quotation.view', lines: [['sales.quotation_line', 'quotation_id']] },
  'sales.lead': { get: 'sales.lead.view', may: function (u, r) { return dtCrmSees_(u, r); }, lines: [] },
  'sales.invoice': { get: 'sales.invoice.view', lines: [['sales.invoice_line', 'invoice_id']] },
  'purchase.purchase_order': { get: 'purchase.purchase_order.view', lines: [['purchase.po_line', 'purchase_order_id']] },
  'purchase.purchase_request': { get: 'purchase.purchase_request.view', may: function (u, r) { return dtSeesAllRequests_(u) || r.requested_by === u.id || r.created_by === u.id; }, lines: [['purchase.purchase_request_line', 'purchase_request_id']] },
  'purchase.supplier_bill': { get: 'purchase.supplier_bill.view', lines: [['purchase.bill_line', 'supplier_bill_id']] },
  'mdm.party': { get: 'mdm.party.view', lines: [['mdm.party_address', 'party_id'], ['mdm.party_contact', 'party_id'], ['mdm.party_contact_point', 'party_id'], ['mdm.party_document', 'party_id'], ['mdm.party_bank_account', 'party_id'], ['mdm.customer', 'party_id'], ['mdm.vendor', 'party_id']] },
  // the other record screens with a header
  'mdm.item': { get: 'mdm.item.view', lines: [['mdm.item_uom_conversion', 'item_id'], ['mdm.item_attribute', 'item_id']] },
  'mdm.employee': { get: 'mdm.employee.view', may: function (u, r) { return dtCanSeeEmp_(u, r); }, lines: [] },
  'purchase.debit_note': { get: 'purchase.debit_note.view', lines: [['purchase.debit_note_line', 'debit_note_id']] },
  'sales.credit_note': { get: ['sales.credit_note.view', 'sales.credit_note.receive'], lines: [['sales.credit_note_line', 'credit_note_id']] },
  'fin.voucher': { get: ['fin.voucher.view', 'fin.voucher.create', 'fin.voucher.post'], lines: [['fin.voucher_line', 'voucher_id']] },
  'purchase.quick_purchase': { get: 'purchase.quick_purchase.view', may: function (u, r) { return dtQuickSees_(u, r); }, lines: [['purchase.quick_purchase_line', 'quick_purchase_id']] },
  'purchase.rfq': { get: 'purchase.rfq.view', lines: [['purchase.supplier_quote', 'rfq_id'], ['purchase.supplier_quote_line', 'supplier_quote_id', 'purchase.supplier_quote']] },
  'purchase.return_note': { get: 'purchase.return_note.view', lines: [['purchase.return_note_line', 'return_note_id']] },
  'purchase.landed_cost': { get: 'purchase.landed_cost.view', lines: [['purchase.landed_cost_allocation', 'landed_cost_id']] },
  'purchase.job_work_challan': { get: 'purchase.job_work_challan.view', lines: [['purchase.job_work_line', 'job_work_challan_id']] },
  'fin.refund_voucher': { get: 'fin.refund_voucher.view', lines: [] },
  'purchase.freight_payment': { get: 'purchase.freight_payment.view', lines: [] },
  'purchase.stock_transfer': { get: ['purchase.stock_transfer.view', 'purchase.stock_transfer.create', 'purchase.stock_transfer.receive'], lines: [['purchase.stock_transfer_line', 'stock_transfer_id']] },
  'purchase.physical_count': { get: ['purchase.physical_count.view', 'purchase.physical_count.create', 'purchase.physical_count.edit', 'purchase.physical_count.review'], lines: [['purchase.physical_count_line', 'physical_count_id']] },
  'purchase.pick_list': { get: ['purchase.pick_list.view', 'purchase.pick_list.create', 'purchase.pick_list.edit', 'purchase.purchase_request.issue', 'sales.delivery.create'], lines: [['purchase.pick_list_line', 'pick_list_id']] },
  'purchase.stock_lot': { get: ['purchase.stock_lot.view', 'purchase.stock_balance.view'], lines: [] },
  'ops.bom': { get: 'ops.bom.view', lines: [['ops.bom_line', 'bom_id']] },
  'fin.borrowing': { get: 'fin.borrowing.view', lines: [['fin.borrowing_txn', 'borrowing_id']] },
  'fin.investment': { get: 'fin.investment.view', lines: [['fin.investment_txn', 'investment_id']] },
  'rnd.project': { get: 'rnd.project.view', lines: [['rnd.spec_line', 'project_id']] },   // Drop 26
  'rnd.trial': { get: 'rnd.trial.view', lines: [['rnd.trial_line', 'trial_id'], ['rnd.test_result', 'trial_id']] },   // Drop 26.3
  // screens whose get checks inside (no right of its own): the get's rule decides
  'fin.expense_claim': { get: null, may: function (u, r) { return dtEclMay_(r, u); }, lines: [['fin.expense_claim_line', 'expense_claim_id']] },
  'fin.budget': { get: null, may: function (u, r) { if (!dtBudOn_(u)) return false; var sc = dtBudScope_(u); return sc.all || (!!r.cost_centre_id && !!sc.ids[r.cost_centre_id]); }, lines: [['fin.budget_line', 'budget_id'], ['fin.budget_transfer', 'budget_id']] }
};

/** May this person open the record's screen (and so its history)? The DigiTrans account always may. */
function dtHistoryMay_(user, table) {
  var spec = HISTORY_TABLES_[table]; if (!spec) return false;
  if (user.isDigiTrans || !spec.get) return true;   // no right of its own: the record's rule (may) decides
  return [].concat(spec.get).some(function (c) { return user.can(c); });
}
/** The tables whose History button the page shows (me.hist): those whose screen right the person holds. */
function dtHistTablesFor_(user) { var out = {}; Object.keys(HISTORY_TABLES_).forEach(function (t) { if (dtHistoryMay_(user, t)) out[t] = 1; }); return out; }
/** Live rows (deleted ones too) and archived rows of a table that pass fn, each once. */
function dtHistRowsOf_(full, fn) {
  var seen = {}, out = [];
  Store.all(full, true).forEach(function (r) { if (fn(r)) { seen[r.id] = true; out.push(r); } });
  Store.withArchive(function () { return Store.find(full, fn); }).forEach(function (r) { if (r._archived && !seen[r.id]) { seen[r.id] = true; out.push(r); } });
  return out;
}
/** The edit log, newest first (Drop 24.2: no cap of rows). For each year file newest first, only the record_id and action columns are
 *  read, in chunks of HIST_CHUNK_ rows, to find the rows whose record_id is in ids (the record, its lines, its approval requests and
 *  steps); then only those rows are fetched whole, newest first, rows close together in one read (dtHistRuns_). keep() then applies the
 *  company, deleted_at and want(row) as before. A log already read in this call is used as it is. The scan stops at the chunk holding the
 *  record's first row (its insert; HIST_BACK_ more record_id cells above it are read, so a save's rows just before it are kept), at no
 *  year file older than since (the record's own year, a little earlier for rows written before a new year's files are made), and at a
 *  chunk reaching back an hour or more before the record was made (sinceAt: a record with no insert row, a seeded master or an upgrade's
 *  add(), stops there). Time (CLAUDE.md rule 7): the scan stops after the chunk that passes HIST_SCAN_MS_ and the rows found so far are
 *  still fetched; fetching stops at HIST_BUDGET_MS_ in all (test hooks DT_HIST_SCAN_MS_, DT_HIST_BUDGET_MS_). Either way the answer
 *  carries more (History says earlier is in the edit log). A file whose header has no record_id column is not read: more. */
var HIST_CHUNK_ = 20000, HIST_BACK_ = 50, HIST_GAP_ = 150, HIST_MAX_RUNS_ = 40, HIST_READ_MAX_ = 20000, HIST_SCAN_MS_ = 6000, HIST_BUDGET_MS_ = 9000;
function dtHistLog_(want, firstId, since, sinceAt, ids) {
  var vis = Store._vis('wf.audit_log'), keep = function (o) { return o.id && !o.deleted_at && (!vis || vis(o)) && want(o); };
  if (Store._memo['wf.audit_log']) return Store.all('wf.audit_log', true).filter(keep);
  var out = [], done = false, ys = Store._years('wf.audit_log', true), aside = since && typeof dtAside_ === 'function' ? dtAside_() : '';
  if (!ids) { out.more = true; return out; }   // never every row
  var budget = typeof DT_HIST_BUDGET_MS_ === 'number' ? DT_HIST_BUDGET_MS_ : HIST_BUDGET_MS_, t0 = Date.now();
  var scanMs = Math.min(budget, typeof DT_HIST_SCAN_MS_ === 'number' ? DT_HIST_SCAN_MS_ : HIST_SCAN_MS_);
  for (var y = ys.length - 1; y >= 0 && !done; y--) {
    var key = ys[y].key;
    if (since && (key === 'carry' ? !(aside && since <= aside) : String(key).split('|')[1] < since)) break;   // older than the record: none of its rows there
    var sh = ys[y].sh, last = sh.getLastRow(); if (last < 2) continue;
    var lc = sh.getLastColumn(), header = sh.getRange(1, 1, 1, lc).getValues()[0].map(String), end = last, li = header.indexOf('logged_at');
    var ri = header.indexOf('record_id'), ai = header.indexOf('action');
    if (ri < 0 || ai < 0) { out.more = true; done = true; break; }   // not an edit-log tab as we know it: read nothing rather than everything
    var c0 = Math.min(ri, ai), cw = Math.abs(ai - ri) + 1, hits = [];
    var scan = function (from, rows) { for (var i = rows.length - 1; i >= 0; i--) { if (ids[rows[i][ri - c0]]) hits.push(from + i); } };
    while (end >= 2 && !done) {
      var start = Math.max(2, end - HIST_CHUNK_ + 1), col = sh.getRange(start, c0 + 1, end - start + 1, cw).getValues();
      scan(start, col);
      for (var i = col.length - 1; i >= 0 && !done; i--) if (col[i][ri - c0] === firstId && col[i][ai - c0] === 'insert') done = true;
      if (done && start > 2) { var b0 = Math.max(2, start - HIST_BACK_); scan(b0, sh.getRange(b0, c0 + 1, start - b0, cw).getValues()); }   // a save's rows just above a chunk's edge
      if (!done && sinceAt && li >= 0) { var tf = new Date(sh.getRange(start, li + 1).getValue()).getTime(); if (tf < sinceAt) done = true; }   // the chunk reaches back before the record
      end = start - 1;
      if (!done && end >= 2 && Date.now() - t0 >= scanMs) { out.more = true; done = true; }   // out of time: what was found is still fetched
    }
    var runs = dtHistRuns_(hits);
    for (var k = 0; k < runs.length; k++) {
      if (Date.now() - t0 >= budget) { out.more = true; done = true; break; }
      var vals = sh.getRange(runs[k][0], 1, runs[k][1] - runs[k][0] + 1, lc).getValues();
      for (var v = vals.length - 1; v >= 0; v--) {
        var o = {}; for (var j = 0; j < header.length; j++) o[header[j]] = vals[v][j];
        if (keep(o)) out.push(o);
      }
    }
  }
  return out;
}
/** Sheet rows as reads [first, last], newest first: rows HIST_GAP_ or fewer apart share a read (a call costs about what 150–200 rows of
 *  cells cost); when that leaves more than HIST_MAX_RUNS_ reads, only the widest gaps still split them; no read is longer than
 *  HIST_READ_MAX_ rows. */
function dtHistRuns_(rows) {
  if (!rows.length) return [];
  var r = rows.slice().sort(function (a, b) { return a - b; }), gaps = [];
  for (var i = 1; i < r.length; i++) if (r[i] - r[i - 1] > HIST_GAP_) gaps.push(i);
  if (gaps.length > HIST_MAX_RUNS_ - 1) gaps = gaps.sort(function (a, b) { return (r[b] - r[b - 1]) - (r[a] - r[a - 1]) || a - b; }).slice(0, HIST_MAX_RUNS_ - 1).sort(function (a, b) { return a - b; });
  var runs = [], from = 0;
  gaps.concat([r.length]).forEach(function (g) {
    for (var s = r[from], e = r[g - 1]; s <= e; s += HIST_READ_MAX_) runs.push([s, Math.min(e, s + HIST_READ_MAX_ - 1)]);
    from = g;
  });
  return runs.reverse();
}

/** Choice actions written by tx.log, and the caption of each. */
var HIST_ACT_ = { approve: 'approved', reject: 'rejected', recommend: 'recommended', cancel: 'cancelled', withdraw: 'withdrawn', release: 'released',
  short_close: 'short_closed', archive: 'archived', restore: 'restored', defer: 'deferred', amend: 'amended', dispatch: 'dispatched', award: 'awarded',
  post: 'posted', reverse: 'reversed', void: 'voided', acknowledge: 'acknowledged', hold: 'held', dispute: 'disputed', resolve: 'resolved',
  receive: 'received', 'export': 'exported', view_sensitive: 'viewed', status: 'status' };
var HIST_DECISION_ = { approve: 'approved', reject: 'rejected', 'return': 'returned', recommend: 'recommended' };
/** Changes left out of a line: kept by the system, not by a person. */
var HIST_SKIP_ = /(_hash|_changed_by|_at|search_text|^tx_ref)$/;

function apiHistoryGet_(p, user) {
  var table = String(p.table || ''), spec = HISTORY_TABLES_[table];
  if (!spec) throw new DtError('not_found', 'Not found');
  if (!dtHistoryMay_(user, table)) throw new DtError('no_access', 'msg.no_access');
  var rec = p.id ? Store.get(table, String(p.id)) : null;
  if (!rec || (rec.company_id && rec.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (spec.may && !user.isDigiTrans && !spec.may(user, rec)) throw new DtError('not_found', 'Not found');   // as the screen's own get refuses
  var id = rec.id, kids = {};   // child row id -> its table
  spec.lines.forEach(function (l) {
    if (!Config.has(l[0])) return;
    var owners = {}; if (l[2]) Object.keys(kids).forEach(function (k) { if (kids[k] === l[2]) owners[k] = true; }); else owners[id] = true;
    dtHistRowsOf_(l[0], function (x) { return !!owners[x[l[1]]]; }).forEach(function (x) { kids[x.id] = l[0]; });
  });
  // approval requests about the record, and their steps (where the decisions and comments are)
  var reqs = {}, steps = {}, cx = {}, cxTt = Store.find('mdm.transaction_type', function (t) { return t.code === 'po_cancel'; })[0];   // cx: asks to cancel, by id
  dtHistRowsOf_('wf.approval_request', function (q) { return q.source_id === id; }).forEach(function (q) { reqs[q.id] = true; if (cxTt && q.transaction_type_id === cxTt.id) cx[q.id] = q; });   // decided ones are archived after 180 days
  if (Object.keys(reqs).length) dtHistRowsOf_('wf.approval_step', function (s) { return !!reqs[s.approval_request_id]; }).forEach(function (s) { steps[s.id] = s.approval_request_id; });
  var made = rec.created_at ? new Date(rec.created_at) : null, ok = made && !isNaN(made), since = ok ? dtFyLabel_(new Date(made.getTime() - 60 * 864e5)) : '';
  var log = dtHistLog_(function (a) { return a.record_id === id || !!kids[a.record_id] || !!reqs[a.record_id] || !!steps[a.record_id]; }, id, since, ok ? made.getTime() - 3600e3 : 0, dtHistIds_(id, kids, reqs, steps)), more = !!log.more;
  if (typeof dtLogMask_ === 'function') log = log.map(function (a) { return dtLogMask_(user, a); });   // Drop 19.78: a sealed quote's figures stay hidden
  var ctx = dtHistCtx_(user);
  // one save (tx_ref) may write the record and its lines: the lines a raise brings are part of raising it
  var byTx = {}; log.forEach(function (a) { (byTx[a.tx_ref || a.id] = byTx[a.tx_ref || a.id] || []).push(a); });
  var out = [];
  Object.keys(byTx).forEach(function (k) {
    var rows = byTx[k], raised = rows.some(function (a) { return a.record_id === id && a.action === 'insert'; });
    var decided = rows.some(function (a) { return (steps[a.record_id] && dtHistDecision_(a)) || (a.record_id === id && HIST_ACT_[a.action] && a.action !== 'status'); });
    var added = [], gone = [], push = function (a, text) { if (text) out.push({ at: dtHistIso_(a.logged_at), who: dtHistWho_(a, ctx), text: text, seq: Number(a.seq) || 0 }); };
    // Drop 24: a cancel asked is said once (asked to cancel it: why); its decision once (approved or turned down the cancel), never as the order's own
    var cxAsk = rows.filter(function (a) { return cx[a.record_id] && a.action === 'insert'; })[0], cxDone = rows.filter(function (a) { return cx[steps[a.record_id]] && dtHistDecision_(a); })[0];
    var cxWhy = function (q) { return q && q.reason ? ': ' + String(q.reason) : ''; };
    rows.forEach(function (a) {
      var kind = a.record_id === id ? 'self' : kids[a.record_id] ? 'line' : reqs[a.record_id] ? 'req' : 'step';
      if (cxAsk && kind === 'self' && a.action === 'status') return;   // the ask's own line says it
      if (cxDone && kind === 'self' && a.action === 'reject') return;   // the turn-down's own line says it
      if (kind === 'req' && cx[a.record_id]) { if (a === cxAsk) push(a, dtHistSay_(ctx, 'cancel_asked', { who: dtHistWho_(a, ctx) }) + cxWhy(cx[a.record_id])); return; }
      if (kind === 'step' && cx[steps[a.record_id]]) {
        var cd = dtHistDecision_(a); if (!cd) return;
        push(a, dtHistSay_(ctx, cd.decision === 'approve' ? 'cancel_approved' : 'cancel_refused', { who: dtHistWho_(a, ctx) }) + (cd.comment ? ': ' + cd.comment : '')); return;
      }
      if (cxDone && kind === 'self' && a.action === 'cancel') { var q = cx[steps[cxDone.record_id]]; push(a, dtHistSay_(ctx, 'cancelled', { who: dtHistWho_(a, ctx) }) + cxWhy(q)); return; }
      if (kind === 'line' && a.action === 'insert') { if (!raised) added.push(a); return; }
      if (kind === 'line' && a.action === 'delete') { gone.push(a); return; }
      if (decided && kind === 'self' && a.action === 'update' && dtHistOnlyStatus_(a)) return;   // the decision line says it
      push(a, dtHistoryLine_(a, ctx, kind));
    });
    // a save that rewrites its lines: a line taken out and one put in for the same item is that line changed
    // both sides as that save wrote them (the edit log itself), never the rows as they are today: later saves belong to their own people
    gone.forEach(function (g) {
      var was = dtHistStateAt_(log, g.record_id, Number(g.seq) || 0), i = -1;
      added.forEach(function (n, j) { var now = dtHistJson_(n.after) || {}; if (i < 0 && kids[n.record_id] === kids[g.record_id] && was.item_id && now.item_id === was.item_id) i = j; });
      if (i < 0) { push(g, dtHistoryLine_(g, ctx, 'line')); return; }
      var n = added.splice(i, 1)[0], t = kids[g.record_id], b = was, af = dtHistJson_(n.after) || {}, bb = {}, aa = {};
      Object.keys(af).forEach(function (k) { if (String(af[k]) !== String(b[k])) { bb[k] = b[k]; aa[k] = af[k]; } });
      var pair = { schema_table: t, record_id: n.record_id, before: JSON.stringify(bb), after: JSON.stringify(aa) };
      if (typeof dtLogMask_ === 'function') pair = dtLogMask_(user, pair);   // the same masking as the edit log rows
      var what = dtHistChanges_(pair, ctx);
      push(n, what ? dtHistSay_(ctx, 'changed_line', { who: dtHistWho_(n, ctx), what: what }) : '');
    });
    if (added.length) push(added[0], dtHistSay_(ctx, 'lines_added', { who: dtHistWho_(added[0], ctx), n: added.length }));
  });
  out.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : b.seq - a.seq; });
  return { lines: out.map(function (l) { return { at: l.at, who: l.who, text: l.text }; }), more: more };
}

/** The record ids whose edit-log rows History fetches: the record, its lines, its approval requests and their steps. */
function dtHistIds_(id, kids, reqs, steps) { var o = {}; o[id] = true; [kids, reqs, steps].forEach(function (m) { Object.keys(m).forEach(function (k) { o[k] = true; }); }); return o; }
/** A line as the edit log says it stood just before its log row numbered seq: its insert, then each change in order. */
function dtHistStateAt_(log, recordId, seq) {
  var o = {};
  log.filter(function (a) { return a.record_id === recordId && (Number(a.seq) || 0) < seq && (a.action === 'insert' || a.action === 'update'); })
    .sort(function (a, b) { return (Number(a.seq) || 0) - (Number(b.seq) || 0); })
    .forEach(function (a) { var x = dtHistJson_(a.after) || {}; Object.keys(x).forEach(function (k) { o[k] = x[k]; }); });
  return o;
}
/** What a line needs, read once a call: the captions of the person's language, names, the people's display names. */
function dtHistCtx_(user) {
  var lang = ['en', 'hi', 'ml'].indexOf(user.lang) >= 0 ? user.lang : 'en', text = {};
  Store.all('cfg.ui_text').forEach(function (r) { text[r.key] = r[lang] || r.en; });
  return { lang: lang, text: text, names: dtNames_() };
}
function dtHistT_(ctx, key, fb) { return ctx.text[key] || fb; }
function dtHistSay_(ctx, key, vals) {
  var s = dtHistT_(ctx, 'hist.' + key, '{who}: ' + key);
  Object.keys(vals).forEach(function (k) { s = s.split('{' + k + '}').join(String(vals[k])); });
  return s;
}
function dtHistWho_(a, ctx) { return a.user_id ? (ctx.names[a.user_id] || dtHistT_(ctx, 'who.system', 'System')) : dtHistT_(ctx, 'who.system', 'System'); }
function dtHistIso_(v) { var d = v instanceof Date ? v : new Date(v); return isNaN(d) ? String(v || '') : d.toISOString(); }
function dtHistJson_(v) { if (!v) return null; if (typeof v === 'object') return v; try { return JSON.parse(v); } catch (e) { return null; } }
function dtHistDecision_(a) { var o = dtHistJson_(a.after); return a.action === 'update' && o && HIST_DECISION_[o.decision] ? o : null; }
function dtHistOnlyStatus_(a) { var o = dtHistJson_(a.after) || {}; return Object.keys(o).every(function (k) { return /^(status|credit_check|approved_by|approved_on|approved_at)$/.test(k); }); }
function dtHistSentence_(code) { var s = String(code == null ? '' : code).replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); }

/** One plain line for an edit-log row (row from wf.audit_log after masking; ctx from dtHistCtx_; kind self | line | req | step). */
function dtHistoryLine_(row, ctx, kind) {
  var who = dtHistWho_(row, ctx), why = row.reason ? ': ' + String(row.reason) : '', a = row.action;
  if (kind === 'step') { var d = dtHistDecision_(row); return d ? dtHistSay_(ctx, HIST_DECISION_[d.decision], { who: who }) + (d.comment ? ': ' + d.comment : '') : ''; }
  if (kind === 'req') return a === 'insert' ? dtHistSay_(ctx, 'asked', { who: who }) : '';
  if (a === 'insert') return kind === 'self' ? dtHistSay_(ctx, 'raised', { who: who }) + why : '';
  if (a === 'delete') return dtHistSay_(ctx, kind === 'self' ? 'removed' : 'line_removed', { who: who }) + why;
  if (a === 'update') {
    var what = dtHistChanges_(row, ctx);
    if (!what) return '';
    return dtHistSay_(ctx, kind === 'self' ? 'changed' : 'changed_line', { who: who, what: what }) + why;
  }
  if (HIST_ACT_[a]) return dtHistSay_(ctx, HIST_ACT_[a], { who: who }) + why;
  return dtHistSay_(ctx, 'did', { who: who, what: dtHistT_(ctx, 'opt.' + a, dtHistSentence_(a)) }) + why;
}

/** "Quantity from 10 to 12; Status from Draft to Approved": the fields a person changed, values as people see them. */
function dtHistChanges_(row, ctx) {
  var b = dtHistJson_(row.before) || {}, af = dtHistJson_(row.after) || {}, t = Config.has(row.schema_table) ? Config.table(row.schema_table) : { cols: [] }, parts = [], hidden = [];
  Object.keys(af).forEach(function (k) {
    if (HIST_SKIP_.test(k)) return;
    var c = t.cols.filter(function (x) { return x.n === k; })[0] || { n: k };
    if (c.std) return;
    var field = dtHistT_(ctx, 'field.' + k, dtHistSentence_(String(k).replace(/_id$/, '')));
    var va = dtHistVal_(c, b[k], ctx), vb = dtHistVal_(c, af[k], ctx);
    if (vb === null) { hidden.push(field); return; }
    else if (va === null || va === '') parts.push(dtHistSay_(ctx, 'set_to', { field: field, b: vb }));
    else parts.push(dtHistSay_(ctx, 'from_to', { field: field, a: va, b: vb }));
  });
  return (parts.length ? parts : hidden).join('; ');
}
/** A value as people see it, or null when it cannot be shown in words (a reference to another record, a list of values). */
function dtHistVal_(c, v, ctx) {
  if (v === undefined || v === null || v === '') return '';
  if (v === '***') return v;
  if (typeof v === 'object') return null;
  if (c.ref) {
    if (c.ref === 'mdm.user') return ctx.names[v] || dtHistT_(ctx, 'who.system', 'System');
    if (c.ref === 'mdm.party' || c.ref === 'mdm.item') { var r = Store.get(c.ref, String(v)); return r ? r.name : null; }
    return null;
  }
  if (v === true || v === false || /^(TRUE|FALSE)$/i.test(String(v)) && /bool/.test(c.t || '')) return dtHistT_(ctx, dtBool_(v) ? 'opt.yes' : 'opt.no', dtBool_(v) ? 'Yes' : 'No');
  if (c.ch) return dtHistT_(ctx, 'opt.' + v, dtHistSentence_(v));
  var s = String(v);
  if (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}.*)?$/.test(s)) { var d = new Date(s.length === 10 ? s + 'T00:00:00+05:30' : s); if (!isNaN(d)) return dtHistDate_(d, s.length > 10 && !/T18:30:00(\.000)?Z$/.test(s)); }
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return null;   // an id: never shown
  return s.length > 80 ? s.slice(0, 77) + '…' : s;
}
/** 7 Dec 2026, or 7 Dec 2026, 5:46 pm: the day in India (the edit log keeps dates as text, the page formats nothing here). */
var HIST_MON_ = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dtHistDate_(d, withTime) {
  var x = new Date(d.getTime() + 19800000), day = x.getUTCDate() + ' ' + HIST_MON_[x.getUTCMonth()] + ' ' + x.getUTCFullYear();
  if (!withTime) return day;
  var h = x.getUTCHours(), m = x.getUTCMinutes();
  return day + ', ' + ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'am' : 'pm');
}
