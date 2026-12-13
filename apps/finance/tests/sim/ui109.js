// Drop 10.9 in the real page, on a phone: the owner gives an auditor access; the auditor signs in, looks at the scrutiny, raises a query;
// Accounts answers; the audit trail; confirmations; audit data; the pack; Malayalam.
const { signInAs, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930'), owner = user('Thomas Owner', 'thomas@demo.in', ['OWNER'], '693041'), exec = user('Asha Sales', 'asha@demo.in', ['SALES_EXEC'], '704152'), sup = user('Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER'], '926374');
  const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], cash = Store.find('mdm.bank_account', b => b.account_kind === 'cash')[0];
  const x = ok(api('vouchers.save', { kind: 'payment', voucher_date: '2026-06-14', narration: 'Rent in cash', bank_account_id: cash.id, lines: [{ ledger_id: led('5530').id, amount: 12000 }] }, acct), 'v'); ok(api('vouchers.post', { id: x.id, version: x.version }, owner), 'post');
  ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), exec), 'c');
  ok(api('imports.run', { kind: 'opening_dues', rows: [{ party: 'Sharma Traders', side: 'receivable', document_no: 'OLD/1', document_date: '01-10-2026', due_date: '01-11-2026', amount: '10000' }] }, sup), 'dues');
  const far = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page109.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Seen'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a109-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main'), tab = async n => { await p.click('.chips button:has-text("' + n + '")'); await wait(800); };

  await signIn('thomas@demo.in', '693041'); await p.evaluate(() => go('auditRoom')); await wait(900);
  await tab("Auditor's access"); await p.click('button:has-text("Give an auditor access")'); await wait(400);
  await p.fill('#au_n', 'CA Lakshmi'); await p.fill('#au_f', 'Lakshmi and Co'); await p.fill('#au_l', 'lakshmi@caoffice.in'); await p.fill('#au_u', far); await p.click('button[onclick="saveAuInvite()"]'); await wait(1200);
  const pin = ((await p.innerText('body')).match(/PIN\s*(\d{6})/) || [])[1];
  expect('access given, the PIN shown once', !!pin && Store.find('fin.audit_engagement', e => e.status === 'active').length === 1); await shot('1-access');
  signInAs('lakshmi@caoffice.in', pin, '385961');
  await signIn('lakshmi@caoffice.in', '385961');
  await p.evaluate(n => { const t = S.me.tiles.find(x => I(x.a).caption.indexOf(n) >= 0); if (t && t.g && t.g !== 'top') go('group', false, t.g); }, 'Audit'); await p.waitForTimeout(800);   // Drop 25.1: Home shows departments; open the one holding the tile
  expect('the auditor has Audit on its department page and no Payroll', (await main()).includes('Audit') && !(await main()).includes('Payroll'));
  await p.evaluate(() => go('auditRoom')); await wait(900);
  expect('no access tab for the auditor', !(await main()).includes("Auditor's access"));
  await tab('Scrutiny'); expect('cash above the limit is found', /Cash paid above the limit · 1/.test((await main()).replace(/\s+/g, ' '))); expect('scrutiny fits a phone', await fits());
  await p.click('summary:has-text("Cash paid above the limit")'); await wait(300); await shot('2-scrutiny');
  await p.click('details[open] button[aria-label="Raise a query"]'); await wait(400); await p.fill('#au_q', 'Why in cash?'); await p.click('button[onclick="sendAuAsk()"]'); await wait(1000);
  expect('the query is raised on the entry', Store.find('fin.audit_query', q => q.journal_entry_id && q.status === 'open').length === 1 && (await main()).includes('Rent in cash'));
  await tab('Audit trail'); expect('the edit log', (await main()).includes('CA Lakshmi')); expect('audit trail fits a phone', await fits()); await shot('3-trail');
  await p.click('button:has-text("Check the whole edit log")'); await wait(900); expect('complete and unchanged', (await p.innerText('body')).includes('complete and unchanged')); await p.evaluate(() => closeModal());
  await tab('Audit data'); expect('tax audit figures', (await main()).includes('Cash payments above the limit') && (await main()).includes('₹12,000')); expect('audit data fits a phone', await fits()); await shot('4-data');
  await p.click('button:has-text("Auditor\'s remark") >> nth=0'); await wait(400); await p.fill('#au_note', 'Verified'); await p.click('button[onclick="saveAuNote()"]'); await wait(900); expect('the remark is kept', Store.find('fin.audit_note', n => n.auditor_note === 'Verified').length === 1);
  await tab('Audit pack'); await p.evaluate(() => { window.XLSX = { utils: { book_new: () => ({ s: {} }), aoa_to_sheet: a => a, book_append_sheet: (wb, ws, n) => { wb.s[n] = ws; } }, writeFile: (wb, name) => { window.__xl = { wb, name }; } }; });
  await p.click('button:has-text("Make the audit pack")'); await wait(1500); const xl = await p.evaluate(() => window.__xl && [window.__xl.name, Object.keys(window.__xl.wb.s)]); expect('the pack: one file with its sheets', xl && /^Audit_pack_/.test(xl[0]) && xl[1].includes('Trial balance') && xl[1].includes('Scrutiny'));

  await signIn('biju@demo.in', '582930'); await p.evaluate(() => go('auditRoom')); await wait(900);
  await p.click('main button:has-text("Rent in cash")'); await wait(800); await p.fill('#au_body', 'The bank was closed'); await p.click('button[onclick="sendAuReply()"]'); await wait(1000);
  expect('answered by Accounts, who cannot close', (await main()).includes('The bank was closed') && !(await main()).includes('Close the query')); expect('the query fits a phone', await fits()); await shot('5-query');
  await tab('Balance confirmations'); await p.click('button:has-text("Tick all")'); await p.click('button:has-text("Prepare letters")'); await wait(1000);
  expect('letters prepared', Store.find('fin.balance_confirmation', c => c.status === 'to_send').length === 1);
  await p.click('button:has-text("Tick all")'); await p.click('button:has-text("Print the letters")'); await wait(1000);
  expect('the letter', (await main()).includes('Sharma Traders') && (await main()).includes('Signature and seal')); expect('letters fit a phone', await fits()); await shot('6-letter');
  await p.click('button:has-text("Balance confirmations") >> nth=-1'); await wait(500); await p.click('button:has-text("Record the reply")'); await wait(400); await p.fill('#au_th', '10000'); await p.click('button[onclick="saveAuReply()"]'); await wait(900);
  expect('the reply agrees', Store.find('fin.balance_confirmation', c => c.status === 'agreed').length === 1); expect('confirmations fit a phone', await fits());
  ok(api('user.language', { lang: 'ml' }, acct), 'ml');
  await signIn('biju@demo.in', '582930'); await p.evaluate(() => { S.au = null; go('auditRoom'); }); await wait(1000);
  expect('Malayalam', (await main()).includes('ചോദ്യങ്ങൾ') && (await main()).includes('മറുപടി നൽകി')); expect('fits a phone in Malayalam', await fits()); await shot('7-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
})();
