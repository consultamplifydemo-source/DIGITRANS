// Drop 19.25 on screen, phone width, Malayalam: the sales manager opens Change prices on Items, sees +5 % for category A (Rope
// ₹105, Hook ₹53, Lamp left above its MRP) and changes them.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mgr = signInAs('ravi1925u@demo.in', ok(api('users.save', { name: 'Ravi Sales', login: 'ravi1925u@demo.in', roles: ['SALES_MGR'] }, dt), 'u').tempPin, '583920'), store = signInAs('kumar1925u@demo.in', ok(api('users.save', { name: 'Kumar', login: 'kumar1925u@demo.in', roles: ['STORE_MGR'] }, dt), 'u').tempPin, '583920');
  const lk = ok(api('items.get', {}, dt), 'lk'), g18 = lk.taxes.find(t => t.rate === 18).id, [A, B] = lk.categories.slice(0, 2).map(c => c.id);
  const mk = (name, rate, cat, more) => ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18, hsn_sac: '9405', name, rate, item_category_id: cat }, more || {}), dt), name).item;
  const rope = mk('Rope', 100, A), hook = mk('Hook', 50, A, { floor_price: 48 }), lamp = mk('Lamp', 200, A, { mrp: 240 }), bulb = mk('Bulb', 80, B);
  const price = it => Number(Store.find('mdm.price_list_item', x => x.item_id === it.id && Number(x.min_qty) <= 1 && !x.deleted_at)[0].rate);
  
  ok(api('user.language', { lang: 'ml' }, mgr), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1925.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'ravi1925u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(() => go('items')); await wait(1800);
  expect('Items shows Change prices for the sales manager, in Malayalam', (await p.textContent('#irp')).includes('വില മാറ്റുക'));
  await p.evaluate(() => rpOpen()); await wait(400);
  await p.selectOption('#rp_cat', A); await p.fill('#rp_pct', '5');
  await p.evaluate(() => rpGo(false)); await wait(1200);
  const t = await p.textContent('#rp_out');
  expect('the preview: Rope ₹105, Hook ₹53, Lamp left as it is', t.includes('₹105') && t.includes('₹53') && t.includes('MRP') && t.includes('Lamp'), t);
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1925-1-preview.png'), fullPage: true });
  await p.evaluate(() => rpGo(true)); await wait(1500);
  expect('changed: Rope is ₹105 in the price list', Number(Store.find('mdm.price_list_item', x => x.item_id === rope.id && Number(x.min_qty) <= 1 && !x.deleted_at)[0].rate) === 105);
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
