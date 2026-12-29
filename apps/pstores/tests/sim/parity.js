// Parity with the full system (13 Dec 2026): fixes main made after the app was cut, ported here.
//  rights (drop53.js data): gate security (no purchase.po_line.view) gets an order without its value, quote check, advance or
//          amendments (noRates), no purchase order PDF, and the order's History and edit log keep its rates and totals hidden
//          (main 6e662fe, cf5b94e: PO_MONEY_LOG_, dtKeysLogMask_); register 10.29 offers a Status filter (main 3244121)
//  jobs   (fresh system): the daily stores e-mail goes once a day (main 606c136: dtSentToday_, dtMarkSent_); setupAll drops the
//          cached dictionary and files list at its end (main dtSetupDropCaches_); Pay vendors and the Payment queue open Bank and
//          cash accounts for people who keep them (main 4b614cd: ME_RIGHTS_, banksBtn, PAGES.banks)
// node tests/sim/parity.js runs both parts, each in a process of its own (PARITY_PART).
const path = require('path'), fs = require('fs');
const PARTS = { rights: 'drop53.js', jobs: '' };
const part = process.env.PARITY_PART;
if (!part) {
  const { spawnSync } = require('child_process'); let bad = 0;
  Object.keys(PARTS).forEach(k => {
    const r = spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { PARITY_PART: k }), encoding: 'utf8', maxBuffer: 1 << 28 });
    String(r.stdout || '').split('\n').filter(l => /^(PASS|FAIL) par |^par /.test(l)).forEach(l => console.log(l));
    if (r.status !== 0) { bad++; console.log('FAIL part ' + k + ' (exit ' + r.status + ')' + (r.stderr ? '  ' + String(r.stderr).slice(-600) : '')); }
  });
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED');
  process.exit(bad ? 1 : 0);
}
let fails = 0;
const check = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'PASS' : 'FAIL') + ' par ' + part + ' ' + name + (cond || extra === undefined ? '' : '  ' + String(JSON.stringify(extra)).slice(0, 500))); };
const finish = () => { console.log('par ' + part + ': ' + fails + ' faults'); process.exit(fails ? 1 : 0); };
function people() {
  const company = () => Store.all('mdm.company')[0];
  const setPin = u => { Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, Store.get('mdm.user', u.id), { pin_hash: dtHashSecret_('222333', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false, status: 'active' }) }]); Store.forget('mdm.user'); Store._memo = {}; };
  const raw = global.apiRaw || global.api;
  const tokenOf = u => { setPin(u); const r = raw('auth.signIn', { login: u.login, secret: '222333' }); if (!r.ok) throw new Error('sign in ' + u.login + ' ' + JSON.stringify(r)); return r.data.token; };
  const dtUser = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0];
  const tok = tokenOf(dtUser), sys = Auth.context(dtUser, company(), '');
  const onJob = codes => { const ch = Store.all('mdm.role').filter(r => codes.indexOf(r.code) >= 0 && !dtRoleOn_(r)).map(r => ({ code: r.code, on: true })); if (ch.length) { const j = raw('jobroles.apply', { changes: ch, reason: 'Parity', confirm: true }, tok); if (!j.ok) throw new Error('job roles ' + JSON.stringify(j)); } };
  const makePerson = code => {
    const login = 'par.' + code.toLowerCase();
    let u = Store.find('mdm.user', x => x.login === login)[0];
    if (!u) {
      const role = Store.find('mdm.role', r => r.code === code)[0];
      Tx.run('par_user', sys, tx => { u = tx.insert('mdm.user', { login, display_name: 'Par ' + role.name, user_kind: 'employee', auth_method: 'pin', mfa_enabled: false, ui_language: 'en', default_branch_id: sys.branchId, failed_attempts: 0, is_protected: false, status: 'active', must_change_secret: false });
        tx.insert('mdm.user_role', { user_id: u.id, role_id: role.id, company_id: company().id, branch_id: '', valid_from: new Date(Date.now() - 864e5) }); });
      u = Store.get('mdm.user', u.id); Auth._idx = null;
    }
    return { u, tok: tokenOf(u), ctx: () => Auth.context(Store.get('mdm.user', u.id), company(), '') };
  };
  return { company, raw, tok, sys, onJob, makePerson };
}

