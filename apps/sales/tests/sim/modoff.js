// Parity 26 (full system df14e71 with aa81d0a, 19 and 21 Dec 2026): a column of a module switched off keeps its old value on a save
// (Rules.check). Found on ABTEC: the form said Saved and the edit log showed a change the sheet never got. Now the edit log leaves such
// columns out (nothing that was not written is logged). A computed column is still filled in by the system, module on or off.
// The full system's test uses the employee form (HR); this app has none, so the customer's agent (commission, COM) stands in.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 800)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
ok(api('modules.apply', { changes: [{ code: 'COM', on: true }], reason: 'Commission bought' }, dt), 'COM on');
const sup = addUser(dt, 'Client Admin', 'client.admin', ['CLIENT_SUPER']);
const ag = ok(api('parties.save', party({ name: 'Ravi Agencies', customer: false, vendor: true, phone: '9846012345', vendorFields: { vendor_category: 'service_provider' } }), sup), 'agent').party.id;
const ag2 = ok(api('parties.save', party({ name: 'Mohan Agencies', customer: false, vendor: true, phone: '9846012346', vendorFields: { vendor_category: 'service_provider' } }), sup), 'agent2').party.id;
const cu = ok(api('parties.save', party({ name: 'Lakshmi Traders', phone: '9846054321', customerFields: { agent_party_id: ag } }), sup), 'customer').party.id;
const custRow = () => Store.find('mdm.customer', c => c.party_id === cu)[0];
check('with commission on, the agent is kept', custRow().agent_party_id === ag);

// switch COM off straight in the switches
const sw = Store.find('cfg.module_switch', r => r.module_code === 'COM')[0];
Tx.run('test', null, tx => tx.update('cfg.module_switch', sw.id, { is_on: false }));
for (const [who, u] of [['Super admin', sup], ['DigiTrans', dt]]) {
  const n0 = Store.all('wf.audit_log').length;
  const r = editParty(u, cu, b => { b.customer.agent_party_id = ag2; b.name = 'Lakshmi Traders ' + who; });
  check(who + ': the save goes through', r.ok, r);
  check(who + ': the agent stays as it was', custRow().agent_party_id === ag, custRow().agent_party_id);
  const logs = Store.all('wf.audit_log').slice(n0);
  check(who + ': the agent is not in the edit log', logs.every(x => !/agent_party_id/.test(x.after || '')), logs.map(x => x.after).join(' | '));
  check(who + ': the real change is logged', logs.some(x => /Lakshmi Traders /.test(x.after || '')), logs.map(x => x.after).join(' | '));
}

// A computed column is written by the system whatever the module (aa81d0a): an item's ABC class (computed, module X1) beside its
// reorder level (typed, X1), saved by a user whose X1 is off.
const g18 = ok(api('items.get', {}, dt), 'lookups').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Steel rack', hsn_sac: '7326', rate: 1000, reorder_level: 5 }, dt), 'item').item.id;
check('the item keeps its reorder level', Number(Store.get('mdm.item', it).reorder_level) === 5);
const n1 = Store.all('wf.audit_log').length;
Tx.run('abc', Object.assign({}, Jobs.sysUser(), { modules: { CORE: true, X1: false } }), tx => tx.update('mdm.item', it, { abc_class: 'A', reorder_level: 20 }));
const item = Store.get('mdm.item', it);
check('X1 off: a computed column the system fills in is still written, a typed one is not', item.abc_class === 'A' && Number(item.reorder_level) === 5, [item.abc_class, item.reorder_level]);
const l1 = Store.all('wf.audit_log').slice(n1);
check('X1 off: the edit log names the computed column, not the typed one', l1.some(x => /abc_class/.test(x.after || '')) && l1.every(x => !/reorder_level/.test(x.after || '')), l1.map(x => x.after));
done();
