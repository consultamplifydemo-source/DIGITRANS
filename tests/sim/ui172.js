const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const b = await chromium.launch(), results = [], errors = [], expect = (n, c) => results.push((c ? 'PASS ' : 'FAIL ') + n), finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page' + path.basename(__filename, '.js') + '.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 900) => p.waitForTimeout(ms), fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), main = () => p.innerText('main'), shot = n => p.screenshot({ path: path.join(OUT, path.basename(__filename, '.js') + '-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const end = async () => { await b.close(); finish(); console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED'); };
  // Drop 17.2: trade name and legal name on the party form, the quick-add pop-up and the list; phone; Malayalam.
  const mgr = user('Ravi', 'ravi@demo.in', ['SALES_MGR'], '704152');
  await signIn('ravi@demo.in', '704152'); await p.evaluate(() => go('parties')); await wait(); await p.evaluate(() => openParty()); await wait();
  let t = await main();
  expect('the form asks for a trade name and a legal name', t.includes('Trade name') && t.includes('Legal name') && await p.isVisible('#p_legal_name'));
  expect('…with a line saying what each is for', t.includes('printed on documents')); expect('form fits the phone', await fits()); await shot('1');
  const { party, cat } = require('./lib.js');
  const pt = ok(api('parties.save', Object.assign(party({ name: 'Sharma Traders', phone: '9847012345' }), { legal_name: 'Sharma Traders Private Limited' }), mgr), 'p').party;
  await p.evaluate(() => go('parties')); await wait(); t = await main();
  expect('the list shows the trade name with the legal name beside it', t.includes('Sharma Traders') && t.includes('Sharma Traders Private Limited'));
  await p.fill('#pq', 'private'); await wait(900); t = await p.innerText('#plist'); expect('search by the legal name', t.includes('Sharma Traders')); await shot('2');
  await p.evaluate(id => openParty(id), pt.id); await wait();
  expect('an existing party opens with both names', await p.inputValue('#p_name') === 'Sharma Traders' && await p.inputValue('#p_legal_name') === 'Sharma Traders Private Limited');
  await p.evaluate(() => quickParty('customer', function () {})); await wait();
  expect('the quick-add pop-up asks for both too', await p.isVisible('#qp_name') && await p.isVisible('#qp_legal')); await p.click('#modal button[aria-label]'); await wait(300);
  ok(api('user.language', { lang: 'ml' }, mgr), 'ml'); await signIn('ravi@demo.in', '704152'); await p.evaluate(() => openParty()); await wait(); t = await main();
  expect('Malayalam', t.includes('വ്യാപാര നാമം') && t.includes('നിയമപരമായ പേര്') && t.includes('രേഖകളിൽ അച്ചടിക്കുന്നു')); expect('fits ml', await fits()); expect('no raw codes', !/(msg|field|co)\.[a-z_]+/.test(t)); await shot('3');
  await end();
})();
