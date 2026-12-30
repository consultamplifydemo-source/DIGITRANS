/**
 * Drop 6.1: the background jobs.
 *  - Jobs.run: every job step runs on its own, so one failure doesn't stop the rest; its result is kept in cfg.job_state.
 *  - Recovery (every 15 minutes): a save that started more than 7 minutes ago and never finished (the script was stopped mid-write)
 *    is finished from its redo log, or, when its log was too big to keep whole, finished if every row is there and otherwise
 *    reported to the DigiTrans super admin and the Accounts manager with what was left half-written.
 *  - Integrity check (nightly): every journal balances, every open item matches its allocations, stock quantities and values match
 *    the stock ledger, and the edit log's hash chain is unbroken; the result is written to wf.audit_heartbeat.
 *  - Backup (nightly): a dated copy of every DigiTrans spreadsheet in the backup folder, kept for `backup.keep_days`.
 *  - Reminders: bills to pay in the next days (MSME deadlines first) each morning; overdue customers on the chosen weekday.
 */
var Jobs = {
  /** Run one step, record how it went; never throws. */
  run: function (job, fn) {
    var t0 = Date.now(), result;
    try { result = fn(); result = 'ok' + (result !== undefined && result !== null ? ': ' + (typeof result === 'object' ? JSON.stringify(result).slice(0, 400) : result) : ''); }
    catch (e) { result = 'failed: ' + (e && e.message ? e.message : e); if (typeof console !== 'undefined') console.log('job ' + job + ' ' + result); }
    Jobs.state(job, { last_run_at: new Date(), last_result: result + ' (' + Math.round((Date.now() - t0) / 1000) + 's)' });
    return result;
  },
  state: function (job, changes) {
    try {
      var r = Store.find('cfg.job_state', function (x) { return x.job === job; })[0];
      if (!r) { Tx._raw('cfg.job_state', [Object.assign({ job: job, position: '' }, changes)]); return; }
      var row = {}; Object.keys(r).forEach(function (k) { if (k !== '_row') row[k] = r[k]; });
      Object.assign(row, changes); row.version = Number(r.version) + 1; row.updated_at = new Date();
      Store.apply('cfg.job_state', [], [{ id: r.id, row: row }]);
    } catch (e) { /* the state is a convenience; the job itself has run */ }
  },
  /** The system account's context for scheduled work. */
  sysUser: function (companyId) {
    var sys = Store.find('mdm.user', function (u) { return dtBool_(u.is_protected); })[0];
    var company = (companyId && Store.get('mdm.company', companyId)) || (Store._co && Store.get('mdm.company', Store._co)) || Store.all('mdm.company')[0];
    return sys && company ? Auth.context(sys, company, '') : null;
  },
  /**
   * Drop 8.6.1: run fn(user, suffix) once per group company, with that company in scope and the system account working in it.
   * The suffix ('' for the first company, as before group companies) keeps each company's job state apart.
   */
  eachCompany: function (fn) {
    var was = Store._co, cs = Store.acrossCompanies(function () { return Store.all('mdm.company'); });
    cs.forEach(function (c, i) {
      Store.scope(c.id);
      try { var u = Jobs.sysUser(c.id); if (u) fn(u, i ? '@' + String(c.id).slice(0, 8) : ''); } finally { Store.scope(was); }
    });
  }
};

/**
 * 31 Dec 2026: the background jobs that stopped running, [{job, at}] (at null = never ran). Google can disable a trigger without a word, and
 * a disabled trigger still counts as there for setupAll. Worked out from the steps' own records each time the DigiTrans account
 * opens the app (me), not by a job, so it shows even when every job stopped. A trigger is late when none of its steps ran within
 * `hours`; time counts from the oldest record, or from the company's making while no job has run.
 */
