// Drop 23.10 on screen, phone width, Malayalam: the DigiTrans account names the browser tab and uploads an icon on the Company page,
// then makes the icon from the logo and removes it.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const fs = require('fs'), path = require('path');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  ok(api('user.language', { lang: 'ml' }, dt), 'ml');
  const co = Store.all('mdm.company')[0].id;
  const file = path.join(require('os').tmpdir(), 'dt-tab-icon.png'); fs.writeFileSync(file, Buffer.from(PNG, 'base64'));
  const k = await uikit('2310');
  await k.signIn('digitrans.admin', '730519');
  await k.go('company');
  let t = await k.text();
  k.expect('the Company page has the Browser tab card in Malayalam', t.includes('ബ്രൗസർ ടാബ്') && !!(await k.p.$('#c_tab_title')));
  k.expect('… no icon yet: Google\'s icon for now, no Remove', t.includes('Google-ന്റെ ഐക്കൺ') && !(await k.p.$('#c_tab_rm')));
  await k.p.fill('#c_tab_title', 'ABTEC Purchase'); await k.wait(200);
  await k.p.click('#c_tab_save'); await k.wait(1200);
  k.expect('the tab name is saved', dtTabSetting_(co, 'brand.tab_title') === 'ABTEC Purchase' && (await k.p.inputValue('#c_tab_title')) === 'ABTEC Purchase');
  await k.p.setInputFiles('#c_tabicon', file); await k.wait(1500);
  const id1 = dtTabSetting_(co, 'brand.tab_icon');
  k.expect('an uploaded picture becomes the icon, shown on the card with Remove', !!id1 && !!(await k.p.$('#c_tab_icon img')) && !!(await k.p.$('#c_tab_rm')));
  k.expect('fits a phone', await k.fits()); await k.shot('1-card');
  await k.p.click('#c_tab_rm'); await k.wait(1200);
  k.expect('Remove the icon takes it off', !dtTabSetting_(co, 'brand.tab_icon') && !(await k.p.$('#c_tab_icon img')));
  await k.done();
})();
