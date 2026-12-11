// Drop 23.5: the client adds its own kinds of business. The starter list (111 kinds, not a government classification) stays;
// kinds.save adds, renames, moves to another group and stops using a kind; kinds.list shows them by group with how many parties
// have each. Rights mdm.business_category.create / .edit (the Super admins; others through Access). The Excel import adds a kind it
// does not know when the importer may add kinds, and refuses the row otherwise.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sa = addUser(dt, 'Ravi', 'ravi235@demo.in', ['CLIENT_SUPER']);
const pe = addUser(dt, 'Priya', 'priya235@demo.in', ['PURCHASE_EXEC']);

let L = ok(api('kinds.list', {}, sa), 'list');
check('the starter list is there, by group', L.groups.length >= 10 && L.groups.some(g => g.name === 'Manufacturing' && g.kinds.some(k => k.name === 'Chemicals')), L.groups.map(g => g.name));
check('the Super admin may add and change kinds', L.canAdd === true && L.canEdit === true);
const pl = ok(api('kinds.list', {}, pe), 'pe list');
check('a Purchase executive sees the list but may not add', pl.canAdd === false && pl.canEdit === false);
check('… and adding is refused for them', !api('kinds.save', { name: 'Organic manure', group: 'Our own' }, pe).ok);
check('the party form tells who may add a kind', ok(api('parties.get', {}, sa), 'pg').can.kind === true && ok(api('parties.get', {}, pe), 'pg2').can.kind === false);

const om = ok(api('kinds.save', { name: 'Organic manure', group: 'Our own' }, sa), 'add');
check('a new kind is added in a new group', om.id && om.name === 'Organic manure' && om.group === 'Our own');
const pk = ok(api('kinds.save', { name: 'Packing materials', group: 'Our own' }, sa), 'add2');
const lk = ok(api('parties.get', {}, sa), 'lk').categories;
check('the party form lists the new kinds, after the starter groups', lk.some(c => c.id === om.id) && lk.findIndex(c => c.id === om.id) > lk.findIndex(c => c.name === 'Chemicals'));
check('the same name again is refused (capitals and spaces ignored)', !api('kinds.save', { name: 'ORGANIC  manure', group: 'Trade' }, sa).ok);
check('a starter kind\'s name is refused too', !api('kinds.save', { name: 'chemicals', group: 'Our own' }, sa).ok);
check('a blank name is refused', !api('kinds.save', { name: '  ', group: 'Our own' }, sa).ok);
const st = ok(api('kinds.save', { name: 'Soil conditioners' }, sa), 'nogroup');
check('without a group it goes to Our own', st.group === 'Our own');

// rename, move, stop and use again
ok(api('kinds.save', { id: pk.id, name: 'Packing materials (bottles, pouches)' }, sa), 'rename');
check('a kind is renamed', Store.get('mdm.business_category', pk.id).name === 'Packing materials (bottles, pouches)');
ok(api('kinds.save', { id: pk.id, group: 'Manufacturing' }, sa), 'move');
check('a kind is moved to another group and keeps its name', Store.get('mdm.business_category', pk.id).group_name === 'Manufacturing' && Store.get('mdm.business_category', pk.id).name === 'Packing materials (bottles, pouches)');
const v = ok(api('parties.save', party({ name: 'Green Farms', phone: '9847023501', cat: om.id, vendor: true }), sa), 'party').party;
L = ok(api('kinds.list', {}, sa), 'list2');
const omRow = L.groups.find(g => g.name === 'Our own').kinds.find(k => k.id === om.id);
check('the list counts the parties of each kind', omRow && omRow.parties === 1, omRow);
ok(api('kinds.save', { id: om.id, active: false }, sa), 'stop');
check('a kind stopped is no longer offered on the party form', !ok(api('parties.get', {}, sa), 'lk2').categories.some(c => c.id === om.id));
check('… and the party keeps it', ok(api('parties.get', { id: v.id }, sa), 'pv').party.business_category_id === om.id);
check('… and it still shows on the list, stopped', ok(api('kinds.list', {}, sa), 'l3').groups.find(g => g.name === 'Our own').kinds.find(k => k.id === om.id).active === false);
ok(api('kinds.save', { id: om.id, active: true }, sa), 'again');
check('a stopped kind can be used again', ok(api('parties.get', {}, sa), 'lk3').categories.some(c => c.id === om.id));

// the Excel import
const row = (name, kind, phone) => ({ name, party_type: 'proprietorship', business_category: kind, mobile: phone, address_line1: 'Main Road 1', city: 'Kochi', state: 'Kerala', pin_code: '682016', vendor_category: 'goods_supplier' });
const rows = [row('Bio Agri Inputs', 'Bio stimulants', '9847023502'), row('Leaf Organics', 'bio stimulants', '9847023503'), row('Kerala Manures', 'Organic manure', '9847023504')];
const chk = ok(api('imports.check', { kind: 'vendors', rows, firstRow: 3, fileName: 'v.xlsx' }, sa), 'check');
check('the check passes a kind not yet in the list for someone who may add kinds', chk.ok === 3 && chk.failed === 0, chk);
check('… and adds nothing while checking', !Store.find('mdm.business_category', b => b.name.toLowerCase() === 'bio stimulants').length);
const chkR = api('imports.check', { kind: 'vendors', rows, firstRow: 3, fileName: 'v.xlsx' }, sa);
check('… and says which kinds will be added', (chkR.notes || []).some(n => /Bio stimulants/.test(n)), chkR.notes);
const run = ok(api('imports.run', { kind: 'vendors', rows, firstRow: 3, fileName: 'v.xlsx' }, sa), 'run');
const bs = Store.find('mdm.business_category', b => b.name.toLowerCase() === 'bio stimulants');
check('the import adds the new kind once (the second row spelt in small letters uses it)', run.ok === 3 && bs.length === 1 && bs[0].group_name === 'Our own', { run, bs });
check('… and the parties carry it', Store.find('mdm.party', p => p.business_category_id === bs[0].id).length === 2);
check('an existing kind is used as it is', Store.find('mdm.party', p => p.name === 'Kerala Manures')[0].business_category_id === om.id);
// someone who may import but not add kinds: a Sales manager (who holds the right) with it denied on Access
const sm = addUser(dt, 'Sunil', 'sunil235@demo.in', ['SALES_MGR']);
const smId = Store.find('mdm.user', u => u.login === 'sunil235@demo.in')[0].id;
ok(api('access.save', { userId: smId, changes: [{ code: 'mdm.business_category.create', state: 'deny' }], reason: 'Kinds of business kept by the Super admin' }, sa), 'deny');
const crow = Object.assign(row('Hill Traders', 'Spice exporters', '9847023505'), { segment: 'wholesaler' }); delete crow.vendor_category;
const c2 = ok(api('imports.check', { kind: 'customers', rows: [crow], firstRow: 3, fileName: 'c.xlsx' }, sm), 'smcheck');
check('without the right to add kinds, an unknown kind is refused', c2.failed === 1 && JSON.stringify(c2.errors).includes('Spice exporters'), c2);
done();
