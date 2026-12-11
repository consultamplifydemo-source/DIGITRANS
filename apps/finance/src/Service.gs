/**
 * Drops 15.1 tickets (module TKT) and 15.2 service jobs, warranty and visits (modules SVC, WAR, FLD).
 * - Tickets (ops.ticket, ticket_note): what a customer asks or complains of. Reply and solve times by how urgent (sla.<priority> "reply/solve" in
 *   working hours, sla.days, sla.from, sla.to, company holidays); waiting for the customer stops the clock. Late ones are told once to the person
 *   and to those who give tickets out (hourly dtTicketHourly_). Closed by itself after ticket.close_days without a word.
 * - Service jobs (ops.service_job, service_part): a thing to repair, install or look after, in the workshop or at the customer's (a visit). Parts
 *   and work under warranty cost the customer nothing: parts leave the stock when the work is finished (Dr ledger.warranty / Cr stock). What is
 *   charged becomes a draft order (job.order): price approval, credit, delivery and bill go their usual way.
 * - Warranty: mdm.item.warranty_months from the delivery of the serial number (dtWarranty_), or said by hand with a bill number.
 */
var SERVICE_ACTIONS = {
  'ticket.home': { p: 'ops.ticket.view', fn: function (p, u) { return apiTicketHome_(p, u); } },
  'ticket.get': { p: 'ops.ticket.view', fn: function (p, u) { return apiTicketGet_(p, u); } },
  'ticket.save': { any: ['ops.ticket.create', 'ops.ticket.edit'], fn: function (p, u) { return apiTicketSave_(p, u); } },
  'ticket.note': { p: 'ops.ticket.edit', fn: function (p, u) { return apiTicketNote_(p, u); } },
  'ticket.move': { p: 'ops.ticket.edit', fn: function (p, u) { return apiTicketMove_(p, u); } },
  'ticket.assign': { any: ['ops.ticket.assign', 'ops.ticket.edit'], fn: function (p, u) { return apiTicketAssign_(p, u); } },
  'ticket.report': { p: 'ops.ticket.assign', fn: function (p, u) { return apiTicketReport_(p, u); } },
  'job.home': { p: 'ops.service_job.view', fn: function (p, u) { return apiJobHome_(p, u); } },
  'job.get': { p: 'ops.service_job.view', fn: function (p, u) { return apiJobCard_(p, u); } },
  'job.save': { any: ['ops.service_job.create', 'ops.service_job.edit'], fn: function (p, u) { return apiJobCardSave_(p, u); } },
  'job.work': { p: 'ops.service_job.edit', fn: function (p, u) { return apiJobWork_(p, u); } },
  'job.move': { p: 'ops.service_job.edit', fn: function (p, u) { return apiJobMove_(p, u); } },
  'job.order': { p: 'sales.sales_order.create', fn: function (p, u) { return apiJobOrder_(p, u); } },
  'job.serial': { p: 'ops.service_job.view', fn: function (p, u) { return apiJobSerial_(p, u); } }
};
var TICKET_OPEN_ = ['open', 'in_progress', 'waiting_customer'], TICKET_PRIO_ = ['low', 'normal', 'high', 'urgent'], TICKET_KINDS_ = ['complaint', 'question', 'wish', 'installation', 'other'], TICKET_SLA_ = { low: '9/45', normal: '4/27', high: '2/9', urgent: '1/4' };

/* ---------------------------------------------------------------- working hours */
function dtSlaClock_(user) {
  var t = function (k, d) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(dtSetting_(user, k, d))); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; }, hol = {};
  if (Config.has('mdm.holiday_calendar')) Store.find('mdm.holiday_calendar', function (h) { return h.company_id === user.companyId && h.applies_to === 'all' && h.status !== 'cancelled' && h.kind !== 'optional'; }).forEach(function (h) { hol[dtYmd_(dtDay_(h.holiday_date))] = true; });
  var from = t('sla.from', '09:00'), to = t('sla.to', '18:00'); if (to <= from) { from = 540; to = 1080; }
  var days = String(dtSetting_(user, 'sla.days', '1,2,3,4,5,6')).split(',').map(Number).filter(function (x) { return x >= 0 && x <= 6; }); if (!days.length) days = [1, 2, 3, 4, 5];
  return { from: from, to: to, works: function (d) { return days.indexOf(d.getDay()) >= 0 && !hol[dtYmd_(d)]; } };
}
/** The moment `minutes` of working time after `start`. */
function dtSlaAdd_(clock, start, minutes) {
  var d = new Date(start), left = minutes;
  for (var i = 0; i < 400; i++) {
    var day = new Date(d.getFullYear(), d.getMonth(), d.getDate()), now = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    if (clock.works(day)) { var s = Math.max(now, clock.from), room = clock.to - s; if (room > 0) { if (left <= room) return new Date(day.getTime() + (s + left) * 60000); left -= room; } }
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  }
  return d;
}
/** Working minutes between two moments. */
function dtSlaBetween_(clock, a, b) {
  a = new Date(a); b = new Date(b); var sum = 0, d = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  for (var i = 0; i < 1000 && d < b; i++) { if (clock.works(d)) { var s = Math.max(a.getTime(), d.getTime() + clock.from * 60000), e = Math.min(b.getTime(), d.getTime() + clock.to * 60000); if (e > s) sum += (e - s) / 60000; } d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); }
  return sum;
}
function dtSlaHours_(user, prio) { var m = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(String(dtSetting_(user, 'sla.' + prio, TICKET_SLA_[prio]))); return m ? { reply: Number(m[1]), solve: Number(m[2]) } : { reply: 4, solve: 27 }; }
/** When a ticket must be replied to and solved (the time it waited for the customer is added). */
function dtTicketDue_(user, t) { var c = dtSlaClock_(user), h = dtSlaHours_(user, t.priority), w = dtNum_(t.waited_minutes); return { reply: dtSlaAdd_(c, t.opened_at, h.reply * 60), solve: dtSlaAdd_(c, t.opened_at, h.solve * 60 + w) }; }

