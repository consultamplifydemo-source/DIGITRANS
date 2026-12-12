/**
 * Drops 15.3 project billing and timesheets (modules PRJ, TMS) and 16.1 contracts and recurring billing (modules X6, SUB).
 * - A project (wf.project) may have a billing agreement (ops.project_deal): the customer, a service item, a fixed price in milestones
 *   (ops.milestone) or by the hour (ops.project_rate per person). Reached milestones and approved hours become draft orders (pbill.order).
 * - Timesheets (ops.timesheet): each person's hours a day on a project; sent, then approved by the project's lead or a holder of
 *   ops.timesheet.approve, never one's own. At most 24 hours a day.
 * - Contracts (sales.contract, contract_line): an agreement with any party, its files and dates; active after someone else approves it. A customer
 *   contract with lines is billed every month, quarter, half year or year: a draft order is made on the day (nightly dtContractNightly_, or
 *   Make it now), priced as agreed. Renewal adds the same length and may raise the prices. Nothing is billed by itself: orders are confirmed and
 *   billed as any order.
 */
var BILLING_ACTIONS = {
  'pbill.get': { any: ['ops.project_deal.view', 'ops.project_deal.create'], fn: function (p, u) { return apiPbGet_(p, u); } },
  'pbill.save': { any: ['ops.project_deal.create', 'ops.project_deal.edit'], fn: function (p, u) { return apiPbSave_(p, u); } },
  'pbill.reach': { any: ['ops.project_deal.create', 'ops.project_deal.edit'], fn: function (p, u) { return apiPbReach_(p, u); } },
  'pbill.order': { p: 'sales.sales_order.create', fn: function (p, u) { return apiPbOrder_(p, u); } },
  'time.week': { p: 'ops.timesheet.create', fn: function (p, u) { return apiTimeWeek_(p, u); } },
  'time.save': { p: 'ops.timesheet.create', fn: function (p, u) { return apiTimeSave_(p, u); } },
  'time.send': { p: 'ops.timesheet.create', fn: function (p, u) { return apiTimeSend_(p, u); } },
  'time.waiting': { p: 'ops.timesheet.create', fn: function (p, u) { return apiTimeWaiting_(p, u); } },
  'time.decide': { p: 'ops.timesheet.create', fn: function (p, u) { return apiTimeDecide_(p, u); } },
  'contract.home': { p: 'sales.contract.view', fn: function (p, u) { return apiCtHome_(p, u); } },
  'contract.get': { p: 'sales.contract.view', fn: function (p, u) { return apiCtGet_(p, u); } },
  'contract.save': { any: ['sales.contract.create', 'sales.contract.edit'], fn: function (p, u) { return apiCtSave_(p, u); } },
  'contract.approve': { p: 'sales.contract.approve', fn: function (p, u) { return apiCtApprove_(p, u); } },
  'contract.bill': { p: 'sales.sales_order.create', fn: function (p, u) { return apiCtBill_(p, u); } },
  'contract.renew': { any: ['sales.contract.create', 'sales.contract.edit'], fn: function (p, u) { return apiCtRenew_(p, u); } },
  'contract.end': { any: ['sales.contract.create', 'sales.contract.approve'], fn: function (p, u) { return apiCtEnd_(p, u); } },
  'contract.file': { p: 'sales.contract.view', fn: function (p, u) { return apiCtFile_(p, u); } }
};
function dtServiceItems_(user) { return Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && i.kind === 'service' && dtBool_(i.is_sold) && !Tax.forItem(i, dtDay_()).error; }).map(function (i) { return { id: i.id, name: i.name, uom: i.sales_uom || i.base_uom, rate: dtPriceFor_(user, null, i.id, 1) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
function dtSellItems_(user) { return Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && dtBool_(i.is_sold) && !Tax.forItem(i, dtDay_()).error; }).map(function (i) { return { id: i.id, name: i.name, uom: i.sales_uom || i.base_uom, rate: dtPriceFor_(user, null, i.id, 1) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
function dtCustList_(user) { return Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status === 'active'; }).map(function (c) { return { id: c.party_id, name: dtParty_(c.party_id).name }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }); }

/* ---------------------------------------------------------------- project billing */
function dtPbProject_(id, user) { var sc = dtTkScope_(user), x = sc.projects[id]; if (!x || !(sc.all || dtPjIn_(x, user) || user.can('ops.project_deal.edit'))) throw new DtError('not_found', 'Not found'); return x; }
function dtPbDeal_(projectId) { return Store.find('ops.project_deal', function (d) { return d.project_id === projectId; })[0] || null; }
function apiPbGet_(p, user) {
  var x = dtPbProject_(p.projectId, user), d = dtPbDeal_(x.id), names = dtNames_(), can = user.can('ops.project_deal.create') || user.can('ops.project_deal.edit'), ord = user.can('sales.sales_order.create'), rates = {}; if (d) Store.find('ops.project_rate', function (r) { return r.project_deal_id === d.id; }).forEach(function (r) { rates[r.user_id] = dtNum_(r.rate); });
  var hours = Store.find('ops.timesheet', function (t) { return t.project_id === x.id; }), by = {}; hours.forEach(function (t) { var o = by[t.user_id] = by[t.user_id] || { id: t.user_id, name: names[t.user_id] || '', sent: 0, ok: 0, open: 0, billed: 0, rate: rates[t.user_id] || (d ? dtNum_(d.default_rate) : 0) }; var h = dtNum_(t.hours); if (t.status === 'sent') o.sent += h; if (t.status === 'approved') { o.ok += h; if (dtBool_(t.billable)) { if (t.sales_order_id) o.billed += h; else o.open += h; } } });
  var people = Object.keys(by).map(function (k) { var o = by[k]; ['sent', 'ok', 'open', 'billed'].forEach(function (z) { o[z] = dtR4_(o[z]); }); o.value = Ledger.r2(o.open * o.rate); return o; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var ms = d ? Store.find('ops.milestone', function (m) { return m.project_deal_id === d.id; }).sort(function (a, b) { return a.line_no - b.line_no; }) : [], ordNo = function (id) { var o = id ? Store.get('sales.sales_order', id) : null; return o ? o.so_no : ''; };
  return { project: { id: x.id, name: x.name, status: x.status }, customers: can ? dtCustList_(user) : [], items: can ? dtServiceItems_(user) : [], members: dtWkJson_(x.member_ids).concat([x.lead_user_id]).map(function (m) { return { id: m, name: names[m] || '', rate: rates[m] === undefined ? '' : rates[m] }; }), can: { edit: can, order: ord }, today: dtYmd_(dtDay_()),
    deal: d ? { id: d.id, version: d.version, partyId: d.party_id, customer: dtParty_(d.party_id).name, itemId: d.item_id, item: (Store.get('mdm.item', d.item_id) || {}).name, kind: d.kind, value: dtNum_(d.value), defaultRate: dtNum_(d.default_rate), poNo: d.customer_po || '' } : null, people: people,
    milestones: ms.map(function (m) { return { id: m.id, version: m.version, name: m.name, amount: dtNum_(m.amount), due: m.due_on ? dtYmd_(m.due_on) : '', status: m.status, reachedOn: m.reached_on ? dtYmd_(m.reached_on) : '', orderId: m.sales_order_id || '', orderNo: ordNo(m.sales_order_id) }; }),
    sum: { planned: Ledger.r2(ms.reduce(function (s, m) { return s + dtNum_(m.amount); }, 0)), reached: Ledger.r2(ms.filter(function (m) { return m.status !== 'planned'; }).reduce(function (s, m) { return s + dtNum_(m.amount); }, 0)), ordered: Ledger.r2(ms.filter(function (m) { return m.sales_order_id; }).reduce(function (s, m) { return s + dtNum_(m.amount); }, 0)), toBill: Ledger.r2(people.reduce(function (s, o) { return s + o.value; }, 0)) } };
}
/** pbill.save {projectId, version, partyId, itemId, kind: fixed | hourly, value, defaultRate, poNo, milestones: [{id, name, amount, due}], rates: {userId: rate}}. */
function apiPbSave_(p, user) {
  var x = dtPbProject_(p.projectId, user), d = dtPbDeal_(x.id), errs = [], it = Store.get('mdm.item', p.itemId), list = (p.milestones || []).filter(function (m) { return String(m.name || '').trim() || dtPrNo_(m.amount); }), old = {}, value = Ledger.r2(dtPrNo_(p.value));
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick a customer' }); if (!it || it.company_id !== user.companyId || it.kind !== 'service') errs.push({ field: 'itemId', message: 'Pick a service item' });
  if (['fixed', 'hourly'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'msg.required' });
  if (p.kind === 'fixed' && !(value > 0)) errs.push({ field: 'value', message: 'Enter an amount' }); if (p.kind === 'hourly' && !(dtPrNo_(p.defaultRate) > 0)) errs.push({ field: 'defaultRate', message: 'Enter an amount' });
  if (d) Store.find('ops.milestone', function (m) { return m.project_deal_id === d.id; }).forEach(function (m) { old[m.id] = m; });
  if (p.kind === 'fixed') { list.forEach(function (m, i) { var due = m.due ? dtDateIn_(m.due) : ''; if (!String(m.name || '').trim()) errs.push({ field: 'm' + i, message: 'msg.required' }); if (!(dtPrNo_(m.amount) > 0)) errs.push({ field: 'm' + i, message: 'Enter an amount' }); if (due === 'bad') errs.push({ field: 'm' + i, message: 'Pick a date' }); var o = old[m.id]; if (o && o.status !== 'planned' && Math.abs(dtNum_(o.amount) - dtPrNo_(m.amount)) > 0.004) errs.push({ field: 'm' + i, message: 'This milestone is already reached' }); }); var sum = Ledger.r2(list.reduce(function (s, m) { return s + dtPrNo_(m.amount); }, 0)); if (list.length && value > 0 && Math.abs(sum - value) > 0.004) errs.push({ field: 'milestones', message: 'The milestones add up to ' + sum.toFixed(2) + ', not ' + value.toFixed(2) }); Object.keys(old).forEach(function (k) { if (old[k].status !== 'planned' && !list.some(function (m) { return m.id === k; })) errs.push({ field: 'milestones', message: old[k].name + ' is already reached: it stays' }); }); }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('project_deal', user, function (tx) {
    var ch = { project_id: x.id, party_id: p.partyId, item_id: it.id, kind: p.kind, value: p.kind === 'fixed' ? value : '', default_rate: p.kind === 'hourly' ? Ledger.r2(dtPrNo_(p.defaultRate)) : '', customer_po: String(p.poNo || '').trim() }, id;
    if (d) { tx.update('ops.project_deal', d.id, ch, p.version); id = d.id; } else id = tx.insert('ops.project_deal', ch).id;
    Object.keys(old).forEach(function (k) { if (!list.some(function (m) { return m.id === k; }) && p.kind === 'fixed') tx.update('ops.milestone', k, { deleted_at: new Date() }); });
    if (p.kind === 'fixed') list.forEach(function (m, i) { var row = { line_no: i + 1, name: String(m.name).trim(), amount: Ledger.r2(dtPrNo_(m.amount)), due_on: m.due ? dtDateIn_(m.due) : '' }; if (old[m.id]) tx.update('ops.milestone', m.id, row); else tx.insert('ops.milestone', Object.assign(row, { project_deal_id: id, status: 'planned', reached_on: '', sales_order_id: '' })); });
    var rt = {}; Store.find('ops.project_rate', function (r) { return r.project_deal_id === id; }).forEach(function (r) { rt[r.user_id] = r; });
    Object.keys(p.rates || {}).forEach(function (u) { var v = p.rates[u] === '' || p.rates[u] === null ? null : Ledger.r2(dtPrNo_(p.rates[u])); if (rt[u]) { if (v === null) tx.update('ops.project_rate', rt[u].id, { deleted_at: new Date() }); else tx.update('ops.project_rate', rt[u].id, { rate: v }); } else if (v) tx.insert('ops.project_rate', { project_deal_id: id, user_id: u, rate: v }); });
  });
  return apiPbGet_({ projectId: x.id }, user);
}
function apiPbReach_(p, user) {
  var m = Store.get('ops.milestone', p.id), d = m ? Store.get('ops.project_deal', m.project_deal_id) : null; if (!d) throw new DtError('not_found', 'Not found'); dtPbProject_(d.project_id, user); if (p.back ? m.status !== 'reached' || m.sales_order_id : m.status !== 'planned') throw new DtError('invalid', 'This milestone is already ' + dtWordOf_(m.status));
  Tx.run('milestone', user, function (tx) { tx.update('ops.milestone', m.id, p.back ? { status: 'planned', reached_on: '' } : { status: 'reached', reached_on: dtDay_() }, p.version); if (!p.back) dtUsersWith_(user, 'sales.sales_order.create').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Milestone to bill: ' + m.name + ' · ₹' + dtNum_(m.amount), 'tasks'); }); });
  return apiPbGet_({ projectId: d.project_id }, user);
}
/** pbill.order {projectId, milestoneId}: the order of one reached milestone; without one, of all approved hours not billed yet (one line a rate). */
function apiPbOrder_(p, user) {
  var x = dtPbProject_(p.projectId, user), d = dtPbDeal_(x.id), cu = d ? dtCustomerByParty_(d.party_id) : null, lines = [], m = null, hrs = [], it; if (!d || !cu) throw new DtError('invalid', 'Enter the billing agreement first'); it = Store.get('mdm.item', d.item_id);
  if (p.milestoneId) { m = Store.get('ops.milestone', p.milestoneId); if (!m || m.project_deal_id !== d.id) throw new DtError('not_found', 'Not found'); if (m.status !== 'reached' || m.sales_order_id) throw new DtError('invalid', 'This milestone is not waiting to be billed'); lines = [{ item_id: it.id, qty: 1, uom: it.sales_uom || it.base_uom, amount: dtNum_(m.amount) }]; }
  else {
    if (d.kind !== 'hourly') throw new DtError('invalid', 'This project is billed by milestones'); var rates = {}; Store.find('ops.project_rate', function (r) { return r.project_deal_id === d.id; }).forEach(function (r) { rates[r.user_id] = dtNum_(r.rate); });
    hrs = Store.find('ops.timesheet', function (t) { return t.project_id === x.id && t.status === 'approved' && dtBool_(t.billable) && !t.sales_order_id; }); var by = {}; hrs.forEach(function (t) { var r = rates[t.user_id] || dtNum_(d.default_rate); by[r] = (by[r] || 0) + dtNum_(t.hours); }); lines = Object.keys(by).map(function (r) { return { item_id: it.id, qty: dtR4_(by[r]), uom: it.sales_uom || it.base_uom, price: Number(r) }; }); if (!lines.length) throw new DtError('invalid', 'No approved hours to bill');
    if (!dtWholeOk_(it.sales_uom || it.base_uom, 0.5) && lines.some(function (l) { return Math.abs(l.qty - Math.round(l.qty)) > 1e-9; })) throw new DtError('invalid', it.name + ' is counted in whole numbers: use an item in hours');
  }
  var r = apiOrderSave_({ customerId: cu.id, customer_po_no: d.customer_po || x.name, lines: lines, _agreed: true }, user);
  Tx.run('project_order', user, function (tx) { if (m) tx.update('ops.milestone', m.id, { sales_order_id: r.order.id, status: 'ordered' }); hrs.forEach(function (t) { tx.update('ops.timesheet', t.id, { sales_order_id: r.order.id }); }); });
  return { orderId: r.order.id, orderNo: r.order.no };
}

/* ---------------------------------------------------------------- timesheets */
function dtTimeMonday_(v) { var d = v ? dtDateIn_(v) : dtDay_(); if (!d || d === 'bad') d = dtDay_(); return dtAddDays_(d, -((d.getDay() + 6) % 7)); }
function dtTimeLead_(t, user) { var x = Store.get('wf.project', t.project_id); return !!x && t.user_id !== user.id && (x.lead_user_id === user.id || user.can('ops.timesheet.approve')); }
function apiTimeWeek_(p, user) {
  var mon = dtTimeMonday_(p.from), sun = dtAddDays_(mon, 6), sc = dtTkScope_(user), mine = Store.find('ops.timesheet', function (t) { var d = dtDay_(t.work_date); return t.user_id === user.id && t.company_id === user.companyId && d >= mon && d <= sun; }), days = [];
  for (var i = 0; i < 7; i++) { var dd = dtYmd_(dtAddDays_(mon, i)), rows = mine.filter(function (t) { return dtYmd_(dtDay_(t.work_date)) === dd; }); days.push({ date: dd, total: dtR4_(rows.reduce(function (s, t) { return s + (t.status === 'rejected' ? 0 : dtNum_(t.hours)); }, 0)), rows: rows.map(function (t) { return { id: t.id, version: t.version, projectId: t.project_id, project: (sc.projects[t.project_id] || {}).name || '', hours: dtNum_(t.hours), note: t.note || '', billable: dtBool_(t.billable), status: t.status, why: t.reject_note || '' }; }) }); }
  return { from: dtYmd_(mon), days: days, today: dtYmd_(dtDay_()), total: dtR4_(days.reduce(function (s, d) { return s + d.total; }, 0)), drafts: mine.filter(function (t) { return t.status === 'draft' || t.status === 'rejected'; }).length, projects: Object.keys(sc.projects).map(function (k) { return sc.projects[k]; }).filter(function (x) { return x.status === 'active' && dtPjIn_(x, user); }).map(function (x) { return { id: x.id, name: x.name }; }), waiting: dtTimeWaiting_(user).length };
}
/** time.save {id, version, date, projectId, hours, note, billable, drop}. */
function apiTimeSave_(p, user) {
  var t = p.id ? Store.get('ops.timesheet', p.id) : null, errs = [], d = dtDateIn_(p.date), h = dtPrNo_(p.hours), sc = dtTkScope_(user); if (p.id && (!t || t.user_id !== user.id)) throw new DtError('not_found', 'Not found'); if (t && ['draft', 'rejected'].indexOf(t.status) < 0) throw new DtError('invalid', 'These hours were already sent');
  if (p.drop) { Tx.run('time_drop', user, function (tx) { tx.update('ops.timesheet', t.id, { deleted_at: new Date() }, p.version); }); return apiTimeWeek_({ from: dtYmd_(dtDay_(t.work_date)) }, user); }
  if (!d || d === 'bad' || d > dtDay_()) errs.push({ field: 'date', message: 'A day up to today' }); else if (d < dtAddDays_(dtDay_(), -31)) errs.push({ field: 'date', message: 'At most 31 days back' });
  if (!sc.projects[p.projectId] || sc.projects[p.projectId].status !== 'active' || !dtPjIn_(sc.projects[p.projectId], user)) errs.push({ field: 'projectId', message: 'Pick a project' }); if (!(h > 0) || h > 24) errs.push({ field: 'hours', message: 'Enter the hours, up to 24' });
  if (!errs.length) { var other = Store.find('ops.timesheet', function (z) { return z.user_id === user.id && z.id !== (t && t.id) && z.status !== 'rejected' && dtYmd_(dtDay_(z.work_date)) === dtYmd_(d); }).reduce(function (s, z) { return s + dtNum_(z.hours); }, 0); if (other + h > 24) errs.push({ field: 'hours', message: 'More than 24 hours on this day' }); }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('time_save', user, function (tx) { var ch = { work_date: d, project_id: p.projectId, hours: dtR4_(h), note: String(p.note || '').trim(), billable: p.billable !== false, status: 'draft', reject_note: '' }; if (t) tx.update('ops.timesheet', t.id, ch, p.version); else tx.insert('ops.timesheet', Object.assign(ch, { user_id: user.id, sales_order_id: '' })); });
  return apiTimeWeek_({ from: dtYmd_(d) }, user);
}
function apiTimeSend_(p, user) {
  var mon = dtTimeMonday_(p.from), sun = dtAddDays_(mon, 6), list = Store.find('ops.timesheet', function (t) { var d = dtDay_(t.work_date); return t.user_id === user.id && t.company_id === user.companyId && d >= mon && d <= sun && t.status === 'draft'; }); if (!list.length) throw new DtError('invalid', 'Nothing to send');
  Tx.run('time_send', user, function (tx) { var told = {}; list.forEach(function (t) { tx.update('ops.timesheet', t.id, { status: 'sent' }); var x = Store.get('wf.project', t.project_id) || {}; if (x.lead_user_id && x.lead_user_id !== user.id && !told[x.lead_user_id]) { told[x.lead_user_id] = true; dtNotify_(tx, x.lead_user_id, 'Hours to approve: ' + user.name, 'timesheets'); } else if (x.lead_user_id === user.id && !told.up) { told.up = true; dtUsersWith_(user, 'ops.timesheet.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Hours to approve: ' + user.name, 'timesheets'); }); } }); });
  return apiTimeWeek_({ from: dtYmd_(mon) }, user);
}
function dtTimeWaiting_(user) { return Store.find('ops.timesheet', function (t) { return t.company_id === user.companyId && t.status === 'sent' && dtTimeLead_(t, user); }); }
function apiTimeWaiting_(p, user) { var names = dtNames_(); return { rows: dtTimeWaiting_(user).map(function (t) { return { id: t.id, version: t.version, who: names[t.user_id] || '', date: dtYmd_(dtDay_(t.work_date)), project: (Store.get('wf.project', t.project_id) || {}).name || '', hours: dtNum_(t.hours), note: t.note || '', billable: dtBool_(t.billable) }; }).sort(function (a, b) { return a.who === b.who ? (a.date < b.date ? -1 : 1) : a.who < b.who ? -1 : 1; }) }; }
/** time.decide {ids, approve, note}. */
function apiTimeDecide_(p, user) {
  var list = (p.ids || []).map(function (i) { return Store.get('ops.timesheet', i); }).filter(function (t) { return t && t.company_id === user.companyId && t.status === 'sent' && dtTimeLead_(t, user); }), note = String(p.note || '').trim(); if (!list.length) throw new DtError('invalid', 'Pick at least one'); if (!p.approve && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  Tx.run('time_decide', user, function (tx) { var told = {}; list.forEach(function (t) { tx.update('ops.timesheet', t.id, { status: p.approve ? 'approved' : 'rejected', decided_by: user.id, reject_note: p.approve ? '' : note }); if (!p.approve && !told[t.user_id]) { told[t.user_id] = true; dtNotify_(tx, t.user_id, 'Hours sent back: ' + note, 'timesheets'); } }); });
  return apiTimeWaiting_({}, user);
}

/* ---------------------------------------------------------------- contracts and recurring billing */
var CT_KINDS_ = ['service_contract', 'subscription', 'rental', 'supply', 'lease', 'other_contract'], CT_EVERY_ = { monthly_bill: 1, quarterly_bill: 3, half_yearly_bill: 6, yearly_bill: 12 };
function dtCtOf_(id, user) { var c = Store.get('sales.contract', id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return c; }
function dtCtLines_(id) { return Store.find('sales.contract_line', function (l) { return l.contract_id === id; }).sort(function (a, b) { return a.line_no - b.line_no; }); }
function dtCtMonths_(d, n, day) { var x = new Date(d.getFullYear(), d.getMonth() + n, 1), last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); return new Date(x.getFullYear(), x.getMonth(), Math.min(day || d.getDate(), last)); }
function dtCtState_(c) { var t = dtDay_(); return c.status === 'active' && c.end_on && dtDay_(c.end_on) < t ? 'run_out' : c.status; }
function dtCtRow_(c) { var lines = dtCtLines_(c.id); return { id: c.id, no: c.contract_no, title: c.title, party: dtParty_(c.party_id).name, kind: c.kind, side: c.side, start: dtYmd_(c.start_on), end: c.end_on ? dtYmd_(c.end_on) : '', status: dtCtState_(c), each: Ledger.r2(lines.reduce(function (s, l) { return s + dtNum_(l.qty) * dtNum_(l.price); }, 0)), every: c.bill_every || '', next: c.next_bill_on ? dtYmd_(c.next_bill_on) : '', soon: c.status === 'active' && !!c.end_on && dtDay_(c.end_on) >= dtDay_() && dtDay_(c.end_on) <= dtAddDays_(dtDay_(), dtNum_(c.notice_days) || 30) }; }
function apiCtHome_(p, user) {
  var rows = Store.find('sales.contract', function (c) { return c.company_id === user.companyId; }).map(dtCtRow_), q = String(p.q || '').toLowerCase().trim(), tab = p.tab || 'active', per = rows.filter(function (r) { return r.status === 'active' && r.every; }).reduce(function (s, r) { return s + r.each / CT_EVERY_[r.every]; }, 0);
  return { rows: rows.filter(function (r) { return (tab === 'active' ? r.status === 'active' || r.status === 'draft' : tab === 'soon' ? r.soon || r.status === 'run_out' : r.status !== 'active' && r.status !== 'draft') && (!q || (r.no + ' ' + r.title + ' ' + r.party).toLowerCase().indexOf(q) >= 0); }).sort(function (a, b) { return tab === 'soon' ? (a.end < b.end ? -1 : 1) : b.no.localeCompare(a.no); }), soon: rows.filter(function (r) { return r.soon || r.status === 'run_out'; }).length, perMonth: Ledger.r2(per), can: { create: user.can('sales.contract.create') } };
}
function apiCtGet_(p, user) {
  var out = { kinds: CT_KINDS_, every: Object.keys(CT_EVERY_), today: dtYmd_(dtDay_()), subOn: user.modules.SUB !== false, parties: Store.find('mdm.party', function (x) { return x.company_id === user.companyId && x.status !== 'merged' && x.status !== 'inactive'; }).map(function (x) { return { id: x.id, name: x.name, customer: !!dtCustomerByParty_(x.id) }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }), items: dtSellItems_(user), people: dtWkPeople_(user, 'sales.contract.view'), contract: null }; if (!p.id) return out;
  var c = dtCtOf_(p.id, user), names = dtNames_(), ed = user.can('sales.contract.create') || user.can('sales.contract.edit');
  out.contract = Object.assign(dtCtRow_(c), { version: c.version, partyId: c.party_id, note: c.note || '', value: c.value === '' || c.value == null ? '' : dtNum_(c.value), noticeDays: dtNum_(c.notice_days), ownerId: c.owner_user_id || '', owner: names[c.owner_user_id] || '', billDay: dtNum_(c.bill_day) || '', inArrears: dtBool_(c.in_arrears), raisePct: dtNum_(c.raise_pct), by: names[c.prepared_by] || '', approvedBy: names[c.approved_by] || '', endNote: c.end_note || '', files: dtWkFilesShow_(c.attachments), renewed: dtNum_(c.renewed),
    lines: dtCtLines_(c.id).map(function (l) { var it = Store.get('mdm.item', l.item_id) || {}; return { item_id: l.item_id, item: it.name, uom: l.uom_code, qty: dtNum_(l.qty), price: dtNum_(l.price) }; }), bills: Store.find('sales.contract_bill', function (b) { return b.contract_id === c.id; }).sort(function (a, b) { return new Date(b.period_from) - new Date(a.period_from); }).map(function (b) { var o = Store.get('sales.sales_order', b.sales_order_id) || {}; return { from: dtYmd_(b.period_from), to: dtYmd_(b.period_to), orderId: b.sales_order_id, no: o.so_no || '', status: o.status || '', total: dtNum_(o.total_value) }; }),
    canEdit: ed && c.status === 'draft', canApprove: c.status === 'draft' && user.can('sales.contract.approve') && c.prepared_by !== user.id, canBill: c.status === 'active' && !!c.next_bill_on && dtDay_(c.next_bill_on) <= dtAddDays_(dtDay_(), 31) && user.can('sales.sales_order.create'), canRenew: ed && c.status === 'active' && !!c.end_on, canEnd: (c.status === 'active' && user.can('sales.contract.approve')) || (c.status === 'draft' && ed) });
  return out;
}
/** contract.save {id, version, title, partyId, side: customer | vendor, kind, start, end, value, noticeDays, ownerId, note, every, billDay, inArrears, raisePct, lines, files}. */
function apiCtSave_(p, user) {
  var c = p.id ? dtCtOf_(p.id, user) : null, errs = [], pt = Store.get('mdm.party', p.partyId), s = dtDateIn_(p.start), e = p.end ? dtDateIn_(p.end) : '', every = p.every || '', lines = (p.lines || []).filter(function (l) { return l.item_id; }); if (c && c.status !== 'draft') throw new DtError('invalid', 'Only a draft can be changed');
  if (!String(p.title || '').trim()) errs.push({ field: 'title', message: 'msg.required' }); if (!pt || pt.company_id !== user.companyId) errs.push({ field: 'partyId', message: 'Pick a party' }); if (CT_KINDS_.indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'msg.required' }); if (['customer', 'vendor'].indexOf(p.side) < 0) errs.push({ field: 'side', message: 'msg.required' });
  if (!s || s === 'bad') errs.push({ field: 'start', message: 'Pick a date' }); if (e === 'bad' || (e && s && s !== 'bad' && e < s)) errs.push({ field: 'end', message: 'Pick a date' });
  if (every) {
    if (user.modules.SUB === false) errs.push({ field: 'every', message: 'Recurring billing is not switched on' }); if (p.side !== 'customer' || (pt && !dtCustomerByParty_(pt.id))) errs.push({ field: 'partyId', message: 'Pick a customer' }); if (!CT_EVERY_[every]) errs.push({ field: 'every', message: 'msg.required' }); if (!lines.length) errs.push({ field: 'lines', message: 'Add at least one item' });
    lines.forEach(function (l, i) { var it = Store.get('mdm.item', l.item_id); if (!it || it.company_id !== user.companyId || !dtBool_(it.is_sold)) errs.push({ field: 'l' + i, message: 'This item is not for sale' }); else if (!(dtPrNo_(l.qty) > 0) || !dtWholeOk_(it.sales_uom || it.base_uom, dtPrNo_(l.qty))) errs.push({ field: 'l' + i, message: it.name + ': enter a quantity above 0' }); else if (!(dtPrNo_(l.price) > 0)) errs.push({ field: 'l' + i, message: it.name + ': enter a price above 0' }); });
    if (p.billDay && !(Math.round(dtPrNo_(p.billDay)) >= 1 && dtPrNo_(p.billDay) <= 31)) errs.push({ field: 'billDay', message: 'A day from 1 to 31' });
  } else lines = [];
  if (dtPrNo_(p.raisePct) < 0 || dtPrNo_(p.raisePct) > 100) errs.push({ field: 'raisePct', message: '0 to 100' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var made = dtWkFiles_(p.files), id;
  dtWkSave_(made, function () { Tx.run('contract_save', user, function (tx) {
    var ch = { title: String(p.title).trim().slice(0, 150), party_id: pt.id, side: p.side, kind: p.kind, start_on: s, end_on: e || '', value: p.value === '' || p.value == null ? '' : Ledger.r2(dtPrNo_(p.value)), notice_days: Math.max(0, Math.round(dtPrNo_(p.noticeDays))) || 30, owner_user_id: p.ownerId || user.id, note: String(p.note || '').trim(), bill_every: every, bill_day: every ? Math.round(dtPrNo_(p.billDay)) || s.getDate() : '', in_arrears: !!p.inArrears, raise_pct: dtPrNo_(p.raisePct), prepared_by: user.id, attachments: (c ? dtWkJson_(c.attachments) : []).concat(made), next_bill_on: '', period_from: '' };
    if (every) { ch.period_from = s; ch.next_bill_on = p.inArrears ? dtAddDays_(dtCtMonths_(s, CT_EVERY_[every], s.getDate()), -1) : s; }
    if (c) { tx.update('sales.contract', c.id, ch, p.version); id = c.id; dtCtLines_(c.id).forEach(function (l) { tx.update('sales.contract_line', l.id, { deleted_at: new Date() }); }); } else id = tx.insert('sales.contract', Object.assign(ch, { contract_no: Numbers.next(tx, user, 'contract', dtDay_()), status: 'draft', renewed: 0, told_on: '' })).id;
    lines.forEach(function (l, i) { var it = Store.get('mdm.item', l.item_id); tx.insert('sales.contract_line', { contract_id: id, line_no: i + 1, item_id: it.id, qty: dtPrNo_(l.qty), uom_code: it.sales_uom || it.base_uom, price: Ledger.r2(dtPrNo_(l.price)) }); });
  }); });
  return apiCtGet_({ id: id }, user);
}
function apiCtApprove_(p, user) { var c = dtCtOf_(p.id, user); if (c.status !== 'draft') throw new DtError('invalid', 'This contract is already ' + dtWordOf_(c.status)); if (c.prepared_by === user.id) throw new DtError('sod', 'Someone else approves it'); Tx.run('contract_approve', user, function (tx) { tx.update('sales.contract', c.id, { status: 'active', approved_by: user.id, approved_at: new Date() }, p.version); tx.log('sales.contract', c.id, 'approve', ''); if (c.prepared_by) dtNotify_(tx, c.prepared_by, 'Contract approved: ' + c.contract_no + ' ' + c.title, 'contracts2|sales.contract|' + c.id); }); return apiCtGet_({ id: c.id }, user); }
/** The order of one period (its own saves), then the next period. Returns the order's number, '' when nothing is due. */
function dtCtBillOne_(c, user) {
  var every = CT_EVERY_[c.bill_every], cu = dtCustomerByParty_(c.party_id); if (!every || !c.next_bill_on || !cu) return '';
  var from = dtDay_(c.period_from), day = dtDay_(c.start_on).getDate(), to = dtAddDays_(dtCtMonths_(from, every, day), -1); if (c.end_on && from > dtDay_(c.end_on)) return '';
  var full = Math.round((to - from) / 864e5) + 1, cut = c.end_on && dtDay_(c.end_on) < to ? dtDay_(c.end_on) : null, share = cut ? (Math.round((cut - from) / 864e5) + 1) / full : 1, made = Store.find('sales.contract_bill', function (b) { return b.contract_id === c.id && dtYmd_(b.period_from) === dtYmd_(from); })[0], oid = made ? made.sales_order_id : '', no = '';
  if (!oid) { var r = apiOrderSave_({ _agreed: true, customerId: cu.id, customer_po_no: c.contract_no + ' ' + dtYmd_(from) + '/' + dtYmd_(cut || to), lines: dtCtLines_(c.id).map(function (l) { return { item_id: l.item_id, qty: dtNum_(l.qty), uom: l.uom_code, amount: Ledger.r2(dtNum_(l.qty) * dtNum_(l.price) * share) }; }) }, user); oid = r.order.id; no = r.order.no; }
  var nf = dtCtMonths_(from, every, day), nb = dtBool_(c.in_arrears) ? dtAddDays_(dtCtMonths_(nf, every, day), -1) : nf; if (c.end_on) { if (nf > dtDay_(c.end_on)) nb = ''; else if (dtBool_(c.in_arrears) && nb > dtDay_(c.end_on)) nb = dtDay_(c.end_on); }
  Tx.run('contract_bill', user, function (tx) { if (!made) tx.insert('sales.contract_bill', { contract_id: c.id, period_from: from, period_to: cut || to, sales_order_id: oid }); tx.update('sales.contract', c.id, { period_from: nf, next_bill_on: nb, last_problem: '' }); if (c.owner_user_id && c.owner_user_id !== user.id) dtNotify_(tx, c.owner_user_id, 'Order made for contract ' + c.contract_no + ' · ' + (dtParty_(c.party_id).name || '') + ': confirm and bill it', 'contracts2|sales.contract|' + c.id); });
  return no;
}
function apiCtBill_(p, user) { var c = dtCtOf_(p.id, user); if (c.status !== 'active' || !c.next_bill_on || dtDay_(c.next_bill_on) > dtAddDays_(dtDay_(), 31)) throw new DtError('invalid', 'Nothing to bill yet'); if (p.version !== undefined && Number(p.version) !== Number(c.version)) throw new DtError('changed', 'msg.record_changed'); dtCtBillOne_(c, user); return apiCtGet_({ id: c.id }, user); }
/** contract.renew {id, version, end, raisePct}: the end moves; prices go up from the next bill. */
function apiCtRenew_(p, user) {
  var c = dtCtOf_(p.id, user), e = dtDateIn_(p.end), up = p.raisePct === undefined || p.raisePct === '' ? 0 : dtPrNo_(p.raisePct), errs = []; if (c.status !== 'active' || !c.end_on) throw new DtError('invalid', 'This contract is ' + dtWordOf_(c.status));
  if (!e || e === 'bad' || e <= dtDay_(c.end_on)) errs.push({ field: 'end', message: 'A day after the present end' }); if (up < 0 || up > 100) errs.push({ field: 'raisePct', message: '0 to 100' }); if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('contract_renew', user, function (tx) { var ch = { end_on: e, renewed: dtNum_(c.renewed) + 1, told_on: '' }; if (c.bill_every && !c.next_bill_on) { var nf = dtDay_(c.period_from); ch.next_bill_on = dtBool_(c.in_arrears) ? dtAddDays_(dtCtMonths_(nf, CT_EVERY_[c.bill_every], dtDay_(c.start_on).getDate()), -1) : nf; } if (up) dtCtLines_(c.id).forEach(function (l) { tx.update('sales.contract_line', l.id, { price: Ledger.r2(dtNum_(l.price) * (1 + up / 100)) }); }); tx.update('sales.contract', c.id, ch, p.version); tx.log('sales.contract', c.id, 'amend', 'Renewed to ' + dtYmd_(e) + (up ? ', prices + ' + up + ' %' : '')); });
  return apiCtGet_({ id: c.id }, user);
}
function apiCtEnd_(p, user) { var c = dtCtOf_(p.id, user), note = String(p.note || '').trim(); if (!(c.status === 'active' && user.can('sales.contract.approve')) && c.status !== 'draft') throw new DtError('no_access', 'msg.no_access'); if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]); Tx.run('contract_end', user, function (tx) { tx.update('sales.contract', c.id, { status: c.status === 'draft' ? 'cancelled' : 'ended', end_note: note, next_bill_on: '' }, p.version); tx.log('sales.contract', c.id, 'status', 'ended: ' + note); }); return apiCtGet_({ id: c.id }, user); }
function apiCtFile_(p, user) { return dtWkFileOut_(dtWkJson_(dtCtOf_(p.id, user).attachments), p.fileId); }
/** Nightly: orders that are due, in the name of the contract's owner; contracts ending within their notice days are told once. */
function dtContractNightly_(user) {
  if (!Config.has('sales.contract')) return 0; var today = dtDay_(), n = 0, company = Store.get('mdm.company', user.companyId);
  Store.find('sales.contract', function (c) { return c.company_id === user.companyId && c.status === 'active'; }).map(function (c) { return c.id; }).forEach(function (id) {
    for (var g = 0; g < 12; g++) {
      var c = Store.get('sales.contract', id); if (!c.next_bill_on || dtDay_(c.next_bill_on) > today || (user.modules && user.modules.SUB === false)) break;
      var who = Store.get('mdm.user', c.owner_user_id); try { if (!who || who.status !== 'active') throw new DtError('invalid', 'The person who looks after it no longer signs in'); var ctx = Auth.context(who, company, 'nightly'); if (!ctx.can('sales.sales_order.create')) throw new DtError('invalid', 'The person who looks after it may not make orders'); if (!dtCtBillOne_(c, ctx) && Store.get('sales.contract', id).next_bill_on === c.next_bill_on) break; n++; }
      catch (e) { var say = String((e.errors && e.errors[0] && e.errors[0].message) || e.message).slice(0, 200); if (String(c.last_problem || '') !== say) Tx.run('contract_problem', user, function (tx) { tx.update('sales.contract', id, { last_problem: say }); dtUsersWith_(user, 'sales.contract.approve').forEach(function (u) { dtNotify_(tx, u.id, 'Contract ' + c.contract_no + ' was not billed: ' + say, 'contracts2|sales.contract|' + id); }); }); break; }
    }
    var x = Store.get('sales.contract', id); if (x.end_on && !x.told_on && dtDay_(x.end_on) <= dtAddDays_(today, dtNum_(x.notice_days) || 30)) { Tx.run('contract_remind', user, function (tx) { tx.update('sales.contract', id, { told_on: today }); if (x.owner_user_id) dtNotify_(tx, x.owner_user_id, 'Contract ' + x.contract_no + ' ' + x.title + ' ends on ' + dtYmd_(x.end_on), 'contracts2|sales.contract|' + id); }); n++; }
  });
  return n;
}
