// Drop 24.5 on screen in the HR app (phone width, Malayalam): answers kept on the device (IndexedDB dt_cache).
// The app keeps only Help (help.guide and help.topic, 'stamp' answers): a second open draws the guide at once while the server is
// slow, then the server is asked with the stamp and answers {same: true}; a topic likewise; a save clears the copies; sign-out clears
// them and a second person on the same browser sees nothing of the first; an ended session clears them; signing out with no answer
// from the server still clears; a call in flight at sign-out says nothing on the sign-in screen; a company switch drops the copies of
// the company left; a copy not opened for 8 days is gone after a reload; with no IndexedDB Help works as before.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const ua = ok(api('users.save', { name: 'Asha Menon', login: 'asha245@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'ua'); const ta = signInAs('asha245@demo.in', ua.tempPin, '815245');
const ub = ok(api('users.save', { name: 'Binu Raj', login: 'binu245@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'ub'); signInAs('binu245@demo.in', ub.tempPin, '816245');
ok(api('user.language', { lang: 'ml' }, ta), 'ml');
const aId = Store.find('mdm.user', x => x.login === 'asha245@demo.in')[0].id;
const coA = Store.all('mdm.company')[0].id;
const coB = ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, ta), 'company B').id;   // Asha works in two companies
const log = []; const realApi = global.api; let sessionEnd = null;
global.api = function (a, p, t, st) {
  if (sessionEnd && sessionEnd(a)) return { ok: false, session: true, errors: [{ code: 'session', message: 'signin.again' }] };
  const r = st === undefined ? realApi(a, p, t) : realApi(a, p, t, st);
  log.push({ a, sent: !!st, same: !!(r && r.same), stamp: !!(r && r.stamp) }); return r;
};
const idb = p => p.evaluate(() => new Promise(res => {
  if (!window.indexedDB) return res(null);
  const o = indexedDB.open('dt_cache'); o.onerror = () => res(null);
  o.onsuccess = () => { const db = o.result; if (!db.objectStoreNames.contains('e')) { db.close(); return res([]); } const q = db.transaction('e').objectStore('e').getAll(); q.onsuccess = () => { db.close(); res(q.result.map(e => ({ k: e.k, u: e.u, co: e.co, a: e.a, mode: e.mode, seen: e.seen }))); }; };
}));
// opens Help and polls every 20 ms until its panel is drawn; the time taken
const helpDraw = (p, max) => p.evaluate(max => new Promise(res => { const t0 = performance.now(); helpOpen(); (function t() { const h = document.querySelector('#help #hbody'); if ((h && h.textContent.length > 20) || performance.now() - t0 > max) return res({ ms: Math.round(performance.now() - t0), open: !!h }); setTimeout(t, 20); })(); }), max);
const shut = p => p.evaluate(() => { if (HELP.open) helpClose(); });
(async () => {
  const k = await uikit('245', { width: 375, height: 812 }), p = k.p;
  await k.signIn('asha245@demo.in', '815245');
  k.expect('signed in in Malayalam', await p.evaluate(() => S.lang) === 'ml');
  // the server stamps an action once it has learned what it reads (its first call): Help is opened twice first
  for (let i = 0; i < 2; i++) { await p.evaluate(() => { HELP.data = null; helpOpen(); }); await k.wait(1200); await shut(p); }
  let ents = await idb(p);
  k.expect('the Help guide is kept on the device as a stamp answer', ents && ents.some(e => e.a === 'help.guide' && e.u === aId && e.mode === 'stamp'), ents && ents.map(e => e.a));
  await p.reload(); await k.wait(1500);   // Help's memory is gone; the device's copy is not
  k.delay = 2000; log.length = 0;
  let hd = await helpDraw(p, 1500);
  k.expect('second open draws Help before the server (under 300 ms with a 2 s server)', hd.open && hd.ms <= 300, hd);
  console.log('time to first draw of Help on a second open: ' + hd.ms + ' ms');
  await k.wait(2600); k.delay = 0;
  let hg = log.filter(x => x.a === 'help.guide');
  k.expect('unchanged costs no read: the open sent its stamp and got same', hg.length === 1 && hg[0].sent && hg[0].same, hg);
  k.expect('fits a phone', await k.fits()); await k.shot('1-help');
  // a topic: kept, then same
  const topic = async () => { await p.evaluate(() => { HELP.body = {}; helpNeed('employees', function () { helpGo('topic', { topic: 'employees' }); }); }); await k.wait(1200); };
  await topic(); await topic();
  log.length = 0; await topic();
  const ht = log.filter(x => x.a === 'help.topic');
  k.expect('a topic opened again sends its stamp and gets same', ht.length === 1 && ht[0].sent && ht[0].same, ht);
  k.expect('… and is drawn', /\S/.test(await p.textContent('#hbody')));
  await shut(p);
  // a save clears the copies of this person and company
  await p.evaluate(x => new Promise(res => call('worksites.save', x, res, res)), { name: 'Cache Office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }); await k.wait(400);
  ents = await idb(p);
  k.expect('a save clears the copies of this person and company', ents && !ents.some(e => e.u === aId), ents && ents.map(e => e.a));
  // a company switch drops the copies of the company left
  for (let i = 0; i < 2; i++) { await p.evaluate(() => { HELP.data = null; helpOpen(); }); await k.wait(1200); await shut(p); }
  ents = await idb(p); k.expect('(copies kept again in the first company)', ents.some(e => e.u === aId && e.co === coA), ents.map(e => e.co));
  await p.evaluate(id => coSwitch(id), coB); await k.wait(1500);
  k.expect('(switched to the second company)', await p.evaluate(() => S.me.companyId) === coB);
  ents = await idb(p);
  k.expect('a company switch drops the copies of the company left', !ents.some(e => e.co === coA), ents.map(e => e.co === coA ? 'A' : 'B'));
  await p.evaluate(id => coSwitch(id), coA); await k.wait(1500);
  // 7 days
  for (let i = 0; i < 2; i++) { await p.evaluate(() => { HELP.data = null; helpOpen(); }); await k.wait(1200); await shut(p); }
  await p.evaluate(u => new Promise(res => { const o = indexedDB.open('dt_cache'); o.onsuccess = () => { const db = o.result, tx = db.transaction('e', 'readwrite'); tx.objectStore('e').put({ k: 'old-copy', u: u, co: '', a: 'help.guide', seen: Date.now() - 8 * 86400000, at: Date.now() - 8 * 86400000, size: 10 }); tx.oncomplete = () => { db.close(); res(); }; }; }), aId);
  ents = await idb(p); k.expect('(an old copy is there before the reload)', ents.some(e => e.k === 'old-copy'));
  await p.reload(); await k.wait(1500);
  ents = await idb(p);
  k.expect('7 days: a copy not opened for 8 days is gone after a reload; newer ones stay', !ents.some(e => e.k === 'old-copy') && ents.some(e => e.a === 'help.guide'), ents.map(e => e.k.slice(0, 40)));
  // the next person on the same browser sees nothing of the first (the first closed the tab without signing out)
  await k.signIn('binu245@demo.in', '816245');
  ents = await idb(p);
  k.expect('signing in leaves no copy of the first person on the device', !ents.some(e => e.u === aId), ents.map(e => e.u));
  const bId = Store.find('mdm.user', x => x.login === 'binu245@demo.in')[0].id;
  k.delay = 1500; hd = await helpDraw(p, 300); k.delay = 0;
  k.expect('the second person\'s Help waits for the server (nothing of the first drawn)', !hd.open || hd.ms > 250, hd);
  await k.wait(1800); await shut(p);
  // an ended session leaves nothing
  await p.evaluate(() => { HELP.data = null; helpOpen(); }); await k.wait(1200); await shut(p);
  ents = await idb(p); k.expect('(the second person\'s copies are kept)', ents.some(e => e.u === bId), ents.map(e => e.u));
  sessionEnd = a => a === 'help.guide'; await p.evaluate(() => { HELP.data = null; helpOpen(); }); await k.wait(1500); sessionEnd = null;
  ents = await idb(p);
  k.expect('an ended session: signed out, no copy left', await p.evaluate(() => S.page) === 'signin' && ents.length === 0, ents.map(e => e.a));
  // sign-out leaves nothing, also when the server never answers it
  await k.signIn('binu245@demo.in', '816245');
  for (let i = 0; i < 2; i++) { await p.evaluate(() => { HELP.data = null; helpOpen(); }); await k.wait(1200); await shut(p); }
  ents = await idb(p); k.expect('(copies kept before signing out)', ents.some(e => e.u === bId));
  k.lose = a => a === 'auth.signOut';
  await p.evaluate(() => signOut()); await k.wait(400);
  ents = await idb(p); const so = await p.evaluate(() => ({ page: S.page, token: S.token }));
  k.expect('Sign out with no answer from the server: the sign-in screen shows and no copy is left', so.page === 'signin' && !so.token && ents && ents.length === 0, [so, ents && ents.map(e => e.a)]);
  await k.wait(500); k.lose = null;
  // a call in flight when the person signs out that then gets no answer says nothing on the sign-in screen
  await k.signIn('binu245@demo.in', '816245'); await k.go('home', 300);
  await p.evaluate(() => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); });
  k.delay = a => a === 'me' ? 800 : 0; k.lose = a => a === 'me';
  await p.evaluate(() => { call('me', {}, function () {}); signOutLocal(); }); await k.wait(1400); k.delay = 0; k.lose = null;
  k.expect('no "No connection" on the sign-in screen for a call that was in flight when signing out', await p.evaluate(() => S.page) === 'signin' && !/No connection/.test(await p.evaluate(() => (document.querySelector('#toasts') || {}).textContent || '')));
  // an answer asked before the sign-out and arriving after it is not kept
  await k.signIn('binu245@demo.in', '816245'); k.delay = 1500;
  await p.evaluate(() => { HELP.data = null; helpOpen(); }); await k.wait(200);
  await p.evaluate(() => signOutLocal()); await k.wait(2500); k.delay = 0;
  ents = await idb(p);
  k.expect('an answer that arrives after sign-out is not kept', ents && ents.length === 0, ents && ents.map(e => e.a));
  // no IndexedDB
  await p.addInitScript(() => { try { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); } catch (e) {} });
  await k.signIn('asha245@demo.in', '815245');
  k.expect('(IndexedDB removed from the page)', await p.evaluate(() => !window.indexedDB));
  hd = await helpDraw(p, 2000); await shut(p);
  const h2 = await helpDraw(p, 2000);
  k.expect('no IndexedDB: Help opens as today', hd.open && h2.open, [hd, h2]);
  global.api = realApi;
  await k.done();
})();
