// 19 Dec 2026 (main df14e71 with aa81d0a): a column of a module switched off keeps its old value on a save (Rules.check). The edit log
// leaves such a column out too, so it never shows a change that was not written; a computed column of such a module is still written,
// as Rules.check lets the system fill it in. Finance app: no employee form here (main's offCols and efHideOff are not ported); the
// customer's credit limit (module X10) and the bank account's last four digits (computed, module C5) stand in for main's cases.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 800)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Asha Accounts', 'asha.mo@demo.in', ['ACC_MGR']);
const p = ok(api('parties.save', party({ name: 'Modoff Traders', phone: '9847011111' }), acc), 'party').party;
ok(editParty(acc, p.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'credit on');
const cust = () => Store.find('mdm.customer', c => c.party_id === p.id)[0];
check('with X10 on, the credit limit is kept', Number(cust().credit_limit) === 500000, cust().credit_limit);

// switch X10 off straight in the switches (the Modules page asks DigiTrans for a reason; the save is what is tested here)
const co = Store.all('mdm.company')[0].id, sw = Store.find('cfg.module_switch', r => r.module_code === 'X10' && r.company_id === co)[0];
Tx.run('test', null, tx => tx.update('cfg.module_switch', sw.id, { is_on: false }));
const logOf = (n0, id) => Store.all('wf.audit_log').slice(n0).filter(r => r.record_id === id);
for (const [who, u] of [['Accounts', acc], ['DigiTrans', dt]]) {
  const n0 = Store.all('wf.audit_log').length;
  ok(editParty(u, p.id, b => Object.assign(b.customer, { credit_limit: 900000 })), 'save ' + who);
  check(who + ': the credit limit stays as it was', Number(cust().credit_limit) === 500000, cust().credit_limit);
  check(who + ': the credit limit is not in the edit log', logOf(n0, cust().id).every(r => !/credit_limit/.test(r.after || '')), logOf(n0, cust().id).map(r => r.after).join(' | '));
}

// a real change is logged without the switched-off column (Tx.update straight, as a save that sends both)
const n1 = Store.all('wf.audit_log').length, u1 = Object.assign({}, Auth.user(acc), { modules: Object.assign({}, Auth.user(acc).modules, { X10: false }) });
Tx.run('test', u1, tx => tx.update('mdm.customer', cust().id, { credit_limit: 700000, credit_status: 'hold', segment: 'retailer' }));
const l1 = logOf(n1, cust().id).pop(), after1 = JSON.parse((l1 && l1.after) || '{}');
check('a real change is logged without the switched-off columns', cust().segment === 'retailer' && after1.segment === 'retailer' && !('credit_limit' in after1) && !('credit_status' in after1) && Number(cust().credit_limit) === 500000, [after1, cust().credit_limit]);
const n2 = Store.all('wf.audit_log').length;
Tx.run('test', u1, tx => tx.update('mdm.customer', cust().id, { credit_limit: 800000 }));
check('a save changing only switched-off columns writes and logs nothing', Store.all('wf.audit_log').length === n2 && Number(cust().credit_limit) === 500000);

// 21 Dec 2026 (main aa81d0a): a computed column is filled in by the system, module on or off, as Rules.check has it; a typed one is not.
const bank = Store.find('mdm.bank_account', b => b.company_id === co && b.account_kind === 'current')[0];
const sys = Object.assign({}, Jobs.sysUser(), { modules: { CORE: true, C5: false } });
Tx.run('test', sys, tx => tx.update('mdm.bank_account', bank.id, { account_no_last4: '4321', bank_name: 'Other bank' }));
const b2 = Store.get('mdm.bank_account', bank.id);
check('C5 off: a computed column the system fills in is still written, a typed one is not', b2.account_no_last4 === '4321' && b2.bank_name === bank.bank_name, [b2.account_no_last4, b2.bank_name, bank.bank_name]);
done();
