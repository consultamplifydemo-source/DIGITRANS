// 30 Dec 2026: the party form opens for whoever added a party Accounts sent back, on a phone in Hindi; a colleague's form stays as it was.
const { signInAs, addUser, party } = require('./lib.js'), uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const R = ['PURCHASE_EXEC', 'SALES_EXEC'].filter(c => { const r = Store.find('mdm.role', x => x.code === c)[0]; return r && dtRoleOn_(r); })[0], vendor = R === 'PURCHASE_EXEC';
  const person = (name, login, pin) => { const u = ok(api('users.save', { name, login, roles: [R] }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const me = person('Pooja Adder', 'poojaui@demo.in', '482915'), acc = addUser(dt, 'Bindu Accounts', 'bindusui@demo.in', ['ACC_MGR']); person('Ravi Other', 'raviui@demo.in', '593716');
  const id = ok(api('parties.save', party({ name: 'Wrong Name', phone: '9847088001', party_type: 'company', vendor, customer: !vendor }), me), 'p').party.id;
  ok(api('parties.sendBack', { id, version: Store.get('mdm.party', id).version, reason: 'The name is not as on the GST certificate' }, acc), 'back');
  ok(api('user.language', { lang: 'hi' }, me), 'hi');
  const k = await uikit('sentback'), p = k.p;
  const nameBox = () => p.evaluate(() => { const e = [].find.call(document.querySelectorAll('main input'), x => x.value === 'Wrong Name'); return e ? { id: e.id, off: e.disabled } : null; });
  await k.signIn('raviui@demo.in', '593716'); await p.evaluate(x => openParty(x), id); await k.wait(900); await k.settle();
  let b = await nameBox();
  k.expect('a colleague sees the reason but cannot change the name, nor is asked to', b && b.off && (await k.text()).includes('The name is not as on') && !(await k.text()).includes('it goes back to Accounts'), b);
  await k.signIn('poojaui@demo.in', '482915'); await p.evaluate(x => openParty(x), id); await k.wait(900); await k.settle();
  b = await nameBox();
  k.expect('whoever added it can change the name', b && !b.off, b); k.expect('fits a phone', await k.fits()); await k.shot('1-form');
  await p.fill('#' + b.id, 'Right Name'); await p.evaluate(() => saveParty()); await k.wait(1200); await k.settle();
  const pt = Store.get('mdm.party', id);
  k.expect('saved from the screen, it is back with Accounts', pt.name === 'Right Name' && pt.verification === 'unverified', [pt.name, pt.verification, (await k.text()).slice(0, 300)]);
  await k.done();
})();
