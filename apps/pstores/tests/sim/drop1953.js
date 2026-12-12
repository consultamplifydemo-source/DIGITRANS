// Drop 19.53: how long each approval has waited, the oldest first. Three purchase orders wait in Approvals; the first is made to
// have waited 4 days and to be past its reminder, the second 1 day, the third since today. The list comes oldest first with the days,
// and the screen shows them. pstores: the full system's test used sales orders at 7 % discount; here purchase orders are sent.
// The approver is the store manager (L2 in Purchase with the approve right): the order is within the L3 tier and never goes to its raiser.
const { check, signInAs, party, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const pexec = mk('Asha', 'asha1953@demo.in', ['PURCHASE_EXEC'], '704953'), acc = mk('Meera', 'meera1953@demo.in', ['ACC_MGR'], '471953'), acct = mk('Biju', 'biju1953@demo.in', ['ACCOUNTANT'], '582953'), mgr = mk('Ravi', 'ravi1953@demo.in', ['STORE_MGR'], '693953');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item; ok(api('items.verifyTax', { id: rope.id, version: rope.version }, acct), 'v');
  const V = ok(api('parties.save', party({ name: 'Sharma Ropes', gstin: '32AAACK2400F1Z1', phone: '9847019531' }), pexec), 'c').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
  const nos = [];
  [3, 2, 1].forEach(q => { const o = ok(api('po.save', { vendorPartyId: V.id, lines: [{ item_id: rope.id, qty: q, rate: 100 }] }, pexec), 'o').order; const s = ok(api('po.submit', { id: o.id }, pexec), 's').order; nos.push(s.no || o.no); });
  const reqs = Store.all('wf.approval_request'), back = (no, days, due) => { const o = Store.find('purchase.purchase_order', x => x.po_no === no)[0], r = reqs.find(x => x.source_id === o.id);
    Store.apply('wf.approval_request', [], [{ id: r.id, row: Object.assign({}, r, { submitted_at: new Date(Date.now() - days * 864e5 - 36e5) }) }]);
    if (due) Store.find('wf.approval_step', s => s.approval_request_id === r.id).forEach(s => Store.apply('wf.approval_step', [], [{ id: s.id, row: Object.assign({}, s, { due_at: new Date(Date.now() - 864e5) }) }])); };
  back(nos[2], 4, true); back(nos[1], 1);
  const rows = ok(api('approvals.list', {}, mgr), 'list');
  const no = a => (a.order || a.doc || {}).no || a.no || a.ref;
  check('oldest first: 4 days (past its reminder), 1 day, today', rows.map(a => no(a) + ':' + a.waitDays + (a.pastDue ? '!' : '')).join(' ') === nos[2] + ':4! ' + nos[1] + ':1 ' + nos[0] + ':0', rows.map(a => [no(a), a.waitDays, a.pastDue]));
  const k = await uikit('1953');
  ok(api('user.language', { lang: 'hi' }, mgr), 'hi');
  await k.signIn('ravi1953@demo.in', '693953'); await k.go('approvals', 2000);
  const txt = await k.text();
  check('the screen (Hindi): 4 days with overdue, 1 day, since today', txt.includes('4 दिन से इंतज़ार · समय पार') && txt.includes('1 दिन से इंतज़ार') && txt.includes('आज से') && txt.indexOf(nos[2]) < txt.indexOf(nos[0]), txt.slice(0, 500));
  check('fits a phone', await k.fits()); await k.shot('1-waiting');
  done(); process.exit(process.exitCode || 0);
})();