var JOBS_WATCH_ = [
  { job: 'quick', hours: 2, steps: ['recovery', 'doc_read', 'vendor_portal', 'book_escalate'] },   // jobDispatcher, every 15 minutes (recovery is also a step of the night)
  { job: 'hourly', hours: 4, steps: ['all_capitals', 'day_end_count', 'tickets', 'approval_reminders'] },
  { job: 'nightly', hours: 30, steps: ['settings', 'integrity', 'backup'] }
];
function dtJobsLate_() {
  try { if (PropertiesService.getScriptProperties().getProperty('COPY_KIND') === 'records') return []; } catch (e) {}   // a copy with the records runs no jobs
  var last = {}, began = null, now = Date.now(), at = function (d) { var t = d ? new Date(d).getTime() : NaN; return isNaN(t) ? 0 : t; };
  Store.all('cfg.job_state').forEach(function (j) {
    var k = String(j.job).split('@')[0], ran = at(j.last_run_at), made = at(j.created_at) || ran;
    if (ran > (last[k] || 0)) last[k] = ran;
    if (made && (began === null || made < began)) began = made;
  });
  if (began === null) Store.acrossCompanies(function () { Store.all('mdm.company').forEach(function (c) { var t = at(c.created_at); if (t && (began === null || t < began)) began = t; }); });
  return JOBS_WATCH_.map(function (w) { return { job: w.job, hours: w.hours, at: Math.max.apply(null, w.steps.map(function (s) { return last[s] || 0; })) }; })
    .filter(function (w) { return now - (w.at || began || now) > w.hours * 3600000; })
    .map(function (w) { return { job: w.job, at: w.at ? new Date(w.at).toISOString() : null }; });
}

// ---------------------------------------------------------------- recovery
var DT_RECOVERY_AFTER_MS_ = 7 * 60000;   // Apps Script stops a run after 6 minutes

function dtParsePlan_(plan) {
  if (plan && typeof plan === 'object') return Array.isArray(plan) ? { counts: plan } : plan;
  try { var p = JSON.parse(plan); return Array.isArray(p) ? { counts: p } : p; } catch (e) { return { counts: [] }; }
}

/** Dates come back from the redo log as text: turn them back into dates for date columns. */
function dtRedoRow_(full, row) {
  var t = Config.table(full), out = {};
  Object.keys(row).forEach(function (k) {
    var c = t.cols.filter(function (x) { return x.n === k; })[0], v = row[k];
    if (c && /^(date|timestamptz)/.test(c.t) && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) v = new Date(v);
    out[k] = v;
  });
  return out;
}

