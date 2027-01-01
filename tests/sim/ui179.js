// Drop 17.9 on screen, phone width: the item's checklist editor asks Mandatory or optional and the good band; the inspector picks
// good / acceptable / rejected, sees each grade live, and a rejected mandatory check says the whole quantity will be rejected; Malayalam.
const { signInAs, addUser, party, approvedPo } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
  const mkU = (name, login, roles) => { const pin = ok(api('users.save', { name, login, roles }, dt), 'u').tempPin; return { tok: signInAs(login, pin, '583920'), login }; };
  const pe = mkU('Priya Purchase', 'priya179u@demo.in', ['PURCHASE_EXEC']), insp = mkU('Suresh Inspector', 'suresh179u@demo.in', ['PROD_SUP']);
  const store = addUser(dt, 'Chandran Receiver', 'chandran179u@demo.in', ['STOREKEEPER']), acct = addUser(dt, 'Biju Accounts', 'biju179u@demo.in', ['ACCOUNTANT']), accMgr = addUser(dt, 'Meera Accounts', 'meera179u@demo.in', ['ACC_MGR']);
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel rod 12 mm', hsn_sac: '7214', rate: 60, base_uom: 'KGS', tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const V = ok(api('parties.save', party({ name: 'Kochi Steels', gstin: '32AAACK1792F1Z1', phone: '9847179101', customer: false, vendor: true }), pe.tok), 'v').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, accMgr), 'verify');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page179.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const signIn = async (login, pn) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pn); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  // ---------- Purchase writes the item's receiving checklist
  await signIn(pe.login, '583920');
  await p.evaluate(id => openChecklists(id), it.id); await wait(800);
  await p.evaluate(() => editChecklist()); await wait(400);
  let t = await p.textContent('main');
  expect('a new parameter asks Mandatory or optional and the good band', t.includes('Mandatory or optional') && t.includes('Good from') && t.includes('Good up to') && !t.includes('If out of range'), t.slice(0, 400));
  await p.evaluate(() => { S.cklEdit.params = [{ parameter: 'Diameter', kind: 'number', min: 11.8, max: 12.2, goodMin: 11.9, goodMax: 12.1, unit: 'mm', mandatory: true, evidence: 'none' },
    { parameter: 'Rust', kind: 'grade', mandatory: true, evidence: 'none' }, { parameter: 'Paint marking', kind: 'pass_fail', mandatory: true, evidence: 'none' }]; drawCkRows(); });
  await wait(200);
  await p.selectOption('#ckrows .line:nth-child(3) select:last-of-type', 'no').catch(() => {});
  const sels = await p.$$eval('#ckrows .line', ls => ls.map(l => [...l.querySelectorAll('select')].map(s => s.value)));
  if (sels[2] && sels[2].indexOf('no') < 0) await p.evaluate(() => { S.cklEdit.params[2].mandatory = false; drawCkRows(); });
  expect('…the answer can be good / acceptable / rejected', (await p.$$eval('#ckrows select option', o => o.map(x => x.value))).includes('grade'));
  await p.screenshot({ path: path.join(OUT, 'a179-1-editor.png'), fullPage: true });
  await p.evaluate(() => saveChecklist()); await wait(800);
  t = await p.textContent('main');
  expect('saved: the list shows the good band and Mandatory / Optional', t.includes('good 11.9 – 12.1') && t.includes('Mandatory') && t.includes('Optional'), t.slice(0, 500));
  expect('fits the phone', await fits());

  // ---------- goods arrive; the inspector checks them
  const mkPo = qty => { const o = ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines: [{ item_id: it.id, qty, rate: 55 }] }, pe.tok), 'po').order; return approvedPo(ok(api('po.submit', { id: o.id }, pe.tok), 'sub').order, pe.tok); };
  const o = mkPo(100); const g = ok(api('grn.create', { poId: o.id, lines: [{ poLineId: o.lines[0].id, qty: 100 }] }, store), 'grn').result;
  await signIn(insp.login, '583920');
  await p.evaluate(() => go('inspect')); await wait(900);
  await p.fill('#ik0_0', '11.85'); await wait(150);
  await p.click('#ik0_1 button[data-x="good"]'); await p.click('#ik0_2 button[data-x="pass"]'); await wait(200);
  t = await p.textContent('main');
  expect('11.85 mm shows Acceptable, rust Good, and the line says accepted and noted', (await p.textContent('#ik0_0_r')).includes('Acceptable') && (await p.textContent('#ik0_1_r')).includes('Good') && t.includes('Acceptable: accepted and noted'), t.slice(0, 600));
  await p.click('#ik0_1 button[data-x="rejected"]'); await wait(200);
  t = await p.textContent('main');
  expect('rust picked Rejected (mandatory): the whole quantity will be rejected', (await p.textContent('#ik0_1_r')).includes('Rejected') && t.includes('the whole quantity will be rejected'));
  expect('each parameter is marked Mandatory or Optional', (await p.$$eval('[data-f^="check_"] .chip', x => x.map(e => e.textContent))).filter(x => /Mandatory|Optional/.test(x)).length === 3);
  await p.screenshot({ path: path.join(OUT, 'a179-2-inspect.png'), fullPage: true });
  expect('fits the phone', await fits());
  await p.evaluate(() => saveInspect(0)); await wait(800);
  const gl = Store.find('purchase.grn_line', l => l.goods_receipt_id === g.id)[0];
  expect('saved: all 100 rejected though the other checks passed', Number(gl.rejected_qty) === 100 && Number(gl.accepted_qty) === 0 && gl.check_grade === 'rejected', [gl.rejected_qty, gl.accepted_qty]);

  // ---------- Malayalam
  const o2 = mkPo(20); ok(api('grn.create', { poId: o2.id, lines: [{ poLineId: o2.lines[0].id, qty: 20 }] }, store), 'grn2');
  await p.evaluate(() => new Promise(res => call('user.language', { lang: 'ml' }, res)));
  await signIn(insp.login, '583920');
  await p.evaluate(() => go('inspect')); await wait(900);
  await p.click('#ik0_1 button[data-x="rejected"]'); await wait(200);
  t = await p.textContent('#app');
  expect('Malayalam: the grades and the mandatory note', t.includes('നിരസിച്ചു') && t.includes('നല്ലത്') && t.includes('മുഴുവൻ അളവും നിരസിക്കും'));
  expect('fits ml', await fits()); await p.screenshot({ path: path.join(OUT, 'a179-3-ml.png'), fullPage: true });

  await b.close(); finish();
  const failed = results.filter(r => r.startsWith('FAIL')).length;
  if (failed || errors.length) { console.log('UI FAILED'); process.exit(1); } else console.log('UI OK');
})();
