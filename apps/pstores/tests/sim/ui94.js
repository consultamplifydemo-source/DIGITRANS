// Drop 9.4 in the real page, on a phone: the storekeeper starts a full count of the main store (blind, frozen), counts the
// lines place by place, adds goods found and sends it; the store manager sees the differences, asks for one line to be
// counted again, then closes the count and the difference posts as a stock adjustment; the cycle plan shows the items with
// their class and starts today's cycle count. Malayalam captions on the count.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { smgr: ['Suresh Stores', 'suresh@demo.in', ['STORE_MGR']], store: ['Kumar Store', 'kumar@demo.in', ['STOREKEEPER']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']], sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const mk = (name, rate) => { const i = ok(api('items.save', { name, base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: g18, rate }, dt), name).item; ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'); return i; };
  const bolt = mk('Bolt', 15), nut = mk('Nut', 3), washer = mk('Washer', 2);
  const user = Auth.context(Store.get('mdm.user', ok(api('me', {}, tok.smgr), 'me').id), Store.all('mdm.company')[0], '');
  const main = dtMainStore_(user);
  const loc = b => ok(api('locations.save', b, tok.smgr), b.name).saved;
  const area = loc({ name: 'Area A', code: 'A', kind: 'area', parent_id: main }), b1 = loc({ name: 'Bin 1', code: 'A-B1', kind: 'bin', parent_id: area });
  ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 10 }, dt), 'ob');
  ok(api('items.opening', { id: nut.id, qty: 300, unit_cost: 2 }, dt), 'on');
  ok(api('items.opening', { id: washer.id, qty: 50, unit_cost: 1 }, dt), 'ow');
  ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: bolt.id, to_location_id: b1, qty: 100 }] }, tok.store), 'put');
  const st = ok(api('settings.list', {}, tok.sup), 's').settings.find(x => x.key === 'stock.adjust_approval_above');
  ok(api('settings.save', { key: st.key, version: st.version, value: '1000' }, tok.sup), 'limit');
  const onHand = (item, l) => Store.find('purchase.stock_balance', b => b.item_id === item.id && b.location_id === l).reduce((s, b) => s + Number(b.on_hand), 0);

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page94.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  // Purchase & Stores port: messages stay until tapped (Drop 17.8), so they are tapped away before each click, as a person would;
  // an item list behind its Find box (Drop 24.3) is visually hidden, so a pick goes to the list itself, as ifPick does.
  const sel0 = p.selectOption.bind(p); p.selectOption = (sel, v, o) => sel0(sel, v, Object.assign({ force: true }, o));
  // messages stay until tapped (Drop 17.8) and can sit over the tabs: tap them away before each click, as a person would
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async login => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = () => p.textContent('main');
  const tile = async name => { await p.evaluate(() => go('home', true)); await wait(600); await toTile(p, name); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(900); };
  const shot = n => p.screenshot({ path: path.join(OUT, 'a94-' + n + '.png'), fullPage: true });
  const lineIdx = async (item, place) => p.evaluate(([i, pl]) => S.pcv.lines.findIndex(l => l.item === i && l.place.endsWith(pl)), [item, place]);

  // ---------- 1. The storekeeper starts a full count
  await as('kumar@demo.in');
  await tile('Stock counts');
  expect('the Stock counts page opens with the start card and no counts yet', (await text()).includes('Start a count') && (await text()).includes('No counts yet'));
  expect('a full count is blind and frozen by the settings (both ticked)', await p.$eval('#pc_blind', x => x.checked) && await p.$eval('#pc_freeze', x => x.checked));
  await p.selectOption('#pc_kind', 'spot_check'); await wait(300);
  expect('a spot check asks for the items and is not frozen', await p.$('#pc_it0') !== null && !(await p.$eval('#pc_freeze', x => x.checked)));
  await p.selectOption('#pc_kind', 'full_count'); await wait(300);
  await p.selectOption('#pc_place', main);
  await shot('1-start');
  expect('the start card fits a phone', await fits());
  await p.click('main button[onclick="startCount()"]'); await wait(1200);
  expect('the count opens: three lines grouped by place, nothing of the book shown, the freeze said',
    await p.evaluate(() => S.pcv && S.pcv.lines.length === 3) && (await text()).includes('Main store › Area A › Bin 1') && !(await text()).includes('Book') && (await text()).includes('until the count is sent'));
  const cnt = await p.evaluate(() => S.pcv.id);
  expect('while counting, goods in the store do not move', !api('putaway.save', { from_location_id: main, lines: [{ item_id: nut.id, to_location_id: b1, qty: 1 }] }, tok.store).ok);
  await p.fill('#pc_q' + await lineIdx('Nut', 'Main store'), '301');
  await p.click('main button[onclick="saveCounts()"]'); await wait(900);
  expect('Save the counts keeps what was typed: 2 left', await p.evaluate(() => S.pcv.left === 2) && (await text()).includes('2 left to count'));
  await p.fill('#pc_q' + await lineIdx('Washer', 'Main store'), '50');
  await p.fill('#pc_q' + await lineIdx('Bolt', 'Bin 1'), '100');
  await p.click('main button.linkbtn:has-text("Add goods found here")'); await wait(400);
  expect('adding goods found keeps the numbers already typed', await p.$eval('#pc_q' + await lineIdx('Washer', 'Main store'), x => x.value) === '50');
  await p.selectOption('#pf_it0', washer.id); await wait(400);
  await p.selectOption('#pf_pl0', b1); await p.fill('#pf_q0', '4');
  await shot('2-counting');
  expect('the counting screen fits a phone', await fits());
  await p.click('main button[onclick="countSubmit()"]'); await wait(1200);
  expect('Send for checking saves and sends: being checked, 4 lines', await p.evaluate(() => S.pcv.status === 'in_review' && S.pcv.lines.length === 4) && Store.get('purchase.physical_count', cnt).status === 'in_review');
  expect('the freeze has ended', api('putaway.save', { from_location_id: main, lines: [{ item_id: nut.id, to_location_id: b1, qty: 1 }] }, tok.store).ok);

  // ---------- 2. The store manager checks it
  await as('suresh@demo.in');
  await p.evaluate(id => openCount(id), cnt); await wait(1000);
  expect('the reviewer sees book, count and difference: nuts over 1, washers found over 4 (marked Check this)',
    (await text()).includes('Book 300') && (await text()).includes('Over 1') && (await text()).includes('Over 4') && (await text()).includes('Check this'));
  expect('the marked line is ticked for a recount', await p.$eval('#pc_rc' + await lineIdx('Washer', 'Bin 1'), x => x.checked) && !(await p.$eval('#pc_rc' + await lineIdx('Nut', 'Main store'), x => x.checked)));
  await shot('3-review');
  expect('the review screen fits a phone', await fits());
  await p.click('main button[onclick="pcRecount()"]'); await wait(1000);
  expect('Ask to count again: back to counting with one line to count again', await p.evaluate(() => S.pcv.status === 'counting' && S.pcv.lines.filter(l => l.status === 'recount').length === 1));
  await as('kumar@demo.in');
  await p.evaluate(id => openCount(id), cnt); await wait(1000);
  const wi = await lineIdx('Washer', 'Bin 1');
  expect('the counter sees the line to count again, empty', (await text()).includes('Count again') && await p.$eval('#pc_q' + wi, x => x.value) === '');
  await p.fill('#pc_q' + wi, '5');
  await p.click('main button[onclick="countSubmit()"]'); await wait(1200);
  await as('suresh@demo.in');
  await p.evaluate(id => openCount(id), cnt); await wait(1000);
  expect('after the recount: first count 4, now 5', (await text()).includes('First count 4') && (await text()).includes('Over 5'));
  await p.fill('#pc_note', 'Year-end count');
  await p.click('main button[onclick="pcClose()"]'); await wait(1200);
  expect('closed: the differences posted as a stock adjustment (₹2 + ₹5 found)', await p.evaluate(() => S.pcv.status === 'closed' && !!S.pcv.adjustment) && onHand(washer, b1) === 5 && Store.get('purchase.physical_count', cnt).status === 'closed');
  expect('the count shows its adjustment', (await text()).includes('ADJ/'));

  // ---------- 3. The cycle plan
  Tx.run('test_use', user, tx => Stock.move(tx, user, [{ movement_type: 'issue_internal', date: new Date(), item_id: bolt.id, location_id: area, qty_out: 30, source_table: 'test', source_id: Utilities.getUuid() }]));
  Tx.run('test_last', user, tx => { tx.update('mdm.item', bolt.id, { last_counted_on: '' }); });
  await tile('Stock counts');
  await p.click('main [role=tab]:has-text("Cycle plan")'); await wait(900);
  await p.click('main button[onclick="pcAbc()"]'); await wait(900);
  expect('the plan lists the items with their class; bolts (A, never counted) are due', (await text()).includes('Bolt') && (await text()).includes('Never counted') && await p.evaluate(() => S.pcp.rows.find(r => r.name === 'Bolt').cls === 'A'));
  await shot('4-plan');
  expect('the plan fits a phone', await fits());
  await p.click('main button[onclick="pcFromPlan()"]'); await wait(1200);
  expect('Count today\'s items starts a cycle count of the bolts', await p.evaluate(() => S.pcv.kind === 'cycle_count' && S.pcv.scope === 'Cycle plan' && S.pcv.lines.every(l => l.item === 'Bolt')));

  // ---------- 4. Malayalam
  ok(api('user.language', { lang: 'ml' }, tok.smgr), 'ml');
  await as('suresh@demo.in');
  await p.evaluate(id => openCount(id), cnt); await wait(1000);
  expect('the count in Malayalam fits a phone', (await p.textContent('body')).includes('എണ്ണിയത്') && await fits());
  await shot('5-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1;   // a failed expectation fails the run
})();
