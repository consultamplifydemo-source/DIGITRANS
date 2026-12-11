// Sales app (Task 3 fix round 1): commission agents can be made, and nothing here keeps batches or serial numbers.
// An agent is a party with a vendor role (mdm.vendor), named on a customer as agent_party_id. The client's Super admin saves it with the
// rights mdm.vendor.create and mdm.vendor.edit, kept in the app's dictionary for that (app.json keep_perms).
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, what) => { if (!r.ok) throw new Error(what + ': ' + JSON.stringify(r)); return r.data; };

const dt = signInAs('digitrans.admin', '246810', '135790');
// commission (COM) is switched on by DigiTrans once bought: an agent's column belongs to it
const on = api('modules.apply', { changes: [{ code: 'COM', on: true }], reason: 'Commission bought' }, dt);
check('DigiTrans switches commission (COM) on', on.ok && Modules.on(Store.all('mdm.company')[0].id).COM === true, on);
const sup = addUser(dt, 'Client Admin', 'client.admin', ['CLIENT_SUPER']);
const me = ok(api('me', {}, sup), 'me');
check('the client Super admin holds mdm.vendor.create and mdm.vendor.edit', ['mdm.vendor.create', 'mdm.vendor.edit'].every(c => Auth.user(sup).can(c)), me.roles);

// the agent: a party saved as Vendor
const ag = api('parties.save', party({ name: 'Ravi Agencies', customer: false, vendor: true, phone: '9846012345', vendorFields: { vendor_category: 'service_provider' } }), sup);
check('the Super admin saves a party as Vendor (an agent)', ag.ok && !!ag.data.party.vendor, ag);
const agentId = ag.ok ? ag.data.party.id : '';
const vrow = Store.find('mdm.vendor', v => v.party_id === agentId)[0];
check('its vendor row is made, active at once (no approval steps here)', !!vrow && vrow.status === 'active', vrow);

// a customer that names the agent
const cu = api('parties.save', party({ name: 'Lakshmi Traders', phone: '9846054321', customerFields: { agent_party_id: agentId } }), sup);
check('the Super admin saves a customer with the agent', cu.ok, cu);
const crow = cu.ok ? Store.find('mdm.customer', c => c.party_id === cu.data.party.id)[0] : null;
check('the customer keeps agent_party_id', !!crow && crow.agent_party_id === agentId, crow);
const back = cu.ok ? ok(api('parties.get', { id: cu.data.party.id }, sup), 'get') : {};
check('reading the customer back names the agent', back.party && back.party.customer && back.party.customer.agent_party_id === agentId);
const ch = cu.ok ? editParty(sup, cu.data.party.id, b => { b.customer.agent_party_id = ''; }) : { ok: false };
check('the agent can be taken off again', ch.ok && (Store.find('mdm.customer', c => c.party_id === cu.data.party.id)[0] || {}).agent_party_id === '', ch);
const bad = cu.ok ? editParty(sup, cu.data.party.id, b => { b.customer.agent_party_id = cu.data.party.id; }) : { ok: true };
check('a customer is not its own agent', !bad.ok);

// items: no batches or serial numbers
const g18 = ok(api('items.get', {}, dt), 'lookups').taxes.find(t => t.rate === 18).id;
const look = ok(api('items.get', {}, sup), 'lookups');
check('the item form offers no serial numbers or expiry', look.serOn === false && look.expOn === false);
const tr = api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Steel rack', hsn_sac: '7326', rate: 1000, tracking: 'batch' }, sup);
check('an item sent with tracking batch is refused on the field tracking', !tr.ok && JSON.stringify(tr).indexOf('"field":"tracking"') >= 0, tr);
const sr = api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Steel rack', hsn_sac: '7326', rate: 1000, tracking: 'serial' }, sup);
check('tracking serial is refused too', !sr.ok);
const it = api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Steel rack', hsn_sac: '7326', rate: 1000, tracking: 'none' }, sup);
check('tracking none (or not sent) saves, kept as none', it.ok && Store.get('mdm.item', it.data.item.id).tracking === 'none', it);

// the Excel templates
const spec = ok(api('imports.spec', {}, sup), 'spec');
const cols = k => ((spec.kinds || spec).find ? (spec.kinds || spec).find(x => x.kind === k || x.id === k) : (spec.kinds || spec)[k]) || {};
const names = k => (cols(k).cols || []).map(c => c[0] || c.key);
check('the items template offers no tracking or pick rule', names('items').length > 0 && !names('items').some(n => n === 'tracking' || n === 'pick_rule'), names('items'));
check('the opening stock template asks no batch', names('opening_stock').length > 0 && names('opening_stock').indexOf('batch_no') < 0, names('opening_stock'));

// Settings: commission.who offers nothing that works here, so it is not shown
const st = ok(api('settings.list', {}, sup), 'settings');
const keys = (st.settings || st.rows || st).map ? (st.settings || st.rows || st).map(s => s.key) : [];
check('Settings does not show commission.who or purchase.vendor_approval', keys.length > 0 && keys.indexOf('commission.who') < 0 && keys.indexOf('purchase.vendor_approval') < 0, keys.length);
done();
