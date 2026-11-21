// Drop 9.4: stock counts. A full count of a store and the places inside it (blind, frozen), counting with goods found, a
// recount, closing into a stock adjustment (posted at once within the limit, or waiting for approval and coming back when
// rejected), a cycle count without a freeze, a spot check that freezes only its item, the ABC classes and the cycle plan.
// Figures worked by hand.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || r.message || r.error || '';
const code = r => ((r.errors || [])[0] || {}).code || r.error;
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const co = () => Store.all('mdm.company')[0];
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), co(), ''); };
const bal = (item, loc, lot) => Store.find('purchase.stock_balance', b => b.item_id === item.id && b.location_id === loc && (lot === undefined || (b.lot_id || '') === lot)).reduce((s, b) => s + Number(b.on_hand), 0);
const jsum = (c, side) => { const led = Store.find('mdm.ledger', l => l.code === c)[0]; return Store.find('fin.journal_line', l => l.ledger_id === led.id).reduce((s, l) => s + Number(l[side] || 0), 0); };
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
const put = (from, to, item, qty) => api('putaway.save', { from_location_id: from, lines: [{ item_id: item.id, to_location_id: to, qty }] }, store);
const move = (from, to, item, qty) => api('transfers.save', { kind: 'in_branch', from_location_id: from, to_location_id: to, lines: [{ item_id: item.id, qty }] }, store);
let r, d, c;

// ================= 0. set-up
check('dictionary dd-1.25: count and count lines; item ABC class, usage value and last counted; the adjustment knows its count',
  Number(DT.DD_VERSION) >= 1.25 && !!Config.table('purchase.physical_count') && !!Config.table('purchase.physical_count_line') &&
  ['abc_class', 'abc_value', 'last_counted_on'].every(x => Config.table('mdm.item').cols.some(y => y.n === x)) && Config.table('purchase.inventory_adjustment').cols.some(y => y.n === 'physical_count_id'));
check('number series CNT and the settings: blind, full counts freeze, recount above 5 %, ABC 80 / 95, every 30 / 90 / 180 days, 20 a day',
  Store.find('mdm.number_series', n => n.document_type === 'physical_count' && /^CNT\//.test(n.pattern)).length === 1 &&
  ['count.blind=yes', 'count.freeze_full=yes', 'count.recount_above_pct=5', 'count.abc_a_pct=80', 'count.abc_b_pct=95', 'count.days_a=30', 'count.days_b=90', 'count.days_c=180', 'count.cycle_per_day=20']
    .every(kv => Config.setting(co().id, kv.split('=')[0]) === kv.split('=')[1]));
check('rights: the storekeeper starts and counts but does not check; the store manager and owner check; Accounts does not count',
  userOf(store).can('purchase.physical_count.create') && userOf(store).can('purchase.physical_count.edit') && !userOf(store).can('purchase.physical_count.review') &&
  userOf(smgr).can('purchase.physical_count.review') && userOf(owner).can('purchase.physical_count.review') && !userOf(acct).can('purchase.physical_count.create'));
check('the Stock counts tile for the store, not for Accounts', tiles(store).includes('counts') && tiles(smgr).includes('counts') && !tiles(acct).includes('counts'));

const main = dtMainStore_(userOf(smgr));
const area = ok(api('locations.save', { name: 'Area A', code: 'A', kind: 'area', parent_id: main }, smgr), 'area').saved;
const b1 = ok(api('locations.save', { name: 'Bin 1', code: 'A-B1', kind: 'bin', parent_id: area }, smgr), 'b1').saved;
const b2 = ok(api('locations.save', { name: 'Bin 2', code: 'A-B2', kind: 'bin', parent_id: area }, smgr), 'b2').saved;
const yard = ok(api('locations.save', { name: 'Yard store', code: 'Y', kind: 'store' }, smgr), 'yard').saved;
const gst18 = ok(api('items.get', {}, dt), 'ig').taxes.find(t => t.rate === 18).id;
const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: gst18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
const bolt = mk({ name: 'Bolt', rate: 15 }), nut = mk({ name: 'Nut', rate: 3 }), washer = mk({ name: 'Washer', rate: 2 }), resin = mk({ name: 'Resin', rate: 80, tracking: 'batch' });
ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 10 }, dt), 'ob');
ok(api('items.opening', { id: nut.id, qty: 300, unit_cost: 2 }, dt), 'on');
ok(api('items.opening', { id: washer.id, qty: 50, unit_cost: 1 }, dt), 'ow');
ok(api('items.opening', { id: resin.id, qty: 50, unit_cost: 50, batches: [{ batch_no: 'R-1', qty: 30 }, { batch_no: 'R-2', qty: 20 }] }, dt), 'or');
const R1 = Store.find('purchase.stock_lot', l => l.lot_no === 'R-1')[0], R2 = Store.find('purchase.stock_lot', l => l.lot_no === 'R-2')[0];
ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: bolt.id, to_location_id: b1, qty: 60 }, { item_id: bolt.id, to_location_id: b2, qty: 40 }] }, store), 'put');
ok(move(main, yard, nut, 10), 'to yard');
setS('stock.adjust_approval_above', '1000');