/* ---------------------------------------------------------------- tickets */
function dtTicketState_(t, now) { var open = TICKET_OPEN_.indexOf(t.status) >= 0; return { replyLate: !t.first_reply_at && open && new Date(t.reply_by) < now, solveLate: open && t.status !== 'waiting_customer' && new Date(t.solve_by) < now }; }
function dtTicketRow_(t, names, now) { var s = dtTicketState_(t, now); return { id: t.id, no: t.ticket_no, subject: t.subject, party: t.party_id ? dtParty_(t.party_id).name : t.contact_name || '', contact: t.contact_name || '', phone: t.phone || '', status: t.status, priority: t.priority, who: names[t.assignee_user_id] || '', at: new Date(t.opened_at).toISOString(), solveBy: new Date(t.solve_by).toISOString(), late: s.replyLate || s.solveLate, replied: !!t.first_reply_at }; }
function apiTicketHome_(p, user) {
  var names = dtNames_(), now = dtAttNow_(), q = String(p.q || '').toLowerCase().trim(), tab = p.tab || 'open', all = Store.find('ops.ticket', function (t) { return t.company_id === user.companyId; }), open = all.filter(function (t) { return TICKET_OPEN_.indexOf(t.status) >= 0; }), since = new Date(now.getTime() - 90 * 864e5);
  var rows = all.filter(function (t) { var isOpen = TICKET_OPEN_.indexOf(t.status) >= 0; if (tab === 'mine' && !(isOpen && t.assignee_user_id === user.id)) return false; if (tab === 'open' && !isOpen) return false; if (tab === 'nobody' && !(isOpen && !t.assignee_user_id)) return false; if (tab === 'done' && (isOpen || new Date(t.updated_at) < since)) return false; return !q || (t.ticket_no + ' ' + t.subject + ' ' + (t.party_id ? dtParty_(t.party_id).name : '') + ' ' + (t.contact_name || '') + ' ' + (t.phone || '')).toLowerCase().indexOf(q) >= 0; })
    .map(function (t) { return dtTicketRow_(t, names, now); }).sort(function (a, b) { return tab === 'done' ? (a.at < b.at ? 1 : -1) : (b.late ? 1 : 0) - (a.late ? 1 : 0) || (a.solveBy < b.solveBy ? -1 : 1); }).slice(0, 200);
  return { rows: rows, counts: { mine: open.filter(function (t) { return t.assignee_user_id === user.id; }).length, open: open.length, nobody: open.filter(function (t) { return !t.assignee_user_id; }).length, late: open.filter(function (t) { var s = dtTicketState_(t, now); return s.replyLate || s.solveLate; }).length }, can: { create: user.can('ops.ticket.create'), assign: user.can('ops.ticket.assign') } };
}
function dtTicketLookups_(user) { return { kinds: TICKET_KINDS_, priorities: TICKET_PRIO_, people: dtUsersWith_(user, 'ops.ticket.edit').map(function (u) { return { id: u.id, name: u.display_name }; }), customers: Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status !== 'inactive'; }).map(function (c) { var x = dtParty_(c.party_id); return { id: c.party_id, name: x.name, phone: x.primary_phone || '' }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }), me: user.id, can: { edit: user.can('ops.ticket.edit'), assign: user.can('ops.ticket.assign'), job: user.can('ops.service_job.create') } }; }
function dtTicketOf_(id, user) { var t = Store.get('ops.ticket', id); if (!t || t.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return t; }
function apiTicketGet_(p, user) {
  var out = dtTicketLookups_(user); out.ticket = null; if (!p.id) return out;
  var t = dtTicketOf_(p.id, user), names = dtNames_(), now = dtAttNow_(), lot = t.lot_id ? Store.get('purchase.stock_lot', t.lot_id) : null, open = TICKET_OPEN_.indexOf(t.status) >= 0, c = t.party_id ? dtPartyContacts_(t.party_id) : { email: '', whatsapp: '' };
  out.ticket = Object.assign(dtTicketRow_(t, names, now), { version: t.version, kind: t.kind, details: t.details || '', partyId: t.party_id || '', contact: t.contact_name || '', phone: t.phone || (t.party_id ? dtParty_(t.party_id).primary_phone || '' : ''), whatsapp: c.whatsapp || String(t.phone || '').replace(/\D/g, ''), assigneeId: t.assignee_user_id || '', replyBy: new Date(t.reply_by).toISOString(), repliedAt: t.first_reply_at ? new Date(t.first_reply_at).toISOString() : '', state: dtTicketState_(t, now), serial: lot ? lot.lot_no : '', lotId: t.lot_id || '', item: t.item_id ? (Store.get('mdm.item', t.item_id) || {}).name : '', solution: t.solution || '', by: names[t.created_by] || '', reopened: dtNum_(t.reopened),
    canEdit: open && user.can('ops.ticket.edit'), canReopen: (t.status === 'resolved' || t.status === 'closed') && user.can('ops.ticket.edit'), jobs: Config.has('ops.service_job') && user.can('ops.service_job.view') ? Store.find('ops.service_job', function (j) { return j.ticket_id === t.id; }).map(function (j) { return { id: j.id, no: j.job_no, status: j.status }; }) : [],
    notes: Store.find('ops.ticket_note', function (n) { return n.ticket_id === t.id; }).sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); }).map(function (n) { return { kind: n.kind, body: n.body, by: names[n.created_by] || '', at: new Date(n.created_at).toISOString(), files: dtWkFilesShow_(n.attachments) }; }) });
  return out;
}
/** ticket.save {id, version, partyId | contact + phone, subject, details, kind, priority, serial, assigneeId, files}. */
function apiTicketSave_(p, user) {
  var t = p.id ? dtTicketOf_(p.id, user) : null, errs = [], pt = p.partyId ? Store.get('mdm.party', p.partyId) : null, lot = null, sn = dtLotNo_(p.serial);
  if (t ? !user.can('ops.ticket.edit') : !user.can('ops.ticket.create')) throw new DtError('no_access', 'msg.no_access'); if (t && TICKET_OPEN_.indexOf(t.status) < 0) throw new DtError('invalid', 'This ticket is closed. Open it again first');
  if (p.partyId && (!pt || pt.company_id !== user.companyId)) errs.push({ field: 'partyId', message: 'Pick a customer' });
  if (!pt && !String(p.contact || '').trim()) errs.push({ field: 'contact', message: 'Pick a customer, or enter who called' });
  if (!pt && !String(p.phone || '').trim()) errs.push({ field: 'phone', message: 'msg.required' });
  if (!String(p.subject || '').trim()) errs.push({ field: 'subject', message: 'msg.required' });
  if (TICKET_KINDS_.indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'msg.required' }); if (TICKET_PRIO_.indexOf(p.priority) < 0) errs.push({ field: 'priority', message: 'msg.required' });
  if (sn) { lot = dtSerialAny_(user, sn); if (!lot) errs.push({ field: 'serial', message: 'This serial number is not known' }); }
  var people = dtUsersWith_(user, 'ops.ticket.edit').map(function (u) { return u.id; }), who = t ? t.assignee_user_id : user.can('ops.ticket.assign') ? String(p.assigneeId || '') : people.indexOf(user.id) >= 0 && p.assigneeId === user.id ? user.id : '';
  if (who && people.indexOf(who) < 0) errs.push({ field: 'assigneeId', message: 'Pick a person' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var made = dtWkFiles_(p.files), id, now = dtAttNow_();
  dtWkSave_(made, function () {
    Tx.run(t ? 'ticket_edit' : 'ticket_create', user, function (tx) {
      var ch = { party_id: pt ? pt.id : '', contact_name: String(p.contact || '').trim(), phone: String(p.phone || '').trim(), subject: String(p.subject).trim().slice(0, 150), details: String(p.details || '').trim(), kind: p.kind, priority: p.priority, lot_id: lot ? lot.id : '', item_id: lot ? lot.item_id : '' };
      var due = dtTicketDue_(user, { priority: p.priority, opened_at: t ? t.opened_at : now, waited_minutes: t ? t.waited_minutes : 0 }); ch.reply_by = due.reply; ch.solve_by = due.solve;
      if (t) { if (t.priority !== p.priority) { ch.told_reply = false; ch.told_solve = false; tx.log('ops.ticket', t.id, 'status', t.priority + ' → ' + p.priority); } tx.update('ops.ticket', t.id, ch, p.version); id = t.id; }
      else { id = tx.insert('ops.ticket', Object.assign(ch, { ticket_no: Numbers.next(tx, user, 'ticket', dtDay_()), opened_at: now, status: 'open', assignee_user_id: who, waited_minutes: 0, reopened: 0, told_reply: false, told_solve: false })).id; if (who && who !== user.id) dtNotify_(tx, who, 'Ticket for you: ' + ch.subject, 'tickets|ops.ticket|' + id); if (!who) dtUsersWith_(user, 'ops.ticket.assign').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'New ticket, nobody has it: ' + ch.subject, 'tickets|ops.ticket|' + id); }); }
      if (made.length) tx.insert('ops.ticket_note', { ticket_id: id, kind: 'note', body: '', attachments: made });
    });
  });
  return apiTicketGet_({ id: id }, user);
}
/** ticket.note {id, body, reply: true = the customer was answered, files}. */
function apiTicketNote_(p, user) {
  var t = dtTicketOf_(p.id, user), body = String(p.body || '').trim(); if (!body && !(p.files || []).length) throw new DtError('invalid', 'invalid', [{ field: 'body', message: 'msg.required' }]);
  var made = dtWkFiles_(p.files), open = TICKET_OPEN_.indexOf(t.status) >= 0;
  dtWkSave_(made, function () { Tx.run('ticket_note', user, function (tx) {
    tx.insert('ops.ticket_note', { ticket_id: t.id, kind: p.reply ? 'reply' : 'note', body: body, attachments: made }); var ch = {};
    if (p.reply && !t.first_reply_at) ch.first_reply_at = dtAttNow_(); if (open && t.status === 'open' && p.reply) ch.status = 'in_progress'; if (open && !t.assignee_user_id && p.reply) ch.assignee_user_id = user.id;
    if (Object.keys(ch).length) tx.update('ops.ticket', t.id, ch);
    if (t.assignee_user_id && t.assignee_user_id !== user.id) dtNotify_(tx, t.assignee_user_id, t.ticket_no + ': ' + (body || made[0].name).slice(0, 100), 'tickets|ops.ticket|' + t.id);
  }); });
  return apiTicketGet_({ id: t.id }, user);
}
/** ticket.move {id, version, to: in_progress | waiting_customer | resolved | closed | cancelled | open, note}. */
function apiTicketMove_(p, user) {
  var t = dtTicketOf_(p.id, user), open = TICKET_OPEN_.indexOf(t.status) >= 0, note = String(p.note || '').trim(), to = p.to, now = dtAttNow_(), ok = open ? ['in_progress', 'waiting_customer', 'resolved', 'cancelled'].indexOf(to) >= 0 && to !== t.status : (t.status === 'resolved' && (to === 'closed' || to === 'open')) || (t.status === 'closed' && to === 'open');
  if (!ok) throw new DtError('invalid', 'This ticket is ' + t.status.replace('_', ' ')); if (!note && to !== 'in_progress' && to !== 'closed') throw new DtError('invalid', 'invalid', [{ field: 'note', message: to === 'resolved' ? 'Say how it was solved' : 'Say why' }]);
  Tx.run('ticket_move', user, function (tx) {
    var ch = { status: to === 'open' ? 'in_progress' : to };
    if (t.status === 'waiting_customer' && t.waiting_since) { ch.waited_minutes = Math.round(dtNum_(t.waited_minutes) + dtSlaBetween_(dtSlaClock_(user), t.waiting_since, now)); ch.waiting_since = ''; ch.solve_by = dtTicketDue_(user, Object.assign({}, t, { waited_minutes: ch.waited_minutes })).solve; }
    if (to === 'waiting_customer') { ch.waiting_since = now; if (!t.first_reply_at) ch.first_reply_at = now; }
    if (to === 'resolved') { ch.solution = note; ch.resolved_at = now; if (!t.first_reply_at) ch.first_reply_at = now; if (!t.assignee_user_id) ch.assignee_user_id = user.id; }
    if (to === 'closed' || to === 'cancelled') ch.closed_at = now;
    if (to === 'open') { ch.reopened = dtNum_(t.reopened) + 1; ch.resolved_at = ''; ch.closed_at = ''; var h = dtSlaHours_(user, t.priority); ch.solve_by = dtSlaAdd_(dtSlaClock_(user), now, h.solve * 60); ch.told_solve = false; if (t.assignee_user_id && t.assignee_user_id !== user.id) dtNotify_(tx, t.assignee_user_id, 'Ticket open again: ' + t.ticket_no + ' ' + t.subject, 'tickets|ops.ticket|' + t.id); }
    tx.update('ops.ticket', t.id, ch, p.version); tx.insert('ops.ticket_note', { ticket_id: t.id, kind: 'change', body: ch.status + (note ? ': ' + note : ''), attachments: [] });
  });
  return apiTicketGet_({ id: t.id }, user);
}
function apiTicketAssign_(p, user) {
  var t = dtTicketOf_(p.id, user), to = String(p.userId || ''); if (TICKET_OPEN_.indexOf(t.status) < 0) throw new DtError('invalid', 'This ticket is closed. Open it again first');
  if (!user.can('ops.ticket.assign') && !(to === user.id && !t.assignee_user_id) && t.assignee_user_id !== user.id) throw new DtError('no_access', 'msg.no_access');
  if (!dtUsersWith_(user, 'ops.ticket.edit').some(function (u) { return u.id === to; })) throw new DtError('invalid', 'invalid', [{ field: 'userId', message: 'Pick a person' }]);
  Tx.run('ticket_assign', user, function (tx) { tx.update('ops.ticket', t.id, { assignee_user_id: to }, p.version); tx.insert('ops.ticket_note', { ticket_id: t.id, kind: 'change', body: 'given to ' + (dtNames_()[to] || ''), attachments: [] }); if (to !== user.id) dtNotify_(tx, to, 'Ticket for you: ' + t.ticket_no + ' ' + t.subject, 'tickets|ops.ticket|' + t.id); });
  return apiTicketGet_({ id: t.id }, user);
}
/** Tickets opened in a period: how many, replied and solved in time, by person and by kind. */
function apiTicketReport_(p, user) {
  var to = p.to ? dtDateIn_(p.to) : dtDay_(), from = p.from ? dtDateIn_(p.from) : to === 'bad' ? 'bad' : new Date(to.getFullYear(), to.getMonth(), 1), names = dtNames_(), now = dtAttNow_(), clock = dtSlaClock_(user); if (from === 'bad' || to === 'bad' || from > to) throw new DtError('invalid', 'invalid', [{ field: 'from', message: 'Pick the dates' }]);
  var ts = Store.find('ops.ticket', function (t) { var d = dtDay_(t.opened_at); return t.company_id === user.companyId && t.status !== 'cancelled' && d >= from && d <= to; });
  var sum = function (list) { var r = list.filter(function (t) { return t.first_reply_at || new Date(t.reply_by) < now; }), s = list.filter(function (t) { return t.resolved_at || (TICKET_OPEN_.indexOf(t.status) >= 0 && t.status !== 'waiting_customer' && new Date(t.solve_by) < now); }), solved = list.filter(function (t) { return t.resolved_at; }); return { n: list.length, replyOk: r.length ? Math.round(r.filter(function (t) { return t.first_reply_at && new Date(t.first_reply_at) <= new Date(t.reply_by); }).length * 100 / r.length) : null, solveOk: s.length ? Math.round(s.filter(function (t) { return t.resolved_at && new Date(t.resolved_at) <= new Date(t.solve_by); }).length * 100 / s.length) : null, hours: solved.length ? Math.round(solved.reduce(function (a, t) { return a + Math.max(0, dtSlaBetween_(clock, t.opened_at, t.resolved_at) - dtNum_(t.waited_minutes)); }, 0) / solved.length / 6) / 10 : null, again: list.filter(function (t) { return dtNum_(t.reopened) > 0; }).length }; };
  var by = function (key) { var m = {}; ts.forEach(function (t) { var k = key(t); (m[k] = m[k] || []).push(t); }); return Object.keys(m).map(function (k) { return Object.assign({ key: k }, sum(m[k])); }).sort(function (a, b) { return b.n - a.n; }); };
  return { from: dtYmd_(from), to: dtYmd_(to), total: sum(ts), people: by(function (t) { return names[t.assignee_user_id] || ''; }), kinds: by(function (t) { return t.kind; }) };
}
/** Hourly: late replies and late solutions are told once; resolved tickets nobody came back on close by themselves. */
function dtTicketHourly_(user) {
  if (!Config.has('ops.ticket') || (user.modules && user.modules.TKT === false)) return 0;
  var now = dtAttNow_(), n = 0, days = dtNum_(dtSetting_(user, 'ticket.close_days', '3')), late = [], shut = [];
  Store.find('ops.ticket', function (t) { return t.company_id === user.companyId; }).forEach(function (t) { if (t.status === 'resolved' && days && t.resolved_at && now - new Date(t.resolved_at) > days * 864e5) { shut.push(t); return; } var s = dtTicketState_(t, now); if ((s.replyLate && !dtBool_(t.told_reply)) || (s.solveLate && !dtBool_(t.told_solve))) late.push({ t: t, s: s }); });
  if (!late.length && !shut.length) return 0; var heads = dtUsersWith_(user, 'ops.ticket.assign').map(function (u) { return u.id; });
  Tx.run('ticket_hourly', user, function (tx) {
    shut.forEach(function (t) { tx.update('ops.ticket', t.id, { status: 'closed', closed_at: now }); n++; });
    late.forEach(function (x) { var t = x.t, say = t.ticket_no + ' ' + t.subject + ': ' + (x.s.solveLate ? 'not solved in time' : 'not answered in time'), seen = {}; [t.assignee_user_id].concat(heads).forEach(function (u) { if (u && !seen[u]) { seen[u] = true; dtNotify_(tx, u, say, 'tickets|ops.ticket|' + t.id); } }); tx.update('ops.ticket', t.id, { told_reply: dtBool_(t.told_reply) || x.s.replyLate, told_solve: dtBool_(t.told_solve) || x.s.solveLate }); n++; });
  });
  return n;
}

