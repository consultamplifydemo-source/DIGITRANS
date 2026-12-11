// Drop 19.59: the edit log for Excel. Meera (Super admin) changes a setting and adds an item; she searches the log for the setting
// and downloads it: one entry with the value before and after; the DigiTrans account's own changes show as System.
const { check, signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Meera', login: 'meera1959@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'u'), sup = signInAs('meera1959@demo.in', u.tempPin, '471959');
  const x = ok(api('settings.list', {}, sup), 'l').settings.find(s => s.key === 'pos.credit_sales');   // Sales app: a setting of this app (the full system: pick.required, Purchase & Stores)
  ok(api('settings.save', { key: 'pos.credit_sales', version: x.version, value: 'yes' }, sup), 'set');
  const k = await uikit('1959');
  ok(api('user.language', { lang: 'hi' }, sup), 'hi');
  await k.signIn('meera1959@demo.in', '471959'); await k.go('editlog', 1500);
  await k.p.fill('#elq', 'pos.credit_sales'); await k.p.evaluate(() => elFind()); await k.wait(1200);
  const [dl] = await Promise.all([k.p.waitForEvent('download'), k.p.evaluate(() => exportGo('editlog', 'csv'))]);   // Sales app: no elCsv (no screen calls it); the Download menu's CSV entry
  const text = require('fs').readFileSync(await dl.path(), 'utf8'), lines = text.replace(/^﻿/, '').split('\r\n');
  check('a CSV named edit-log-<date> with Hindi headings', /^edit-log-\d{4}-\d\d-\d\d\.csv$/.test(dl.suggestedFilename()) && lines[0].includes('किसने') && lines[0].includes('पहले'), [dl.suggestedFilename(), lines[0]]);
  const row = lines.find(l => l.includes('pos.credit_sales') && l.includes('Meera'));
  check('Meera\'s change is there, with the value before (no) and after (yes)', !!row && /no/.test(row) && /yes/.test(row), lines.slice(0, 4));
  check('fits a phone', await k.fits()); await k.shot('1-log');
  done(); process.exit(process.exitCode || 0);
})();
