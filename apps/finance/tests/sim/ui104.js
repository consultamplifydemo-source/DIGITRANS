// Drop 10.4 in the real page, on a phone: the accountant brings in a CSV statement, one line matches by itself, two equal payments are
// matched by ticking, charges are entered from the line and posted by the Accounts Manager, who finishes; a post-dated cheque; Malayalam.
const { fullLedgers, signInAs, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const acc = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '481920'), acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930');
  const sales = user('Asha Sales', 'asha@demo.in', ['SALES_EXEC'], '702152');
  const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], accU = Auth.user(acc), day = n => dtYmd_(dtAddDays_(dtDay_(), n));
  const shar = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), sales), 'c').party;
  const jv = (date, dr, cr, amt) => Tx.run('t', accU, tx => Ledger.post(tx, accU, { voucherType: 'journal', date: dtDay_(date), sourceTable: 'test', sourceId: Utilities.getUuid(), module: 'C1', narration: 'Rent', lines: [{ ledger_id: led(dr).id, debit: amt }, { ledger_id: led(cr).id, credit: amt }] }));
  ok(api('receipts.create', { partyId: shar.id, amount: 5000, mode: 'neft_rtgs', instrument_no: 'UTR880011', receipt_date: '2026-11-03' }, acc), 'receipt');
  jv('2026-11-04', '5530', '1210', 400); jv('2026-11-04', '5530', '1210', 400);
  const csv = 'Statement of account,,,,\nDate,Narration,Chq/Ref No,Withdrawal Amt,Deposit Amt,Closing Balance\n03/11/26,"NEFT CR, SHARMA",UTR880011,,"5,000.00","5,000.00"\n04/11/26,RENT A,,400.00,,"4,600.00"\n04/11/26,RENT B,,400.00,,"4,200.00"\n05/11/26,SMS CHARGES,,18.00,,"4,182.00"\n';

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page104.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Not needed'));
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   // messages stay until tapped (Drop 17.8) and can cover a button: tapped away first, as ui95 and ui114 do (the full system's ui104 fails here too)
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a104-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main');

  await signIn('biju@demo.in', '582930');
  await p.evaluate(() => go('bankRecon')); await wait(900);
  expect('no statement yet', (await main()).includes('No statement brought in yet'));
  await p.click('button:has-text("Bring in a statement")'); await wait(600);
  await p.setInputFiles('#brc_file', { name: 'nov.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }); await wait(1200);
  let t = await main();
  expect('the file is read: 4 lines, balance 4,182, a comma inside quotes kept', t.includes('4 lines') && t.includes('4,182') && t.includes('NEFT CR, SHARMA'));
  expect('fits a phone', await fits());
  await shot('1-import');
  await p.click('button:has-text("Bring in these lines")'); await wait(1500);
  t = await main();
  expect('brought in: one matched by itself, three to match', t.includes('To match · 3') && !t.includes('NEFT CR, SHARMA'));
  expect('fits a phone', await fits());
  await shot('2-work');
  const boxes = await p.$$('input[data-l]'); await boxes[0].check(); await boxes[1].check();
  expect('one side ticked: the difference shows and Match is off', (await p.textContent('#brc_sum')).includes('Difference') && await p.$eval('#brc_go', e => e.disabled));
  for (const x of await p.$$('input[data-b]')) await x.check();
  expect('both sides agree: Match is on', !(await p.textContent('#brc_sum')).includes('Difference') && !(await p.$eval('#brc_go', e => e.disabled)));
  await shot('3-ticked');
  await p.click('#brc_go'); await wait(1000);
  expect('matched', (await main()).includes('To match · 1'));
  await p.click('button:has-text("Enter in the books")'); await wait(500);
  await shot('4-enter');
  await p.click('button:has-text("Enter in the books") >> nth=-1'); await wait(1200);
  const vo = Store.find('fin.voucher', v => v.narration === 'SMS CHARGES')[0];
  expect('charges entered as a draft, shown as waiting', !!vo && vo.status === 'draft' && (await main()).includes('waiting to be posted'));
  ok(api('vouchers.post', { id: vo.id, version: vo.version }, acc), 'post');
  await signIn('meera@demo.in', '481920');
  await p.evaluate(() => go('bankRecon')); await wait(900);
  expect('nothing left to match', (await main()).includes('Nothing left to match'));
  await p.click('button:has-text("Reconciliation statement")'); await wait(900);
  t = await main();
  expect('the statement: books and bank 4,182', (t.match(/4,182/g) || []).length >= 3 && !t.includes('Difference'));
  expect('fits a phone', await fits());
  await shot('5-statement');
  await p.click('button:has-text("Finish the reconciliation")'); await wait(1200);
  expect('finished', Store.find('fin.bank_recon', x => x.status === 'finished').length === 1 && (await main()).includes('Finished up to'));
  await p.click('.chips button:has-text("Matched")'); await wait(400);
  expect('matches are locked', !(await main()).includes('Take the match off'));

  await p.evaluate(() => go('cheques')); await wait(900);
  await p.click('button:has-text("Add a post-dated cheque")'); await wait(500);
  await p.selectOption('#cq_party', shar.id); await p.fill('#cq_no', '700123'); await p.fill('#cq_date', day(7)); await p.fill('#cq_amt', '2500'); await p.fill('#cq_drawn', 'SBI');
  await shot('6-pdc');
  await p.click('button:has-text("Save")'); await wait(1000);
  t = await main();
  expect('the post-dated cheque is held', t.includes('700123') && t.includes('2,500') && Store.find('fin.pdc', x => x.status === 'held').length === 1);
  expect('fits a phone', await fits());
  ok(api('user.language', { lang: 'ml' }, acc), 'ml');
  await signIn('meera@demo.in', '481920');
  await p.evaluate(() => { S.brc = null; go('bankRecon'); }); await wait(1000);
  t = await main();
  expect('Malayalam', t.includes('സ്റ്റേറ്റ്മെന്റ് കൊണ്ടുവരിക') && t.includes('ഒത്തുനോക്കാൻ'));
  expect('fits a phone in Malayalam', await fits());
  await shot('7-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
