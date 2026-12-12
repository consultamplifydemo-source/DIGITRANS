// Drop 8.0.2 in the real page, on a phone: Help before sign-in in Hindi; a salesperson working in Malayalam opens Help:
// the guide in Malayalam, Parties (Drop 8.0.5: every topic translated) in Malayalam, the order-to-cash flowchart in Malayalam.
// HR app (call 13): an HR executive works in Malayalam; the topics are HR's (Employees, Org chart, Team attendance) and the flowchart is
// People (from position to exit): Ask to buy, Parties, Stock and order to cash are Purchase's, Sales' and Stores' Help (call 9).
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Asha HR', login: 'asha@demo.in', roles: ['HR_EXEC'] }, dt), 'u');
  const tok = signInAs('asha@demo.in', u.tempPin, '583920');
  ok(api('user.language', { lang: 'ml' }, tok), 'ml');
  const step1 = id => ok(api('help.topic', { id }, tok), id).steps[0][0];   // the first step's title, as the server sends it in Malayalam
  const want = { employees: step1('employees'), org_chart: step1('org_chart'), team_attendance: step1('team_attendance') };
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page802.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   /* HR app: messages stay until tapped (Drop 17.8) and can cover a button: tapped away first */ p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fresh = async () => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && (!document.querySelector('.hlp-in') || document.querySelector('.hlp-in').scrollWidth <= window.innerWidth));
  const help = () => p.textContent('#help');
  const shot = n => p.screenshot({ path: path.join(OUT, 'a802-' + n + '.png'), fullPage: false });

  // ---------- 1. before sign-in, Hindi picked
  await fresh();
  await p.evaluate(() => { S.lang = 'hi'; });
  await p.click('.helplink'); await wait(800);
  expect('sign-in Help in Hindi', (await help()).includes('लॉग इन: पिन और पासवर्ड') && (await help()).includes('इसके बजाय पासवर्ड से'));
  expect('it fits a phone', await fits());
  await shot('1-signin-hi');
  await p.keyboard.press('Escape'); await wait(300);

  // ---------- 2. signed in, working in Malayalam
  await fresh();
  await p.fill('#login', 'asha@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  await p.click('header .iconbtn[onclick="helpOpen()"]'); await wait(900);
  expect('Help opens in Malayalam', (await help()).includes('തുടക്കം'));
  await p.evaluate(() => helpGo('topic', { topic: 'employees' })); await wait(500);
  expect('an HR topic (Employees) in Malayalam, with no English note', (await help()).includes('ജീവനക്കാർ') && (await help()).includes(want.employees) && !(await help()).includes('ഈ വിഷയം ഇപ്പോൾ ഇംഗ്ലീഷിലാണ്'));
  await shot('2-topic-ml');
  await p.evaluate(() => helpGo('topic', { topic: 'org_chart' })); await wait(500);
  expect('Org chart in Malayalam, with no English note', (await help()).includes(want.org_chart) && !(await help()).includes('ഈ വിഷയം ഇപ്പോൾ ഇംഗ്ലീഷിലാണ്'));
  await shot('3-orgchart-ml');
  await p.evaluate(() => helpGo('topic', { topic: 'team_attendance' })); await wait(500);
  expect('Team attendance in Malayalam', (await help()).includes('ടീം ഹാജർ') && (await help()).includes(want.team_attendance) && !(await help()).includes('ഈ വിഷയം ഇപ്പോൾ ഇംഗ്ലീഷിലാണ്'));
  await shot('5-team-ml');
  await p.evaluate(() => helpGo('flow', { flow: 'people' })); await wait(700);
  expect('the People flowchart in Malayalam', (await help()).includes('ജീവനക്കാർ: തസ്തിക മുതൽ പിരിയൽ വരെ') && /[\u0d00-\u0d7f]/.test(await p.$$eval('#help svg text, #help svg tspan', x => x.map(e => e.textContent).join(' '))));
  expect('Help in Malayalam fits a phone', await fits());
  expect('the old English-only banner is gone', !(await help()).includes('സഹായം ഇപ്പോൾ ഇംഗ്ലീഷിൽ മാത്രം'));
  await shot('4-flow-ml');
  await b.close();
  finish();
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1; console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
