/**
 * Drop 12.1: reporting tables (module C10). rpt.monthly_fact keeps one figure per company, month, measure and what it is split by
 * (customer, vendor, item, category, ledger, department), worked out from the records; nothing is entered there. The figures of this
 * month and the last are worked out again every night (job reporting) and any month again on request, so a report reads a few rows
 * instead of every bill. rpt.saved_view keeps a person's own views, shared when they wish.
 * Each measure needs the right that shows the records behind it (MIS_MEASURES_), so nobody sees more here than on the screens.
 */
var MIS_ACTIONS = {
  'mis.home': { p: 'rpt.monthly_fact.view', fn: function (p, u) { return apiMisHome_(p, u); } },
  'mis.get': { p: 'rpt.monthly_fact.view', fn: function (p, u) { return apiMisGet_(p, u); } },
  'mis.rebuild': { p: 'rpt.monthly_fact.view', fn: function (p, u) { return apiMisRebuild_(p, u); } },
  'mis.viewSave': { p: 'rpt.saved_view.create', fn: function (p, u) { return apiMisViewSave_(p, u); } },
  'mis.viewDrop': { p: 'rpt.saved_view.create', fn: function (p, u) { return apiMisViewDrop_(p, u); } }
};
/** measure: [right, splits, closing (a figure at the end of the month, not a sum), better: 1 up, -1 down, 0 neither, count]. */
var MIS_MEASURES_ = {
  sales: ['sales.invoice.view', ['customer', 'item', 'category'], false, 1], orders: ['sales.sales_order.view', ['customer', 'item'], false, 1], margin: ['fin.statement.view', ['item', 'category'], false, 1],
  purchases: ['purchase.supplier_bill.view', ['vendor', 'item', 'category'], false, 0], received: ['fin.receipt.view', ['customer'], false, 1], paid: ['fin.payment.view', ['vendor'], false, 0],
  income: ['fin.statement.view', ['ledger'], false, 1], expense: ['fin.statement.view', ['ledger'], false, -1], profit: ['fin.statement.view', [], false, 1],
  receivable: ['fin.receipt.view', ['customer'], true, -1], overdue: ['fin.receipt.view', ['customer'], true, -1], payable: ['fin.payment.view', ['vendor'], true, 0],
  stock: ['purchase.stock_balance.report', ['item', 'category'], true, 0], headcount: ['mdm.employee.view_sensitive', ['department'], true, 0, true], payroll: ['hr.payroll_run.view', [], false, 0]
};