/* ---------------------------------------------------------------- warranty and serials */
function dtSerialAny_(user, no) { return Store.find('purchase.stock_lot', function (l) { if (l.lot_no !== no) return false; var it = Store.get('mdm.item', l.item_id); return !!it && it.company_id === user.companyId && Stock.serial(it); })[0] || null; }
/** Warranty of a piece: from its delivery, warranty_months of the item. */
function dtWarranty_(lot, it, sale) { var m = dtNum_(it.warranty_months); if (!(m > 0) || !sale) return null; var d = dtDay_(sale.date), x = new Date(d.getFullYear(), d.getMonth() + m, 1), last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(), until = new Date(x.getFullYear(), x.getMonth(), Math.min(d.getDate(), last)); return { until: dtYmd_(until), state: until >= dtDay_() ? 'in_warranty' : 'warranty_over' }; }
function apiJobSerial_(p, user) { var l = dtSerialAny_(user, dtLotNo_(p.serial)); if (!l) return { found: false }; var it = Store.get('mdm.item', l.item_id), s = dtSerialSale_(l); return { found: true, lotId: l.id, itemId: it.id, item: it.name, partyId: s ? s.partyId : '', customer: s ? s.customer : '', sold: s ? s.date : '', warranty: dtWarranty_(l, it, s) }; }