if (part === 'rights') {
  process.on('beforeExit', () => {
    if (process.__par) return; process.__par = true; process.exitCode = 0;
    const P = people(), raw = P.raw;
    P.onJob(['GATE_SECURITY']);
    const gate = P.makePerson('GATE_SECURITY'), pe = P.makePerson('PURCHASE_EXEC');
    check('gate security sees orders but not their lines', gate.ctx().can('purchase.purchase_order.view') && !gate.ctx().can('purchase.po_line.view'));
    const o = Store.all('purchase.purchase_order').find(x => Store.find('purchase.goods_receipt', g => g.purchase_order_id === x.id).length);
    check('an order with receipts to open', !!o);
    if (o) {
      const g = raw('po.get', { id: o.id }, gate.tok);
      check('gate security opens the order', g.ok, g);
      if (g.ok) {
        const x = g.data.order;
        check('...its lines carry no rate or amount', x.lines.every(l => l.rate === undefined && l.net === undefined && l.amount === undefined), x.lines[0]);
        check('...nor the order\'s value (6e662fe)', x.total == null && x.taxable == null && x.tax == null, [x.total, x.taxable, x.tax]);
        check('...nor its quote check, advance or amendments, and the screen is told (noRates)', x.quoteCheck == null && x.advancePct == null && x.advanceAllowed == null && x.advancePaid == null && !(x.amendments || []).length && !x.canPayAdvance && x.noRates === true,
          { q: x.quoteCheck, a: x.advancePct, am: x.amendments, n: x.noRates });
      }
      const full = raw('po.get', { id: o.id }, pe.tok);
      check('the purchase executive still gets the order\'s value', full.ok && full.data.order.total > 0 && !full.data.order.noRates, full.ok ? full.data.order.total : full);
      const pdfG = raw('pdf.get', { kind: 'purchase_order', id: o.id }, gate.tok);
      check('gate security cannot have the purchase order PDF (it carries the rates)', !pdfG.ok && (pdfG.errors || []).some(e => e.code === 'no_access'), pdfG.ok ? 'made' : pdfG.errors);
      const pdfP = raw('pdf.get', { kind: 'purchase_order', id: o.id }, pe.tok);
      check('the purchase executive still has it', pdfP.ok, pdfP.errors);
      // History and the edit log: a rate and the total changed, as an amendment does
      const ln = Store.find('purchase.po_line', l => l.purchase_order_id === o.id)[0];
      Tx.run('par_hist', P.sys, tx => { tx.update('purchase.po_line', ln.id, { rate: 777.5, net_rate: 777.5 }); tx.update('purchase.purchase_order', o.id, { total_value: 98765.25, taxable_value: 88888.75 }); });
      const MONEY_RX = /(?<![\w.])(777(\.50?)?|98,?765(\.25)?|88,?888(\.75)?)(?!\w)/;   // the changed figures standing on their own: not the digits of a time (…46.777Z) or an id
      const hg = raw('history.get', { table: 'purchase.purchase_order', id: o.id }, gate.tok);
      check('gate security opens the order\'s history', hg.ok, hg.errors);
      check('...which shows no rate or total (cf5b94e)', hg.ok && !MONEY_RX.test(JSON.stringify(hg.data)), hg.ok ? (JSON.stringify(hg.data).match(/.{40}(777|98765|88888).{20}/g) || []).slice(0, 3) : hg);
      const hp = raw('history.get', { table: 'purchase.purchase_order', id: o.id }, pe.tok);
      check('the purchase executive\'s history still shows the new rate and total', hp.ok && MONEY_RX.test(JSON.stringify(hp.data)) && /98,?765/.test(JSON.stringify(hp.data)), hp.ok ? JSON.stringify(hp.data).slice(0, 300) : hp);
      const logRows = Store.all('wf.audit_log').filter(a => a.record_id === o.id || a.record_id === ln.id).slice(-4);
      const masked = logRows.map(a => dtLogMask_(gate.ctx(), a)), plain = logRows.map(a => dtLogMask_(pe.ctx(), a));
      check('the edit log masks the order\'s money for gate security, as History does', masked.length && !MONEY_RX.test(JSON.stringify(masked)) && /\*\*\*/.test(JSON.stringify(masked)), JSON.stringify(masked).slice(0, 300));
      check('...and not for the purchase executive', MONEY_RX.test(JSON.stringify(plain)) && /98765/.test(JSON.stringify(plain)));
    }
    // 10.29 Quick purchases: a Status filter with its choices (3244121)
    const regs = raw('registers.list', {}, pe.tok);
    const q = regs.ok && regs.data.registers.find(r => r.no === '10.29');
    check('register 10.29 offers a Status filter with the quick purchase statuses', q && q.filters.indexOf('status') >= 0 && (q.statuses || []).length > 2, q ? { f: q.filters, s: q.statuses } : regs.errors || 'no 10.29');
    finish();
  });
  require(path.join(__dirname, PARTS[part]));
}

