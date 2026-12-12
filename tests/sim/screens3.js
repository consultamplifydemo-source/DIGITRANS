// 12 Dec 2026 (found in the Purchase & Stores app's pass 3, 3199f48 and cf9cb07, and here too): each part on an older suite's data in a
// process of its own. B3_PART=<part> node tests/sim/screens3.js
// gate (drop53): Job work › Send material starts blank, so its button is grey until something is picked or typed.
// refresh (drop5): a browser refresh reopens the record and the tile screen it was on (screens that draw once the server answers) instead of Home.
// rights (drop52): a tile a person has opens without a red message: the Accountant's Purchase orders and RFQs, the owner's and the
//   store manager's Supplier bills, the GM's gate and Checks (no list of done checks without the right to see them).
// rfqacc (drop51): the Accountant opens an RFQ (and the request behind it), as RFQ viewers may.
// toast (drop51): messages sit above a pop-up and never on its buttons or boxes, nor on a screen's, on a phone and on a desktop.
const path = require('path');
const PARTS = { gate: 'drop53.js', refresh: 'drop5.js', toast: 'drop51.js', rights: 'drop52.js', rfqacc: 'drop51.js' };
const part = process.env.B3_PART;
if (!part) {
  const { spawnSync } = require('child_process'); let bad = 0;
  for (const k of Object.keys(PARTS)) {
    const r = spawnSync(process.execPath, [__filename], { encoding: 'utf8', maxBuffer: 1 << 28, env: Object.assign({}, process.env, { B3_PART: k }) });
    const out = (r.stdout || '') + (r.stderr || '');
    out.split('\n').filter(l => /^(PASS|FAIL) s3 |UI FAILED|Error|page errors: \[/.test(l)).forEach(l => console.log(l));
    if (r.status !== 0) { bad++; console.log('FAIL part ' + k + ' (exit ' + r.status + ')'); }
  }
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
}
process.on('beforeExit', async () => {
  if (process.__s3) return; process.__s3 = true;
  const uikit = require('./uikit.js');
  const pin = login => { const u = Store.find('mdm.user', x => x.login === login)[0]; Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('222333', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]); Store.forget('mdm.user'); Store._memo = {}; };
  const k = await uikit('s3' + part, part === 'toast' ? { width: 390, height: 844 } : { width: 1100, height: 900 }); let fails = 0;
  const check = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'PASS' : 'FAIL') + ' s3 ' + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 400))); };
  const as = async login => { pin(login); await k.signIn(login, '222333'); };
  const perrs = []; k.p.on('pageerror', e => perrs.push(e.message)); k.p.on('console', m => { if (m.type() === 'error' && !/net::|favicon/.test(m.text())) perrs.push(m.text()); });
  const off = rx => k.p.evaluate(src => { const b = [...document.querySelectorAll('button')].find(x => new RegExp(src).test(x.getAttribute('onclick') || '') && x.offsetParent); return b ? b.disabled : 'none'; }, rx.source);

  if (part === 'gate') {
    await as('digitrans.admin'); await k.p.evaluate(() => newJob()); await k.wait(1200);
    check('job work: Send material grey on the blank form', await off(/^sendJob\(\)/) === true, await off(/^sendJob\(\)/));
    const w = await k.p.evaluate(() => (S.jws.workers[0] || {}).id);
    await k.p.selectOption('#jw_party', w); await k.wait(400);
    check('job work: Send material live once a job worker is picked', await off(/^sendJob\(\)/) === false, await off(/^sendJob\(\)/));
  }

  if (part === 'refresh') {
    await as('digitrans.admin');
    const po = Store.find('purchase.purchase_order', x => !x.deleted_at)[0], rq = Store.find('purchase.purchase_request', x => !x.deleted_at)[0];
    const pb = Store.find('purchase.supplier_bill', x => !x.deleted_at)[0], pt = Store.find('mdm.party', x => !x.deleted_at)[0];
    for (const [name, fn, page, id] of [['purchase order', 'openPo', 'poView', po && po.id], ['request', 'openRequest', 'requestForm', rq && rq.id], ['supplier bill', 'openPBill', 'pbillView', pb && pb.id], ['party', 'openParty', 'partyForm', pt && pt.id]]) {
      if (!id) { check('refresh: data has a ' + name, false); continue; }
      await k.p.evaluate(([f, i]) => window[f](i), [fn, id]); await k.wait(1500);
      const before = await k.p.evaluate(() => S.page);
      await k.p.reload(); await k.wait(2000);
      const after = await k.p.evaluate(() => S.page);
      check('refresh: the ' + name + ' opens again (' + page + ')', before === page && after === page, [before, after]);
    }
    for (const pg of ['stock', 'issue', 'gate', 'company', 'settings', 'pay']) {
      await k.p.evaluate(x => go(x, true), pg); await k.wait(1200); await k.p.reload(); await k.wait(2000);
      const now = await k.p.evaluate(() => ({ page: S.page, text: document.querySelector('#app').innerText.length }));
      check('refresh: the ' + pg + ' screen opens again, drawn', now.page === pg && now.text > 20, now);
    }
  }

  if (part === 'rights') {
    const tokOf = l => { pin(l); return api('auth.signIn', { login: l, secret: '222333' }).data.token; };
    const gm = tokOf('george@demo.in');
    check('rights: the GM opens the gate list (releases held arrivals)', api('gate.expected', {}, gm).ok);
    check('rights: the GM opens lab samples (forces or skips them)', api('lab.list', {}, gm).ok);
    for (const [login, page, what] of [['biju@demo.in', 'buy', 'Accountant: Purchase orders'], ['biju@demo.in', 'rfqs', 'Accountant: RFQs'], ['thomas@demo.in', 'pbills', 'owner: Supplier bills'],
      ['mohan@demo.in', 'pbills', 'store manager: Supplier bills'], ['george@demo.in', 'gate', 'GM: gate'], ['george@demo.in', 'lab', 'GM: lab samples'], ['george@demo.in', 'checks', 'GM: Checks']]) {
      await as(login); await k.p.evaluate(pg => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); go(pg, true); }, page); await k.wait(1500);
      const st = await k.p.evaluate(() => ({ page: S.page, red: [...document.querySelectorAll('#toasts .toast.bad')].map(t => t.innerText), text: document.querySelector('#app').innerText.length }));
      check('rights: ' + what + ' opens without a red message', st.page && !st.red.length && st.text > 20, st);
    }
    const done = await k.p.evaluate(() => document.querySelector('main').innerText.indexOf(T('field.done', 'Done')) >= 0);
    check('rights: Checks shows no list of done checks to someone who may not see them', !done);
  }
  if (part === 'rfqacc') {
    const x = Store.find('purchase.rfq', r => r.purchase_request_id && !r.deleted_at)[0];
    pin('biju@demo.in'); const t = api('auth.signIn', { login: 'biju@demo.in', secret: '222333' }).data.token;
    const r = api('rfq.get', { id: x.id }, t);
    check('rfqacc: the Accountant opens an RFQ with its request', r.ok && r.data.request && r.data.request.id === x.purchase_request_id, r.errors);
    const q = api('requests.get', { id: x.purchase_request_id }, t);
    check('rfqacc: the request alone is still not open to the Accountant', !q.ok);
  }
  if (part === 'toast') {
    for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 768 }]) {
      await k.p.setViewportSize(vp);
      await as('digitrans.admin'); await k.p.evaluate(() => newJob()); await k.wait(1000);
      // a tall pop-up with buttons, then four long messages
      await k.p.evaluate(() => {
        openModal('Test', 'info', '<div style="height:2000px"></div>');
        var sheet = document.querySelector('.sheet .mbody'); sheet.innerHTML = '<label class="f">Why<input id="t_why"></label><button class="btn" id="t_go" onclick="saveX()">Save</button>' + sheet.innerHTML;
        for (var i = 0; i < 4; i++) toast('A long message number ' + i + ' that says what went wrong in a few more words than usual, so it takes the whole width', 'error');
      }); await k.wait(300);
      const r = await k.p.evaluate(() => {
        const t = [...document.querySelectorAll('#toasts .toast')], cover = [];
        const z = n => Number(getComputedStyle(n).zIndex) || 0;
        const top = t.every(x => { const b = x.getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return e && x.contains(e); });
        document.querySelectorAll('.sheet button, .sheet input').forEach(b => { const a = b.getBoundingClientRect(); if (!a.width) return; t.forEach(x => { const c = x.getBoundingClientRect(); if (a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top) cover.push((b.getAttribute('aria-label') || b.id || b.textContent).trim().slice(0, 30)); }); });
        return { top, above: z(document.getElementById('toasts')) > z(document.querySelector('.modal')), cover: cover.filter((x, i, a) => a.indexOf(x) === i) };
      });
      check('messages above a pop-up (' + vp.width + ' px)', r.top && r.above, r);
      check('messages cover none of a pop-up\'s buttons or boxes (' + vp.width + ' px)', !r.cover.length, r.cover);
      await k.p.evaluate(() => { closeModal(); });
      for (const pg of ['requests', 'buy', 'stock', 'counts']) {
        await k.p.evaluate(x => go(x, true), pg); await k.wait(900);
        const c = await k.p.evaluate(() => {
          const t = [...document.querySelectorAll('#toasts .toast')], cover = [];
          document.querySelectorAll('main button, main input, main select').forEach(b => { const a = b.getBoundingClientRect(); if (!a.width || b.offsetParent === null) return; t.forEach(x => { const c = x.getBoundingClientRect(); if (a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top) cover.push((b.getAttribute('aria-label') || b.id || b.textContent).trim().slice(0, 30)); }); });
          return { n: t.length, cover: cover.filter((x, i, a) => a.indexOf(x) === i) };
        });
        check('messages cover nothing on ' + pg + ' (' + vp.width + ' px, ' + c.n + ' messages)', c.n === 4 && !c.cover.length, c);
      }
      await k.p.evaluate(() => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); });
      await k.wait(100);
      const room = await k.p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--toast-room').trim());
      check('the room is given back once the messages are tapped away (' + vp.width + ' px)', room === '0px', room);
    }
  }
  check('no page or console errors', !perrs.length, perrs.slice(0, 5));
  await k.p.context().browser().close();
  process.exit(fails ? 1 : 0);
});
require(path.join(__dirname, PARTS[part]));
