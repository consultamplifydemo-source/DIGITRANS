/**
 * Drop 10.7 (design work/drop10/accounts-design.md): fixed assets (module X2).
 * - Register (mdm.asset) and its entries (fin.asset_txn): capitalised, already had (opening), added to, disposed of, moved, life or
 *   method changed. Raised by one person and posted by another (mdm.asset.post); a move is recorded at once and posts nothing.
 * - To capitalise: every entry on ledger.capital_goods (capital goods received or billed) and ledger.cwip (building or installing)
 *   not yet taken (fin.asset_source); credits show as minus figures and can be taken with a debit. Dr the class's cost ledger.
 * - Opening assets post nothing: their totals are in Opening balances; the schedule compares the register with the ledgers.
 * - Depreciation is cumulative: base_acc + what is due since base_date (dtFaCum_) less what is booked, so a run catches up by itself.
 *   Straight line: (base value − residual) by days of the life. Written-down value: rate 1 − (residual ÷ value)^(1 ÷ years) on the
 *   value at the start of each financial year, by days. A change of life, method or cost starts a new base on its date.
 * - Disposal: charge up to the day; cost and depreciation taken out; sold needs a line of our bill (Dr Sales, so the bill's GST and
 *   turnover paths stay as they are); scrapped or lost may bring money without a bill (insurance); the rest is a profit or a loss.
 * - Income tax (fa.tax): blocks, half rate under 180 days, sales taken off, short-term gain or loss; nothing is posted.
 * - Checks: a list of assets ticked found or missing, by scanning tags (DT:A:<id>).
 */
var FA_ACTIONS = {
  'fa.get': { p: 'mdm.asset.view', fn: function (p, u) { return apiFaGet_(p, u); } },
  'fa.one': { p: 'mdm.asset.view', fn: function (p, u) { return apiFaOne_(p, u); } },
  'fa.save': { p: 'mdm.asset.create', fn: function (p, u) { return apiFaSave_(p, u); } },
  'fa.add': { p: 'mdm.asset.create', fn: function (p, u) { return apiFaAdd_(p, u); } },
  'fa.edit': { p: 'mdm.asset.edit', fn: function (p, u) { return apiFaEdit_(p, u); } },
  'fa.move': { p: 'mdm.asset.edit', fn: function (p, u) { return apiFaMove_(p, u); } },
  'fa.estimate': { p: 'mdm.asset.edit', fn: function (p, u) { return apiFaEstimate_(p, u); } },
  'fa.dispose': { p: 'mdm.asset.edit', fn: function (p, u) { return apiFaDispose_(p, u); } },
  'fa.post': { p: 'mdm.asset.post', fn: function (p, u) { return apiFaPost_(p, u); } },
  'fa.drop': { any: ['mdm.asset.create', 'mdm.asset.edit', 'mdm.asset.post'], fn: function (p, u) { return apiFaDrop_(p, u); } },
  'fa.depPreview': { p: 'fin.depreciation_run.view', fn: function (p, u) { return dtFaPlan_(u, dtFaTo_(p)); } },
  'fa.depSave': { p: 'fin.depreciation_run.create', fn: function (p, u) { return apiFaDepSave_(p, u); } },
  'fa.depPost': { p: 'fin.depreciation_run.post', fn: function (p, u) { return apiFaDepPost_(p, u); } },
  'fa.depCancel': { any: ['fin.depreciation_run.create', 'fin.depreciation_run.post'], fn: function (p, u) { return apiFaDepCancel_(p, u); } },
  'fa.schedule': { p: 'fin.depreciation_run.view', fn: function (p, u) { return apiFaSchedule_(p, u); } },
  'fa.tax': { p: 'fin.it_block_year.view', fn: function (p, u) { return apiFaTax_(p, u); } },
  'fa.taxOpening': { any: ['fin.it_block_year.create', 'fin.it_block_year.edit'], fn: function (p, u) { return apiFaTaxOpening_(p, u); } },
  'fa.classSave': { any: ['mdm.asset_class.create', 'mdm.asset_class.edit'], fn: function (p, u) { return apiFaClassSave_(p, u); } },
  'fa.blockSave': { any: ['mdm.it_block.create', 'mdm.it_block.edit'], fn: function (p, u) { return apiFaBlockSave_(p, u); } },
  'fa.checkStart': { p: 'fin.asset_check.create', fn: function (p, u) { return apiFaCheckStart_(p, u); } },
  'fa.check': { p: 'fin.asset_check.view', fn: function (p, u) { return apiFaCheck_(p, u); } },
  'fa.checkMark': { p: 'fin.asset_check_line.edit', fn: function (p, u) { return apiFaCheckMark_(p, u); } },
  'fa.checkClose': { p: 'fin.asset_check.edit', fn: function (p, u) { return apiFaCheckClose_(p, u); } }
};

