// Drop 19.47 on screen, phone width, Hindi: Users shows when each person last signed in (or not yet) and finds people by any word.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles) => ok(api('users.save', { name, login, roles }, dt), name);
  const sup = mk('Meera', 'meera1947@demo.in', ['CLIENT_SUPER']); signInAs('meera1947@demo.in', sup.tempPin, '471947');
  const a = mk('Asha', 'asha1947@demo.in', ['SALES_EXEC']); signInAs('asha1947@demo.in', a.tempPin, '581947');
  mk('Kumar', 'kumar1947@demo.in', ['STORE_MGR']);
  const list = ok(api('users.list', {}, dt), 'list').users;
  const by = n => list.find(u => u.name === n);
  const k = await uikit('1947');
  k.expect('users.list sends when Asha last signed in, nothing for Kumar', !!by('Asha').lastSeen && by('Kumar').lastSeen === '', list.map(u => [u.name, u.lastSeen]));
  ok(api('user.language', { lang: 'hi' }, signInAs('meera1947@demo.in', '471947')), 'hi');
  await k.signIn('meera1947@demo.in', '471947'); await k.go('users');
  let t = await k.text();
  k.expect('Asha: last signed in, Kumar: not signed in yet (Hindi)', t.includes('पिछली बार साइन इन') && t.includes('अभी तक साइन इन नहीं किया'), t.slice(0, 500));
  k.expect('fits a phone', await k.fits()); await k.shot('1-users');
  await k.p.fill('#uq', 'kumar'); await k.p.dispatchEvent('#uq', 'input'); await k.wait(200);
  const shown = await k.p.$$eval('#ulist .item', r => r.filter(x => !x.hidden).map(x => x.textContent));
  k.expect('searching kumar leaves only Kumar', shown.length === 1 && shown[0].includes('Kumar'), shown);
  await k.p.fill('#uq', 'sales_exec'); await k.p.dispatchEvent('#uq', 'input'); await k.wait(200);
  const byRole = await k.p.$$eval('#ulist .item', r => r.filter(x => !x.hidden).map(x => x.textContent));
  k.expect('searching a role code finds Asha', byRole.length === 1 && byRole[0].includes('Asha'), byRole);
  await k.done();
})();
