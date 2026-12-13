// Drop 24.5 task 3 on screen (phone width, Malayalam): answers kept on the device (IndexedDB dt_cache).
// Purchase & Stores app: the held form is the new request (the order form is the full system's).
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
const coA = Store.find('mdm.user', x => x.login === 'asha245@demo.in')[0].company_id || Store.all('mdm.company')[0].id;
const coB = ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, ta), 'company B').id;   // Asha works in two companies
['Trader Alpha', 'Trader Beta', 'Kochi Steel'].forEach(n => ok(api('parties.save', party({ name: n, phone: '98470' + String(n.length).padStart(3, '0') + Math.floor(Math.random() * 90 + 10), ignoreDuplicates: true }), ta), n));
const log = []; const realApi = global.api; let refuse = null, sessionEnd = null, bId = null;   // refuse(action): the server answers no_access (as after a role ended)
global.api = function (a, p, t, st) { if (sessionEnd && sessionEnd(a)) return { ok: false, session: true, errors: [{ code: 'session', message: 'signin.again' }] }; if (refuse && refuse(a)) { log.push({ a, refused: true }); return { ok: false, errors: [{ code: 'no_access', message: 'msg.no_access' }] }; } const r = st === undefined ? realApi(a, p, t) : realApi(a, p, t, st); log.push({ a, sent: !!st, same: !!(r && r.same), draw: !!(r && r.draw), stamp: !!(r && r.stamp) }); return r; };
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
  k.expect('no due or credit figure is drawn from the copy (this app\'s party list carries none)', fd.rows.length > 0 && !/₹/.test(fd.text), fd.text.slice(0, 200));   // pstores: vendors only, the list shows no dues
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
  // a form drawn from a 'draw' copy (the new request's lookups) cannot be used until the full answer: nothing typed into it or saved from it
  await p.evaluate(() => openRequest()); await k.wait(1200); await k.go('home', 300);
  k.delay = 1500;
  const of = await p.evaluate(() => new Promise(res => { const t0 = performance.now(); openRequest(); (function t() { const m = document.querySelector('#app main'); if (S.page === 'requestForm' && m) return res({ ms: Math.round(performance.now() - t0), inert: m.inert }); if (performance.now() - t0 > 1200) return res({ ms: -1 }); setTimeout(t, 20); })(); }));
  k.expect('the new request form draws at once from the copy, held (inert) until the server answers', of.ms >= 0 && of.ms <= 300 && of.inert === true, of);
  await k.wait(1800); k.delay = 0;
  k.expect('… then the full answer is drawn and the form can be used', await p.evaluate(() => S.page === 'requestForm' && !document.querySelector('#app main').inert && !document.querySelector('#app main').classList.contains('dcwait')));
  await k.go('home', 300);
  const held = () => p.evaluate(() => { const m = document.querySelector('#app main'); return { page: S.page, inert: !!(m && m.inert) }; });
  // Fix round 1, Important 2: one call's answer never releases or redraws another screen. New request -> Back -> New PO within the delay
  await p.evaluate(() => newPo()); await k.wait(1200); await k.go('home', 300);
  k.delay = 1500;
  await p.evaluate(() => { openRequest(); setTimeout(() => { back(); newPo(); }, 150); }); await k.wait(1600);   // the request's answer is in, the PO's not yet
  let h = await held();
  k.expect('the request\'s answer does not release the purchase order form drawn from its copy', h.page === 'poForm' && h.inert, h);
  await k.wait(800); h = await held();
  k.expect('… its own answer does', h.page === 'poForm' && !h.inert, h);
  await k.go('home', 300);
  // New request twice: the first answer neither releases nor redraws the second
  await p.evaluate(() => { openRequest(); setTimeout(() => { back(); openRequest(); }, 150); }); await k.wait(1600);
  h = await held();
  k.expect('New request twice: the first answer does not release the second form', h.page === 'requestForm' && h.inert, h);
  await k.wait(800); h = await held();
  k.expect('… the second answer does', h.page === 'requestForm' && !h.inert, h);
  await k.go('home', 300);
  // Important 1: a form drawn from a draw copy is never left usable when the server refuses or never answers
  refuse = a => a === 'requests.get';
  await p.evaluate(() => openRequest()); await k.wait(400); h = await held();
  k.expect('(the request form is drawn from the copy and held)', h.page === 'requestForm' && h.inert, h);
  await k.wait(1500); refuse = null; h = await held();
  k.expect('refused: the form is not released; the person is back where they were, with the error', h.page === 'home' && !!(await p.$('#toasts .toast.bad')), [h, await p.textContent('#toasts')]);
  ents = await idb(p);
  k.expect('refused: the copy of that answer is dropped from the device', !ents.some(e => e.a === 'requests.get'), ents.map(e => e.a));
  await p.evaluate(() => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); });
  await p.evaluate(() => newPo()); await k.wait(400);
  k.lose = a => a === 'po.get'; await k.wait(1500); k.lose = null; h = await held();
  k.expect('no answer: the purchase order form is not released, the person is taken back with the message', h.page === 'home' && /No connection/.test(await p.textContent('#toasts')), [h, await p.textContent('#toasts')]);
  await p.evaluate(() => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); });
  // Important 3: a refused list leaves no rows of the device on screen and no copy on the device
  ents = await idb(p); k.expect('(a Parties copy is on the device)', ents.some(e => e.a === 'parties.list'));
  await p.reload(); await k.wait(1500);
  refuse = a => a === 'parties.list';
  fd = await firstDraw(p, 300);
  k.expect('(Parties drawn from the copy first)', fd.rows.length > 0, fd);
  await k.wait(1700); refuse = null;
  const rowsAfter = await p.$$eval('#plist .item b', xs => xs.length);
  ents = await idb(p);
  k.expect('refused Parties: the device\'s rows leave the screen and the error shows', rowsAfter === 0 && !!(await p.$('#toasts .toast.bad')), [rowsAfter, await p.textContent('#toasts')]);
  k.expect('refused Parties: the copy is dropped from the device', !ents.some(e => e.a === 'parties.list'), ents.map(e => e.a));
  k.delay = 0;
  await p.evaluate(() => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); });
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
  // Final fix 1: Parties and Items (draw mode, a full read each time) are asked again every 5 minutes, only while the tab is visible and
  // the person touched the page in the last 5 minutes; an idle or hidden page makes no call; coming back or touching it again after
  // more than 5 minutes asks once. The page's clock is moved on (Date.now), not waited for.
  {
    await p.evaluate(() => { window.__off = 0; const real = Date.now.bind(Date); window.__realNow = real; Date.now = () => real() + window.__off; S.dcLive.at = Date.now(); DC_.touched = Date.now(); });
    const calls = async (min, act) => { log.length = 0; await p.evaluate(m => { window.__off = m * 60000; }, min); if (act) await act(); else await p.evaluate(() => dcTick(false)); await k.wait(600); return log.filter(x => x.a === 'parties.list').length; };
    const hide = h => p.evaluate(h => { Object.defineProperty(document, 'hidden', { get: () => h, configurable: true }); Object.defineProperty(document, 'visibilityState', { get: () => h ? 'hidden' : 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
    k.expect('idle page: no call at 5 minutes', await calls(5.1) === 0);
    k.expect('idle page: no call at 10 minutes', await calls(10.1) === 0);
    k.expect('touched again after more than 5 minutes idle: one re-check', await calls(10.2, () => p.keyboard.press('Shift')) === 1);
    k.expect('… and no second call right after', await calls(10.3) === 0);
    await p.evaluate(() => { window.__off = 14 * 60000; }); await p.keyboard.press('Shift');   // in use: touched at 14 minutes
    k.expect('a touched page: one call at 5 minutes', await calls(15.4) === 1);
    k.expect('… none before the next 5 minutes', await calls(18) === 0);
    await hide(true);
    k.expect('a hidden page: no call', await calls(21, () => p.keyboard.press('Shift')) === 0 && await calls(21.1) === 0);
    k.expect('the tab visible again after more than 5 minutes: one re-check', await calls(27, () => hide(false)) === 1);
    k.expect('(the text in Find is still there)', await p.evaluate(() => document.querySelector('#pq').value) === 'Trad');
    await p.evaluate(() => { Date.now = window.__realNow; S.dcLive.at = Date.now(); DC_.touched = Date.now(); });
  }
  // 7 days
  await k.go('parties', 1200);
  await p.evaluate(u => new Promise(res => { const o = indexedDB.open('dt_cache'); o.onsuccess = () => { const db = o.result, tx = db.transaction('e', 'readwrite'); tx.objectStore('e').put({ k: 'old-copy', u: u, co: '', a: 'parties.list', seen: Date.now() - 8 * 86400000, at: Date.now() - 8 * 86400000, size: 10, data: [] }); tx.oncomplete = () => { db.close(); res(); }; }; }), aId);
  ents = await idb(p); k.expect('(an old copy is there before the reload)', ents.some(e => e.k === 'old-copy'));
  await p.reload(); await k.wait(1500);
  ents = await idb(p);
  k.expect('7 days: a copy not opened for 8 days is gone after a reload; newer ones stay', !ents.some(e => e.k === 'old-copy') && ents.some(e => e.a === 'parties.list'), ents.map(e => e.k.slice(0, 40)));
  // second user sees nothing. The first person closed the tab without signing out: their copies are on the device when the next signs in
  ents = await idb(p); bId = Store.find('mdm.user', x => x.login === 'binu245@demo.in')[0].id;
  k.expect('(the first person\'s copies are on the device)', ents.some(e => e.u === aId), ents.map(e => e.u));
  await k.signIn('binu245@demo.in', '816245');   // a fresh tab (session storage cleared), the next person signs in
  ents = await idb(p);
  k.expect('signing in leaves no copy of the first person on the device', !ents.some(e => e.u === aId), ents.map(e => e.u));
  k.delay = 1500; fd = await firstDraw(p, 300);
  k.expect('second user sees nothing: Parties draws only after the server answers', fd.rows.length === 0, fd);
  await k.wait(1800); k.delay = 0;
  k.expect('… and then the list', (await p.$$eval('#plist .item b', xs => xs.length)) > 0);
  ents = await idb(p);
  k.expect('(the second person\'s Parties copy is kept)', ents.some(e => e.u === bId && e.a === 'parties.list'), ents.map(e => e.u));
  // an ended session leaves nothing
  await k.go('home', 300); await p.reload(); await k.wait(1500); sessionEnd = a => a === 'parties.list';   // reloaded: Find's memory gone, so the server is asked
  await k.go('parties', 1500); sessionEnd = null;
  ents = await idb(p);
  k.expect('an ended session: signed out, no copy left', await p.evaluate(() => S.page) === 'signin' && ents.length === 0, ents.map(e => e.a));
  // sign-out leaves nothing
  await k.signIn('binu245@demo.in', '816245'); await k.go('parties', 1500);
  ents = await idb(p); k.expect('(copies kept again)', ents.some(e => e.u === bId));
  await p.evaluate(() => signOut()); await k.wait(800);
  ents = await idb(p);
  k.expect('sign-out leaves no copy', ents && ents.length === 0, ents && ents.map(e => e.u));
  // Sign out with the server never answering: the sign-in screen at once, nothing left on the device
  await k.signIn('binu245@demo.in', '816245'); await k.go('parties', 1500);
  ents = await idb(p); k.expect('(copies kept before signing out)', ents.some(e => e.u === bId));
  k.lose = a => a === 'auth.signOut';
  await p.evaluate(() => signOut()); await k.wait(400);
  ents = await idb(p); const so = await p.evaluate(() => ({ page: S.page, token: S.token }));
  k.expect('Sign out with no answer from the server: the sign-in screen shows and no copy is left', so.page === 'signin' && !so.token && ents && ents.length === 0, [so, ents && ents.map(e => e.a)]);
  await k.wait(500); k.lose = null;
  // the page's own sign-out (signOutLocal: an ended session, a refused sign-out) clears too, with no server call that saves
  await k.signIn('binu245@demo.in', '816245'); await k.go('parties', 1500);
  ents = await idb(p); k.expect('(copies kept again)', ents.some(e => e.u === bId));
  await p.evaluate(() => signOutLocal()); await k.wait(500);
  ents = await idb(p);
  k.expect('the page signing out by itself leaves no copy', ents && ents.length === 0, ents && ents.map(e => e.u));
  // Final fix 3: a call in flight when the person signs out that then gets no answer says nothing on the sign-in screen
  await k.signIn('binu245@demo.in', '816245'); await k.go('home', 300);
  await p.evaluate(() => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); });
  k.delay = a => a === 'me' ? 800 : 0; k.lose = a => a === 'me';
  await p.evaluate(() => { call('me', {}, function () {}); signOutLocal(); }); await k.wait(1400); k.delay = 0; k.lose = null;
  k.expect('no "No connection" on the sign-in screen for a call that was in flight when signing out', await p.evaluate(() => S.page) === 'signin' && !/No connection/.test(await p.evaluate(() => (document.querySelector('#toasts') || {}).textContent || '')), await p.evaluate(() => (document.querySelector('#toasts') || {}).textContent || ''));
  // an answer asked before the sign-out and arriving after it is not kept
  await k.signIn('binu245@demo.in', '816245'); k.delay = 1500;
  await p.evaluate(() => go('parties')); await k.wait(200);   // reloaded: the server is asked; its answer comes 1.5 s later
  await p.evaluate(() => signOutLocal()); await k.wait(2500); k.delay = 0;   // the page signs out at once (as when the server's answer to signing out never comes)
  ents = await idb(p);
  k.expect('an answer that arrives after sign-out is not kept', ents && ents.length === 0, ents && ents.map(e => e.a));
  // Fix round 2: a slow answer of the first person never lands in Find's memory or on the device for the next person
  await k.signIn('asha245@demo.in', '815245'); await k.go('parties', 1500); await k.go('home', 300);
  await p.reload(); await k.wait(1500);   // Find's memory gone: Parties asks the server
  k.delay = a => a === 'parties.list' ? 4000 : 0;
  await p.evaluate(() => go('parties')); await k.wait(300);
  await p.evaluate(() => signOut()); await k.wait(300);
  await p.fill('#login', 'binu245@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('816245'); await p.keyboard.press('Enter'); await k.wait(1500);
  k.expect('(the next person is signed in on the same page)', await p.evaluate(() => S.me && S.me.name) === 'Binu Raj');
  await k.wait(3000); k.delay = 0;   // the first person's Parties answer has landed now
  let fm = await p.evaluate(() => Object.keys(FIND_)); ents = await idb(p);
  k.expect('a late answer of the person who signed out is not kept for the next one (Find memory, device)', fm.length === 0 && !ents.some(e => e.u === aId), [fm, ents.map(e => e.u)]);
  k.expect('… nor drawn on the next person\'s screen', await p.evaluate(() => S.page) === 'home');
  // the same across a company switch
  await k.signIn('asha245@demo.in', '815245'); await k.go('parties', 1500); await k.go('home', 300);
  await p.reload(); await k.wait(1500);
  k.delay = a => a === 'parties.list' ? 4000 : 0;
  await p.evaluate(() => go('parties')); await k.wait(300);
  await p.evaluate(id => coSwitch(id), coB); await k.wait(1200);
  k.expect('(switched to the second company)', await p.evaluate(() => S.me.companyId) === coB);
  await k.wait(3000); k.delay = 0;
  fm = await p.evaluate(() => Object.keys(FIND_)); ents = await idb(p);
  k.expect('a late answer from the company left is not kept in the company switched to', fm.length === 0 && !ents.some(e => e.co === coA), [fm, ents.map(e => e.co === coA ? 'A' : 'B')]);
  fd = await firstDraw(p, 2000);
  k.expect('… and Parties in the second company shows none of the first company\'s parties', !fd.rows.includes('Trader Alpha'), fd);
  await k.go('home', 300); await p.evaluate(id => coSwitch(id), coA); await k.wait(1200);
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
