// Drop 23.1: a repair names the asset that needs it. With fixed assets (module X2) on, an asset in use is picked from the register,
// or said in words when it is not in the register; with X2 off it is said in words. Other purposes carry no asset. The approver is
// told which asset, the approver and the reviewer see its other repairs of the last 90 days, the register 10.29 has a Repaired column
// and filter, and the fixed asset's page lists its repairs. The old column vehicle became asset_note (its values kept).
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
check('asset_id and asset_note are on the purchase, vehicle is gone', cols.indexOf('asset_id') >= 0 && cols.indexOf('asset_note') >= 0 && cols.indexOf('vehicle') < 0, cols);
check('setupAll renames vehicle to asset_note, keeping the values', DT_MIGRATIONS['purchase.quick_purchase'] && DT_MIGRATIONS['purchase.quick_purchase'].rename.vehicle === 'asset_note');

// ---- fixed assets off: said in words
const s1 = staff();
check('X2 off: the form offers no asset list', ok(api('quick.approvers', { form: true }, s1), 'form').assets === null);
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

// ---- fixed assets on
ok(api('modules.apply', { changes: [{ code: 'X2', on: true }] }, dt), 'X2 on');
const asset = (no, name, status, company) => { const a = { id: dtUuid_(), company_id: company || co, asset_no: no, name, status, version: 1, created_at: new Date() }; Store.apply('mdm.asset', [a], []); return a.id; };
const A1 = asset('FA-0001', 'Press 3', 'in_use'), A2 = asset('FA-0002', 'Old lathe', 'disposed'), A3 = asset('FA-0003', 'Their van', 'in_use', 'another-company');
Store.forget('mdm.asset');
const s4 = staff();
const list = ok(api('quick.approvers', { form: true }, s4), 'form on').assets;
check('X2 on: the form lists assets in use of this company only', Array.isArray(list) && list.length === 1 && list[0].id === A1 && list[0].no === 'FA-0001' && list[0].name === 'Press 3', list);
r = api('quick.save', spot({}), s4);
check('a repair with nothing picked is refused, on the list', !r.ok && field(r) === 'assetId', said(r));
r = api('quick.save', spot({ assetOther: true }), s4);
check('Not in the register with nothing typed is refused, on the text box', !r.ok && field(r) === 'assetNote', said(r));
r = api('quick.save', spot({ assetId: A2 }), s4);
check('an asset no longer in use is refused', !r.ok && field(r) === 'assetId', said(r));
r = api('quick.save', spot({ assetId: A3 }), s4);
check('another company\'s asset is refused', !r.ok && field(r) === 'assetId', said(r));
const qa = ok(api('quick.save', spot({ assetId: A1, assetNote: 'ignored words' }, 'Motor brushes'), s4), 'picked').id;
check('the asset picked is kept, the words dropped', qrow(qa).asset_id === A1 && !qrow(qa).asset_note);
check('the list names it by tag and name', ok(api('quick.list', { mine: true }, s4), 'l').rows.find(x => x.id === qa).asset === 'FA-0001 Press 3');
const s5 = staff();
const qo = ok(api('quick.save', spot({ assetOther: true, assetNote: 'Office roof' }, 'Roof sheet'), s5), 'other').id;
check('something not in the register is said in words', qrow(qo).asset_note === 'Office roof' && !qrow(qo).asset_id);

// ---- the approver and the reviewer see other repairs of the same asset
const s6 = staff();
const qe = ok(api('quick.save', { kind: 'emergency', approverId: id(boss), purposeKind: 'repair', assetId: A1, reason: 'Press stopped', lines: free('Motor coil', 900) }, s6), 'emergency').id;
check('the approver\'s notice names the asset', Store.find('wf.notification', x => x.recipient_id === id(boss) && x.body.indexOf(qrow(qe).qp_no) >= 0 && x.body.indexOf('FA-0001 Press 3') >= 0).length === 1);
const card = ok(api('approvals.list', {}, boss), 'ap').find(x => x.order && x.order.id === qe);
check('the approval card names the asset and the earlier repair of it', !!card && card.qinfo.asset === 'FA-0001 Press 3' && card.qinfo.repairs.length === 1 && card.qinfo.repairs[0].no === qrow(qa).qp_no, card && card.qinfo);
const g = ok(api('quick.get', { id: qa }, owner), 'get').q;
check('the purchase shows the other repairs of the asset', g.asset === 'FA-0001 Press 3' && g.repairs.length === 1 && g.repairs[0].no === qrow(qe).qp_no, g.repairs);
const gw = ok(api('quick.get', { id: q }, owner), 'get words').q;
check('repairs said in words count when the words match however typed', gw.repairs.length === 0 && dtQuickAssetRepeats_(Object.assign({}, qrow(q), { id: 'x' })).some(x => x.no === qrow(q).qp_no));
ok(api('quick.withdraw', { id: qa, reason: 'Fixed it myself' }, s4), 'withdraw');
check('a withdrawn repair is left out', ok(api('quick.get', { id: qe }, owner), 'g2').q.repairs.length === 0);

// ---- the register and the asset's page
const today = dtYmd_(new Date());
const rg = ok(api('registers.run', { id: 'quick', from: today, to: today, asset: 'press 3' }, owner), 'reg');
check('the register filter Repaired finds every repair of Press 3, picked or typed, however typed', rg.rows.length === 3 && rg.rows.every(x => /Press 3/.test(x.asset)), rg.rows.map(x => x.asset));
check('the register has the Repaired column', rg.columns.some(c => c.k === 'asset'));
const fa = ok(api('fa.one', { id: A1 }, acct), 'fa one');
check('the fixed asset\'s page lists its repairs bought as quick purchases, withdrawn left out', Array.isArray(fa.quick) && fa.quick.length === 1 && fa.quick[0].no === qrow(qe).qp_no && fa.quick[0].kind === 'emergency', fa.quick);
done();
