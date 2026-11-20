// Drop 6.1: background jobs — a save cut off mid-write is finished from its redo log (or taken back and reported when too big to keep),
// the nightly integrity check (journals, open items, stock, edit-log chain), nightly backups with clean-up, reminders, and job isolation.
// Purchase system: the saves cut off are purchase requests (request + lines); the reminder is a vendor bill falling due.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const store = addUser(dt, 'Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const sys = Jobs.sysUser();
const later = new Date(Date.now() + 8 * 60000);
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
let bolt = ok(api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS' }, dt), 'i').item;
ok(api('items.verifyTax', { id: bolt.id, version: bolt.version }, acct), 'v');
ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 60 }, store), 'open');

// a save cut off after its first table
const cutOff = (table, fn) => {
  const real = Store.apply; let armed = true;
  Store.apply = function (full, ins, upd) { if (armed && full === table) { armed = false; throw new Error('Exceeded maximum execution time'); } return real.apply(Store, arguments); };
  try { return fn(); } finally { Store.apply = real; }
};
const ask = qty => api('requests.save', { reason: 'Line maintenance', lines: [{ item_id: bolt.id, qty: qty }] }, store);

// ================= 1. finished from the redo log
let r = cutOff('purchase.purchase_request_line', () => ask(3));
let lg = Store.find('cfg.tx_log', x => x.status === 'pending')[0];
const so = Store.all('purchase.purchase_request').slice(-1)[0];
const linesOf = id => Store.find('purchase.purchase_request_line', l => l.purchase_request_id === id);
check('cut off: the request is written but not its line; the log stays pending', !r.ok && !!lg && !!so && linesOf(so.id).length === 0, [r.ok, !!lg]);
check('a save still within its time is left alone', dtRecoverTx_(sys).finished === 0 && Store.find('cfg.tx_log', x => x.status === 'pending').length === 1);
let rec = dtRecoverTx_(sys, later);
check('recovery finishes it from the redo log', rec.finished === 1 && linesOf(so.id).length === 1 && Store.find('cfg.tx_log', x => x.tx_id === lg.tx_id)[0].status === 'completed_by_recovery', rec);
check('the edit log gets the save\'s entries', Store.find('wf.audit_log', a => a.tx_ref === lg.tx_id).length >= 1);
check('dates come back as dates', !isNaN(new Date(linesOf(so.id)[0].created_at)));

// ================= 2. too big to keep whole: taken back and reported
const lim = DT.REDO_LIMIT; DT.REDO_LIMIT = 10;
r = cutOff('purchase.purchase_request_line', () => ask(4));
DT.REDO_LIMIT = lim;
lg = Store.find('cfg.tx_log', x => x.status === 'pending')[0];
const so2 = Store.all('purchase.purchase_request', true).slice(-1)[0];
rec = dtRecoverTx_(sys, later);
check('counts only and rows missing: the half-made request is taken back', rec.reported === 1 && !!Store.get('purchase.purchase_request', so2.id).deleted_at && Store.find('cfg.tx_log', x => x.tx_id === lg.tx_id)[0].status === 'reversed_by_recovery', rec);
check('the Accounts manager is told what to enter again', notes(accMgr, /was cut off/).length === 1);

// ================= 3. integrity
let ic = dtIntegrityCheck_(sys, true);
check('clean books: no problems; heartbeat written with the chain valid', ic.issues === 0 && Store.all('wf.audit_heartbeat').slice(-1)[0].chain_valid === true, ic);
const bal = Store.find('purchase.stock_balance', b => b.item_id === bolt.id)[0];
Store.apply('purchase.stock_balance', [], [{ id: bal.id, row: Object.assign({}, bal, { on_hand: 99 }) }]);
const al = Store.all('wf.audit_log').slice(-3)[0];
Store.apply('wf.audit_log', [], [{ id: al.id, row: Object.assign({}, al, { reason: 'edited by hand' }) }]);
ic = dtIntegrityCheck_(sys, true);   // the Sunday check reads the whole edit log
check('a stock balance changed by hand and an edited edit-log row are both caught', ic.issues === 2 && ic.first.some(x => /Stock of Steel bolt/.test(x)) && ic.first.some(x => /changed after it was written/.test(x)), ic);
check('the owner side is told', notes(accMgr, /Nightly check found 2 problems/).length === 1);
Store.apply('purchase.stock_balance', [], [{ id: bal.id, row: Object.assign({}, Store.get('purchase.stock_balance', bal.id), { on_hand: 100 }) }]);

// ================= 4. backup
const bk = dtBackup_(sys, new Date());
const nFiles = new Set([Config.configSS().getId()].concat(Object.values(Config.files()))).size;
check('backup copies every spreadsheet with the date', bk.copied === nFiles && bk.removed === 0, [bk, nFiles]);
check('a second run the same day copies nothing', dtBackup_(sys, new Date()).copied === 0);
const bk2 = dtBackup_(sys, new Date(Date.now() + 20 * 864e5));
check('twenty days on: new copies made, the old ones cleared', bk2.copied === nFiles && bk2.removed === nFiles, bk2);

// ================= 5. reminders: a vendor's bill falling due
const ven = ok(api('parties.save', party({ name: 'Kerala Steels', phone: '9847055555', gstin: '32AAACK1234A1Z2' }), dt), 'ven').party;
dtOpeningDue_(sys, Store.get('mdm.party', ven.id), 'payable', 'KS/24-25/0412', dtDay_(), dtAddDays_(dtDay_(), 1), 23600);
const rm = dtReminders_(sys, new Date());
check('daily: bills to pay soon go to those who pay vendors', rm.payables === 1 && notes(acct, /bill to pay/).length === 1 && rm.receivables === 0, rm);

// ================= 6. jobs run on their own
const realInt = dtIntegrityCheck_;
dtIntegrityCheck_ = () => { throw new Error('boom'); };
jobNightly();
dtIntegrityCheck_ = realInt;
const js = j => (Store.find('cfg.job_state', x => x.job === j)[0] || {}).last_result || '';
check('a failing step is recorded and the others still run', /^failed: boom/.test(js('integrity')) && /^ok/.test(js('backup')) && /^ok/.test(js('archive')) && /^ok/.test(js('reminders')), ['integrity', 'backup', 'archive'].map(js));
jobDispatcher();
check('the 15-minute job records its run', /^ok/.test(js('recovery')));
done();