/* ---------------------------------------------------------------- helpers */
function dtFaErr_(list) { if (list.length) throw new DtError('invalid', 'invalid', list); }
function dtFaDays_(a, b) { return Math.round((dtDay_(b) - dtDay_(a)) / 864e5); }
function dtFaFyStart_(d) { d = dtDay_(d); return new Date(d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1, 3, 1); }
function dtFaFyEnd_(d) { var s = dtFaFyStart_(d); return new Date(s.getFullYear() + 1, 2, 31); }
function dtFaFyName_(d) { var y = dtFaFyStart_(d).getFullYear(); return y + '-' + String(y + 1).slice(2); }
/** The day after the last day of the life. */
function dtFaLifeEnd_(a) { var d = dtDay_(a.put_to_use_on), m = dtNum_(a.life_months), x = new Date(d.getFullYear(), d.getMonth() + m, 1), last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); return new Date(x.getFullYear(), x.getMonth(), Math.min(d.getDate(), last)); }
function dtFaRate_(a) {
  var v = dtNum_(a.base_value), r = dtNum_(a.residual_value); if (!(v > r) || !(r > 0)) return 0;
  var years = dtFaDays_(a.base_date, a.put_to_use_on) === 0 ? dtNum_(a.life_months) / 12 : dtFaDays_(a.base_date, dtFaLifeEnd_(a)) / 365.25;
  return years > 0 ? Math.round((1 - Math.pow(r / v, 1 / years)) * 10000) / 10000 : 1;
}
/** Depreciation due from the base date to the end of a day (not rounded). */
function dtFaCum_(a, day) {
  var base = dtDay_(a.base_date), D = dtDay_(day); if (a.method === 'no_dep' || D < base) return 0;
  var due = dtNum_(a.base_value) - dtNum_(a.residual_value); if (!(due > 0)) return 0;
  var end = dtFaLifeEnd_(a); if (dtFaDays_(D, end) <= 1) return due;   // the last day of the life, or after
  if (a.method === 'slm') return due * (dtFaDays_(base, D) + 1) / dtFaDays_(base, end);
  var rate = dtFaRate_(a), wdv = dtNum_(a.base_value), left = wdv - dtNum_(a.residual_value), sum = 0, from = base;
  while (from <= D) {
    var fe = dtFaFyEnd_(from), to = fe < D ? fe : D, fyDays = dtFaDays_(dtFaFyStart_(from), fe) + 1, dep = Math.min(wdv * rate * (dtFaDays_(from, to) + 1) / fyDays, left - sum);
    sum += dep; wdv -= dep; from = dtAddDays_(fe, 1);
  }
  return sum;
}
/** Depreciation booked in DigiTrans per asset, from posted runs and disposals: {assetId: amount}; only up to a day when given. */
function dtFaBooked_(upTo) {
  var okRun = {}, okTx = {}, out = {};
  Store.find('fin.depreciation_run', function (r) { return r.status === 'posted'; }).forEach(function (r) { okRun[r.id] = true; });
  Store.find('fin.asset_txn', function (t) { return t.status === 'posted' && t.kind === 'disposal'; }).forEach(function (t) { okTx[t.id] = true; });
  Store.find('fin.depreciation_line', function (l) { return (l.depreciation_run_id ? okRun[l.depreciation_run_id] : okTx[l.asset_txn_id]) && (!upTo || dtDay_(l.line_date) <= upTo); })
    .forEach(function (l) { out[l.asset_id] = Ledger.r2((out[l.asset_id] || 0) + dtNum_(l.amount)); });
  return out;
}
function dtFaAcc_(a, booked) { return Ledger.r2(dtNum_(a.opening_dep) + (booked[a.id] || 0)); }
function dtFaDue_(a, day) { return Ledger.r2(dtNum_(a.base_acc) + dtFaCum_(a, day)); }
function dtFaLastRun_() { var d = null; Store.find('fin.depreciation_run', function (r) { return r.status === 'posted'; }).forEach(function (r) { var x = dtDay_(r.period_to); if (!d || x > d) d = x; }); return d; }
function dtFaCutover_(user) { var s = Config.setting(user.companyId, 'accounts.cutover_date', ''); if (s) return dtDay_(dtDateIn_(s)); var fy = dtFyNow_(user); return fy ? dtDay_(fy.start_date) : dtFaFyStart_(new Date()); }
function dtFaMine_(user, id) { var a = id ? Store.get('mdm.asset', id) : null; if (!a || a.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return a; }
function dtFaClass_(id) { return Store.get('mdm.asset_class', id) || {}; }
function dtFaAssets_(user, f) { return Store.find('mdm.asset', function (a) { return a.company_id === user.companyId && (!f || f(a)); }); }
function dtFaName_(a) { return a.asset_no + ' ' + a.name; }
/** Refuse a second draft on an asset: one thing at a time. */
function dtFaNoDraft_(a) { if (Store.find('fin.asset_txn', function (t) { return t.asset_id === a.id && t.status === 'draft'; }).length) throw new DtError('invalid', dtFaName_(a) + ': something is already waiting to be posted'); }
function dtFaInUse_(user, id) { var a = dtFaMine_(user, id); if (a.status !== 'in_use') throw new DtError('invalid', dtFaName_(a) + ' is ' + dtOptLabel_(a.status).toLowerCase()); return a; }
function dtFaToday_(d, errs, field) { var x = dtDateIn_(d); if (!x || x === 'bad' || x > dtDay_()) { errs.push({ field: field, message: 'Pick a date up to today' }); return null; } return dtDay_(x); }

/* ---------------------------------------------------------------- waiting to be capitalised */
function dtFaSourceLedgers_(user) {
  var m = {}; ['ledger.capital_goods', 'ledger.cwip'].forEach(function (k) { var v = Config.setting(user.companyId, k, ''); if (v) m[v] = true; });
  Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && l.sch3_line === 'cwip'; }).forEach(function (l) { m[l.id] = true; });
  return m;
}
/** Journal lines bought or built and not yet taken (drafts count as taken). {except}: a txn left out. */
function dtFaWaiting_(user, except) {
  var leds = dtFaSourceLedgers_(user), tx = {}, taken = {}, je = {};
  Store.find('fin.asset_txn', function (t) { return t.status !== 'cancelled' && t.id !== except; }).forEach(function (t) { tx[t.id] = true; });
  Store.find('fin.asset_source', function (s) { return tx[s.asset_txn_id]; }).forEach(function (s) { taken[s.journal_line_id] = Ledger.r2((taken[s.journal_line_id] || 0) + dtNum_(s.amount)); });
  Store.find('fin.journal_entry', function (e) { return e.company_id === user.companyId && String(e.source_table).indexOf('fin.asset_txn') !== 0; }).forEach(function (e) { je[e.id] = e; });
  return Store.find('fin.journal_line', function (l) { return leds[l.ledger_id] && je[l.journal_entry_id]; }).map(function (l) {
    var e = je[l.journal_entry_id], led = Store.get('mdm.ledger', l.ledger_id) || {}, src = dtJournalSource_(e);
    return { id: l.id, ledgerId: l.ledger_id, ledger: led.name || '', date: dtYmd_(e.posting_date), no: src.no || e.voucher_no, source: src, entryId: e.id, text: e.narration || l.line_narration || '', left: Ledger.r2(dtNum_(l.debit) - dtNum_(l.credit) - (taken[l.id] || 0)) };
  }).filter(function (x) { return Math.abs(x.left) > 0.005; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
}
/** Check the ticked sources: [{id, amount?}] → {list, total, last}. */
function dtFaSources_(user, sources, errs, except) {
  var w = {}, seen = {}, total = 0, last = null, list = []; dtFaWaiting_(user, except).forEach(function (x) { w[x.id] = x; });
  (sources || []).forEach(function (s) {
    var x = w[s.id]; if (!x || seen[s.id]) { errs.push({ field: 'sources', message: 'An entry is already taken: open the list again' }); return; }
    seen[s.id] = true;
    var amt = s.amount === undefined || s.amount === '' || s.amount === null ? x.left : Ledger.r2(dtNum_(s.amount));
    if (!amt || amt * x.left < 0 || Math.abs(amt) - Math.abs(x.left) > 0.005) { errs.push({ field: 'sources', message: x.no + ': take up to ₹' + x.left.toFixed(2) }); return; }
    list.push({ journal_line_id: x.id, ledger_id: x.ledgerId, amount: amt }); total = Ledger.r2(total + amt);
    var d = dtDay_(x.date); if (!last || d > last) last = d;
  });
  if (!list.length && !errs.length) errs.push({ field: 'sources', message: 'Tick what it is made of' });
  else if (list.length && !(total > 0)) errs.push({ field: 'sources', message: 'The total must be more than zero' });
  return { list: list, total: total, last: last };
}

/* ---------------------------------------------------------------- reading */
function dtFaOut_(a, booked, c) {
  var acc = dtFaAcc_(a, booked), br = a.branch_id ? Store.get('mdm.branch', a.branch_id) : null;
  return { id: a.id, version: a.version, no: a.asset_no, name: a.name, classId: a.asset_class_id, cls: c.name || '', serial: a.serial_no || '', place: a.place || '', department: a.department_code || '', custodianId: '', custodian: '',
    branchId: a.branch_id || '', branch: br ? br.name : '', bill: a.bill_ref || '', acquired: dtYmd_(a.acquired_on), put: dtYmd_(a.put_to_use_on), cost: dtNum_(a.cost), acc: a.status === 'disposed' ? 0 : acc, net: a.status === 'disposed' ? 0 : Ledger.r2(dtNum_(a.cost) - acc), residual: dtNum_(a.residual_value),
    method: a.method, life: dtNum_(a.life_months), blockId: a.it_block_id || '', warranty: a.warranty_until ? dtYmd_(a.warranty_until) : '', opening: dtBool_(a.is_opening), verified: a.verified_on ? dtYmd_(a.verified_on) : '', disposedOn: a.disposed_on ? dtYmd_(a.disposed_on) : '', note: a.note || '', status: a.status };
}
function dtFaTxOut_(t, user, names) {
  var a = Store.get('mdm.asset', t.asset_id) || {};
  return { id: t.id, version: t.version, assetId: t.asset_id, asset: dtFaName_(a), kind: t.kind, date: dtYmd_(t.txn_date), amount: dtNum_(t.amount), dep: dtNum_(t.dep_amount), disposal: t.disposal_kind || '', sale: dtNum_(t.sale_value), gain: t.gain_loss === '' || t.gain_loss == null ? null : dtNum_(t.gain_loss),
    detail: dtPayJson_(t.detail, {}), reason: t.reason || '', by: names[t.raised_by] || '', postedBy: names[t.posted_by] || '', status: t.status, mine: t.raised_by === user.id, entryId: t.journal_entry_id || '' };
}
function dtFaBlocks_(user) { return Store.find('mdm.it_block', function (b) { return b.company_id === user.companyId; }).map(function (b) { return { id: b.id, version: b.version, name: b.name, rate: dtNum_(b.rate), status: b.status }; }); }
function apiFaGet_(p, user) {
  var booked = dtFaBooked_(), cls = {}, names = dtNames_(), leds = {};
  Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).forEach(function (l) { leds[l.id] = l; });
  var classes = Store.find('mdm.asset_class', function (c) { return c.company_id === user.companyId; }); classes.forEach(function (c) { cls[c.id] = c; });
  var can = function (x) { return user.can(x); }, ln = function (id) { var l = leds[id]; return l ? l.code + ' ' + l.name : ''; }, byG = dtLedgerGroupsById_(user);
  var assets = dtFaAssets_(user, function (a) { return a.status !== 'cancelled'; }).map(function (a) { return dtFaOut_(a, booked, cls[a.asset_class_id] || {}); }).sort(function (a, b) { return a.no < b.no ? 1 : -1; });
  return { today: dtYmd_(dtDay_()), cutover: dtYmd_(dtFaCutover_(user)), assets: assets,
    drafts: Store.find('fin.asset_txn', function (t) { return t.company_id === user.companyId && t.status === 'draft'; }).map(function (t) { return dtFaTxOut_(t, user, names); }),
    waiting: can('mdm.asset.create') || can('mdm.asset.post') ? dtFaWaiting_(user) : [],
    runs: Store.find('fin.depreciation_run', function (r) { return r.company_id === user.companyId && r.status !== 'cancelled'; }).sort(function (a, b) { return dtDay_(b.period_to) - dtDay_(a.period_to); }).slice(0, 40)
      .map(function (r) { return { id: r.id, version: r.version, to: dtYmd_(r.period_to), total: dtNum_(r.total), status: r.status, by: names[r.raised_by] || '', postedBy: names[r.posted_by] || '', mine: r.raised_by === user.id, entryId: r.journal_entry_id || '' }; }),
    classes: classes.map(function (c) { return { id: c.id, version: c.version, name: c.name, assetLedgerId: c.asset_ledger_id, assetLedger: ln(c.asset_ledger_id), accLedgerId: c.accum_ledger_id || '', accLedger: ln(c.accum_ledger_id), method: c.method, life: dtNum_(c.life_months), residualPct: dtNum_(c.residual_pct), blockId: c.it_block_id || '', status: c.status }; }),
    blocks: dtFaBlocks_(user), checks: Store.find('fin.asset_check', function (c) { return c.company_id === user.companyId && c.status !== 'cancelled'; }).sort(function (a, b) { return dtDay_(b.started_on) - dtDay_(a.started_on); }).slice(0, 20).map(function (c) { return dtFaCheckOut_(c); }),
    ledgers: Object.keys(leds).map(function (k) { return leds[k]; }).filter(function (l) { return l.status !== 'stopped' && (byG[l.ledger_group_id] || {}).nature === 'asset' && ['fixed_asset', 'accumulated_depreciation', 'general'].indexOf(l.ledger_type) >= 0; }).map(function (l) { return { id: l.id, name: l.code + ' ' + l.name, type: l.ledger_type }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }),
    employees: [],   // finance: no custodians (employee records are in the HR app)
    departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }),
    branches: Store.find('mdm.branch', function (b) { return b.company_id === user.companyId; }).map(function (b) { return { id: b.id, name: b.name }; }),
    vendors: can('mdm.asset.create') ? Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; }).map(function (v) { return { id: v.party_id, name: dtParty_(v.party_id).name || '' }; }) : [],
    banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { return { id: b.id, name: dtBrcName_(b) }; }),
    bills: can('mdm.asset.edit') ? dtFaBillLines_(user) : [],
    years: dtFaYears_(user), can: { create: can('mdm.asset.create'), edit: can('mdm.asset.edit'), post: can('mdm.asset.post'), runView: can('fin.depreciation_run.view'), run: can('fin.depreciation_run.create'), runPost: can('fin.depreciation_run.post'), tax: can('fin.it_block_year.create'), cls: can('mdm.asset_class.create'), check: can('fin.asset_check.create') } };
}
function dtFaYears_(user) { var m = {}; m[dtFaFyName_(dtDay_())] = true; Store.find('mdm.fiscal_year', function (y) { return y.company_id === user.companyId; }).forEach(function (y) { m[dtFaFyName_(y.start_date)] = true; }); return Object.keys(m).sort().reverse(); }
function apiFaOne_(p, user) {
  var a = dtFaMine_(user, p.id), booked = dtFaBooked_(), names = dtNames_(), o = dtFaOut_(a, booked, dtFaClass_(a.asset_class_id)), fy = {};
  var okRun = {}; Store.find('fin.depreciation_run', function (r) { return r.status === 'posted'; }).forEach(function (r) { okRun[r.id] = true; });
  var okTx = {}; Store.find('fin.asset_txn', function (t) { return t.asset_id === a.id && t.status === 'posted'; }).forEach(function (t) { okTx[t.id] = true; });
  Store.find('fin.depreciation_line', function (l) { return l.asset_id === a.id && (okRun[l.depreciation_run_id] || okTx[l.asset_txn_id]); }).forEach(function (l) { var k = dtFaFyName_(l.line_date); fy[k] = Ledger.r2((fy[k] || 0) + dtNum_(l.amount)); });
  o.block = (Store.get('mdm.it_block', a.it_block_id) || {}).name || ''; o.vendor = a.vendor_party_id ? dtParty_(a.vendor_party_id).name || '' : ''; o.rate = a.method === 'wdv' ? Ledger.r2(dtFaRate_(a) * 100) : null; o.lifeEnd = a.method === 'no_dep' ? '' : dtYmd_(dtAddDays_(dtFaLifeEnd_(a), -1));
  o.txns = Store.find('fin.asset_txn', function (t) { return t.asset_id === a.id && t.status !== 'cancelled'; }).sort(function (x, y) { return dtDay_(x.txn_date) - dtDay_(y.txn_date); }).map(function (t) { return dtFaTxOut_(t, user, names); });
  o.depYears = Object.keys(fy).sort().map(function (k) { return { year: k, amount: fy[k] }; });
  o.quick = [];   // finance: spot and emergency purchases are the Purchase app's
  return o;
}

