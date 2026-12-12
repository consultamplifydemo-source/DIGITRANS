// Drop 24 task 1 (server): dates must be YYYY-MM-DD; freight estimate kept only when we pay or it comes on the bill.
const { check, signInAs, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const errField = r => (r.error && r.error.fields || r.fields || []).map(f => f.field).join(',') + ' ' + JSON.stringify(r).slice(0, 200);
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const pexec = mk('Priya', 'priya24a@demo.in', ['PURCHASE_EXEC'], '704152'), acc = mk('Meera', 'meera24a@demo.in', ['ACC_MGR'], '471920'), acct = mk('Biju', 'biju24a@demo.in', ['ACCOUNTANT'], '582930');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK2400F1Z1', phone: '9847024001', customer: false, vendor: true }), pexec), 'v').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
  const save = (terms, est) => ok(api('po.save', { vendorPartyId: V.id, freight_terms: terms, freight_estimate: est, lines: [{ item_id: it.id, qty: 10, rate: 300 }] }, pexec), 'po').order;
  const po = approvedPo(ok(api('po.submit', { id: save('included', 0).id }, pexec), 'submit').order, pexec);
  let r = api('po.followup', { id: po.id, note: 'Said Friday', next_on: 'abc' }, pexec);
  check('follow-up with next_on abc is refused on next_on', !r.ok && /next_on/.test(errField(r)), errField(r));
  r = api('po.followup', { id: po.id, note: 'Said Friday', next_on: '2026-12-20' }, pexec);
  check('follow-up with 2026-12-20 is saved', r.ok, r);
  const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id, rq = Utilities.getUuid();
  Tx._raw('purchase.purchase_request', [{ id: rq, company_id: co, branch_id: br, pr_no: 'PR/24A', status: 'approved' }]); Store.forget('purchase.purchase_request');
  const v0 = Store.get('purchase.purchase_request', rq).version;
  r = api('requests.act', { id: rq, version: v0, act: 'defer', until: 'next week', note: 'later' }, pexec);
  check('defer until "next week" is refused on until', !r.ok && /until/.test(errField(r)), errField(r));
  for (const bad of ['2026-13-45', '2026-02-31']) {
    r = api('po.followup', { id: po.id, note: 'Said Friday', next_on: bad }, pexec);
    check('follow-up with ' + bad + ' is refused on next_on', !r.ok && /next_on/.test(errField(r)), errField(r));
    r = api('requests.act', { id: rq, version: v0, act: 'defer', until: bad, note: 'later' }, pexec);
    check('defer until ' + bad + ' is refused on until', !r.ok && /until/.test(errField(r)), errField(r));
  }
  check('included + 500: estimate dropped', !Number(Store.get('purchase.purchase_order', save('included', 500).id).freight_estimate));
  check('vendor_pays + 500: estimate dropped', !Number(Store.get('purchase.purchase_order', save('vendor_pays', 500).id).freight_estimate));
  check('extra_on_bill + 500: kept', Number(Store.get('purchase.purchase_order', save('extra_on_bill', 500).id).freight_estimate) === 500);
  check('we_pay_transporter + 500: kept', Number(Store.get('purchase.purchase_order', save('we_pay_transporter', 500).id).freight_estimate) === 500);
  done();
})();
