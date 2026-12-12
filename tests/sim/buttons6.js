// 12 Dec 2026 (found in the Purchase & Stores app, b5707f1, and here too): buttons the server would refuse stay grey or hidden until they
// can act. Each part runs an older suite for its data in a process of its own, then drives the page against it. B6_PART=<part> node tests/sim/buttons6.js
// 1. jobwork (drop53): Take back › Save grey until a quantity is typed; a lost quantity also needs Why.
// 2. batch (drop93): every batch pop-up's button (release, hold, reject, recall, retest, dates) grey until its Why / report is typed;
//    Close the recall too.
// 3. count (drop922): Cancel the count grey until Why is typed.
// 4. rfq (drop1978): a quote that came in for an RFQ is ordered from the RFQ's award, so the request shows no order button on it.
// 5. waiver (drop72): a party still missing a required document (its waiver waiting) shows Approve grey, with what is missing.
const path = require('path');
const PARTS = { jobwork: 'drop53.js', batch: 'drop93.js', count: 'drop922.js', rfq: 'drop1978.js', waiver: 'drop72.js' };
const part = process.env.B6_PART;
if (!part) {
  const { spawnSync } = require('child_process'); let bad = 0;
  for (const k of Object.keys(PARTS)) {
    const r = spawnSync(process.execPath, [__filename], { encoding: 'utf8', maxBuffer: 1 << 28, env: Object.assign({}, process.env, { B6_PART: k }) });
    const out = (r.stdout || '') + (r.stderr || '');
    out.split('\n').filter(l => /^(PASS|FAIL) b6 |UI FAILED|Error|page errors: \[/.test(l)).forEach(l => console.log(l));
    if (r.status !== 0) { bad++; console.log('FAIL part ' + k + ' (exit ' + r.status + ')'); }
  }
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
}
process.on('beforeExit', async () => {
  if (process.__b6) return; process.__b6 = true;
  const uikit = require('./uikit.js');
  const pin = login => { const u = Store.find('mdm.user', x => x.login === login)[0]; Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('222333', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]); Store.forget('mdm.user'); Store._memo = {}; };
  const k = await uikit('b6' + part, { width: 1100, height: 900 }); let fails = 0;
  const check = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'PASS' : 'FAIL') + ' b6 ' + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 400))); };
  const as = async login => { pin(login); await k.signIn(login, '222333'); };
  const off = rx => k.p.evaluate(src => { const b = [...document.querySelectorAll('button')].find(x => new RegExp(src).test(x.getAttribute('onclick') || '') && x.offsetParent); return b ? b.disabled : 'none'; }, rx.source);
  const type = async (id, val) => { await k.p.fill('#' + id, val); await k.wait(150); };
  if (part === 'jobwork') {
    const ch = Store.find('purchase.job_work_challan', c => ['sent', 'part_returned', 'overdue'].indexOf(c.status) >= 0)[0];
    await as('anil@demo.in'); await k.p.evaluate(id => openJob(id), ch.id); await k.wait(1200);
    check('job work take back: Save grey with nothing typed', await off(/takeBack\(\)/) === true, await off(/takeBack\(\)/));
    await type('jb0', '0.5'); check('job work take back: Save live once Back unused is typed', await off(/takeBack\(\)/) === false);
    await type('jb0', ''); await type('js0', '0.2'); check('job work take back: a lost quantity with no Why keeps Save grey', await off(/takeBack\(\)/) === true);
    await type('jb_why', 'Swarf'); check('job work take back: Save live with Lost in process and Why', await off(/takeBack\(\)/) === false);
    await type('js0', '0'); check('job work take back: 0 is nothing to take back', await off(/takeBack\(\)/) === true);
  }
  if (part === 'batch') {
    const lot = Store.find('purchase.stock_lot', l => l.status === 'on_hold' || l.status === 'quarantine')[0] || Store.find('purchase.stock_lot', l => l.status === 'available')[0];
    await as('digitrans.admin'); await k.p.evaluate(id => openBatch(id), lot.id); await k.wait(1200);
    for (const kind of ['release', 'hold', 'reject', 'recall', 'retest', 'dates']) {
      await k.p.evaluate(kd => { S.btKind = kd; batchAsk(kd); }, kind); await k.wait(300);
      const box = kind === 'retest' ? 'bt_note' : 'bt_reason', rx = kind === 'dates' ? /saveBatchDates\(\)/ : /doBatch\(\)/;
      check('batch ' + kind + ': grey until ' + (kind === 'retest' ? 'the report' : 'Why') + ' is typed', await off(rx) === true, await off(rx));
      await type(box, 'Test passed'); check('batch ' + kind + ': live once it is typed', await off(rx) === false);
      await k.p.evaluate(() => closeModal());
    }
    await k.p.evaluate(() => { S.bt.recall = { id: 'x', no: 'RCL/1', date: '2026-12-01', status: 'open', reason: 'r', by: 'b', held: 0, version: 1 }; recallCloseAsk(); }); await k.wait(300);
    check('close the recall: grey until How it ended is typed', await off(/doRecallClose\(\)/) === true);
    await type('rc_close', 'Goods back'); check('close the recall: live once typed', await off(/doRecallClose\(\)/) === false);
  }
  if (part === 'count') {
    const c = Store.find('purchase.physical_count', x => ['counting', 'in_review', 'adjusting'].indexOf(x.status) >= 0)[0];
    await as('digitrans.admin'); await k.p.evaluate(id => openCount(id), c.id); await k.wait(1200);
    check('count: Cancel the count grey until Why is typed', await off(/pcCancel\(\)/) === true, await off(/pcCancel\(\)/));
    await type('pc_cr', 'Wrong place'); check('count: Cancel the count live once Why is typed', await off(/pcCancel\(\)/) === false);
  }
  if (part === 'rfq') {
    const q = Store.find('purchase.supplier_quote', x => x.rfq_id && x.status === 'received').find(x => { const r = Store.get('purchase.rfq', x.rfq_id); return !r || r.awarded_quote_id !== x.id; });
    pin('priya1978@demo.in');
    const tok = api('auth.signIn', { login: 'priya1978@demo.in', secret: '222333' }).data.token;
    const d = api('requests.get', { id: q.purchase_request_id }, tok).data, mine = d.request.quotes.find(x => x.id === q.id);
    check('rfq: requests.get says a quote of an RFQ not awarded to it cannot be ordered here', mine && mine.orderable === false, mine);
    Tx._dry = true; const r = api('po.save', { quoteId: q.id, submit: true }, tok); Tx._dry = false;
    check('rfq: the server still refuses it (the reason the button goes)', !r.ok);
    await as('priya1978@demo.in'); await k.p.evaluate(id => openRequest(id), q.purchase_request_id); await k.wait(1500);
    const idx = await k.p.evaluate(id => S.rq.request.quotes.findIndex(x => x.id === id), q.id);
    check('rfq: no order button on that quote', await off(new RegExp('poFromQuote\\(' + idx + '\\)')) === 'none', await off(new RegExp('poFromQuote\\(' + idx + '\\)')));
  }
  if (part === 'waiver') {
    const w = Store.find('mdm.party_document', d => d.status === 'waiver_requested')[0], pt = Store.get('mdm.party', w.party_id);
    await as('george@demo.in'); await k.p.evaluate(id => openParty(id), pt.id); await k.wait(1500);
    check('waiver: Approve grey while a required document is missing', await off(/verifyParty\(\)/) === true, await off(/verifyParty\(\)/));
    const t = await k.p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /verifyParty\(\)/.test(x.getAttribute('onclick') || '')); return b ? b.title : ''; });
    check('waiver: the grey Approve says what is missing', /PAN/i.test(t), t);
  }
  const errs = await k.p.evaluate(() => 0); void errs;
  await k.p.context().browser().close();
  process.exit(fails ? 1 : 0);
});
require(path.join(__dirname, PARTS[part]));