function dtRecoverTx_(user, now) {
  now = now || new Date();
  var stuck = Store.find('cfg.tx_log', function (x) { return x.status === 'pending' && now - new Date(x.started_at) > DT_RECOVERY_AFTER_MS_; });
  var out = { finished: 0, reported: 0 };
  stuck.forEach(function (lg) {
    var plan = dtParsePlan_(lg.plan), status;
    if (plan.redo) {
      Object.keys(plan.redo).forEach(function (full) {
        var have = {}; Store.all(full, true).forEach(function (r) { have[r.id] = r; });
        var ins = plan.redo[full].ins.filter(function (r) { return !have[r.id]; }).map(function (r) { return dtRedoRow_(full, r); });
        var upd = plan.redo[full].upd.filter(function (u) { return have[u.id] && Number(have[u.id].version) < Number(u.row.version); }).map(function (u) { return { id: u.id, row: dtRedoRow_(full, u.row) }; });
        if (ins.length || upd.length) Store.apply(full, ins, upd);
      });
      var logged = Store.find('wf.audit_log', function (a) { return a.tx_ref === lg.tx_id; }).length;
      if (!logged && plan.audit && plan.audit.length) Audit.append({ id: lg.tx_id, name: lg.name + ' (finished by recovery)', audit: plan.audit }, lg.user_id ? Auth.context(Store.get('mdm.user', lg.user_id), Auth.pick(Store.get('mdm.user', lg.user_id), ''), 'recovery') : null);
      status = 'completed_by_recovery'; out.finished++;
    } else {
      // only counts were kept: finished if every planned row carries this save's id
      var missing = (plan.counts || []).filter(function (c) {
        var m = String(c).match(/^(.+):(\d+)\+(\d+)$/); if (!m) return false;
        return Store.all(m[1], true).filter(function (r) { return r.tx_id === lg.tx_id; }).length < Number(m[2]) + Number(m[3]);
      });
      if (!missing.length) { status = 'completed_by_recovery'; out.finished++; }
      else {
        // take back the rows it did add, so nothing half-made is used; changes to existing rows are reported
        (plan.counts || []).forEach(function (c) {
          var full = String(c).split(':')[0], rows = Store.all(full, true).filter(function (r) { return r.tx_id === lg.tx_id && Number(r.version) === 1 && !r.deleted_at; });
          if (rows.length) Store.apply(full, [], rows.map(function (r) { var row = {}; Object.keys(r).forEach(function (k) { if (k !== '_row') row[k] = r[k]; }); row.deleted_at = now; row.version = Number(r.version) + 1; return { id: r.id, row: row }; }));
        });
        status = 'reversed_by_recovery'; out.reported++;
        Tx.run('recovery_report', user, function (tx) {
          var who = Store.find('mdm.user', function (u) { return dtBool_(u.is_protected); }).concat(dtUsersInRole_('ACC_MGR'));
          who.forEach(function (u) { dtNotify_(tx, u.id, 'A save "' + lg.name + '" was cut off on ' + Utilities.formatDate(new Date(lg.started_at), 'Asia/Kolkata', 'dd-MM-yyyy HH:mm') + ' and could not be finished. Rows it added were taken back; check ' + missing.join(', ') + ' and enter it again.', ''); });
        });
      }
    }
    Tx._finish(lg.tx_id, status);
  });
  return out;
}

