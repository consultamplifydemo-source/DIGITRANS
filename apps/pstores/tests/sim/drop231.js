// Drop 23.1: a repair names the asset that needs it. With fixed assets (module X2) on, an asset in use is picked from the register,
// or said in words when it is not in the register; with X2 off it is said in words. Other purposes carry no asset. The approver is
// told which asset, the approver and the reviewer see its other repairs of the last 90 days, the register 10.29 has a Repaired column
// and filter, and the fixed asset's page lists its repairs. The old column vehicle became asset_note (its values kept).
// Purchase & Stores app: no fixed asset register (module X2 is Accounts'), so the asset is always said in words; picking from the
// register and the asset's page are left out, and a fresh install has no vehicle column to rename. The repeats and the register
// are checked with assets said in words.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const said = r => JSON.stringify(r).slice(0, 400);
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const id = t => Auth.user(t).id;
const qrow = i => Store.get('purchase.quick_purchase', i);
const owner = addUser(dt, 'Thomas Owner', 'thomas231@demo.in', ['OWNER']);
const boss = addUser(dt, 'Sunil Sales Manager', 'sunil231@demo.in', ['SALES_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju231@demo.in', ['ACCOUNTANT']);
let n = 0; const staff = () => { n++; return addUser(dt, 'Staff ' + n, 'staff' + n + '.231@demo.in', ['STAFF']); };
const free = (desc, rate) => [{ description: desc, uom: 'NOS', qty: 1, estRate: rate }];
const spot = (extra, desc) => Object.assign({ kind: 'spot', approverId: id(boss), purposeKind: 'repair', reason: 'Needed on site', lines: free(desc || 'Part ' + (++n), 400) }, extra);
const field = r => (r.errors || []).map(e => e.field).join();
let r, q;

// ---- the dictionary
const cols = Config.table('purchase.quick_purchase').cols.map(c => c.n);
check('asset_note is on the purchase; no asset_id (no fixed asset register here) and no vehicle', cols.indexOf('asset_note') >= 0 && cols.indexOf('asset_id') < 0 && cols.indexOf('vehicle') < 0, cols);
// (setupAll renaming vehicle to asset_note: an upgrade of the full system; this app starts with asset_note)

// ---- said in words (the app has no fixed assets)
const s1 = staff();
check('the form offers no asset list', ok(api('quick.approvers', { form: true }, s1), 'form').assets === null);
r = api('quick.save', spot({}), s1);
check('a repair without its asset is refused, on the text box', !r.ok && field(r) === 'assetNote', said(r));
q = ok(api('quick.save', spot({ assetNote: 'Press 3 motor' }), s1), 'note').id;
check('the asset said in words is kept', qrow(q).asset_note === 'Press 3 motor' && !qrow(q).asset_id, qrow(q));
check('the list shows it', ok(api('quick.list', { mine: true }, s1), 'list').rows.find(x => x.id === q).asset === 'Press 3 motor');
const s2 = staff();
const qg = ok(api('quick.save', spot({ purposeKind: 'gift', assetNote: 'Press 3 motor', reason: 'Farewell gift' }), s2), 'gift').id;
check('a purpose other than repair carries no asset', !qrow(qg).asset_note && !qrow(qg).asset_id);
const s3 = staff();
const qv = ok(api('quick.save', spot({ vehicle: 'KL07AB1234' }), s3), 'old page').id;
check('a page from before sending vehicle still names the asset', qrow(qv).asset_note === 'KL07AB1234');

// ---- (fixed assets on: picking an asset in use from the register is Accounts' module X2, not here)

// ---- the approver and the reviewer see other repairs of the same asset, said in words however typed
const s6 = staff();
const qe = ok(api('quick.save', { kind: 'emergency', approverId: id(boss), purposeKind: 'repair', assetNote: 'press-3  MOTOR', reason: 'Press stopped', lines: free('Motor coil', 900) }, s6), 'emergency').id;
check('the approver\'s notice names the asset', Store.find('wf.notification', x => x.recipient_id === id(boss) && x.body.indexOf(qrow(qe).qp_no) >= 0 && x.body.indexOf('Press-3  MOTOR') >= 0).length === 1);
const card = ok(api('approvals.list', {}, boss), 'ap').find(x => x.order && x.order.id === qe);
check('the approval card names the asset and the earlier repair of it (Press 3 motor)', !!card && card.qinfo.asset === 'Press-3  MOTOR' && card.qinfo.repairs.length === 1 && card.qinfo.repairs[0].no === qrow(q).qp_no, card && card.qinfo);
const g = ok(api('quick.get', { id: q }, owner), 'get').q;
check('the purchase shows the other repairs of the asset', g.asset === 'Press 3 motor' && g.repairs.length === 1 && g.repairs[0].no === qrow(qe).qp_no, g.repairs);
check('a repair of another asset is not counted', ok(api('quick.get', { id: qv }, owner), 'get v').q.repairs.length === 0);
ok(api('quick.withdraw', { id: q, reason: 'Fixed it myself' }, s1), 'withdraw');
check('a withdrawn repair is left out', ok(api('quick.get', { id: qe }, owner), 'g2').q.repairs.length === 0);

// ---- the register (the fixed asset's page: Accounts', not here)
const today = dtYmd_(new Date());
const rg = ok(api('registers.run', { id: 'quick', from: today, to: today, asset: 'press 3' }, owner), 'reg');
check('the register filter Repaired finds every repair of Press 3, however typed (the withdrawn one too, as listed)', rg.rows.length === 2 && rg.rows.every(x => /press.?3/i.test(x.asset)), rg.rows.map(x => x.asset));
check('the register has the Repaired column', rg.columns.some(c => c.k === 'asset'));
done();
