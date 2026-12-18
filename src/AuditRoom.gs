/**
 * Drop 10.9 (design work/drop10/accounts-design.md): audit.
 * - Outside auditor: a sign-in with the role Statutory Auditor (reads, raises queries, changes nothing else) whose role ends by itself
 *   on the date given (mdm.user_role.valid_to; fin.audit_engagement). Given, extended and ended by management.
 * - Queries (fin.audit_query, fin.audit_reply): about an entry, a ledger or anything; answered by Accounts with papers (Drive › audit);
 *   closed only by who raised it or an auditor.
 * - Scrutiny: unusual entries of a year by fixed rules (AUD_RULES_). Audit trail: the edit log by date, person and action, with the
 *   check that its chain is whole. Balance confirmations to customers and vendors with their replies.
 * - Audit data: figures for the tax audit report (Form 26) and CARO 2020 by topic, with the company's note and the auditor's remark.
 *   Audit pack: the year in one Excel file (made in the page from au.pack).
 */
var AUDIT_ACTIONS = {
  'au.get': { p: 'fin.audit_query.view', fn: function (p, u) { return apiAudGet_(p, u); } },
  'au.invite': { p: 'fin.audit_engagement.invite', fn: function (p, u) { return apiAudInvite_(p, u); } },
  'au.until': { p: 'fin.audit_engagement.invite', fn: function (p, u) { return apiAudUntil_(p, u); } },
  'au.end': { p: 'fin.audit_engagement.invite', fn: function (p, u) { return apiAudEnd_(p, u); } },
  'au.query': { p: 'fin.audit_query.create', fn: function (p, u) { return apiAudQuery_(p, u); } },
  'au.one': { p: 'fin.audit_query.view', fn: function (p, u) { return apiAudOne_(p, u); } },
  'au.reply': { any: ['fin.audit_query.create', 'fin.audit_reply.create'], fn: function (p, u) { return apiAudReply_(p, u); } },
  'au.close': { p: 'fin.audit_query.view', fn: function (p, u) { return apiAudClose_(p, u); } },
  'au.file': { p: 'fin.audit_query.view', fn: function (p, u) { return apiAudFile_(p, u); } },
  'au.scrutiny': { p: 'fin.statement.view', fn: function (p, u) { return apiAudScrutiny_(p, u); } },
  'au.trail': { p: 'wf.audit_log.view', fn: function (p, u) { return apiAudTrail_(p, u); } },
  'au.chain': { p: 'wf.audit_log.view', fn: function (p, u) { return dtAuditChain_(true); } },
  'au.conf': { p: 'fin.balance_confirmation.view', fn: function (p, u) { return apiAudConf_(p, u); } },
  'au.confMake': { p: 'fin.balance_confirmation.create', fn: function (p, u) { return apiAudConfMake_(p, u); } },
  'au.confSend': { p: 'fin.balance_confirmation.edit', fn: function (p, u) { return apiAudConfSend_(p, u); } },
  'au.confReply': { p: 'fin.balance_confirmation.edit', fn: function (p, u) { return apiAudConfReply_(p, u); } },
  'au.notes': { p: 'fin.statement.view', fn: function (p, u) { return apiAudNotes_(p, u); } },
  'au.noteSave': { any: ['fin.audit_note.edit', 'fin.audit_note.remark'], fn: function (p, u) { return apiAudNoteSave_(p, u); } },
  'au.pack': { p: 'fin.statement.view', fn: function (p, u) { return apiAudPack_(p, u); } }
};
function dtAudErr_(f, m) { return new DtError('invalid', 'invalid', [{ field: f, message: m }]); }
function dtAudIs_(user) { return user.roles.indexOf('STAT_AUDITOR') >= 0; }
function dtAudYear_(user, p) {
  var ys = dtPeYearRows_(user), y = ys.filter(function (x) { return x.name === p.year; })[0], t = dtDay_();
  if (!y) y = ys.filter(function (x) { return dtDay_(x.start_date) <= t && dtDay_(x.end_date) >= t; })[0] || ys[ys.length - 1]; if (!y) throw new DtError('period', 'There is no financial year');
  return { row: y, name: y.name, start: dtDay_(y.start_date), end: dtDay_(y.end_date), to: dtDay_(y.end_date) < t ? dtDay_(y.end_date) : t, names: ys.filter(function (x) { return dtDay_(x.start_date) <= t; }).map(function (x) { return x.name; }).reverse() };
}
function dtAudEnd_(d) { d = dtDay_(d); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59); }