// ---------------------------------------------------------------- integrity
function dtIntegrityCheck_(user, full) {
  var issues = [], r2 = Ledger.r2;
  // 1. every journal balances
  var sums = {};
  Store.all('fin.journal_line').forEach(function (l) { sums[l.journal_entry_id] = r2((sums[l.journal_entry_id] || 0) + dtNum_(l.debit) - dtNum_(l.credit)); });
  Object.keys(sums).forEach(function (k) { if (Math.abs(sums[k]) > 0.005) { var e = Store.get('fin.journal_entry', k) || {}; issues.push('Journal ' + (e.voucher_no || k) + ' is out by ₹' + sums[k]); } });
  // 2. every open item matches its allocations
  var to = {}, from = {};
  Store.all('fin.allocation').forEach(function (a) { to[a.to_open_item_id] = r2((to[a.to_open_item_id] || 0) + dtNum_(a.amount) + dtNum_(a.discount_amount)); from[a.from_open_item_id] = r2((from[a.from_open_item_id] || 0) + dtNum_(a.amount)); });
  var bounced = {}; Store.find('fin.receipt', function (r) { return r.status === 'bounced'; }).forEach(function (r) { bounced[r.receipt_no] = true; });
  var returned = {}; Store.find('fin.payment', function (r) { return r.status === 'returned'; }).forEach(function (r) { returned[r.payment_no] = true; });   // Drop 19.69
  Store.all('fin.open_item').forEach(function (x) {
    if (x.kind === 'receipt' && bounced[x.document_no]) return;   // a returned cheque's receipt is closed by its reversal
    if (x.kind === 'payment' && x.side === 'payable' && returned[x.document_no]) return;   // so is a payment the bank gave back
    var amt = dtNum_(x.amount), expect = amt >= 0 ? r2(amt - (to[x.id] || 0) + (from[x.id] || 0)) : r2(amt + (from[x.id] || 0) - (to[x.id] || 0));
    if (Math.abs(expect - dtNum_(x.balance)) > 0.01) issues.push((x.side === 'payable' ? 'Payable ' : 'Receivable ') + x.document_no + ': balance ₹' + dtNum_(x.balance) + ', allocations say ₹' + expect);
  });
  // 3. stock balances match the stock ledger
  var mv = {};
  Store.all('purchase.stock_ledger').forEach(function (m) { var k = m.item_id + '|' + m.location_id + '|' + (m.lot_id || ''); var t = mv[k] = mv[k] || { q: 0, v: 0 }; t.q += dtNum_(m.qty_in) - dtNum_(m.qty_out); t.v += dtNum_(m.value); });
  var items = dtItemsById_();
  Store.all('purchase.stock_balance').forEach(function (b) {
    var k = b.item_id + '|' + b.location_id + '|' + (b.lot_id || ''), t = mv[k] || { q: 0, v: 0 };
    if (Math.abs(t.q - dtNum_(b.on_hand)) > 1e-6) issues.push('Stock of ' + (items[b.item_id] || {}).name + ': ' + dtNum_(b.on_hand) + ' on hand, the ledger says ' + Math.round(t.q * 10000) / 10000);
    else if (Math.abs(t.v - dtNum_(b.value)) > 1) issues.push('Stock value of ' + (items[b.item_id] || {}).name + ': ₹' + dtNum_(b.value) + ', the ledger says ₹' + r2(t.v));
  });
  // 4. the edit log's hash chain: since the last good check each night, the whole log on Sundays
  var chain = dtAuditChain_(full || new Date().getDay() === 0);
  if (!chain.valid) issues.push('Edit log: ' + chain.problem);
  Tx._raw('wf.audit_heartbeat', [{ company_id: user.companyId, checked_at: new Date(), last_seq: chain.lastSeq, rows_since_last: chain.since, chain_valid: chain.valid, writer_enabled: true }]);
  if (issues.length) Tx.run('integrity_report', user, function (tx) {
    var who = Store.find('mdm.user', function (u) { return dtBool_(u.is_protected); }).concat(dtUsersInRole_('ACC_MGR')).concat(dtUsersInRole_('OWNER'));
    who.forEach(function (u) { dtNotify_(tx, u.id, 'Nightly check found ' + issues.length + ' problem' + (issues.length > 1 ? 's' : '') + ': ' + issues.slice(0, 5).join('; ') + (issues.length > 5 ? '; …' : ''), ''); });
  });
  return { issues: issues.length, first: issues.slice(0, 5), chainRows: chain.since };
}

/** 9 Dec 2026: every break in the whole edit log, not only the first (owner only: clasp run auditChainBreaks, or the editor).
 *  Kinds: gap (a seq missing), twice (a seq written twice), follow (prev_hash is not the row before's hash), changed (the row's own hash is wrong).
 *  A break accepted with acceptAuditBreak is listed with accepted: true. */
