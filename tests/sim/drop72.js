// Drop 7.2: waivers for party documents (asked by the person entering, decided by top management), critical reorder level with
// alerts at the reorder and critical levels, and no automatic purchase requests.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const gm = addUser(dt, 'George GM', 'george@demo.in', ['GM']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const exec = addUser(dt, 'Hari HR', 'hari@demo.in', ['HR_MGR']);   // purchase system: someone outside purchase, stores and accounts
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
const prod = addUser(dt, 'Prakash Production', 'prakash@demo.in', ['PROD_SUP']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const pdf = name => ({ dataUrl: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 ' + name).toString('base64'), fileName: name + '.pdf' });
const doc = (kind, name) => Object.assign({ kind }, pdf(name || kind));
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const waiting = t => ok(api('approvals.list', {}, t), 'appr');

// ================= 1. waivers
setS('parties.require_documents', 'yes');
let r = api('parties.save', Object.assign(party({ name: 'Village Crafts', phone: '9847300001' }), { documents: [doc('no_gst_declaration'), doc('cancelled_cheque')], waivers: [{ kind: 'pan_card', reason: 'no' }] }), pexec);
check('a waiver needs a real reason', !r.ok && /waiver_pan_card/.test(err(r)), r);
const vc = ok(api('parties.save', Object.assign(party({ name: 'Village Crafts', phone: '9847300001' }), { documents: [doc('no_gst_declaration'), doc('cancelled_cheque')], waivers: [{ kind: 'pan_card', reason: 'Artisan, has no PAN yet; applied last month' }] }), pexec), 'vc').party;
check('a party without a PAN card is saved when a waiver is asked for', !!vc.id);
const wrow = Store.find('mdm.party_document', d => d.party_id === vc.id && d.doc_kind === 'pan_card')[0];
check('the waiver is recorded as asked for, with the reason', wrow && wrow.status === 'waiver_requested' && /Artisan/.test(wrow.waiver_reason));
const aGm = waiting(gm).filter(a => a.waiver), aOwner = waiting(owner).filter(a => a.waiver);
check('it waits for the GM and the Owner (top management), in Approvals', aGm.length === 1 && aOwner.length === 1 && aGm[0].order.customer === 'Village Crafts' && /Artisan/.test(aGm[0].reason), aGm);
check('…and not for Accounts or Purchase', !waiting(accMgr).some(a => a.waiver) && !waiting(pexec).some(a => a.waiver));
r = api('parties.verify', { id: vc.id, version: Store.get('mdm.party', vc.id).version }, accMgr);
check('Accounts cannot verify while the waiver waits', !r.ok && /waiver for PAN card copy must be approved/.test(err(r)), err(r));
let docs = ok(api('parties.docs', { partyId: vc.id }, pexec), 'docs');
check('the party shows the waiver as asked for and the PAN card still missing', docs.waivers.length === 1 && docs.waivers[0].status === 'waiver_requested' && docs.missing.join() === 'pan_card', docs);
ok(api('approvals.decide', { stepId: aGm[0].stepId, version: aGm[0].version, decision: 'approve', comment: '' }, gm), 'gm approves');
check('the GM approves: waived, and the Owner\'s copy closes', Store.get('mdm.party_document', wrow.id).status === 'waived' && !waiting(owner).some(a => a.waiver));
check('Accounts is told the party can be verified', notes(accMgr, /Village Crafts: PAN card copy waived by George GM/).length === 1);
docs = ok(api('parties.docs', { partyId: vc.id }, pexec), 'docs2');
check('nothing missing now', docs.missing.length === 0 && docs.waivers[0].status === 'waived' && docs.waivers[0].decidedBy === 'George GM');
ok(api('parties.verify', { id: vc.id, version: Store.get('mdm.party', vc.id).version }, accMgr), 'verify');
check('Accounts verifies it', Store.get('mdm.party', vc.id).verification === 'verified');

// a waiver asked for later, refused; then the document is attached after all
const kv = ok(api('parties.save', Object.assign(party({ name: 'Kerala Tools', phone: '9847300002', gstin: '32AAACK2222F1Z1', pan: 'AAACK2222F', party_type: 'company', customer: false, vendor: true }),
  { documents: [doc('gst_certificate'), doc('pan_card')], waivers: [{ kind: 'cancelled_cheque', reason: 'Bank closed their cheque books; will send a bank letter' }] }), pexec), 'kv').party;
const kvApp = waiting(owner).filter(a => a.waiver && a.order.customer === 'Kerala Tools')[0];
r = api('approvals.decide', { stepId: kvApp.stepId, version: kvApp.version, decision: 'reject', comment: '' }, owner);
check('refusing needs a comment', !r.ok);
ok(api('approvals.decide', { stepId: kvApp.stepId, version: kvApp.version, decision: 'reject', comment: 'A bank letter is acceptable: attach it as the cheque' }, owner), 'owner refuses');
docs = ok(api('parties.docs', { partyId: kv.id }, pexec), 'kd');
check('refused: the cheque is missing again and the asker is told', docs.missing.join() === 'cancelled_cheque' && docs.waivers[0].status === 'waiver_refused' && notes(pexec, /Waive a party document.*reject/i).length === 1, [docs, ok(api('notices.list', {}, pexec), 'n').map(n => n.body)]);
ok(api('parties.waiverAsk', { partyId: kv.id, kind: 'cancelled_cheque', reason: 'Second try: the vendor is paid only by RTGS to a verified account' }, pexec), 'ask again');
r = api('parties.waiverAsk', { partyId: kv.id, kind: 'cancelled_cheque', reason: 'Asking a third time for the same document' }, pexec);
check('one waiting waiver per document', !r.ok, r);
check('asked again later from the party', Store.find('mdm.party_document', d => d.party_id === kv.id && d.status === 'waiver_requested').length === 1 && waiting(gm).some(a => a.waiver && a.order.customer === 'Kerala Tools'));
ok(api('parties.docAdd', { partyId: kv.id, documents: [doc('cancelled_cheque', 'bank-letter')] }, pexec), 'attach');
check('attaching the document ends the waiting waiver and its approval', !Store.find('mdm.party_document', d => d.party_id === kv.id && d.status === 'waiver_requested').length && !waiting(gm).some(a => a.waiver && a.order.customer === 'Kerala Tools')
  && ok(api('parties.docs', { partyId: kv.id }, pexec), 'kd2').missing.length === 0);
// the Super admin can ask but not decide; the asker never decides their own
ok(api('parties.save', Object.assign(party({ name: 'Owner Friend', phone: '9847300003' }), { documents: [doc('no_gst_declaration'), doc('cancelled_cheque')], waivers: [{ kind: 'pan_card', reason: 'Foreign national, no PAN in India' }] }), sup), 'own');
check('a waiver asked by the Super admin goes to the Owner and the GM, not to the Super admin', waiting(owner).some(a => a.waiver && a.order.customer === 'Owner Friend') && waiting(gm).some(a => a.waiver && a.order.customer === 'Owner Friend') && !waiting(sup).some(a => a.waiver));
check('only the Owner and the GM hold the waiver right; documents opened by Owner, GM, Accounts and Stores', (() => {
  const can = (role, code) => Store.find('mdm.role_permission', rp => (Store.get('mdm.role', rp.role_id) || {}).code === role && (Store.get('mdm.permission', rp.permission_id) || {}).code === code).length > 0;
  return ['OWNER', 'GM'].every(x => can(x, 'mdm.party.waive')) && !['CLIENT_SUPER', 'ACC_MGR', 'SALES_MGR', 'PURCHASE_EXEC', 'STORE_MGR'].some(x => can(x, 'mdm.party.waive'))
    && ['OWNER', 'GM', 'ACC_MGR', 'ACCOUNTANT', 'STORE_MGR'].every(x => can(x, 'mdm.party.documents')) && !['SALES_EXEC', 'PURCHASE_EXEC'].some(x => can(x, 'mdm.party.documents'));
})());

// ================= 2. reorder and critical levels; alerts only
const gst18 = ok(api('items.get', {}, dt), 'ig').taxes.find(t => t.rate === 18).id;
const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: gst18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
const bolt = mk({ name: 'Steel bolt M8', rate: 12, reorder_level: 100, reorder_qty: 500 });
const resin = mk({ name: 'Resin', rate: 200, reorder_level: 100, reorder_qty: 300, is_critical: true, safety_stock: 40 });
const glue = mk({ name: 'Glue', rate: 50, reorder_level: 100, safety_stock: 40, is_critical: false });
check('the item keeps its critical reorder level and whether the alert is on', ok(api('items.get', { id: resin.id }, dt), 'g').item.is_critical === true && Number(ok(api('items.get', { id: resin.id }, dt), 'g').item.safety_stock) === 40);
[bolt, resin, glue].forEach(i => ok(api('items.opening', { id: i.id, qty: 150, unit_cost: 10 }, dt), 'open'));
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), Store.all('mdm.company')[0], ''); };
const loc = dtMainStore_(userOf(smgr));
const use = (item, qty) => Tx.run('use', userOf(smgr), tx => Stock.move(tx, userOf(smgr), [{ movement_type: 'issue_internal', date: new Date(), item_id: item.id, location_id: loc, qty_out: qty, source_table: 'test', source_id: 'x' }]));
const reqs0 = Store.all('purchase.purchase_request').length;
use(bolt, 30);
check('above the reorder level: no notice', notes(pexec, /Steel bolt M8/).length === 0);
use(bolt, 30);   // 150 → 90: crosses 100
let nb = ok(api('notices.list', {}, smgr), 'n').filter(n => /Steel bolt M8/.test(n.body));
check('crossing the reorder level tells the store and Purchase, once', nb.length === 1 && nb[0].kind === 'stock_reorder' && /down to 90 NOS \(reorder level 100\)/.test(nb[0].body) && notes(pexec, /Reorder level: Steel bolt M8/).length === 1, nb);
check('…not production or the GM (not critical)', notes(prod, /Steel bolt/).length === 0 && notes(gm, /Steel bolt/).length === 0);
check('the notice opens the item', nb[0].ref && nb[0].ref.table === 'mdm.item' && nb[0].ref.id === bolt.id && nb[0].link === 'stock_alerts');
use(bolt, 10);
check('staying below does not repeat the notice', notes(smgr, /Steel bolt M8/).length === 1);
use(bolt, 60);   // 80 → 20: the bolt has no critical alert
check('no critical alert for an item without it', notes(smgr, /CRITICAL: Steel bolt/).length === 0);
use(resin, 40);  // 150 → 110
use(resin, 80);  // 110 → 30: crosses both levels at once → only critical
const nr = ok(api('notices.list', {}, smgr), 'n').filter(n => /Resin/.test(n.body));
check('falling past both levels at once sends the critical alert only', nr.length === 1 && nr[0].kind === 'stock_critical' && /CRITICAL: Resin is down to 30 NOS, at or below its critical reorder level of 40/.test(nr[0].body), nr);
check('the critical alert also goes to production and the GM', notes(prod, /CRITICAL: Resin/).length === 1 && notes(gm, /CRITICAL: Resin/).length === 1 && notes(pexec, /CRITICAL: Resin/).length === 1);
use(glue, 60);   // 150 → 90: reorder
use(glue, 60);   // 90 → 30: below 40, but its critical alert is off
check('critical level ignored when its alert is off', notes(smgr, /CRITICAL: Glue/).length === 0 && notes(smgr, /Reorder level: Glue/).length === 1);
check('nothing was asked for or ordered by itself', Store.all('purchase.purchase_request').length === reqs0 && !Store.all('purchase.purchase_order').length);
// the alert list and the home screen
const al = ok(api('stock.alerts', {}, smgr), 'al');
check('the alert list: critical first, then reorder; quantities and suggestions', al.rows.map(x => x.name + ':' + x.level).join() === 'Resin:critical,Glue:reorder,Steel bolt M8:reorder' && al.rows[0].qty === 30 && al.rows[0].suggest === 300 && al.canAsk, al.rows);
const me = ok(api('me', {}, smgr), 'me');
check('home: counts of critical and reorder items; an unread critical notice (it blinks)', me.stockAlerts.critical === 1 && me.stockAlerts.reorder === 2 && me.critUnread === 1 && me.tiles.some(t => t.a === 'stock_alerts'), me.stockAlerts);
check('someone outside stores and purchase gets no stock alerts', ok(api('me', {}, exec), 'me').stockAlerts === null && !ok(api('me', {}, exec), 'me').tiles.some(t => t.a === 'stock_alerts'));
ok(api('notices.read', { ids: [nr[0].id] }, smgr), 'read');
check('read: it stops blinking', ok(api('me', {}, smgr), 'me').critUnread === 0);
// the store's "check reorder levels" button makes a draft for a person to send
const rd = ok(api('requests.reorder', {}, smgr), 'reorder');
check('"Check reorder levels" makes a draft request, not a sent one', rd.request && rd.request.status === 'draft' && rd.request.lines.length === 3, rd.request && rd.request.status);
// receiving back above the level and falling again warns again
Tx.run('back', userOf(smgr), tx => Stock.move(tx, userOf(smgr), [{ movement_type: 'adjustment', date: new Date(), item_id: resin.id, location_id: loc, qty_in: 200, unit_cost: 10, source_table: 'test', source_id: 'y' }]));
use(resin, 200);  // 230 → 30
check('back above and down again: a new critical alert', notes(smgr, /CRITICAL: Resin/).length === 2);
check('the automatic-request setting is gone from Settings', !ok(api('settings.list', {}, sup), 's').settings.some(x => x.key === 'stock.auto_indent'));
done();
