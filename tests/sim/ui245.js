// Drop 24.5 task 3 on screen (phone width, Malayalam): answers kept on the device (IndexedDB dt_cache).
// Parties (a 'draw' list: due and credit left out of the copy) draws at once on a second open while the server is slow, its figures
// shown as … until the full answer; the new item form (a 'stamp' answer) is confirmed with {same: true}; a save clears the copies;
// sign-out clears them and a second person on the same browser sees nothing of the first; the 2-minute check never touches what is
// typed in Find; a copy not opened for 8 days is gone after a reload; with no IndexedDB the screens work as before.
const { signInAs, party } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const ua = ok(api('users.save', { name: 'Asha Menon', login: 'asha245@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'ua'); const ta = signInAs('asha245@demo.in', ua.tempPin, '815245');
const ub = ok(api('users.save', { name: 'Binu Raj', login: 'binu245@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'ub'); signInAs('binu245@demo.in', ub.tempPin, '816245');
ok(api('user.language', { lang: 'ml' }, ta), 'ml');
const aId = Store.find('mdm.user', x => x.login === 'asha245@demo.in')[0].id;
['Trader Alpha', 'Trader Beta', 'Kochi Steel'].forEach(n => ok(api('parties.save', party({ name: n, phone: '98470' + String(n.length).padStart(3, '0') + Math.floor(Math.random() * 90 + 10), ignoreDuplicates: true }), ta), n));
const log = []; const realApi = global.api;
global.api = function (a, p, t, st) { const r = st === undefined ? realApi(a, p, t) : realApi(a, p, t, st); log.push({ a, sent: !!st, same: !!(r && r.same), draw: !!(r && r.draw), stamp: !!(r && r.stamp) }); return r; };
const idb = p => p.evaluate(() => new Promise(res => {
  if (!window.indexedDB) return res(null);
  const o = indexedDB.open('dt_cache'); o.onerror = () => res(null);
  o.onsuccess = () => { const db = o.result; if (!db.objectStoreNames.contains('e')) { db.close(); return res([]); } const q = db.transaction('e').objectStore('e').getAll(); q.onsuccess = () => { db.close(); res(q.result.map(e => ({ k: e.k, u: e.u, a: e.a, seen: e.seen, data: e.data }))); }; q.onerror = () => res(null); };
}));
// polls #plist every 20 ms until it holds rows; the time taken and what it showed first
const firstDraw = (p, max) => p.evaluate(max => new Promise(res => { const t0 = performance.now(); go('parties'); (function t() { const rows = [...document.querySelectorAll('#plist .item b')].map(x => x.textContent); if (rows.length || performance.now() - t0 > max) return res({ ms: Math.round(performance.now() - t0), rows, text: (document.querySelector('#plist') || {}).textContent || '' }); setTimeout(t, 20); })(); }), max);
(async () => {
  const k = await uikit('245', { width: 375, height: 812 }), p = k.p;
  await k.signIn('asha245@demo.in', '815245');
  k.expect('signed in in Malayalam', await p.evaluate(() => S.lang) === 'ml');
  await k.go('parties', 1500);
  let ents = await idb(p);
  k.expect('the Parties list is kept on the device, without its figures', ents && ents.some(e => e.a === 'parties.list' && e.u === aId) && ents.filter(e => e.a === 'parties.list').every(e => JSON.stringify(e.data).indexOf('"due":0') < 0), ents && ents.map(e => e.a));
  await k.go('home', 300);
  await p.reload(); await k.wait(1500);   // the kept lists in memory are gone; the device's copy is not
  // second open draws before the server
  k.delay = 2000; log.length = 0;
  let fd = await firstDraw(p, 1500);
  k.expect('second open draws before the server (under 300 ms with a 2 s server)', fd.ms <= 300 && fd.rows.includes('Trader Alpha'), fd);
  k.expect('its figures are shown as … until the full answer', fd.rows.length > 0 && /…/.test(fd.text), fd.text.slice(0, 200));
  console.log('time to first draw on a second open: ' + fd.ms + ' ms');
  await k.wait(2600);
  const pl = log.filter(x => x.a === 'parties.list');
  k.expect('the full Parties answer is always asked (draw mode: no stamp sent, none given)', pl.length === 1 && !pl[0].sent && !pl[0].same && pl[0].draw, pl);
  k.expect('the full answer replaced the copy', !/…/.test(await p.textContent('#plist')), await p.textContent('#plist'));
  k.delay = 0;
  // unchanged costs no read: the new item form (a stamp answer)
  // the server stamps an action once it has learned what the action reads (its first call), so the form is opened twice first
  for (let i = 0; i < 2; i++) { await p.evaluate(() => openItem()); await k.wait(1200); await k.go('home', 300); }
  log.length = 0; await p.evaluate(() => openItem()); await k.wait(1200);
  const ig = log.filter(x => x.a === 'items.get');
  k.expect('unchanged costs no read: the second open sent its stamp and got same', ig.length === 1 && ig[0].sent && ig[0].same, ig);
  k.expect('the item form is drawn and usable', await p.evaluate(() => S.page === 'itemForm' && !document.querySelector('#app main').inert));
  await k.go('home', 300);
  // a form drawn from a 'draw' copy (the new order's lookups) cannot be used until the full answer: nothing typed into it or saved from it
  await p.evaluate(() => openOrder()); await k.wait(1200); await k.go('home', 300);
  k.delay = 1500;
  const of = await p.evaluate(() => new Promise(res => { const t0 = performance.now(); openOrder(); (function t() { const m = document.querySelector('#app main'); if (S.page === 'orderForm' && m) return res({ ms: Math.round(performance.now() - t0), inert: m.inert }); if (performance.now() - t0 > 1200) return res({ ms: -1 }); setTimeout(t, 20); })(); }));
  k.expect('the new order form draws at once from the copy, held (inert) until the server answers', of.ms >= 0 && of.ms <= 300 && of.inert === true, of);
  await k.wait(1800); k.delay = 0;
  k.expect('… then the full answer is drawn and the form can be used', await p.evaluate(() => S.page === 'orderForm' && !document.querySelector('#app main').inert && !document.querySelector('#app main').classList.contains('dcwait')));
  await k.go('home', 300);
  // save clears
  const np = party({ name: 'Zenith Traders', phone: '9847012399', ignoreDuplicates: true });
  await p.evaluate(x => new Promise(res => call('parties.save', x, res, res)), np); await k.wait(300);
  ents = await idb(p);
  k.expect('a save clears the copies of this person and company', ents && !ents.some(e => e.u === aId), ents && ents.map(e => e.a));
  k.delay = 1500; fd = await firstDraw(p, 3000); k.delay = 0;
  k.expect('save clears: the new party is listed on the first draw', fd.rows.includes('Zenith Traders') && fd.ms >= 1400, fd);
  await k.wait(500);
  // refresh while typing keeps the text
  await p.focus('#pq'); await p.keyboard.type('Trad', { delay: 30 }); await k.wait(300);
  ok(api('parties.save', party({ name: 'Trader Gamma', phone: '9847055501', ignoreDuplicates: true }), dt), 'other save');
  await p.evaluate(() => dcTick(true)); await k.wait(1000);
  const box = await p.evaluate(() => ({ v: document.querySelector('#pq').value, c: document.querySelector('#pq').selectionStart, f: document.activeElement && document.activeElement.id }));
  const names = await p.$$eval('#plist .item b', xs => xs.map(x => x.textContent));
  k.expect('refresh while typing keeps the text and caret', box.v === 'Trad' && box.c === 4 && box.f === 'pq', box);
  k.expect('… and the list shows the changed answer', names.includes('Trader Gamma') && !names.includes('Kochi Steel'), names);
  k.expect('fits a phone', await k.fits()); await k.shot('1-parties');
  // 7 days
  await k.go('parties', 1200);
  await p.evaluate(u => new Promise(res => { const o = indexedDB.open('dt_cache'); o.onsuccess = () => { const db = o.result, tx = db.transaction('e', 'readwrite'); tx.objectStore('e').put({ k: 'old-copy', u: u, co: '', a: 'parties.list', seen: Date.now() - 8 * 86400000, at: Date.now() - 8 * 86400000, size: 10, data: [] }); tx.oncomplete = () => { db.close(); res(); }; }; }), aId);
  ents = await idb(p); k.expect('(an old copy is there before the reload)', ents.some(e => e.k === 'old-copy'));
  await p.reload(); await k.wait(1500);
  ents = await idb(p);
  k.expect('7 days: a copy not opened for 8 days is gone after a reload; newer ones stay', !ents.some(e => e.k === 'old-copy') && ents.some(e => e.a === 'parties.list'), ents.map(e => e.k.slice(0, 40)));
  // second user sees nothing
  await p.evaluate(() => signOut()); await k.wait(800);
  ents = await idb(p);
  k.expect('sign-out leaves no copy of the first person', ents && !ents.some(e => e.u === aId), ents && ents.map(e => e.u));
  await k.signIn('binu245@demo.in', '816245');
  k.delay = 1500; fd = await firstDraw(p, 300);
  k.expect('second user sees nothing: Parties draws only after the server answers', fd.rows.length === 0, fd);
  await k.wait(1800); k.delay = 0;
  k.expect('… and then the list', (await p.$$eval('#plist .item b', xs => xs.length)) > 0);
  ents = await idb(p);
  k.expect('the device holds no entry of the first person', !ents.some(e => e.u === aId), ents.map(e => e.u));
  // no IndexedDB
  await p.addInitScript(() => { try { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); } catch (e) {} });
  await k.signIn('asha245@demo.in', '815245');
  k.expect('(IndexedDB removed from the page)', await p.evaluate(() => !window.indexedDB));
  await k.go('parties', 1500);
  let n1 = await p.$$eval('#plist .item b', xs => xs.map(x => x.textContent));
  await k.go('home', 300); await p.evaluate(() => openItem()); await k.wait(1000); const itemOk = await p.evaluate(() => S.page === 'itemForm');
  await k.go('home', 300); await k.go('parties', 1000);
  let n2 = await p.$$eval('#plist .item b', xs => xs.map(x => x.textContent));
  k.expect('no IndexedDB: Parties and the item form work as today', n1.includes('Zenith Traders') && n2.includes('Zenith Traders') && itemOk, [n1, n2, itemOk]);
  global.api = realApi;
  await k.done();
})();
