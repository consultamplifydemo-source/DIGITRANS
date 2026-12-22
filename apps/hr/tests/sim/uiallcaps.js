// 21 Dec 2026 (the full system's uiallcaps.js, for the HR app): a company on all capitals (text.capitals = all): text and typed numbers show
// in capitals while one types, on a desktop and a phone, also in the middle of a word (the cursor stays); e-mails, search boxes and Settings
// stay as typed; what is saved is what the field showed; the outside interviewer's page the same.
const fs = require('fs'), path = require('path');
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const s0 = ok(api('settings.list', {}, dt), 'sl').settings.find(x => x.key === 'text.capitals'); ok(api('settings.save', { key: s0.key, version: s0.version, value: 'all' }, dt), 'on');
  const mk = (name, login, roles) => ok(api('users.save', { name, login, roles }, dt), name);
  const o = mk('Omana', 'omana.ac@demo.in', ['OWNER']); const owner = signInAs('omana.ac@demo.in', o.tempPin, '471991');
  const h = mk('Hema', 'hema.ac@demo.in', ['HR_MGR']); const hr = signInAs('hema.ac@demo.in', h.tempPin, '815991');
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const md = ok(api('designations.save', { title: 'Managing Director X', dept: 'D1', level: 'L1', grade: 1, head: true, role: roleId('OWNER') }, dt), 'des').rows.find(x => /^Managing Director X$/i.test(x.title)).id;
  const pos = ok(api('positions.save', { designationId: md, headcount: 1, top: true }, owner), 'pos').saved.id;
  const e = ok(api('employees.save', { first: 'Mohan', type: 'permanent', joined: '2026-04-01', positionId: pos, phone: '9847011113' }, hr), 'new').employee;
  const k = await uikit('allcaps', { width: 1280, height: 860 }), p = k.p;
  const typeIn = async (sel, text) => { await p.fill(sel, ''); await p.focus(sel); await p.keyboard.type(text, { delay: 15 }); return p.$eval(sel, x => x.value); };
  for (const [tag, vp] of [['desktop', { width: 1280, height: 860 }], ['phone', { width: 390, height: 844 }]]) {
    await p.setViewportSize(vp); await k.signIn('hema.ac@demo.in', '815991');
    await p.evaluate(id => openEmployee(id), e.id); await k.wait(1500);
    k.expect(tag + ': "ravi kumar" shows as RAVI KUMAR while typing', await typeIn('#ef_first', 'ravi kumar') === 'RAVI KUMAR');
    await p.evaluate(() => document.querySelector('#ef_first').setSelectionRange(4, 4)); await p.keyboard.type('ndra');
    k.expect(tag + ': typing in the middle keeps the cursor', await p.$eval('#ef_first', x => x.value) === 'RAVINDRA KUMAR');
    k.expect(tag + ': from the @ on, an e-mail inside a text stays as typed', await typeIn('#ef_first', 'ask raj@demo.in now') === 'ASK RAJ@demo.in NOW');
    k.expect(tag + ': Malayalam is left as typed', await typeIn('#ef_first', 'രാമൻ') === 'രാമൻ');
    k.expect(tag + ': the work e-mail stays as typed', await typeIn('#ef_wemail', 'Ravi@demo.in') === 'Ravi@demo.in'); await p.fill('#ef_wemail', '');
    await typeIn('#ef_first', 'mohan ' + tag); await k.shot(tag + '-employee'); await p.evaluate(() => saveEmployee()); await k.wait(1500);
    k.expect(tag + ': saved as the field showed', Store.get('mdm.employee', e.id).first_name === 'MOHAN ' + tag.toUpperCase(), Store.get('mdm.employee', e.id).first_name);
    await k.go('employees', 1500);
    k.expect(tag + ': the search box keeps what is typed and finds it', await typeIn('#emp_q', 'mohan') === 'mohan' && /MOHAN/.test(await k.text()));
    k.expect(tag + ': fits the screen', await k.fits());
  }
  await k.signIn('digitrans.admin', '730519'); await k.go('settings', 1800);
  const st = await p.evaluate(() => { const x = [...document.querySelectorAll('input')].find(i => /^4\.5:outstanding,/.test(i.value)); if (!x) return null; x.focus(); x.value = '4.5:outstanding,3.5:exceeds'; x.dispatchEvent(new Event('input', { bubbles: true })); return x.value; });
  k.expect('Settings: codes stay as typed', st === '4.5:outstanding,3.5:exceeds', st);
  // the outside interviewer's page (Portal.html): an answer the server says is all capitals makes the page type in capitals
  const ext = ok(api('rec.extSave', { name: 'Dr Mathew', organisation: 'CNC Institute', phone: '9847055556', expires: dtYmd_(dtAddDays_(dtDay_(), 10)) }, hr), 'ext').rows.find(x => /mathew/i.test(x.name));
  const xtok = ok(api('rec.extLink', { id: ext.id }, hr), 'xlink').url.split('?x=')[1];
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api2(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const f = path.join(OUT, 'pageallcaps-portal.html'); fs.writeFileSync(f, fs.readFileSync(path.join(process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '../../src'), 'Portal.html'), 'utf8').replace("'<?= kind ?>'", "'x'").replace("'<?= token ?>'", "'" + xtok + "'").replace('<script>', shim));
  await p.exposeFunction('__api2', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  await p.goto('file://' + f); await k.wait(900);
  const capsSent = await p.evaluate(() => CAPS_ALL_);
  k.expect('the interviewer\'s page is told the business keeps capitals', capsSent === true, capsSent);
  await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<input id="c_note"><input id="c_email" type="email">'; document.body.appendChild(d); });
  k.expect('the interviewer\'s page: text shows in capitals', await typeIn('#c_note', 'sara khan') === 'SARA KHAN');
  k.expect('the interviewer\'s page: the e-mail stays', await typeIn('#c_email', 'sara@mail.in') === 'sara@mail.in');
  fs.unlinkSync(f);
  await k.done();
})();
