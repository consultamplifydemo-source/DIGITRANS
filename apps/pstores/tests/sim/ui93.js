// Drop 9.3 in the real page, on a phone: the store manager gives butter its storage conditions and gives the Dairy category
// a ready-made food set, a detail of its own and storage defaults; the storekeeper puts butter in the dry area, is shown what
// is wrong and places it anyway with a reason; records cold-room readings by hand and from a logger file; the store manager
// sees the Storage check list. Malayalam captions on the item form.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { smgr: ['Suresh Stores', 'suresh@demo.in', ['STORE_MGR']], store: ['Kumar Store', 'kumar@demo.in', ['STOREKEEPER']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
  const cats = ok(api('categories.list', {}, tok.smgr), 'cats').categories;
  const top = cats.find(c => c.classNow === 'production' && !c.parent_id) || cats.find(c => !c.parent_id);
  const dairy = ok(api('categories.save', { name: 'Dairy', parent_id: top.id }, tok.smgr), 'dairy').categories.find(c => c.name === 'Dairy');
  const mk = (name, b) => { const i = ok(api('items.save', Object.assign({ name, base_uom: 'KGS', hsn_sac: '0405', kind: 'goods', tax_code_id: g5, rate: 100 }, b || {}), dt), name).item; ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'); return i; };
  const butter = mk('Butter'), onion = mk('Onion powder', { odour: 'emits', store_temp_min_c: 10, store_temp_max_c: 35 });
  const user = Auth.context(Store.get('mdm.user', ok(api('me', {}, tok.smgr), 'me').id), Store.all('mdm.company')[0], '');
  const main = dtMainStore_(user);
  const loc = b => ok(api('locations.save', b, tok.smgr), b.name).saved;
  const cold = loc({ name: 'Cold room', code: 'C', kind: 'area', parent_id: main, storage_class: 'refrigerated', temp_min_c: 2, temp_max_c: 6, rh_min_pct: 40, rh_max_pct: 70 });
  const cbin = loc({ name: 'Cold bin 1', code: 'C-B1', kind: 'bin', parent_id: cold });
  const dry = loc({ name: 'Dry area', code: 'D', kind: 'area', parent_id: main, storage_class: 'dry_ambient', temp_min_c: 15, temp_max_c: 30 });
  const dbin = loc({ name: 'Dry bin 1', code: 'D-B1', kind: 'bin', parent_id: dry });
  ok(api('items.opening', { id: butter.id, qty: 50, unit_cost: 400 }, dt), 'open butter');
  ok(api('items.opening', { id: onion.id, qty: 20, unit_cost: 200 }, dt), 'open onion');
  ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: onion.id, to_location_id: dbin, qty: 20 }] }, tok.store), 'onion in');
  const onHand = (item, l) => Store.find('purchase.stock_balance', b => b.item_id === item.id && b.location_id === l).reduce((s, b) => s + Number(b.on_hand), 0);

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page93.html'); fs.writeFileSync(file, html);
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
  const shot = n => p.screenshot({ path: path.join(OUT, 'a93-' + n + '.png'), fullPage: true });

  // ---------- 1. Storage conditions on the item
  await as('suresh@demo.in');
  await p.evaluate(id => openItem(id), butter.id); await wait(900);
  expect('the item form has Storage conditions, closed while none are set', await p.$('#ts_card') !== null && await p.$eval('#ts_card', x => !x.open));
  await p.click('#ts_card summary'); await wait(300);
  await p.fill('#ts_tmin', '2'); await p.fill('#ts_tmax', '8');
  await p.selectOption('#ts_cls', 'refrigerated'); await p.selectOption('#ts_od', 'absorbs');
  await p.click('#ts_al button[data-v="milk"]'); await wait(200);
  expect('an allergen chip shows it is picked (not by colour only: aria-pressed)', await p.$eval('#ts_al button[data-v="milk"]', x => x.getAttribute('aria-pressed')) === 'true');
  await shot('1-storage');
  expect('the storage card fits a phone', await fits());
  await p.click('main .btn[onclick="saveItem()"]'); await wait(900);
  const bi = Store.get('mdm.item', butter.id);
  expect('saved: 2 to 8 °C, refrigerated, takes up odour, milk', Number(bi.store_temp_min_c) === 2 && Number(bi.store_temp_max_c) === 8 && bi.storage_class_needed === 'refrigerated' && bi.odour === 'absorbs' && bi.allergens === 'milk');
  expect('after saving the card opens with the conditions', await p.$eval('#ts_card', x => x.open) && await p.$eval('#ts_tmax', x => x.value) === '8');

  // ---------- 2. Category details and defaults
  await tile('Item categories');
  await p.evaluate(id => catForm(id), dairy.id); await wait(400);
  await p.click('#catf button[onclick^="openCatDetails"]'); await wait(900);
  expect('the category details screen opens with storage defaults and no details yet', (await text()).includes('New items in this category start with these') && await p.$('#cdl_0') === null);
  await p.selectOption('#cad_set', 'food');
  await p.click('main button[onclick="cadAdd()"]'); await wait(400);
  await p.fill('#cdl_0', 'Fat %'); await p.selectOption('#cdk_0', 'number'); await wait(400); await p.fill('#cdu_0', '%'); await p.check('#cdr_0');
  await p.fill('#cd_tmin', '2'); await p.fill('#cd_tmax', '8');
  await shot('2-category');
  expect('the category screen fits a phone', await fits());
  await p.click('main .btn[onclick="saveCatDetails()"]'); await wait(900);
  const defs = Store.find('mdm.attribute_def', x => x.item_category_id === dairy.id && x.status !== 'inactive');
  expect('saved: Fat % (required) and the 12 food details, and the defaults', defs.length === 13 && defs.some(x => x.label === 'Fat %' && x.required) && JSON.parse(Store.get('mdm.item_category', dairy.id).storage_defaults).store_temp_max_c === 8);
  await p.evaluate(() => openItem(null)); await wait(900);
  await p.fill('#t_name', 'Cheese'); await p.selectOption('#t_uom', 'KGS'); await wait(300);
  await p.selectOption('#t_cat', dairy.id); await wait(500);
  expect('a new item in Dairy shows the category\'s details, the required one marked *', (await text()).includes('Fat % (%) *') && (await text()).includes('INS / E number'));
  await p.fill('#t_hsn', '0406'); await p.selectOption('#t_tax', g5);
  const fat = defs.find(x => x.label === 'Fat %');
  await p.fill('#at_' + fat.id, '30');
  await p.click('main .btn[onclick="saveItem()"]'); await wait(900);
  const ch = Store.find('mdm.item', i => i.name === 'Cheese')[0];
  expect('the new cheese keeps its detail and takes the category\'s storage defaults', ch && Store.find('mdm.item_attribute', a => a.item_id === ch.id && a.value === '30').length === 1 && Number(ch.store_temp_max_c) === 8);

  // ---------- 3. The storage check on put-away
  await as('kumar@demo.in');
  await tile('Put away');
  await p.selectOption('#pab0_0', dbin); await p.fill('#paq0_0', '10');
  await p.click('main .btn[onclick="doPutaway(0)"]'); await wait(900);
  const sheet = async () => (await p.textContent('#modal')) || '';
  expect('putting butter in the dry area: a pop-up lists the temperature, the kind of place and the onion powder\'s odour', await p.$('#modal') !== null &&
    (await sheet()).includes('Butter needs 2 to 8 °C; Dry bin 1 is kept at 15 to 30 °C') && (await sheet()).includes('refrigerated') && (await sheet()).includes('Onion powder'));
  await shot('3-check');
  expect('the pop-up fits a phone', await fits());
  await p.fill('#sc_reason', 'Cold room being cleaned');
  await p.click('#modal button[onclick="storageGo()"]'); await wait(900);
  expect('placed anyway: 10 kg in the dry bin and the reason kept', onHand(butter, dbin) === 10 && Store.find('purchase.storage_exception', e => e.reason === 'Cold room being cleaned').length === 1);

  // ---------- 4. Storage readings
  await tile('Storage readings');
  expect('the readings page lists the cold room and the dry area with their ranges', (await text()).includes('Cold room') && (await text()).includes('2–6 °C') && (await text()).includes('Dry area'));
  await p.evaluate(id => { S.envLoc = id; PAGES.envLog(); }, cold); await wait(700);
  await p.fill('#en_t', '9');
  await p.click('main .btn[onclick="recordReading()"]'); await wait(900);
  expect('9 °C is marked Out of range in words, with what was wrong', (await text()).includes('Out of range') && (await text()).includes('9 °C (kept at 2 to 6 °C)'));
  const csv = path.join(OUT, 'logger93.csv');
  const pad = n => String(n).padStart(2, '0'), dd = new Date(Date.now() - 3 * 3600e3);
  const at = m => { const x = new Date(dd.getTime() + m * 60000); return pad(x.getDate()) + '/' + pad(x.getMonth() + 1) + '/' + x.getFullYear() + ' ' + pad(x.getHours()) + ':' + pad(x.getMinutes()); };
  fs.writeFileSync(csv, 'Time,Temp,RH\n' + at(0) + ',4.1,55\n' + at(10) + ',4.3,56\n' + at(20) + ',5.0,58\n');
  await p.setInputFiles('#en_file', csv); await wait(1200);
  expect('a logger file adds its three readings (the header line is skipped)', Store.find('purchase.environment_reading', r => r.location_id === cold && r.source === 'logger_file').length === 3);
  await shot('4-readings');
  expect('the readings page fits a phone', await fits());

  // ---------- 5. The Storage check list
  await as('suresh@demo.in');
  await tile('Locations');
  await p.click('main button[onclick="go(\'storageCheck\')"]'); await wait(900);
  expect('the Storage check lists the butter in the dry bin and the placement made despite it', (await text()).includes('Butter') && (await text()).includes('Dry bin 1') && (await text()).includes('Cold room being cleaned'));
  expect('the Storage check fits a phone', await fits());

  // ---------- 6. Malayalam
  ok(api('user.language', { lang: 'ml' }, tok.smgr), 'ml');
  await as('suresh@demo.in');
  await p.evaluate(id => openItem(id), butter.id); await wait(900);
  expect('the storage card in Malayalam fits a phone', (await text()).includes('സംഭരണ വ്യവസ്ഥകൾ') && (await text()).includes('പാൽ') && await fits());
  await shot('5-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1;   // a failed expectation fails the run
})();
