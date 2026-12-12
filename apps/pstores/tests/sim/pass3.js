// Pass 3 (every screen opens and saves only on a change): checks on the page, each part on an older suite's data in a process of
// its own. node tests/sim/pass3.js [part]
// 1. gate (drop53): Job work › Send material starts blank, so its button is grey until something is picked or typed.
// 2. find (drop5; findb drop92 for batches): every list with a Find box narrows to a word of one of its rows, keeps that row, and shows nothing for a word no
//    row has; parties and items show an archived one only with Include archived.
// 3. refresh (drop5): a browser refresh reopens the purchase order, the request, the supplier bill and the party it was on, and a
//    tile screen that draws only once the server answers (Give from store, the gate, Company …) instead of Home.
// 5. rights (drop52): a tile a person has opens without a red message: the Accountant's Purchase orders and RFQs, the owner's and the
//    store manager's Supplier bills, the GM's gate, lab samples and Checks (no list of done checks without the right to see them).
// 6. rfqacc (drop51): the Accountant opens an RFQ (and the request behind it), as RFQ viewers may.
// 4. toast (drop51): messages sit above a pop-up and never on its buttons or boxes, nor on a screen's, on a phone and on a desktop.
const path = require('path');
const PARTS = { gate: 'drop53.js', find: 'drop5.js', findb: 'drop92.js', refresh: 'drop5.js', toast: 'drop51.js', rights: 'drop52.js', rfqacc: 'drop51.js' };
const part = process.argv[2];
if (!part) {
  const { spawnSync } = require('child_process'); let bad = 0;
  for (const k of Object.keys(PARTS)) {
    const r = spawnSync(process.execPath, [__filename, k], { encoding: 'utf8', maxBuffer: 1 << 28 });
    const out = (r.stdout || '') + (r.stderr || '');
    out.split('\n').filter(l => /^(PASS|FAIL) p3 |UI FAILED|Error|page errors: \[/.test(l)).forEach(l => console.log(l));
    if (r.status !== 0) { bad++; console.log('FAIL part ' + k + ' (exit ' + r.status + ')'); }
  }
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
}
process.on('beforeExit', async () => {
  if (process.__p3) return; process.__p3 = true;
  const uikit = require('./uikit.js');
  const pin = login => { const u = Store.find('mdm.user', x => x.login === login)[0]; Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('222333', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]); Store.forget('mdm.user'); Store._memo = {}; };
  const k = await uikit('p3' + part, part === 'toast' ? { width: 390, height: 844 } : { width: 1100, height: 900 }); let fails = 0;
  const check = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'PASS' : 'FAIL') + ' p3 ' + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 400))); };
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

  if (part === 'find' || part === 'findb') {
    await as('digitrans.admin');
    // an archived party and item, so Include archived has something to show
    const tok = (() => { pin('digitrans.admin'); return api('auth.signIn', { login: 'digitrans.admin', secret: '222333' }).data.token; })();
    const pt = Store.find('mdm.party', x => !x.deleted_at && !Store.find('fin.open_item', o => o.party_id === x.id && o.status !== 'settled' && o.status !== 'written_off').length)[0], it = Store.find('mdm.item', x => !x.deleted_at && !Store.find('purchase.stock_balance', b => b.item_id === x.id && Number(b.on_hand) !== 0).length)[0];
    const arch = (table, row, set) => { Store.apply(table, [], [{ id: row.id, row: Object.assign({}, row, set) }]); Store.forget(table); };
    if (pt) { const v = Store.find('mdm.vendor', x => x.party_id === pt.id)[0]; if (v) arch('mdm.vendor', v, { status: 'inactive' }); arch('mdm.party', Store.get('mdm.party', pt.id), { status: 'inactive' }); }
    if (it) arch('mdm.item', Store.get('mdm.item', it.id), { status: 'inactive' });
    Store._memo = {};
    const ra = pt && api('archive.record', { table: 'mdm.party', id: pt.id }, tok), ri = it && api('archive.record', { table: 'mdm.item', id: it.id }, tok);
    check('find: a party and an item moved to the archive for the check', ra && ra.ok && ri && ri.ok, [ra, ri]);
    const LISTS = part === 'findb' ? [['items', 'iq', 'items.list'], ['stock', 'sq', 'stock.list'], ['hsn', 'hq', 'hsn.list'], ['batches', 'btq', 'batches.list']]
      : [['parties', 'pq', 'parties.list'], ['items', 'iq', 'items.list'], ['stock', 'sq', 'stock.list'], ['requests', 'rqq', 'requests.list'], ['buy', 'poq', 'po.list'], ['pbills', 'pbq', 'pbills.list']];
    for (const [page, box, action] of LISTS) {
      await k.p.evaluate(pg => go(pg, true), page); await k.wait(1500);
      const rows = await k.p.evaluate(a => { const key = Object.keys(FIND_).find(x => x.indexOf(a + ' ') === 0); return key ? findRows(FIND_[key].d).map(r => String(r[FIND_SPEC_[a].say] || '')) : null; }, action);
      if (!rows || !rows.length) { check('find ' + page + ': has rows to try', false, rows); continue; }
      const target = rows.find(r => r.split(/\s+/).some(w => w.length >= 4)) || rows[0];
      const word = target.split(/\s+/).filter(w => w.length >= 3).sort((a, b) => b.length - a.length)[0] || target;
      const others = rows.filter(r => r.toLowerCase().indexOf(word.toLowerCase()) < 0 && !/\d/.test(word));
      await k.p.fill('#' + box, word); await k.p.dispatchEvent('#' + box, 'input'); await k.wait(700);
      const txt = await k.p.evaluate(() => document.querySelector('main').innerText);
      check('find ' + page + ': "' + word + '" keeps ' + target, txt.indexOf(target) >= 0, txt.slice(0, 300));
      if (others.length) check('find ' + page + ': "' + word + '" leaves out ' + others[0], txt.indexOf(others[0]) < 0 || others[0].toLowerCase().indexOf(word.toLowerCase()) >= 0, others[0]);
      await k.p.fill('#' + box, 'qqzzxxw'); await k.p.dispatchEvent('#' + box, 'input'); await k.wait(900);
      const none = await k.p.evaluate(() => document.querySelector('main').innerText);
      check('find ' + page + ': a word no row has shows none of them', !rows.some(r => r && none.indexOf(r) >= 0), rows.filter(r => r && none.indexOf(r) >= 0).slice(0, 3));
    }
    // every filter chip of the lists answers without an error and keeps the screen
    for (const page of ['parties', 'items', 'stock', 'requests', 'buy', 'pbills', 'batches', 'counts', 'transfers', 'adjustments', 'quickBuy']) {
      await k.p.evaluate(pg => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); go(pg, true); }, page); await k.wait(900);
      const n = await k.p.evaluate(() => document.querySelectorAll('main .chips[role=group] button').length);
      let bad = [];
      for (let i = 0; i < n; i++) {
        await k.p.evaluate(j => { const c = document.querySelectorAll('main .chips[role=group] button')[j]; if (c) c.click(); }, i); await k.wait(500);
        const st = await k.p.evaluate(pg => ({ page: S.page, bad: [...document.querySelectorAll('#toasts .toast.bad')].map(t => t.innerText), list: !!document.querySelector('main') }), page);
        if (st.bad.length || !st.list) bad.push({ i, st });
      }
      check('chips on ' + page + ': all ' + n + ' answer without an error', !bad.length, bad);
    }
    for (const [page, box, key, row] of [['parties', 'pq', 'pArch', pt && Store.get('mdm.party', pt.id) ? null : pt], ['items', 'iq', 'iArch', it]]) {
      const name = page === 'parties' ? pt && pt.name : it && it.name; if (!name) continue;
      await k.p.evaluate(pg => { S.pArch = false; S.iArch = false; go(pg, true); }, page); await k.wait(1200);
      const without = await k.p.evaluate(() => document.querySelector('main').innerText);
      check(page + ': an archived one is left out without Include archived', without.indexOf(name) < 0, name);
      await k.p.locator('.archtoggle input').first().check(); await k.wait(1200);
      const withA = await k.p.evaluate(() => document.querySelector('main').innerText);
      check(page + ': an archived one shows with Include archived', withA.indexOf(name) >= 0, name);
      await k.p.fill('#' + box, name.split(/\s+/)[0]); await k.p.dispatchEvent('#' + box, 'input'); await k.wait(700);
      check(page + ': Find with Include archived finds it', (await k.p.evaluate(() => document.querySelector('main').innerText)).indexOf(name) >= 0, name);
      void key; void row;
    }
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
