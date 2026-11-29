// Drop 19.62: what comes up for people this week, on HR's Home. Anu joined 3 years ago in 2 days' time (3 years); Biju joined a year
// ago yesterday (passed); Cyril's probation ends in 4 days; Devi's fixed term ends today; Esha joined this month (no year yet); Fazil
// left (not listed). HR sees Anu, Devi, Cyril in date order; someone without the Employees tile is not asked.
const { check, signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Hema', login: 'hema1962@demo.in', roles: ['HR_MGR'] }, dt), 'u'), hr = signInAs('hema1962@demo.in', u.tempPin, '482962');
  const co = Store.all('mdm.company')[0].id, today = dtDay_(), d = (y, n) => { const x = new Date(today.getFullYear() - y, today.getMonth(), today.getDate() + n); return x; };
  const e = (first, o) => Object.assign({ id: Utilities.getUuid(), company_id: co, first_name: first, display_name: first, employee_code: 'E-' + first, status: 'active', join_date: d(5, 0) }, o);
  // join dates far off the week so only the field under test counts
  const far = { join_date: d(4, 100) };
  Tx._raw('mdm.employee', [e('Anu', { join_date: d(3, 2) }), e('Biju', { join_date: d(1, -1) }), e('Cyril', Object.assign({ probation_end_date: d(0, 4) }, far)),
    e('Devi', Object.assign({ fixed_term_end_date: d(0, 0) }, far)), e('Esha', { join_date: d(0, -3) }), e('Fazil', { join_date: d(2, 1), status: 'exited' })]); Store.forget('mdm.employee');
  const rows = ok(api('employees.coming', {}, hr), 'c').rows;
  check('Devi today (term), Anu in 2 days (3 years), Cyril in 4 (probation)', rows.map(r => r.name + ':' + r.kind + (r.years ? r.years : '')).join(' ') === 'Devi:term Anu:anniversary3 Cyril:probation', rows);
  const k = await uikit('1962');
  ok(api('user.language', { lang: 'ml' }, hr), 'ml');
  await k.signIn('hema1962@demo.in', '482962'); await k.wait(800);
  await k.p.click('#homepeople summary'); await k.wait(200);
  const txt = await k.text();
  check('Home (Malayalam) shows the card with 3 years with us and Probation ends', txt.includes('ഈ ആഴ്ച ആളുകൾക്ക് വരാനുള്ളത്') && txt.includes('ഞങ്ങളോടൊപ്പം 3 വർഷം') && txt.includes('പ്രൊബേഷൻ അവസാനിക്കുന്നു'), txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-home');
  const s2 = ok(api('users.save', { name: 'Kumar', login: 'kumar1962@demo.in', roles: ['STORE_MGR'] }, dt), 's');
  check('a store manager cannot ask', !api('employees.coming', {}, signInAs('kumar1962@demo.in', s2.tempPin, '815962')).ok);
  done(); process.exit(process.exitCode || 0);
})();
