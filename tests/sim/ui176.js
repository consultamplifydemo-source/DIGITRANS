// Drop 17.6: fonts that show at once, one set of text sizes, the page's language; Help full screen with two columns;
// the glossary: What it means on a topic, terms linked in the text, the Terms tab, term pages, search; phone and desktop; Malayalam.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = {};
  for (const [k, name, login, roles] of [['sales', 'Asha Sales', 'asha176@demo.in', ['SALES_EXEC']], ['store', 'Sabu Store', 'sabu176@demo.in', ['STORE_MGR']]])
    { pin[k] = ok(api('users.save', { name, login, roles }, dt), 'u').tempPin; signInAs(login, pin[k], '583920'); }
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page176.html'); fs.writeFileSync(file, html);
  const mk = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t)))); return p; };
  const wait = (p, ms = 500) => p.waitForTimeout(ms);
  const fresh = async p => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); try { localStorage.removeItem('dt_help_max'); } catch (e) {} }); await p.goto('file://' + file); await wait(p, 700); };
  const pinSignIn = async (p, login, pn) => { await fresh(p); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pn); await p.keyboard.press('Enter'); await wait(p, 900); };
  const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && (!document.querySelector('.hlp-in') || document.querySelector('.hlp-in').scrollWidth <= window.innerWidth));
  const help = p => p.textContent('#help');

  // ---------- fonts
  expect('text fonts load without hiding the text (swap); icons wait (block)', /Noto\+Sans[^"]*display=swap/.test(src) && /Material\+Symbols[^"]*display=block/.test(src) && !/Noto\+Sans[^"]*Material/.test(src));

  // ---------- 1. phone: a sales executive on the order screen
  let p = await mk(390, 844);
  await pinSignIn(p, 'asha176@demo.in', '583920');
  expect('sizes are as before: body 16px, screen title 19px', await p.evaluate(() => getComputedStyle(document.body).fontSize === '16px' && (!document.querySelector('header.bar h1') || getComputedStyle(document.querySelector('header.bar h1')).fontSize === '19px')));
  expect('the page says its language', await p.evaluate(() => document.documentElement.lang) === 'en');
  await p.evaluate(() => go('orders')); await wait(p, 900);
  await p.keyboard.press('F1'); await wait(p, 900);
  let t = await help(p);
  expect('Help opens at customer orders with What it means first', await p.isVisible('#help .hdef') && t.includes('What it means: Sales order') && t.includes('Why it exists'));
  expect('…the meaning is the business one', t.includes("The customer's confirmed order"));
  expect('Terms used here lists other terms of the topic', t.includes('Terms used here') && t.includes('Credit limit'));
  expect('a Terms tab is there', (await p.$$eval('#help .htab', x => x.map(b => b.textContent))).some(x => x.includes('Terms')));
  expect('on a phone Help is already full: no full-screen button', !(await p.isVisible('#hlp_max')));
  expect('fits the phone', await fits(p)); await p.screenshot({ path: path.join(OUT, 'a176-1-topic.png') });
  await p.click('#help .hcb .hchip:has-text("Credit limit")'); await wait(p, 500); t = await help(p);
  expect('a term under Terms used here opens its page: meaning, why, where you meet it', t.includes('The most a customer may owe') && t.includes('Why it exists') && t.includes('Where you meet it'));
  await p.click('#help .hlp-head .hib'); await wait(p, 300);
  expect('Back returns to the topic', (await help(p)).includes('What it means: Sales order'));
  await p.click('#help .htab:has-text("Terms")'); await wait(p, 400); t = await help(p);
  expect('the Terms tab lists terms by area', t.includes('Sales') && t.includes('Purchase') && t.includes('Goods receipt note') && t.includes('Input tax credit'));
  await p.click('#help .hrow:has-text("Input tax credit")'); await wait(p, 400); t = await help(p);
  expect('a term page shows other names for it', t.includes('Also called') && t.includes('ITC'));
  expect('fits on the term page', await fits(p)); await p.screenshot({ path: path.join(OUT, 'a176-2-term.png') });
  await p.fill('#hq', 'grn'); await wait(p, 600); t = await help(p);
  expect('search finds the term by its short form', t.includes('Goods receipt note') && (await p.$$eval('#help .hgrp h3', x => x.map(h => h.textContent)))[0].includes('Terms'));
  await p.keyboard.press('Escape'); await wait(p, 200);

  // ---------- 2. desktop: full screen
  const d = await mk(1440, 900);
  await pinSignIn(d, 'sabu176@demo.in', '583920');
  await d.evaluate(() => helpOpen('receive')); await wait(d, 900);
  expect('on a computer the full-screen button shows', await d.isVisible('#hlp_max') && (await d.getAttribute('#hlp_max', 'aria-label')) === 'Full screen');
  let w = await d.$eval('.hlp-in', e => e.getBoundingClientRect().width);
  expect('Help starts as a window', w <= 1040, w);
  await d.click('#hlp_max'); await wait(d, 400);
  w = await d.$eval('.hlp-in', e => e.getBoundingClientRect().width);
  expect('Full screen takes the whole screen', Math.round(w) === 1440, w);
  const cols = await d.evaluate(() => { const a = document.querySelector('.hca').getBoundingClientRect(), c = document.querySelector('.hcb').getBoundingClientRect(); return { a: a.left, c: c.left, top: Math.abs(a.top - c.top) }; });
  expect('…and shows the steps and the what-ifs side by side', cols.c > cols.a + 300 && cols.top < 5, cols);
  expect('…with larger text', await d.$eval('.hsteps li', e => getComputedStyle(e).fontSize) === '17px');
  expect('the receiving topic leads with Goods receipt note', (await help(d)).includes('What it means: Goods receipt note'));
  const linked = await d.$$eval('#help .hterm', x => x.map(b => b.textContent.toLowerCase()));
  expect('terms of the area are linked in the text, each once', linked.length >= 3 && new Set(linked).size === linked.length && linked.indexOf('goods receipt note') < 0, linked);
  await d.locator('#help .hsteps .hterm').first().click(); await wait(d, 400);
  expect('tapping a linked term opens its page', (await help(d)).includes('Where you meet it'));
  await d.click('#help .hlp-head .hib'); await wait(d, 300);
  await d.screenshot({ path: path.join(OUT, 'a176-3-full.png') });
  await d.click('#help .htab:has-text("Topics")'); await wait(d, 400);
  const per = await d.evaluate(() => { const rows = [...document.querySelectorAll('#help .hgrp')].find(g => g.querySelectorAll('.hrow').length > 2).querySelectorAll('.hrow'); return Math.abs(rows[0].getBoundingClientRect().top - rows[1].getBoundingClientRect().top) < 3; });
  expect('the topics list uses the width: more than one column', per);
  await d.click('#help .htab:has-text("Workflow")'); await wait(d, 700);
  expect('the workflow is drawn larger in full screen', await d.evaluate(() => HELP.zoom) > 1);
  await d.screenshot({ path: path.join(OUT, 'a176-4-flow.png') });
  await d.keyboard.press('Escape'); await wait(d, 200);
  await d.evaluate(() => helpOpen()); await wait(d, 600);
  expect('Help opens full screen again next time', Math.round(await d.$eval('.hlp-in', e => e.getBoundingClientRect().width)) === 1440);
  await d.click('#hlp_max'); await wait(d, 300);
  expect('Smaller window puts it back', (await d.$eval('.hlp-in', e => e.getBoundingClientRect().width)) <= 1040 && (await d.getAttribute('#hlp_max', 'aria-label')) === 'Full screen');
  await d.keyboard.press('Escape');

  // ---------- 3. Malayalam
  await p.evaluate(() => new Promise(res => call('user.language', { lang: 'ml' }, res)));
  await pinSignIn(p, 'asha176@demo.in', '583920');
  expect('the page says it is in Malayalam', await p.evaluate(() => document.documentElement.lang) === 'ml');
  await p.evaluate(() => go('orders')); await wait(p, 800);
  await p.evaluate(() => helpOpen()); await wait(p, 900); t = await help(p);
  expect('Malayalam: What it means in Malayalam', t.includes('ഇതിന്റെ അർത്ഥം') && t.includes(GLOSSARY_TR_ML_.sales_order.t) && t.includes('ഇത് എന്തിന്'));
  await p.click('#help .htab:last-child'); await wait(p, 400); t = await help(p);
  expect('Malayalam: the Terms tab lists terms in Malayalam', t.includes(GLOSSARY_TR_ML_.grn.t) && t.includes(GLOSSARY_TR_ML_.itc.t));
  expect('fits ml', await fits(p)); await p.screenshot({ path: path.join(OUT, 'a176-5-ml.png') });

  await b.close(); finish();
  const failed = results.filter(r => r.startsWith('FAIL')).length;
  if (failed || errors.length) { console.log('UI FAILED'); process.exit(1); } else console.log('UI OK');
})();
