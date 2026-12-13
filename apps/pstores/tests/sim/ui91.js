// Drop 9.1 in the real page, on a phone: the store manager sets up an area and bins on Locations; the storekeeper puts goods
// away into the suggested bin, moves stock within the branch and sends goods to another branch with a delivery challan; a second
// storekeeper counts them in short; an adjustment waits in Approvals and the store manager approves it. Malayalam captions.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], smgr: ['Suresh Stores', 'suresh@demo.in', ['STORE_MGR']], store: ['Kumar Store', 'kumar@demo.in', ['STOREKEEPER']],
    store2: ['Lata Store', 'lata@demo.in', ['STOREKEEPER']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: g18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'); return Store.get('mdm.item', i.id); };
  const bolt = mk({ name: 'Steel bolt M8', rate: 12 });
  ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 10 }, dt), 'open');
  const main = Store.find('mdm.location', l => !l.parent_id && String(l.holds_stock) !== 'false')[0];
  const bal = loc => Store.find('purchase.stock_balance', x => x.item_id === bolt.id && x.location_id === loc).reduce((s, x) => s + Number(x.on_hand), 0);

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page91.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  // Purchase & Stores port: messages stay until tapped (Drop 17.8), so they are tapped away before each click, as a person would;
  // an item list behind its Find box (Drop 24.3) is visually hidden, so a pick goes to the list itself, as ifPick does.
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  const sel0 = p.selectOption.bind(p); p.selectOption = (sel, v, o) => sel0(sel, v, Object.assign({ force: true }, o));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async login => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = () => p.textContent('main');
  const tile = async name => { await p.evaluate(() => go('home', true)); await wait(600); await toTile(p, name); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(900); };
  const shot = n => p.screenshot({ path: path.join(OUT, 'a91-' + n + '.png'), fullPage: true });
  const dis = sel => p.$eval(sel, x => x.disabled);

  // ---------- 1. Locations: the store manager adds an area and two bins
  await as('suresh@demo.in');
  await tile('Locations');
  expect('Locations lists the main store', (await text()).includes(main.name) && (await text()).includes('Main store'));
  await p.click('main button[aria-label^="Add inside ' + main.name + '"]'); await wait(500);
  expect('a new place inside a store starts as an area, with Save grey until something is typed', await p.$eval('#lc_kind', x => x.value) === 'area' && await dis('.sheet .btn[onclick="saveLocation()"]'));
  await p.fill('#lc_name', 'Area A'); await p.fill('#lc_code', 'A'); await p.selectOption('#lc_cls', 'dry_ambient'); await p.fill('#lc_tmin', '15'); await p.fill('#lc_tmax', '30');
  await p.click('.sheet .btn[onclick="saveLocation()"]'); await wait(900);
  const area = Store.find('mdm.location', l => l.name === 'Area A')[0];
  expect('saved inside the main store, built for dry room temperature', area && area.parent_id === main.id && area.storage_class === 'dry_ambient' && Number(area.temp_max_c) === 30);
  for (const [n, c, cap] of [['Bin 1', 'A-B1', '100'], ['Bin 2', 'A-B2', '50']]) {
    await p.click('main button[aria-label="Add inside Area A"]'); await wait(500);
    await p.selectOption('#lc_kind', 'bin'); await p.fill('#lc_name', n); await p.fill('#lc_code', c); await p.fill('#lc_cap', cap); await p.selectOption('#lc_capu', 'NOS');
    await p.click('.sheet .btn[onclick="saveLocation()"]'); await wait(900);
  }
  const bin1 = Store.find('mdm.location', l => l.name === 'Bin 1')[0], bin2 = Store.find('mdm.location', l => l.name === 'Bin 2')[0];
  expect('two bins inside the area, with their capacity in pieces', bin1 && bin2 && bin1.parent_id === area.id && Number(bin2.capacity) === 50 && bin2.capacity_uom === 'NOS');
  const m1 = await text();
  expect('the list shows the tree with codes and what the area is built for', m1.includes('Area A') && m1.includes('A-B1') && m1.includes('Dry, room temperature'));
  expect('Locations fits a phone', await fits());
  await shot('1-locations');
  await p.click('main button[aria-label="In stock here"]'); await wait(600);
  expect('the store shows its stock, including what is inside it', (await p.textContent('.sheet')).includes('Steel bolt M8') && (await p.textContent('.sheet')).includes('100'));
  await p.click('.sheet .iconbtn'); await wait(300);

  // ---------- 2. Put away: the storekeeper takes the suggested bin
  await as('kumar@demo.in');
  await tile('Put away');
  expect('the bolts wait to be put away in the main store', (await text()).includes('Steel bolt M8') && (await text()).includes('Waiting to be put away'));
  expect('Bin 1 is suggested (empty, room for 100); Bin 2 (50) does not fit all 100', await p.$eval('#pab0_0', x => x.value) === bin1.id);
  await p.fill('#paq0_0', '70');
  await p.click('main button[aria-label="Split into another bin"]'); await wait(400);
  await p.selectOption('#pab0_1', bin2.id); await p.fill('#paq0_1', '30');
  await shot('2-putaway');
  await p.click('main .btn[onclick="doPutaway(0)"]'); await wait(1000);
  expect('put away: 70 in Bin 1, 30 in Bin 2, none left in the store', bal(bin1.id) === 70 && bal(bin2.id) === 30 && bal(main.id) === 0);
  expect('nothing waits any more', (await text()).includes('Nothing is waiting to be put away'));

  // ---------- 3. Move stock within the branch
  const yard = ok(api('locations.save', { name: 'Yard store', code: 'Y', kind: 'store' }, tok.smgr), 'yard').saved;
  await tile('Move stock');
  expect('Move stock opens on the form, Within the branch chosen', (await text()).includes('Within the branch') && await p.getAttribute('main .chips button[aria-pressed="true"]', 'onclick').then(x => /in_branch/.test(x)));
  await p.selectOption('#tr_from', main.id); await wait(700);
  expect('picking where from lists what is free there, from its bins: 100', (await p.textContent('#tr_it0')).includes('Steel bolt M8 · 100'));
  await p.selectOption('#tr_it0', bolt.id); await wait(300); await p.fill('#tr_q0', '20'); await p.selectOption('#tr_to', yard);
  await p.click('main .btn[onclick="sendTransfer()"]'); await wait(1000);
  expect('moved at once; the transfer shows posted', (await text()).includes('Posted') && bal(yard) === 20 && bal(bin1.id) === 50);
  expect('the transfer view fits a phone', await fits());
  await shot('3-moved');

  // ---------- 4. To another branch: delivery challan, counted in short
  ok(api('company.save', Object.assign({}, ok(api('company.get', {}, tok.sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), tok.sup), 'pan');
  const br2 = ok(api('branches.save', { name: 'Coimbatore depot', branch_type: 'warehouse', gstin: '33AAACD1234E1Z5', address_line1: 'SIDCO', city: 'Coimbatore', state_code: '33', pin_code: '641021' }, tok.sup), 'br').branches.find(x => x.name === 'Coimbatore depot');
  const depot = ok(api('locations.save', { name: 'Depot store', code: 'CBE', kind: 'store', branch_id: br2.id }, tok.smgr), 'd').saved;
  await tile('Move stock');
  await p.click('main .chips button:has-text("To another branch")'); await wait(400);
  await p.selectOption('#tr_from', yard); await wait(700);
  await p.selectOption('#tr_it0', bolt.id); await wait(300); await p.fill('#tr_q0', '10');
  expect('only places in other branches are offered', (await p.textContent('#tr_to')).includes('Depot store') && !(await p.textContent('#tr_to')).includes('Bin 1'));
  await p.selectOption('#tr_to', depot); await p.fill('#tr_veh', 'kl07ab1234');
  await p.click('main .btn[onclick="sendTransfer()"]'); await wait(1000);
  const m4 = await text();
  expect('sent: on the way, with a delivery challan naming the depot, vehicle and HSN', m4.includes('On the way') && m4.includes('DELIVERY CHALLAN') && m4.includes('Coimbatore depot') && m4.includes('KL07AB1234') && m4.includes('7318'));
  expect('the sender is not offered Count in', !(await p.$('main .btn[onclick="countInTransfer()"]')));
  await shot('4-challan');
  await as('lata@demo.in');
  await tile('Move stock');
  expect('the other storekeeper opens on goods on the way to them', (await text()).includes('On the way to you') && (await text()).includes('TRF/'));
  await p.click('main .notice-row'); await wait(900);
  await p.fill('#rc_q0', '9'); await wait(200);
  expect('a short count asks why', await p.isVisible('#rc_r0'));
  await p.fill('#rc_r0', 'One box missing');
  await p.click('main .btn[onclick="countInTransfer()"]'); await wait(1000);
  expect('counted in short: 9 in the depot, ₹10 written off', bal(depot) === 9 && (await text()).includes('Received short') && (await text()).includes('₹10'));
  await shot('5-received');

  // ---------- 5. An adjustment waits in Approvals; the store manager approves it
  await as('kumar@demo.in');
  await tile('Stock adjustments');
  expect('the form says every adjustment waits for approval', (await text()).includes('Every adjustment waits for approval'));
  const saveA = 'main .btn[onclick="saveAdjust()"]';
  expect('Record is grey until something is entered', await dis(saveA));
  await p.fill('#aj_note', 'Rusted in the rain'); await p.selectOption('#aj_it0', bolt.id); await p.selectOption('#aj_pl0', bin2.id); await p.selectOption('#aj_rs0', 'damaged'); await p.fill('#aj_q0', '5');
  await p.click(saveA); await wait(1000);
  const adj = Store.all('purchase.inventory_adjustment').slice(-1)[0];
  expect('recorded and waiting; nothing moved yet', adj && adj.status === 'pending' && bal(bin2.id) === 30 && (await text()).includes('Waiting'));
  await as('suresh@demo.in');
  await tile('Approve');
  const ap = await text();
  expect('the store manager sees it in Approvals with the item, the bin and why', ap.includes('Stock adjustment') && ap.includes('Rusted in the rain') && ap.includes('Bin 2') && ap.includes('Damaged'));
  await shot('6-approve');
  await p.click('main .btn:has-text("Approve")'); await wait(1000);
  expect('approved: 5 bolts out of Bin 2', Store.get('purchase.inventory_adjustment', adj.id).status === 'posted' && bal(bin2.id) === 25);

  // ---------- 6. Malayalam
  ok(api('user.language', { lang: 'ml' }, tok.smgr), 'ml');
  await as('suresh@demo.in'); await p.click('.tile.grp[data-g="stores"]'); await wait(900);   // Drop 25.1: the tiles are on the Stores department's page
  const home = await p.textContent('body');
  expect('the new tiles in Malayalam', home.includes('സ്ഥലങ്ങൾ') && home.includes('സ്റ്റോക്ക് മാറ്റുക') && home.includes('സ്റ്റോക്ക് ക്രമീകരണം'));
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1;   // a failed expectation fails the run
})();
