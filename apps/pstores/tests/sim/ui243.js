// pstores port of Drop 24.3 on screen: the item picker on a purchase order line (phone, Malayalam): type with a typo, ↓ and Enter,
// the item picked last first when the box is empty, a barcode found, Esc closes; desktop width too. Include archived on Ask to buy;
// a company switch and signing out keep nothing. (The full system's order line, tickets and tasks are not in this app.)
const L = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const dt = L.signInAs('digitrans.admin', '246810', '730519');
const pexec = L.signInAs('priya243@demo.in', ok(api('users.save', { name: 'Priya Purchase', login: 'priya243@demo.in', roles: ['PURCHASE_EXEC'] }, dt), 'u').tempPin, '583243');
const acc = L.addUser(dt, 'Meera Accounts', 'meera243@demo.in', ['ACC_MGR']);
const lk = ok(api('items.get', {}, dt), 'lk'), g18 = lk.taxes.find(t => t.rate === 18).id;
const mk = (name, rate, extra) => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18, name, hsn_sac: '7326', rate, item_category_id: lk.categories[0].id }, extra || {}), dt), name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, acc), 'v ' + name); return i; };
const rack = mk('Steel rack', 250, { code: 'SR-01', barcode: '8901234567890' }), shelf = mk('Steel shelf', 180); mk('Wooden rack', 300); mk('Rope', 50);
ok(api('user.language', { lang: 'ml' }, pexec), 'ml');
const calls = [], arch = []; const realApi = global.api; global.api = function (a, p, t) { calls.push(a + (p && p.q ? ':' + p.q : '')); if (p && p.archived) arch.push(a); return realApi(a, p, t); };
(async () => {
  const k = await uikit('243'), p = k.p;
  await k.signIn('priya243@demo.in', '583243');
  await p.evaluate(() => newPo()); await k.wait(1500);
  k.expect('the item list became a Find box (the list stays underneath)', await p.$('#po_add_find') !== null && await p.$eval('#po_add', x => x.classList.contains('ifsel')));
  await p.focus('#po_add_find'); await k.wait(200);
  k.expect('on focus the list opens with items', (await p.$$('#po_add_ifl .ifo')).length >= 3);
  await p.keyboard.type('stell', { delay: 40 }); await k.wait(200);
  let opts = await p.$$eval('#po_add_ifl .ifo b', xs => xs.map(x => x.textContent));
  k.expect('a typo (stell) finds the steel items, best first', opts[0] === 'Steel rack' && opts.includes('Steel shelf') && !opts.includes('Rope'), opts);
  const sub = await p.$eval('#po_add_ifl .ifo .muted', x => x.textContent);
  k.expect('the code shown with it', sub.includes('SR-01'), sub);
  await p.keyboard.press('ArrowDown'); await k.wait(100);
  k.expect('↓ moves to the next one', await p.$eval('#po_add_ifo1', x => x.getAttribute('aria-selected')) === 'true');
  await p.keyboard.press('Enter'); await k.wait(600);
  const lines = await p.evaluate(() => S.poDraft.lines.map(l => l.item_id));
  k.expect('Enter picks the one marked: Steel shelf is on the order', lines.length === 1 && lines[0] === shelf.id, [lines, opts]);
  k.expect('the box is empty again, ready for the next item', (await p.$eval('#po_add_find', x => x.value)) === '');
  await p.click('#po_add_find'); await k.wait(200);
  opts = await p.$$eval('#po_add_ifl .ifo b', xs => xs.map(x => x.textContent));
  k.expect('the box empty: the item picked last comes first', opts[0] === 'Steel shelf', opts);
  await p.keyboard.press('Escape'); await k.wait(100);
  k.expect('Esc closes the list', await p.$eval('#po_add_ifl', x => x.hidden));
  await p.fill('#po_add_find', ''); await p.keyboard.type('8901234567890', { delay: 10 }); await k.wait(200);
  opts = await p.$$eval('#po_add_ifl .ifo b', xs => xs.map(x => x.textContent));
  k.expect('a barcode typed finds its item', opts[0] === 'Steel rack', opts);
  await p.click('#po_add_ifo0'); await k.wait(600);
  k.expect('a tap picks it', (await p.evaluate(() => S.poDraft.lines.length)) === 2 && (await p.evaluate(() => S.poDraft.lines[1].item_id)) === rack.id);
  const ml = await p.$eval('#po_add_find', x => x.placeholder);
  k.expect('in Malayalam', /[ഀ-ൿ]/.test(ml), ml);
  k.expect('fits a phone', await k.fits()); await k.shot('1-picker');
  await p.setViewportSize({ width: 1280, height: 900 }); await k.wait(300);
  await p.focus('#po_add_find'); await p.keyboard.type('wood', { delay: 30 }); await k.wait(200);
  opts = await p.$$eval('#po_add_ifl .ifo b', xs => xs.map(x => x.textContent));
  k.expect('desktop: the same picker', opts[0] === 'Wooden rack', opts);
  k.expect('the matched part is marked', (await p.$eval('#po_add_ifo0 b', x => x.innerHTML)) === '<mark>Wood</mark>en rack');
  k.expect('desktop: fits', await k.fits()); await k.shot('2-desktop');
  await p.keyboard.press('Escape'); await p.setViewportSize({ width: 390, height: 844 });
  // the purchase order's item list with a vendor's linked items: a Find box, one blank option only
  const po = await p.evaluate(() => {
    const d = { items: [{ id: 'a', name: 'Bolt' }, { id: 'b', name: 'Nut' }, { id: 'c', name: 'Washer' }], vendorItems: [{ vendorId: 'v1', itemId: 'b' }], enforceVendorItems: false };
    document.querySelector('main').insertAdjacentHTML('beforeend', '<select id="tpo">' + poItemOpts(d, { vendorPartyId: 'v1', lines: [] }) + '</select>');
    const sl = document.getElementById('tpo'); return { blanks: [].filter.call(sl.options, o => !o.value).length, first: sl.options[0].hasAttribute('data-if') };
  });
  await k.wait(300);
  k.expect('PO items with linked items: one blank option only, a Find box shown', po.blanks === 1 && po.first && await p.$('#tpo_find') !== null, po);
  k.expect('po_add is a picker too', await p.evaluate(() => IF_SEL_RX_.test('po_add')));
  // an error on a picker is marked on the Find box people see
  const bad = await p.evaluate(() => { markBad(document.getElementById('tpo')); return document.getElementById('tpo_find').classList.contains('bad'); });
  k.expect('an error on a picker marks the Find box', bad);
  // Include archived: Ask to buy and Tasks
  await k.go('requests', 1200);
  k.expect('Ask to buy has Include archived', await p.$('main .archtoggle input') !== null);
  arch.length = 0; await p.click('main .archtoggle input'); await k.wait(800);
  k.expect('ticking it asks for the archived ones too', arch.includes('requests.list'), arch);
  await p.click('main .archtoggle input'); await k.wait(400);
  // pstores: no tasks here
  // a company switch and signing out leave no kept lists, picker items or serials found
  await p.evaluate(() => { FIND_['x'] = { d: [], at: Date.now() }; FIND_['serials.find ~kept'] = { n: 'a1', rows: [{ id: 's' }], at: Date.now() }; IF_REG_['x'] = { id: 'x', name: 'X' }; });
  await p.evaluate(() => { const c0 = call; window.call = function (a, pl, done) { if (a === 'company.switch') { done(S.me); return; } return c0.apply(this, arguments); }; coSwitch('same'); window.call = c0; });
  await k.wait(800);
  k.expect('company switch: nothing kept', await p.evaluate(() => !FIND_['x'] && !FIND_['serials.find ~kept'] && !IF_REG_['x']));
  await p.evaluate(() => { FIND_['x'] = { d: [], at: Date.now() }; FIND_['serials.find ~kept'] = { n: 'a1', rows: [{ id: 's' }], at: Date.now() }; IF_REG_['x'] = { id: 'x', name: 'X' }; signOutLocal(); });
  await k.wait(300);
  k.expect('signing out: nothing kept', await p.evaluate(() => Object.keys(FIND_).length === 0 && Object.keys(IF_REG_).length === 0));
  global.api = realApi;
  await k.done();
})();