if (part === 'jobs') {
  const { addUser, signInAs } = require('./lib.js');
  const P = people(), A = P.company(), sys = Jobs.sysUser(A.id);
  // ---- the daily stores e-mail goes once a day
  const dt = signInAs('digitrans.admin', '222333');
  addUser(dt, 'Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
  global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };
  const s = Store.find('cfg.settings', x => x.key === 'stores.daily_report' && x.company_id === A.id)[0];
  Tx.run('par_set', P.sys, tx => tx.update('cfg.settings', s.id, { value: 'yes' }));
  const first = dtStoresMail_(sys), n1 = MailApp.sent.length;
  check('the daily stores report goes out', /^sent [1-9]/.test(first) && n1 > 0, first);
  const again = dtStoresMail_(sys);
  check('a nightly run started again the same day does not send it twice (606c136)', again === 'sent today already' && MailApp.sent.length === n1, [again, MailApp.sent.length]);
  // ---- setupAll drops the cached dictionary and files list at its end
  Config.dd(); Config.files();
  Cache_.put('dd' + DT.DD_VERSION, { stale: true }); Cache_.put('files', { stale: true });
  setupAll();
  check('setupAll drops the cached dictionary (606c136)', !Cache_.get('dd' + DT.DD_VERSION) || !Cache_.get('dd' + DT.DD_VERSION).stale, Cache_.get('dd' + DT.DD_VERSION) && Object.keys(Cache_.get('dd' + DT.DD_VERSION)).slice(0, 3));
  check('...and the cached files list', !Cache_.get('files') || !Cache_.get('files').stale);
  // ---- Bank and cash accounts on Pay vendors and the Payment queue
  const acc = P.makePerson('ACC_MGR'), sk = P.makePerson('STOREKEEPER');
  const meA = P.raw('me', {}, acc.tok), meS = P.raw('me', {}, sk.tok);
  check('me carries the bank account rights for people who keep them (4b614cd)', meA.ok && acc.ctx().can('mdm.bank_account.edit') && meA.data.may && meA.data.may['mdm.bank_account.edit'] === 1, meA.ok ? meA.data.may : meA);
  check('...and not for the storekeeper', meS.ok && !(meS.data.may || {})['mdm.bank_account.edit'] && !(meS.data.may || {})['mdm.bank_account.create']);
  const page = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const body = name => { const i = page.indexOf('function ' + name + '('); return i < 0 ? '' : page.slice(i, page.indexOf('\nfunction ', i + 10)); };
  check('Pay vendors and the Payment queue draw the Bank and cash accounts button', /banksBtn\(\)/.test(body('drawPay')) && /banksBtn\(\)/.test(body('drawQueue')) && /PAGES\.banks\s*=/.test(page));
  const help = fs.readFileSync(path.join(__dirname, '../../src/HelpData.gs'), 'utf8');
  check('Help: Pay vendors covers the banks page', /id: 'pay'[^\n]*pages: \['pay', 'banks'\]/.test(help) && help.includes('Our own bank account is not set up yet'));
  finish();
}
