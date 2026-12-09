// Drop 24 task 2: a button is grey from the tap until the server answers, so a double tap makes one entry.
const { signInAs, party, check, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const pexec = mk('Priya', 'priya24w@demo.in', ['PURCHASE_EXEC'], '704152'), acc = mk('Meera', 'meera24w@demo.in', ['ACC_MGR'], '471920'), acct = mk('Biju', 'biju24w@demo.in', ['ACCOUNTANT'], '582930');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK2401F1Z1', phone: '9847024011', customer: false, vendor: true }), pexec), 'v').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
  const po = ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, lines: [{ item_id: it.id, qty: 10, rate: 300 }] }, pexec), 'po').order.id }, pexec), 'submit').order;
  const k = await uikit('24b'); const P = k.p;
  P.on('dialog', d => d.accept('Said Friday'));
  await k.signIn('priya24w@demo.in', '704152');
  // every answer takes 1.5 s, and the calls are counted by action
  await P.evaluate(() => { window.__n = {}; var o = window.__api; window.__api = function (a, p, t) { window.__n[a] = (window.__n[a] || 0) + 1; return new Promise(function (r) { setTimeout(function () { r(o(a, p, t)); }, 1500); }); }; });
  const n = a => P.evaluate(a => window.__n[a] || 0, a);
  // (b) a pop-up save: Ask to add a vendor (an empty form is refused)
  await P.evaluate(() => quickParty('vendor', function () {})); await k.wait(3500);
  const qsel = '#modal button.btn[onclick^="saveQuickParty"]';
  await P.fill('#qp_name', 'Z'); await P.fill('#qp_name', ''); await k.wait(300);
  await P.click(qsel); await k.wait(200);
  const qd = await P.evaluate(s => { var b = document.querySelector(s); return b ? { d: b.disabled, w: b.dataset.wait } : null; }, qsel);
  k.expect('pop-up button is grey while the answer is awaited', qd && qd.d && qd.w === '1', qd);
  await P.click(qsel, { force: true, timeout: 300 }).catch(() => {});
  await k.wait(2800);
  k.expect('pop-up save: one call for two taps', (await n('parties.save')) === 1, await n('parties.save'));
  const qa = await P.evaluate(s => { var b = document.querySelector(s); return b ? { d: b.disabled, w: b.dataset.wait || '' } : null; }, qsel);
  k.expect('pop-up: a refused save gives the button back', qa && !qa.d && qa.w === '', qa);
  await P.evaluate(() => closeModal());
  // (a) a page form: Ask to buy, Save
  await P.evaluate(() => openRequest(null)); await k.wait(3500);
  await P.evaluate(id => { S.rqLines = [{ item_id: id, qty: 2, rate: '' }]; drawReqLines(); }, it.id); await k.wait(300);
  await P.fill('#rq_reason', 'Need racks'); await k.wait(300);
  const sel = 'button.btn[onclick^="saveRequest(false"]';
  k.expect('Save button exists', !!(await P.$(sel)));
  await P.fill('#rq_reason', 'Need racks now'); await k.wait(300);
  await P.click(sel); await k.wait(200);
  const during = await P.evaluate(s => { var b = document.querySelector(s); return b ? { d: b.disabled, w: b.dataset.wait } : null; }, sel);
  k.expect('the button is grey while the answer is awaited', during && during.d && during.w === '1', during);
  await P.click(sel, { force: true, timeout: 300 }).catch(() => {});
  await k.wait(3000);
  k.expect('page save: one save for two taps', (await n('requests.save')) === 1, await n('requests.save'));
  const gated = await P.evaluate(s => { var b = document.querySelector(s); return b ? { d: b.disabled, g: b.classList.contains('gated') } : null; }, sel);
  k.expect('after a successful save the change gate keeps the button grey', gated && gated.d && gated.g, gated);
  await P.fill('#rq_reason', 'Another change'); await k.wait(300);
  k.expect('a change opens it again', await P.evaluate(s => !document.querySelector(s).disabled, sel));
  // a refused save gives the button back
  await P.evaluate(() => openRequest(null)); await k.wait(3500);
  await P.fill('#rq_reason', 'x'); await P.fill('#rq_reason', 'y'); await k.wait(300);
  await P.click(sel); await k.wait(2500);
  const after = await P.evaluate(s => { var b = document.querySelector(s); return b ? { d: b.disabled, w: b.dataset.wait || '' } : null; }, sel);
  k.expect('a refused save (no lines) gives the button back', after && !after.d && after.w === '', after);
  // final review 6: a button greyed while its call is out stays grey when a box it needs is typed into; Approve the ticked stays grey to the end
  const own = mk('Thomas', 'thomas24w@demo.in', ['OWNER'], '813402');
  const p2 = ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, lines: [{ item_id: it.id, qty: 4, rate: 300 }] }, pexec), 'po2').order.id }, pexec), 'submit2').order;
  const p3 = ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, lines: [{ item_id: it.id, qty: 5, rate: 300 }] }, pexec), 'po3').order.id }, pexec), 'submit3').order;
  const p4 = ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, lines: [{ item_id: it.id, qty: 6, rate: 300 }] }, pexec), 'po4').order.id }, pexec), 'submit4').order;
  await k.signIn('thomas24w@demo.in', '813402');
  await P.evaluate(() => { window.__n = {}; var o = window.__api; window.__api = function (a, p, t) { window.__n[a] = (window.__n[a] || 0) + 1; return new Promise(function (r) { setTimeout(function () { r(o(a, p, t)); }, 1500); }); }; });
  await k.go('approvals', 3500);
  const nAppr = await P.evaluate(() => (S.appr || []).length);
  k.expect('set-up: three orders wait for the owner', nAppr >= 3, nAppr);
  // a data-needs button (Turn down needs a comment): tapped, then the comment typed into while the answer is awaited
  const last = nAppr - 1, rej = '#app button.btn[onclick^="decide(' + last + ',\'reject\')"]';
  await P.fill('#ac' + last, 'Too dear'); await k.wait(200);
  await P.click(rej); await k.wait(200);
  await P.type('#ac' + last, ' now'); await k.wait(200);
  const rd = await P.evaluate(s => { var b = document.querySelector(s); return b ? { d: b.disabled, w: b.dataset.wait || '' } : null; }, rej);
  k.expect('typing into the box it needs does not give back a button whose call is out', rd && rd.d && rd.w === '1', rd);
  await k.wait(2500);
  // Approve the ticked: grey until the last of the chain has answered
  await P.evaluate(() => { document.querySelectorAll('#app input[type=checkbox][id^="ab"]').forEach(function (c) { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); }); await k.wait(300);
  const ticked = await P.evaluate(() => document.querySelectorAll('#app input[type=checkbox][id^="ab"]:checked').length);
  k.expect('set-up: two or more ticked', ticked >= 2, ticked);
  await P.evaluate(() => document.getElementById('ap_bulk').click()); await k.wait(2300);   // a message may sit over it: a tap in the page   // the first decide has answered, the second is out
  const mid = await P.evaluate(() => { var b = document.getElementById('ap_bulk'); return b ? b.disabled : null; });
  k.expect('Approve the ticked stays grey between the decides', mid === true, mid);
  await P.evaluate(() => { var c = document.querySelector('#app input[type=checkbox][id^="ab"]'); if (c) { c.checked = !c.checked; c.dispatchEvent(new Event('change', { bubbles: true })); } }); await k.wait(200);
  const mid2 = await P.evaluate(() => { var b = document.getElementById('ap_bulk'); return b ? b.disabled : null; });
  k.expect('…even when a tick is changed meanwhile', mid2 === true, mid2);
  await k.wait(1500 * ticked + 1500);
  k.expect('every ticked order was decided once', (await n('approvals.decide')) === ticked + 1, [await n('approvals.decide'), ticked]);
  await k.done();
})();
