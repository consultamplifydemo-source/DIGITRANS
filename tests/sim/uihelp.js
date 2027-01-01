// Drop 8.0.1: Help in the real page. Opens from any screen at that screen's topic, without losing what was typed;
// guide-me steps; search; flowcharts with the person's part marked; sign-in help before signing in; F1 and Escape.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = {};
  for (const [k, name, login, roles] of [['sales', 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']], ['acc', 'Meera Accounts', 'meera@demo.in', ['ACC_MGR']]])
    { pin[k] = ok(api('users.save', { name, login, roles }, dt), 'u').tempPin; signInAs(login, pin[k], '583920'); }
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'pagehelp.html'); fs.writeFileSync(file, html);
  const mk = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t)))); return p; };
  const wait = (p, ms = 500) => p.waitForTimeout(ms);
  const fresh = async p => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(p, 700); };
  const pinSignIn = async (p, login, pn) => { await fresh(p); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pn); await p.keyboard.press('Enter'); await wait(p, 900); };
  const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && (!document.querySelector('.hlp-in') || document.querySelector('.hlp-in').scrollWidth <= window.innerWidth));
  const help = p => p.textContent('#help');

  // ---------- 1. phone: before signing in
  let p = await mk(390, 844);
  await fresh(p);
  await p.click('.helplink'); await wait(p);
  expect('sign-in screen: Help opens at signing in', (await help(p)).includes('Signing in: PIN and password') && (await help(p)).includes('Use password instead'));
  expect('sign-in screen: only the sign-in topic is offered', (await p.$$eval('#help .htab', x => x.length)) === 2 && !(await help(p)).includes('Customer orders'));
  await p.screenshot({ path: path.join(OUT, 'h-1-signin.png') });
  await p.keyboard.press('Escape'); await wait(p, 200);
  expect('Escape closes Help', !(await p.$('#help')));

  // ---------- 2. phone: a sales executive on the order form
  await pinSignIn(p, 'asha@demo.in', '583920');
  expect('Home has a Help button in the header', !!(await p.$('header .iconbtn[onclick="helpOpen()"]')));
  await toTile(p, 'Order'); await p.click('.tile:has(span:text-is("Order"))'); await wait(p, 700);
  await p.click('main .btn[onclick^="newOrder"], main .btn:has(span:text-is("New"))').catch(() => {}); await wait(p, 700);
  const field = await p.$('main input[type=text], main input:not([type]), main textarea');
  if (field) await field.fill('Help test note');
  const saveGrey = async () => p.$$eval('main button.btn.gated', x => x.map(b => b.disabled));
  const before = await saveGrey();
  await p.click('header .iconbtn[onclick="helpOpen()"]'); await wait(p);
  expect('Help opens at the topic for this screen', (await help(p)).includes('Customer orders') && (await p.$eval('.htab.on', x => x.textContent)).includes('This screen'));
  expect('the topic says who does it', (await help(p)).includes('Sales Executive'));
  await p.fill('#hq', 'zzz'); await p.fill('#hq', ''); await wait(p, 300);
  await p.click('.hsec h3 .hbtn.sm'); await wait(p, 200);
  expect('Guide me shows one step at a time', (await help(p)).includes('Step 1 of 6'));
  await p.click('.hgnav .hbtn.pri'); await p.click('.hgnav .hbtn.pri'); await wait(p, 200);
  expect('Next moves on; earlier steps are ticked', (await help(p)).includes('Step 3 of 6') && (await p.$$('.hmini button.past')).length === 2);
  await p.screenshot({ path: path.join(OUT, 'h-2-guide.png') });
  await p.click('.hif summary'); await wait(p, 100);
  expect('What if answers open on tap', await p.$eval('.hif', x => x.open));
  expect('nothing sideways at phone width', await fits(p));
  await p.click('#hlp_close'); await wait(p, 300);
  expect('closing Help keeps what was typed', !field || (await field.inputValue()) === 'Help test note');
  expect('typing in Help does not wake the grey buttons', JSON.stringify(await saveGrey()) === JSON.stringify(before));

  // ---------- 3. search
  await p.keyboard.press('F1'); await wait(p);
  expect('F1 opens Help', !!(await p.$('#help')));
  await p.fill('#hq', 'credit limit'); await wait(p, 500);
  const sres = await help(p);
  expect('search finds the order topic and marks the words', sres.includes('Customer orders') && (await p.$$('#hbody mark')).length > 0);
  await p.fill('#hq', 'pay vendors'); await wait(p, 500);
  expect('search shows only what the person may do (no Pay vendors topic for sales)', !(await p.$$eval('#hbody .hrow b', x => x.map(e => e.textContent))).includes('Pay vendors'));
  await p.fill('#hq', 'cheque returned'); await wait(p, 500);
  expect('search also finds flowchart steps done by others', (await help(p)).includes('Record the returned cheque'));
  await p.screenshot({ path: path.join(OUT, 'h-3-search.png') });
  await p.fill('#hq', 'qqqxx'); await wait(p, 500);
  expect('search says when nothing is found', (await help(p)).includes('Nothing found'));
  await p.fill('#hq', ''); await wait(p, 400);

  // ---------- 4. flowcharts
  await p.click('.htab:has-text("Workflow")'); await wait(p, 400);
  expect('Workflow opens at the topic\'s flowchart', (await help(p)).includes('Sell: order to cash') && (await p.$$('#hsvg .hn')).length === 19);
  expect('the person\'s own steps are marked and the topic\'s step is highlighted', (await p.$$('#hsvg .hn.mine')).length >= 3 && (await p.$$('#hsvg .hn.hl')).length >= 1);
  expect('branches have labels', (await p.$$eval('#hsvg .helab', x => x.map(e => e.textContent))).join(',').includes('Yes'));
  await p.screenshot({ path: path.join(OUT, 'h-4-flow-phone.png'), fullPage: false });
  const collect = await p.$$('#hsvg .hn'); await collect[11].click(); await wait(p, 200);
  expect('tapping a step done by others says who does it, with no topic to open', (await p.textContent('#hnode')).includes('Done by') && !(await p.$('#hnode .hbtn')));
  await collect[1].click(); await wait(p, 200);
  await p.click('#hnode .hbtn'); await wait(p, 300);
  expect('tapping your own step opens its topic', (await help(p)).includes('Set the price'));
  await p.click('.htab:has-text("Workflow")'); await wait(p, 300);
  await p.click('.hpick .btnchip:has-text("at a glance")'); await wait(p, 300);
  const links = await p.$$('#hsvg .hn.link'); await links[0].click(); await links[0].click(); await wait(p, 300);
  expect('a linked box opens its own flowchart', !(await help(p)).includes('The whole business at a glance') || (await p.$eval('.hfh', x => x.textContent)) !== 'The whole business at a glance');
  await p.check('.hsw input'); await wait(p, 200);
  expect('Only my part dims the rest', !!(await p.$('#hsvg.only')));
  await p.click('.hlp-head .hib'); await wait(p, 200);
  expect('Back steps back inside Help', !!(await p.$('#help')));
  await p.click('#hlp_close');

  // ---------- 5. desktop: Accounts manager, whole procure-to-pay chart
  const d = await mk(1366, 900);
  await pinSignIn(d, 'meera@demo.in', '583920');
  await toTile(d, 'Supplier bills'); await d.click('.tile:has(span:text-is("Supplier bills")), #side .sl:has(span:text-is("Supplier bills"))'); await wait(d, 700);
  await d.click('header .iconbtn[onclick="helpOpen()"]'); await wait(d);
  expect('desktop: Help opens at Supplier bills', (await help(d)).includes('three-way') || (await help(d)).includes('matched against the order'));
  await d.click('.hbtn:has-text("See it in the workflow")'); await wait(d, 400);
  expect('desktop: request to pay chart with every branch', (await d.$$('#hsvg .hn')).length === HELP_FLOWS.filter(f => f.id === 'p2p')[0].nodes.length && (await d.$$eval('#hsvg .helab', x => x.length)) >= 15);
  await d.screenshot({ path: path.join(OUT, 'h-5-p2p-desktop.png'), fullPage: false });
  for (const fl of ['overview', 'grn', 'party', 'stock', 'people', 'approvals', 'o2c']) {
    await d.evaluate(f => helpGo('flow', { flow: f }), fl); await wait(d, 200);
    await d.$eval('#hcanvas', c => c.scrollTop = 0);
    await (await d.$('#hcanvas')).screenshot({ path: path.join(OUT, 'h-flow-' + fl + '.png') });
  }
  await d.click('.htab:has-text("Topics")'); await wait(d, 200);
  const groups = await d.$$eval('#hbody .hgrp h3', x => x.map(e => e.textContent.replace(/^\w+?(?=[A-Z])/, '')));
  expect('desktop: topics are grouped by department (' + groups.length + ')', groups.length >= 4);
  expect('desktop: Accounts sees its own topics, not HR\'s', (await help(d)).includes('Pay vendors') && !(await help(d)).includes('Profile changes'));
  await d.click('.hrow:has-text("Pay vendors")'); await wait(d, 300);
  await d.click('.hbtn:has-text("Open this screen")'); await wait(d, 700);
  expect('Open this screen goes to the work', !(await d.$('#help')) && (await d.textContent('header h1')).includes('Pay vendors'));
  finish();
  const failed = results.filter(r => r.startsWith('FAIL')).length || errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED');
  await b.close(); process.exit(failed ? 1 : 0);
})();
