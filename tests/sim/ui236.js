// Drop 23.6 on screen, phone width, Malayalam: the DigiTrans account changes the business profile on Modules and marks the profile's
// modules as pending changes (nothing switched until Update); the client's Super admin sees the profile by name, without buttons.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  ok(api('user.language', { lang: 'ml' }, dt), 'ml');
  const u = ok(api('users.save', { name: 'Ravi', login: 'ravi236@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'u'); signInAs('ravi236@demo.in', u.tempPin, '815236');
  const k = await uikit('236');
  await k.signIn('digitrans.admin', '730519');
  await k.go('modules');
  let t = await k.text();
  k.expect('the card names the profile in Malayalam (Wholesale trading)', t.includes('ബിസിനസ് പ്രൊഫൈൽ') && t.includes('മൊത്തവ്യാപാരം'));
  k.expect('no Change button until another profile is picked', !(await k.p.$('#pfSave')));
  await k.p.selectOption('#pf_code', 'M2'); await k.wait(400);
  k.expect('picking one asks why, and Change stays grey until then', !!(await k.p.$('#pf_reason')) && await k.p.$eval('#pfSave', b => b.disabled || b.classList.contains('off') || b.getAttribute('aria-disabled') === 'true'));
  await k.p.fill('#pf_reason', 'Organic manure made by a process'); await k.wait(300);
  k.expect('fits a phone with the picker open', await k.fits()); await k.shot('1-pick');
  await k.p.click('#pfSave'); await k.wait(1500);
  k.expect('the profile is changed', Store.all('mdm.company_profile')[0].profile_code === 'M2');
  t = await k.text();
  k.expect('… and the card shows Process manufacturing', t.includes('പ്രോസസ് നിർമ്മാണം'));
  const on = () => Store.all('cfg.module_switch').filter(r => String(r.is_on) === 'true').length, before = on();
  await k.p.click('#pfUse'); await k.wait(800);
  k.expect('Use this profile\'s modules marks changes and shows the Update bar', !!(await k.p.$('#modbar')) && (await k.p.$$('.item.pending')).length > 0);
  k.expect('… without switching anything yet', on() === before);
  k.expect('fits a phone with the bar', await k.fits()); await k.shot('2-marked');
  await k.p.evaluate(() => { S.modPend = {}; drawModules(); });
  await k.signIn('ravi236@demo.in', '815236');
  await k.go('modules');
  t = await k.text();
  k.expect('the Super admin sees the profile by name', t.includes('Process manufacturing') || t.includes('പ്രോസസ്'));
  k.expect('… without the picker or buttons', !(await k.p.$('#pf_code')) && !(await k.p.$('#pfUse')));
  await k.shot('3-client');
  await k.done();
})();
