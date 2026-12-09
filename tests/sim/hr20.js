// Shared set-up of the Drop 20 tests: a small company's chart. Omana (owner, managing director) › George (GM) › Suma (store manager,
// head of stores D4) › Anu and Babu (storekeepers); Hema is HR (HR manager, no employee record). Every employee signs in.
// Require lib.js first. Returns tokens (T), logins (L), PINs (PIN), employees (E), designations (D) and positions (P).
const { signInAs } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
module.exports = function hr20(tag, dt0) {
  const dt = dt0 || signInAs('digitrans.admin', '246810', '730519');   // dt0: a DigiTrans session already open (the PIN is changed at the first sign-in)
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const owner = user('Omana Owner', 'omana' + tag + '@demo.in', ['OWNER'], '371' + tag.slice(-3));
  const hr = user('Hema HR', 'hema' + tag + '@demo.in', ['HR_MGR'], '482' + tag.slice(-3));
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
  des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', grade: 1, head: true, role: roleId('OWNER') });
  des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', grade: 2, reportsTo: D.md, role: roleId('GM') });
  des('sm', { title: 'Stores Head', dept: 'D4', level: 'L3', grade: 3, reportsTo: D.gm, head: true, role: roleId('STORE_MGR') });
  des('sk', { title: 'Store Keeper', dept: 'D4', level: 'L4', grade: 4, reportsTo: D.sm });
  const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'ho').rows.find(s => s.name === 'Head office').id;
  const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
  pos('md', { designationId: D.md, headcount: 1, siteId: ho }); pos('gm', { designationId: D.gm, headcount: 1, siteId: ho, reportsTo: P.md });
  pos('sm', { designationId: D.sm, headcount: 1, siteId: ho, reportsTo: P.gm }); pos('sk', { designationId: D.sk, headcount: 3, siteId: ho, reportsTo: P.sm });
  const T = {}, L = {}, PIN = {}, E = {};
  const hire = (k, b, pin) => { const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2025-04-01', giveAccess: true, att: { mode: 'not_tracked' } }, b), hr), 'emp ' + k); E[k] = res.employee; L[k] = res.secrets.login; PIN[k] = pin; T[k] = signInAs(res.secrets.login, res.secrets.pin, pin); };
  hire('gm', { first: 'George', positionId: P.gm, phone: '984732' + tag.slice(-3) + '1' }, '604' + tag.slice(-3));
  hire('sm', { first: 'Suma', positionId: P.sm, phone: '984732' + tag.slice(-3) + '2' }, '615' + tag.slice(-3));
  hire('anu', { first: 'Anu', positionId: P.sk, phone: '984732' + tag.slice(-3) + '3' }, '726' + tag.slice(-3));
  hire('babu', { first: 'Babu', positionId: P.sk, phone: '984732' + tag.slice(-3) + '4' }, '737' + tag.slice(-3));
  const mods = codes => ok(api('modules.apply', { changes: codes.map(c => ({ code: c, on: true })) }, dt), 'mods');
  return { dt, owner, hr, T, L, PIN, E, D, P, ok, mods, loginHr: 'hema' + tag + '@demo.in', pinHr: '482' + tag.slice(-3), loginOwner: 'omana' + tag + '@demo.in', pinOwner: '371' + tag.slice(-3) };
};
