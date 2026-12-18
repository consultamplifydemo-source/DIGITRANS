// Reports 8 (ported from the Purchase & Stores app's pass 8, Dec 2026). node tests/sim/reports8.js runs the parts, each in a process of its own
// (the part is passed as REPORTS8_PART: the simulator reads argv).
//  award  (its own data): Amplify's rule (12 Dec 2026): with rfq.sealed = yes an RFQ is awarded, or an order made from one of its quotes,
//         before the day after its reply-by date only by someone at L1 or L2; L3, L4 (and no level) wait for the day, even when they typed
//         every quote in. rfq.get and rfq.evaluate say why (awardWhy), so the page greys Award; with rfq.sealed = no the rule does not apply.
//  month  (month6.js data) and stock (stock7.js data): every register and stock report, run as the DigiTrans account:
//         - stock reports value each ledger row by its own value, so landed cost, freight and rate differences on goods held count
//           (13.01 valuation, 13.02 ageing by receipt and 13.06 movements = the balances); 13.03 and 13.09 as on an earlier day read the
//           batches held that day, not today's;
//         - every register lists the filters it takes (the page shows only those), with a Status filter from the dictionary's choices;
//           each filter narrows it; 10.10 and 10.19 take the vendor filter; a period with nothing in it is empty, not an error;
//         - 10.21 counts days from the first day-end count (not every day from the year 2000);
//         - the PDF shows statuses in the screen's words; no raw codes on the screen's rows; 10.24 Deposit by is a date;
//         - the MSME report on a day outside the financial years kept is empty instead of an error.
const path = require('path');
const PARTS = { award: null, month: 'month6.js', stock: 'stock7.js' };
const part = process.env.REPORTS8_PART;
if (!part) {
  const { spawnSync } = require('child_process'); let bad = 0;
  Object.keys(PARTS).forEach(k => {
    const r = spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { REPORTS8_PART: k }), encoding: 'utf8', maxBuffer: 1 << 28 });
    String(r.stdout || '').split('\n').filter(l => /^(PASS|FAIL) r8 |^r8 /.test(l)).forEach(l => console.log(l));
    if (r.status !== 0) { bad++; console.log('FAIL part ' + k + ' (exit ' + r.status + ')' + (r.stderr ? '  ' + String(r.stderr).slice(-600) : '')); }
  });
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED');
  process.exit(bad ? 1 : 0);
}

