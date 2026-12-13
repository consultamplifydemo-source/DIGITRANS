// Ported from the department apps (13 Dec 2026).
// 1. Purchase & Stores pass 3: Purchase orders, RFQs and Supplier bills ask for the to-buy list (buy.pending), the receipts waiting for a
//    bill (pbills.pending) and the bills from vendors (vinv.list) only from people who may act on them (me.may, ME_RIGHTS_ in Api.gs):
//    the owner, who sees these screens but makes no orders or bills, gets no refusal; the buyer and Accounts still get their lists.
// 2. Finance M4: the payment queue adds up each vendor's credits once (it read the open items again for every bill): same figures, two reads.
const { signInAs, addUser, party } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const k = await uikit('parity');

  // ---- 2. the payment queue
  const vA = ok(api('parties.save', party({ name: 'Anil Traders', vendor: true, customer: false, phone: '9847100001' }), dt), 'vendor A').party.id;
  const vB = ok(api('parties.save', party({ name: 'Bindu Supplies', vendor: true, customer: false, phone: '9847100002' }), dt), 'vendor B').party.id;
  const co = Auth.user(dt).companyId, today = dtDay_();
  let n = 0;
  const oi = (pid, side, kind, bal, no) => ({ id: Utilities.getUuid(), company_id: co, party_id: pid, side, kind, document_no: no, document_date: today, due_date: today,
    amount: Math.abs(bal), balance: bal, status: 'open', version: 1, created_at: new Date(), updated_at: new Date(), created_by: 'test', updated_by: 'test', _n: n++ });
  const rows = [oi(vA, 'payable', 'bill', 1000, 'A-1'), oi(vA, 'payable', 'bill', 500, 'A-2'), oi(vA, 'payable', 'opening', 250.5, 'A-0'),
    oi(vA, 'payable', 'advance', -200, 'ADV-1'), oi(vA, 'payable', 'debit_note', -50.25, 'DN-1'),
    oi(vB, 'payable', 'bill', 300, 'B-1'), oi(vB, 'payable', 'advance', -30, 'ADV-2'),
    oi(vA, 'receivable', 'advance', -999, 'R-1')];   // a receivable credit is not the vendor's
  rows.forEach(r => delete r._n);
  Store.apply('fin.open_item', rows, []); Store._memo = {};
  const realFind = Store.find; let reads = 0;
  Store.find = function (full) { if (full === 'fin.open_item') reads++; return realFind.apply(this, arguments); };
  const q = ok(api('payments.queue', {}, dt), 'queue');
  Store.find = realFind;
  const adv = q.rows.reduce((m, r) => { (m[r.vendor] = m[r.vendor] || []).push(r.advance); return m; }, {});
  k.expect('queue lists the 4 bills and opening dues', q.rows.length === 4, q.rows.map(r => r.bill));
  k.expect('every row of Anil Traders shows credits of ₹250.25 (advance 200 + debit note 50.25), not the receivable', (adv['Anil Traders'] || []).length === 3 && adv['Anil Traders'].every(a => a === 250.25), adv);
  k.expect('Bindu Supplies shows ₹30', String(adv['Bindu Supplies']) === '30', adv);
  k.expect('total to pay ₹2,050.50', q.total === 2050.5, q.total);
  k.expect('open items read twice, not once per bill (M4)', reads === 2, reads);

  // ---- 1. screens open without asking what the person may not have
  const refused = [];
  const realApi = global.api;
  global.api = function (a, p, t, st) { const r = st === undefined ? realApi(a, p, t) : realApi(a, p, t, st); if (r && r.ok === false) refused.push(a + ': ' + ((r.errors || [])[0] || {}).message); return r; };
  const asked = [];
  await k.p.exposeFunction('__asked', a => { asked.push(a); });
  const mk = (name, login, role) => { const r = api('users.save', { name, login, roles: [role] }, dt); if (!r.ok) throw new Error(JSON.stringify(r)); signInAs(login, r.data.tempPin, '135792'); };
  mk('Omana', 'owner.parity@demo.in', 'OWNER'); mk('Prakash', 'buyer.parity@demo.in', 'PURCHASE_EXEC'); mk('Asha', 'acc.parity@demo.in', 'ACC_MGR');
  const openAs = async (login, pages) => {
    await k.signIn(login, '135792');
    await k.p.evaluate(() => { const c = window.call; window.call = function (a) { window.__asked(a); return c.apply(this, arguments); }; });
    refused.length = 0; asked.length = 0;
    for (const pg of pages) await k.go(pg, 1200);
    return { refused: refused.slice(), asked: asked.slice() };
  };
  let r = await openAs('owner.parity@demo.in', ['buy', 'rfqs', 'pbills']);
  const watch = ['buy.pending', 'pbills.pending', 'vinv.list'];
  k.expect('owner: Purchase orders, RFQs and Supplier bills open with no refused call', r.refused.length === 0, r.refused);
  k.expect('owner: the to-buy list, receipts to bill and bills from vendors are not asked', !r.asked.some(a => watch.includes(a)), r.asked);
  r = await openAs('buyer.parity@demo.in', ['buy', 'rfqs']);
  k.expect('buyer: the to-buy list is still asked, nothing refused', r.asked.includes('buy.pending') && r.refused.length === 0, r);
  k.expect('buyer: Make purchase order shows', (await k.go('buy', 1200), (await k.text()).includes('Make purchase order')), await k.text());
  r = await openAs('acc.parity@demo.in', ['pbills']);
  k.expect('Accounts manager: receipts to bill and bills from vendors are still asked, nothing refused', r.asked.includes('pbills.pending') && r.asked.includes('vinv.list') && r.refused.length === 0, r);
  global.api = realApi;
  await k.done();
})();
