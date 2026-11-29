// Drop 19.49 on screen, phone width, Hindi: Anu's claim (lunch ₹180, scooter 42 km) shows Claim again: a new claim with the same
// purpose and lines dated today, sent as a new claim; the old one is not changed. Accounts (not Anu's) sees no Claim again.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const owner = user('Omana Owner', 'omana1949@demo.in', ['OWNER'], '371949');
  const hr = user('Hema HR', 'hema1949@demo.in', ['HR_MGR'], '482949');
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
  des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
  des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
  des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
  const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'ho').rows.find(s => s.name === 'Head office').id;
  const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
  pos('md', { designationId: D.md, headcount: 1, siteId: ho }); pos('gm', { designationId: D.gm, headcount: 1, siteId: ho }); pos('oa', { designationId: D.oa, headcount: 2, siteId: ho });
  const L = {}, T = {}, PIN = { gm: '604949', anu: '715949' };
  const hire = (k, b) => { const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true }, b), hr), 'emp ' + k); L[k] = res.secrets.login; T[k] = signInAs(res.secrets.login, res.secrets.pin, PIN[k]); return res.employee; };
  hire('gm', { first: 'George', positionId: P.gm, phone: '9847319492', joined: '2024-06-01' });
  hire('anu', { first: 'Anu', positionId: P.oa, phone: '9847319494', att: { mode: 'not_tracked' } });
  const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
  const c1 = ok(api('expclaims.save', { purpose: 'Client visit, Thrissur', lines: [{ expense_date: day(-5), kind: 'food', description: 'Lunch', amount: 180 }, { expense_date: day(-5), kind: 'own_vehicle', description: 'Scooter', km: 42 }] }, T.anu), 'c1');
  const first = Store.find('fin.expense_claim', c => c.purpose === 'Client visit, Thrissur')[0];
  ok(api('user.language', { lang: 'hi' }, T.anu), 'hi');
  const k = await uikit('1949');
  await k.signIn(L.anu, PIN.anu);
  await k.p.evaluate(id => eclOpen(id), first.id); await k.wait(1500);
  k.expect('Anu\'s claim shows Claim again (Hindi)', (await k.text()).includes('फिर से दावा करें'));
  await k.p.evaluate(() => eclAgain()); await k.wait(800);
  const f = await k.p.evaluate(() => S.ecf);
  k.expect('the new claim has the purpose and both lines, dated today, no id', !f.id && f.purpose === 'Client visit, Thrissur' && f.lines.length === 2 && f.lines.every(l => l.expense_date === f.lines[0].expense_date) && f.lines[0].expense_date === new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10) && Number(f.lines[0].amount) === 180 && Number(f.lines[1].km) === 42, f);
  k.expect('fits a phone', await k.fits()); await k.shot('1-again');
  await k.p.evaluate(() => sendClaim()); await k.wait(1500);
  const all = Store.find('fin.expense_claim', c => c.purpose === 'Client visit, Thrissur');
  k.expect('sent as a second claim; the first is unchanged', all.length === 2 && Store.get('fin.expense_claim', first.id).version === first.version, all.map(c => [c.claim_no, c.status, c.version]));
  await k.done();
})();