if (part === 'award') {
  const { signInAs, addUser, party } = require('./lib.js');
  let fails = 0;
  const check = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'PASS' : 'FAIL') + ' r8 award ' + name + (cond || extra === undefined ? '' : '  ' + String(JSON.stringify(extra)).slice(0, 500))); };
  const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
  const err = r => (r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ');
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const sup = addUser(dt, 'Ravi Admin', 'ravi8@demo.in', ['CLIENT_SUPER']);
  const smgr = addUser(dt, 'Mohan Stores Manager', 'mohan8@demo.in', ['STORE_MGR']);
  const pexec = addUser(dt, 'Priya Purchase', 'priya8@demo.in', ['PURCHASE_EXEC']);
  const prod = addUser(dt, 'Suresh Production', 'suresh8@demo.in', ['PROD_SUP']);
  const acct = addUser(dt, 'Biju Accounts', 'biju8@demo.in', ['ACCOUNTANT']);
  const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera8@demo.in', ['ACC_MGR']);
  const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
  const co = () => Store.all('mdm.company')[0];
  const lvl = t => Auth.user(t).level;
  check('levels: the Purchase executive is L3, the Stores manager L2, the Super admin L1', lvl(pexec) === 'L3' && lvl(smgr) === 'L2' && lvl(sup) === 'L1');
  check('quotes are sealed by default', Config.setting(co().id, 'rfq.sealed', 'yes') === 'yes');

  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, tax_code_id: g18, item_category_id: Store.all('mdm.item_category')[0].id }, dt), 'item').item;
  ok(api('items.verifyTax', { id: it.id, version: Store.get('mdm.item', it.id).version }, acct), 'v');
  const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
  const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847181101'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847181102'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847181103');
  const later = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const rfqFor = (who, quoter) => {
    const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
    let x = ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id, C.id], reply_by: later }, who), 'rfq');
    x = ok(api('rfq.issue', { id: x.id, version: x.version }, who), 'issue');
    [[A, 190], [B, 188], [C, 195]].forEach(([v, rate]) => ok(api('quotes.save', { requestId: req.id, rfqId: x.id, vendorPartyId: v.id, freight: 0, lines: [{ request_line_id: req.lines[0].id, rate }] }, quoter || who), 'q'));
    return ok(api('rfq.get', { id: x.id }, who), 'rg');
  };
  const low = x => x.quotes.filter(q => q.lowest)[0];
  const pastDate = id => { Store.apply('purchase.rfq', [], [{ id, row: Object.assign({}, Store.get('purchase.rfq', id), { reply_by: yesterday }) }]); Store.forget('purchase.rfq'); Store._memo = {}; };

  // 1. The Purchase executive (L3) typed every quote: she sees the figures (₹188 the lowest), but may not award before the day after the reply-by date
  let x = rfqFor(pexec);
  check('L3 who typed the quotes sees their figures (not sealed for her), Cochin Chemicals lowest at ₹188 × 100', x.quotes.length === 3 && x.quotes.every(q => !q.sealed) && low(x).vendor === 'Cochin Chemicals' && Math.abs(low(x).landed - 18800) < 0.01, x.quotes.map(q => [q.vendor, q.landed]));
  check('rfq.get says why Award is greyed for her', /L1 or L2/.test(x.awardWhy || ''), x.awardWhy);
  check('rfq.evaluate says the same', /L1 or L2/.test(ok(api('rfq.evaluate', { id: x.id }, pexec), 'ev').awardWhy || ''));
  let r = api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id }, pexec);
  check('an L3 award before the date is refused with the reason', !r.ok && /sealed until .*L1 or L2/.test(err(r)), err(r));
  r = api('po.save', { quoteId: low(x).id, track: 'rfq' }, pexec);
  check('an order from one of its quotes before the date is refused too', !r.ok && /L1 or L2/.test(err(r)), err(r));
  check('nothing was written: the RFQ is still open and no order exists', ['issued', 'evaluation'].indexOf(Store.get('purchase.rfq', x.id).status) >= 0 && !Store.find('purchase.purchase_order', o => o.track === 'rfq').length, Store.get('purchase.rfq', x.id).status);
  // the Super admin (L1) typed none of them: still sealed for him, so he may not award either (the 19.78 rule stands)
  r = api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id }, sup);
  check('L1 who typed none of the quotes: still sealed, refused', !r.ok && /sealed/.test(err(r)) && /sealed/.test(ok(api('rfq.get', { id: x.id }, sup), 'og').awardWhy || ''), err(r));
  pastDate(x.id);
  x = ok(api('rfq.get', { id: x.id }, pexec), 'rg after');
  check('after the date Award is live for L3', !x.awardWhy && !ok(api('rfq.evaluate', { id: x.id }, pexec), 'ev2').awardWhy, x.awardWhy);
  let aw = ok(api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id }, pexec), 'award L3');
  check('L3 awards after the date: a draft order on the RFQ track', Store.get('purchase.purchase_order', aw.poId).track === 'rfq' && Store.get('purchase.rfq', x.id).status === 'awarded');
  check('an awarded RFQ shows no award reason (nothing to grey)', !ok(api('rfq.get', { id: x.id }, pexec), 'ag').awardWhy);

  // 2. The Stores manager (L2) typed the quotes: may award early
  x = rfqFor(smgr);
  check('L2 who typed the quotes: no award reason before the date', !x.awardWhy, x.awardWhy);
  aw = ok(api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id }, smgr), 'award L2');
  check('L2 awards before the reply-by date', Store.get('purchase.rfq', x.id).status === 'awarded' && Store.get('purchase.purchase_order', aw.poId).status === 'draft');
  check('the award is logged', Store.find('wf.audit_log', a => a.record_id === x.id && a.action === 'award').length === 1);

  // 3. The Purchase executive typed the quotes; the L2 manager may not make the order from one still sealed for him
  x = rfqFor(pexec);
  r = api('po.save', { quoteId: low(x).id, track: 'rfq' }, smgr);
  check('an L2 may not make an order from a quote still sealed for him (typed by someone else)', !r.ok && /sealed/.test(err(r)), err(r));

  // 4. rfq.sealed = no: the rule does not apply; the L3 who typed the quotes awards early
  setS('rfq.sealed', 'no');
  x = ok(api('rfq.get', { id: x.id }, pexec), 'rg no');
  check('quotes not sealed: no award reason for L3', !x.awardWhy, x.awardWhy);
  aw = ok(api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id }, pexec), 'award unsealed');
  check('quotes not sealed: L3 awards before the date', Store.get('purchase.rfq', x.id).status === 'awarded');
  setS('rfq.sealed', 'yes');

  // 5. A rate contract from an award follows the same rule
  x = rfqFor(pexec);
  r = api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id, as: 'rate_contract' }, pexec);
  check('an early award as a rate contract below L2 is refused too', !r.ok && /L1 or L2/.test(err(r)) && !Store.all('purchase.vendor_contract').length, err(r));

  // 6. Help says it in three languages, and the page greys the button by awardWhy
  const topic = HELP_TOPICS.filter(t => t.id === 'rfq')[0];
  const en = topic.ifs.filter(i => /Award is grey before the reply-by date/.test(i[0]))[0];
  check('Help: the RFQ topic has the what-if, naming the greyed control', en && /L1 or L2/.test(en[1]) && JSON.stringify(en[2]).indexOf('rfqView:action.award') >= 0);
  const hi = HELP_TR_HI_.topics.rfq.ifs, ml = HELP_TR_ML_.topics.rfq.ifs, at = topic.ifs.indexOf(en);
  check('Help in Hindi and Malayalam keep step with the English (same number of what-ifs, the new one in its place)', hi.length === topic.ifs.length && ml.length === topic.ifs.length && /L1/.test(hi[at][1]) && /L1/.test(ml[at][1]));
  const ui = Store.all('cfg.ui_text').filter(t => t.key === 'app.award_early')[0] || {};
  check('the caption app.award_early is in the dictionary in three languages', !!(ui.en && ui.hi && ui.ml), ui);
  const page = require('fs').readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  check('the page greys Award on both screens by awardWhy and shows the note', (page.match(/x\.awardWhy \? ' disabled'/g) || []).length === 1 && /d\.awardWhy \? ' disabled title=/.test(page) && (page.match(/T\('app\.award_early'/g) || []).length >= 4);
  console.log('r8 award: ' + fails + ' faults');
  process.exit(fails ? 1 : 0);
}