/* ---------------------------------------------------------------- home, access */
function apiAudGet_(p, user) {
  var Y = dtAudYear_(user, p), names = dtNames_(), can = function (x) { return user.can(x); };
  return { year: Y.name, years: Y.names, today: dtYmd_(dtDay_()), from: dtYmd_(Y.start), to: dtYmd_(Y.to), auditor: dtAudIs_(user),
    queries: Store.find('fin.audit_query', function (q) { return q.company_id === user.companyId && q.fiscal_year === Y.name; }).sort(function (a, b) { return dtNum_(b.query_no) - dtNum_(a.query_no); }).map(function (q) { return dtAudQOut_(q, names, user); }),
    access: can('fin.audit_engagement.invite') ? Store.find('fin.audit_engagement', function (e) { return e.company_id === user.companyId; }).map(function (e) {
      var u = Store.get('mdm.user', e.user_id) || {}; return { id: e.id, version: e.version, name: u.display_name || '', login: u.login || '', firm: e.firm, year: e.fiscal_year, from: dtYmd_(e.from_date), until: dtYmd_(e.until_date), status: e.status === 'active' && dtDay_(e.until_date) < dtDay_() ? 'ended' : e.status, by: names[e.invited_by] || '', reason: e.end_reason || '' };
    }).reverse() : [],
    ledgers: can('fin.audit_query.create') ? Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).map(function (l) { return { id: l.id, name: l.code + ' ' + l.name }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }) : [],
    can: { invite: can('fin.audit_engagement.invite'), ask: can('fin.audit_query.create'), fs: can('fin.statement.view'), trail: can('wf.audit_log.view'), conf: can('fin.balance_confirmation.view'), confMake: can('fin.balance_confirmation.create'), confEdit: can('fin.balance_confirmation.edit'), note: can('fin.audit_note.edit'), remark: dtAudIs_(user) && can('fin.audit_note.remark') } };
}
/** au.invite {name, login, firm, year, until}: makes the sign-in; the PIN and password are shown once. */
function apiAudInvite_(p, user) {
  var errs = [], name = String(p.name || '').trim(), login = String(p.login || '').trim().toLowerCase(), firm = String(p.firm || '').trim(), until = dtDateIn_(p.until), t = dtDay_(), Y = dtAudYear_(user, p);
  if (!name) errs.push({ field: 'name', message: 'msg.required' }); if (!firm) errs.push({ field: 'firm', message: 'msg.required' });
  if (!/^\d{10}$/.test(login) && !/^\S+@\S+\.\S+$/.test(login)) errs.push({ field: 'login', message: 'A 10-digit mobile or an email' });
  if (!until || until === 'bad' || until <= t || until > dtAddDays_(t, 400)) errs.push({ field: 'until', message: 'A date after today, within 400 days' });
  if (login && Store.all('mdm.user').some(function (u) { return String(u.login).toLowerCase() === login; })) errs.push({ field: 'login', message: 'Someone signs in with this already' });
  var role = Store.find('mdm.role', function (r) { return r.code === 'STAT_AUDITOR'; })[0]; if (!role) throw new DtError('setup', 'Run setupAll first');
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var ts = dtTempSecrets_();
  Tx.run('auditor_invite', user, function (tx) {
    var u = tx.insert('mdm.user', Object.assign({ login: login, display_name: name, user_kind: 'auditor', auth_method: 'pin', employee_id: '', mfa_enabled: false, ui_language: 'en', default_branch_id: user.branchId, failed_attempts: 0, is_protected: false, status: 'active' }, ts.fields));
    tx.insert('mdm.user_role', { user_id: u.id, role_id: role.id, company_id: user.companyId, branch_id: '', valid_from: new Date(), valid_to: dtAudEnd_(until) });
    var e = tx.insert('fin.audit_engagement', { user_id: u.id, firm: firm, fiscal_year: Y.name, from_date: t, until_date: until, invited_by: user.id, end_reason: '', status: 'active' });
    tx.log('fin.audit_engagement', e.id, 'access', firm + ', ' + name + ' until ' + dtFmt_(until));
  });
  return Object.assign(apiAudGet_(p, user), { tempPin: ts.pin, tempPassword: ts.password });
}
function dtAudEng_(user, id) { var e = Store.get('fin.audit_engagement', id); if (!e || e.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return e; }
function dtAudRoles_(e) { var role = Store.find('mdm.role', function (r) { return r.code === 'STAT_AUDITOR'; })[0] || {}; return Store.find('mdm.user_role', function (x) { return x.user_id === e.user_id && x.role_id === role.id && x.company_id === e.company_id; }).sort(function (a, b) { return new Date(b.valid_from) - new Date(a.valid_from); }); }
function apiAudUntil_(p, user) {
  var e = dtAudEng_(user, p.id), until = dtDateIn_(p.until), t = dtDay_(), r = dtAudRoles_(e)[0]; if (e.status !== 'active') throw new DtError('invalid', 'This access is ended: give it again');
  if (!until || until === 'bad' || until <= t || until > dtAddDays_(t, 400)) throw dtAudErr_('until', 'A date after today, within 400 days');
  Tx.run('auditor_until', user, function (tx) {
    if (r && dtRoleCurrent_(r, new Date())) tx.update('mdm.user_role', r.id, { valid_to: dtAudEnd_(until) }); else tx.insert('mdm.user_role', { user_id: e.user_id, role_id: r.role_id, company_id: user.companyId, branch_id: '', valid_from: new Date(), valid_to: dtAudEnd_(until) });
    tx.update('fin.audit_engagement', e.id, { until_date: until }, p.version); tx.log('fin.audit_engagement', e.id, 'access', 'Until ' + dtFmt_(until));
  });
  return apiAudGet_(p, user);
}
function apiAudEnd_(p, user) {
  var e = dtAudEng_(user, p.id), why = String(p.reason || '').trim(); if (!why) throw dtAudErr_('reason', 'Say why');
  Tx.run('auditor_end', user, function (tx) {
    dtAudRoles_(e).forEach(function (r) { if (dtRoleCurrent_(r, new Date())) tx.update('mdm.user_role', r.id, { valid_to: new Date() }); });
    tx.update('fin.audit_engagement', e.id, { status: 'ended', end_reason: why }, p.version); tx.log('fin.audit_engagement', e.id, 'access', 'Ended: ' + why);
  });
  Auth.endSessions(e.user_id, 'disabled');
  return apiAudGet_(p, user);
}

/* ---------------------------------------------------------------- queries */
function dtAudQOut_(q, names, user) {
  var je = q.journal_entry_id ? Store.get('fin.journal_entry', q.journal_entry_id) : null, l = q.ledger_id ? Store.get('mdm.ledger', q.ledger_id) : null;
  return { id: q.id, version: q.version, no: dtNum_(q.query_no), subject: q.subject, question: q.question, amount: dtNum_(q.amount), entryId: q.journal_entry_id || '', entry: je ? je.voucher_no : '', source: je ? dtJournalSource_(je) : null, ledger: l ? l.code + ' ' + l.name : '', by: names[q.raised_by] || '', at: q.created_at, status: q.status, closingNote: q.closing_note || '', closedBy: names[q.closed_by] || '',
    canClose: q.status !== 'closed' && (q.raised_by === user.id || (dtAudIs_(user) && user.can('fin.audit_query.close'))), canReply: q.status !== 'closed' && (user.can('fin.audit_query.create') || user.can('fin.audit_reply.create')) };
}
function dtAudQ_(user, id) { var q = Store.get('fin.audit_query', id); if (!q || q.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return q; }
/** au.query {year, subject, question, amount, entryId, ledgerId}. */
function apiAudQuery_(p, user) {
  var errs = [], s = String(p.subject || '').trim().slice(0, 120), qn = String(p.question || '').trim().slice(0, 2000), Y = dtAudYear_(user, p);
  if (!s) errs.push({ field: 'subject', message: 'msg.required' }); if (!qn) errs.push({ field: 'question', message: 'msg.required' });
  if (p.entryId && !Store.get('fin.journal_entry', p.entryId)) errs.push({ field: 'entryId', message: 'Not found' }); if (p.ledgerId && !Store.get('mdm.ledger', p.ledgerId)) errs.push({ field: 'ledgerId', message: 'Pick a ledger' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('audit_query', user, function (tx) {
    var no = Store.find('fin.audit_query', function (q) { return q.company_id === user.companyId && q.fiscal_year === Y.name; }).reduce(function (m, q) { return Math.max(m, dtNum_(q.query_no)); }, 0) + 1;
    var q = tx.insert('fin.audit_query', { query_no: no, fiscal_year: Y.name, subject: s, question: qn, amount: p.amount === '' || p.amount == null ? '' : dtNum_(p.amount), journal_entry_id: p.entryId || '', ledger_id: p.ledgerId || '', raised_by: user.id, status: 'open' });
    tx.log('fin.audit_query', q.id, 'update', 'Query ' + no + ': ' + s);
    dtUsersWith_(user, 'fin.audit_reply.create').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Audit query ' + no + ': ' + s, 'auditRoom'); });
  });
  return apiAudGet_(p, user);
}
function apiAudOne_(p, user) {
  var q = dtAudQ_(user, p.id), names = dtNames_(), o = dtAudQOut_(q, names, user);
  o.replies = Store.find('fin.audit_reply', function (r) { return r.audit_query_id === q.id; }).sort(function (a, b) { return new Date(a.replied_at) - new Date(b.replied_at); }).map(function (r) { return { id: r.id, body: r.body, by: names[r.replied_by] || '', at: r.replied_at, files: dtPayJson_(r.attachments, []).map(function (a) { return { fileId: a.fileId, name: a.name }; }) }; });
  return o;
}
function apiAudReply_(p, user) {
  var q = dtAudQ_(user, p.id), body = String(p.body || '').trim().slice(0, 4000), errs = [], made = []; if (q.status === 'closed') throw new DtError('invalid', 'This query is closed');
  if (!body) errs.push({ field: 'body', message: 'msg.required' });
  var files = dtVoucherFilesIn_(p.files, errs); if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (files.length) {
    var root = dtDocsRoot_(), it = root.getFoldersByName('audit'), f = it.hasNext() ? it.next() : root.createFolder('audit');
    files.forEach(function (x) { var file = f.createFile(Utilities.newBlob(x.bytes, x.mime, x.name.replace(/\.[a-z0-9]+$/i, '') + '.' + x.ext)); made.push({ fileId: file.getId(), name: file.getName(), mime: x.mime, kb: x.kb }); });
  }
  var asker = q.raised_by === user.id || dtAudIs_(user);
  try {
    Tx.run('audit_reply', user, function (tx) {
      tx.insert('fin.audit_reply', { audit_query_id: q.id, body: body, replied_by: user.id, replied_at: new Date(), attachments: JSON.stringify(made) });
      tx.update('fin.audit_query', q.id, { status: asker ? 'open' : 'answered' });
      if (asker) dtUsersWith_(user, 'fin.audit_reply.create').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Audit query ' + q.query_no + ': more asked', 'auditRoom'); });
      else dtNotify_(tx, q.raised_by, 'Audit query ' + q.query_no + ' answered', 'auditRoom');
      tx.log('fin.audit_query', q.id, 'update', asker ? 'Asked again' : 'Answered');
    });
  } catch (e) { made.forEach(function (m) { try { DriveApp.getFileById(m.fileId).setTrashed(true); } catch (e2) { /* nothing to undo */ } }); throw e; }
  return apiAudOne_({ id: q.id }, user);
}
function apiAudClose_(p, user) {
  var q = dtAudQ_(user, p.id), note = String(p.note || '').trim(); if (!dtAudQOut_(q, {}, user).canClose) throw new DtError('no_access', 'Who raised it closes it');
  Tx.run('audit_close', user, function (tx) { tx.update('fin.audit_query', q.id, { status: 'closed', closed_by: user.id, closed_at: new Date(), closing_note: note }, p.version); tx.log('fin.audit_query', q.id, 'resolve', 'Closed' + (note ? ': ' + note : '')); });
  return apiAudOne_({ id: q.id }, user);
}
function apiAudFile_(p, user) {
  var r = Store.get('fin.audit_reply', p.replyId); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var a = dtPayJson_(r.attachments, []).filter(function (x) { return x.fileId === p.fileId; })[0]; if (!a) throw new DtError('not_found', 'Not found');
  var f; try { f = DriveApp.getFileById(a.fileId); } catch (e) { throw new DtError('not_found', 'The file is no longer in Drive'); }
  Tx.run('audit_file_open', user, function (tx) { tx.log('fin.audit_query', r.audit_query_id, 'export', 'Attachment opened: ' + a.name); });
  return { name: a.name, mime: a.mime, dataUrl: 'data:' + a.mime + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes()) };
}

/* ---------------------------------------------------------------- scrutiny */
function dtAudBook_(user, from, to) {
  var b = { es: [], by: {}, led: {}, lines: {} };
  Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).forEach(function (l) { b.led[l.id] = l; });
  Store.find('fin.journal_entry', function (e) { var d = dtDay_(e.posting_date); return e.company_id === user.companyId && d >= from && d <= to; }).forEach(function (e) { b.es.push(e); b.by[e.id] = e; });
  Store.find('fin.journal_line', function (l) { return b.by[l.journal_entry_id]; }).forEach(function (l) { (b.lines[l.journal_entry_id] = b.lines[l.journal_entry_id] || []).push(l); });
  b.es.sort(function (x, y) { return dtDay_(x.posting_date) - dtDay_(y.posting_date); });
  return b;
}
function dtAudTotal_(b, e) { return Ledger.r2((b.lines[e.id] || []).reduce(function (s, l) { return s + dtNum_(l.debit); }, 0)); }
function dtAudLimits_(user) { var n = function (k, d) { return dtNum_(Config.setting(user.companyId, k, d)); }; return { late: n('audit.late_days', '7'), round: n('audit.round_of', '10000'), cashPay: n('audit.cash_paid', '10000'), cashGot: n('audit.cash_received', '200000'), proof: n('audit.proof_above', '5000') }; }
/** au.scrutiny {year}: [{rule, count, amount, rows}]. */
function apiAudScrutiny_(p, user) { var Y = dtAudYear_(user, p); return { year: Y.name, years: Y.names, rules: dtAudScrutiny_(user, Y.start, Y.to, 200) }; }
function dtAudScrutiny_(user, from, to, cap) {
  var b = dtAudBook_(user, from, to), lim = dtAudLimits_(user), names = dtNames_(), hol = {}, out = [], vs = {}, sysIds = {};
  Store.find('mdm.user', function (u) { return dtBool_(u.is_protected); }).forEach(function (u) { sysIds[u.id] = true; });
  if (Config.has('mdm.holiday_calendar')) Store.find('mdm.holiday_calendar', function (h) { return h.company_id === user.companyId && h.status === 'active' && h.applies_to === 'all'; }).forEach(function (h) { hol[dtYmd_(h.holiday_date)] = h.name; });
  Store.find('fin.voucher', function (v) { return v.company_id === user.companyId && v.status === 'posted'; }).forEach(function (v) { vs[v.id] = v; });
  var row = function (e, extra) { return { entryId: e.id, source: dtJournalSource_(e), no: e.voucher_no, date: dtYmd_(e.posting_date), text: e.narration || '', amount: dtAudTotal_(b, e), by: sysIds[e.posted_by] ? 'System' : names[e.posted_by] || '', note: extra || '' }; };
  var add = function (rule, list) { out.push({ rule: rule, count: list.length, amount: list.reduce(function (s, r) { return Ledger.r2(s + r.amount); }, 0), rows: list.slice(0, cap) }); };
  var hand = b.es.filter(function (e) { return e.source_table === 'fin.voucher' && vs[e.source_id]; });
  add('s_control', hand.filter(function (e) { return vs[e.source_id].kind === 'journal' && (b.lines[e.id] || []).some(function (l) { return ACC_CONTROL_.indexOf((b.led[l.ledger_id] || {}).ledger_type) >= 0; }); }).map(function (e) { return row(e); }));
  add('s_samehand', hand.filter(function (e) { var v = vs[e.source_id]; return v.created_by && v.created_by === v.posted_by && !sysIds[v.created_by] && v.kind !== 'opening'; }).map(function (e) { return row(e); }));
  add('s_backdated', b.es.filter(function (e) { return e.voucher_type !== 'opening' && e.voucher_type !== 'closing' && dtFaDays_(e.posting_date, e.posted_at || e.created_at) > lim.late; }).map(function (e) { return row(e, String(dtFaDays_(e.posting_date, e.posted_at || e.created_at))); }));
  add('s_holiday', hand.filter(function (e) { return dtDay_(e.posting_date).getDay() === 0 || hol[dtYmd_(e.posting_date)]; }).map(function (e) { return row(e, hol[dtYmd_(e.posting_date)] || ''); }));
  add('s_round', hand.filter(function (e) { var t = dtAudTotal_(b, e); return vs[e.source_id].kind !== 'contra' && vs[e.source_id].kind !== 'opening' && lim.round > 0 && t >= lim.round && Math.abs(t % lim.round) < 0.005; }).map(function (e) { return row(e); }));
  var cash = dtAudCash_(user, b, from, to, lim), cr = function (x) { var e = b.by[x.id], r = row(e); r.amount = x.amount; return r; };
  add('s_cash_paid', cash.paid.map(cr)); add('s_cash_got', cash.got.map(cr)); add('s_negcash', cash.neg.map(cr));
  add('s_noproof', hand.filter(function (e) { var v = vs[e.source_id]; return v.kind !== 'contra' && v.kind !== 'opening' && !sysIds[v.created_by] && dtNum_(v.total_value) >= lim.proof && !dtPayJson_(v.attachments, []).length; }).map(function (e) { return row(e); }));
  var seen = {}, twice = [];
  b.es.forEach(function (e) {
    if (['opening', 'closing', 'stock', 'payroll', 'depreciation'].indexOf(e.voucher_type) >= 0) return;
    (b.lines[e.id] || []).forEach(function (l) { var t = (b.led[l.ledger_id] || {}).ledger_type; if (!(dtNum_(l.debit) >= 1) || t === 'tax' || t === 'stock' || t === 'round_off') return; var k = [l.ledger_id, l.party_id || '', dtNum_(l.debit), dtYmd_(e.posting_date), e.source_table].join('|'); if (seen[k] && seen[k] !== e.id) { var r = row(e, (b.by[seen[k]] || {}).voucher_no); r.amount = dtNum_(l.debit); twice.push(r); } else seen[k] = e.id; });
  });
  add('s_twice', twice);
  return out;
}
/** Cash in hand: paid to one party or ledger in a day above the limit, received from one above it, and days it went below nil. */
function dtAudCash_(user, b, from, to, lim) {
  var cash = {}, paid = {}, got = {}, o = { paid: [], got: [], neg: [] };
  Object.keys(b.led).forEach(function (k) { if (b.led[k].ledger_type === 'cash') cash[k] = true; });
  Store.find('mdm.bank_account', function (x) { return x.company_id === user.companyId && x.account_kind === 'cash'; }).forEach(function (x) { cash[x.ledger_id] = true; });
  b.es.forEach(function (e) {
    if (e.voucher_type === 'opening') return; var ls = b.lines[e.id] || [], c = ls.filter(function (l) { return cash[l.ledger_id]; }); if (!c.length) return;
    ls.forEach(function (l) {
      if (cash[l.ledger_id] || (b.led[l.ledger_id] || {}).ledger_type === 'bank') return; var k = dtYmd_(e.posting_date) + '|' + (l.party_id || l.employee_id || l.ledger_id);
      if (dtNum_(l.debit) && c.some(function (x) { return dtNum_(x.credit); })) { paid[k] = paid[k] || { id: e.id, amount: 0 }; paid[k].amount = Ledger.r2(paid[k].amount + dtNum_(l.debit)); }
      if (dtNum_(l.credit) && c.some(function (x) { return dtNum_(x.debit); })) { got[k] = got[k] || { id: e.id, amount: 0 }; got[k].amount = Ledger.r2(got[k].amount + dtNum_(l.credit)); }
    });
  });
  Object.keys(paid).forEach(function (k) { if (paid[k].amount > lim.cashPay) o.paid.push(paid[k]); }); Object.keys(got).forEach(function (k) { if (got[k].amount >= lim.cashGot) o.got.push(got[k]); });
  Object.keys(cash).forEach(function (id) {
    var bal = 0, early = {}; Store.find('fin.journal_entry', function (e) { return e.company_id === user.companyId && dtDay_(e.posting_date) < from; }).forEach(function (e) { early[e.id] = true; });
    Store.find('fin.journal_line', function (l) { return l.ledger_id === id && early[l.journal_entry_id]; }).forEach(function (l) { bal = Ledger.r2(bal + dtNum_(l.debit) - dtNum_(l.credit)); });
    var days = {}; b.es.forEach(function (e) { (b.lines[e.id] || []).forEach(function (l) { if (l.ledger_id !== id) return; var d = dtYmd_(e.posting_date); days[d] = days[d] || { n: 0, id: e.id }; days[d].n = Ledger.r2(days[d].n + dtNum_(l.debit) - dtNum_(l.credit)); days[d].id = e.id; }); });
    Object.keys(days).sort().forEach(function (d) { bal = Ledger.r2(bal + days[d].n); if (bal < -0.005) o.neg.push({ id: days[d].id, amount: -bal }); });
  });
  return o;
}

/* ---------------------------------------------------------------- audit trail */
/** au.trail {from, to, userId, act, table}: at most 1,000 rows, newest first, with the counts of the whole. */
function apiAudTrail_(p, user) {
  var from = p.from ? dtDay_(dtDateIn_(p.from)) : dtAddDays_(dtDay_(), -30), to = p.to ? dtAddDays_(dtDay_(dtDateIn_(p.to)), 1) : dtAddDays_(dtDay_(), 1), names = dtNames_(), hidden = {}, acts = {}, tabs = {}, who = {}, n = 0, rows = [];
  Store.all('mdm.user', true).forEach(function (u) { if (dtBool_(u.is_protected) && !user.isDigiTrans) hidden[u.id] = true; });
  var nm = function (a) { return hidden[a.user_id] || !a.user_id ? 'System' : names[a.user_id] || ''; };
  Store.find('wf.audit_log', function (a) { var d = new Date(a.logged_at); return d >= from && d < to; }).sort(function (x, y) { return dtNum_(y.seq) - dtNum_(x.seq); }).forEach(function (a) {
    if (typeof dtLogHidden_ === 'function' && dtLogHidden_(user, a)) return;   // final review I1: no R&D row for whoever does not see R&D
    if (typeof dtLogMask_ === 'function') a = dtLogMask_(user, a);   // Drop 19.78: a sealed quote's figures
    var w = hidden[a.user_id] ? 'system' : a.user_id || 'system'; who[w] = nm(a); tabs[a.schema_table] = true;
    if (p.userId && p.userId !== w) return; if (p.act && p.act !== a.action) return; if (p.table && p.table !== a.schema_table) return;
    n++; acts[a.action] = (acts[a.action] || 0) + 1;
    if (rows.length < 1000) rows.push({ seq: dtNum_(a.seq), at: a.logged_at, who: nm(a), table: a.schema_table, label: (Config.dd().tables[a.schema_table] || {}).label || a.schema_table, action: a.action, before: String(a.before || '').slice(0, 1500), after: String(a.after || '').slice(0, 1500), reason: a.reason || '' });
  });
  var hb = Store.all('wf.audit_heartbeat').filter(function (h) { var d = new Date(h.checked_at); return d >= from && d < to; });
  return { from: dtYmd_(from), to: dtYmd_(dtAddDays_(to, -1)), count: n, rows: rows, acts: Object.keys(acts).map(function (k) { return { action: k, n: acts[k] }; }).sort(function (a, b) { return b.n - a.n; }), people: Object.keys(who).map(function (k) { return { id: k, name: who[k] }; }), tables: Object.keys(tabs).sort().map(function (k) { return { id: k, name: (Config.dd().tables[k] || {}).label || k }; }),
    checks: hb.length, failed: hb.filter(function (h) { return !dtBool_(h.chain_valid); }).length, canExport: user.can('wf.audit_log.export') };
}

/* ---------------------------------------------------------------- balance confirmations */
/** The balance of each party on a day, from the journal: {partyId: plus = they owe us, or we owe them}. */
function dtAudBalances_(user, side, asOn) {
  var want = side === 'receivable' ? ['receivable_control', 'customer_advance'] : ['payable_control', 'vendor_advance'], led = {}, je = {}, out = {}, sign = side === 'receivable' ? 1 : -1;
  Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && want.indexOf(l.ledger_type) >= 0; }).forEach(function (l) { led[l.id] = true; });
  Store.find('fin.journal_entry', function (e) { return e.company_id === user.companyId && dtDay_(e.posting_date) <= asOn; }).forEach(function (e) { je[e.id] = true; });
  Store.find('fin.journal_line', function (l) { return led[l.ledger_id] && je[l.journal_entry_id] && l.party_id; }).forEach(function (l) { out[l.party_id] = Ledger.r2((out[l.party_id] || 0) + sign * (dtNum_(l.debit) - dtNum_(l.credit))); });
  return out;
}
function apiAudConf_(p, user) {
  var side = p.side === 'payable' ? 'payable' : 'receivable', Y = dtAudYear_(user, p), asOn = p.asOn ? dtDay_(dtDateIn_(p.asOn)) : Y.to, bal = dtAudBalances_(user, side, asOn), have = {}, co = dtCompanyNow_(), br = Store.get('mdm.branch', user.branchId) || {};
  Store.find('fin.balance_confirmation', function (c) { return c.company_id === user.companyId && c.side === side && dtDay_(c.as_on).getTime() === asOn.getTime(); }).forEach(function (c) { have[c.party_id] = c; });
  Object.keys(have).forEach(function (k) { if (bal[k] === undefined) bal[k] = 0; });
  var rows = Object.keys(bal).filter(function (k) { return Math.abs(bal[k]) > 0.005 || have[k]; }).map(function (k) {
    var pt = dtParty_(k), c = have[k], ad = dtBillAddr_(k) || {}, ct = dtPartyContacts_(k);
    return { partyId: k, name: pt.legal_name || pt.name || '', addr: [ad.address_line1, ad.city, ad.pin_code].filter(Boolean).join(', '), email: ct.email || '', now: bal[k], id: c ? c.id : '', version: c ? c.version : '', ours: c ? dtNum_(c.our_balance) : null, theirs: c && c.their_balance !== '' && c.their_balance != null ? dtNum_(c.their_balance) : null, sentOn: c && c.sent_on ? dtYmd_(c.sent_on) : '', how: c ? c.sent_how || '' : '', repliedOn: c && c.replied_on ? dtYmd_(c.replied_on) : '', note: c ? c.note || '' : '', status: c ? c.status : '' };
  }).sort(function (a, b) { return Math.abs(b.now) - Math.abs(a.now); });
  return { side: side, asOn: dtYmd_(asOn), rows: rows, company: { name: co.legal_name || co.trade_name || '', addr: [br.address_line1 || co.address_line1, br.city || co.city].filter(Boolean).join(', ') }, total: rows.reduce(function (s, r) { return Ledger.r2(s + r.now); }, 0) };
}
function apiAudConfMake_(p, user) {
  var d = apiAudConf_(p, user), ids = p.partyIds || [], list = d.rows.filter(function (r) { return ids.indexOf(r.partyId) >= 0 && !r.id; }); if (!list.length) throw dtAudErr_('partyIds', 'Tick the parties');
  Tx.run('confirmation_make', user, function (tx) { list.forEach(function (r) { tx.insert('fin.balance_confirmation', { party_id: r.partyId, side: d.side, as_on: dtDay_(d.asOn), our_balance: r.now, status: 'to_send' }); }); tx.log('fin.balance_confirmation', user.companyId, 'update', list.length + ' letters, ' + d.side + ', ' + d.asOn); });
  return apiAudConf_(p, user);
}
function dtAudC_(user, id) { var c = Store.get('fin.balance_confirmation', id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return c; }
/** au.confSend {ids, how: print | email}: one email a party; printed letters are only marked. */
function apiAudConfSend_(p, user) {
  var how = p.how === 'email' ? 'email' : 'print', ids = (p.ids || []).slice(0, 50), sent = 0, left = [], co = dtCompanyNow_(), name = co.legal_name || co.trade_name || '';
  if (!ids.length) throw dtAudErr_('ids', 'Tick the parties');
  if (how === 'email' && typeof MailApp === 'undefined') throw new DtError('setup', 'E-mail is not available here');
  ids.forEach(function (id) {
    var c = dtAudC_(user, id), pt = dtParty_(c.party_id); if (c.status === 'agreed' || c.status === 'differs') return;
    if (how === 'email') {
      var to = dtPartyContacts_(c.party_id).email; if (!to) { left.push(pt.name); return; }
      if (MailApp.getRemainingDailyQuota() <= 20) { left.push(pt.name); return; }
      var b = dtNum_(c.our_balance), owe = (c.side === 'receivable') === (b >= 0), amt = '₹' + Math.abs(b).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), esc = function (s) { return String(s || '').replace(/[&<>]/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[x]; }); };
      MailApp.sendEmail({ to: to, subject: 'Balance confirmation as on ' + dtFmt_(c.as_on) + ' · ' + name, name: name || 'DigiTrans', htmlBody: '<p>Dear ' + esc(pt.legal_name || pt.name) + ',</p><p>Our books show that ' + (owe ? 'you owe us' : 'we owe you') + ' <b>' + amt + '</b> as on ' + dtFmt_(c.as_on) + '.</p><p>Please reply to confirm that this agrees with your books, or tell us your figure and send your statement.</p><p>' + esc(name) + '</p>' });
    }
    Tx.run('confirmation_send', user, function (tx) { tx.update('fin.balance_confirmation', c.id, { status: 'sent', sent_on: dtDay_(), sent_how: how }); tx.log('fin.balance_confirmation', c.id, 'export', 'Balance confirmation ' + (how === 'email' ? 'e-mailed' : 'printed') + ': ' + pt.name); });
    sent++;
  });
  return Object.assign(apiAudConf_(p, user), { sent: sent, notSent: left });
}
function apiAudConfReply_(p, user) {
  var c = dtAudC_(user, p.id), th = Number(p.theirs), on = p.on ? dtDateIn_(p.on) : dtDay_(), note = String(p.note || '').trim();
  if (p.theirs === '' || p.theirs == null || isNaN(th)) throw dtAudErr_('theirs', 'Enter their balance'); if (on === 'bad' || on > dtDay_()) throw dtAudErr_('on', 'Pick the date');
  var same = Math.abs(th - dtNum_(c.our_balance)) < 0.005; if (!same && !note) throw dtAudErr_('note', 'Say why it differs, or what is being done');
  Tx.run('confirmation_reply', user, function (tx) { tx.update('fin.balance_confirmation', c.id, { their_balance: Ledger.r2(th), replied_on: on, note: note, status: same ? 'agreed' : 'differs' }, p.version); tx.log('fin.balance_confirmation', c.id, 'update', same ? 'Agreed' : 'Differs: theirs ₹' + th); });
  return apiAudConf_(p, user);
}

