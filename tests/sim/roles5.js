// Roles pass 5 (ported from the Purchase & Stores app's pass 5, Dec 2026): four faults found by calling every action as every role.
//  route  (drop5.js data):  an order drafted by one person and sent by another goes to neither of them, and nobody decides what they made
//  admin  (drop51.js data): an L2 administrator does not give the owner, the Super admin or the General Manager a new one-time PIN, disable
//                           them or change their access; Users offers edit, PIN and access only where allowed, and marks the roles one may give
//  rights (drop53.js data): gate security (no purchase.po_line.view) gets an order without rates, receipts or bills; a supplier bill lists its
//                           debit notes only to people who see debit notes
// node tests/sim/roles5.js runs the three parts, each in a process of its own (the part is passed as ROLES5_PART: the simulator reads argv).
const path = require('path');
const PARTS = { route: 'drop5.js', admin: 'drop51.js', rights: 'drop53.js' };
const part = process.env.ROLES5_PART;
if (!part) {
  const { spawnSync } = require('child_process'); let bad = 0;
  Object.keys(PARTS).forEach(k => {
    const r = spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { ROLES5_PART: k }), encoding: 'utf8', maxBuffer: 1 << 28 });
    String(r.stdout || '').split('\n').filter(l => /^(PASS|FAIL) r5 |^r5 /.test(l)).forEach(l => console.log(l));
    if (r.status !== 0) { bad++; console.log('FAIL part ' + k + ' (exit ' + r.status + ')' + (r.stderr ? '  ' + String(r.stderr).slice(-600) : '')); }
  });
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED');
  process.exit(bad ? 1 : 0);
}
process.on('beforeExit', () => {
  if (process.__r5) return; process.__r5 = true;
  process.exitCode = 0;
  let fails = 0;
  const check = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'PASS' : 'FAIL') + ' r5 ' + part + ' ' + name + (cond || extra === undefined ? '' : '  ' + String(JSON.stringify(extra)).slice(0, 500))); };
  const company = () => Store.all('mdm.company')[0];
  const setPin = u => { Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, Store.get('mdm.user', u.id), { pin_hash: dtHashSecret_('222333', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false, status: 'active' }) }]); Store.forget('mdm.user'); Store._memo = {}; };
  const tokenOf = u => { setPin(u); const r = api('auth.signIn', { login: u.login, secret: '222333' }); if (!r.ok) throw new Error('sign in ' + u.login + ' ' + JSON.stringify(r)); return r.data.token; };
  const dtUser = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0];
  const tok = tokenOf(dtUser);
  const sys = Auth.context(dtUser, company(), '');
  const ctxOf = u => Auth.context(Store.get('mdm.user', u.id), company(), '');
  const refused = (r, code) => r && !r.ok && (!code || (r.errors || []).some(e => e.code === code));
  const onJob = codes => { const ch = Store.all('mdm.role').filter(r => codes.indexOf(r.code) >= 0 && !dtRoleOn_(r)).map(r => ({ code: r.code, on: true })); if (ch.length) { const j = api('jobroles.apply', { changes: ch, reason: 'Roles pass 5', confirm: true }, tok); if (!j.ok) throw new Error('job roles ' + JSON.stringify(j)); } };
  const makePerson = code => {
    const login = 'r5.' + code.toLowerCase();
    let u = Store.find('mdm.user', x => x.login === login)[0];
    if (!u) {
      const role = Store.find('mdm.role', r => r.code === code)[0];
      Tx.run('r5_user', sys, tx => { u = tx.insert('mdm.user', { login, display_name: 'R5 ' + role.name, user_kind: 'employee', auth_method: 'pin', mfa_enabled: false, ui_language: 'en', default_branch_id: sys.branchId, failed_attempts: 0, is_protected: false, status: 'active', must_change_secret: false });
        tx.insert('mdm.user_role', { user_id: u.id, role_id: role.id, company_id: company().id, branch_id: '', valid_from: new Date(Date.now() - 864e5) }); });
      u = Store.get('mdm.user', u.id); Auth._idx = null;
    }
    return { u, tok: tokenOf(u) };
  };

  if (part === 'route') {
    // ---- an order drafted by one person and sent by another goes to neither of them
    const smgr = makePerson('STORE_MGR'), pex = makePerson('PURCHASE_EXEC');
    const v = Store.all('mdm.vendor').map(x => Store.get('mdm.party', x.party_id)).find(pt => pt && pt.verification === 'verified' && pt.status !== 'inactive');
    const it = Store.all('mdm.item').find(i => i.tax_verified_on && i.kind !== 'service' && i.status === 'active');
    const d = api('po.save', { vendorPartyId: v.id, track: 'direct', quotes_note: 'Only maker', lines: [{ item_id: it.id, qty: 100, uom: it.base_uom, rate: 600 }] }, smgr.tok);
    check('the store manager drafts an order of about ₹60,000', d.ok, d);
    if (d.ok) {
      const o = d.data.order;
      const s = api('po.save', { id: o.id, version: o.version, vendorPartyId: v.id, track: 'direct', quotes_note: 'Only maker', lines: o.lines.map(l => ({ item_id: l.item_id, qty: l.qty, uom: l.uom, rate: l.rate })), submit: true }, pex.tok);
      check('the purchase executive sends it', s.ok && s.data.order.status === 'awaiting_approval', s);
      const steps = Store.find('wf.approval_step', st => (Store.get('wf.approval_request', st.approval_request_id) || {}).source_id === o.id);
      check('...it goes to someone', steps.length > 0, steps.length);
      check('...and to neither the maker nor the sender', steps.every(st => st.assignee_user_id !== smgr.u.id && st.assignee_user_id !== pex.u.id), steps.map(st => (Store.get('mdm.user', st.assignee_user_id) || {}).login));
      const mine = api('approvals.list', {}, smgr.tok);
      check('...the maker has nothing of it to decide', mine.ok && !mine.data.some(x => x.order && x.order.id === o.id), mine.ok ? mine.data.length : mine);
      // a step that reached the maker all the same (made before this fix) is refused when decided
      const req = Store.find('wf.approval_request', r => r.source_id === o.id)[0];
      let st = null; Tx.run('r5_step', sys, tx => { st = tx.insert('wf.approval_step', { approval_request_id: req.id, sequence: 1, part: 'A', role_code: 'STORE_MGR', assignee_user_id: smgr.u.id, due_at: new Date() }); });
      const perm = Store.find('mdm.permission', x => x.code === 'wf.approval_request.approve')[0];
      Tx.run('r5_grant', sys, tx => tx.insert('mdm.user_permission', { user_id: smgr.u.id, permission_id: perm.id, effect: 'allow', reason: 'roles pass 5', granted_by: sys.id })); Auth._idx = null;
      const dec = api('approvals.decide', { stepId: st.id, version: Store.get('wf.approval_step', st.id).version, decision: 'approve' }, tokenOf(smgr.u));
      check('...the maker cannot approve their own order', refused(dec, 'sod'), dec);
    }
    // ---- nobody is ever asked to decide what they raised or made
    const srcMaker = r => { const row = r.source_table && Config.has(r.source_table) ? Store.get(r.source_table, r.source_id) : null; if (!row) return []; const out = []; if (r.source_table === 'purchase.purchase_order') out.push(row.created_by); if (r.source_table === 'purchase.purchase_request') out.push(row.requested_by, row.created_by); if (r.source_table === 'purchase.po_amendment') { const o = Store.get('purchase.purchase_order', row.purchase_order_id); if (o) out.push(o.created_by); } return out.filter(Boolean); };
    const self = [];
    Store.all('wf.approval_step').forEach(s => { const r = Store.get('wf.approval_request', s.approval_request_id); if (!r || s.decision === 'noted' || s.decision) return; const tt = Store.get('mdm.transaction_type', r.transaction_type_id) || {}; if (tt.code === 'po_cancel') return; if (s.assignee_user_id === r.raised_by || srcMaker(r).indexOf(s.assignee_user_id) >= 0) self.push(tt.code + ' ' + r.source_id + ' → ' + (Store.get('mdm.user', s.assignee_user_id) || {}).login); });
    check('no open approval step is with the person who raised or made the document (' + Store.all('wf.approval_step').length + ' steps)', self.length <= 1, self.slice(0, 8));   // the one step put there by hand above
  }

  if (part === 'admin') {
    const sa = makePerson('SYS_ADMIN'), own = makePerson('OWNER'), sup = makePerson('CLIENT_SUPER'), gm = makePerson('GM'), sk = makePerson('STOREKEEPER'), hrm = makePerson('HR_MGR');
    const acc = (t, uid, body) => api('access.save', Object.assign({ userId: uid, reason: 'roles pass 5' }, body), t);
    const v = u => Store.get('mdm.user', u.id).version;
    [[own, 'the owner'], [sup, 'the Super admin'], [gm, 'the General Manager (same level)']].forEach(([t, who]) => {
      check('the System administrator cannot give ' + who + ' a new PIN', refused(api('users.resetPin', { id: t.u.id }, sa.tok), 'no_access'));
      check('...nor can the HR manager', refused(api('users.resetPin', { id: t.u.id }, hrm.tok), 'no_access'));
      check('...nor disable ' + who, refused(api('users.save', { id: t.u.id, version: v(t.u), name: t.u.display_name, login: t.u.login, status: 'disabled', roles: ctxOf(t.u).roles }, sa.tok), 'no_access'));
      check('...nor open ' + who + '\'s access', refused(api('access.get', { userId: t.u.id }, sa.tok), 'no_access'));
      check('...nor change it', refused(acc(sa.tok, t.u.id, { changes: [{ code: 'purchase.purchase_order.view', state: 'deny' }] }), 'no_access'));
    });
    check('the owner is still active', Store.get('mdm.user', own.u.id).status === 'active');
    const ul = api('users.list', {}, sa.tok);
    const row = id => ul.ok && ul.data.users.find(x => x.id === id);
    check('Users: the owner\'s row offers the System administrator no edit, PIN or access', ul.ok && row(own.u.id).manage === false && row(sup.u.id).manage === false && row(sk.u.id).manage === true, ul.ok ? [row(own.u.id).manage, row(sk.u.id).manage] : ul);
    check('Users: the roles the System administrator may give are marked', ul.ok && ul.data.roles.find(x => x.code === 'OWNER').give === false && ul.data.roles.find(x => x.code === 'STOREKEEPER').give === true);
    check('the System administrator still opens the storekeeper\'s access', api('access.get', { userId: sk.u.id }, sa.tok).ok);
    check('the System administrator still gives the storekeeper a new PIN', api('users.resetPin', { id: sk.u.id }, sa.tok).ok);
    check('the owner cannot give the Super admin a new PIN', refused(api('users.resetPin', { id: sup.u.id }, own.tok), 'no_access'));
    const ownTok = tokenOf(own.u);
    check('the Super admin gives the owner a new PIN', api('users.resetPin', { id: own.u.id }, sup.tok).ok);
    check('the DigiTrans account gives the Super admin a new PIN', api('users.resetPin', { id: sup.u.id }, tok).ok);
    void ownTok;
  }

  if (part === 'rights') {
    onJob(['GATE_SECURITY', 'TAX_EXEC']);
    const gate = makePerson('GATE_SECURITY'), tax = makePerson('TAX_EXEC');
    const gc = ctxOf(gate.u), tc = ctxOf(tax.u);
    check('gate security sees orders but not their lines', gc.can('purchase.purchase_order.view') && !gc.can('purchase.po_line.view'));
    const o = Store.all('purchase.purchase_order').find(x => Store.find('purchase.goods_receipt', g => g.purchase_order_id === x.id).length && Store.find('purchase.supplier_bill', b => b.purchase_order_id === x.id).length);
    check('an order with receipts and bills to open', !!o);
    if (o) {
      const g = api('po.get', { id: o.id }, gate.tok);
      check('gate security opens the order', g.ok, g);
      if (g.ok) {
        const ls = g.data.order.lines;
        check('...its lines carry the item and quantity', ls.length && ls.every(l => l.item && l.qty > 0), ls[0]);
        check('...but no rate, discount or amount', ls.every(l => l.rate === undefined && l.net === undefined && l.amount === undefined && l.discount_pct === undefined && l.fxNet === undefined), ls[0]);
        check('...nor the order\'s value', g.data.order.total == null && g.data.order.taxable == null && g.data.order.tax == null, [g.data.order.total, g.data.order.taxable]);
        check('...nor its receipts and bills', !g.data.order.receipts.length && !g.data.order.bills.length, [g.data.order.receipts.length, g.data.order.bills.length]);
      }
      // History (12 Dec 2026): the edit log's before and after keep the order's rates and totals hidden from gate security too
      const MONEY = ['rate', 'discount_pct', 'net_rate', 'fx_price', 'fx_net', 'taxable_value', 'tax_total', 'total_value', 'freight_estimate', 'fx_total', 'value_before', 'value_after'];
      const shown = h => { const out = []; JSON.stringify(h, (k, v) => { if (MONEY.indexOf(k) >= 0 && v !== '***' && v !== null && v !== '' && v !== undefined) out.push(k + '=' + v); return v; }); return out; };
      { const ln = Store.find('purchase.po_line', l => l.purchase_order_id === o.id)[0];   // a rate and the total changed, as an amendment does
        Tx.run('r5_hist', sys, tx => { tx.update('purchase.po_line', ln.id, { rate: 777.5, net_rate: 777.5 }); tx.update('purchase.purchase_order', o.id, { total_value: 98765.25, taxable_value: 88888.75 }); }); }
      const MONEY_RX = /(?<![\w.])(777(\.50?)?|98,?765(\.25)?|88,?888(\.75)?)(?!\w)/;   // the changed figures standing on their own: not the digits of a time (…46.777Z) or an id
      const hg = api('history.get', { table: 'purchase.purchase_order', id: o.id }, gate.tok);
      check('gate security opens the order\'s history', hg.ok, hg.errors);
      check('...which shows no rate, discount or total', hg.ok && !MONEY_RX.test(JSON.stringify(hg.data)) && !shown(hg.data).length && !/\\"(rate|net_rate|total_value|taxable_value)\\":\s*\d/.test(JSON.stringify(hg.data)), hg.ok ? shown(hg.data).slice(0, 6).concat((JSON.stringify(hg.data).match(/(rate|total_value)\\":\d+/g) || []).slice(0, 4)) : hg);
      const pe = makePerson('PURCHASE_EXEC'), full = api('po.get', { id: o.id }, pe.tok);
      const hp = api('history.get', { table: 'purchase.purchase_order', id: o.id }, pe.tok);
      check('the purchase executive\'s history still shows the new rate and total', hp.ok && MONEY_RX.test(JSON.stringify(hp.data)) && /98,?765/.test(JSON.stringify(hp.data)), hp.ok ? JSON.stringify(hp.data).slice(0, 300) : hp);
      check('the purchase executive still gets rates, receipts and bills', full.ok && full.data.order.lines.every(l => l.rate !== undefined) && full.data.order.receipts.length > 0 && full.data.order.total > 0, full.ok ? full.data.order.receipts.length : full);
    }
    check('the tax executive sees supplier bills but not debit notes', tc.can('purchase.supplier_bill.view') && !tc.can('purchase.debit_note.view'));
    const dn = Store.find('purchase.debit_note', d => d.supplier_bill_id && d.status !== 'cancelled')[0];
    check('a debit note set against a bill', !!dn);
    if (dn) {
      const b = api('pbills.get', { id: dn.supplier_bill_id }, tax.tok);
      check('the tax executive opens the bill', b.ok, b);
      check('...without its debit notes', b.ok && !(b.data.bill || b.data).debitNotes.length, b.ok ? (b.data.bill || b.data).debitNotes : b);
      const am = makePerson('ACC_MGR'), b2 = api('pbills.get', { id: dn.supplier_bill_id }, am.tok);
      check('the Accounts manager still sees them', b2.ok && (b2.data.bill || b2.data).debitNotes.length > 0, b2.ok ? (b2.data.bill || b2.data).debitNotes : b2);
    }
  }
  console.log('r5 ' + part + ': ' + fails + ' faults');
  process.exit(fails ? 1 : 0);
});
require(path.join(__dirname, PARTS[part]));
