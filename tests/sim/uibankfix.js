// 31 Dec 2026: ABTEC's Purchase & Stores manager (may also verify, C1 and C2 hidden, all capitals;
// Supplier bills and Accounts switched off for the company) corrects a party's bank account.
process.env.DT_PV = '1'; process.env.DT_CAPS_ALL = '1';
const { signInAs, addUser, party } = require('./lib.js'), uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
(async () => {
  const on = (k, v) => Store.find('cfg.settings', x => x.key === k).forEach(s => Store.apply('cfg.settings', [], [{ id: s.id, row: Object.assign({}, s, { value: v }) }]));
  on('parties.require_documents', 'no'); on('product.code', 'custom'); on('product.parts_off', 'bills,sales,accounts,people,work,ops'); Store._memo = {};   // as at ABTEC
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Saji Buyer', login: 'saji@demo.in', roles: ['STORE_MGR'] }, dt), 'u');
  const me = signInAs('saji@demo.in', u.tempPin, '482915'), uid = Store.find('mdm.user', x => x.login === 'saji@demo.in')[0].id;
  ok(api('access.save', { userId: uid, changes: [{ code: 'mdm.party.verify', state: 'allow' }], hide: ['C1', 'C2'], reason: 'As at ABTEC' }, dt), 'access');
  const mk = (name, phone, banks) => ok(api('parties.save', Object.assign(party({ name, phone, party_type: 'company', vendor: true, customer: false }), { banks: banks || [] }), me), name).party.id;
  const none = mk('No Bank Traders', '9847088011'), wrong = mk('Wrong Bank Traders', '9847088012', [{ holder_name: 'Wrong Bank Traders', account_no: '1234567890', account_no_confirm: '1234567890', ifsc: 'SBIN0001234', is_primary: true }]);
  const k = await uikit('bankfix'), p = k.p;
  await k.signIn('saji@demo.in', '482915');
  const bank = id => Store.find('mdm.party_bank_account', b => b.party_id === id && b.status === 'active');
  await p.evaluate(x => openParty(x), wrong); await k.wait(900); await k.settle();
  let st = await p.evaluate(() => { const e = document.querySelector('#bk_acc0'); return e ? { v: e.value, off: e.disabled } : null; });
  k.expect('the wrong account can be typed over', st && !st.off, [st, (await k.text()).slice(0, 200)]); await k.shot('1-wrong');
  if (st) { await p.fill('#bk_acc0', '5556667778'); await p.press('#bk_acc0', 'Tab'); await k.wait(400); await p.fill('#bk_again0', '5556667778'); await p.fill('#bk_ifsc0', 'HDFC0001234'); await p.evaluate(() => saveParty()); await k.wait(1200); await k.settle(); }
  k.expect('the corrected account is saved', bank(wrong).length === 1 && bank(wrong)[0].account_no_last4 === '7778', [bank(wrong).map(b => [b.account_no_last4, b.ifsc]), await p.evaluate(() => (document.querySelector('#toasts') || {}).innerText)]);
  await p.evaluate(x => openParty(x), none); await k.wait(900); await k.settle();
  const add = await p.evaluate(() => typeof bkAdd === 'function' && /bkAdd\(\)/.test(document.querySelector('#app').innerHTML));
  k.expect('a missing account can be added', add);
  if (add) { await p.evaluate(() => bkAdd()); await p.fill('#bk_acc0', '1112223334'); await p.fill('#bk_again0', '1112223334'); await p.fill('#bk_ifsc0', 'HDFC0001234'); await p.evaluate(() => saveParty()); await k.wait(1200); await k.settle(); }
  k.expect('the added account is saved', bank(none).length === 1, [await p.evaluate(() => (document.querySelector('#toasts') || {}).innerText)]);
  await k.shot('2-added'); k.expect('fits a phone', await k.fits());
  on('product.parts_off', 'desk,receiving,bills,stores,accounts,people,work,ops'); Store._memo = {};
  await k.signIn('digitrans.admin', '730519'); await p.evaluate(() => { S.me.isDigiTrans = false; S.me.partsOff = { desk: true, bills: true, accounts: true }; }); await p.evaluate(x => openParty(x), none); await k.wait(900); await k.settle();
  k.expect('a Sales product still shows no bank accounts', !(await p.evaluate(() => !!document.querySelector('[data-f="banks"]'))));
  await k.done();
})();
