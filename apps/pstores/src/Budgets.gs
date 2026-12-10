/**
 * Drop 11.1 (design work/drop10/accounts-design.md): budgets (module X7).
 * - A budget belongs to a financial year and to the whole company or one cost centre (with the centres under it); a line per
 *   ledger (income, expense, or a fixed asset ledger = capital budget) and twelve months. Prepared by Accounts, approved by someone
 *   else with fin.budget.approve; a revision is a new budget that replaces the old one when approved.
 * - Actual = the journal: expenses debit less credit, income credit less debit. Opening and closing entries are left out; on asset
 *   ledgers also the entries of the asset register (they only move what was already bought).
 * - On order: what approved requests still have to buy and orders still have to bring, for things that are not kept in stock
 *   (stock becomes an expense when it is used), and vouchers waiting for approval.
 * - Cost centres: material given, goods and services received on a request, expense claims and salaries go to the cost centre of
 *   the department (or the position) by themselves while X7 is on; vouchers name theirs.
 * - The check (setting budget.check): when a request or an order is sent, or a voucher posted, each budget line it touches is
 *   compared with used + on order + this one (budget.basis: the whole year, or the year up to the month; budget.tolerance_pct).
 *   warn = told, and may go ahead; block = fin.budget_exception.approve must allow it (dtBudGate_). Emergency orders never wait.
 * - Nightly (job budgets): one notice when a line passes budget.alert_pct, another when it passes 100 %.
 */
var BUDGET_ACTIONS = {
  'bud.home': { fn: function (p, u) { return apiBudHome_(p, u); } },
  'bud.report': { fn: function (p, u) { return apiBudReport_(p, u); } },
  'bud.get': { fn: function (p, u) { return apiBudGet_(p, u); } },
  'bud.start': { any: ['fin.budget.create', 'fin.budget.edit'], fn: function (p, u) { return apiBudStart_(p, u); } },
  'bud.save': { any: ['fin.budget.create', 'fin.budget.edit'], fn: function (p, u) { return apiBudSave_(p, u); } },
  'bud.submit': { any: ['fin.budget.create', 'fin.budget.edit'], fn: function (p, u) { return apiBudSubmit_(p, u); } },
  'bud.decide': { p: 'fin.budget.approve', fn: function (p, u) { return apiBudDecide_(p, u); } },
  'bud.cancel': { any: ['fin.budget.create', 'fin.budget.edit'], fn: function (p, u) { return apiBudCancel_(p, u); } },
  'bud.revise': { any: ['fin.budget.create', 'fin.budget.edit'], fn: function (p, u) { return apiBudRevise_(p, u); } },
  'bud.overList': { fn: function (p, u) { return apiBudOver_(p, u); } },
  'bud.overDecide': { p: 'fin.budget_exception.approve', fn: function (p, u) { return apiBudOverDecide_(p, u); } },
  'bud.move': { any: ['fin.budget.create', 'fin.budget.edit'], fn: function (p, u) { return apiBudMove_(p, u); } },
  'bud.moveDecide': { p: 'fin.budget.approve', fn: function (p, u) { return apiBudMoveDecide_(p, u); } },
  'cc.list': { any: ['mdm.cost_centre.view', 'mdm.cost_centre.edit'], fn: function (p, u) { return apiCcList_(p, u); } },
  'cc.save': { any: ['mdm.cost_centre.create', 'mdm.cost_centre.edit'], fn: function (p, u) { return apiCcSave_(p, u); } }
};
var BUD_M_ = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12'];
var BUD_CAP_ = ['ppe', 'cwip', 'intangible_assets'];

/* ---------------------------------------------------------------- years, ledgers, cost centres */
function dtBudOn_(user) { return !!(user.modules && user.modules.X7); }
function dtBudNeed_(user) { if (!dtBudOn_(user)) throw new DtError('module_off', 'msg.module_off'); }
/** A year by its name ('2026-27'): {name, start, end, months: [{key: 'YYYY-MM', i}]}. */
function dtBudYear_(user, name) {
  var row = Store.find('mdm.fiscal_year', function (y) { return y.company_id === user.companyId && String(y.name) === String(name); })[0], start;
  if (row) start = dtDay_(row.start_date);
  else { var m = /^(\d{4})-\d{2}$/.exec(String(name || '')); if (!m) throw new DtError('invalid', 'invalid', [{ field: 'year', message: 'Pick the year' }]); start = new Date(Number(m[1]), 3, 1); }
  var months = []; for (var i = 0; i < 12; i++) { var d = new Date(start.getFullYear(), start.getMonth() + i, 1); months.push(d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2)); }
  return { name: String(name), start: start, end: new Date(start.getFullYear(), start.getMonth() + 12, 0), months: months };
}
function dtBudYearOf_(user, date) { try { return dtBudYear_(user, String(Ledger.year(user, dtDay_(date)).name)); } catch (e) { return null; } }
function dtBudYears_(user) {
  var names = Store.find('mdm.fiscal_year', function (y) { return y.company_id === user.companyId; }).sort(function (a, b) { return dtDay_(a.start_date) - dtDay_(b.start_date); });
  var out = names.map(function (y) { return String(y.name); }), last = names[names.length - 1];
  if (last) { var y = dtDay_(last.end_date); var n = y.getFullYear() + '-' + String(y.getFullYear() + 1).slice(2); if (out.indexOf(n) < 0) out.push(n); }
  return out;
}
function dtBudNow_(user) { var y = dtBudYearOf_(user, dtDay_()); return y ? y.name : dtBudYears_(user)[0]; }
function dtBudPrev_(user, Y) { var a = Y.start.getFullYear() - 1; return dtBudYear_(user, a + '-' + String(a + 1).slice(2)); }
/** Ledgers a budget can name: {id: {id, code, name, kind: income | expense | capital, group}}. */
function dtBudLedgers_(user) {
  var byG = dtLedgerGroupsById_(user), out = {};
  Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).forEach(function (l) {
    var nat = dtLedgerNature_(byG, l), line = l.sch3_line || dtGroupLine_(byG, l.ledger_group_id);
    var kind = nat === 'income' || nat === 'expense' ? nat : nat === 'asset' && BUD_CAP_.indexOf(line) >= 0 && l.ledger_type !== 'accumulated_depreciation' ? 'capital' : '';
    if (kind) out[l.id] = { id: l.id, code: String(l.code), name: l.name, kind: kind, group: (byG[l.ledger_group_id] || {}).name || '', stopped: l.status === 'stopped' };
  });
  return out;
}
function dtCcAll_(user) { return Store.find('mdm.cost_centre', function (c) { return c.company_id === user.companyId; }); }
/** {id: true} of a cost centre and everything under it. */
function dtCcTree_(all, id) {
  var out = {}, todo = [id];
  while (todo.length) { var x = todo.pop(); if (out[x]) continue; out[x] = true; all.forEach(function (c) { if (c.parent_id === x) todo.push(c.id); }); }
  return out;
}
/** The cost centre a department's spending goes to by itself ('' = none, or the module is off). */
function dtCcOfDept_(user, dept) {
  if (!dtBudOn_(user) || !dept) return '';
  var mine = dtCcAll_(user).filter(function (c) { return c.department_code === dept && c.status !== 'stopped'; });
  var d = mine.filter(function (c) { return dtBool_(c.is_default); })[0] || (mine.length === 1 ? mine[0] : null);
  return d ? d.id : '';
}
function dtCcOfEmp_(user, empId) {
  if (!dtBudOn_(user) || !empId) return '';
  var e = Store.get('mdm.employee', empId); if (!e) return '';
  var pos = e.position_id ? Store.get('mdm.position', e.position_id) : null;
  if (pos && pos.cost_centre_id) return pos.cost_centre_id;
  return dtCcOfDept_(user, dtEmpDept_(e).dept);
}
/** The cost centre of the request behind a request line. */
function dtCcOfReqLine_(user, requestLineId) {
  if (!dtBudOn_(user) || !requestLineId) return '';
  var l = Store.get('purchase.purchase_request_line', requestLineId), r = l && Store.get('purchase.purchase_request', l.purchase_request_id);
  return r ? dtCcOfDept_(user, r.department_code) : '';
}
/** Split a debit over cost centres: amounts {cc: amount} → journal lines. */
function dtCcLines_(ledgerId, byCc, narration) {
  return Object.keys(byCc).map(function (cc) { return { ledger_id: ledgerId, debit: byCc[cc], cost_centre_id: cc, line_narration: narration || '' }; });
}
function dtCcAdd_(o, cc, amt) { o[cc || ''] = Ledger.r2((o[cc || ''] || 0) + amt); }

