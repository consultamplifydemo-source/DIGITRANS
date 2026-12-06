// Drop 23.3: an item says what kind of goods it is (raw material, goods for resale, finished good …). The item form asks for it on
// goods, the Excel template has a column for it, and the Items and Stock lists filter by it. A service is always type service.
// A save that does not send the type keeps the item's type (an Accounts tax check, an older page). An unknown type is refused.
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const said = r => JSON.stringify(r).slice(0, 400);
const dt = signInAs('digitrans.admin', '246810', '730519');
const lk = ok(api('items.get', {}, dt), 'lookups');
const g18 = lk.taxes.find(t => t.rate === 18).id, base = { base_uom: 'NOS', tax_code_id: g18, hsn_sac: '7326', rate: 500 };
const col = Config.table('mdm.item').cols.find(c => c.n === 'item_type');
const dictTypes = String(col.choices || col.ch || '').split(',').map(s => s.trim()).filter(Boolean);

// ---- the list of types
check('the item lookups list the goods types, in the dictionary\'s order, without service', Array.isArray(lk.itemTypes) && lk.itemTypes.join() === dictTypes.filter(x => x !== 'service').join(), [lk.itemTypes, dictTypes]);

// ---- saving
const rm = ok(api('items.save', Object.assign({ name: 'MS Sheet 2 mm', item_type: 'raw_material' }, base), dt), 'rm').item;
check('a raw material is saved as one', Store.get('mdm.item', rm.id).item_type === 'raw_material');
const tg = ok(api('items.save', Object.assign({ name: 'Padlock' }, base), dt), 'tg').item;
check('goods with no type are goods for resale (trading good)', Store.get('mdm.item', tg.id).item_type === 'trading_good');
const sv = ok(api('items.save', Object.assign({}, base, { name: 'Welding labour', kind: 'service', hsn_sac: '998719', item_type: 'raw_material' }), dt), 'sv').item;
check('a service is always type service', Store.get('mdm.item', sv.id).item_type === 'service');
let r = api('items.save', Object.assign({ name: 'Mystery', item_type: 'gizmo' }, base), dt);
check('an unknown type is refused on the type field', !r.ok && (r.errors || []).some(e => e.field === 'item_type'), said(r));
r = api('items.save', Object.assign({ name: 'Not a service', item_type: 'service' }, base), dt);
check('goods cannot be typed service', !r.ok && (r.errors || []).some(e => e.field === 'item_type'), said(r));

// ---- an edit that does not send the type keeps it
const cur = ok(api('items.get', { id: rm.id }, dt), 'get').item;
check('the item screen gets the type', cur.item_type === 'raw_material');
const edit = Object.assign({}, cur, { description: 'Cold rolled' }); delete edit.item_type;
ok(api('items.save', edit, dt), 'edit without type');
check('a save without the type keeps it', Store.get('mdm.item', rm.id).item_type === 'raw_material', Store.get('mdm.item', rm.id).item_type);
ok(api('items.save', Object.assign({}, ok(api('items.get', { id: rm.id }, dt), 'g2').item, { item_type: 'component' }), dt), 'retype');
check('the type can be changed', Store.get('mdm.item', rm.id).item_type === 'component');

// ---- the lists filter by type
const names = rows => rows.map(x => x.name || x.item);
let L = ok(api('items.list', { type: 'component' }, dt), 'list comp');
check('Items filtered by type show only that type', names(L).indexOf('MS Sheet 2 mm') >= 0 && L.every(x => x.type === 'component'), names(L));
L = ok(api('items.list', {}, dt), 'list all');
check('Items unfiltered carry each item\'s type', L.find(x => x.name === 'Padlock').type === 'trading_good' && L.find(x => x.name === 'Welding labour').type === 'service');
ok(api('items.opening', { id: rm.id, qty: 10, unit_cost: 100 }, dt), 'open rm'); ok(api('items.opening', { id: tg.id, qty: 5, unit_cost: 200 }, dt), 'open tg');
let S = ok(api('stock.list', { type: 'component' }, dt), 'stock comp');
check('Stock filtered by type shows only that type', S.length >= 1 && S.every(x => x.type === 'component') && names(S).indexOf('MS Sheet 2 mm') >= 0, S);
S = ok(api('stock.list', { type: 'trading_good' }, dt), 'stock tg');
check('… and goods for resale apart', S.some(x => x.item === 'Padlock') && !S.some(x => x.item === 'MS Sheet 2 mm'));

// ---- the Excel template
const spec = ok(api('imports.spec', {}, dt), 'spec').kinds || ok(api('imports.spec', {}, dt), 'spec');
const items = (Array.isArray(spec) ? spec : Object.values(spec)).find(k => k.kind === 'items' || k.key === 'items' || k.label === 'Items');
const tcol = items && (items.cols || []).find(c => (c.key || c[0]) === 'item_type');
check('the Items template has an Item type column with the goods types', !!tcol && JSON.stringify(tcol).indexOf('raw_material') >= 0 && JSON.stringify(tcol).indexOf('trading_good') >= 0, tcol);
done();