function auditChainBreaks() {
  dtOwnerOnly_();
  var out = Store.acrossCompanies(function () { return (typeof dtAside_ === 'function' && dtAside_()) ? Store.withAside(dtAuditBreaks_) : dtAuditBreaks_(); });
  try { console.log(JSON.stringify(out, null, 1)); } catch (e) {}
  return JSON.stringify(out);
}
function dtOwnerOnly_() {
  var me = Session.getEffectiveUser().getEmail(), caller = ''; try { caller = Session.getActiveUser().getEmail(); } catch (e) { caller = ''; }
  if (!caller || caller !== me) throw new Error('Only the owner of this script may ask');
}
function dtRowHash_(o) {
  var at = o.logged_at instanceof Date ? o.logged_at.toISOString() : new Date(o.logged_at).toISOString();
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, [o.seq, at, o.user_id, o.schema_table, o.record_id, o.action, o.before, o.after, o.reason, o.tx_ref, o.prev_hash].join('|'), Utilities.Charset.UTF_8));
}
/** The breaks the owner accepted: script property AUDIT_BREAKS_OK, [{seq, prev, why, at}]. Only a script owner can set it. */
function dtAuditOk_() { try { return JSON.parse(dtProps_().getProperty('AUDIT_BREAKS_OK') || '[]'); } catch (e) { return []; } }
function dtAuditOkAt_(ok, o) { return ok.some(function (b) { return Number(b.seq) === dtNum_(o.seq) && b.prev === o.prev_hash; }); }
function dtAuditBreaks_() {
  var rows = Store.all('wf.audit_log', true).slice().sort(function (a, b) { return dtNum_(a.seq) - dtNum_(b.seq); }), ok = dtAuditOk_(), out = [], prev = null;
  rows.forEach(function (o) {
    var seq = dtNum_(o.seq), b = { seq: seq, table: o.schema_table, action: o.action, at: String(o.logged_at), tx: o.tx_ref };
    if (prev && seq === dtNum_(prev.seq)) out.push(Object.assign({ kind: 'twice' }, b));
    else if (prev && seq !== dtNum_(prev.seq) + 1) out.push(Object.assign({ kind: 'gap', missing: (dtNum_(prev.seq) + 1) + (seq - 1 > dtNum_(prev.seq) + 1 ? '–' + (seq - 1) : '') }, b));
    if (prev && seq === dtNum_(prev.seq) + 1 && o.prev_hash !== prev.row_hash)
      out.push(Object.assign({ kind: 'follow', prev: o.prev_hash, prevRowHash: prev.row_hash, prevIsSomeRow: rows.some(function (r) { return r.row_hash === o.prev_hash; }), accepted: dtAuditOkAt_(ok, o) }, b));
    if (dtRowHash_(o) !== o.row_hash) out.push(Object.assign({ kind: 'changed' }, b));
    prev = o;
  });
  return { rows: rows.length, lastSeq: rows.length ? dtNum_(rows[rows.length - 1].seq) : 0, breaks: out, accepted: ok };
}

/** Recompute the edit log's hashes from the last good heartbeat on; any edit, deletion or insertion breaks the chain. */
function dtAuditChain_(full) {
  // one chain for the whole group: it is checked across every company (Drop 8.6.1)
  if (Store._co) return Store.acrossCompanies(function () { return dtAuditChain_(full); });
  if (full && !Store._whole && typeof dtAside_ === 'function' && dtAside_()) return Store.withAside(function () { return dtAuditChain_(full); });   // Drop 12.4
  var hb = full ? null : Store.all('wf.audit_heartbeat').filter(function (h) { return dtBool_(h.chain_valid); }).sort(function (a, b) { return dtNum_(b.last_seq) - dtNum_(a.last_seq); })[0];
  var start = hb ? dtNum_(hb.last_seq) : 0;
  var rows = Store.all('wf.audit_log', true).filter(function (a) { return dtNum_(a.seq) >= start; }).sort(function (a, b) { return dtNum_(a.seq) - dtNum_(b.seq); });
  var prev = null, last = start, ok = dtAuditOk_(), took = [];
  for (var i = 0; i < rows.length; i++) {
    var o = rows[i], seq = dtNum_(o.seq);
    if (prev && seq !== dtNum_(prev.seq) + 1) return { valid: false, problem: 'row ' + (dtNum_(prev.seq) + 1) + ' is missing', lastSeq: last, since: i };
    // a break the script's owner accepted (acceptAuditBreak) passes only for that row and the exact hash it points to; the row's own hash is still checked
    if (prev && o.prev_hash !== prev.row_hash) {
      if (!dtAuditOkAt_(ok, o)) return { valid: false, problem: 'row ' + seq + ' does not follow row ' + prev.seq, lastSeq: last, since: i };
      took.push(ok.filter(function (b) { return Number(b.seq) === seq; })[0]);
    }
    if (seq > start || !hb) {
      var at = o.logged_at instanceof Date ? o.logged_at.toISOString() : new Date(o.logged_at).toISOString();
      var h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, [o.seq, at, o.user_id, o.schema_table, o.record_id, o.action, o.before, o.after, o.reason, o.tx_ref, o.prev_hash].join('|'), Utilities.Charset.UTF_8));
      if (h !== o.row_hash) return { valid: false, problem: 'row ' + seq + ' (' + o.schema_table + ', ' + o.action + ') was changed after it was written', lastSeq: last, since: i };
    }
    prev = o; last = seq;
  }
  return { valid: true, lastSeq: last, since: rows.length, accepted: took.map(function (b) { return { seq: Number(b.seq), why: b.why, at: b.at }; }) };
}