/* ---------------------------------------------------------------- actual and on order */
/** What was posted in a year: [{led, cc, m (0-11), amount}]; the sign follows the ledger's kind. */
function dtBudActual_(user, Y, L) {
  var ent = {}, end = dtAddDays_(Y.end, 1), out = [];
  Store.find('fin.journal_entry', function (e) { var d = dtDay_(e.posting_date); return d >= Y.start && d < end && e.voucher_type !== 'opening' && e.voucher_type !== 'closing'; }).forEach(function (e) { ent[e.id] = e; });
  Store.find('fin.journal_line', function (l) { return ent[l.journal_entry_id] && L[l.ledger_id]; }).forEach(function (l) {
    var e = ent[l.journal_entry_id], led = L[l.ledger_id]; if (led.kind === 'capital' && String(e.source_table).indexOf('fin.asset_txn') === 0) return;
    var d = dtDay_(e.posting_date), m = (d.getFullYear() - Y.start.getFullYear()) * 12 + d.getMonth() - Y.start.getMonth(), a = Ledger.r2(dtNum_(l.debit) - dtNum_(l.credit));
    out.push({ led: l.ledger_id, cc: l.cost_centre_id || '', m: m, amount: led.kind === 'income' ? -a : a });
  });
  return out;
}
function dtBudBought_(user, item) { return !item ? Ledger.setting(user, 'ledger.purchase_expense') : dtBool_(item.is_stocked) && user.modules.X1 !== false ? '' : dtExpenseLedger_(user, item); }
/** The spending of a voucher's lines: [{led, cc, amount}] (debits less credits; blocked GST is cost). */
function dtBudVoucherParts_(v, lines) {
  return lines.map(function (l) { var blocked = v.kind === 'expense_bill' && l.itc === 'blocked' ? dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.igst) : 0; return { led: l.ledger_id, cc: l.cost_centre_id || '', amount: Ledger.r2(dtNum_(l.debit) + blocked - dtNum_(l.credit)) }; });
}
function dtBudPoParts_(user, lines, left) {
  return lines.map(function (l) {
    var q = left ? Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty)) : dtNum_(l.qty);
    return { led: dtBudBought_(user, Store.get('mdm.item', l.item_id) || null), cc: dtCcOfReqLine_(user, l.request_line_id), amount: Ledger.r2(q * dtNum_(l.net_rate)) };
  }).filter(function (x) { return x.led && x.amount > 0; });
}
/** Waiting to be spent: [{led, cc, amount}]. skip = the id of a document left out. A draft order keeps only what a request already asked for. */
function dtBudCommitted_(user, Y, skip) {
  var out = [], end = dtAddDays_(Y.end, 1), inY = function (d) { d = dtDay_(d); return d < end; }, now = dtBudYearOf_(user, dtDay_());
  if (!now || now.name !== Y.name) return out;   // what is open now falls on the current year
  Store.find('purchase.purchase_order', function (o) { return o.company_id === user.companyId && ['draft', 'awaiting_approval', 'approved', 'part_received'].indexOf(o.status) >= 0 && o.id !== skip && inY(o.po_date); }).forEach(function (o) {
    var ls = dtPoLines_(o.id); if (o.status === 'draft') ls = ls.filter(function (l) { return l.request_line_id; });
    out = out.concat(dtBudPoParts_(user, ls, true));
  });
  Store.find('purchase.purchase_request', function (r) { return r.company_id === user.companyId && ['awaiting_approval', 'approved', 'acknowledged', 'part_done', 'deferred'].indexOf(r.status) >= 0 && r.id !== skip; }).forEach(function (r) {
    var cc = dtCcOfDept_(user, r.department_code);
    dtReqLines_(r.id).forEach(function (l) { var q = dtToBuy_(l), led = q > 0 ? dtBudBought_(user, l.item_id ? Store.get('mdm.item', l.item_id) : null) : ''; if (led) out.push({ led: led, cc: cc, amount: Ledger.r2(q * dtNum_(l.estimated_rate)) }); });
  });
  Store.find('fin.voucher', function (v) { return v.company_id === user.companyId && v.status === 'awaiting_approval' && v.id !== skip && inY(v.voucher_date) && dtDay_(v.voucher_date) >= Y.start; }).forEach(function (v) { out = out.concat(dtBudVoucherParts_(v, dtVoucherLines_(v.id))); });
  return out;
}