/* ---------------------------------------------------------------- service jobs */
var JOB_OPEN_ = ['received', 'diagnosed', 'awaiting_ok', 'in_work', 'done'], JOB_KINDS_ = ['repair', 'installation', 'upkeep', 'other'], JOB_WARRANTY_ = ['no_warranty', 'our_warranty', 'maker_warranty'];
function dtJobOf_(id, user) { var j = Store.get('ops.service_job', id); if (!j || j.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return j; }
function dtJobParts_(id) { return Store.find('ops.service_part', function (x) { return x.service_job_id === id; }).sort(function (a, b) { return a.line_no - b.line_no; }); }
function dtJobRow_(j, names) { var today = dtDay_(), open = JOB_OPEN_.indexOf(j.status) >= 0; return { id: j.id, no: j.job_no, party: dtParty_(j.party_id).name || '', what: j.thing || '', kind: j.kind, status: j.status, who: names[j.technician_user_id] || '', place: j.place, promised: j.promised_on ? dtYmd_(j.promised_on) : '', late: open && j.status !== 'done' && !!j.promised_on && dtDay_(j.promised_on) < today, visit: j.visit_on ? dtYmd_(j.visit_on) : '', visitTime: j.visit_time || '', warranty: j.warranty }; }
function apiJobHome_(p, user) {
  var names = dtNames_(), today = dtYmd_(dtDay_()), q = String(p.q || '').toLowerCase().trim(), tab = p.tab || 'open', all = Store.find('ops.service_job', function (j) { return j.company_id === user.companyId; });
  var rows = all.filter(function (j) { var open = JOB_OPEN_.indexOf(j.status) >= 0; return tab === 'done' ? !open : tab === 'mine' ? open && j.technician_user_id === user.id : tab === 'visits' ? open && j.place === 'on_site' && j.visit_on : open; }).map(function (j) { return dtJobRow_(j, names); }).filter(function (r) { return !q || (r.no + ' ' + r.party + ' ' + r.what + ' ' + r.who).toLowerCase().indexOf(q) >= 0; });
  rows.sort(function (a, b) { return tab === 'visits' ? (a.visit + a.visitTime < b.visit + b.visitTime ? -1 : 1) : String(b.no).localeCompare(String(a.no)); });
  return { rows: rows.slice(0, 200), today: today, counts: { open: all.filter(function (j) { return JOB_OPEN_.indexOf(j.status) >= 0; }).length, mine: all.filter(function (j) { return JOB_OPEN_.indexOf(j.status) >= 0 && j.technician_user_id === user.id; }).length }, visitsOn: user.modules.FLD !== false, can: { create: user.can('ops.service_job.create') } };
}
function apiJobCard_(p, user) {
  var out = { kinds: JOB_KINDS_, warranties: JOB_WARRANTY_, today: dtYmd_(dtDay_()), visitsOn: user.modules.FLD !== false, people: dtUsersWith_(user, 'ops.service_job.edit').map(function (u) { return { id: u.id, name: u.display_name }; }), customers: Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status === 'active'; }).map(function (c) { var x = dtParty_(c.party_id); return { id: c.party_id, name: x.name, phone: x.primary_phone || '' }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }), job: null };
  if (p.ticketId) { var tk = dtTicketOf_(p.ticketId, user); out.from = { ticketId: tk.id, partyId: tk.party_id || '', fault: tk.subject + (tk.details ? '\n' + tk.details : ''), serial: tk.lot_id ? (Store.get('purchase.stock_lot', tk.lot_id) || {}).lot_no : '' }; }
  if (!p.id) return out;
  var j = dtJobOf_(p.id, user), names = dtNames_(), lot = j.lot_id ? Store.get('purchase.stock_lot', j.lot_id) : null, o = j.sales_order_id ? Store.get('sales.sales_order', j.sales_order_id) : null, a = dtBillAddr_(j.party_id) || {}, ed = user.can('ops.service_job.edit'), open = JOB_OPEN_.indexOf(j.status) >= 0, cost = dtPrCost_(user);
  var it0 = {}; Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active'; }).forEach(function (i) { it0[i.id] = i; });
  out.items = ed && open ? Object.keys(it0).map(function (k) { var i = it0[k], pr = dtPriceFor_(user, dtCustomerByParty_(j.party_id), i.id, 1); return { id: i.id, name: i.name, uom: i.base_uom, stocked: dtBool_(i.is_stocked), sold: dtBool_(i.is_sold), rate: pr }; }).sort(function (x, y) { return x.name.localeCompare(y.name); }) : [];
  out.places = dtPrPlaces_(user);
  out.job = Object.assign(dtJobRow_(j, names), { version: j.version, partyId: j.party_id, phone: dtParty_(j.party_id).primary_phone || '', whatsapp: dtPartyContacts_(j.party_id).whatsapp, address: j.address || [a.address_line1, a.city].filter(Boolean).join(', '), thing: j.thing || '', serial: lot ? lot.lot_no : j.serial_text || '', fault: j.fault || '', came_with: j.came_with || '', finding: j.finding || '', done_text: j.work_done || '', technicianId: j.technician_user_id || '', warrantyNote: j.warranty_note || '', estimate: j.estimate === '' || j.estimate == null ? null : dtNum_(j.estimate), okBy: j.ok_by || '', okOn: j.ok_on ? dtYmd_(j.ok_on) : '', receivedOn: dtYmd_(j.received_on), gotBy: j.got_by || '', startedAt: j.started_at ? new Date(j.started_at).toISOString() : '', orderId: o ? o.id : '', orderNo: o ? o.so_no : '', ticketId: j.ticket_id || '', ticketNo: j.ticket_id ? (Store.get('ops.ticket', j.ticket_id) || {}).ticket_no : '', warrantyCost: cost ? dtNum_(j.warranty_cost) : null, note: j.close_note || '',
    parts: dtJobParts_(j.id).map(function (x) { var i = it0[x.item_id] || Store.get('mdm.item', x.item_id) || {}; return { id: x.id, item_id: x.item_id, item: i.name, uom: i.base_uom, qty: dtNum_(x.qty), rate: dtNum_(x.rate), free: dtBool_(x.free), amount: dtBool_(x.free) ? 0 : Ledger.r2(dtNum_(x.qty) * dtNum_(x.rate)) }; }),
    canEdit: ed && open && !o, canWork: ed && ['received', 'diagnosed', 'awaiting_ok', 'in_work'].indexOf(j.status) >= 0, canHand: ed && j.status === 'done', canCancel: ed && ['received', 'diagnosed', 'awaiting_ok', 'in_work'].indexOf(j.status) >= 0, canOrder: !o && (j.status === 'done' || j.status === 'handed_over') && user.can('sales.sales_order.create') });
  out.job.total = Ledger.r2(out.job.parts.reduce(function (s, x) { return s + x.amount; }, 0));
  return out;
}
/** job.save {id, version, partyId, thing, serial, kind, place, address, visitOn, visitTime, promised, technicianId, fault, cameWith, warranty, warrantyNote, ticketId}. */
function apiJobCardSave_(p, user) {
  var j = p.id ? dtJobOf_(p.id, user) : null, errs = [], pt = Store.get('mdm.party', p.partyId), sn = dtLotNo_(p.serial), lot = sn ? dtSerialAny_(user, sn) : null, it = lot ? Store.get('mdm.item', lot.item_id) : null, w = lot ? dtWarranty_(lot, it, dtSerialSale_(lot)) : null;
  if (j ? !user.can('ops.service_job.edit') : !user.can('ops.service_job.create')) throw new DtError('no_access', 'msg.no_access'); if (j && (JOB_OPEN_.indexOf(j.status) < 0 || j.sales_order_id)) throw new DtError('invalid', 'This job is ' + j.status.replace('_', ' '));
  if (!pt || pt.company_id !== user.companyId || !dtCustomerByParty_(pt.id)) errs.push({ field: 'partyId', message: 'Pick a customer' });
  if (!String(p.thing || '').trim() && !lot) errs.push({ field: 'thing', message: 'msg.required' }); if (JOB_KINDS_.indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'msg.required' }); if (['workshop', 'on_site'].indexOf(p.place) < 0) errs.push({ field: 'place', message: 'msg.required' });
  if (!String(p.fault || '').trim()) errs.push({ field: 'fault', message: 'msg.required' }); if (JOB_WARRANTY_.indexOf(p.warranty) < 0) errs.push({ field: 'warranty', message: 'msg.required' });
  if (p.warranty === 'our_warranty' && !(w && w.state === 'in_warranty') && !String(p.warrantyNote || '').trim()) errs.push({ field: 'warrantyNote', message: 'Give the bill number, or say why it is under warranty' });
  var vis = p.visitOn ? dtDateIn_(p.visitOn) : '', prom = p.promised ? dtDateIn_(p.promised) : ''; if (vis === 'bad' || (vis && vis < dtDay_() && !(j && j.visit_on && dtYmd_(j.visit_on) === dtYmd_(vis)))) errs.push({ field: 'visitOn', message: 'This day has passed' }); if (prom === 'bad') errs.push({ field: 'promised', message: 'Pick a date' }); if (p.visitTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.visitTime)) errs.push({ field: 'visitTime', message: 'Enter a time' });
  if (p.technicianId && !dtUsersWith_(user, 'ops.service_job.edit').some(function (u) { return u.id === p.technicianId; })) errs.push({ field: 'technicianId', message: 'Pick a person' });
  if (p.place === 'on_site' && vis && vis !== 'bad' && p.visitTime && p.technicianId && Store.find('ops.service_job', function (x) { return x.id !== (j && j.id) && x.technician_user_id === p.technicianId && x.visit_time === p.visitTime && x.visit_on && dtYmd_(x.visit_on) === dtYmd_(vis) && JOB_OPEN_.indexOf(x.status) >= 0; }).length) errs.push({ field: 'visitTime', message: 'This person already has a visit then' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var id, ch = { party_id: pt.id, thing: String(p.thing || '').trim() || it.name, item_id: it ? it.id : '', lot_id: lot ? lot.id : '', serial_text: lot ? '' : sn, kind: p.kind, place: p.place, address: String(p.address || '').trim(), visit_on: p.place === 'on_site' ? vis : '', visit_time: p.place === 'on_site' ? p.visitTime || '' : '', promised_on: prom, technician_user_id: p.technicianId || '', fault: String(p.fault).trim(), came_with: String(p.cameWith || '').trim(), warranty: p.warranty, warranty_note: String(p.warrantyNote || '').trim() };
  Tx.run(j ? 'job_edit' : 'job_create', user, function (tx) {
    if (j) { tx.update('ops.service_job', j.id, ch, p.version); id = j.id; }
    else { var tk = p.ticketId ? dtTicketOf_(p.ticketId, user) : null; id = tx.insert('ops.service_job', Object.assign(ch, { job_no: Numbers.next(tx, user, 'service_job', dtDay_()), received_on: dtDay_(), ticket_id: tk ? tk.id : '', status: 'received', warranty_cost: 0 })).id; if (tk) tx.insert('ops.ticket_note', { ticket_id: tk.id, kind: 'change', body: 'service job made', attachments: [] }); }
    if (ch.technician_user_id && ch.technician_user_id !== user.id && (!j || j.technician_user_id !== ch.technician_user_id)) dtNotify_(tx, ch.technician_user_id, 'Service job for you: ' + ch.thing + ' · ' + pt.name + (ch.visit_on ? ' · ' + dtYmd_(ch.visit_on) + ' ' + ch.visit_time : ''), 'service_jobs|ops.service_job|' + id);
  });
  return apiJobCard_({ id: id }, user);
}
/** job.work {id, version, finding, workDone, estimate, parts: [{item_id, qty, rate, free}]}. Under our warranty parts are free by default; a charged line has a rate. */
function apiJobWork_(p, user) {
  var j = dtJobOf_(p.id, user), errs = [], parts = (p.parts || []).filter(function (x) { return x.item_id; }); if (['received', 'diagnosed', 'awaiting_ok', 'in_work'].indexOf(j.status) < 0) throw new DtError('invalid', 'This job is ' + j.status.replace('_', ' '));
  parts.forEach(function (x, i) { var it = Store.get('mdm.item', x.item_id); if (!it || it.company_id !== user.companyId || it.status !== 'active') { errs.push({ field: 'p' + i, message: 'Pick an item' }); return; } if (!(dtPrNo_(x.qty) > 0) || !dtWholeOk_(it.base_uom, dtPrNo_(x.qty))) errs.push({ field: 'p' + i, message: it.name + ': enter a quantity above 0' }); if (!x.free && !(dtPrNo_(x.rate) > 0)) errs.push({ field: 'p' + i, message: it.name + ': enter a price, or tick Free' }); if (!x.free && !dtBool_(it.is_sold)) errs.push({ field: 'p' + i, message: it.name + ' is not for sale' }); if (x.free && j.warranty === 'no_warranty' && !String(p.freeWhy || '').trim()) errs.push({ field: 'freeWhy', message: 'Say why it is free' }); });
  if (p.estimate !== undefined && p.estimate !== null && p.estimate !== '' && !(dtPrNo_(p.estimate) >= 0)) errs.push({ field: 'estimate', message: 'Enter an amount' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('job_work', user, function (tx) {
    dtJobParts_(j.id).forEach(function (x) { tx.update('ops.service_part', x.id, { deleted_at: new Date() }); });
    parts.forEach(function (x, i) { tx.insert('ops.service_part', { service_job_id: j.id, line_no: i + 1, item_id: x.item_id, qty: dtPrNo_(x.qty), rate: x.free ? 0 : Ledger.r2(dtPrNo_(x.rate)), free: !!x.free, stock_ledger_id: '' }); });
    tx.update('ops.service_job', j.id, { finding: String(p.finding || '').trim(), work_done: String(p.workDone || '').trim(), estimate: p.estimate === undefined || p.estimate === null || p.estimate === '' ? '' : Ledger.r2(dtPrNo_(p.estimate)), free_why: String(p.freeWhy || '').trim(), status: j.status === 'received' && String(p.finding || '').trim() ? 'diagnosed' : j.status }, p.version);
  });
  return apiJobCard_({ id: j.id }, user);
}
/** job.move {id, version, to: awaiting_ok | in_work | done | handed_over | cancelled, okBy, gotBy, note, fromId}. Done: free parts leave the stock. */
function apiJobMove_(p, user) {
  var j = dtJobOf_(p.id, user), to = p.to, errs = [], live = ['received', 'diagnosed', 'awaiting_ok', 'in_work'].indexOf(j.status) >= 0, parts = dtJobParts_(j.id), charged = parts.filter(function (x) { return !dtBool_(x.free); });
  var ok = to === 'awaiting_ok' ? ['received', 'diagnosed'].indexOf(j.status) >= 0 : to === 'in_work' ? live && j.status !== 'in_work' : to === 'done' ? live : to === 'handed_over' ? j.status === 'done' : to === 'cancelled' ? live : false;
  if (!ok) throw new DtError('invalid', 'This job is ' + j.status.replace('_', ' '));
  if (to === 'awaiting_ok' && !(dtNum_(j.estimate) > 0)) errs.push({ field: 'estimate', message: 'Enter the estimate first' });
  if (to === 'in_work' && j.status === 'awaiting_ok' && !String(p.okBy || '').trim()) errs.push({ field: 'okBy', message: 'Who agreed to the estimate?' });
  if (to === 'done' && !j.work_done) errs.push({ field: 'workDone', message: 'Enter what was done first' });
  if (to === 'done' && j.status === 'awaiting_ok' && charged.length) errs.push({ field: 'okBy', message: 'The customer has not agreed to the estimate yet' });
  if (to === 'cancelled' && !String(p.note || '').trim()) errs.push({ field: 'note', message: 'Say why' });
  if (to === 'handed_over' && !String(p.gotBy || '').trim()) errs.push({ field: 'gotBy', message: 'Who received it?' });
  if (to === 'handed_over' && charged.length && !j.sales_order_id && !String(p.note || '').trim()) errs.push({ field: 'note', message: 'Nothing is billed yet: make the order first, or say why' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('job_move', user, function (tx) {
    var ch = { status: to }, date = dtDay_();
    if (to === 'in_work') { if (j.status === 'awaiting_ok') { ch.ok_by = String(p.okBy).trim(); ch.ok_on = date; } if (!j.started_at) ch.started_at = dtAttNow_(); }
    if (to === 'done') {
      ch.done_on = date; var cr = {}, total = 0, first = '', from = p.fromId || dtDefaultLoc_(user);
      parts.filter(function (x) { return dtBool_(x.free); }).forEach(function (x) { var it = Store.get('mdm.item', x.item_id) || {}; if (!dtBool_(it.is_stocked) || user.modules.X1 === false) return; var mv = Stock.move(tx, user, [{ movement_type: 'issue_service', date: date, item_id: it.id, location_id: from, qty_out: dtNum_(x.qty), source_table: 'ops.service_job', source_id: j.id }])[0], v = -dtNum_(mv.value), led = dtStockLedger_(user, it); first = first || mv.id; cr[led] = Ledger.r2((cr[led] || 0) + v); total = Ledger.r2(total + v); tx.update('ops.service_part', x.id, { stock_ledger_id: mv.id }); });
      if (total) Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.stock_ledger', sourceId: first, module: 'X1', narration: 'Free parts on ' + j.job_no, lines: [{ ledger_id: Ledger.setting(user, 'ledger.warranty'), debit: total }].concat(Object.keys(cr).map(function (k) { return { ledger_id: k, credit: cr[k] }; })) });
      ch.warranty_cost = total; dtUsersWith_(user, 'sales.sales_order.create').forEach(function (u) { if (u.id !== user.id && charged.length) dtNotify_(tx, u.id, 'Service job to bill: ' + j.job_no + ' · ' + (dtParty_(j.party_id).name || ''), 'service_jobs|ops.service_job|' + j.id); });
    }
    if (to === 'handed_over') { ch.got_by = String(p.gotBy).trim(); ch.handed_on = date; ch.close_note = String(p.note || '').trim(); }
    if (to === 'cancelled') ch.close_note = String(p.note).trim();
    tx.update('ops.service_job', j.id, ch, p.version); tx.log('ops.service_job', j.id, 'status', j.status + ' → ' + to + (p.note ? ': ' + p.note : ''));
  });
  return apiJobCard_({ id: j.id }, user);
}
/** The draft order of what is charged: delivery, bill and payment as any order. */
function apiJobOrder_(p, user) {
  var j = dtJobOf_(p.id, user), parts = dtJobParts_(j.id).filter(function (x) { return !dtBool_(x.free); }), cu = dtCustomerByParty_(j.party_id);
  if (j.sales_order_id) throw new DtError('invalid', 'This job already has an order'); if (['done', 'handed_over'].indexOf(j.status) < 0) throw new DtError('invalid', 'Finish the work first'); if (!parts.length) throw new DtError('invalid', 'Nothing on this job is charged'); if (!cu) throw new DtError('invalid', 'Pick a customer');
  var r = apiOrderSave_({ _agreed: true, customerId: cu.id, customer_po_no: j.job_no, lines: parts.map(function (x) { return { item_id: x.item_id, qty: dtNum_(x.qty), uom: (Store.get('mdm.item', x.item_id) || {}).base_uom, price: dtNum_(x.rate) }; }) }, user);
  Tx.run('job_order', user, function (tx) { tx.update('ops.service_job', j.id, { sales_order_id: r.order.id }); });
  return { orderId: r.order.id, orderNo: r.order.no };
}