/** 9 Dec 2026: accept one break in the edit-log chain (owner only, from the editor or clasp run with [seq, why]).
 *  Only a row whose prev_hash points at no row of the log (a write that was lost, as on 7 Dec 2026 before dtUnlock_) is accepted;
 *  a missing, doubled or changed row never is. Nothing in the log is rewritten: the break stays visible in auditChainBreaks and the Audit room. */
function acceptAuditBreak(seq, why) { try { return acceptAuditBreakRun_.apply(this, arguments); } finally { dtFlushRenew_(); } }   // Drop 24.5: writes sent, then their marks renewed
function acceptAuditBreakRun_(seq, why) {
  dtOwnerOnly_();
  seq = Number(seq); why = String(why || '').trim();
  if (!seq || why.length < 10) throw new Error('Give the row number and why it is accepted (at least 10 characters)');
  var rep = JSON.parse(auditChainBreaks()), b = rep.breaks.filter(function (x) { return x.seq === seq; });
  if (!b.length) throw new Error('Row ' + seq + ' has no break');
  if (b.some(function (x) { return x.kind !== 'follow'; }) || b[0].prevIsSomeRow) throw new Error('Row ' + seq + ': only a row that points at a lost row can be accepted (' + b.map(function (x) { return x.kind; }).join(', ') + ')');
  var ok = dtAuditOk_().filter(function (x) { return Number(x.seq) !== seq; });
  ok.push({ seq: seq, prev: b[0].prev, why: why, at: new Date().toISOString() });
  dtProps_().setProperty('AUDIT_BREAKS_OK', JSON.stringify(ok));
  return 'Accepted the break at row ' + seq + ': ' + why;
}

// ---------------------------------------------------------------- backup
function dtBackup_(user, today) {
  if (Config.setting(user.companyId, 'backup.enabled', 'yes') !== 'yes') return 'off';
  today = today || new Date();
  var stamp = Utilities.formatDate(today, 'Asia/Kolkata', 'yyyy-MM-dd'), keep = dtNum_(Config.setting(user.companyId, 'backup.keep_days', '14'));
  var folder = DriveApp.getFolderById(dtProps_().getProperty('BACKUP_FOLDER_ID'));
  var have = {}, it = folder.getFiles(), old = [];
  while (it.hasNext()) {
    var f = it.next(), m = String(f.getName()).match(/ (\d{4}-\d{2}-\d{2})$/);
    if (!m) continue;
    have[f.getName()] = true;
    if ((today - new Date(m[1] + 'T00:00:00+05:30')) / 86400000 > keep) old.push(f);
  }
  var ids = [Config.configSS().getId()], files = Config.files(), made = 0;
  Object.keys(files).forEach(function (k) { if (ids.indexOf(files[k]) < 0) ids.push(files[k]); });
  ids.forEach(function (id) {
    var src = DriveApp.getFileById(id), name = src.getName() + ' ' + stamp;
    if (have[name]) return;
    src.makeCopy(name, folder); made++;
  });
  old.forEach(function (f) { f.setTrashed(true); });
  return { copied: made, removed: old.length };
}

// ---------------------------------------------------------------- reminders
/**
 * Jobs 10 (ported from the Purchase & Stores app's pass 10): a notice or e-mail the nightly job sends once a day goes once a day a
 * company, so a nightly run started again (by hand, or after a step failed) does not tell everyone twice. The day it went is kept in
 * a script property per kind and company.
 */
