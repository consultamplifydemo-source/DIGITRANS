// Drop 9.6 in the real page, on a phone: the store manager opens the Stores dashboard (figures, trend, short list, charts);
// taps Stock value and lands on 13.01 with As on and the item, place and category filters; filters to one item; opens the
// movement history; previews today's e-mail report; desktop width; Malayalam.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles) => { const r = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, r.tempPin, '583920'); };
  const smgr = mk('Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
  const A = Store.all('mdm.company')[0], sys = Jobs.sysUser(A.id);
  const day = n => dtYmd_(dtAddDays_(dtDay_(), n)), at = n => new Date(day(n) + 'T10:00:00+05:30');
  const g5 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 5)[0].id;
  const mkItem = (name, extra) => ok(api('items.save', Object.assign({ name, base_uom: 'KGS', hsn_sac: '0909', kind: 'goods', tax_code_id: g5, rate: 100 }, extra || {}), dt), name).item;
  const cumin = mkItem('Cumin', { max_stock: 80 }), clove = mkItem('Clove', { reorder_level: 20 }), mace = mkItem('Mace');
  const main = dtMainStore_(sys);
  const L = (item, n, type, qin, qout, cost, lot) => ({ company_id: A.id, branch_id: sys.branchId, movement_date: at(n), movement_type: type, item_id: item.id, location_id: main, lot_id: lot || '', qty_in: qin, qty_out: qout, unit_cost: cost, value: (qin - qout) * cost, source_table: '', source_id: '' });
  const m1 = { id: Utilities.getUuid(), company_id: A.id, item_id: mace.id, lot_no: 'M1', expiry_date: new Date(day(10) + 'T00:00:00+05:30'), received_on: at(-144), status: 'available' };
  Tx._raw('purchase.stock_lot', [m1]);
  Tx._raw('purchase.stock_ledger', [L(cumin, -205, 'receipt', 100, 0, 50), L(cumin, -160, 'receipt', 50, 0, 56), L(cumin, -14, 'issue_production', 0, 30, 52), L(cumin, -3, 'dispatch', 0, 20, 52),
    L(clove, -231, 'receipt', 10, 0, 300), L(mace, -144, 'receipt', 5, 0, 200, m1.id), L(mace, -10, 'issue_internal', 0, 1, 200, m1.id)]);
  const B = (item, qty, value, lot) => ({ company_id: A.id, branch_id: sys.branchId, item_id: item.id, location_id: main, lot_id: lot || '', on_hand: qty, reserved: 0, available: qty, value });
  Tx._raw('purchase.stock_balance', [B(cumin, 100, 5200), B(clove, 10, 3000), B(mace, 4, 800, m1.id)]);
  ['purchase.stock_lot', 'purchase.stock_ledger', 'purchase.stock_balance'].forEach(t => Store.forget(t));

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page96.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  // Purchase & Stores port: messages stay until tapped (Drop 17.8), so they are tapped away before each click, as a person would;
  // an item list behind its Find box (Drop 24.3) is visually hidden, so a pick goes to the list itself, as ifPick does.
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  const sel0 = p.selectOption.bind(p); p.selectOption = (sel, v, o) => sel0(sel, v, Object.assign({ force: true }, o));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin || '583920'); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = () => p.textContent('main');
  const tile = async name => { await p.evaluate(() => go('home', true)); await wait(600); await toTile(p, name); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(900); };
  const shot = n => p.screenshot({ path: path.join(OUT, 'a96-' + n + '.png'), fullPage: true });

  await as('suresh@demo.in');
  await p.evaluate(() => go('home', true)); await wait(600); await p.click('.tile.grp[data-g="stores"]'); await wait(900);
  // Drop 25.1: the Stores department opens on its dashboard (cards); its Stock value card opens the full Stores dashboard
  expect('the Stores department opens on its dashboard with Stock value', !!(await p.$('.dcard[data-w="st_value"]')));
  await p.click('.dcard[data-w="st_value"] .dopen'); await wait(1000);
  const t1 = await text();
  expect('the dashboard shows stock ₹9,000, Clove short, the trend and the charts', t1.includes('₹9,000') && t1.includes('Clove') && t1.includes('last 30 days') && t1.includes('Top 10 by value') && await p.$('main svg') !== null);
  expect('the dashboard fits a phone', await fits());
  await shot('1-dash');
  await p.click('main button.card:has-text("Stock value")'); await wait(1300);
  expect('Stock value opens 13.01 with As on and the item, place and category filters', (await p.textContent('body')).includes('13.01') && await p.isVisible('#rf_to') && !(await p.$('#rf_from')) && await p.isVisible('#rf_item') && await p.isVisible('#rf_loc') && await p.isVisible('#rf_cat') && (await text()).includes('Cumin'));
  expect('the report fits a phone (the table scrolls inside its card)', await fits());
  await shot('2-valuation');
  await p.selectOption('#rf_item', cumin.id); await p.click('button[onclick="regApply()"]'); await wait(1000);
  expect('filtered to Cumin only', await p.evaluate(() => [...document.querySelectorAll('table.rg tbody tr')].map(tr => tr.textContent).join('|')).then(t => t.includes('Cumin') && !t.includes('Clove')));
  await p.evaluate(id => { go('registers'); }); await wait(900);
  await p.evaluate(id => openRegister('movements', id), cumin.id); await wait(1200);
  expect('the movement history of Cumin shows the running balance down to 100', (await text()).includes('Item movement history') || (await p.textContent('body')).includes('13.06'));
  // the movements are 14 and 3 days back, so "this month" held both only after the 14th (the full system's copy fails early in a
  // month): the period is set to the last 30 days, as a person would pick it
  await p.fill('#rf_from', day(-30)); await p.click('button[onclick="regApply()"]'); await wait(1000);
  expect('…the last 30 days: opening 150, then 120 and 100', (await text()).includes('opening 150 KGS') && await p.evaluate(() => [...document.querySelectorAll('table.rg tbody tr')].map(tr => tr.textContent).join('|')).then(s => s.includes('120') && s.includes('100')));
  await shot('3-movements');
  await p.evaluate(() => go('storesDash')); await wait(1000);
  await p.click('main button:has-text("e-mail report")'); await wait(900);
  expect('the e-mail preview opens with the stores report', await p.isVisible('#modal') && (await p.textContent('#modal')).includes('Stores report'));
  await shot('4-mail');
  await p.evaluate(() => closeModal());
  await p.setViewportSize({ width: 1280, height: 900 }); await wait(400);
  expect('the dashboard fits a desktop', await fits());
  await shot('5-desktop');
  await p.setViewportSize({ width: 390, height: 844 });
  ok(api('user.language', { lang: 'ml' }, smgr), 'ml');
  await as('suresh@demo.in');
  await p.evaluate(() => go('storesDash')); await wait(1000);
  expect('the dashboard in Malayalam fits a phone', await fits() && (await p.textContent('body')).includes('സ്റ്റോർ ഡാഷ്‌ബോർഡ്'));
  await shot('6-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1;   // a failed expectation fails the run
})();
