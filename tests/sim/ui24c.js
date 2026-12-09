// Drop 24 task 3: a browser refresh opens the same screen and record again, with fresh data, instead of Home.
const { signInAs, party, check, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const pexec = mk('Priya', 'priya24c@demo.in', ['PURCHASE_EXEC'], '704152'), acc = mk('Meera', 'meera24c@demo.in', ['ACC_MGR'], '471920'), acct = mk('Biju', 'biju24c@demo.in', ['ACCOUNTANT'], '582930');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK2401F1Z1', phone: '9847024011', customer: false, vendor: true }), pexec), 'v').party;
  const W = ok(api('parties.save', party({ name: 'Thrissur Traders', gstin: '32AAACT2401F1Z5', phone: '9847024012', customer: false, vendor: true }), pexec), 'w').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
  const po = ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, lines: [{ item_id: it.id, qty: 10, rate: 300 }] }, pexec), 'po').order.id }, pexec), 'submit').order;
  const k = await uikit('24c'); const P = k.p;
  await k.signIn('priya24c@demo.in', '704152');
  const reload = async () => { await P.reload(); await k.wait(2500); };
  // a list screen
  await P.evaluate(() => go('parties')); await k.wait(1500);
  await reload();
  k.expect('Parties list is back after a refresh', await P.evaluate(() => S.page === 'parties' && !!S.token), await P.evaluate(() => S.page));
  // a party
  await P.evaluate(id => openParty(id), V.id); await k.wait(1500);
  k.expect('party form is open', await P.evaluate(() => S.page === 'partyForm'));
  await reload();
  k.expect('a refresh reopens the same party', await P.evaluate(n => S.page === 'partyForm' && (document.querySelector('#app').innerHTML.indexOf(n) >= 0 || JSON.stringify(S.pf).indexOf(n) >= 0), 'Kochi Metals'), await P.evaluate(() => S.page));
  // a purchase order
  await P.evaluate(id => openPo(id), po.id); await k.wait(1500);
  await reload();
  k.expect('a refresh reopens the same purchase order', await P.evaluate(n => S.page === 'poView' && S.po.order.id === n, po.id), await P.evaluate(() => S.page));
  // a record that is gone goes Home
  await P.evaluate(id => openParty(id), W.id); await k.wait(1500);
  const sysU = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
  Tx.run('t', sysU, tx => { const v = Store.find('mdm.vendor', x => x.party_id === W.id)[0]; tx.update('mdm.vendor', v.id, { status: 'inactive' }); });
  ok(api('archive.record', { table: 'mdm.party', id: W.id }, dt), 'archive');
  await reload();
  k.expect('a record that is gone: Home', await P.evaluate(() => S.page === 'home'), await P.evaluate(() => S.page));
  // sign out and in again: Home
  await P.evaluate(id => openParty(id), V.id); await k.wait(1500);
  await P.evaluate(() => signOutLocal()); await k.wait(500);
  k.expect('dt_where is gone after sign-out', await P.evaluate(() => sessionStorage.getItem('dt_where') === null));
  await k.signIn('priya24c@demo.in', '704152');
  k.expect('signing in again opens Home', await P.evaluate(() => S.page === 'home'), await P.evaluate(() => S.page));
  await k.done();
})();