function dtSentToday_(what, companyId, today) { try { return dtProps_().getProperty('SENT_' + what + '_' + companyId) === dtYmd_(dtDay_(today)); } catch (e) { return false; } }
function dtMarkSent_(what, companyId, today) { try { dtProps_().setProperty('SENT_' + what + '_' + companyId, dtYmd_(dtDay_(today))); } catch (e) {} }

function dtReminders_(user, today) {
  if (Config.setting(user.companyId, 'reminders.enabled', 'yes') !== 'yes') return 'off';
  today = dtDay_(today);
  if (dtSentToday_('reminders', user.companyId, today)) return 'sent today already';   // Jobs 10
  var soon = dtAddDays_(today, dtNum_(Config.setting(user.companyId, 'reminders.payables_days', '3'))), out = { payables: 0, receivables: 0 };
  var payOn = dtPartOn_(user.companyId, 'bills') || dtPartOn_(user.companyId, 'accounts');   // Drop 22: vendor payment (and MSME) reminders go with supplier bills or with Accounts' expense bills
  var due = !payOn ? [] : Store.find('fin.open_item', function (x) { return x.side === 'payable' && (x.kind === 'bill' || x.kind === 'opening') && dtNum_(x.balance) > 0.005 && (dtDay_(x.due_date) <= soon || (x.msme_deadline && dtDay_(x.msme_deadline) <= dtAddDays_(today, 5))); })
    .sort(function (a, b) { return (b.msme_deadline ? 1 : 0) - (a.msme_deadline ? 1 : 0) || new Date(a.due_date) - new Date(b.due_date); });
  var late = [];
  if (today.getDay() === dtNum_(Config.setting(user.companyId, 'reminders.weekday', '1'))) {
    var by = {};
    Store.find('fin.open_item', function (x) { return x.side === 'receivable' && (x.kind === 'invoice' || x.kind === 'charge' || x.kind === 'opening') && dtNum_(x.balance) > 0.005 && dtDay_(x.due_date) < today; })
      .forEach(function (x) { by[x.party_id] = Ledger.r2((by[x.party_id] || 0) + dtNum_(x.balance)); });
    late = Object.keys(by).map(function (k) { return { name: dtParty_(k).name, amt: by[k] }; }).sort(function (a, b) { return b.amt - a.amt; });
  }
  if (!due.length && !late.length) return out;
  Tx.run('reminders', user, function (tx) {
    if (due.length) {
      var total = due.reduce(function (s, x) { return s + dtNum_(x.balance); }, 0), msme = due.filter(function (x) { return x.msme_deadline; }).length;
      var text = due.length + ' bill' + (due.length > 1 ? 's' : '') + ' to pay by ' + Utilities.formatDate(soon, 'Asia/Kolkata', 'dd-MM-yyyy') + ' (₹' + Ledger.r2(total).toLocaleString('en-IN') + ')' + (msme ? ', ' + msme + ' to MSME vendors with a 45-day legal limit' : '') +
        ': ' + due.slice(0, 5).map(function (x) { return dtParty_(x.party_id).name + ' ' + x.document_no; }).join(', ');
      dtUsersWith_(user, 'fin.payment.create').forEach(function (u) { dtNotify_(tx, u.id, text, 'pay'); });
      out.payables = due.length;
    }
    if (late.length) {
      var t2 = late.length + ' customer' + (late.length > 1 ? 's' : '') + ' overdue (₹' + Ledger.r2(late.reduce(function (s, x) { return s + x.amt; }, 0)).toLocaleString('en-IN') + '): ' + late.slice(0, 8).map(function (x) { return x.name + ' ₹' + x.amt.toLocaleString('en-IN'); }).join(', ');
      dtUsersInRole_('ACC_MGR').concat(dtUsersInRole_('SALES_MGR')).forEach(function (u) { dtNotify_(tx, u.id, t2, 'collect'); });
      out.receivables = late.length;
    }
  });
  dtMarkSent_('reminders', user.companyId, today);
  return out;
}

