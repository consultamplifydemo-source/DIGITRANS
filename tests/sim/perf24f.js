// Drop 24 task 6: history.get against an edit log of 60,000 rows (rows of the audit tabs fetched, and time). Not in npm test.
const { signInAs, addUser, party } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const pm = addUser(dt, 'Mohan P', 'mohanp24f@demo.in', ['STORE_MGR']), acc = addUser(dt, 'Meera P', 'meerap24f@demo.in', ['ACC_MGR']);
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Perf bolt', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: it.version }, acc), 'vt');
const V = ok(api('parties.save', party({ name: 'Perf Vendor', gstin: '', phone: '9847024801', customer: false, vendor: true }), pm), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
const mkPo = () => ok(api('po.save', { vendorPartyId: V.id, lines: [{ item_id: it.id, qty: 10, rate: 100 }] }, pm), 'po').order;
const old = mkPo();
const sh = Store._years('wf.audit_log').slice(-1)[0], head = sh.data[0], N = Number(process.env.N || 60000);
const tmpl = sh.data[sh.getLastRow() - 1].slice();
// as in life, the old order and its rows are days old, the 60,000 rows after it younger, the recent order today
const li = head.indexOf('logged_at'), day = 864e5, t0 = Date.now();
sh.data.forEach((r, i) => { if (i && r[li]) r[li] = new Date(new Date(r[li]).getTime() - 3 * day); });
{ const row = Store.get('purchase.purchase_order', old.id); Store.apply('purchase.purchase_order', [], [{ id: row.id, row: Object.assign({}, row, { created_at: new Date(t0 - 3 * day) }) }]); Store.forget('purchase.purchase_order'); }
for (let i = 0; i < N; i++) { const r = tmpl.slice(); r[head.indexOf('id')] = 'f' + i; r[head.indexOf('record_id')] = 'r' + i; r[head.indexOf('seq')] = 900000 + i; r[li] = new Date(t0 - 2 * day + i * 1000); sh.data.push(r); }
sh.maxR = sh.data.length + 1000;
const recent = mkPo();
const measure = (label, id) => {
  Store._memo = {}; Store._known = {}; let rows = 0, cells = 0, calls = 0; const g = sh.getRange.bind(sh), lc = head.length;
  // rows: whole rows fetched (reads of 3 or more columns); cells: every cell fetched below the header; calls: getRange calls
  sh.getRange = function (r, c, nr, nc) { calls++; if (typeof r === 'number') { nr = nr || 1; nc = nc || 1; const from = Math.max(r, 2), n = r + nr - from; if (n > 0) { cells += n * nc; if (nc >= 3) rows += n; } } return g.apply(null, arguments); };
  const t0 = Date.now(); const h = ok(api('history.get', { table: 'purchase.purchase_order', id }, pm), 'h'); const ms = Date.now() - t0;
  sh.getRange = g;
  console.log(label + ': ' + ms + ' ms, ' + rows + ' whole edit-log rows fetched, ' + cells + ' cells, ' + calls + ' getRange calls, ' + h.lines.length + ' lines' + (h.more ? ', ends: earlier history is in the edit log' : ''));
};
console.log('edit log rows: ' + (sh.getLastRow() - 1));
measure('old order (made before the 60,000 rows)', old.id);
measure('recent order (made after them)', recent.id);
// a record with no insert row (a seeded master, an upgrade's add()): its insert taken out of the log
const bare = mkPo(); sh.data = sh.data.filter((r, i) => i === 0 || !(r[head.indexOf('record_id')] === bare.id && r[head.indexOf('action')] === 'insert'));
measure('order with no insert row', bare.id);