/* ---------------------------------------------------------------- budgets */
function dtBudRow_(id, user) { var b = Store.get('fin.budget', id); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return b; }
function dtBudLines_(id) { return Store.find('fin.budget_line', function (l) { return l.budget_id === id && !l.deleted_at; }); }
function dtBudYearSum_(l) { return Ledger.r2(BUD_M_.reduce(function (s, k) { return s + dtNum_(l[k]); }, 0)); }
function dtBudApproved_(user, year) { return Store.find('fin.budget', function (b) { return b.company_id === user.companyId && String(b.fiscal_year) === String(year) && b.status === 'approved'; }); }
/** What a person sees: {all} or the cost centres of the departments they head. */
function dtBudScope_(user) {
  if (user.can('fin.budget.view')) return { all: true, ids: {} };
  var all = dtCcAll_(user), ids = {}, heads = {};
  Store.find('mdm.department', function (d) { return d.head_user_id === user.id; }).forEach(function (d) { heads[d.code] = true; });
  all.forEach(function (c) { if (heads[c.department_code]) { var t = dtCcTree_(all, c.id); Object.keys(t).forEach(function (k) { ids[k] = true; }); } });
  return { all: false, ids: ids };
}
function dtBudSees_(user) { var s = dtBudScope_(user); return s.all || Object.keys(s.ids).length > 0; }
function dtBudCan_(user, ccId) { var s = dtBudScope_(user); if (!(s.all || (ccId && s.ids[ccId]))) throw new DtError('no_access', 'msg.no_access'); }
function dtBudTotals_(user, lines, L) {
  var t = { income: 0, expense: 0, capital: 0 }; lines.forEach(function (l) { var k = (L[l.ledger_id] || {}).kind; if (k) t[k] = Ledger.r2(t[k] + dtBudYearSum_(l)); }); return t;
}
function dtBudView_(user, b, L, names, cc) {
  return { id: b.id, version: b.version, year: String(b.fiscal_year), name: b.name, ccId: b.cost_centre_id || '', cc: b.cost_centre_id ? cc[b.cost_centre_id] || '' : '', revision: dtNum_(b.revision_no), status: b.status, note: b.note || '',
    by: names[b.prepared_by] || '', mine: b.prepared_by === user.id, decidedBy: names[b.decided_by] || '', decidedAt: b.decided_at || '', decisionNote: b.decision_note || '', totals: dtBudTotals_(user, dtBudLines_(b.id), L) };
}
function apiBudHome_(p, user) {
  dtBudNeed_(user); var scope = dtBudScope_(user); if (!dtBudSees_(user)) throw new DtError('no_access', 'msg.no_access');
  var L = dtBudLedgers_(user), names = dtNames_(), cc = {}; dtCcAll_(user).forEach(function (c) { cc[c.id] = c.name; });
  var can = { edit: user.can('fin.budget.create') || user.can('fin.budget.edit'), approve: user.can('fin.budget.approve'), allow: user.can('fin.budget_exception.approve'), cc: user.can('mdm.cost_centre.create') || user.can('mdm.cost_centre.edit'), all: scope.all };
  return { years: dtBudYears_(user), year: p.year || dtBudNow_(user), now: dtBudNow_(user), month: dtDay_().getFullYear() + '-' + ('0' + (dtDay_().getMonth() + 1)).slice(-2), can: can,
    centres: dtCcAll_(user).filter(function (c) { return scope.all || scope.ids[c.id]; }).map(function (c) { return { id: c.id, name: c.name, stopped: c.status === 'stopped' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    ledgers: can.edit ? Object.keys(L).map(function (k) { return L[k]; }).filter(function (l) { return !l.stopped; }).sort(function (a, b) { return a.code.localeCompare(b.code); }) : [],
    budgets: Store.find('fin.budget', function (b) { return b.company_id === user.companyId && b.status !== 'cancelled' && (scope.all ? true : scope.ids[b.cost_centre_id] && (b.status === 'approved' || b.status === 'replaced')); })
      .sort(function (a, b) { return String(b.fiscal_year).localeCompare(String(a.fiscal_year)) || String(a.name).localeCompare(String(b.name)) || dtNum_(b.revision_no) - dtNum_(a.revision_no); }).map(function (b) { return dtBudView_(user, b, L, names, cc); }),
    waiting: can.allow ? Store.find('fin.budget_exception', function (x) { return x.status === 'asked'; }).length : 0 };
}
function apiBudGet_(p, user) {
  dtBudNeed_(user); var b = dtBudRow_(p.id, user); dtBudCan_(user, b.cost_centre_id);
  var L = dtBudLedgers_(user), cc = {}; dtCcAll_(user).forEach(function (c) { cc[c.id] = c.name; });
  var out = dtBudView_(user, b, L, dtNames_(), cc);
  out.lines = dtBudLines_(b.id).map(function (l) { var led = L[l.ledger_id] || {}; return { ledgerId: l.ledger_id, code: led.code || '', ledger: led.name || '', kind: led.kind || '', months: BUD_M_.map(function (k) { return dtNum_(l[k]); }), total: dtBudYearSum_(l), note: l.note || '' }; })
    .sort(function (x, y) { return x.code.localeCompare(y.code); });
  out.months = dtBudYear_(user, b.fiscal_year).months;
  out.canEdit = b.status === 'draft' && (user.can('fin.budget.create') || user.can('fin.budget.edit'));
  out.canDecide = b.status === 'awaiting_approval' && b.prepared_by !== user.id && user.can('fin.budget.approve');
  out.canRevise = b.status === 'approved' && (user.can('fin.budget.create') || user.can('fin.budget.edit'));
  out.canMove = out.canRevise && Config.has('fin.budget_transfer');   // Drop 19.17
  var names = dtNames_();
  out.moves = Config.has('fin.budget_transfer') ? Store.find('fin.budget_transfer', function (x) { return x.budget_id === b.id && x.status !== 'cancelled'; }).sort(function (x, y) { return new Date(y.created_at) - new Date(x.created_at); }).map(function (x) {
    return { id: x.id, version: x.version, from: (L[x.from_ledger_id] || {}).name || '', to: (L[x.to_ledger_id] || {}).name || '', fromMonth: dtNum_(x.from_month), amount: dtNum_(x.amount), reason: x.reason || '', by: names[x.asked_by] || '', status: x.status, decidedBy: names[x.decided_by] || '', note: x.decision_note || '',
      canDecide: x.status === 'asked' && b.status === 'approved' && x.asked_by !== user.id && user.can('fin.budget.approve'), canCancel: x.status === 'asked' && x.asked_by === user.id };
  }) : [];
  return out;
}
/** Lines to begin with (nothing saved): from = blank | actual | budget, changed by a percentage. */
function apiBudStart_(p, user) {
  dtBudNeed_(user); var Y = dtBudYear_(user, p.year), L = dtBudLedgers_(user), pct = 1 + dtNum_(p.pct) / 100, by = {}, prev = dtBudPrev_(user, Y), all = dtCcAll_(user), tree = p.ccId ? dtCcTree_(all, p.ccId) : null;
  var put = function (led, m, a) { if (!L[led] || L[led].stopped) return; by[led] = by[led] || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; by[led][m] += a; };
  if (p.from === 'actual') dtBudActual_(user, prev, L).forEach(function (x) { if (!tree || tree[x.cc]) put(x.led, x.m, x.amount); });
  if (p.from === 'budget') dtBudApproved_(user, prev.name).filter(function (b) { return (b.cost_centre_id || '') === (p.ccId || ''); }).forEach(function (b) { dtBudLines_(b.id).forEach(function (l) { BUD_M_.forEach(function (k, i) { put(l.ledger_id, i, dtNum_(l[k])); }); }); });
  return { months: Y.months, from: prev.name, lines: Object.keys(by).map(function (id) { return { ledgerId: id, code: L[id].code, ledger: L[id].name, kind: L[id].kind, months: by[id].map(function (a) { return Math.max(0, Math.round(a * pct)); }), note: '' }; })
    .filter(function (l) { return l.months.some(function (a) { return a; }); }).sort(function (a, b) { return a.code.localeCompare(b.code); }) };
}
/** p: {id?, version, year, ccId, name, note, lines: [{ledgerId, months: [12], note}]}: a draft, changed by anyone who prepares budgets. */
function apiBudSave_(p, user) {
  dtBudNeed_(user); var old = p.id ? dtBudRow_(p.id, user) : null, L = dtBudLedgers_(user), errs = [], seen = {}, rows = [];
  if (old && old.status !== 'draft') throw new DtError('invalid', 'This budget is ' + dtOptLabel_(old.status).toLowerCase());
  var year = old ? String(old.fiscal_year) : String(p.year || ''), ccId = old ? old.cost_centre_id || '' : p.ccId || '', name = String(p.name || '').trim(); dtBudYear_(user, year);
  var cc = ccId ? Store.get('mdm.cost_centre', ccId) : null; if (ccId && (!cc || cc.company_id !== user.companyId || cc.status === 'stopped')) errs.push({ field: 'ccId', message: 'Pick the cost centre' });
  if (!old && Store.find('fin.budget', function (b) { return b.company_id === user.companyId && String(b.fiscal_year) === year && (b.cost_centre_id || '') === ccId && ['draft', 'awaiting_approval', 'approved'].indexOf(b.status) >= 0; }).length) errs.push({ field: 'ccId', message: 'There is already a budget for this: change or revise that one' });
  (p.lines || []).forEach(function (x) {
    var l = L[x.ledgerId], ms = (x.months || []).slice(0, 12).map(function (a) { return Ledger.r2(dtNum_(a)); }); while (ms.length < 12) ms.push(0);
    if (!l) { errs.push({ field: 'lines', message: 'Pick an income, expense or fixed asset ledger' }); return; }
    if (seen[l.id]) { errs.push({ field: 'lines', message: l.name + ': it is there twice' }); return; } seen[l.id] = true;
    if (ms.some(function (a) { return a < 0 || isNaN(a); })) { errs.push({ field: 'lines', message: l.name + ': no minus amounts' }); return; }
    if (!ms.some(function (a) { return a > 0; })) return;
    var r = { ledger_id: l.id, note: String(x.note || '').trim(), alerted_pct: 0 }; BUD_M_.forEach(function (k, i) { r[k] = ms[i]; }); rows.push(r);
  });
  if (!rows.length) errs.push({ field: 'lines', message: 'Enter at least one amount' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (!name) name = (cc ? cc.name : 'Company') + ' ' + year;
  var id;
  Tx.run('budget_save', user, function (tx) {
    var b = old; if (b) { tx.update('fin.budget', b.id, { name: name, note: String(p.note || '').trim(), prepared_by: user.id }, p.version); dtBudLines_(b.id).forEach(function (l) { tx.update('fin.budget_line', l.id, { deleted_at: new Date() }); }); }
    else b = tx.insert('fin.budget', { fiscal_year: year, name: name, cost_centre_id: ccId, revision_no: 0, note: String(p.note || '').trim(), prepared_by: user.id, status: 'draft' });
    rows.forEach(function (r) { tx.insert('fin.budget_line', Object.assign({ budget_id: b.id }, r)); });
    id = b.id;
  });
  return apiBudGet_({ id: id }, user);
}
function apiBudSubmit_(p, user) {
  dtBudNeed_(user); var b = dtBudRow_(p.id, user); if (b.status !== 'draft') throw new DtError('changed', 'msg.record_changed');
  var to = dtUsersWith_(user, 'fin.budget.approve').filter(function (u) { return u.id !== b.prepared_by; });
  if (!to.length) throw new DtError('invalid', 'Nobody else may approve a budget yet: give the owner or the General Manager a sign-in');
  Tx.run('budget_submit', user, function (tx) {
    tx.update('fin.budget', b.id, { status: 'awaiting_approval' }, p.version);
    to.forEach(function (u) { dtNotify_(tx, u.id, 'Budget ' + b.name + ' (' + b.fiscal_year + ') waits for your approval', 'budgets|fin.budget|' + b.id); });
  });
  return apiBudGet_({ id: b.id }, user);
}
function apiBudDecide_(p, user) {
  dtBudNeed_(user); var b = dtBudRow_(p.id, user), ok = p.decision === 'approve', note = String(p.note || '').trim();
  if (b.status !== 'awaiting_approval') throw new DtError('changed', 'msg.record_changed');
  if (b.prepared_by === user.id) throw new DtError('sod', 'You prepared this budget, so someone else must approve it');
  if (!ok && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  Tx.run('budget_decide', user, function (tx) {
    tx.update('fin.budget', b.id, { status: ok ? 'approved' : 'draft', decided_by: user.id, decided_at: new Date(), decision_note: note }, p.version);
    if (ok) dtBudApproved_(user, b.fiscal_year).forEach(function (o) { if (o.id !== b.id && (o.cost_centre_id || '') === (b.cost_centre_id || '')) tx.update('fin.budget', o.id, { status: 'replaced' }); });
    tx.log('fin.budget', b.id, ok ? 'approve' : 'reject', note || b.name);
    dtNotify_(tx, b.prepared_by, 'Budget ' + b.name + (ok ? ' is approved' : ' was sent back: ' + note), 'budgets|fin.budget|' + b.id);
  });
  return apiBudGet_({ id: b.id }, user);
}
function apiBudCancel_(p, user) {
  dtBudNeed_(user); var b = dtBudRow_(p.id, user); if (b.status !== 'draft' && b.status !== 'awaiting_approval') throw new DtError('invalid', 'An approved budget is revised, not cancelled');
  Tx.run('budget_cancel', user, function (tx) { tx.update('fin.budget', b.id, { status: 'cancelled' }, p.version); tx.log('fin.budget', b.id, 'cancel', b.name); });
  return apiBudHome_({ year: b.fiscal_year }, user);
}
/** A new draft with the same lines; it replaces this one when approved. */
function apiBudRevise_(p, user) {
  dtBudNeed_(user); var b = dtBudRow_(p.id, user); if (b.status !== 'approved') throw new DtError('changed', 'msg.record_changed');
  if (Store.find('fin.budget', function (x) { return x.company_id === user.companyId && String(x.fiscal_year) === String(b.fiscal_year) && (x.cost_centre_id || '') === (b.cost_centre_id || '') && ['draft', 'awaiting_approval'].indexOf(x.status) >= 0; }).length) throw new DtError('invalid', 'A revision of this budget is already being prepared');
  var id;
  Tx.run('budget_revise', user, function (tx) {
    var n = tx.insert('fin.budget', { fiscal_year: b.fiscal_year, name: b.name, cost_centre_id: b.cost_centre_id || '', revision_no: dtNum_(b.revision_no) + 1, replaces_budget_id: b.id, note: '', prepared_by: user.id, status: 'draft' });
    dtBudLines_(b.id).forEach(function (l) { var r = { budget_id: n.id, ledger_id: l.ledger_id, note: l.note || '', alerted_pct: 0 }; BUD_M_.forEach(function (k) { r[k] = dtNum_(l[k]); }); tx.insert('fin.budget_line', r); });
    id = n.id;
  });
  return apiBudGet_({ id: id }, user);
}

/* ---------------------------------------------------------------- Drop 19.17: moving budget between ledgers */
/** What moves each month: taken from from_month on, as much as each month of the line holds, until the amount is covered. */
function dtBudMovePlan_(line, fromMonth, amount) {
  var left = Ledger.r2(amount), out = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (var i = fromMonth - 1; i < 12 && left > 0; i++) { var take = Math.min(dtNum_(line[BUD_M_[i]]), left); out[i] = Ledger.r2(take); left = Ledger.r2(left - take); }
  return left > 0 ? null : out;
}
/** bud.move {id, fromLedgerId, toLedgerId, fromMonth (1–12), amount, reason}: asked by whoever prepares budgets, approved by someone else. Also {cancelId}. */
function apiBudMove_(p, user) {
  dtBudNeed_(user);
  if (p.cancelId) { var c = Store.get('fin.budget_transfer', p.cancelId); if (!c || c.company_id !== user.companyId || c.status !== 'asked' || c.asked_by !== user.id) throw new DtError('changed', 'msg.record_changed'); Tx.run('budget_move_cancel', user, function (tx) { tx.update('fin.budget_transfer', c.id, { status: 'cancelled' }, p.version); }); return apiBudGet_({ id: c.budget_id }, user); }
  var b = dtBudRow_(p.id, user), L = dtBudLedgers_(user), errs = [], amt = Ledger.r2(dtNum_(p.amount)), m = Math.round(dtNum_(p.fromMonth)), reason = String(p.reason || '').trim();
  if (b.status !== 'approved') throw new DtError('invalid', 'Only an approved budget can have amounts moved: a draft is changed directly');
  var line = dtBudLines_(b.id).filter(function (l) { return l.ledger_id === p.fromLedgerId; })[0], from = L[p.fromLedgerId], to = L[p.toLedgerId];
  if (!line || !from) errs.push({ field: 'fromLedgerId', message: 'Pick a ledger of this budget' });
  if (!to || to.stopped) errs.push({ field: 'toLedgerId', message: 'Pick an income, expense or fixed asset ledger' });
  else if (from && to.id === from.id) errs.push({ field: 'toLedgerId', message: 'Pick another ledger' });
  else if (from && to.kind !== from.kind) errs.push({ field: 'toLedgerId', message: 'Move between ledgers of the same kind: ' + dtOptLabel_(from.kind).toLowerCase() });
  if (!(m >= 1 && m <= 12)) errs.push({ field: 'fromMonth', message: 'msg.required' });
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
  if (!reason) errs.push({ field: 'reason', message: 'Say why' });
  var plan = !errs.length ? dtBudMovePlan_(line, m, amt) : null;
  if (!errs.length && !plan) { var have = 0; for (var i = m - 1; i < 12; i++) have += dtNum_(line[BUD_M_[i]]); errs.push({ field: 'amount', message: from.name + ' has ' + dtMoney_(Ledger.r2(have)) + ' left from that month' }); }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var to2 = dtUsersWith_(user, 'fin.budget.approve').filter(function (u) { return u.id !== user.id; });
  if (!to2.length) throw new DtError('invalid', 'Nobody else may approve a budget yet: give the owner or the General Manager a sign-in');
  Tx.run('budget_move', user, function (tx) {
    var x = tx.insert('fin.budget_transfer', { budget_id: b.id, from_ledger_id: from.id, to_ledger_id: to.id, from_month: m, amount: amt, months: plan, reason: reason, asked_by: user.id, status: 'asked' });
    to2.forEach(function (u) { dtNotify_(tx, u.id, 'Budget ' + b.name + ': move ' + dtMoney_(amt) + ' from ' + from.name + ' to ' + to.name + ' waits for your approval', 'budgets|fin.budget|' + b.id); });
  });
  return apiBudGet_({ id: b.id }, user);
}
/** bud.moveDecide {id, version, decision: approve | refuse, note}. The plan is worked out again on the lines as they are now. */
function apiBudMoveDecide_(p, user) {
  dtBudNeed_(user); var x = Store.get('fin.budget_transfer', p.id), ok = p.decision === 'approve', note = String(p.note || '').trim();
  if (!x || x.company_id !== user.companyId || x.status !== 'asked') throw new DtError('changed', 'msg.record_changed');
  if (x.asked_by === user.id) throw new DtError('sod', 'You asked for this, so someone else must approve it');
  var b = dtBudRow_(x.budget_id, user); if (b.status !== 'approved') throw new DtError('invalid', 'The budget is no longer the approved one');
  if (!ok && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  var lines = dtBudLines_(b.id), from = lines.filter(function (l) { return l.ledger_id === x.from_ledger_id; })[0], to = lines.filter(function (l) { return l.ledger_id === x.to_ledger_id; })[0], plan = ok && from ? dtBudMovePlan_(from, dtNum_(x.from_month), dtNum_(x.amount)) : null;
  if (ok && !plan) throw new DtError('invalid', 'The budget line no longer has that much left from that month');
  var L = dtBudLedgers_(user);
  Tx.run('budget_move_decide', user, function (tx) {
    tx.update('fin.budget_transfer', x.id, { status: ok ? 'approved' : 'refused', months: plan || x.months, decided_by: user.id, decided_at: new Date(), decision_note: note }, p.version);
    if (ok) {
      var fch = {}, tch = {}; BUD_M_.forEach(function (k, i) { fch[k] = Ledger.r2(dtNum_(from[k]) - plan[i]); tch[k] = Ledger.r2((to ? dtNum_(to[k]) : 0) + plan[i]); });
      tx.update('fin.budget_line', from.id, fch);
      if (to) tx.update('fin.budget_line', to.id, Object.assign(tch, { alerted_pct: 0 })); else tx.insert('fin.budget_line', Object.assign({ budget_id: b.id, ledger_id: x.to_ledger_id, note: '', alerted_pct: 0 }, tch));
      tx.log('fin.budget', b.id, 'approve', 'Moved ' + dtMoney_(dtNum_(x.amount)) + ' from ' + ((L[x.from_ledger_id] || {}).name || '') + ' to ' + ((L[x.to_ledger_id] || {}).name || '') + ': ' + x.reason);
    }
    dtNotify_(tx, x.asked_by, 'Budget ' + b.name + ': the move of ' + dtMoney_(dtNum_(x.amount)) + (ok ? ' is approved' : ' was refused: ' + note), 'budgets|fin.budget|' + b.id);
  });
  return apiBudGet_({ id: b.id }, user);
}

/* ---------------------------------------------------------------- budget and actual */
/**
 * p: {year, ccId ('' = whole company), upto: 'YYYY-MM'}. Whole company: its own budget's line for a ledger, else the cost centres'
 * lines added up (a centre under another that has the ledger is not counted twice).
 */
function apiBudReport_(p, user) {
  dtBudNeed_(user); var ccId = p.ccId || ''; dtBudCan_(user, ccId);
  var Y = dtBudYear_(user, p.year || dtBudNow_(user)), L = dtBudLedgers_(user), all = dtCcAll_(user), tree = ccId ? dtCcTree_(all, ccId) : null, rows = {};
  var upto = Y.months.indexOf(p.upto || ''); if (upto < 0) { var t = dtDay_(); upto = Y.months.indexOf(t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2)); if (upto < 0) upto = t < Y.start ? 0 : 11; }
  var row = function (id) { return rows[id] || (rows[id] = { id: id, code: L[id].code, name: L[id].name, kind: L[id].kind, group: L[id].group, b: null, a: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], c: 0 }); };
  var bud = dtBudApproved_(user, Y.name), own = bud.filter(function (b) { return (b.cost_centre_id || '') === ccId; })[0], has = {};
  var add = function (l) { if (!L[l.ledger_id]) return; var r = row(l.ledger_id); r.b = r.b || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; BUD_M_.forEach(function (k, i) { r.b[i] = Ledger.r2(r.b[i] + dtNum_(l[k])); }); };
  if (own) dtBudLines_(own.id).forEach(function (l) { has[l.ledger_id] = true; add(l); });
  var subs = bud.filter(function (b) { return b.cost_centre_id && b.cost_centre_id !== ccId && (!tree || tree[b.cost_centre_id]); }), under = {};
  subs.forEach(function (b) { var tr = dtCcTree_(all, b.cost_centre_id); dtBudLines_(b.id).forEach(function (l) { Object.keys(tr).forEach(function (c) { if (c !== b.cost_centre_id) under[l.ledger_id + '|' + c] = true; }); }); });
  subs.forEach(function (b) { dtBudLines_(b.id).forEach(function (l) { if (!has[l.ledger_id] && !under[l.ledger_id + '|' + b.cost_centre_id]) add(l); }); });
  dtBudActual_(user, Y, L).forEach(function (x) { if (!tree || tree[x.cc]) { var r = row(x.led); r.a[x.m] = Ledger.r2(r.a[x.m] + x.amount); } });
  dtBudCommitted_(user, Y, '').forEach(function (x) { if (L[x.led] && (!tree || tree[x.cc])) { var r = row(x.led); r.c = Ledger.r2(r.c + x.amount); } });
  var sum = function (a, n) { var s = 0; for (var i = 0; i <= n; i++) s += a[i]; return Ledger.r2(s); }, tot = {};
  var list = Object.keys(rows).map(function (k) {
    var r = rows[k], b = r.b || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], o = { id: r.id, code: r.code, name: r.name, kind: r.kind, group: r.group, budgeted: !!r.b, months: b, actuals: r.a, budget: sum(b, upto), actual: sum(r.a, upto), committed: r.kind === 'income' ? 0 : r.c, year: sum(b, 11) };
    o.diff = Ledger.r2(r.kind === 'income' ? o.actual - o.budget : o.budget - o.actual);   // plus = better than the budget
    o.left = Ledger.r2(o.year - sum(r.a, 11) - o.committed); o.expected = Ledger.r2(o.actual + o.year - o.budget);
    o.pct = o.year ? Math.round((sum(r.a, 11) + o.committed) / o.year * 1000) / 10 : null;
    return o;
  }).filter(function (o) { return o.budgeted || o.actual || o.committed; }).sort(function (a, b) { return a.code.localeCompare(b.code); });
  ['income', 'expense', 'capital'].forEach(function (k) { var t = { budget: 0, actual: 0, committed: 0, year: 0, left: 0, expected: 0, diff: 0 }; list.forEach(function (o) { if (o.kind === k) Object.keys(t).forEach(function (f) { t[f] = Ledger.r2(t[f] + o[f]); }); }); tot[k] = t; });
  return { year: Y.name, ccId: ccId, months: Y.months, upto: Y.months[upto], rows: list, totals: tot, any: bud.length > 0 && list.some(function (o) { return o.budgeted; }) };
}

/* ---------------------------------------------------------------- the check */
/**
 * Compare a document with the budgets. parts = [{led, cc, amount}]; src = {table, id, no, date}.
 * Returns [{budget, ledger, budgeted, used, now, over}] of the lines that would go over.
 */
function dtBudProblems_(user, src, parts) {
  var Y = dtBudYearOf_(user, src.date); if (!Y) return [];
  var bud = dtBudApproved_(user, Y.name); if (!bud.length) return [];
  var L = dtBudLedgers_(user), all = dtCcAll_(user), basis = dtSetting_(user, 'budget.basis', 'whole_year'), tol = dtNum_(dtSetting_(user, 'budget.tolerance_pct', '0')) / 100, out = [];
  parts = parts.filter(function (x) { return L[x.led] && L[x.led].kind !== 'income' && x.amount; }); if (!parts.length) return [];
  var mNow = Y.months.indexOf(dtYmd_(dtDay_(src.date)).slice(0, 7)), actual = null, comm = null;
  bud.forEach(function (b) {
    var tree = b.cost_centre_id ? dtCcTree_(all, b.cost_centre_id) : null, lines = {}; dtBudLines_(b.id).forEach(function (l) { lines[l.ledger_id] = l; });
    var now = {}; parts.forEach(function (x) { if (lines[x.led] && (!tree || tree[x.cc])) now[x.led] = Ledger.r2((now[x.led] || 0) + x.amount); });
    Object.keys(now).forEach(function (id) {
      if (!(now[id] > 0)) return;
      actual = actual || dtBudActual_(user, Y, L); comm = comm || dtBudCommitted_(user, Y, src.id);
      var lim = 0; BUD_M_.forEach(function (k, i) { if (basis !== 'to_date' || i <= mNow) lim += dtNum_(lines[id][k]); });
      var used = 0; actual.concat(comm).forEach(function (x) { if (x.led === id && (!tree || tree[x.cc]) && (basis !== 'to_date' || x.m === undefined || x.m <= mNow)) used += x.amount; });
      lim = Ledger.r2(lim); used = Ledger.r2(used); var over = Ledger.r2(used + now[id] - lim);
      if (over > Ledger.r2(lim * tol) + 0.004) out.push({ budget: b.name, budgetId: b.id, ledger: L[id].name, budgeted: lim, used: used, now: now[id], over: over });
    });
  });
  return out;
}
/**
 * The gate of a document about to go ahead. Returns null (go), {stop: …} (answer the page with {budgetCheck: stop}) or
 * {record: fn(tx)} (go, and keep it). p carries budget_ok (go ahead), budget_reason, budget_ask (ask for it to be allowed).
 * soft = never stop (an emergency order): only kept.
 */
function dtBudGate_(user, p, src, parts, soft) {
  if (!dtBudOn_(user) || !dtPartOn_(user.companyId, 'accounts')) return null;   // Drop 22: without Accounts nobody can see or allow an exception
  var mode = dtSetting_(user, 'budget.check', 'warn'); if (mode === 'off') return null;
  var probs = dtBudProblems_(user, src, parts); if (!probs.length) return null;
  var max = probs.reduce(function (m, x) { return Math.max(m, x.over); }, 0), reason = String(p.budget_reason || '').trim(), mine = user.can('fin.budget_exception.approve');
  var row = function (status) { return { source_table: src.table, source_id: src.id || '', doc_no: src.no || '', over_amount: max, details: JSON.stringify(probs), reason: reason, asked_by: user.id, status: status }; };
  var keep = function (status, extra) { return { record: function (tx, id, no) { tx.insert('fin.budget_exception', Object.assign(row(status), { source_id: id || src.id, doc_no: no || src.no || '' }, extra || {})); } }; };
  if (soft) return keep('warned');
  if (mode === 'warn') return p.budget_ok ? keep('warned') : { stop: { mode: mode, problems: probs, canGo: true, canAsk: false } };
  var mineList = src.id ? Store.find('fin.budget_exception', function (x) { return x.source_table === src.table && x.source_id === src.id; }) : [];
  var allowed = mineList.filter(function (x) { return x.status === 'allowed' && dtNum_(x.over_amount) + 0.004 >= max; })[0];
  if (allowed) return { record: function (tx) { tx.update('fin.budget_exception', allowed.id, { status: 'used' }); } };
  if (mine) {
    if (p.budget_ok && reason) return keep('used', { decided_by: user.id, decided_at: new Date(), decision_note: 'Allowed by the person who sent it' });
    return { stop: { mode: mode, problems: probs, canGo: true, needReason: true, canAsk: false } };
  }
  var asked = mineList.filter(function (x) { return x.status === 'asked' && dtNum_(x.over_amount) + 0.004 >= max; })[0];
  return { stop: { mode: mode, problems: probs, canGo: false, canAsk: !asked, waiting: !!asked }, ask: function (id, no) { return dtBudAsk_(user, Object.assign(row('asked'), { source_id: id || src.id, doc_no: no || src.no || '' })); } };
}
function dtBudAsk_(user, row) {
  if (!row.reason) throw new DtError('invalid', 'invalid', [{ field: 'budget_reason', message: 'Say why it is needed' }]);
  var to = dtUsersWith_(user, 'fin.budget_exception.approve').filter(function (u) { return u.id !== user.id; });
  Tx.run('budget_ask', user, function (tx) {
    Store.find('fin.budget_exception', function (x) { return x.source_table === row.source_table && x.source_id === row.source_id && x.status === 'asked'; }).forEach(function (x) { tx.update('fin.budget_exception', x.id, { status: 'refused', decision_note: 'Asked again' }); });
    tx.insert('fin.budget_exception', row);
    to.forEach(function (u) { dtNotify_(tx, u.id, row.doc_no + ' would go over the budget by ₹' + dtNum_(row.over_amount).toFixed(2) + ': ' + user.name + ' asks for it to be allowed', 'budgets'); });
  });
  return { asked: true, to: to.map(function (u) { return u.display_name; }) };
}
/** Runs the gate and, when the page asked, asks. Returns null, {answer: {budgetCheck}} or {record}. */
function dtBudRun_(user, p, src, parts, soft) {
  var g = dtBudGate_(user, p, src, parts, soft); if (!g) return null;
  if (!g.stop) return g;
  if (p.budget_ask && g.stop.canAsk && g.ask && src.id) return { answer: { budgetCheck: g.ask() } };
  return { answer: { budgetCheck: g.stop }, ask: g.stop.canAsk ? g.ask : null };
}

/* ---------------------------------------------------------------- over budget */
function apiBudOver_(p, user) {
  dtBudNeed_(user); var allow = user.can('fin.budget_exception.approve'), see = allow || user.can('fin.budget.view'), names = dtNames_();
  return { canDecide: allow, rows: Store.find('fin.budget_exception', function (x) { return x.company_id === user.companyId && (see || x.asked_by === user.id); }).sort(function (a, b) { return (a.status === 'asked' ? 0 : 1) - (b.status === 'asked' ? 0 : 1) || new Date(b.created_at) - new Date(a.created_at); }).slice(0, 200).map(function (x) {
    return { id: x.id, version: x.version, no: x.doc_no, table: x.source_table, over: dtNum_(x.over_amount), problems: dtPayJson_(x.details, []), reason: x.reason || '', by: names[x.asked_by] || '', mine: x.asked_by === user.id, at: x.created_at, status: x.status, decidedBy: names[x.decided_by] || '', note: x.decision_note || '' };
  }) };
}
function apiBudOverDecide_(p, user) {
  dtBudNeed_(user); var x = Store.get('fin.budget_exception', p.id), ok = p.decision === 'allow', note = String(p.note || '').trim();
  if (!x || x.company_id !== user.companyId || x.status !== 'asked') throw new DtError('changed', 'msg.record_changed');
  if (x.asked_by === user.id) throw new DtError('sod', 'You asked for this, so someone else must decide');
  if (!ok && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  var link = x.source_table === 'purchase.purchase_order' ? 'buy|purchase.purchase_order|' : x.source_table === 'purchase.purchase_request' ? 'request|purchase.purchase_request|' : 'vouchers|fin.voucher|';
  Tx.run('budget_allow', user, function (tx) {
    tx.update('fin.budget_exception', x.id, { status: ok ? 'allowed' : 'refused', decided_by: user.id, decided_at: new Date(), decision_note: note }, p.version);
    tx.log('fin.budget_exception', x.id, ok ? 'approve' : 'reject', x.doc_no + ' ₹' + dtNum_(x.over_amount).toFixed(2) + (note ? ' · ' + note : ''));
    dtNotify_(tx, x.asked_by, x.doc_no + (ok ? ': going over the budget is allowed. Send it again.' : ': going over the budget was refused: ' + note), link + x.source_id);
  });
  return apiBudOver_({}, user);
}

/* ---------------------------------------------------------------- cost centres */
function apiCcList_(p, user) {
  var depts = Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; });
  return { canEdit: user.can('mdm.cost_centre.create') || user.can('mdm.cost_centre.edit'), departments: depts,
    rows: dtCcAll_(user).map(function (c) { return { id: c.id, version: c.version, name: c.name, parentId: c.parent_id || '', dept: c.department_code || '', isDefault: dtBool_(c.is_default), status: c.status || 'active' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) };
}
function apiCcSave_(p, user) {
  var c = p.id ? Store.get('mdm.cost_centre', p.id) : null, all = dtCcAll_(user), errs = [], name = String(p.name || '').trim(), dept = p.dept || '', st = p.status === 'stopped' ? 'stopped' : 'active';
  if (p.id && (!c || c.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (all.some(function (x) { return x.id !== p.id && String(x.name).toLowerCase() === name.toLowerCase(); })) errs.push({ field: 'name', message: 'There is already a cost centre of that name' });
  if (p.parentId && (!all.some(function (x) { return x.id === p.parentId; }) || (c && dtCcTree_(all, c.id)[p.parentId]))) errs.push({ field: 'parentId', message: 'Pick another one: it cannot be under itself' });
  if (dept && !Store.find('mdm.department', function (d) { return d.code === dept; }).length) errs.push({ field: 'dept', message: 'Pick the department' });
  if (p.isDefault && !dept) errs.push({ field: 'dept', message: 'Pick the department' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: name, parent_id: p.parentId || '', department_code: dept, is_default: !!p.isDefault && st === 'active', status: st };
  Tx.run('cost_centre_save', user, function (tx) {
    if (row.is_default) all.forEach(function (x) { if (x.id !== p.id && x.department_code === dept && dtBool_(x.is_default)) tx.update('mdm.cost_centre', x.id, { is_default: false }); });
    if (c) tx.update('mdm.cost_centre', c.id, row, p.version); else tx.insert('mdm.cost_centre', row);
  });
  return apiCcList_({}, user);
}

/* ---------------------------------------------------------------- nightly */
function dtBudgetNightly_(user) {
  var Y = dtBudYearOf_(user, dtDay_()); if (!Y) return 0;
  if (!Store.find('cfg.module_switch', function (m) { return m.company_id === user.companyId && m.module_code === 'X7' && dtBool_(m.is_on); }).length) return 0;
  user = Object.assign({}, user, { modules: Object.assign({}, user.modules, { X7: true }) });
  var bud = dtBudApproved_(user, Y.name); if (!bud.length) return 0;
  var L = dtBudLedgers_(user), all = dtCcAll_(user), at = dtNum_(dtSetting_(user, 'budget.alert_pct', '80')), spent = dtBudActual_(user, Y, L).concat(dtBudCommitted_(user, Y, '')), hits = [];
  bud.forEach(function (b) {
    var tree = b.cost_centre_id ? dtCcTree_(all, b.cost_centre_id) : null;
    dtBudLines_(b.id).forEach(function (l) {
      var led = L[l.ledger_id], lim = dtBudYearSum_(l); if (!led || led.kind === 'income' || !(lim > 0)) return;
      var used = 0; spent.forEach(function (x) { if (x.led === l.ledger_id && (!tree || tree[x.cc])) used += x.amount; });
      var pct = used / lim * 100, level = pct > 100.0001 ? 100 : at > 0 && pct >= at ? at : 0;
      if (level > dtNum_(l.alerted_pct)) hits.push({ b: b, l: l, led: led, pct: Math.round(pct), level: level });
    });
  });
  if (!hits.length) return 0;
  var bosses = dtUsersWith_(user, 'fin.budget.approve').map(function (u) { return u.id; });
  Tx.run('budget_alerts', user, function (tx) {
    hits.forEach(function (h) {
      tx.update('fin.budget_line', h.l.id, { alerted_pct: h.level });
      var cc = h.b.cost_centre_id ? Store.get('mdm.cost_centre', h.b.cost_centre_id) : null, dep = cc && cc.department_code ? Store.find('mdm.department', function (d) { return d.code === cc.department_code; })[0] : null, to = {};
      bosses.concat([h.b.prepared_by, dep && dep.head_user_id]).forEach(function (id) { if (id) to[id] = true; });
      Object.keys(to).forEach(function (id) { dtNotify_(tx, id, h.led.name + ' (' + h.b.name + '): ' + h.pct + '% of the year\'s budget is used or on order', 'budgets'); });
    });
  });
  return hits.length;
}
