// The Purchase & Stores app's stand-in for the full system's Drop 20 chart (tests/sim/hr20.js there). The app has no employee
// records, positions or designations of its own to hire into, so the same people are plain users with the same roles: Omana
// (owner), George (GM), Suma (store manager), Anu and Babu (storekeepers), Hema (HR manager, who only asks to buy here).
// Require lib.js first. Returns tokens (T), logins (L) and PINs (PIN) as the full system's does; E, D and P are empty.
const { signInAs } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
module.exports = function hr20(tag) {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const owner = user('Omana Owner', 'omana' + tag + '@demo.in', ['OWNER'], '371' + tag.slice(-3));
  const hr = user('Hema HR', 'hema' + tag + '@demo.in', ['HR_MGR'], '482' + tag.slice(-3));
  const T = {}, L = {}, PIN = {}, E = {}, D = {}, P = {};
  const one = (k, name, role, pin) => { L[k] = k + tag + '@demo.in'; PIN[k] = pin; T[k] = user(name, L[k], [role], pin); };
  one('gm', 'George', 'GM', '604' + tag.slice(-3));
  one('sm', 'Suma', 'STORE_MGR', '615' + tag.slice(-3));
  one('anu', 'Anu', 'STOREKEEPER', '726' + tag.slice(-3));
  one('babu', 'Babu', 'STOREKEEPER', '737' + tag.slice(-3));
  const mods = codes => ok(api('modules.apply', { changes: codes.map(c => ({ code: c, on: true })) }, dt), 'mods');
  return { dt, owner, hr, T, L, PIN, E, D, P, ok, mods, loginHr: 'hema' + tag + '@demo.in', pinHr: '482' + tag.slice(-3), loginOwner: 'omana' + tag + '@demo.in', pinOwner: '371' + tag.slice(-3) };
};
