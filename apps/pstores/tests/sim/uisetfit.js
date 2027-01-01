// Settings on a phone: lists of choices and long setting names wrap, so nothing runs off the screen, in English and Malayalam.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const sup = ok(api('users.save', { name: 'Meera', login: 'meerafit@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'u'); const tok = signInAs('meerafit@demo.in', sup.tempPin, '471947');
  const k = await uikit('setfit');
  for (const lang of ['en', 'ml']) {
    ok(api('user.language', { lang }, tok), lang);
    await k.signIn('meerafit@demo.in', '471947'); await k.go('settings');
    k.expect(lang + ': settings are shown', await k.p.evaluate(() => document.querySelectorAll('main .line[data-f]').length) > 5);
    k.expect(lang + ': Settings fits a phone', await k.fits(), await k.p.evaluate(() => document.documentElement.scrollWidth + ' of ' + window.innerWidth));
  }
  await k.done();
})();