/* ---------------------------------------------------------------- new assets */
/** The details of an asset from a form; cls = its class. */
function dtFaHead_(p, user, errs) {
  var c = dtFaClass_(p.classId); if (c.company_id !== user.companyId || c.status === 'stopped') { errs.push({ field: 'classId', message: 'Pick the class' }); c = {}; }
  var name = String(p.name || '').trim(); if (!name) errs.push({ field: 'name', message: 'msg.required' });
  var put = dtFaToday_(p.put, errs, 'put'), acq = p.acquired ? dtFaToday_(p.acquired, errs, 'acquired') : put;
  if (put && acq && acq > put) errs.push({ field: 'put', message: 'Put to use before it was bought' });
  var method = ['slm', 'wdv', 'no_dep'].indexOf(p.method) >= 0 ? p.method : c.method, life = p.life === undefined || p.life === '' ? dtNum_(c.life_months) : Math.round(dtNum_(p.life));
  if (method && method !== 'no_dep' && !(life > 0 && life <= 1200)) errs.push({ field: 'life', message: 'Enter the useful life in months' });
  var w = p.warranty ? dtDateIn_(p.warranty) : ''; if (w === 'bad') errs.push({ field: 'warranty', message: 'Pick a date' });
  return { c: c, put: put, method: method, row: { name: name, asset_class_id: c.id || '', serial_no: String(p.serial || '').trim(), place: String(p.place || '').trim(), department_code: p.department || '', vendor_party_id: p.vendorId || '', bill_ref: String(p.bill || '').trim(),
    acquired_on: acq, put_to_use_on: put, method: method, life_months: method === 'no_dep' ? '' : life, it_block_id: p.blockId || c.it_block_id || '', warranty_until: w || '', note: String(p.note || '').trim(), status: 'draft' } };
}
function dtFaResidual_(p, c, method, cost, value, errs) {
  var r = p.residual === undefined || p.residual === '' || p.residual === null ? Ledger.r2(cost * dtNum_(c.residual_pct) / 100) : Ledger.r2(dtNum_(p.residual));
  if (r < 0 || r > cost) errs.push({ field: 'residual', message: 'Between zero and the cost' });
  if (method === 'wdv' && !(r > 0)) errs.push({ field: 'residual', message: 'Written-down value needs a value at the end of the life' });
  return r;
}
/** fa.save {kind: capitalise | opening, name, classId, put, acquired, sources | cost + openingDep, ...}: a draft someone else posts. */
function apiFaSave_(p, user) {
  var errs = [], kind = p.kind === 'opening' ? 'opening' : 'capitalise', h = dtFaHead_(p, user, errs), src = null, cost = 0, od = 0, date = null, cut = dtFaCutover_(user);
  if (kind === 'opening') {
    cost = Ledger.r2(dtNum_(p.cost)); od = Ledger.r2(dtNum_(p.openingDep)); date = cut;
    if (!(cost > 0)) errs.push({ field: 'cost', message: 'Enter the cost' });
    if (od < 0 || od > cost) errs.push({ field: 'openingDep', message: 'Between zero and the cost' });
    if (h.method === 'no_dep' && od) errs.push({ field: 'openingDep', message: 'This class is not depreciated' });
    if (h.put && h.put >= cut) errs.push({ field: 'put', message: 'An asset we already had was put to use before ' + dtFmt_(cut) });
  } else {
    src = dtFaSources_(user, p.sources, errs); cost = src.total;
    date = p.date ? dtFaToday_(p.date, errs, 'date') : src.last && h.put ? (src.last > h.put ? src.last : h.put) : null;
    if (date && src.last && date < src.last) errs.push({ field: 'date', message: 'Before one of the entries it is made of' });
  }
  var res = dtFaResidual_(p, h.c, h.method, cost, cost - od, errs);
  if (kind === 'opening' && h.method !== 'no_dep' && !errs.length && cost - od < res - 0.005) errs.push({ field: 'openingDep', message: 'Less than the value at the end of its life is left' });
  dtFaErr_(errs);
  var id = '';
  Tx.run('asset_save', user, function (tx) {
    if (src) dtFaSourcesSame_(user, src);
    var a = tx.insert('mdm.asset', Object.assign({ asset_no: Numbers.next(tx, user, 'fixed_asset', dtDay_()), cost: cost, residual_value: res, base_date: kind === 'opening' ? cut : h.put, base_value: Ledger.r2(cost - od), base_acc: od, is_opening: kind === 'opening', opening_dep: od }, h.row, p.branchId ? { branch_id: p.branchId } : {}));
    var t = tx.insert('fin.asset_txn', { asset_id: a.id, kind: kind, txn_date: date, amount: cost, dep_amount: kind === 'opening' ? od : '', reason: '', raised_by: user.id, status: 'draft', detail: '' });
    if (src) src.list.forEach(function (s) { tx.insert('fin.asset_source', Object.assign({ asset_txn_id: t.id, asset_id: a.id }, s)); });
    id = a.id; tx.log('mdm.asset', a.id, 'update', dtFaName_(a) + ' ₹' + cost.toFixed(2));
  });
  return Object.assign(apiFaGet_({}, user), { savedId: id });
}
/** Inside the lock: what was ticked is still there. */
function dtFaSourcesSame_(user, src) { var w = {}; dtFaWaiting_(user).forEach(function (x) { w[x.id] = x.left; }); src.list.forEach(function (s) { if (w[s.journal_line_id] === undefined || Math.abs(s.amount) - Math.abs(w[s.journal_line_id]) > 0.005) throw new DtError('changed', 'An entry was taken meanwhile: open the list again'); }); }
/** fa.add {id, sources, date, reason}: more cost on an asset in use (a part, an improvement). */
function apiFaAdd_(p, user) {
  var a = dtFaInUse_(user, p.id), errs = []; dtFaNoDraft_(a);
  var src = dtFaSources_(user, p.sources, errs), date = p.date ? dtFaToday_(p.date, errs, 'date') : src.last;
  if (date && src.last && date < src.last) errs.push({ field: 'date', message: 'Before one of the entries it is made of' });
  if (date && date < dtDay_(a.base_date)) errs.push({ field: 'date', message: 'Before ' + dtFmt_(a.base_date) });
  if (date && a.method !== 'no_dep' && dtFaDays_(date, dtFaLifeEnd_(a)) <= 1) errs.push({ field: 'date', message: 'Its useful life is over: change the life first' });
  dtFaErr_(errs);
  Tx.run('asset_add', user, function (tx) {
    dtFaSourcesSame_(user, src);
    var t = tx.insert('fin.asset_txn', { asset_id: a.id, kind: 'addition', txn_date: date, amount: src.total, reason: String(p.reason || '').trim(), raised_by: user.id, status: 'draft', detail: '' });
    src.list.forEach(function (s) { tx.insert('fin.asset_source', Object.assign({ asset_txn_id: t.id, asset_id: a.id }, s)); });
    tx.log('mdm.asset', a.id, 'update', 'Addition ₹' + src.total.toFixed(2) + ' waits to be posted');
  });
  return apiFaGet_({}, user);
}
/** fa.edit {id, version, name, serial, bill, warranty, note, blockId}: details that post nothing. */
function apiFaEdit_(p, user) {
  var a = dtFaMine_(user, p.id), errs = [], name = String(p.name || '').trim(), w = p.warranty ? dtDateIn_(p.warranty) : '';
  if (!name) errs.push({ field: 'name', message: 'msg.required' }); if (w === 'bad') errs.push({ field: 'warranty', message: 'Pick a date' });
  var b = p.blockId ? Store.get('mdm.it_block', p.blockId) : null; if (p.blockId && (!b || b.company_id !== user.companyId)) errs.push({ field: 'blockId', message: 'Pick the block' });
  dtFaErr_(errs);
  Tx.run('asset_edit', user, function (tx) { tx.update('mdm.asset', a.id, { name: name, serial_no: String(p.serial || '').trim(), bill_ref: String(p.bill || '').trim(), warranty_until: w || '', note: String(p.note || '').trim(), it_block_id: p.blockId || '' }, p.version); });
  return apiFaOne_({ id: a.id }, user);
}
/** fa.move {id, version, place, department, branchId, reason}: recorded at once. */
function apiFaMove_(p, user) {
  var a = dtFaInUse_(user, p.id), ch = { place: String(p.place || '').trim(), department_code: p.department || '', branch_id: p.branchId || a.branch_id }, was = {}, now = {};
  var b0 = Store.get('mdm.branch', a.branch_id) || {}, b1 = Store.get('mdm.branch', ch.branch_id) || {};
  if (ch.branch_id !== a.branch_id && b1.company_id !== user.companyId) throw new DtError('invalid', 'invalid', [{ field: 'branchId', message: 'Pick the branch' }]);
  if (b0.gstin && b1.gstin && b0.gstin !== b1.gstin) throw new DtError('invalid', 'invalid', [{ field: 'branchId', message: 'That branch has another GSTIN: the move is a supply and needs a bill' }]);
  Object.keys(ch).forEach(function (k) { if (!(k === 'place' ? dtSameText_(a[k], ch[k], user.companyId) : String(a[k] || '') === String(ch[k] || ''))) { was[k] = a[k] || ''; now[k] = ch[k] || ''; } });
  if (!Object.keys(now).length) throw new DtError('invalid', 'Nothing to change');
  Tx.run('asset_move', user, function (tx) {
    tx.update('mdm.asset', a.id, ch, p.version);
    tx.insert('fin.asset_txn', { asset_id: a.id, kind: 'transfer', txn_date: dtDay_(), amount: 0, detail: JSON.stringify({ from: was, to: now }), reason: String(p.reason || '').trim(), raised_by: user.id, posted_by: user.id, posted_at: new Date(), status: 'posted' });
    tx.log('mdm.asset', a.id, 'update', 'Moved' + (ch.place ? ' to ' + ch.place : ''));
  });
  return apiFaOne_({ id: a.id }, user);
}
/** fa.estimate {id, method, life, residual, date, reason}: from a day on, when someone else posts it. */
function apiFaEstimate_(p, user) {
  var a = dtFaInUse_(user, p.id), errs = [], date = dtFaToday_(p.date, errs, 'date'), method = p.method, life = Math.round(dtNum_(p.life)), res = Ledger.r2(dtNum_(p.residual)), last = dtFaLastRun_(), why = String(p.reason || '').trim();
  dtFaNoDraft_(a);
  if (['slm', 'wdv', 'no_dep'].indexOf(method) < 0) errs.push({ field: 'method', message: 'Pick the method' });
  if (method !== 'no_dep' && !(life > 0 && life <= 1200)) errs.push({ field: 'life', message: 'Enter the useful life in months' });
  if (res < 0 || res > dtNum_(a.cost)) errs.push({ field: 'residual', message: 'Between zero and the cost' });
  if (method === 'wdv' && !(res > 0)) errs.push({ field: 'residual', message: 'Written-down value needs a value at the end of the life' });
  if (date && last && date <= last) errs.push({ field: 'date', message: 'Depreciation is posted up to ' + dtFmt_(last) });
  if (date && date < dtDay_(a.base_date)) errs.push({ field: 'date', message: 'Before ' + dtFmt_(a.base_date) });
  if (!why) errs.push({ field: 'reason', message: 'Say why' });
  dtFaErr_(errs);
  Tx.run('asset_estimate', user, function (tx) {
    tx.insert('fin.asset_txn', { asset_id: a.id, kind: 'estimate', txn_date: date, amount: 0, detail: JSON.stringify({ from: { method: a.method, life: dtNum_(a.life_months), residual: dtNum_(a.residual_value) }, to: { method: method, life: method === 'no_dep' ? 0 : life, residual: res } }), reason: why, raised_by: user.id, status: 'draft' });
    tx.log('mdm.asset', a.id, 'update', 'Change of life or method waits to be posted: ' + why);
  });
  return apiFaGet_({}, user);
}

