// Pass 8, part 2: every report of the app over pass 6's and pass 7's data. `node tests/sim/pass8r.js` runs both (each in its own process);
// `node tests/sim/pass8r.js pass6.js` one of them.
//  1. Who: every job role switched on and one person of every role (all but DT_SUPER), plus the people of the data set. registers.list
//     lists exactly the registers whose right the person holds; each register runs for those people and is refused (no_access) for the
//     rest, its PDF too; the dashboards and the app's other reports (stores, purchase at a glance, ageing, statements, MSME, scores,
//     stock alerts) answer for those with the right and are refused otherwise.
//  2. Figures: each register against the records and the screens (orders, receipts, bills, TDS, debit notes, charges, freight, the payment
//     queue, bills on hold, stock value = balances by item, place, batch and ageing, a movement history's last balance = on hand, the stores
//     dashboard, purchase at a glance, ageing = open items); every money column's total = its rows.
//  3. Filters: the page shows only the filters a register uses (its filter list); each narrows it (vendor, a day, item, place, category,
//     status, department), and a period with nothing in it gives an empty report, not an error.
//  4. Downloads: the page's own Excel builder (SheetJS, XLSX_LIB), its CSV and the server's PDF carry the same rows and totals, numbers as
//     numbers, dates as dates, statuses in words, no raw codes.
const path = require('path'), fs = require('fs'), vm = require('vm');
const T = process.argv[2];
if (!T) {
  const cp = require('child_process'); let bad = 0;
  ['pass6.js', 'pass7.js'].forEach(t => { const r = cp.spawnSync(process.execPath, [__filename, t], { stdio: 'inherit', env: process.env }); if (r.status !== 0) bad++; });
  console.log(bad ? 'PASS 8 REPORTS: ' + bad + ' DATA SET(S) FAILED' : 'PASS 8 REPORTS PASSED');
  process.exit(bad ? 1 : 0);
}
const XLSX_LIB = process.env.XLSX_LIB || path.join(__dirname, '../../../../xlsxlib/node_modules/xlsx');
const XLSX = fs.existsSync(XLSX_LIB) ? require(XLSX_LIB) : null;
process.on('beforeExit', () => {
  if (process.__p8) return; process.__p8 = true;
  if (process.exitCode) { console.log('the data set itself failed'); return; }
  console.error = () => {};
  const raw = global.apiRaw || global.api;
  let fails = 0, passes = 0;
  const tag = T.replace('.js', '');
  const check = (name, cond, extra) => { if (cond) passes++; else fails++; if (!cond || process.env.VERBOSE) console.log((cond ? 'PASS' : 'FAIL') + ' p8 ' + tag + ' ' + name + (cond || extra === undefined ? '' : '  ' + String(JSON.stringify(extra)).slice(0, 700))); };
  const r2 = n => Math.round(n * 100) / 100, near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.015;
  const company = () => Store.all('mdm.company')[0];
  const setPin = (u, pin) => { Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, Store.get('mdm.user', u.id), { pin_hash: dtHashSecret_(pin, u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false, status: 'active' }) }]); Store._memo = {}; };
  const tokenOf = u => { setPin(u, '222333'); const r = raw('auth.signIn', { login: u.login, secret: '222333' }); if (!r.ok) throw new Error('sign in ' + u.login + ' ' + JSON.stringify(r)); return r.data.token; };
  const dtUser = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0];
  const tok = tokenOf(dtUser), sys = Auth.context(dtUser, company(), '');
  const today = dtYmd_(dtDay_()), from = '2000-01-01', to = today;
  const errOf = r => (r.errors || []).map(e => e.code + ':' + e.message).join('|');
  const run = (id, extra, t) => raw('registers.run', Object.assign({ id, from, to }, extra || {}), t || tok);
  const defOf = id => REGISTERS_.filter(d => d[1] === id)[0];

  // ---------------- 1. who sees what
  const jobs = Store.all('mdm.role').filter(r => r.kind === 'job' && !dtRoleOn_(r)).map(r => ({ code: r.code, on: true }));
  if (jobs.length) { const j = raw('jobroles.apply', { changes: jobs, reason: 'Pass 8: every role' }, tok); if (!j.ok) throw new Error('job roles ' + JSON.stringify(j)); }
  const people = [];
  Store.all('mdm.role').filter(r => r.code !== 'DT_SUPER').forEach(role => {
    const login = 'p8.' + role.code.toLowerCase();
    let u = Store.find('mdm.user', x => x.login === login)[0];
    if (!u) Tx.run('p8_user', sys, tx => { u = tx.insert('mdm.user', { login, display_name: 'P8 ' + role.name, user_kind: 'employee', auth_method: 'pin', mfa_enabled: false, ui_language: 'en', default_branch_id: sys.branchId, failed_attempts: 0, is_protected: false, status: 'active', must_change_secret: false });
      tx.insert('mdm.user_role', { user_id: u.id, role_id: role.id, company_id: company().id, branch_id: '', valid_from: new Date(Date.now() - 864e5) }); });
    people.push({ who: role.code, u: Store.get('mdm.user', u.id) });
  });
  Store.find('mdm.user', u => !dtBool_(u.is_protected) && !/^p8\./.test(u.login) && u.status === 'active').forEach(u => people.push({ who: u.login, u }));
  const allowedReg = (def, c) => def[4] ? c.can(def[4]) : def[1] === 'audit' ? c.can('wf.audit_log.view') : c.can('purchase.registers.view');
  const otherReports = [
    ['stores.dashboard', {}, c => c.can('purchase.stock_balance.report')],
    ['stores.report', {}, c => c.can('purchase.stock_balance.report')],
    ['po.dashboard', {}, c => c.can('purchase.purchase_order.view')],
    ['statements.ageing', {}, c => c.can('fin.open_item.view') && dtSides_(c).payable],
    ['statements.parties', {}, c => c.can('fin.open_item.view')],
    ['msme.report', {}, c => c.can('fin.open_item.view') && dtSides_(c).payable],
    ['msme.form1', {}, c => c.can('fin.open_item.view') && dtSides_(c).payable],
    ['scores.list', {}, c => c.can('purchase.vendor_score.view')],
    ['stock.alerts', {}, c => c.can('purchase.purchase_request.issue') || c.can('purchase.purchase_order.create')]
  ];
  let gateBad = [], runs = 0, seenSome = 0;
  people.forEach(p => {
    const t = tokenOf(p.u), c = Auth.context(Store.get('mdm.user', p.u.id), company(), '');
    const want = REGISTERS_.filter(d => allowedReg(d, c)).map(d => d[0]);
    const l = raw('registers.list', {}, t);
    if (l.ok) { const got = l.data.registers.map(r => r.no); if (got.join() !== want.join()) gateBad.push(p.who + ' list ' + got.join() + ' / ' + want.join()); if (got.length) seenSome++; }
    else if (want.length || !/no_access/.test(errOf(l))) gateBad.push(p.who + ' list refused ' + errOf(l));
    REGISTERS_.forEach(d => {
      const a = run(d[1], {}, t), may = want.indexOf(d[0]) >= 0; runs++;
      if (may && !(a.ok && Array.isArray(a.data.rows))) gateBad.push(p.who + ' ' + d[0] + ' failed ' + errOf(a));
      if (!may && (a.ok || !/no_access/.test(errOf(a)))) gateBad.push(p.who + ' ' + d[0] + ' not refused');
      if (!may) { const pdf = raw('registers.pdf', { id: d[1], from, to }, t); if (pdf.ok || !/no_access/.test(errOf(pdf))) gateBad.push(p.who + ' ' + d[0] + ' PDF not refused'); }
    });
    otherReports.forEach(([act, args, rule]) => {
      const a = raw(act, args, t), may = rule(c);
      if (may && !a.ok) gateBad.push(p.who + ' ' + act + ' failed ' + errOf(a));
      if (!may && (a.ok || !/no_access/.test(errOf(a)))) gateBad.push(p.who + ' ' + act + ' not refused');
    });
  });
  check('every role (' + people.length + ' people, ' + runs + ' register runs): the list is the registers of their rights, each runs for them and is refused (and its PDF) for the rest; the dashboards and reports likewise', !gateBad.length, gateBad.slice(0, 12));
  check('most people see some reports', seenSome >= 10, seenSome);

  // ---------------- 2. figures (the DigiTrans account: every register)
  const R = {}; REGISTERS_.forEach(d => { const a = run(d[1]); R[d[1]] = a.ok ? a.data : null; });
  check('every register runs over the whole period for the DigiTrans account', REGISTERS_.every(d => R[d[1]]), REGISTERS_.filter(d => !R[d[1]]).map(d => d[0]));
  const sum = (rows, k) => r2(rows.reduce((s, x) => s + (Number(x[k]) || 0), 0));
  const colTot = (r, k) => (r.columns.filter(c => c.k === k)[0] || {}).total;
  const totBad = [];
  REGISTERS_.forEach(d => { const r = R[d[1]]; if (!r) return; r.columns.forEach(c => { if (c.kind === 'money' && !near(c.total, sum(r.rows, c.k))) totBad.push(d[0] + '.' + c.k); if (c.kind !== 'money' && c.total != null) totBad.push(d[0] + '.' + c.k + ' total on a non-money column'); }); if (r.count !== r.rows.length) totBad.push(d[0] + ' count'); });
  check('every money column is totalled and the total is its rows', !totBad.length, totBad);
  const pos = Store.all('purchase.purchase_order');
  check('10.01 lists every order, its value the order\'s total (' + pos.length + ' orders)', R.po.rows.length === pos.length && near(colTot(R.po, 'total'), sum(pos, 'total_value')), [R.po.rows.length, colTot(R.po, 'total'), sum(pos, 'total_value')]);
  const spendPo = pos.filter(o => ['approved', 'part_received', 'received', 'closed'].indexOf(o.status) >= 0);
  check('10.10 vendor spend = approved and later orders with GST, and before GST', near(colTot(R.vendor_spend, 'value'), sum(spendPo, 'total_value')) && near(colTot(R.vendor_spend, 'taxable'), sum(spendPo, 'taxable_value')), [colTot(R.vendor_spend, 'value'), sum(spendPo, 'total_value')]);
  const spendLines = Store.find('purchase.po_line', l => spendPo.some(o => o.id === l.purchase_order_id));
  check('10.09 category spend = the lines of those orders before GST', near(colTot(R.category_spend, 'value'), r2(spendLines.reduce((s, l) => s + Number(l.qty) * Number(l.net_rate), 0))), colTot(R.category_spend, 'value'));
  const grnL = Store.all('purchase.grn_line');
  check('10.03 one row per receipt line, accepted value = accepted × unit cost', R.grn.rows.length === grnL.length && near(colTot(R.grn, 'value'), r2(grnL.reduce((s, l) => s + r2(Number(l.accepted_qty) * Number(l.unit_cost)), 0))), [R.grn.rows.length, grnL.length]);
  const posted = Store.find('purchase.supplier_bill', b => b.status === 'posted'), hold = Store.find('purchase.supplier_bill', b => b.status === 'on_hold');
  check('10.04 bills on hold are the bills held (' + hold.length + ')', R.unmatched.rows.filter(x => x.kind === 'Bill on hold').length === hold.length);
  const tdsSrc = posted.filter(b => Number(b.tds_amount) > 0).concat(Store.find('purchase.landed_cost', x => x.status === 'posted' && Number(x.tds_amount) > 0));
  check('10.24 TDS = the TDS kept on posted bills and charges', near(colTot(R.tds, 'amount'), sum(tdsSrc, 'tds_amount')) && R.tds.rows.length === tdsSrc.length, [colTot(R.tds, 'amount'), sum(tdsSrc, 'tds_amount')]);
  const tdsLed = Store.find('mdm.ledger', l => l.id === Config.setting(company().id, 'ledger.tds_payable', ''))[0];
  if (tdsLed) { const jl = Store.find('fin.journal_line', l => l.ledger_id === tdsLed.id); check('10.24 TDS = what the TDS payable ledger holds', near(colTot(R.tds, 'amount'), r2(jl.reduce((s, l) => s + Number(l.credit) - Number(l.debit), 0))), colTot(R.tds, 'amount')); }
  const dns = Store.all('purchase.debit_note');
  check('10.25 every debit note, total = their totals', R.debit_notes.rows.length === dns.length && near(colTot(R.debit_notes, 'total'), sum(dns, 'total_value')));
  const lcs = Store.all('purchase.landed_cost');
  check('10.26 every charge, to stock + to expense = the charge for posted ones', R.landed.rows.length === lcs.length && near(colTot(R.landed, 'amount'), sum(lcs, 'amount')));
  const fps = Store.all('purchase.freight_payment');
  check('10.28 every freight payment, freight = their amounts', R.freight.rows.length === fps.length && near(colTot(R.freight, 'amount'), sum(fps, 'amount')));
  const q = raw('payments.queue', {}, tok);
  if (q.ok) check('10.12 the payment queue report = the payment queue screen', R.queue.rows.length === q.data.rows.length && near(colTot(R.queue, 'balance'), sum(q.data.rows, 'balance')), [R.queue.rows.length, q.data.rows.length]);
  const inBills = R.input_gst.rows.filter(x => /^Supplier bill/.test(x.doc));
  check('10.30 a supplier bill appears once at most, only posted ones', inBills.length <= posted.length && new Set(inBills.map(x => x.doc)).size === inBills.length);
  check('10.30 eligible + reverse charge + blocked = IGST + CGST + SGST + cess on each row', R.input_gst.rows.every(x => near(x.eligible + x.eligibleRcm + x.blocked, x.igst + x.cgst + x.sgst + x.cess)));
  const qps = Store.find('purchase.quick_purchase', x => !x.deleted_at);
  check('10.29 every quick purchase, amount = theirs', R.quick.rows.length === qps.length && near(colTot(R.quick, 'amount'), sum(qps, 'amount')));
  // stock
  const bals = Store.find('purchase.stock_balance', b => Math.abs(Number(b.on_hand)) > 1e-9), stockValue = sum(bals, 'value');
  check('13.01 stock value = the balances (₹' + stockValue + ')', near(colTot(R.valuation, 'value'), stockValue), [colTot(R.valuation, 'value'), stockValue]);
  const qtyBy = {}; bals.forEach(b => { qtyBy[b.item_id] = (qtyBy[b.item_id] || 0) + Number(b.on_hand); });
  const items = dtItemsById_();
  check('13.01 quantity per item = the balances', Object.keys(qtyBy).every(k => { const row = R.valuation.rows.filter(x => x.item === items[k].name)[0]; return row && Math.abs(row.qty - qtyBy[k]) < 1e-6; }));
  check('13.08 place-wise = the balances, row for row', R.places.rows.length === bals.length && near(colTot(R.places, 'value'), stockValue));
  const lotBals = bals.filter(b => b.lot_id);
  check('13.07 batch-wise = the balances held in batches', R.batches.rows.length === lotBals.length && near(colTot(R.batches, 'value'), sum(lotBals, 'value')));
  check('13.03 ageing by expiry = the batches held', near(colTot(R.expiry_ageing, 'value'), sum(lotBals, 'value')), [colTot(R.expiry_ageing, 'value'), sum(lotBals, 'value')]);
  check('13.02 ageing by receipt = the stock value, each row split into its bands', near(colTot(R.ageing, 'value'), stockValue) && R.ageing.rows.every(x => near(x.b0 + x.b1 + x.b2 + x.b3 + x.b4, x.value)), colTot(R.ageing, 'value'));
  const movBad = [];
  Object.keys(qtyBy).forEach(k => { const m = run('movements', { item: k }); if (!m.ok) { movBad.push(k + ' ' + errOf(m)); return; } const last = m.data.rows.slice(-1)[0]; if (!last || Math.abs(last.balance - qtyBy[k]) > 1e-6) movBad.push(items[k].name + ' ' + (last && last.balance) + ' / ' + qtyBy[k]); });
  check('13.06 each item\'s movement history ends on what is held', !movBad.length, movBad);
  const sd = raw('stores.dashboard', {}, tok).data;
  check('the stores dashboard\'s stock value = 13.01', sd && near(sd.kpi.stockValue, colTot(R.valuation, 'value')), sd && sd.kpi.stockValue);
  const pd = raw('po.dashboard', {}, tok).data, fy = Ledger.year(sys, dtDay_()), fyS = dtYmd_(dtDay_(fy.start_date));
  check('purchase at a glance: the year\'s spend = posted bills before GST, bills on hold = the held bills', pd && near(pd.year, sum(posted.filter(b => dtYmd_(dtDay_(b.vendor_bill_date)) >= fyS), 'taxable_value')) && pd.onHold === hold.length && near(pd.onHoldValue, sum(hold, 'total_value')), pd && [pd.year, pd.onHold]);
  const ag = raw('statements.ageing', {}, tok).data, ois = Store.find('fin.open_item', x => x.side === 'payable' && x.status !== 'written_off' && x.party_id && Math.abs(Number(x.balance)) > 0.005);
  check('ageing = the open payable items (₹' + (ag && ag.totals.total) + ')', ag && near(ag.totals.total, sum(ois, 'balance')), [ag && ag.totals.total, sum(ois, 'balance')]);

  // the app's other reports on a day before anything happened: empty, not an error
  const old = [['statements.ageing', { asOn: '2000-01-31' }, d => !d.rows.length && !d.totals.total], ['msme.report', { asOn: '2000-01-31' }, d => !d.rows.length],
    ['stores.report', { date: '2000-01-31' }, d => !!d], ['registers.run', { id: 'valuation', to: '2000-01-31' }, d => !d.rows.length && colTot(d, 'value') === 0],
    ['registers.run', { id: 'expiry_ageing', to: '2000-01-31' }, d => !d.rows.length], ['registers.run', { id: 'near_expiry', to: '2000-01-31' }, d => !d.rows.length]].map(([a, x, ok]) => { const r = raw(a, x, tok); return r.ok && ok(r.data) ? '' : a + ' ' + (r.ok ? JSON.stringify(r.data).slice(0, 120) : errOf(r)); }).filter(Boolean);
  check('on a day before anything happened the ageing, MSME, stores report and stock reports are empty, not errors', !old.length, old);
  // ---------------- 3. filters
  const vendorKey = r => ['vendor', 'worker', 'transporter', 'party', 'entity'].filter(k => r.columns.some(c => c.k === k))[0];
  const partyByName = n => Store.find('mdm.party', p => p.name === n)[0];
  const fBad = [], noFilter = [];
  REGISTERS_.forEach(d => {
    const r = R[d[1]], fl = d[5];
    if (!fl) { noFilter.push(d[0]); return; }
    const has = k => fl.indexOf(k) >= 0;
    // a period with nothing in it: empty, not an error
    if (has('from') || has('to')) { const e = run(d[1], { from: '2000-01-01', to: '2000-01-31' }); if (!e.ok) fBad.push(d[0] + ' empty period: ' + errOf(e)); else if (e.data.rows.length) fBad.push(d[0] + ' empty period gave ' + e.data.rows.length + ' rows'); }
    // one day: the rows dated that day
    const dk = r && r.columns.filter(c => c.kind === 'date' || c.kind === 'datetime')[0];
    if (has('from') && has('to') && dk && r.rows.length) {
      const day = dtYmd_(dtDay_(r.rows[0][dk.k])), want = r.rows.filter(x => x[dk.k] && dtYmd_(dtDay_(x[dk.k])) === day).length, a = run(d[1], { from: day, to: day });
      if (!a.ok || a.data.rows.length !== want) fBad.push(d[0] + ' one day ' + day + ': ' + (a.ok ? a.data.rows.length : errOf(a)) + ' / ' + want);
    }
    const vk = r && vendorKey(r);
    if (has('vendor')) {
      if (!vk) { const v0 = Store.find('mdm.vendor', () => true)[0], a = v0 && run(d[1], { vendor: v0.party_id }); if (a && (!a.ok || a.data.rows.length > r.rows.length)) fBad.push(d[0] + ' vendor filter (summed by another key) ' + (a.ok ? '' : errOf(a))); }
      else { const names = [...new Set(r.rows.map(x => x[vk]).filter(Boolean))]; names.slice(0, 2).forEach(n => { const p = partyByName(n); if (!p) return; const a = run(d[1], { vendor: p.id }), want = r.rows.filter(x => x[vk] === n).length; if (!a.ok || a.data.rows.length !== want || a.data.rows.some(x => x[vk] !== n)) fBad.push(d[0] + ' vendor ' + n + ': ' + (a.ok ? a.data.rows.length : errOf(a)) + ' / ' + want); }); }
    } else if (vk && r.rows.length && d[0] < '13') { const names = [...new Set(r.rows.map(x => x[vk]).filter(Boolean))]; if (names.length > 1) fBad.push(d[0] + ' lists several vendors but offers no vendor filter'); }
    if (has('status')) {
      const sts = r.columns.some(c => c.k === 'status') ? [...new Set(r.rows.map(x => x.status))] : [];
      if (!r.columns.some(c => c.k === 'status')) fBad.push(d[0] + ' status filter without a status column');
      sts.slice(0, 2).forEach(s => { const a = run(d[1], { status: s }), want = r.rows.filter(x => x.status === s).length; if (!a.ok || a.data.rows.length !== want) fBad.push(d[0] + ' status ' + s + ': ' + (a.ok ? a.data.rows.length : errOf(a)) + ' / ' + want); });
    }
    if (has('dept')) { const deps = [...new Set(Store.all('purchase.purchase_request').map(x => x.department_code))]; deps.slice(0, 2).forEach(dc => { const a = run(d[1], { dept: dc }); if (!a.ok || a.data.rows.some(x => String(x.dept).indexOf(dc) !== 0)) fBad.push(d[0] + ' dept ' + dc); }); }
    if (has('item') && d[1] !== 'movements' && Object.keys(qtyBy).length) { const k = Object.keys(qtyBy)[0], a = run(d[1], { item: k }), ik = r.columns.some(c => c.k === 'item') ? 'item' : null; if (!a.ok || (ik && a.data.rows.some(x => x.item !== items[k].name))) fBad.push(d[0] + ' item ' + (a.ok ? '' : errOf(a))); }
    if (has('cat')) { const cats = [...new Set(Object.keys(qtyBy).map(k => items[k].item_category_id).filter(Boolean))]; cats.slice(0, 1).forEach(cid => { const a = run(d[1], { cat: cid }), ik = r.columns.some(c => c.k === 'item'); if (!a.ok || (ik && a.data.rows.some(x => { const it = Object.values(items).filter(i => i.name === x.item)[0]; return it && it.item_category_id !== cid && !Store.all('mdm.item_category').some(c => c.id === it.item_category_id && c.parent_id === cid); }))) fBad.push(d[0] + ' category'); }); }
  });
  check('every register says which filters it takes (the page shows only those)', !noFilter.length, noFilter);
  check('filters narrow each register; a period with nothing gives an empty report', !fBad.length, fBad);
  // place: value under a place = the balances in it and the places inside it
  const placeBad = [];
  [...new Set(bals.map(b => b.location_id))].slice(0, 4).forEach(loc => {
    const inside = new Set([loc].concat(Stock._inside(loc))), want = r2(bals.filter(b => inside.has(b.location_id)).reduce((s, b) => s + Number(b.value), 0));
    const v = run('valuation', { loc }), p = run('places', { loc });
    if (!v.ok || !near(colTot(v.data, 'value'), want) || !p.ok || !near(colTot(p.data, 'value'), want)) placeBad.push(loc + ' ' + want + ' / ' + (v.ok && colTot(v.data, 'value')) + ' / ' + (p.ok && colTot(p.data, 'value')));
  });
  check('a place filter: value in a place and its insides = the balances there', !placeBad.length, placeBad);
  // the list carries each register's filters and its statuses, so the page can draw them
  const L = raw('registers.list', {}, tok).data;
  check('registers.list carries each register\'s filters, and the statuses for those with a status filter', L.registers.every(x => Array.isArray(x.filters)) && L.registers.filter(x => x.filters.indexOf('status') >= 0).every(x => Array.isArray(x.statuses) && x.statuses.length), L.registers.filter(x => !Array.isArray(x.filters)).map(x => x.no));

  // ---------------- 4. downloads: the page's Excel and CSV, the server's PDF
  const ui = {}; Store.all('cfg.ui_text').forEach(x => { ui[x.key] = x.en; });
  const isCode = v => typeof v === 'string' && (/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(v) || (/^[a-z]+$/.test(v) && !!ui['opt.' + v]));
  const page = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'Index.html'), 'utf8');
  const fn = name => { const i = page.indexOf('function ' + name + '('); if (i < 0) throw new Error('no ' + name); let dd = 0; for (let k = page.indexOf('{', i); k < page.length; k++) { if (page[k] === '{') dd++; else if (page[k] === '}' && !--dd) return page.slice(i, k + 1); } };
  const box = { S: { ui: { text: ui } }, console, XLSX, out: null, csv: null, URL: { createObjectURL: () => '' }, Blob: function () {} };
  box.document = { createElement: () => ({ click() {}, remove() {} }), body: { appendChild() {} } };
  box.withXlsx = f => f();
  vm.createContext(box);
  vm.runInContext(/var ACRONYMS = [^\n]*/.exec(page)[0] + '\n' + ['T', 'sentence', 'opt', 'isoDay', 'xlsxCell', 'xlsxDownload', 'csvVal', 'csvExport', 'regFoot'].map(fn).join('\n') + '\nfunction csvDownload(name, head, rows) { out = { name: name, head: head, rows: rows }; }', box);
  if (XLSX) XLSX.writeFile = (wb, name) => { box.out = { name, wb: XLSX.read(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellNF: true }) }; };
  const pdfReal = global.dtPdfBlob_; let model = null;
  global.dtPdfBlob_ = m => { model = m; return { getBytes: () => [] }; };
  const dlBad = [], codeBad = [];
  REGISTERS_.forEach(d => {
    const r = d[1] === 'movements' ? run('movements', { item: Object.keys(qtyBy)[0] || '' }).data : R[d[1]]; if (!r) return;
    const data = { name: r.no + ' ' + r.title, cols: r.columns, rows: r.rows.map(x => r.columns.map(c => x[c.k])), foot: vm.runInContext('regFoot', box)(r) };
    // the screen's rows: statuses in words, no raw code in a text column
    r.rows.forEach(x => r.columns.forEach(c => { const v = x[c.k]; if (c.kind === 'text' && isCode(v)) codeBad.push(d[0] + '.' + c.k + '=' + v); if (c.kind === 'status' && v != null && v !== '' && isCode(vm.runInContext('opt', box)(v))) codeBad.push(d[0] + '.' + c.k + ' opt ' + v); }));
    if (XLSX) {
      vm.runInContext('xlsxDownload', box)(data.name, data.cols, data.rows, data.foot);
      const ws = box.out.wb.Sheets[box.out.wb.SheetNames[0]], rg = XLSX.utils.decode_range(ws['!ref']), n = rg.e.r;   // rows after the heading
      if (n !== r.rows.length + (data.foot ? 1 : 0)) dlBad.push(d[0] + ' Excel rows ' + n + ' / ' + r.rows.length);
      r.columns.forEach((c, j) => {
        if (ws[XLSX.utils.encode_cell({ r: 0, c: j })].v !== c.label) dlBad.push(d[0] + ' Excel heading ' + c.label);
        r.rows.forEach((x, i) => {
          const cell = ws[XLSX.utils.encode_cell({ r: i + 1, c: j })], v = x[c.k]; if (v == null || v === '') return;
          if (/^(money|num|pct)$/.test(c.kind) && (!cell || cell.t !== 'n' || Math.abs(cell.v - Number(v)) > 1e-9)) dlBad.push(d[0] + '.' + c.k + ' Excel not a number: ' + JSON.stringify(cell && cell.v));
          if ((c.kind === 'date' || c.kind === 'datetime') && (!cell || cell.t !== 'n' || !/dd-mm-yyyy/.test(cell.z || ''))) dlBad.push(d[0] + '.' + c.k + ' Excel not a date: ' + JSON.stringify(cell && cell.v));
          if (cell && typeof cell.v === 'string' && isCode(cell.v)) dlBad.push(d[0] + '.' + c.k + ' Excel raw code ' + cell.v);
        });
        if (c.kind === 'money') { const cell = ws[XLSX.utils.encode_cell({ r: n, c: j })]; if (!cell || cell.t !== 'n' || !near(cell.v, c.total)) dlBad.push(d[0] + '.' + c.k + ' Excel total ' + JSON.stringify(cell && cell.v) + ' / ' + c.total); }
      });
    }
    vm.runInContext('csvExport', box)(data);
    const cv = box.out && box.out.head ? box.out : null; box.out = null;
    if (!cv || cv.rows.length !== r.rows.length + (data.foot ? 1 : 0) || cv.head.join() !== r.columns.map(c => c.label).join()) dlBad.push(d[0] + ' CSV rows ' + (cv && cv.rows.length));
    else {
      r.columns.forEach((c, j) => { cv.rows.slice(0, r.rows.length).forEach(row => { const v = row[j]; if (isCode(v)) dlBad.push(d[0] + '.' + c.k + ' CSV raw code ' + v); if (c.kind === 'date' && v !== '' && !/^\d{4}-\d\d-\d\d$/.test(v)) dlBad.push(d[0] + '.' + c.k + ' CSV date ' + v); }); if (c.kind === 'money' && data.foot && !near(cv.rows[cv.rows.length - 1][j], c.total)) dlBad.push(d[0] + '.' + c.k + ' CSV total'); });
    }
    // the server's PDF: the same rows (up to 2,000) and totals, statuses in words, dates as dates
    model = null; const pa = raw('registers.pdf', { id: d[1], from, to, item: d[1] === 'movements' ? Object.keys(qtyBy)[0] || '' : '' }, tok);
    if (!pa.ok || !model) { dlBad.push(d[0] + ' PDF ' + errOf(pa)); return; }
    if (model.rows.length !== Math.min(r.rows.length, 2000)) dlBad.push(d[0] + ' PDF rows ' + model.rows.length + ' / ' + r.rows.length);
    const mt = r.columns.filter(c => c.kind === 'money'); if (model.totals.length !== mt.length || mt.some((c, i) => model.totals[i][0] !== c.label || !near(model.totals[i][1], c.total))) dlBad.push(d[0] + ' PDF totals ' + JSON.stringify(model.totals));
    r.columns.forEach((c, j) => model.rows.forEach(row => { const v = row[j]; if (isCode(v)) dlBad.push(d[0] + '.' + c.k + ' PDF raw code ' + v); if (c.kind === 'status' && v !== '' && v !== vm.runInContext('opt', box)(r.rows[model.rows.indexOf(row)][c.k])) dlBad.push(d[0] + '.' + c.k + ' PDF says ' + v + ', the screen ' + vm.runInContext('opt', box)(r.rows[model.rows.indexOf(row)][c.k])); }));
  });
  global.dtPdfBlob_ = pdfReal;
  check('no raw code on the screen\'s rows: text columns hold words, statuses have words', !codeBad.length, [...new Set(codeBad)].slice(0, 20));
  check(XLSX ? 'Excel (the page\'s own builder with SheetJS): the same rows and totals, numbers as numbers, dates as dates, no raw codes; CSV and PDF likewise' : 'CSV and PDF: the same rows and totals, no raw codes (Excel SKIPPED: set XLSX_LIB)', !dlBad.length, [...new Set(dlBad)].slice(0, 20));
  // an empty period downloads as an empty sheet with its heading, not an error
  const e = run('po', { from: '2000-01-01', to: '2000-01-31' });
  if (XLSX && e.ok) { vm.runInContext('xlsxDownload', box)('x', e.data.columns, [], vm.runInContext('regFoot', box)(e.data)); const ws = box.out.wb.Sheets[box.out.wb.SheetNames[0]]; check('an empty period gives a sheet with only its heading and a zero total', ws['A1'].v === e.data.columns[0].label && XLSX.utils.decode_range(ws['!ref']).e.r === 1); }
  console.log(fails ? fails + ' PASS 8 REPORT CHECKS FAILED (' + tag + ')' : 'PASS 8 REPORT CHECKS PASSED (' + tag + ', ' + passes + ' checks)');
  process.exitCode = fails ? 1 : 0;
});
require(path.join(__dirname, T));
