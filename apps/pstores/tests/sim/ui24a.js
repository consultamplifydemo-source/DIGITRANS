// Drop 24 task 1 on screen (phone): date box for follow-up, freight box only when we pay, messages above pop-ups.
const { signInAs, party, check, done, approvedPo } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const pexec = mk('Priya', 'priya24u@demo.in', ['PURCHASE_EXEC'], '704152'), acc = mk('Meera', 'meera24u@demo.in', ['ACC_MGR'], '471920'), acct = mk('Biju', 'biju24u@demo.in', ['ACCOUNTANT'], '582930');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK2401F1Z1', phone: '9847024011', customer: false, vendor: true }), pexec), 'v').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
  const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, lines: [{ item_id: it.id, qty: 10, rate: 300 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
  const k = await uikit('24a'); const P = k.p;
  P.on('dialog', d => d.accept('Said Friday'));
  await k.signIn('priya24u@demo.in', '704152');
  await P.evaluate(id => openPo(id), po.id); await k.wait(1500);
  await P.evaluate(() => poFollow()); await k.wait(600);
  k.expect('Log a follow-up opens a pop-up with a date box', await P.evaluate(() => { var e = document.querySelector('#modal #dp_d'); return !!e && e.type === 'date'; }));
  // messages above pop-ups
  await P.evaluate(() => toast('Over the pop-up', 'info')); await k.wait(300);
  const z = await P.evaluate(() => {
    var t = document.querySelector('#toasts .toast'), m = document.querySelector('#modal'), r = t.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { tz: +getComputedStyle(document.querySelector('#toasts')).zIndex, mz: +getComputedStyle(m).zIndex, inside: !!e && !!e.closest('#toasts') };
  });
  k.expect('a message is above the pop-up and clickable', z.tz > z.mz && z.inside, z);
  await P.evaluate(() => { document.getElementById('dp_d').value = '2026-12-20'; datePromptOk(); }); await k.wait(1200);
  k.expect('the follow-up with the date is saved', ok(api('po.get', { id: po.id }, pexec), 'g').order.followups.some(f => f.note === 'Said Friday' && new Date(f.next).getFullYear() === 2026 && new Date(f.next).getMonth() === 11 && new Date(f.next).getDate() === 20));
  // request defer: a pop-up with a date box; picking a day defers the request to exactly that day
  const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id, rq = Utilities.getUuid();
  Tx._raw('purchase.purchase_request', [{ id: rq, company_id: co, branch_id: br, pr_no: 'PR/24U', status: 'approved', request_date: dtDay_(), requested_by: Store.all('mdm.user')[0].id, department_code: 'D4', source: 'department', urgency: 'routine' }]); Store.forget('purchase.purchase_request');
  await P.evaluate(id => openRequest(id), rq); await k.wait(1500);
  await P.evaluate(() => reqAct('defer')); await k.wait(600);
  k.expect('Defer opens a pop-up with a date box', await P.evaluate(() => { var e = document.querySelector('#modal #dp_d'); return !!e && e.type === 'date'; }));
  await P.evaluate(() => { document.getElementById('dp_d').value = '2027-01-15'; datePromptOk(); }); await k.wait(1200);
  Store.forget('purchase.purchase_request'); const rr = Store.get('purchase.purchase_request', rq), du = new Date(rr.deferred_until);
    k.expect('picking a day defers the request to that day', rr.status === 'deferred' && du.getFullYear() === 2027 && du.getMonth() === 0 && du.getDate() === 15, [rr.status, rr.deferred_until]);
  await P.evaluate(() => poNew && poNew()).catch(() => {}); await k.go('poForm').catch(() => {}); await k.wait(1200);
  if (!(await P.$('#po_fr'))) await P.evaluate(() => { S.poDraft = { lines: [] }; go('poForm'); }), await k.wait(1500);
  const vis = async () => P.evaluate(() => { var w = document.getElementById('po_fre_w'); return !!w && !w.hidden && w.offsetParent !== null; });
  const setT = async t => { await P.selectOption('#po_fr', t); await k.wait(200); };
  await setT('included'); k.expect('freight box hidden for Included', !(await vis()));
  await setT('vendor_pays'); k.expect('freight box hidden for Vendor pays', !(await vis()));
  await setT('extra_on_bill'); k.expect('freight box shown for Extra on the bill', await vis());
  await setT('we_pay_transporter'); k.expect('freight box shown when we pay the transporter', await vis());
  k.expect('fits a phone', await k.fits());
  await k.done();
})();
