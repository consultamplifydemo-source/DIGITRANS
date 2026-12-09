// Drop 24.3 on screen. The item picker on an order line (phone, Malayalam): type with a typo, ↓ and Enter, the line priced as before,
// the item picked last first when the box is empty, a barcode found, stock and price shown, Esc closes; desktop width too.
// A slow list (tickets) now filters with no server call per key; Include archived on Ask to buy and Tasks.
require('./lib.js');
const uikit = require('./uikit.js');
const s19 = require('./sales19.js')('2430');
const { dt, tok, ok, cust } = s19;
const lk = ok(api('items.get', {}, dt), 'lk'), g18 = lk.taxes.find(t => t.rate === 18).id;
const mk = (name, rate, extra) => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18, name, hsn_sac: '7326', rate, item_category_id: lk.categories[0].id }, extra || {}), dt), name).item; ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v' + name); return i; };
const rack = mk('Steel rack', 250, { code: 'SR-01', barcode: '8901234567890' }), shelf = mk('Steel shelf', 180), wood = mk('Wooden rack', 300);
ok(api('items.opening', { id: rack.id, qty: 40, unit_cost: 100 }, tok.store), 'op');
ok(api('user.language', { lang: 'ml' }, tok.exec), 'ml');
ok(api('modules.apply', { changes: ['X3', 'TKT', 'X5'].map(c => ({ code: c, on: true })) }, dt), 'mods');
['Pump does not start', 'Motor noise', 'Pump leaks water'].forEach(sj => ok(api('ticket.save', { partyId: cust.partyId, subject: sj, kind: 'complaint', priority: 'normal' }, tok.exec), sj));
const exU = Store.find('mdm.user', x => x.login === s19.login('exec'))[0];
let tk = ok(api('tasks.save', { title: 'Old stock check', assigneeId: exU.id }, tok.exec), 'task').task;
tk = ok(api('tasks.move', { id: tk.id, version: tk.version, to: 'done' }, tok.exec), 'done').task;
ok(api('archive.record', { table: 'wf.task', id: tk.id }, dt), 'arch task');
ok(api('tasks.save', { title: 'New stock check', assigneeId: exU.id }, tok.exec), 'task2');
const calls = [], arch = []; const realApi = global.api; global.api = function (a, p, t) { calls.push(a + (p && p.q ? ':' + p.q : '')); if (p && p.archived) arch.push(a); return realApi(a, p, t); };
(async () => {
  const k = await uikit('243'), p = k.p;
  await k.signIn(s19.login('exec'), s19.pin.exec);
  await p.evaluate(() => openOrder()); await k.wait(1500);
  await p.selectOption('#o_cust', cust.id); await p.evaluate(() => { S.ordCust = v('o_cust'); drawOrderLines(); }); await k.wait(400);
  k.expect('the item list became a Find box (the list stays underneath)', await p.$('#o_add_find') !== null && await p.$eval('#o_add', x => x.classList.contains('ifsel')));
  await p.focus('#o_add_find'); await k.wait(200);
  k.expect('on focus the list opens with items', (await p.$$('#o_add_ifl .ifo')).length >= 3);
  await p.keyboard.type('stell', { delay: 40 }); await k.wait(200);
  let opts = await p.$$eval('#o_add_ifl .ifo b', xs => xs.map(x => x.textContent));
  k.expect('a typo (stell) finds the steel items, best first', opts[0] === 'Steel rack' && opts.includes('Steel shelf') && !opts.includes('Rope'), opts);
  const sub = await p.$eval('#o_add_ifl .ifo .muted', x => x.textContent);
  k.expect('code, stock and price shown with it', sub.includes('SR-01') && sub.includes('40') && sub.includes('₹250'), sub);
  await p.keyboard.press('ArrowDown'); await k.wait(100);
  k.expect('↓ moves to the next one', await p.$eval('#o_add_ifo1', x => x.getAttribute('aria-selected')) === 'true');
  await p.keyboard.press('Enter'); await k.wait(600);
  let lines = await p.evaluate(() => S.ordLines.map(l => l.item_id));
  k.expect('Enter picks the one marked: Steel shelf is on the order', lines.length === 1 && lines[0] === shelf.id, [lines, opts]);
  const ol = await p.textContent('#olines');
  k.expect('the line is priced as before (₹180)', ol.includes('180'), ol.slice(0, 200));
  k.expect('the box is empty again, ready for the next item', (await p.$eval('#o_add_find', x => x.value)) === '');
  await p.click('#o_add_find'); await k.wait(200);
  opts = await p.$$eval('#o_add_ifl .ifo b', xs => xs.map(x => x.textContent));
  k.expect('the box empty: the item picked last comes first', opts[0] === 'Steel shelf', opts);
  await p.keyboard.press('Escape'); await k.wait(100);
  k.expect('Esc closes the list', await p.$eval('#o_add_ifl', x => x.hidden));
  await p.fill('#o_add_find', ''); await p.keyboard.type('8901234567890', { delay: 10 }); await k.wait(200);
  opts = await p.$$eval('#o_add_ifl .ifo b', xs => xs.map(x => x.textContent));
  k.expect('a barcode typed finds its item', opts[0] === 'Steel rack', opts);
  await p.click('#o_add_ifo0'); await k.wait(600);
  k.expect('a tap picks it', (await p.evaluate(() => S.ordLines.length)) === 2);
  const ml = await p.$eval('#o_add_find', x => x.placeholder);
  k.expect('in Malayalam', /[ഀ-ൿ]/.test(ml), ml);
  k.expect('fits a phone', await k.fits()); await k.shot('1-picker');
  await p.setViewportSize({ width: 1280, height: 900 }); await k.wait(300);
  await p.focus('#o_add_find'); await p.keyboard.type('wood', { delay: 30 }); await k.wait(200);
  opts = await p.$$eval('#o_add_ifl .ifo b', xs => xs.map(x => x.textContent));
  k.expect('desktop: the same picker', opts[0] === 'Wooden rack', opts);
  k.expect('the matched part is marked', (await p.$eval('#o_add_ifo0 b', x => x.innerHTML)) === '<mark>Wood</mark>en rack');
  k.expect('desktop: fits', await k.fits()); await k.shot('2-desktop');
  await p.keyboard.press('Escape'); await p.setViewportSize({ width: 390, height: 844 });
  // a slow list now filters here: tickets
  calls.length = 0; await k.go('tickets', 1500);
  k.expect('Tickets: opening asks the server once', calls.filter(c => c.startsWith('ticket.home')).length === 1, calls);
  const n0 = calls.length; await p.focus('#tt_q'); await p.keyboard.type('pump', { delay: 40 }); await k.wait(400);
  let tt = await p.$$eval('main .item b', xs => xs.map(x => x.textContent));
  k.expect('Tickets: typing asks the server nothing', calls.length === n0, calls.slice(n0));
  k.expect('Tickets: only the pump tickets', tt.length === 2 && tt.every(t => /Pump/.test(t)), tt);
  await p.fill('#tt_q', ''); await p.focus('#tt_q'); await p.keyboard.type('moter', { delay: 40 }); await k.wait(400);
  tt = await p.$$eval('main .item b', xs => xs.map(x => x.textContent));
  k.expect('Tickets: a typo forgiven (moter)', tt.length === 1 && tt[0] === 'Motor noise' && calls.length === n0, tt);
  k.expect('Tickets: the box keeps its words and focus', (await p.$eval('#tt_q', x => x.value)) === 'moter' && await p.evaluate(() => document.activeElement.id === 'tt_q'));
  // only the list is drawn again: the Find box stays the same node, and a composition (an Indic keyboard) is never broken
  await p.evaluate(() => { window.__tt = document.getElementById('tt_q'); });
  await p.keyboard.press('Backspace'); await p.keyboard.type('r', { delay: 40 }); await k.wait(400);
  k.expect('Tickets: the Find box is the same node after typing (not drawn again)', await p.evaluate(() => document.getElementById('tt_q') === window.__tt));
  await p.evaluate(() => { const b = document.getElementById('tt_q'); b.value = ''; b.dispatchEvent(new Event('input', { bubbles: true })); }); await k.wait(400);
  // a keyboard that composes (Gboard composes English words too): letters filter as they arrive, the box stays the same node
  await p.evaluate(() => { const b = document.getElementById('tt_q'); window.__tt = b; b.focus(); b.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })); b.value = 'pump'; b.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true })); });
  await k.wait(500);
  tt = await p.$$eval('main .item b', xs => xs.map(x => x.textContent));
  k.expect('composing: the letters filter as they arrive (2 pump tickets), the box the same node, still focused', tt.length === 2 && await p.evaluate(() => document.getElementById('tt_q') === window.__tt && document.activeElement === window.__tt), tt);
  await p.evaluate(() => { const b = document.getElementById('tt_q'); b.value = 'motor'; b.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true })); });
  await k.wait(500);
  tt = await p.$$eval('main .item b', xs => xs.map(x => x.textContent));
  k.expect('a composition never ended: the next input still filters (motor), the box the same node', tt.length === 1 && tt[0] === 'Motor noise' && await p.evaluate(() => document.getElementById('tt_q') === window.__tt), tt);
  await p.evaluate(() => { const b = document.getElementById('tt_q'); b.value = 'pump'; b.dispatchEvent(new Event('input', { bubbles: true })); }); await k.wait(500);
  tt = await p.$$eval('main .item b', xs => xs.map(x => x.textContent));
  k.expect('and a plain input after it filters too', tt.length === 2, tt);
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
  await k.go('tasks', 1500);
  let tks = await p.$$eval('main .item b', xs => xs.map(x => x.textContent));
  k.expect('Tasks: the archived task is not listed', !tks.includes('Old stock check') && tks.includes('New stock check'), tks);
  k.expect('Tasks has Include archived', await p.$('main .archtoggle input') !== null);
  await p.click('main .archtoggle input'); await k.wait(1000);
  tks = await p.$$eval('main .item b', xs => xs.map(x => x.textContent));
  k.expect('ticked: the archived task shows, marked', tks.includes('Old stock check') && (await p.textContent('main')).includes(await p.evaluate(() => I('archive').caption)), tks);
  k.expect('fits a phone', await k.fits()); await k.shot('3-tasks');
  await p.click('main .archtoggle input'); await k.wait(800);
  tks = await p.$$eval('main .item b', xs => xs.map(x => x.textContent));
  k.expect('unticked: gone again', !tks.includes('Old stock check'), tks);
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
