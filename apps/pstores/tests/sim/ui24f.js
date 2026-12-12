// Drop 24 task 6 on screen (phone, Malayalam): the History button sits in the header of a purchase order and of a party; it opens a
// list of plain lines, newest first, in the person's language, and the screen still fits the phone.
const { signInAs, party, approvePending } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const pm = mk('Mohan', 'mohan24h@demo.in', ['STORE_MGR'], '704153'), acc = mk('Meera', 'meera24h@demo.in', ['ACC_MGR'], '471921');
  ok(api('user.language', { lang: 'ml' }, pm), 'ml');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel shelf', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acc), 'v');
  const V = ok(api('parties.save', party({ name: 'Kochi Steels H', gstin: '', phone: '9847024701', customer: false, vendor: true }), pm), 'v').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
  const po = ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, lines: [{ item_id: it.id, qty: 10, rate: 300 }] }, pm), 'po').order.id }, pm), 'submit').order;
  approvePending(po.id);
  const raised = (Store.find('cfg.ui_text', x => x.key === 'hist.raised')[0] || {}).ml.replace('{who} ', '');
  const title = (Store.find('cfg.ui_text', x => x.key === 'hist.title')[0] || {}).ml;
  const k = await uikit('24f'); const P = k.p;
  await k.signIn('mohan24h@demo.in', '704153');
  await P.evaluate(id => openPo(id), po.id); await k.wait(1500);
  k.expect('the purchase order shows the History button', await P.evaluate(() => !!document.getElementById('histbtn')));
  k.expect('the header still fits the phone', await k.fits());
  await P.evaluate(() => document.getElementById('histbtn').click()); await k.wait(1200);
  const list = await P.evaluate(() => { var m = document.getElementById('modal'); return m ? { title: m.querySelector('.mhead b').textContent, lines: [].map.call(m.querySelectorAll('.hist .item'), x => x.textContent) } : null; });
  k.expect('it opens a list titled in Malayalam', !!list && list.title === title, list);
  k.expect('two or more lines, the oldest saying Mohan made it (in Malayalam)', !!list && list.lines.length >= 2 && list.lines[list.lines.length - 1].indexOf('Mohan') >= 0 && list.lines[list.lines.length - 1].indexOf(raised) >= 0, list);
  k.expect('the pop-up fits the phone', await P.evaluate(() => { var s = document.querySelector('#modal .sheet'); return s && s.scrollWidth <= window.innerWidth; }) && await k.fits());
  await k.shot('1-po');
  await P.evaluate(() => closeModal());
  await P.evaluate(id => openParty(id), V.id); await k.wait(1500);
  k.expect('the party shows the History button', await P.evaluate(() => !!document.getElementById('histbtn')));
  await P.evaluate(() => document.getElementById('histbtn').click()); await k.wait(1200);
  const pl = await P.evaluate(() => [].map.call(document.querySelectorAll('#modal .hist .item'), x => x.textContent));
  k.expect('the party\'s history lists Mohan making it', pl.some(t => t.indexOf('Mohan') >= 0 && t.indexOf(raised) >= 0), pl);
  k.expect('fits a phone', await k.fits());
  await k.shot('2-party');
  await P.evaluate(() => closeModal());
  // final review 3: History read no further back than its cap ends with a line saying where the rest is (in Malayalam)
  const earlier = (Store.find('cfg.ui_text', x => x.key === 'hist.earlier')[0] || {}).ml, budget = global.DT_HIST_BUDGET_MS_; global.DT_HIST_BUDGET_MS_ = 0;   // the read runs out of time at once
  await P.evaluate(() => document.getElementById('histbtn').click()); await k.wait(1200);
  const more = await P.evaluate(() => { var m = document.getElementById('hist_more'); return m ? m.textContent : ''; });
  if (budget === undefined) delete global.DT_HIST_BUDGET_MS_; else global.DT_HIST_BUDGET_MS_ = budget;
  k.expect('a long past ends with: earlier history is in the edit log, in Malayalam', !!earlier && more.indexOf(earlier) >= 0, [more, earlier]);
  k.expect('…and the pop-up still fits the phone', await k.fits());
  await P.evaluate(() => closeModal());
  k.expect('no History button for someone without the party right (me.hist)', await P.evaluate(() => { var h = S.me.hist; S.me.hist = {}; render(); var none = !document.getElementById('histbtn'); S.me.hist = h; render(); return none && !!document.getElementById('histbtn'); }));
  await k.go('home');
  k.expect('Home has no History button', await P.evaluate(() => !document.getElementById('histbtn')));
  await k.done();
})();
