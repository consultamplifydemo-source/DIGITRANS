// Drop 22.2: what the DigiTrans account does is seen only by DigiTrans (CLAUDE.md rule 6, decided again 4 Dec 2026). Every client user,
// the client's Super admin included, sees "System" in its place: in the audit trail register (10.13, also its PDF), a batch's history and who
// held it, the Excel import log, notices that name who acted (and the Audit room trail that repeats them), and any other answer.
// The DigiTrans account still sees its own name.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const dtRow = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], NAME = dtRow.display_name, LOGIN = dtRow.login;
const roles = ['CLIENT_SUPER', 'SYS_ADMIN', 'OWNER', 'ACC_MGR', 'ACCOUNTANT', 'SALES_MGR', 'SALES_EXEC', 'STORE_MGR', 'STOREKEEPER', 'PURCHASE_EXEC', 'PROD_SUP', 'HR_MGR'];
const people = roles.map((r, i) => ({ role: r, tok: addUser(dt, 'Person ' + r, 'p222_' + i + '@demo.in', [r]) }));
const acct = people.find(p => p.role === 'ACCOUNTANT').tok;
const shows = d => { const s = JSON.stringify(d); return s.includes(NAME) || s.includes(LOGIN); };

// ---- the DigiTrans account at work: a batch item with opening stock, held and released; an item whose tax Accounts must check
// (its notice names who added it); an Excel import
ok(api('modules.apply', { changes: [{ code: 'EXP', on: true }] }, dt), 'EXP on');
const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
const mp = ok(api('items.save', { name: 'Milk powder', base_uom: 'KGS', hsn_sac: '0402', kind: 'goods', tax_code_id: g5, rate: 300, tracking: 'batch_expiry', shelf_life_days: 365 }, dt), 'item').item;
ok(api('items.verifyTax', { id: mp.id, version: mp.version }, acct), 'verify');
const exp = dtYmd_(dtAddDays_(dtDay_(), 90));
ok(api('items.opening', { id: mp.id, qty: 40, unit_cost: 200, batches: [{ batch_no: 'A-1', expiry_date: exp, qty: 40 }] }, dt), 'opening');
const lot = Store.find('purchase.stock_lot', l => l.item_id === mp.id)[0];
ok(api('batches.status', { id: lot.id, to: 'on_hold', reason: 'Checked by DigiTrans', version: lot.version }, dt), 'hold');
ok(api('items.save', { name: 'Press AMC visit', base_uom: 'NOS', hsn_sac: '998719', kind: 'service', tax_code_id: g5, rate: 500 }, dt), 'service');
ok(api('imports.run', { kind: 'designations', rows: [{ name: 'Leak test designation', department: 'D3' }] }, dt), 'import');
check('the DigiTrans account did the work (edit log rows by it)', Store.all('wf.audit_log', true).filter(a => a.user_id === dtRow.id).length > 5);

// ---- each place, as every client user who may open it
const probe = (label, a, p, needSome) => {
  const allowed = [], shown = [];
  people.forEach(pp => { const r = api(a, p, pp.tok); if (r.ok) { allowed.push(pp.role); if (shows(r.data) || shows(r.notes || []) ) shown.push(pp.role); } });
  check(label + ': hidden from every client user (' + allowed.length + ' may open it)', (!needSome || allowed.length > 0) && !shown.length, { allowed, shown });
};
probe('audit trail register 10.13', 'registers.run', { id: 'audit' }, true);
probe('batch page: history and who held it', 'batches.get', { id: lot.id }, true);
probe('Excel import log', 'imports.log', {}, true);
probe('Audit room trail', 'au.trail', {}, true);
probe('edit log', 'editlog.list', {}, true);
probe('edit log searched for the name', 'editlog.list', { q: 'digitrans' }, true);
const sup = people.find(p => p.role === 'CLIENT_SUPER').tok;
const r1 = api('registers.run', { id: 'audit' }, sup);
check('the register still lists the work, as System', r1.ok && JSON.stringify(r1.data).includes('System'), r1.ok ? '' : r1);
const pdf = api('registers.pdf', { id: 'audit' }, sup);
const pdfOf = d => Buffer.from(String(d.dataUrl || '').split(',')[1] || '', 'base64').toString('utf8');
const pdfText = pdf.ok ? pdfOf(pdf.data) : '';
const dtPdf = api('registers.pdf', { id: 'audit' }, dt);
check('the DigiTrans account sees its own name in the PDF of the register (the check reads the PDF)', dtPdf.ok && pdfOf(dtPdf.data).includes(NAME));
check('the register\'s PDF names System, not the DigiTrans account', pdf.ok && !pdfText.includes(NAME), pdf.ok ? pdfText.slice(0, 200) : pdf);

// notices: the one about the service item names who added it
const notes = Store.all('wf.notification', true).filter(n => /Press AMC visit/.test(n.body || ''));
check('the tax-check notice was sent', notes.length > 0);
check('its text says System, never the DigiTrans account', notes.every(n => !String(n.body).includes(NAME)), notes.map(n => n.body));
probe('notices list', 'notices.list', {}, true);

// ---- the DigiTrans account still sees itself
const own = api('registers.run', { id: 'audit' }, dt);
check('the DigiTrans account sees its own name in the register', own.ok && JSON.stringify(own.data).includes(NAME));
const ownBatch = api('batches.get', { id: lot.id }, dt);
check('… and on the batch page', ownBatch.ok && JSON.stringify(ownBatch.data).includes(NAME));
done();
