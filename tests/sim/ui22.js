// Drop 22 on screen, on a phone in Malayalam. The DigiTrans account picks Purchase desk on the Modules page's Product card with a
// reason; a purchase and stores person's Home then lacks Receive goods; the client's Super admin sees the card read-only.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const co = Store.all('mdm.company')[0].id;
  const mk = (name, login, roles, newPin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u ' + login).tempPin, newPin);
  const anu = mk('Anu Purchase', 'anu22u@demo.in', ['PURCHASE_EXEC', 'STOREKEEPER'], '583941');
  mk('Ravi Admin', 'ravi22u@demo.in', ['CLIENT_SUPER'], '583942');
  ok(api('user.language', { lang: 'ml' }, dt), 'ml');
  ok(api('user.language', { lang: 'ml' }, anu), 'ml anu');

  const k = await uikit('22'), p = k.p;
  const homeTiles = () => p.evaluate(() => S.me.tiles.map(t => t.a));
  await k.signIn('anu22u@demo.in', '583941');
  k.expect('before: Home has Receive goods', (await homeTiles()).indexOf('receive') >= 0, await homeTiles());

  await k.signIn('digitrans.admin', '730519');
  await k.go('modules', 1500);
  k.expect('the Product card is at the top of Modules', !!(await p.$('#ptCard')) && (await p.evaluate(() => document.querySelector('main .card').id)) === 'ptCard');
  k.expect('four product buttons, Full system marked', (await p.$$('#ptCard [data-product]')).length === 4 && (await p.getAttribute('#ptCard [data-product=full]', 'aria-pressed')) === 'true');
  k.expect('the parts are switches', (await p.$$('#ptCard [data-part] [role=switch]')).length === PARTS_.length);
  k.expect('the card is in Malayalam', (await p.textContent('#ptCard')).includes('ഉൽപ്പന്നം') && (await p.textContent('#ptCard')).includes('പർച്ചേസ് ഡെസ്ക്'));
  k.expect('no Update before a change', !(await p.$('#ptApply')));
  k.expect('Modules fits the phone', await k.fits()); await k.shot('1-card');
  await p.click('#ptCard [data-product=desk]'); await k.wait(400);
  k.expect('Purchase desk marked, the other parts will turn off', (await p.getAttribute('#ptCard [data-product=desk]', 'aria-pressed')) === 'true' && (await p.$$('#ptCard [data-part].pending')).length === PARTS_.length - 1);
  k.expect('Update grey until a reason is written', await p.isDisabled('#ptApply'));
  await p.fill('#pt_reason', 'Bought the purchase desk'); await k.wait(200);
  k.expect('Update ready once the reason is there', !(await p.isDisabled('#ptApply')));
  k.expect('the picked card fits the phone', await k.fits()); await k.shot('2-desk');
  await p.click('#ptApply'); await k.wait(1500);
  k.expect('saved: product.code desk', String(Config.setting(co, 'product.code', '')) === 'desk');
  k.expect('saved: every part but desk off', Object.keys(dtPartsOff_(co)).sort().join() === PRODUCTS_.full.filter(c => c !== 'desk').sort().join());
  k.expect('the card redraws with Purchase desk marked and no Update', (await p.getAttribute('#ptCard [data-product=desk]', 'aria-pressed')) === 'true' && !(await p.$('#ptApply')));
  await k.shot('3-saved');

  await k.signIn('anu22u@demo.in', '583941');
  const after = await homeTiles();
  k.expect('after: Home lacks Receive goods, keeps Purchase orders', after.indexOf('receive') < 0 && after.indexOf('buy') >= 0, after);
  await k.shot('4-home');

  await k.signIn('ravi22u@demo.in', '583942');
  await k.go('modules', 1500);
  k.expect('client Super admin: the card read-only (no buttons, no switches)', !!(await p.$('#ptCard')) && !(await p.$('#ptCard button')) && !(await p.$('#ptCard [role=switch]')));
  k.expect('client Super admin: names the product Purchase desk', (await p.textContent('#ptCard')).includes('Purchase desk'));
  k.expect('client Super admin: fits the phone', await k.fits()); await k.shot('5-client');
  await k.done();
})();