// ================= 1. a full count: blind and frozen
r = api('counts.start', { kind: 'full_count', location_id: main }, acct);
check('Accounts cannot start a count', !r.ok && code(r) === 'no_access', code(r));
r = api('counts.start', { kind: 'cycle_count', location_id: main }, store);
check('a cycle count needs its items', !r.ok && /Pick the items/.test(err(r)), err(r));
c = ok(api('counts.start', { kind: 'full_count', location_id: main }, store), 'start');
check('a full count of the main store: one line per item, place and batch held there and inside it (6), the store first, then the bins',
  c.status === 'counting' && /^CNT\//.test(c.no) && c.lines.length === 6 && c.lines.slice(0, 4).every(l => l.placeId === main) && c.lines[4].placeId === b1 && c.lines[5].placeId === b2 &&
  c.lines.filter(l => l.itemId === resin.id).map(l => l.batch).join() === 'R-1,R-2', c.lines.map(l => l.item + '@' + l.place + ' ' + l.batch));
check('the yard store is not part of it; blind and frozen by the settings', !c.lines.some(l => l.placeId === yard) && c.blind && c.freeze);
check('blind: the storekeeper does not see the book quantity', c.hideBook === true && c.lines.every(l => l.book === undefined && l.diff === undefined));
d = ok(api('counts.get', { id: c.id }, smgr), 'get mgr');
check('the store manager does', d.hideBook === false && d.lines.find(l => l.itemId === nut.id).book === 290);
r = put(main, b1, nut, 5);
check('frozen: goods do not move out of the store being counted', !r.ok && /being counted \(CNT\//.test(err(r)), err(r));
r = move(yard, b1, nut, 5);
check('nor into it', !r.ok && /Bin 1 is being counted/.test(err(r)), err(r));
d = ok(api('adjust.save', { note: 'Rats in the yard', lines: [{ item_id: nut.id, location_id: yard, direction: 'out', qty: 1, reason: 'damaged' }] }, store), 'yard adj');
check('a place outside the count moves as usual', d.status === 'posted' && bal(nut, yard) === 9);
r = api('counts.start', { kind: 'cycle_count', location_id: area, item_ids: [bolt.id] }, store);
check('a second count of the same goods in the same places is refused while one is open', !r.ok && /is still open for the same goods/.test(err(r)), err(r));

const L = id => c.lines.find(l => l.id === id), lineOf = (item, loc, lot) => c.lines.find(l => l.itemId === item.id && l.placeId === loc && (lot === undefined || l.batch === lot));
r = api('counts.save', { id: c.id, lines: [{ id: lineOf(nut, main).id, qty: -1 }] }, store);
check('a count cannot be below 0', !r.ok && /enter the quantity counted/.test(err(r)), err(r));
c = ok(api('counts.save', { id: c.id, lines: [{ id: lineOf(nut, main).id, qty: 295 }, { id: lineOf(washer, main).id, qty: 50 }, { id: lineOf(resin, main, 'R-1').id, qty: 30 }] }, store), 'save1');
check('counts are saved as they go: 3 counted, 3 left, still nothing shown of the book', c.left === 3 && c.lines.filter(l => l.status === 'counted').length === 3 && c.lines.every(l => l.book === undefined));
r = api('counts.submit', { id: c.id, version: c.version }, store);
check('it cannot be sent with lines not counted', !r.ok && /3 lines are not counted yet/.test(err(r)), err(r));
r = api('counts.save', { id: c.id, add: [{ item_id: nut.id, location_id: main, qty: 3 }] }, store);
check('goods found that are on the list already are entered on their line', !r.ok && /on the list already/.test(err(r)), err(r));
r = api('counts.save', { id: c.id, add: [{ item_id: washer.id, location_id: yard, qty: 3 }] }, store);
check('goods found must be in a place of this count', !r.ok && /pick a place in this count/.test(err(r)), err(r));
c = ok(api('counts.save', { id: c.id, lines: [{ id: lineOf(resin, main, 'R-2').id, qty: 18 }, { id: lineOf(bolt, b1).id, qty: 60 }, { id: lineOf(bolt, b2).id, qty: 41 }],
  add: [{ item_id: washer.id, location_id: b1, qty: 5, note: 'In the bolt bin' }] }, store), 'save2');
check('goods found are added as a line of their own (7 lines, none left)', c.lines.length === 7 && c.left === 0 && c.lines[6].found && c.lines[6].placeId === b1);
c = ok(api('counts.submit', { id: c.id, version: c.version }, store), 'submit');
check('sent for checking; the store manager is told', c.status === 'in_review' && notes(smgr, /Stock count CNT\/.* is ready to check/).length === 1);
check('sending lifts the freeze: 5 nuts go into Bin 2', put(main, b2, nut, 5).ok && bal(nut, main) === 285);
d = ok(api('counts.get', { id: c.id }, smgr), 'review');
const dd = (item, loc, lot) => d.lines.find(l => l.itemId === item.id && l.placeId === loc && (lot === undefined || l.batch === lot));
check('the differences against the book when counted: nuts +5, R-2 −2, Bin 2 bolts +1, washers found +5; R-1, washers in the store, Bin 1 bolts none',
  dd(nut, main).diff === 5 && dd(resin, main, 'R-2').diff === -2 && dd(bolt, b2).diff === 1 && dd(washer, b1).diff === 5 && dd(resin, main, 'R-1').diff === 0 && dd(washer, main).diff === 0 && dd(bolt, b1).diff === 0,
  d.lines.map(l => l.item + ' ' + l.diff));
check('flagged above 5 %: R-2 (10 %) and the washers found (none in the book); nuts (1.7 %) and bolts (2.5 %) not',
  d.flagged === 2 && dd(resin, main, 'R-2').flag && dd(washer, b1).flag && !dd(nut, main).flag && !dd(bolt, b2).flag);
check('the reviewer sees the value: R-2 −2 × ₹50 = −₹100; nuts +5 × ₹2 = ₹10', dd(resin, main, 'R-2').value === -100 && dd(nut, main).value === 10, [dd(resin, main, 'R-2').value, dd(nut, main).value]);

// recount
r = api('counts.recount', { id: c.id, version: d.version, line_ids: [dd(resin, main, 'R-2').id] }, store);
check('the storekeeper cannot ask for a recount', !r.ok && code(r) === 'no_access');
d = ok(api('counts.recount', { id: c.id, version: d.version, line_ids: [dd(resin, main, 'R-2').id], note: 'Look behind the drums' }, smgr), 'recount');
check('a recount sends that line back: counting again, the first count kept', d.status === 'counting' && dd(resin, main, 'R-2').status === 'recount' && dd(resin, main, 'R-2').first === 18);
c = ok(api('counts.get', { id: c.id }, store), 'store sees');
check('the counter sees the line to count again without the first count; the storekeeper is told', lineOf(resin, main, 'R-2').status === 'recount' && lineOf(resin, main, 'R-2').counted === '' &&
  lineOf(resin, main, 'R-2').first === undefined && notes(store, /count 1 lines again/).length === 1);
check('the freeze is back while it is counted', !put(main, b1, resin, 1).ok);
c = ok(api('counts.save', { id: c.id, lines: [{ id: lineOf(resin, main, 'R-2').id, qty: 19 }] }, store), 'recounted');
c = ok(api('counts.submit', { id: c.id, version: c.version }, store), 'submit2');
d = ok(api('counts.get', { id: c.id }, smgr), 'review2');
check('after the recount R-2 is 1 short (5 %, not flagged)', dd(resin, main, 'R-2').diff === -1 && dd(resin, main, 'R-2').first === 18 && !dd(resin, main, 'R-2').flag && d.flagged === 1);

// close
r = api('counts.close', { id: c.id, version: d.version }, smgr);
check('closing with differences needs a note', !r.ok && /Say what you found/.test(err(r)), err(r));
r = api('counts.close', { id: c.id, version: d.version, note: 'Year-end count' }, store);
check('the storekeeper cannot close it', !r.ok && code(r) === 'no_access');
const w5220 = jsum('5220', 'debit'), c4930 = jsum('4930', 'credit');
d = ok(api('counts.close', { id: c.id, version: d.version, note: 'Year-end count' }, smgr), 'close');
const adj = Store.get('purchase.inventory_adjustment', d.adjustment.id);
const al = Store.find('purchase.inventory_adjustment_line', l => l.inventory_adjustment_id === adj.id);
check('within the limit (₹1,000) the differences post at once as one adjustment linked to the count (reason: counting mistake)',
  d.status === 'closed' && adj.status === 'posted' && adj.physical_count_id === c.id && al.length === 4 && al.every(l => l.reason === 'count_correction') && /Stock count CNT\/.*Year-end count/.test(adj.note), adj);
check('stock now: nuts 285 + 5 = 290 in the store; R-2 19; Bin 2 bolts 41; washers 5 in Bin 1; R-1 and Bin 1 bolts unchanged',
  bal(nut, main) === 290 && bal(resin, main, R2.id) === 19 && bal(resin, main, R1.id) === 30 && bal(bolt, b2) === 41 && bal(washer, b1) === 5 && bal(bolt, b1) === 60);
check('books: short ₹50 (Dr stock written off), over ₹10 + ₹10 + ₹5 = ₹25 (Cr stock found)', d.loss === 50 && d.gain === 25 && jsum('5220', 'debit') - w5220 === 50 && jsum('4930', 'credit') - c4930 === 25, [d.loss, d.gain]);
check('every item counted carries today as its last count', [bolt, nut, washer, resin].every(i => dtYmd_(Store.get('mdm.item', i.id).last_counted_on) === day(0)));
const cl = Store.find('purchase.physical_count_line', l => l.physical_count_id === c.id && l.item_id === resin.id && l.lot_id === R2.id)[0];
check('the line keeps its difference and value', Number(cl.variance_qty) === -1 && Number(cl.variance_value) === -50 && Number(cl.unit_cost) === 50);

// ================= 2. a cycle count, the adjustment waiting for approval, rejected and approved
setS('stock.adjust_approval_above', '0');
c = ok(api('counts.start', { kind: 'cycle_count', location_id: area, item_ids: [bolt.id] }, store), 'cycle');
check('a cycle count of the bolts in Area A: two lines, not frozen (only full counts freeze by the setting)', c.lines.length === 2 && !c.freeze && c.lines.every(l => l.itemId === bolt.id));
check('not frozen: bolts may move meanwhile', move(b1, b2, bolt, 2).ok && bal(bolt, b1) === 58);
c = ok(api('counts.save', { id: c.id, lines: [{ id: c.lines[0].id, qty: 57 }, { id: c.lines[1].id, qty: 43 }] }, store), 'cy save');
c = ok(api('counts.submit', { id: c.id, version: c.version }, store), 'cy submit');
d = ok(api('counts.get', { id: c.id }, smgr), 'cy get');
check('the book is taken when each line is counted: Bin 1 58 counted 57 (−1), Bin 2 43 counted 43', d.lines[0].book === 58 && d.lines[0].diff === -1 && d.lines[1].diff === 0);
d = ok(api('counts.close', { id: c.id, version: d.version, note: 'One bolt missing' }, smgr), 'cy close');
check('above the limit the adjustment waits: the count is "adjustment waiting", nothing moved', d.status === 'adjusting' && d.adjustment.status === 'pending' && bal(bolt, b1) === 58 && d.loss === 10, d);
const step = () => { const rq = Store.find('wf.approval_request', x => x.source_id === d.adjustment.id && ['submitted', 'in_review'].indexOf(x.status) >= 0)[0]; return rq && Store.find('wf.approval_step', s => s.approval_request_id === rq.id && !s.decision)[0]; };
check('the store manager who closed it is not the approver', !ok(api('approvals.list', {}, smgr), 'al').some(x => x.kind === 'stock_adjustment'));
let st = step(), apTok = [owner, dt, sup].find(t => ok(api('approvals.list', {}, t), 'al').some(x => x.stepId === st.id));
let wv = ok(api('approvals.list', {}, apTok), 'al').find(x => x.stepId === st.id);
ok(api('approvals.decide', { stepId: wv.stepId, version: wv.version, decision: 'reject', comment: 'Count it once more' }, apTok), 'reject');
d = ok(api('counts.get', { id: c.id }, smgr), 'back');
check('rejected: the count is back being checked, no adjustment, and the store manager is told', d.status === 'in_review' && !d.adjustment && notes(smgr, /adjustment was rejected; the count is back with you/).length === 1);
d = ok(api('counts.close', { id: c.id, version: d.version, note: 'One bolt missing, checked again' }, smgr), 'close again');
st = step(); apTok = [owner, dt, sup].find(t => ok(api('approvals.list', {}, t), 'al').some(x => x.stepId === st.id));
wv = ok(api('approvals.list', {}, apTok), 'al').find(x => x.stepId === st.id);
ok(api('approvals.decide', { stepId: wv.stepId, version: wv.version, decision: 'approve', comment: 'Fine' }, apTok), 'approve');
d = ok(api('counts.get', { id: c.id }, smgr), 'approved');
check('approved: the bolt goes out of Bin 1 (57) and the count closes with ₹10 short', d.status === 'closed' && d.adjustment.status === 'posted' && bal(bolt, b1) === 57 && d.loss === 10 && d.gain === 0, d);

// ================= 3. a spot check freezes only its item; cancelling
setS('stock.adjust_approval_above', '1000');
c = ok(api('counts.start', { kind: 'spot_check', location_id: main, item_ids: [washer.id], freeze: true, blind: false }, store), 'spot');
check('a spot check of washers in the store (and Bin 1 where some were found), frozen and not blind by choice', c.lines.length === 2 && c.freeze && !c.blind && c.hideBook === false && c.lines[0].book === 50);
check('only the washers are frozen: nuts still move, washers do not', put(main, b1, nut, 1).ok && !put(main, b2, washer, 1).ok);
r = api('counts.save', { id: c.id, add: [{ item_id: nut.id, location_id: main, qty: 1 }] }, store);
check('goods found of an item not in a spot check are refused', !r.ok && /is not in this count/.test(err(r)), err(r));
r = api('counts.cancel', { id: c.id, version: c.version }, store);
check('cancelling needs a reason', !r.ok && /Say why/.test(err(r)), err(r));
c = ok(api('counts.cancel', { id: c.id, version: c.version, reason: 'Started by mistake' }, store), 'cancel');
check('cancelled by the person who started it: the washers move again; stock unchanged', c.status === 'cancelled' && put(main, b2, washer, 1).ok && bal(washer, main) === 49);
r = api('counts.save', { id: c.id, lines: [{ id: c.lines[0].id, qty: 1 }] }, store);
check('a cancelled count takes no more counts', !r.ok && /takes no more counts/.test(err(r)), err(r));

// ================= 4. ABC and the cycle plan
Tx.run('test_usage', userOf(smgr), tx => Stock.move(tx, userOf(smgr), [
  { movement_type: 'issue_internal', date: new Date(), item_id: bolt.id, location_id: area, qty_out: 30, source_table: 'test', source_id: Utilities.getUuid() },
  { movement_type: 'issue_internal', date: new Date(), item_id: nut.id, location_id: main, qty_out: 100, source_table: 'test', source_id: Utilities.getUuid() },
  { movement_type: 'issue_internal', date: new Date(), item_id: washer.id, location_id: main, qty_out: 40, source_table: 'test', source_id: Utilities.getUuid() }]));
r = api('counts.abc', {}, store);
check('only a reviewer works out the classes', !r.ok && code(r) === 'no_access');
d = ok(api('counts.abc', { location_id: main }, smgr), 'abc');
const cls = i => Store.get('mdm.item', i.id).abc_class;
check('usage this year: bolts ₹300 and nuts ₹200 make the first 80 % (A), washers ₹40 up to 95 % (B), resin unused (C)',
  cls(bolt) === 'A' && cls(nut) === 'A' && cls(washer) === 'B' && cls(resin) === 'C' && Number(Store.get('mdm.item', bolt.id).abc_value) === 300 && d.changed === 4, [cls(bolt), cls(nut), cls(washer), cls(resin), d.changed]);
check('working them out again changes nothing', ok(api('counts.abc', { location_id: main }, smgr), 'abc2').changed === 0);
check('everything was counted today, so nothing is due', d.rows.length === 4 && d.rows.every(x => !x.due) && d.today.length === 0, d.rows);
Tx.run('test_last', userOf(smgr), tx => { tx.update('mdm.item', bolt.id, { last_counted_on: dtDay_(day(-31)) }); tx.update('mdm.item', washer.id, { last_counted_on: dtDay_(day(-60)) }); tx.update('mdm.item', nut.id, { last_counted_on: '' }); tx.update('mdm.item', resin.id, { last_counted_on: dtDay_(day(-200)) }); });
setS('count.cycle_per_day', '2');
d = ok(api('counts.plan', { location_id: main }, store), 'plan');
const pr = i => d.rows.find(x => x.id === i.id);
check('due: nuts (A, never counted), bolts (A, 31 days, 1 overdue), resin (C, 200 days, 20 overdue); washers (B, 60 of 90 days) not',
  pr(nut).due && pr(nut).last === '' && pr(bolt).due && pr(bolt).overdue === 1 && pr(resin).due && pr(resin).overdue === 20 && !pr(washer).due && pr(washer).overdue === -30, d.rows);
check('A first: today\'s two are the nuts and the bolts', d.rows.slice(0, 3).map(x => x.name).join() === 'Nut,Bolt,Resin' && d.today.join() === [nut.id, bolt.id].join(), d.rows.map(x => x.name));
c = ok(api('counts.start', { kind: 'cycle_count', location_id: main, item_ids: d.today, from_plan: true }, store), 'from plan');
check('today\'s cycle count from the plan: nuts in the store, Bin 1 and Bin 2; bolts in both bins', c.scope === 'Cycle plan' && c.lines.length === 5 && c.lines.every(l => l.itemId === nut.id || l.itemId === bolt.id), c.lines.map(l => l.item + '@' + l.place));
check('the plan now shows them as in an open count', ok(api('counts.plan', { location_id: main }, store), 'plan2').rows.filter(x => x.open).length === 2);
check('the nightly step works out the classes only on the 1st', /not today|ABC/.test(dtPcNightly_(Jobs.sysUser())));
ok(api('counts.cancel', { id: c.id, version: c.version, reason: 'Done tomorrow' }, smgr), 'cancel2');
const L2 = ok(api('counts.list', {}, store), 'list');
check('the list: 4 counts, newest first, with kind, status and place', L2.rows.length === 4 && L2.rows[0].kind === 'cycle_count' && L2.rows[0].status === 'cancelled' && L2.rows[3].status === 'closed' && L2.places.some(p => p.id === main));

// ================= 5. set-up again; books
setupAll();
check('setupAll again adds no second setting or series', Store.find('cfg.settings', s => s.key === 'count.blind').length === 1 && Store.find('mdm.number_series', n => n.document_type === 'physical_count').length === 1);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, stock and edit log agree', ic.issues === 0, ic); }
done();
