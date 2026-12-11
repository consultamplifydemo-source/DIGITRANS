// Drop 19.54: who changed a setting. Meera (Super admin) changes pick.required and the RFQ delivery weight; the DigiTrans account
// changes another. settings.list names Meera on her two, nothing on the DigiTrans account's or the untouched ones; the screen's
// Only the ones changed here leaves her two.
const { check, signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Meera', login: 'meera1954@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'u'), sup = signInAs('meera1954@demo.in', u.tempPin, '471954');
  let d = ok(api('settings.list', {}, sup), 'l');
  const set = (tok, key, value) => { const x = d.settings.find(s => s.key === key); d = ok(api('settings.save', { key, version: x.version, value }, tok), key); };
  check('nothing marked changed at first', d.settings.every(s => !s.changedBy));
  // Sales app: settings of this app (the full system changes pick.required, rfq.weight_delivery and purchase.min_quotes: Purchase & Stores)
  set(sup, 'pos.credit_sales', 'yes'); set(sup, 'quote.valid_days', '30'); set(dt, 'crm.idle_days', '10');
  d = ok(api('settings.list', {}, sup), 'l2');
  const ch = d.settings.filter(s => s.changedBy).map(s => s.key + ':' + s.changedBy).sort();
  check('Meera on her two; not the DigiTrans account\'s', ch.join(' ') === 'pos.credit_sales:Meera quote.valid_days:Meera', ch);
  const k = await uikit('1954');
  ok(api('user.language', { lang: 'hi' }, sup), 'hi');
  await k.signIn('meera1954@demo.in', '471954'); await k.go('settings', 2500);
  await k.p.check('#set_ch'); await k.wait(300);
  const shown = await k.p.$$eval('.line[data-f]', l => l.filter(x => !x.hidden && !x.closest('.card').hidden).map(x => x.getAttribute('data-f')));
  check('Only the ones changed here (Hindi) leaves the two', shown.sort().join(' ') === 'pos.credit_sales quote.valid_days', shown);
  const txt = await k.text();
  check('each says Meera changed it', (txt.match(/Meera ने बदला/g) || []).length === 2, txt.slice(0, 300));
  check('fits a phone', await k.fits()); await k.shot('1-changed');
  done(); process.exit(process.exitCode || 0);
})();