/* ---------------------------------------------------------------- audit data */
var AUD_TOPICS_ = { tax: ['t_turnover', 't_stock', 't_dep', 't_dues', 't_msme', 't_cashpay', 't_cashrec', 't_loans', 't_tds', 't_related', 't_gstspend', 't_prior'], caro: ['c_ppe', 'c_stock', 'c_loans', 'c_deposits', 'c_dues', 'c_default', 'c_fraud', 'c_related', 'c_internal', 'c_cashloss', 'c_liquid', 'c_trail'] };
/** au.notes {year, form}. Figures: [{key, value, money}] per topic. */
function apiAudNotes_(p, user) {
  var Y = dtAudYear_(user, p), form = p.form === 'caro' ? 'caro' : 'tax', notes = {}, F = dtAudFigures_(user, Y, form);
  Store.find('fin.audit_note', function (n) { return n.company_id === user.companyId && n.fiscal_year === Y.name && n.form === form; }).forEach(function (n) { notes[n.topic] = n; });
  return { year: Y.name, years: Y.names, form: form, topics: AUD_TOPICS_[form].map(function (t) { var n = notes[t] || {}; return { topic: t, figures: F[t] || [], company: n.company_note || '', auditor: n.auditor_note || '', version: n.version || '' }; }) };
}
function dtAudFigures_(user, Y, form) {
  var F = {}, m = function (k, v) { return { key: k, value: Ledger.r2(v), money: true }; }, c = function (k, v) { return { key: k, value: v, money: false }; }, fs = apiFsGet_({ from: dtYmd_(Y.start), to: dtYmd_(Y.to) }, user), inY = function (d) { if (!d) return false; d = dtDay_(d); return d >= Y.start && d <= Y.end; };
  var pl = function (line) { var x = fs.pl.income.concat(fs.pl.expenses).filter(function (z) { return z.line === line; })[0]; return x ? x.cur : 0; }, part = function (h) { var t = 0; fs.bs.sides.forEach(function (s) { s.parts.forEach(function (q) { if (q.h === h) t = q.cur; }); }); return t; };
  var bl = dtAudBook_(user, Y.start, Y.to), lim = dtAudLimits_(user), rel = dtRelatedParties_(user.companyId);
  var relSum = function () { var s = 0, u = 0; Store.find('sales.invoice', function (x) { return x.status === 'issued' && inY(x.invoice_date); }).forEach(function (x) { var pid = (Store.get('mdm.customer', x.customer_party_id) || {}).party_id || x.customer_party_id; if (rel[pid]) s = Ledger.r2(s + dtNum_(x.grand_total)); }); Store.find('purchase.supplier_bill', function (x) { return x.status === 'posted' && inY(x.vendor_bill_date) && rel[x.vendor_party_id]; }).forEach(function (x) { u = Ledger.r2(u + dtNum_(x.total_value)); }); return [m('f_sales', s), m('f_purchases', u)]; };
  var bal = dtPeBalances_(user, Y.to).all, dues = []; Object.keys(bal).forEach(function (id) { var l = bl.led[id]; if (l && l.ledger_type === 'tax' && bal[id] < -0.005) dues.push({ key: '', label: l.code + ' ' + l.name, value: -bal[id], money: true }); });
  if (form === 'tax') {
    var rev = pl('revenue_operations'), gross = Ledger.r2(rev - pl('materials_consumed')), pct = function (n) { return rev ? Math.round(n / rev * 1000) / 10 : 0; };
    F.t_turnover = [m('f_turnover', rev), m('f_gross', gross), c('f_gp_pct', pct(gross)), m('f_net', fs.pl.cur.profit), c('f_np_pct', pct(fs.pl.cur.profit))];
    F.t_stock = [m('f_stock', Object.keys(bal).reduce(function (s, id) { return s + ((bl.led[id] || {}).ledger_type === 'stock' ? bal[id] : 0); }, 0)), m('f_writedown', dtPeStanding_(user))];
    if (user.modules.X2) F.t_dep = apiFaTax_({ year: Y.name }, user).rows.filter(function (r) { return r.dep || r.opening || r.full || r.half; }).map(function (r) { return { key: '', label: r.name, value: r.dep, money: true }; });
    F.t_dues = dues;
    var ms = 0, mc = 0; Store.find('fin.open_item', function (x) { return x.side === 'payable' && dtNum_(x.balance) > 0.005 && (x.kind === 'bill' || x.kind === 'opening') && dtDay_(x.document_date) <= Y.to; }).forEach(function (x) { var pt = dtParty_(x.party_id); if (['micro', 'small'].indexOf(pt.msme_category) >= 0 && dtFaDays_(x.document_date, Y.to) > 45) { ms = Ledger.r2(ms + dtNum_(x.balance)); mc++; } }); F.t_msme = [c('f_count', mc), m('f_amount', ms)];
    var cash = dtAudCash_(user, bl, Y.start, Y.to, lim), sum = function (a) { return [c('f_count', a.length), m('f_amount', a.reduce(function (s, x) { return s + x.amount; }, 0))]; }; F.t_cashpay = sum(cash.paid); F.t_cashrec = sum(cash.got);
    var td = dtTdList_(user).filter(function (x) { return x.year === Y.name; }), late = td.filter(function (x) { return x.challan && dtDay_(x.challan.paid_on) > dtTdDue_(x.kind, x.date); }), op = td.filter(function (x) { return !x.challan; }), am = function (a) { return a.reduce(function (s, x) { return s + x.amount; }, 0); }; F.t_tds = [m('f_deducted', am(td)), m('f_late', am(late)), m('f_open', am(op))];
    if (typeof dtBorYearRows_ === 'function') F.t_loans = dtBorYearRows_(user, Y.start, Y.to).reduce(function (o, y) { return o.concat([{ key: '', label: y.lender + ' · ' + y.name + ' · taken', value: y.taken, money: true }, { key: '', label: y.lender + ' · ' + y.name + ' · paid back', value: y.paid, money: true }, { key: '', label: y.lender + ' · ' + y.name + ' · owed at the end', value: y.closing, money: true }]); }, []);
    F.t_related = relSum();
    var rg = 0, un = 0, put = function (pid, n) { if (dtParty_(pid).gstin) rg = Ledger.r2(rg + n); else un = Ledger.r2(un + n); }; Store.find('purchase.supplier_bill', function (x) { return x.status === 'posted' && inY(x.vendor_bill_date); }).forEach(function (x) { put(x.vendor_party_id, dtNum_(x.taxable_value)); }); Store.find('fin.voucher', function (x) { return x.kind === 'expense_bill' && x.status === 'posted' && inY(x.vendor_bill_date); }).forEach(function (x) { put(x.party_id, dtNum_(x.taxable_value)); }); F.t_gstspend = [m('f_registered', rg), m('f_unregistered', un)];
  } else {
    if (user.modules.X2) { var as = dtFaAssets_(user, function (a) { return a.status === 'in_use'; }), miss = 0; Store.find('fin.asset_check', function (x) { return x.status === 'closed' && inY(x.closed_at); }).forEach(function (x) { miss += Store.find('fin.asset_check_line', function (l) { return l.asset_check_id === x.id && l.result === 'missing'; }).length; }); F.c_ppe = [c('f_assets', as.length), c('f_verified', as.filter(function (a) { return inY(a.verified_on); }).length), c('f_missing', miss)]; }
    var pc = Store.find('purchase.physical_count', function (x) { return x.status === 'closed' && inY(x.closed_at || x.updated_at); }); F.c_stock = [c('f_counts', pc.length)];
    var old = dtTdList_(user).filter(function (x) { return !x.challan && dtFaDays_(dtTdDue_(x.kind, x.date), Y.to) > 183; }); F.c_dues = [c('f_count', old.length), m('f_amount', old.reduce(function (s, x) { return s + x.amount; }, 0))].concat(dues);
    if (typeof dtBorYearRows_ === 'function') { var bl2 = dtBorYearRows_(user, Y.start, Y.to), ov2 = bl2.filter(function (y) { return y.overdue > 0; }); F.c_default = [m('f_overdue', ov2.reduce(function (s, y) { return s + y.overdue; }, 0))].concat(ov2.map(function (y) { return { key: '', label: y.lender + ' · ' + y.name, value: y.overdue, money: true }; })); }
    if (typeof dtBorYearRows_ === 'function') F.c_loans = dtBorYearRows_(user, Y.start, Y.to, true).reduce(function (o, y) { return o.concat([{ key: '', label: y.lender + ' · ' + y.name + ' · given', value: y.taken, money: true }, { key: '', label: y.lender + ' · ' + y.name + ' · owed at the end', value: y.closing, money: true }]); }, []);
    F.c_related = relSum(); F.c_cashloss = [m('f_cash', fs.pl.cur.profit + pl('depreciation'))]; F.c_liquid = [m('f_current_assets', part('ca')), m('f_current_dues', part('cl'))];
    var hb = Store.all('wf.audit_heartbeat').filter(function (h) { return inY(h.checked_at); }); F.c_trail = [c('f_log', Store.find('wf.audit_log', function (a) { return inY(a.logged_at); }).length), c('f_days', hb.length), c('f_bad', hb.filter(function (h) { return !dtBool_(h.chain_valid); }).length)];
  }
  return F;
}
function apiAudNoteSave_(p, user) {
  var Y = dtAudYear_(user, p), form = p.form === 'caro' ? 'caro' : 'tax'; if (AUD_TOPICS_[form].indexOf(p.topic) < 0) throw new DtError('not_found', 'Not found');
  var ch = {}; if (dtAudIs_(user)) ch.auditor_note = String(p.auditor || '').trim().slice(0, 4000); else if (user.can('fin.audit_note.edit')) ch.company_note = String(p.company || '').trim().slice(0, 4000); else throw new DtError('no_access', 'msg.no_access');
  Tx.run('audit_note', user, function (tx) {
    var n = Store.find('fin.audit_note', function (x) { return x.company_id === user.companyId && x.fiscal_year === Y.name && x.form === form && x.topic === p.topic; })[0];
    if (n) tx.update('fin.audit_note', n.id, ch, p.version); else tx.insert('fin.audit_note', Object.assign({ fiscal_year: Y.name, form: form, topic: p.topic, company_note: '', auditor_note: '' }, ch));
  });
  return apiAudNotes_(p, user);
}