/* ---------------------------------------------------------------- working a month out */
function dtMisRange_(period) { var y = Number(period.slice(0, 4)), m = Number(period.slice(5, 7)); return { from: new Date(y, m - 1, 1), to: new Date(y, m, 0) }; }
function dtMisNow_() { return dtYmd_(dtDay_()).slice(0, 7); }
function dtMisAdd_(period, n) { var y = Number(period.slice(0, 4)), m = Number(period.slice(5, 7)) - 1 + n, d = new Date(y, m, 1); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
/** Every figure of a month: {'measure|split|key': {name, value, qty}}. */
function dtMisMonth_(user, period) {
  var R = dtMisRange_(period), end = dtAddDays_(R.to, 1), out = {}, inM = function (d) { if (!d) return false; d = dtDay_(d); return d >= R.from && d < end; }, items = dtItemsById_(), cats = {}; Store.all('mdm.item_category').forEach(function (c) { cats[c.id] = c.name; });
  var asOn = R.to < dtDay_() ? R.to : dtDay_();
  var put = function (m, split, key, name, v, q) { if (!v && !q) return; var k = m + '|' + split + '|' + key, o = out[k] = out[k] || { name: name, value: 0, qty: 0 }; o.value = Ledger.r2(o.value + v); o.qty = dtR4_(o.qty + (q || 0)); };
  var goods = function (m, itemId, v, q) { var i = items[itemId]; if (!i) return; put(m, 'item', i.id, i.name, v, q); put(m, 'category', i.item_category_id || '', cats[i.item_category_id] || '', v, q); };
  var party = function (m, split, id, v) { put(m, split, id, dtParty_(id).name || '', v); };
  var inv = {}, sold = {};
  Store.find('sales.invoice', function (x) { return x.company_id === user.companyId && x.status === 'issued' && inM(x.invoice_date); }).forEach(function (x) { inv[x.id] = x; put('sales', '', '', '', dtNum_(x.taxable_value)); party('sales', 'customer', x.customer_party_id, dtNum_(x.taxable_value)); });
  Store.find('sales.invoice_line', function (l) { return inv[l.invoice_id]; }).forEach(function (l) { goods('sales', l.item_id, dtNum_(l.taxable_value), dtNum_(l.qty) * dtLineF_(l)); sold[l.item_id] = (sold[l.item_id] || 0) + dtNum_(l.taxable_value); });
  Store.find('sales.credit_note', function (x) { return x.company_id === user.companyId && x.status === 'posted' && inM(x.credit_date); }).forEach(function (x) { put('sales', '', '', '', -dtNum_(x.taxable_value)); party('sales', 'customer', x.customer_party_id, -dtNum_(x.taxable_value)); Store.find('sales.credit_note_line', function (l) { return l.credit_note_id === x.id; }).forEach(function (l) { goods('sales', l.item_id, -dtNum_(l.taxable_value), 0); }); });
  var cost = {}; Store.find('purchase.stock_ledger', function (m) { return (m.movement_type === 'dispatch' || m.movement_type === 'sales_return') && inM(m.movement_date); }).forEach(function (m) { cost[m.item_id] = (cost[m.item_id] || 0) - dtNum_(m.value); });
  var mk = {}; Object.keys(sold).concat(Object.keys(cost)).forEach(function (k) { mk[k] = true; }); Object.keys(mk).forEach(function (k) { var v = Ledger.r2((sold[k] || 0) - (cost[k] || 0)); put('margin', '', '', '', v); goods('margin', k, v); });
  var so = {}; Store.find('sales.sales_order', function (x) { return x.company_id === user.companyId && ['draft', 'cancelled'].indexOf(x.status) < 0 && inM(x.order_date); }).forEach(function (x) { so[x.id] = x; put('orders', '', '', '', dtNum_(x.taxable_value)); party('orders', 'customer', x.customer_party_id, dtNum_(x.taxable_value)); });
  Store.find('sales.so_line', function (l) { return so[l.sales_order_id]; }).forEach(function (l) { put('orders', 'item', l.item_id, (items[l.item_id] || {}).name || '', Ledger.r2(dtNum_(l.qty) * dtNum_(l.net_rate)), dtNum_(l.qty) * dtLineF_(l)); });
  var pb = {}; Store.find('purchase.supplier_bill', function (x) { return x.company_id === user.companyId && x.status === 'posted' && inM(x.vendor_bill_date); }).forEach(function (x) { pb[x.id] = x; put('purchases', '', '', '', dtNum_(x.taxable_value)); party('purchases', 'vendor', x.vendor_party_id, dtNum_(x.taxable_value)); });
  Store.find('purchase.bill_line', function (l) { return pb[l.supplier_bill_id]; }).forEach(function (l) { goods('purchases', l.item_id, dtNum_(l.taxable_value), dtNum_(l.qty)); });
  Store.find('fin.receipt', function (x) { return x.company_id === user.companyId && x.status === 'posted' && inM(x.receipt_date); }).forEach(function (x) { put('received', '', '', '', dtNum_(x.amount)); if (x.party_id) party('received', 'customer', x.party_id, dtNum_(x.amount)); });
  Store.find('fin.payment', function (x) { return x.company_id === user.companyId && x.status === 'posted' && inM(x.payment_date); }).forEach(function (x) { put('paid', '', '', '', dtNum_(x.amount)); party('paid', 'vendor', x.party_id, dtNum_(x.amount)); });
  var L = dtFsLedgers_(user).led, je = {}; Store.find('fin.journal_entry', function (e) { return inM(e.posting_date) && e.voucher_type !== 'opening' && e.voucher_type !== 'closing'; }).forEach(function (e) { je[e.id] = true; });
  Store.find('fin.journal_line', function (l) { return je[l.journal_entry_id] && L[l.ledger_id] && (L[l.ledger_id].nature === 'income' || L[l.ledger_id].nature === 'expense'); }).forEach(function (l) {
    var led = L[l.ledger_id], n = Ledger.r2(dtNum_(l.debit) - dtNum_(l.credit)), m = led.nature === 'income' ? 'income' : 'expense', v = m === 'income' ? -n : n; put(m, '', '', '', v); put(m, 'ledger', led.id, led.code + ' · ' + led.name, v); put('profit', '', '', '', -n);
  });
  dtFsOpenItems_(user, 'receivable', asOn).forEach(function (x) { put('receivable', '', '', '', x.balance); party('receivable', 'customer', x.party, x.balance); if (x.late > 0) { put('overdue', '', '', '', x.balance); party('overdue', 'customer', x.party, x.balance); } });
  dtFsOpenItems_(user, 'payable', asOn).forEach(function (x) { put('payable', '', '', '', x.balance); party('payable', 'vendor', x.party, x.balance); });
  var h = {}; Store.find('purchase.stock_ledger', function (m) { return dtDay_(m.movement_date) < end; }).forEach(function (m) { var o = h[m.item_id] = h[m.item_id] || { q: 0, v: 0 }; o.q += dtNum_(m.qty_in) - dtNum_(m.qty_out); o.v += dtNum_(m.value); });
  Object.keys(h).forEach(function (k) { var v = Ledger.r2(h[k].v); if (!items[k] || (Math.abs(v) < 0.005 && Math.abs(h[k].q) < 1e-6)) return; put('stock', '', '', '', v); goods('stock', k, v, h[k].q); });
  var dn = {}; Store.all('mdm.department').forEach(function (d) { dn[d.code] = d.name; });
  Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.join_date && dtDay_(e.join_date) <= R.to && !(e.exit_date && dtDay_(e.exit_date) <= R.to && ['exited', 'transferred'].indexOf(e.status) >= 0); }).forEach(function (e) { var d = dtEmpDept_(e).dept; put('headcount', '', '', '', 1); put('headcount', 'department', d, dn[d] || '', 1); });
  Store.find('hr.payroll_run', function (x) { return x.company_id === user.companyId && String(x.period) === period && ['posted', 'paid'].indexOf(x.status) >= 0; }).forEach(function (x) { put('payroll', '', '', '', dtNum_(x.gross_total) + dtNum_(x.employer_total)); });
  if (!out['sales||']) out['sales||'] = { name: '', value: 0, qty: 0 };   // marks a month with nothing in it as worked out
  return out;
}
/** Work a month out and keep it: only what changed is written; what is no longer there becomes 0. */
function dtMisBuild_(user, period) {
  var now = dtMisMonth_(user, period), have = {}, n = 0;
  Store.find('rpt.monthly_fact', function (f) { return f.company_id === user.companyId && String(f.period) === period; }).forEach(function (f) { have[f.measure + '|' + (f.split || '') + '|' + (f.split_key || '')] = f; });
  var same = function (f, o) { return Math.abs(dtNum_(f.value) - o.value) < 0.005 && Math.abs(dtNum_(f.qty) - o.qty) < 1e-4 && String(f.split_name || '') === String(o.name || ''); };
  var ins = Object.keys(now).filter(function (k) { return !have[k]; }), upd = Object.keys(have).filter(function (k) { return !same(have[k], now[k] || { value: 0, qty: 0, name: have[k].split_name }); });
  if (!ins.length && !upd.length) return 0;
  Tx.run('reporting', user, function (tx) {
    ins.forEach(function (k) { var s = k.split('|'); tx.insert('rpt.monthly_fact', { period: period, measure: s[0], split: s[1], split_key: s[2], split_name: now[k].name, value: now[k].value, qty: now[k].qty }); n++; });
    upd.forEach(function (k) { var o = now[k] || { value: 0, qty: 0, name: have[k].split_name }; tx.update('rpt.monthly_fact', have[k].id, { value: o.value, qty: o.qty, split_name: o.name }); n++; });
  });
  return n;
}
function dtMisNightly_(user) { if (!Config.has('rpt.monthly_fact')) return 0; var p = dtMisNow_(); return dtMisBuild_(user, dtMisAdd_(p, -1)) + dtMisBuild_(user, p); }