/* ---------------------------------------------------------------- disposal */
/** Lines of our bills for things not kept in stock, with what is still free to be the sale of an asset. */
function dtFaBillLines_(user, except) {
  var used = {}, inv = {}, cn = {}, from = dtAddDays_(dtDay_(), -366);
  Store.find('fin.asset_txn', function (t) { return t.status !== 'cancelled' && t.invoice_line_id && t.id !== except; }).forEach(function (t) { used[t.invoice_line_id] = Ledger.r2((used[t.invoice_line_id] || 0) + dtNum_(t.sale_value)); });
  Store.find('sales.invoice', function (i) { return i.company_id === user.companyId && i.status === 'issued' && dtDay_(i.invoice_date) >= from; }).forEach(function (i) { inv[i.id] = i; });
  var posted = {}; Store.find('sales.credit_note', function (c) { return c.status === 'posted'; }).forEach(function (c) { posted[c.id] = true; });
  Store.find('sales.credit_note_line', function (l) { return posted[l.credit_note_id]; }).forEach(function (l) { cn[l.invoice_line_id] = Ledger.r2((cn[l.invoice_line_id] || 0) + dtNum_(l.taxable_value)); });
  return Store.find('sales.invoice_line', function (l) { return inv[l.invoice_id] && !dtBool_((Store.get('mdm.item', l.item_id) || {}).is_stocked); }).map(function (l) {
    var i = inv[l.invoice_id]; return { id: l.id, no: i.invoice_no, date: dtYmd_(i.invoice_date), item: l.description || '', left: Ledger.r2(dtNum_(l.taxable_value) - (used[l.id] || 0) - (cn[l.id] || 0)) };
  }).filter(function (x) { return x.left > 0.005; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
}
/** fa.dispose {id, kind: sold | scrapped | lost, date, billLineId, bankId, amount, reason, preview}. */
function apiFaDispose_(p, user) {
  var a = dtFaInUse_(user, p.id), errs = [], date = dtFaToday_(p.date, errs, 'date'), kind = p.kind, why = String(p.reason || '').trim(), value = Ledger.r2(dtNum_(p.amount)), bl = null, bank = null;
  dtFaNoDraft_(a);
  if (['sold', 'scrapped', 'lost'].indexOf(kind) < 0) errs.push({ field: 'kind', message: 'Say what happened' });
  if (date && date < dtDay_(a.base_date)) errs.push({ field: 'date', message: 'Before ' + dtFmt_(a.base_date) });
  if (p.billLineId) {
    bl = dtFaBillLines_(user).filter(function (x) { return x.id === p.billLineId; })[0];
    if (!bl) errs.push({ field: 'billLineId', message: 'Pick a bill that is still free' });
    else { if (!value) value = bl.left; if (value > bl.left + 0.005) errs.push({ field: 'amount', message: 'The bill has ₹' + bl.left.toFixed(2) + ' before GST' }); }
  } else if (kind === 'sold') errs.push({ field: 'billLineId', message: 'A sale needs our bill: make the bill first, then pick it' });
  else if (value) { bank = p.bankId ? Store.get('mdm.bank_account', p.bankId) : null; if (!bank || bank.company_id !== user.companyId) errs.push({ field: 'bankId', message: 'Pick where the money came' }); }
  if (value < 0) errs.push({ field: 'amount', message: 'Enter zero or more' });
  if (!why && !p.preview) errs.push({ field: 'reason', message: 'Say why' });
  dtFaErr_(errs);
  var f = dtFaDisposal_(a, date, value);
  if (p.preview) return f;
  Tx.run('asset_dispose', user, function (tx) {
    tx.insert('fin.asset_txn', { asset_id: a.id, kind: 'disposal', txn_date: date, amount: dtNum_(a.cost), dep_amount: f.acc, disposal_kind: kind, invoice_line_id: bl ? bl.id : '', bank_account_id: bank ? bank.id : '', sale_value: value, gain_loss: f.gain, reason: why, raised_by: user.id, status: 'draft', detail: '' });
    tx.log('mdm.asset', a.id, 'update', dtOptLabel_(kind) + ' waits to be posted: ' + why);
  });
  return apiFaGet_({}, user);
}
function dtFaDisposal_(a, date, value) {
  var booked = dtFaAcc_(a, dtFaBooked_()), acc = dtFaDue_(a, date), net = Ledger.r2(dtNum_(a.cost) - acc);
  return { cost: dtNum_(a.cost), booked: booked, charge: Ledger.r2(acc - booked), acc: acc, net: net, value: value, gain: Ledger.r2(value - net) };
}

/* ---------------------------------------------------------------- posting */
/** fa.post {ids}: post what others raised. */
function apiFaPost_(p, user) {
  var ids = p.ids || [], n = 0;
  if (!ids.length) throw new DtError('invalid', 'Tick what to post');
  ids.slice(0, 100).forEach(function (id) { Tx.run('asset_post', user, function (tx) { dtFaPost_(tx, user, id); }); n++; });
  return Object.assign(apiFaGet_({}, user), { posted: n });
}
function dtFaPost_(tx, user, id) {
  var t = Store.get('fin.asset_txn', id); if (!t || t.company_id !== user.companyId || t.status !== 'draft') throw new DtError('changed', 'This was posted or cancelled meanwhile');
  if (t.raised_by === user.id) throw new DtError('sod', 'You raised this, so someone else in Accounts must post it');
  var a = Store.get('mdm.asset', t.asset_id), c = dtFaClass_(a.asset_class_id), date = dtDay_(t.txn_date), je = null, ch = {}, extra = {}, nm = dtFaName_(a);
  if (t.kind === 'capitalise' || t.kind === 'addition') {
    var by = {}; Store.find('fin.asset_source', function (s) { return s.asset_txn_id === t.id; }).forEach(function (s) { by[s.ledger_id] = Ledger.r2((by[s.ledger_id] || 0) + dtNum_(s.amount)); });
    var lines = [{ ledger_id: c.asset_ledger_id, debit: dtNum_(t.amount), asset_id: a.id }].concat(Object.keys(by).map(function (k) { return by[k] >= 0 ? { ledger_id: k, credit: by[k] } : { ledger_id: k, debit: -by[k] }; }));
    je = Ledger.post(tx, user, { voucherType: 'journal', date: date, sourceTable: 'fin.asset_txn', sourceId: t.id, module: 'X2', narration: (t.kind === 'addition' ? 'Added to ' : 'Capitalised ') + nm, lines: lines });
    if (t.kind === 'capitalise') ch = { status: 'in_use' };
    else {
      var acc = Ledger.r2(dtNum_(a.base_acc) + dtFaCum_(a, dtAddDays_(date, -1))), cost = dtNum_(a.cost), nc = Ledger.r2(cost + dtNum_(t.amount));
      ch = { cost: nc, residual_value: Ledger.r2(dtNum_(a.residual_value) * nc / cost), base_date: date, base_acc: acc, base_value: Ledger.r2(nc - acc) };
    }
  } else if (t.kind === 'opening') ch = { status: 'in_use' };
  else if (t.kind === 'estimate') {
    var to = dtPayJson_(t.detail, {}).to, acc2 = Ledger.r2(dtNum_(a.base_acc) + dtFaCum_(a, dtAddDays_(date, -1)));
    ch = { method: to.method, life_months: to.life || '', residual_value: to.residual, base_date: date, base_acc: acc2, base_value: Ledger.r2(dtNum_(a.cost) - acc2) };
  } else if (t.kind === 'disposal') {
    var f = dtFaDisposal_(a, date, dtNum_(t.sale_value)), jl = [{ ledger_id: c.asset_ledger_id, credit: f.cost, asset_id: a.id }];
    if (f.booked) jl.push({ ledger_id: c.accum_ledger_id, debit: f.booked, asset_id: a.id });
    if (f.charge) jl.push(f.charge > 0 ? { ledger_id: Ledger.setting(user, 'ledger.depreciation'), debit: f.charge, asset_id: a.id } : { ledger_id: Ledger.setting(user, 'ledger.depreciation'), credit: -f.charge, asset_id: a.id });
    if (f.value) jl.push({ ledger_id: t.invoice_line_id ? Ledger.setting(user, 'ledger.sales') : (Store.get('mdm.bank_account', t.bank_account_id) || {}).ledger_id, debit: f.value, line_narration: nm });
    if (f.gain > 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.asset_gain'), credit: f.gain, asset_id: a.id });
    if (f.gain < 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.asset_loss'), debit: -f.gain, asset_id: a.id });
    if (t.invoice_line_id && !dtFaBillLines_(user, t.id).some(function (x) { return x.id === t.invoice_line_id && x.left >= f.value - 0.005; })) throw new DtError('changed', 'The bill it was sold on was credited or used meanwhile');
    je = Ledger.post(tx, user, { voucherType: 'journal', date: date, sourceTable: 'fin.asset_txn', sourceId: t.id, module: 'X2', narration: dtOptLabel_(t.disposal_kind) + ': ' + nm + ' · ' + t.reason, lines: jl });
    if (f.charge) tx.insert('fin.depreciation_line', { depreciation_run_id: '', asset_txn_id: t.id, asset_id: a.id, line_date: date, amount: f.charge });
    extra = { dep_amount: f.acc, gain_loss: f.gain };
    ch = { status: 'disposed', disposed_on: date };
  } else throw new DtError('invalid', 'Nothing to post');
  tx.update('mdm.asset', a.id, ch);
  tx.update('fin.asset_txn', t.id, Object.assign({ status: 'posted', posted_by: user.id, posted_at: new Date(), journal_entry_id: je ? je.id : '' }, extra));
  tx.log('mdm.asset', a.id, 'post', dtOptLabel_(t.kind) + ' ' + nm + (dtNum_(t.amount) ? ' ₹' + dtNum_(t.amount).toFixed(2) : ''));
  dtNotify_(tx, t.raised_by, nm + ': ' + dtOptLabel_(t.kind).toLowerCase() + ' posted', 'fixedAssets');
}
/** fa.drop {id, reason}: cancel a draft (who raised it, or who may post). */
function apiFaDrop_(p, user) {
  var t = Store.get('fin.asset_txn', p.id), why = String(p.reason || '').trim(); if (!t || t.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (t.raised_by !== user.id && !user.can('mdm.asset.post')) throw new DtError('no_access', 'msg.no_access');
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('asset_drop', user, function (tx) {
    var n = Store.get('fin.asset_txn', t.id); if (n.status !== 'draft') throw new DtError('changed', 'This was posted or cancelled meanwhile');
    tx.update('fin.asset_txn', t.id, { status: 'cancelled', reason: (t.reason ? t.reason + ' · ' : '') + why }, p.version);
    if (t.kind === 'capitalise' || t.kind === 'opening') tx.update('mdm.asset', t.asset_id, { status: 'cancelled' });
    tx.log('mdm.asset', t.asset_id, 'cancel', why);
    if (t.raised_by !== user.id) dtNotify_(tx, t.raised_by, dtFaName_(Store.get('mdm.asset', t.asset_id)) + ': not posted, ' + why, 'fixedAssets');
  });
  return apiFaGet_({}, user);
}

/* ---------------------------------------------------------------- depreciation runs */
function dtFaTo_(p) {
  var d = dtDateIn_(p.to), t = dtDay_(), max = new Date(t.getFullYear(), t.getMonth() + 1, 0);
  if (!d || d === 'bad' || d > max) throw new DtError('invalid', 'invalid', [{ field: 'to', message: 'Pick a date up to the end of this month' }]);
  return dtDay_(d);
}
/** What a run up to a day would charge. */
function dtFaPlan_(user, to) {
  var last = dtFaLastRun_();
  if (last && to <= last) throw new DtError('invalid', 'invalid', [{ field: 'to', message: 'Depreciation is posted up to ' + dtFmt_(last) }]);
  if (last && dtFaFyName_(last) !== dtFaFyName_(to) && last < dtAddDays_(dtFaFyStart_(to), -1)) throw new DtError('invalid', 'invalid', [{ field: 'to', message: 'First post depreciation up to ' + dtFmt_(dtAddDays_(dtFaFyStart_(to), -1)) }]);
  var booked = dtFaBooked_(), rows = [], total = 0;
  dtFaAssets_(user, function (a) { return a.status === 'in_use' && dtDay_(a.base_date) <= to; }).forEach(function (a) {
    var acc = dtFaAcc_(a, booked), amt = Ledger.r2(dtFaDue_(a, to) - acc); if (!(amt > 0.004)) return;
    rows.push({ assetId: a.id, no: a.asset_no, name: a.name, cls: dtFaClass_(a.asset_class_id).name || '', amount: amt, net: Ledger.r2(dtNum_(a.cost) - acc - amt) }); total = Ledger.r2(total + amt);
  });
  return { to: dtYmd_(to), last: last ? dtYmd_(last) : '', rows: rows, total: total };
}
function apiFaDepSave_(p, user) {
  var to = dtFaTo_(p);
  Tx.run('depreciation_save', user, function (tx) {
    if (Store.find('fin.depreciation_run', function (r) { return r.company_id === user.companyId && r.status === 'draft'; }).length) throw new DtError('invalid', 'A run already waits to be posted');
    var pl = dtFaPlan_(user, to); if (!pl.rows.length) throw new DtError('invalid', 'No depreciation to charge');
    var r = tx.insert('fin.depreciation_run', { period_to: to, total: pl.total, raised_by: user.id, status: 'draft' });
    pl.rows.forEach(function (x) { tx.insert('fin.depreciation_line', { depreciation_run_id: r.id, asset_txn_id: '', asset_id: x.assetId, line_date: to, amount: x.amount }); });
    tx.log('fin.depreciation_run', r.id, 'update', 'Depreciation up to ' + dtFmt_(to) + ' ₹' + pl.total.toFixed(2));
  });
  return apiFaGet_({}, user);
}
function apiFaDepPost_(p, user) {
  Tx.run('depreciation_post', user, function (tx) {
    var r = Store.get('fin.depreciation_run', p.id); if (!r || r.company_id !== user.companyId || r.status !== 'draft') throw new DtError('changed', 'This was posted or cancelled meanwhile');
    if (r.raised_by === user.id) throw new DtError('sod', 'You worked out this run, so someone else in Accounts must post it');
    var to = dtDay_(r.period_to), pl = dtFaPlan_(user, to), by = {}, want = {};
    pl.rows.forEach(function (x) { want[x.assetId] = x.amount; });
    var lines = Store.find('fin.depreciation_line', function (l) { return l.depreciation_run_id === r.id; });
    if (lines.length !== pl.rows.length || lines.some(function (l) { return Math.abs(dtNum_(l.amount) - (want[l.asset_id] || 0)) > 0.004; })) throw new DtError('changed', 'The assets changed since it was worked out: cancel this run and work it out again');
    lines.forEach(function (l) { var c = dtFaClass_(Store.get('mdm.asset', l.asset_id).asset_class_id); by[c.accum_ledger_id] = Ledger.r2((by[c.accum_ledger_id] || 0) + dtNum_(l.amount)); });
    var je = Ledger.post(tx, user, { voucherType: 'depreciation', date: to, sourceTable: 'fin.depreciation_run', sourceId: r.id, module: 'X2', narration: 'Depreciation up to ' + dtFmt_(to),
      lines: [{ ledger_id: Ledger.setting(user, 'ledger.depreciation'), debit: pl.total }].concat(Object.keys(by).map(function (k) { return { ledger_id: k, credit: by[k] }; })) });
    tx.update('fin.depreciation_run', r.id, { status: 'posted', posted_by: user.id, posted_at: new Date(), journal_entry_id: je.id }, p.version);
    tx.log('fin.depreciation_run', r.id, 'post', '₹' + pl.total.toFixed(2));
  });
  return apiFaGet_({}, user);
}
/** A draft by who made it or a poster; the last posted run by a poster, with a reversing journal. */
function apiFaDepCancel_(p, user) {
  var why = String(p.reason || '').trim(); if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('depreciation_cancel', user, function (tx) {
    var r = Store.get('fin.depreciation_run', p.id); if (!r || r.company_id !== user.companyId || r.status === 'cancelled') throw new DtError('not_found', 'Not found');
    if (r.status === 'draft' ? r.raised_by !== user.id && !user.can('fin.depreciation_run.post') : !user.can('fin.depreciation_run.post')) throw new DtError('no_access', 'msg.no_access');
    if (r.status === 'posted') {
      var last = dtFaLastRun_(); if (dtDay_(r.period_to) < last) throw new DtError('invalid', 'Only the last run can be cancelled');
      if (Store.find('fin.depreciation_line', function (l) { return l.depreciation_run_id === r.id; }).some(function (l) { return Store.get('mdm.asset', l.asset_id).status !== 'in_use'; })) throw new DtError('invalid', 'An asset in it was disposed of since');
      Ledger.post(tx, user, { voucherType: 'depreciation', date: dtDay_(r.period_to), sourceTable: 'fin.depreciation_run.undo', sourceId: r.id, module: 'X2', narration: 'Depreciation run cancelled: ' + why,
        lines: Store.find('fin.journal_line', function (l) { return l.journal_entry_id === r.journal_entry_id; }).map(function (l) { return { ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit) }; }) });
    }
    tx.update('fin.depreciation_run', r.id, { status: 'cancelled', cancel_reason: why }, p.version); tx.log('fin.depreciation_run', r.id, 'cancel', why);
  });
  return apiFaGet_({}, user);
}

/* ---------------------------------------------------------------- the schedule */
function dtFaYear_(p) { var y = String(p.year || ''); if (!/^\d{4}-\d{2}$/.test(y)) y = dtFaFyName_(dtDay_()); var s = new Date(Number(y.slice(0, 4)), 3, 1); return { name: y, start: s, end: dtFaFyEnd_(s) }; }
/** fa.schedule {year}: gross, depreciation and net by class, and the register against the ledgers. */
/**
 * Task 8: the moves of the fixed asset register, shared by the asset schedule (fa.schedule) and report 15.07: each posted entry of an
 * asset of the company (onTxn(t, asset, class)) and each depreciation line of a posted run or a posted disposal (onDep(l, asset, class)).
 */
function dtFaMoves_(user, onTxn, onDep) {
  var assets = {}, okRun = {}, okTx = {};
  dtFaAssets_(user).forEach(function (a) { assets[a.id] = a; });
  Store.find('fin.depreciation_run', function (r) { return r.status === 'posted'; }).forEach(function (r) { okRun[r.id] = true; });
  Store.find('fin.asset_txn', function (t) { return t.status === 'posted' && assets[t.asset_id]; }).forEach(function (t) { okTx[t.id] = true; onTxn(t, assets[t.asset_id], dtFaClass_(assets[t.asset_id].asset_class_id)); });
  Store.find('fin.depreciation_line', function (l) { return assets[l.asset_id] && (okRun[l.depreciation_run_id] || okTx[l.asset_txn_id]); }).forEach(function (l) { onDep(l, assets[l.asset_id], dtFaClass_(assets[l.asset_id].asset_class_id)); });
  return assets;
}
/** Task 8 (report 15.07): each asset's cost, depreciation to date and written-down value as on a date, by the schedule's own rules (dtFaMoves_). */
function dtFaAsOn_(user, asOn) {
  var by = {}, at = function (a) { return by[a.id] = by[a.id] || { asset: a, cost: 0, dep: 0 }; };
  dtFaMoves_(user, function (t, a) {
    if (dtDay_(t.txn_date) > asOn) return; var x = at(a), amt = dtNum_(t.amount), dep = dtNum_(t.dep_amount);
    if (t.kind === 'opening') { x.cost = Ledger.r2(x.cost + amt); x.dep = Ledger.r2(x.dep + dep); }
    if (t.kind === 'capitalise' || t.kind === 'addition') x.cost = Ledger.r2(x.cost + amt);
    if (t.kind === 'disposal') { x.cost = Ledger.r2(x.cost - amt); x.dep = Ledger.r2(x.dep - dep); }
  }, function (l, a) { if (dtDay_(l.line_date) <= asOn) { var x = at(a); x.dep = Ledger.r2(x.dep + dtNum_(l.amount)); } });
  return Object.keys(by).map(function (k) { var x = by[k]; x.wdv = Ledger.r2(x.cost - x.dep); return x; });
}
function apiFaSchedule_(p, user) {
  var Y = dtFaYear_(p), by = {}, led = {};
  var cls = Store.find('mdm.asset_class', function (c) { return c.company_id === user.companyId; });
  cls.forEach(function (c) { by[c.id] = { name: c.name, open: 0, add: 0, out: 0, close: 0, accOpen: 0, year: 0, accOut: 0, accClose: 0, net: 0 }; });
  var put = function (o, k, n) { o[k] = Ledger.r2(o[k] + n); }, L = function (id, n) { if (id) led[id] = Ledger.r2((led[id] || 0) + n); };
  dtFaMoves_(user, function (t, a, c) {
    var b = by[c.id], d = dtDay_(t.txn_date), amt = dtNum_(t.amount), dep = dtNum_(t.dep_amount); if (!b) return;
    if (t.kind === 'opening') { L(c.asset_ledger_id, amt); L(c.accum_ledger_id, -dep); if (d <= Y.end) { put(b, 'open', amt); put(b, 'accOpen', dep); } }
    if (t.kind === 'capitalise' || t.kind === 'addition') { L(c.asset_ledger_id, amt); if (d < Y.start) put(b, 'open', amt); else if (d <= Y.end) put(b, 'add', amt); }
    if (t.kind === 'disposal') { L(c.asset_ledger_id, -amt); L(c.accum_ledger_id, dep); if (d < Y.start) { put(b, 'open', -amt); put(b, 'accOpen', -dep); } else if (d <= Y.end) { put(b, 'out', amt); put(b, 'accOut', dep); } }
  }, function (l, a, c) {
    var b = by[c.id], d = dtDay_(l.line_date), n = dtNum_(l.amount); if (!b) return;
    L(c.accum_ledger_id, -n); if (d < Y.start) put(b, 'accOpen', n); else if (d <= Y.end) put(b, 'year', n);
  });
  var tot = { name: '', open: 0, add: 0, out: 0, close: 0, accOpen: 0, year: 0, accOut: 0, accClose: 0, net: 0 };
  var rows = Object.keys(by).map(function (k) { var b = by[k]; b.close = Ledger.r2(b.open + b.add - b.out); b.accClose = Ledger.r2(b.accOpen + b.year - b.accOut); b.net = Ledger.r2(b.close - b.accClose); return b; }).filter(function (b) { return b.open || b.add || b.out || b.accOpen || b.year; });
  rows.forEach(function (b) { Object.keys(tot).forEach(function (k) { if (k !== 'name') put(tot, k, b[k]); }); });
  cls.forEach(function (c) { L(c.asset_ledger_id, 0); L(c.accum_ledger_id, 0); });
  var bal = dtLedgerBalances_(user);
  var compare = Object.keys(led).map(function (id) { var l = Store.get('mdm.ledger', id) || {}; return { ledger: l.code + ' ' + l.name, code: l.code, register: led[id], books: bal[id] || 0, diff: Ledger.r2((bal[id] || 0) - led[id]) }; }).filter(function (x) { return x.register || x.books; }).sort(function (a, b) { return a.code < b.code ? -1 : 1; });
  return { year: Y.name, years: dtFaYears_(user), rows: rows, total: tot, compare: compare, company: dtCompanyNow_().legal_name || '' };
}

/* ---------------------------------------------------------------- income tax */
function dtFaTaxBlock_(b, yearStart, ctx) {
  var name = dtFaFyName_(yearStart), end = dtFaFyEnd_(yearStart), have = ctx.open[b.id + '|' + name], opening = 0, r = { blockId: b.id, name: b.name, rate: b.rate, entered: have !== undefined };
  if (have !== undefined) opening = have; else if (yearStart > ctx.first) opening = dtFaTaxBlock_(b, new Date(yearStart.getFullYear() - 1, 3, 1), ctx).closing;
  r.opening = opening; r.full = 0; r.half = 0; r.sales = 0;
  var left = 0, any = false;
  ctx.txns.forEach(function (t) {
    var a = ctx.assets[t.asset_id]; if (!a || a.it_block_id !== b.id) return;
    var d = dtDay_(t.kind === 'capitalise' ? a.put_to_use_on : t.txn_date);
    if (t.kind === 'capitalise' || t.kind === 'addition') { if (d >= yearStart && d <= end) { if (dtFaDays_(d, end) + 1 >= 180) r.full = Ledger.r2(r.full + dtNum_(t.amount)); else r.half = Ledger.r2(r.half + dtNum_(t.amount)); } }
    if (t.kind === 'disposal' && d >= yearStart && d <= end) r.sales = Ledger.r2(r.sales + dtNum_(t.sale_value));
    if ((t.kind === 'capitalise' || t.kind === 'opening') && d <= end) { any = true; if (!a.disposed_on || a.status !== 'disposed' || dtDay_(a.disposed_on) > end) left++; }
  });
  var base = Ledger.r2(opening + r.full + r.half - r.sales); r.stcg = 0; r.stcl = 0; r.dep = 0;
  if (base < 0) { r.stcg = -base; base = 0; }
  else if (any && !left && base > 0 && r.sales + opening + r.full + r.half > 0) { r.stcl = base; base = 0; }
  else { var h = Math.min(r.half, base); r.dep = Ledger.r2((base - h) * b.rate / 100 + h * b.rate / 200); }
  r.closing = Ledger.r2(base - r.dep);
  return r;
}
function apiFaTax_(p, user) {
  var Y = dtFaYear_(p), ctx = { open: {}, assets: {}, txns: [], first: Y.start }, blocks = dtFaBlocks_(user);
  dtFaAssets_(user).forEach(function (a) { ctx.assets[a.id] = a; });
  ctx.txns = Store.find('fin.asset_txn', function (t) { return t.status === 'posted' && ctx.assets[t.asset_id]; });
  var early = function (d) { var s = dtFaFyStart_(d); if (s < ctx.first) ctx.first = s; };
  ctx.txns.forEach(function (t) { if (t.kind === 'capitalise') early(ctx.assets[t.asset_id].put_to_use_on); else if (t.kind !== 'opening') early(t.txn_date); });
  Store.find('fin.it_block_year', function (y) { return y.company_id === user.companyId; }).forEach(function (y) { ctx.open[y.it_block_id + '|' + y.fiscal_year] = dtNum_(y.opening); early(new Date(Number(String(y.fiscal_year).slice(0, 4)), 3, 1)); });
  var rows = blocks.filter(function (b) { return b.status !== 'stopped'; }).map(function (b) { return dtFaTaxBlock_(b, Y.start, ctx); });
  var tot = { opening: 0, full: 0, half: 0, sales: 0, dep: 0, closing: 0, stcg: 0, stcl: 0 }; rows.forEach(function (r) { Object.keys(tot).forEach(function (k) { tot[k] = Ledger.r2(tot[k] + r[k]); }); });
  var books = 0, okRun = {}, okTx = {};
  Store.find('fin.depreciation_run', function (r) { return r.status === 'posted'; }).forEach(function (r) { okRun[r.id] = true; }); ctx.txns.forEach(function (t) { okTx[t.id] = true; });
  Store.find('fin.depreciation_line', function (l) { return ctx.assets[l.asset_id] && (okRun[l.depreciation_run_id] || okTx[l.asset_txn_id]) && dtDay_(l.line_date) >= Y.start && dtDay_(l.line_date) <= Y.end; }).forEach(function (l) { books = Ledger.r2(books + dtNum_(l.amount)); });
  return { year: Y.name, years: dtFaYears_(user), rows: rows, total: tot, books: books, company: dtCompanyNow_().legal_name || '' };
}
function apiFaTaxOpening_(p, user) {
  var b = Store.get('mdm.it_block', p.blockId), Y = dtFaYear_(p), n = Ledger.r2(dtNum_(p.opening)); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (!(n >= 0)) throw new DtError('invalid', 'invalid', [{ field: 'opening', message: 'Enter zero or more' }]);
  Tx.run('it_block_opening', user, function (tx) {
    var o = Store.find('fin.it_block_year', function (y) { return y.it_block_id === b.id && y.fiscal_year === Y.name; })[0];
    if (o) tx.update('fin.it_block_year', o.id, { opening: n }); else tx.insert('fin.it_block_year', { it_block_id: b.id, fiscal_year: Y.name, opening: n });
  });
  return apiFaTax_({ year: Y.name }, user);
}

/* ---------------------------------------------------------------- classes and blocks */
function apiFaClassSave_(p, user) {
  var old = p.id ? Store.get('mdm.asset_class', p.id) : null, errs = [], name = String(p.name || '').trim(), method = p.method, life = Math.round(dtNum_(p.life)), res = dtNum_(p.residualPct);
  if (p.id && (!old || old.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (Store.find('mdm.asset_class', function (c) { return c.company_id === user.companyId && c.id !== p.id && String(c.name).toLowerCase() === name.toLowerCase(); }).length) errs.push({ field: 'name', message: 'This class is already here' });
  if (['slm', 'wdv', 'no_dep'].indexOf(method) < 0) errs.push({ field: 'method', message: 'Pick the method' });
  var al = p.assetLedgerId ? Store.get('mdm.ledger', p.assetLedgerId) : null, dl = p.accLedgerId ? Store.get('mdm.ledger', p.accLedgerId) : null, byG = dtLedgerGroupsById_(user), okL = function (l) { return l && l.company_id === user.companyId && (byG[l.ledger_group_id] || {}).nature === 'asset'; };
  if (!okL(al)) errs.push({ field: 'assetLedgerId', message: 'Pick the ledger' });
  if (method !== 'no_dep') { if (!okL(dl) || (al && dl.id === al.id)) errs.push({ field: 'accLedgerId', message: 'Pick the ledger' }); if (!(life > 0 && life <= 1200)) errs.push({ field: 'life', message: 'Enter the useful life in months' }); if (!(res >= 0 && res < 100)) errs.push({ field: 'residualPct', message: 'Between 0 and 100' }); }
  if (old && !errs.length && (old.asset_ledger_id !== al.id || (old.accum_ledger_id || '') !== (dl ? dl.id : '')) && dtFaAssets_(user, function (a) { return a.asset_class_id === old.id && a.status !== 'cancelled'; }).length) errs.push({ field: 'assetLedgerId', message: 'Assets are already on these ledgers' });
  dtFaErr_(errs);
  var row = { name: name, asset_ledger_id: al.id, accum_ledger_id: method === 'no_dep' ? (old ? old.accum_ledger_id : '') : dl.id, method: method, life_months: method === 'no_dep' ? '' : life, residual_pct: method === 'no_dep' ? '' : res, it_block_id: p.blockId || '', status: p.status === 'stopped' ? 'stopped' : 'active' };
  Tx.run('asset_class', user, function (tx) { if (old) tx.update('mdm.asset_class', old.id, row, p.version); else tx.insert('mdm.asset_class', row); });
  return apiFaGet_({}, user);
}
function apiFaBlockSave_(p, user) {
  var old = p.id ? Store.get('mdm.it_block', p.id) : null, errs = [], name = String(p.name || '').trim(), rate = dtNum_(p.rate);
  if (p.id && (!old || old.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!name) errs.push({ field: 'name', message: 'msg.required' }); if (!(rate >= 0 && rate <= 100)) errs.push({ field: 'rate', message: 'Between 0 and 100' }); dtFaErr_(errs);
  var row = { name: name, rate: rate, status: p.status === 'stopped' ? 'stopped' : 'active' };
  Tx.run('it_block', user, function (tx) { if (old) tx.update('mdm.it_block', old.id, row, p.version); else tx.insert('mdm.it_block', row); });
  return apiFaGet_({}, user);
}

/* ---------------------------------------------------------------- checks */
function dtFaCheckOut_(c) {
  var n = { waiting: 0, found: 0, missing: 0 }; Store.find('fin.asset_check_line', function (l) { return l.asset_check_id === c.id; }).forEach(function (l) { n[l.result]++; });
  return { id: c.id, version: c.version, title: c.title, on: dtYmd_(c.started_on), cls: c.asset_class_id ? dtFaClass_(c.asset_class_id).name : '', place: c.place || '', status: c.status, counts: n };
}
function apiFaCheckStart_(p, user) {
  var title = String(p.title || '').trim(), place = String(p.place || '').trim().toLowerCase(); if (!title) throw new DtError('invalid', 'invalid', [{ field: 'title', message: 'msg.required' }]);
  var list = dtFaAssets_(user, function (a) { return a.status === 'in_use' && (!p.classId || a.asset_class_id === p.classId) && (!place || String(a.place || '').toLowerCase() === place); });
  if (!list.length) throw new DtError('invalid', 'No asset fits');
  var id = '';
  Tx.run('asset_check', user, function (tx) {
    var c = tx.insert('fin.asset_check', { title: title, started_on: dtDay_(), asset_class_id: p.classId || '', place: String(p.place || '').trim(), status: 'open' }); id = c.id;
    list.forEach(function (a) { tx.insert('fin.asset_check_line', { asset_check_id: c.id, asset_id: a.id, result: 'waiting' }); });
  });
  return apiFaCheck_({ id: id }, user);
}
function dtFaCheckMine_(user, id) { var c = Store.get('fin.asset_check', id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return c; }
function apiFaCheck_(p, user) {
  var c = dtFaCheckMine_(user, p.id), o = dtFaCheckOut_(c), names = dtNames_();
  o.lines = Store.find('fin.asset_check_line', function (l) { return l.asset_check_id === c.id; }).map(function (l) { var a = Store.get('mdm.asset', l.asset_id) || {}; return { id: l.id, version: l.version, assetId: a.id, no: a.asset_no, name: a.name, serial: a.serial_no || '', place: a.place || '', result: l.result, condition: l.condition || '', placeSeen: l.place_seen || '', note: l.note || '', by: names[l.checked_by] || '' }; })
    .sort(function (a, b) { return String(a.place).localeCompare(String(b.place)) || String(a.no).localeCompare(String(b.no)); });
  o.canMark = c.status === 'open' && user.can('fin.asset_check_line.edit'); o.canClose = c.status === 'open' && user.can('fin.asset_check.edit');
  return o;
}
/** fa.checkMark {checkId, assetId, result, condition, place, note}. */
function apiFaCheckMark_(p, user) {
  var c = dtFaCheckMine_(user, p.checkId); if (c.status !== 'open') throw new DtError('invalid', 'This check is closed');
  var l = Store.find('fin.asset_check_line', function (x) { return x.asset_check_id === c.id && x.asset_id === p.assetId; })[0]; if (!l) throw new DtError('invalid', 'This asset is not in the check');
  if (['waiting', 'found', 'missing'].indexOf(p.result) < 0) throw new DtError('invalid', 'invalid', [{ field: 'result', message: 'Found or not found' }]);
  if (p.condition && ['good', 'needs_repair', 'unusable'].indexOf(p.condition) < 0) throw new DtError('invalid', 'invalid', [{ field: 'condition', message: 'Pick the condition' }]);
  Tx.run('asset_check_mark', user, function (tx) { tx.update('fin.asset_check_line', l.id, { result: p.result, condition: p.result === 'found' ? p.condition || l.condition || 'good' : '', place_seen: String(p.place || '').trim(), note: String(p.note || '').trim(), checked_by: user.id, checked_at: new Date() }); });
  return apiFaCheck_({ id: c.id }, user);
}
/** fa.checkClose {id, version, cancel?}: waiting = not found; found assets get their date, and the place they were seen in. */
function apiFaCheckClose_(p, user) {
  var c = dtFaCheckMine_(user, p.id), missing = [];
  Tx.run('asset_check_close', user, function (tx) {
    if (c.status !== 'open') throw new DtError('invalid', 'This check is closed');
    if (p.cancel) { tx.update('fin.asset_check', c.id, { status: 'cancelled', closed_at: new Date(), closed_by: user.id }, p.version); return; }
    Store.find('fin.asset_check_line', function (l) { return l.asset_check_id === c.id; }).forEach(function (l) {
      var a = Store.get('mdm.asset', l.asset_id) || {};
      if (l.result === 'found') {
        var ch = { verified_on: dtDay_() };
        if (l.place_seen && a.status === 'in_use' && l.place_seen !== a.place) { ch.place = l.place_seen; tx.insert('fin.asset_txn', { asset_id: a.id, kind: 'transfer', txn_date: dtDay_(), amount: 0, detail: JSON.stringify({ from: { place: a.place || '' }, to: { place: l.place_seen } }), reason: 'Asset check: ' + c.title, raised_by: user.id, posted_by: user.id, posted_at: new Date(), status: 'posted' }); }
        tx.update('mdm.asset', a.id, ch);
      } else { if (l.result === 'waiting') tx.update('fin.asset_check_line', l.id, { result: 'missing', checked_by: user.id, checked_at: new Date() }); missing.push(dtFaName_(a)); }
    });
    tx.update('fin.asset_check', c.id, { status: 'closed', closed_at: new Date(), closed_by: user.id }, p.version);
    tx.log('fin.asset_check', c.id, 'commit', missing.length ? 'Not found: ' + missing.join(', ').slice(0, 400) : 'All found');
    if (missing.length) dtUsersWith_(user, 'mdm.asset.post').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Asset check ' + c.title + ': ' + missing.length + ' not found', 'fixedAssets'); });
  });
  return apiFaGet_({}, user);
}