/* ---------------------------------------------------------------- audit pack */
/** au.pack {year}: sheets [{name, rows}] for one Excel file. */
function apiAudPack_(p, user) {
  var Y = dtAudYear_(user, p), fs = apiFsGet_({ from: dtYmd_(Y.start), to: dtYmd_(Y.to) }, user), out = [], co = dtCompanyNow_(), L = dtFsLedgers_(user).led, lab = function (k) { return dtOptLabel_(k); }, b = dtAudBook_(user, Y.start, Y.to), names = dtNames_(), add = function (n, rows) { out.push({ name: n.slice(0, 31), rows: rows }); };
  add('Cover', [[co.legal_name || co.trade_name || ''], ['Audit pack ' + Y.name], [dtYmd_(Y.start) + ' to ' + dtYmd_(Y.to)], ['Made on ' + dtYmd_(dtDay_()) + ' by ' + (names[user.id] || '')], ['Year ' + Y.row.status]]);
  add('Trial balance', [['Code', 'Ledger', 'Group', 'Schedule III line', 'Opening', 'Debit', 'Credit', 'Closing']].concat(fs.tb.rows.map(function (r) { return [r.code, r.id ? r.name : 'Profit of earlier years, not yet closed', r.group, L[r.id] ? lab(L[r.id].line) : '', r.opening, r.debit, r.credit, r.closing]; })));
  var bs = [['', 'Note', Y.name, 'Last year']]; fs.bs.sides.forEach(function (s) { s.parts.forEach(function (q) { q.lines.forEach(function (x) { bs.push([lab(x.line), x.note, x.cur, x.prev]); }); }); bs.push([s.side === 'assets' ? 'Total assets' : 'Total equity and liabilities', '', s.cur, s.prev]); }); add('Balance sheet', bs);
  add('Profit and loss', [['', 'Note', Y.name, 'Last year']].concat(fs.pl.income.concat(fs.pl.expenses, fs.pl.tax).map(function (x) { return [lab(x.line), x.note, x.cur, x.prev]; }), [['Profit for the period', '', fs.pl.cur.profit, fs.pl.prev ? fs.pl.prev.profit : '']]));
  var nt = [['Note', 'Line', 'Ledger', Y.name, 'Last year']]; fs.notes.forEach(function (n) { n.rows.forEach(function (r) { nt.push([n.no, lab(n.line), (r.code ? r.code + ' ' : '') + (r.name === 'profit' ? 'Profit of the year' : r.name === 'earlier' ? 'Profit of earlier years, not yet closed' : r.name), r.cur, r.prev]); }); }); add('Notes', nt);
  var je = [['Entry', 'Date', 'Entered on', 'Type', 'Document', 'Ledger', 'Party', 'Debit', 'Credit', 'Narration', 'Posted by']], full = false;
  b.es.forEach(function (e) { if (je.length > 20000) { full = true; return; } var src = dtJournalSource_(e).no; (b.lines[e.id] || []).forEach(function (l) { var d = b.led[l.ledger_id] || {}; je.push([e.voucher_no, dtYmd_(e.posting_date), dtYmd_(e.posted_at || e.created_at), e.voucher_type, src, d.code + ' ' + d.name, l.party_id ? dtParty_(l.party_id).name || '' : '', dtNum_(l.debit), dtNum_(l.credit), l.line_narration || e.narration || '', names[e.posted_by] || '']); }); });
  if (full) je.push(['Cut at 20,000 lines: use the day book by month']); add('Entries', je);
  ['receivable', 'payable'].forEach(function (s) { var bb = dtAudBalances_(user, s, Y.to); add(s === 'receivable' ? 'Customers' : 'Vendors', [['Party', 'GSTIN', 'Balance']].concat(Object.keys(bb).filter(function (k) { return Math.abs(bb[k]) > 0.005; }).map(function (k) { var pt = dtParty_(k); return [pt.name || '', pt.gstin || '', bb[k]]; }))); });
  var ag = [['Side', 'Kind', 'Bucket', 'Amount']]; ['receivable', 'payable'].forEach(function (s) { fs.ageing[s].rows.forEach(function (r) { fs.ageing[s].buckets.forEach(function (k) { if (r.b[k]) ag.push([s, r.kind, k, r.b[k]]); }); }); }); add('Ageing', ag);
  if (user.modules.X2 && user.can('fin.depreciation_run.view')) { var fa = apiFaSchedule_({ year: Y.name }, user); add('Fixed assets', [['Class', 'Opening', 'Added', 'Taken out', 'Closing', 'Dep. opening', 'For the year', 'Dep. taken out', 'Dep. closing', 'Net']].concat(fa.rows.concat([Object.assign({}, fa.total, { name: 'Total' })]).map(function (r) { return [r.name, r.open, r.add, r.out, r.close, r.accOpen, r.year, r.accOut, r.accClose, r.net]; }))); }
  if (typeof dtBorYearRows_ === 'function' && user.can('fin.borrowing.view')) add('Loans', [['Lender', 'Loan', 'Opening', 'Taken', 'Paid back', 'Closing', 'Interest', 'Overdue']].concat(dtBorYearRows_(user, Y.start, Y.to).map(function (y) { return [y.lender, y.name, y.opening, y.taken, y.paid, y.closing, y.interest, y.overdue]; })));
  if (typeof dtBorYearRows_ === 'function' && user.can('fin.borrowing.view')) add('Loans given', [['Borrower', 'Loan', 'Opening', 'Given', 'Back or written off', 'Closing', 'Interest', 'Overdue']].concat(dtBorYearRows_(user, Y.start, Y.to, true).map(function (y) { return [y.lender, y.name, y.opening, y.taken, y.paid, y.closing, y.interest, y.overdue]; })));
  if (typeof dtInvYearRows_ === 'function' && user.can('fin.investment.view')) { add('Investments', [['Investment', 'Kind', 'Issuer', 'Opening cost', 'Bought', 'Cost sold', 'Closing cost', 'Provision', 'Market value', 'Income', 'Gain']].concat(dtInvYearRows_(user, Y.start, Y.to))); add('Investment gains', [['Investment', 'Kind', 'Bought', 'Sold', 'Units', 'Cost', 'Received', 'Gain', 'Term']].concat(dtInvGains_(user, Y.start, Y.to).map(function (g) { return [g.name, dtOptLabel_(g.kind), g.bought, g.sold, g.units, g.cost, g.got, g.gain, g.long ? 'Long' : 'Short']; }))); }
  add('TDS and TCS', [['Section', 'Party', 'Document', 'Date', 'On', 'Rate %', 'Tax', 'Challan', 'Deposited']].concat(dtTdList_(user).filter(function (x) { return x.year === Y.name; }).map(function (x) { return [x.section, x.party, x.doc, dtYmd_(x.date), x.base, x.rate, x.amount, x.challan ? x.challan.bsr_code + '/' + x.challan.challan_no : '', x.challan ? dtYmd_(x.challan.paid_on) : '']; })));
  add('Confirmations', [['Party', 'Side', 'As on', 'Ours', 'Theirs', 'Status', 'Note']].concat(Store.find('fin.balance_confirmation', function (x) { return x.company_id === user.companyId && dtDay_(x.as_on) >= Y.start && dtDay_(x.as_on) <= Y.end; }).map(function (x) { return [dtParty_(x.party_id).name || '', x.side, dtYmd_(x.as_on), dtNum_(x.our_balance), x.their_balance === '' ? '' : dtNum_(x.their_balance), lab(x.status), x.note || '']; })));
  add('Queries', [['No.', 'About', 'Question', 'Status', 'Answers', 'Closing note']].concat(Store.find('fin.audit_query', function (q) { return q.company_id === user.companyId && q.fiscal_year === Y.name; }).map(function (q) { return [dtNum_(q.query_no), q.subject, q.question, lab(q.status), Store.find('fin.audit_reply', function (r) { return r.audit_query_id === q.id; }).map(function (r) { return (names[r.replied_by] || '') + ': ' + r.body; }).join('\n').slice(0, 30000), q.closing_note || '']; })));
  var sc = [['Rule', 'Entry', 'Date', 'Amount', 'Narration', 'By', 'Note']]; dtAudScrutiny_(user, Y.start, Y.to, 500).forEach(function (r) { r.rows.forEach(function (x) { sc.push([r.rule, x.no, x.date, x.amount, x.text, x.by, x.note]); }); }); add('Scrutiny', sc);
  if (user.can('wf.audit_log.view')) { var tr = apiAudTrail_({ from: dtYmd_(Y.start), to: dtYmd_(Y.to) }, user), ch = dtAuditChain_(true); add('Edit log', [['Entries', tr.count], ['Chain', ch.valid ? 'Complete and unchanged' + ((ch.accepted || []).length ? '; known break accepted at row ' + ch.accepted.map(function (b) { return b.seq + ' (' + b.why + ')'; }).join(', ') : '') : ch.problem], ['Nightly checks', tr.checks], ['Failed', tr.failed], [], ['Done', 'How many']].concat(tr.acts.map(function (a) { return [lab(a.action), a.n]; }))); }
  Tx.run('audit_pack', user, function (tx) { tx.log('mdm.fiscal_year', Y.row.id, 'export', 'Audit pack ' + Y.name); });
  return { fileName: 'Audit_pack_' + Y.name + '.xlsx', sheets: out };
}