/* ---------------------------------------------------------------- reading */
function dtMisMine_(user) { return Object.keys(MIS_MEASURES_).filter(function (m) { return user.can(MIS_MEASURES_[m][0]); }); }
function dtMisOk_(user, m, split) { var x = MIS_MEASURES_[m]; if (!x || (split && x[1].indexOf(split) < 0)) throw new DtError('invalid', 'invalid', [{ field: 'measure', message: 'Pick what to show' }]); if (!user.can(x[0])) throw new DtError('no_access', 'msg.no_access'); }
/** p.period (this month by default): a card per measure with last month, the same month last year and twelve months. */
function apiMisHome_(p, user) {
  var now = dtMisNow_(), per = /^\d{4}-\d{2}$/.test(String(p.period || '')) ? String(p.period) : now, mine = dtMisMine_(user), months = [], i, by = {};
  for (i = 11; i >= 0; i--) months.push(dtMisAdd_(per, -i));
  Store.find('rpt.monthly_fact', function (f) { return f.company_id === user.companyId && !f.split && mine.indexOf(f.measure) >= 0; }).forEach(function (f) { by[f.measure + '|' + f.period] = dtNum_(f.value); });
  var have = {}; Store.find('rpt.monthly_fact', function (f) { return f.company_id === user.companyId; }).forEach(function (f) { have[String(f.period)] = true; });
  var names = dtNames_();
  return { now: now, period: per, months: months, missing: months.filter(function (m) { return !have[m]; }), cards: mine.map(function (m) { var x = MIS_MEASURES_[m], g = function (k) { return by[m + '|' + k] === undefined ? 0 : by[m + '|' + k]; }; return { measure: m, closing: x[2], better: x[3], count: !!x[4], splits: x[1], value: g(per), last: g(dtMisAdd_(per, -1)), year: g(dtMisAdd_(per, -12)), trend: months.map(g) }; }),
    views: Store.find('rpt.saved_view', function (v) { return v.company_id === user.companyId && (v.user_id === user.id || dtBool_(v.is_shared)) && mine.indexOf(v.measure) >= 0; }).map(function (v) { return { id: v.id, version: v.version, name: v.name, measure: v.measure, split: v.split || '', months: dtNum_(v.months) || 12, shared: dtBool_(v.is_shared), mine: v.user_id === user.id, by: names[v.user_id] || '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) };
}
/** p: {measure, split, from, to}: month by month, and per row of the split; the same months of the year before beside the total. */
function apiMisGet_(p, user) {
  dtMisOk_(user, p.measure, p.split || ''); var to = /^\d{4}-\d{2}$/.test(String(p.to || '')) ? String(p.to) : dtMisNow_(), from = /^\d{4}-\d{2}$/.test(String(p.from || '')) ? String(p.from) : dtMisAdd_(to, -11), months = [], x = MIS_MEASURES_[p.measure], m = from;
  if (from > to) throw new DtError('invalid', 'invalid', [{ field: 'from', message: 'The start is after the end' }]);
  while (m <= to && months.length < 36) { months.push(m); m = dtMisAdd_(m, 1); }
  var idx = {}, prev = {}, zero = function () { return months.map(function () { return 0; }); }, total = zero(), before = zero(), rows = {}; months.forEach(function (k, i) { idx[k] = i; prev[dtMisAdd_(k, -12)] = i; });
  Store.find('rpt.monthly_fact', function (f) { return f.company_id === user.companyId && f.measure === p.measure; }).forEach(function (f) {
    var k = String(f.period), i = idx[k], s = f.split || ''; if (!s && prev[k] !== undefined) before[prev[k]] = dtNum_(f.value); if (i === undefined) return;
    if (!s) total[i] = dtNum_(f.value); else if (s === (p.split || '')) { var r = rows[f.split_key || ''] = rows[f.split_key || ''] || { key: f.split_key || '', name: f.split_name || '', months: zero(), qty: zero() }; r.months[i] = dtNum_(f.value); r.qty[i] = dtNum_(f.qty); r.name = f.split_name || r.name; }
  });
  var sum = function (a) { return x[2] ? a[a.length - 1] : Ledger.r2(a.reduce(function (s, v) { return s + v; }, 0)); };
  var list = Object.keys(rows).map(function (k) { var r = rows[k]; r.total = sum(r.months); r.totalQty = x[2] ? r.qty[r.qty.length - 1] : dtR4_(r.qty.reduce(function (s, v) { return s + v; }, 0)); return r; }).filter(function (r) { return r.months.some(function (v) { return v; }); }).sort(function (a, b) { return Math.abs(b.total) - Math.abs(a.total); }), all = sum(total);
  list.forEach(function (r) { r.pct = all ? Math.round(r.total / all * 1000) / 10 : 0; });
  return { measure: p.measure, split: p.split || '', splits: x[1], closing: x[2], count: !!x[4], from: from, to: to, months: months, total: total, before: before, sum: all, sumBefore: sum(before), rows: list.slice(0, 200), more: Math.max(0, list.length - 200) };
}
/** Work one month out again (the page asks for the missing ones one by one). */
function apiMisRebuild_(p, user) {
  var per = String(p.period || ''); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(per) || per > dtMisNow_() || per < dtMisAdd_(dtMisNow_(), -60)) throw new DtError('invalid', 'invalid', [{ field: 'period', message: 'Pick a month of the last five years' }]);
  return { period: per, changed: dtMisBuild_(Jobs.sysUser(user.companyId), per) };
}
function apiMisViewSave_(p, user) {
  dtMisOk_(user, p.measure, p.split || ''); var name = String(p.name || '').trim().slice(0, 60), old = p.id ? Store.get('rpt.saved_view', p.id) : null; if (!name) throw new DtError('invalid', 'invalid', [{ field: 'name', message: 'msg.required' }]);
  if (p.id && (!old || old.user_id !== user.id)) throw new DtError('no_access', 'msg.no_access');
  var row = { user_id: user.id, name: name, measure: p.measure, split: p.split || '', months: Math.min(36, Math.max(1, Math.round(dtNum_(p.months) || 12))), is_shared: !!p.shared };
  Tx.run('saved_view', user, function (tx) { if (old) tx.update('rpt.saved_view', old.id, row, p.version); else tx.insert('rpt.saved_view', row); });
  return apiMisHome_({}, user);
}
function apiMisViewDrop_(p, user) {
  var v = Store.get('rpt.saved_view', p.id); if (!v || v.user_id !== user.id) throw new DtError('no_access', 'msg.no_access');
  Tx.run('saved_view', user, function (tx) { tx.update('rpt.saved_view', v.id, { deleted_at: new Date() }, p.version); });
  return apiMisHome_({}, user);
}