process.on('beforeExit', () => {
  if (process.__r8) return; process.__r8 = true;
  if (process.exitCode) { console.log('r8 ' + part + ': the data set itself failed'); process.exit(1); }
  console.error = () => {};
  let fails = 0;
  const check = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'PASS' : 'FAIL') + ' r8 ' + part + ' ' + name + (cond || extra === undefined ? '' : '  ' + String(JSON.stringify(extra)).slice(0, 700))); };
  const r2 = n => Math.round(n * 100) / 100, near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.015;
  const company = () => Store.all('mdm.company')[0];
  const setPin = u => { Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, Store.get('mdm.user', u.id), { pin_hash: dtHashSecret_('222333', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false, status: 'active' }) }]); Store.forget('mdm.user'); Store._memo = {}; };
  const tokenOf = u => { setPin(u); const r = api('auth.signIn', { login: u.login, secret: '222333' }); if (!r.ok) throw new Error('sign in ' + u.login + ' ' + JSON.stringify(r)); return r.data.token; };
  const dtUser = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0];
  const tok = tokenOf(dtUser);
  const today = dtYmd_(dtDay_()), from = '2000-01-01', to = today;
  const errOf = r => (r.errors || []).map(e => e.code + ':' + e.message).join('|');
  const run = (id, extra) => api('registers.run', Object.assign({ id, from, to }, extra || {}), tok);
  const live = t => Store.find(t, x => !x.deleted_at);

  // ---------------- figures (the DigiTrans account: every register)
  const R = {}; REGISTERS_.forEach(d => { const a = run(d[1], d[1] === 'movements' ? {} : {}); R[d[1]] = a.ok ? a.data : null; });
  check('every register runs over the whole period', REGISTERS_.every(d => R[d[1]] || d[1] === 'movements' || /^14\./.test(d[0])), REGISTERS_.filter(d => !R[d[1]] && d[1] !== 'movements' && !/^14\./.test(d[0])).map(d => d[0] + ' ' + errOf(run(d[1]))));
  const sum = (rows, k) => r2(rows.reduce((s, x) => s + (Number(x[k]) || 0), 0));
  const colTot = (r, k) => (r.columns.filter(c => c.k === k)[0] || {}).total;
  const bals = live('purchase.stock_balance').filter(b => Math.abs(Number(b.on_hand)) > 1e-9), stockValue = sum(bals, 'value');
  const lcHeld = live('purchase.stock_ledger').filter(l => !Number(l.qty_in) && !Number(l.qty_out) && Number(l.value));
  check('the data has value moved onto goods held with no quantity (landed cost, freight or a rate difference): ' + lcHeld.length + ' rows', part !== 'stock' || lcHeld.length > 0);
  check('13.01 stock value = the balances (₹' + stockValue + ')', near(colTot(R.valuation, 'value'), stockValue), [colTot(R.valuation, 'value'), stockValue]);
  const qtyBy = {}, valBy = {}; bals.forEach(b => { qtyBy[b.item_id] = (qtyBy[b.item_id] || 0) + Number(b.on_hand); valBy[b.item_id] = r2((valBy[b.item_id] || 0) + Number(b.value)); });
  const items = dtItemsById_();
  check('13.01 quantity and value per item = the balances', Object.keys(qtyBy).every(k => { const row = R.valuation.rows.filter(x => x.item === items[k].name)[0]; return row && Math.abs(row.qty - qtyBy[k]) < 1e-6 && near(row.value, valBy[k]); }),
    Object.keys(qtyBy).map(k => { const row = R.valuation.rows.filter(x => x.item === items[k].name)[0] || {}; return [items[k].name, row.value, valBy[k]]; }).filter(x => !near(x[1], x[2])));
  check('13.08 place-wise = the balances', near(colTot(R.places, 'value'), stockValue), colTot(R.places, 'value'));
  const lotBals = bals.filter(b => b.lot_id);
  check('13.03 ageing by expiry today = the batches held', near(colTot(R.expiry_ageing, 'value'), sum(lotBals, 'value')), [colTot(R.expiry_ageing, 'value'), sum(lotBals, 'value')]);
  check('13.02 ageing by receipt = the stock value, each row split into its bands', near(colTot(R.ageing, 'value'), stockValue) && R.ageing.rows.every(x => near(x.b0 + x.b1 + x.b2 + x.b3 + x.b4, x.value)), [colTot(R.ageing, 'value'), stockValue]);
  const movBad = [];
  Object.keys(qtyBy).forEach(k => { const m = run('movements', { item: k }); if (!m.ok) { movBad.push(k + ' ' + errOf(m)); return; } const last = m.data.rows.slice(-1)[0]; if (!last || Math.abs(last.balance - qtyBy[k]) > 1e-6 || !near(colTot(m.data, 'value'), valBy[k])) movBad.push(items[k].name + ' ' + (last && last.balance) + ' / ' + qtyBy[k] + ', ₹' + colTot(m.data, 'value') + ' / ' + valBy[k]); });
  check('13.06 each item\'s movement history ends on what is held, its values add up to the value held', !movBad.length, movBad);
  const sd = api('stores.dashboard', {}, tok).data;
  check('the stores dashboard\'s stock value = 13.01', sd && near(sd.kpi.stockValue, colTot(R.valuation, 'value')), sd && [sd.kpi.stockValue, colTot(R.valuation, 'value')]);

  // the reports on a day before anything happened: empty, not an error
  const old = [['msme.report', { asOn: '2000-01-31' }, d => !d.rows.length], ['registers.run', { id: 'valuation', to: '2000-01-31' }, d => !d.rows.length],
    ['registers.run', { id: 'expiry_ageing', to: '2000-01-31' }, d => !d.rows.length], ['registers.run', { id: 'near_expiry', to: '2000-01-31' }, d => !d.rows.length],
    ['registers.run', { id: 'count_compliance', from: '2000-01-01', to: '2000-01-31' }, d => !d.rows.length]].map(([a, x, ok]) => { const r = api(a, x, tok); return r.ok && ok(r.data) ? '' : a + ' ' + (x.id || '') + ' ' + (r.ok ? JSON.stringify(r.data).slice(0, 160) : errOf(r)); }).filter(Boolean);
  check('on a day before anything happened the MSME report, 13.01, 13.03, 13.09 and 10.21 are empty, not errors', !old.length, old);
  // 13.03 and 13.09 on an earlier day: the batches held that day (from the ledger), not today's
  const lotDays = live('purchase.stock_ledger').filter(l => l.lot_id).map(l => dtYmd_(dtDay_(l.movement_date))).sort();
  if (lotDays.length) {
    const before = dtYmd_(dtAddDays_(dtDay_(lotDays[0]), -1)), e = run('expiry_ageing', { to: before }), n = run('near_expiry', { to: before, days: 100000 });
    check('13.03 and 13.09 the day before the first batch came in are empty (' + before + ')', e.ok && !e.data.rows.length && n.ok && !n.data.rows.length, [e.ok ? e.data.rows.length : errOf(e), n.ok ? n.data.rows.length : errOf(n)]);
  }
  // 10.21 counts days from the first day-end count
  const counts = live('purchase.stock_count');
  if (R.count_compliance) {
    const first = counts.length ? counts.map(c => dtDay_(c.count_date)).sort((a, b) => a - b)[0] : null, want = first ? Math.round((dtDay_() - first) / 864e5) + 1 : 0;
    check('10.21 lists the days from the first day-end count (' + want + ' days), not every day since 2000', R.count_compliance.rows.length === want, [R.count_compliance.rows.length, want]);
  }

  // ---------------- filters
  const vendorKey = r => ['vendor', 'worker', 'transporter', 'party', 'entity', 'customer'].filter(k => r.columns.some(c => c.k === k))[0];
  const partyByName = n => Store.find('mdm.party', p => p.name === n)[0];
  const fBad = [], noFilter = [];
  REGISTERS_.forEach(d => {
    const r = R[d[1]], fl = d[5];
    if (!fl) { noFilter.push(d[0]); return; }
    if (!r) return;
    const has = k => fl.indexOf(k) >= 0;
    if (has('from') || has('to')) { const e = run(d[1], { from: '2000-01-01', to: '2000-01-31' }); if (!e.ok) fBad.push(d[0] + ' empty period: ' + errOf(e)); else if (e.data.rows.length) fBad.push(d[0] + ' empty period gave ' + e.data.rows.length + ' rows'); }
    const vk = vendorKey(r);
    if (has('vendor')) {
      if (!vk) { const v0 = Store.find('mdm.vendor', () => true)[0], a = v0 && run(d[1], { vendor: v0.party_id }); if (a && (!a.ok || a.data.rows.length > r.rows.length)) fBad.push(d[0] + ' vendor filter ' + (a.ok ? '' : errOf(a))); }
      else { const names = [...new Set(r.rows.map(x => x[vk]).filter(Boolean))]; names.slice(0, 2).forEach(n => { const p = partyByName(n); if (!p) return; const a = run(d[1], { vendor: p.id }), want = r.rows.filter(x => x[vk] === n).length; if (!a.ok || a.data.rows.length !== want || a.data.rows.some(x => x[vk] !== n)) fBad.push(d[0] + ' vendor ' + n + ': ' + (a.ok ? a.data.rows.length : errOf(a)) + ' / ' + want); }); }
    } else if (vk && r.rows.length && d[0] < '13') { const names = [...new Set(r.rows.map(x => x[vk]).filter(Boolean))]; if (names.length > 1) fBad.push(d[0] + ' lists several parties but offers no party filter'); }
    if (has('status')) {
      if (!r.columns.some(c => c.k === 'status')) fBad.push(d[0] + ' status filter without a status column');
      [...new Set(r.rows.map(x => x.status))].slice(0, 2).forEach(s => { const a = run(d[1], { status: s }), want = r.rows.filter(x => x.status === s).length; if (!a.ok || a.data.rows.length !== want) fBad.push(d[0] + ' status ' + s + ': ' + (a.ok ? a.data.rows.length : errOf(a)) + ' / ' + want); });
    }
    if (has('dept')) { [...new Set(Store.all('purchase.purchase_request').map(x => x.department_code))].slice(0, 2).forEach(dc => { const a = run(d[1], { dept: dc }); if (!a.ok || a.data.rows.some(x => String(x.dept).indexOf(dc) !== 0)) fBad.push(d[0] + ' dept ' + dc); }); }
  });
  check('every register says which filters it takes (the page shows only those)', !noFilter.length, noFilter);
  check('filters narrow each register; a period with nothing gives an empty report', !fBad.length, fBad);
  const fnSrc = id => String((REGISTER_FN_[id] || STOCK_REG_FN_[id] || RND_REG_FN_[id] || '').toString());
  const unlisted = REGISTERS_.filter(d => d[5]).map(d => ['vendor', 'dept', 'status'].filter(k => new RegExp('f\\.' + k + '\\b').test(fnSrc(d[1])) && d[5].indexOf(k) < 0).map(k => d[0] + ' ' + k)).reduce((a, b) => a.concat(b), []);
  check('no register applies a vendor, department or status filter it does not list', !unlisted.length, unlisted);
  const listed = REGISTERS_.filter(d => d[5]).map(d => ['vendor', 'dept', 'status'].filter(k => d[5].indexOf(k) >= 0 && !new RegExp('f\\.' + k + '\\b').test(fnSrc(d[1]))).map(k => d[0] + ' ' + k)).reduce((a, b) => a.concat(b), []);
  check('no register lists a vendor, department or status filter it ignores', !listed.length, listed);
  const L = api('registers.list', {}, tok).data;
  check('registers.list carries each register\'s filters, and the statuses for those with a status filter', L.registers.every(x => Array.isArray(x.filters)) && L.registers.filter(x => x.filters.indexOf('status') >= 0).every(x => Array.isArray(x.statuses) && x.statuses.length),
    L.registers.filter(x => !Array.isArray(x.filters) || (x.filters.indexOf('status') >= 0 && !(x.statuses || []).length)).map(x => x.no));
  const page = require('fs').readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  check('the page draws Party, Department and Status only when the register lists them', /if \(has\('vendor'\)\)/.test(page) && /if \(has\('dept'\)\)/.test(page) && /if \(has\('status'\)\)/.test(page) && /status: g\('rf_st'\)/.test(page) && !/if \(!fl\) return/.test(page));

  // ---------------- words: no raw codes on the screen's rows; the PDF in the screen's words; 10.24 Deposit by a date
  const ui = {}; Store.all('cfg.ui_text').forEach(x => { ui[x.key] = x.en; });
  const ACR = { llp: 'LLP', nbfc: 'NBFC', sez: 'SEZ', opc: 'OPC', upi: 'UPI', gst: 'GST', msme: 'MSME', tds: 'TDS', neft: 'NEFT', rtgs: 'RTGS', huf: 'HUF', it: 'IT', hsn: 'HSN', sac: 'SAC' };
  const opt = c => ui['opt.' + c] || String(c).split('_').map((w, i) => ACR[w] || (i ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');   // as the page
  const isCode = v => typeof v === 'string' && (/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(v) || (/^[a-z]+$/.test(v) && !!ui['opt.' + v]) || /^[a-z]+\.[a-z_]+$/.test(v));
  const codeBad = [];
  REGISTERS_.forEach(d => { const r = R[d[1]]; if (!r) return; r.rows.forEach(x => r.columns.forEach(c => { const v = x[c.k]; if (c.kind === 'text' && isCode(v)) codeBad.push(d[0] + '.' + c.k + '=' + v); })); });
  check('no raw code in a text column of any register (audit trail tables, departments, freight TDS, check events, relations)', !codeBad.length, [...new Set(codeBad)].slice(0, 20));
  if (R.tds) { const t = R.tds.columns.filter(c => c.k === 'deposit')[0]; check('10.24 Deposit by is a date', t && t.kind === 'date' && R.tds.rows.every(x => /^\d{4}-\d\d-\d\d$/.test(x.deposit)), t); }
  const pdfReal = global.dtPdfBlob_; let model = null; global.dtPdfBlob_ = m => { model = m; return { getBytes: () => [] }; };
  const pdfBad = [];
  REGISTERS_.forEach(d => {
    const r = R[d[1]]; if (!r || !r.rows.length || d[1] === 'movements') return;
    model = null; const pa = api('registers.pdf', { id: d[1], from, to }, tok);
    if (!pa.ok || !model) { pdfBad.push(d[0] + ' PDF ' + errOf(pa)); return; }
    if (model.rows.length !== Math.min(r.rows.length, 2000)) pdfBad.push(d[0] + ' PDF rows ' + model.rows.length + ' / ' + r.rows.length);
    r.columns.forEach((c, j) => model.rows.forEach((row, i) => { const v = row[j]; if (isCode(v)) pdfBad.push(d[0] + '.' + c.k + ' PDF raw code ' + v); if (c.kind === 'status' && v !== '' && v !== opt(r.rows[i][c.k])) pdfBad.push(d[0] + '.' + c.k + ' PDF says ' + v + ', the screen ' + opt(r.rows[i][c.k])); }));
  });
  global.dtPdfBlob_ = pdfReal;
  check('the PDF carries the screen\'s rows, statuses in the screen\'s words, no raw codes', !pdfBad.length, [...new Set(pdfBad)].slice(0, 20));
  console.log('r8 ' + part + ': ' + fails + ' faults');
  process.exit(fails ? 1 : 0);
});
require(path.join(__dirname, PARTS[part]));