// ---------------------------------------------------------------- Drop 7: approval reminders
/**
 * Hourly. An approval waiting longer than approvals.remind_hours since it was raised (or last reminded) is reminded to
 * the people it waits for; after approvals.escalate_hours the next level up is told as well (once).
 */
function dtApprovalReminders_(user, now) {
  now = now ? new Date(now) : new Date();
  var remindH = dtNum_(Config.setting(user.companyId, 'approvals.remind_hours', '24')), escH = dtNum_(Config.setting(user.companyId, 'approvals.escalate_hours', '48'));
  if (!(remindH > 0)) return 'off';
  var company = Store.get('mdm.company', user.companyId) || Store.all('mdm.company')[0], levels = {};
  var levelOf = function (uid) { if (!(uid in levels)) { var u = Store.get('mdm.user', uid); levels[uid] = u ? Auth.context(u, company, '').level : 'L4'; } return levels[uid]; };
  var approvers = null, out = { reminded: 0, escalated: 0 };
  var reqs = Store.find('wf.approval_request', function (r) { return ['submitted', 'in_review'].indexOf(r.status) >= 0 && !r.deleted_at; });
  if (!reqs.length) return 'none waiting';
  Tx.run('approval_reminders', user, function (tx) {
    reqs.forEach(function (r) {
      var steps = Store.find('wf.approval_step', function (s) { return s.approval_request_id === r.id && !s.decision && !s.deleted_at; });
      if (!steps.length) return;
      var raised = new Date(r.submitted_at || r.created_at), last = r.reminded_at ? new Date(r.reminded_at) : raised, ch = {};
      var doc = r.source_table ? Store.get(r.source_table, r.source_id) : null, no = '';
      if (doc) Object.keys(doc).some(function (k) { if (/_no$/.test(k) && doc[k] && k !== 'vendor_bill_no') { no = doc[k]; return true; } return false; });
      var what = (no || (r.source_table || '').split('.').pop().replace(/_/g, ' ')) + (dtNum_(r.value) ? ' (₹' + dtNum_(r.value).toLocaleString('en-IN') + ')' : '');
      var hours = Math.floor((now - raised) / 36e5);
      if ((now - last) / 36e5 >= remindH) {
        steps.forEach(function (s) { dtNotify_(tx, s.assignee_user_id, 'Reminder: ' + what + ' has waited ' + hours + ' hours for your approval', 'approvals'); });
        ch.reminded_at = now; ch.reminder_count = dtNum_(r.reminder_count) + 1; out.reminded++;
      }
      if (escH > 0 && !r.escalated_at && (now - raised) / 36e5 >= escH) {
        var best = steps.map(function (s) { return levelOf(s.assignee_user_id); }).sort()[0] || 'L4', waiting = {};
        steps.forEach(function (s) { waiting[s.assignee_user_id] = true; });
        approvers = approvers || dtUsersWith_(user, 'wf.approval_request.approve');
        var up = approvers.filter(function (u) { return !waiting[u.id] && u.id !== r.raised_by && levelOf(u.id) < best; });
        var top = up.map(function (u) { return levelOf(u.id); }).sort().reverse()[0];   // the nearest level above
        up.filter(function (u) { return levelOf(u.id) === top; }).forEach(function (u) {
          dtNotify_(tx, u.id, 'Escalated: ' + what + ' has waited ' + hours + ' hours for ' + steps.map(function (s) { return (Store.get('mdm.user', s.assignee_user_id) || {}).display_name; }).join(', '), 'approvals');
        });
        ch.escalated_at = now; out.escalated++;
      }
      if (Object.keys(ch).length) tx.update('wf.approval_request', r.id, ch);
    });
  });
  return out.reminded + ' reminded, ' + out.escalated + ' escalated';
}
