// Drop 9.3: storage conditions. Conditions on the item (and the category's defaults for new items), attributes set per
// category (a ready-made food set, own details, inherited by sub-categories), the storage check on put-away, moving stock
// and goods found (warn and ask, refuse, off; the parameter list; quarantine places), the Storage check list, and the
// environment log (typed readings, a logger file, out of range, batches held when the setting says so).
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || r.message || r.error || '';
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const co = () => Store.all('mdm.company')[0];
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), co(), ''); };
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
const onHand = (item, loc) => Store.find('purchase.stock_balance', b => b.item_id === item.id && b.location_id === loc).reduce((s, b) => s + Number(b.on_hand), 0);
const code = r => ((r.errors || [])[0] || {}).code || r.error;
let r, d;

// ================= 0. set-up
const has = (t, cols) => cols.every(c => Config.table(t).cols.some(x => x.n === c));
check('dictionary dd-1.24: storage columns on the item, defaults on the category, attribute, exception and reading tables',
  /^pstores-/.test(DT.DD_VERSION) && has('mdm.item', ['store_temp_min_c', 'store_temp_max_c', 'store_rh_min_pct', 'store_rh_max_pct', 'storage_class_needed', 'hazard_class', 'odour', 'allergens', 'keep_away_from', 'light_sensitive', 'cold_chain', 'pest_sensitive', 'stack_limit', 'storage_note']) &&
  has('mdm.item_category', ['storage_defaults']) && has('mdm.attribute_def', ['item_category_id', 'code', 'label', 'kind', 'choices', 'unit', 'required']) && has('mdm.item_attribute', ['item_id', 'attribute_def_id', 'value']) &&
  has('purchase.storage_exception', ['item_id', 'location_id', 'problems', 'check_mode', 'reason']) && has('purchase.environment_reading', ['location_id', 'read_at', 'temp_c', 'rh_pct', 'out_of_range', 'batches_held']));
check('settings start with every parameter in use, the check warning and asking, and readings holding nothing',
  Config.setting(co().id, 'storage.params').split(',').length === 11 && Config.setting(co().id, 'storage.check') === 'advise' && Config.setting(co().id, 'storage.hold_on_breach') === 'no');
check('rights: the store manager may override the check; the storekeeper records readings but may not override; Accounts only looks',
  userOf(smgr).can('mdm.location.storage_override') && !userOf(store).can('mdm.location.storage_override') && userOf(store).can('purchase.environment_reading.create') &&
  userOf(acct).can('purchase.environment_reading.view') && !userOf(acct).can('purchase.environment_reading.create'));
check('no Storage readings tile while no place has a range', !tiles(store).includes('env_log'));

// ================= 1. storage conditions on the item
const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
const mk = b => { const x = api('items.save', Object.assign({ base_uom: 'KGS', hsn_sac: '0405', kind: 'goods', tax_code_id: g5, rate: 100 }, b), smgr); return x; };
const L0 = ok(api('items.get', {}, smgr), 'lk');
check('the item form gets the parameters in use, the allergen list and the tags to keep away from',
  L0.storageLk.on.temperature && L0.storageLk.allergens.length === 14 && L0.storageLk.tags.includes('odour') && L0.storageLk.tags.includes('flammable') && L0.storageLk.tags.includes('milk'));
r = mk({ name: 'Bad butter', store_temp_min_c: 8, store_temp_max_c: 2 });
check('the highest temperature may not be below the lowest', !r.ok && /highest temperature is below/.test(err(r)), err(r));
r = mk({ name: 'Bad butter', allergens: 'milk,chocolate' });
check('an allergen not on the list is refused', !r.ok && /Not known: chocolate/.test(err(r)), err(r));
r = mk({ name: 'Bad butter', keep_away_from: 'cats' });
check('a tag not on the list is refused', !r.ok && /keep_away_from:Not known: cats/.test(err(r)), err(r));
r = mk({ name: 'Bad butter', store_rh_max_pct: 120 });
check('humidity is between 0 and 100', !r.ok && /store_rh_max_pct:Between 0 and 100/.test(err(r)), err(r));
const butter = ok(mk({ name: 'Butter', store_temp_min_c: 2, store_temp_max_c: 8, storage_class_needed: 'refrigerated', allergens: ['milk'], odour: 'absorbs', light_sensitive: true, stack_limit: 5, storage_note: 'Keep cartons upright' }), 'butter').item;
check('the conditions are kept and come back on the form', butter.storage.store_temp_min_c === 2 && butter.storage.store_temp_max_c === 8 && butter.storage.storage_class_needed === 'refrigerated' &&
  butter.storage.allergens === 'milk' && butter.storage.odour === 'absorbs' && butter.storage.light_sensitive === true && butter.storage.stack_limit === 5 && butter.storage.storage_note === 'Keep cartons upright' && butter.storage.hazard_class === '', butter.storage);
const onion = ok(mk({ name: 'Onion powder', store_temp_min_c: 10, store_temp_max_c: 35, odour: 'emits' }), 'onion').item;
const thinner = ok(mk({ name: 'Paint thinner', hsn_sac: '3814', hazard_class: 'flammable', keep_away_from: 'allergens' }), 'thinner').item;
const sugar = ok(mk({ name: 'Sugar', hsn_sac: '1701' }), 'sugar').item;
{
  const b2 = ok(api('items.get', { id: butter.id }, smgr), 'g').item;
  const sv = ok(api('items.save', Object.assign({}, b2, { tax_code_id: g5, hsn_sac: '0405', store_temp_max_c: 7 }), smgr), 'edit').item;
  check('an edit changes only what was sent (the highest temperature) and keeps the rest', sv.storage.store_temp_max_c === 7 && sv.storage.store_temp_min_c === 2 && sv.storage.odour === 'absorbs');
  ok(api('items.save', Object.assign({}, sv, { tax_code_id: g5, hsn_sac: '0405', store_temp_max_c: 8 }), smgr), 'back');
}

// ================= 2. category defaults and attributes
const cats = ok(api('categories.list', {}, smgr), 'cats').categories;
const top = cats.find(c => c.classNow === 'production' && !c.parent_id) || cats.find(c => !c.parent_id);
const dairy = ok(api('categories.save', { name: 'Dairy', parent_id: top.id }, smgr), 'dairy').categories.find(c => c.name === 'Dairy');
r = api('attributes.save', { category_id: dairy.id, storage_defaults: { store_temp_min_c: 2, store_temp_max_c: 8, storage_class_needed: 'refrigerated', allergens: 'milk' } }, smgr);
d = ok(r, 'defaults');
check('a category keeps its storage defaults', d.storage.store_temp_min_c === 2 && d.storage.storage_class_needed === 'refrigerated' && d.storage.allergens === 'milk', d.storage);
const ghee = ok(mk({ name: 'Ghee', item_category_id: dairy.id, store_temp_max_c: 30 }), 'ghee').item;
check('a new item in the category takes the defaults for what it leaves blank, and keeps what it gives',
  ghee.storage.store_temp_min_c === 2 && ghee.storage.store_temp_max_c === 30 && ghee.storage.storage_class_needed === 'refrigerated' && ghee.storage.allergens === 'milk', ghee.storage);
check('an item made before the defaults is not touched', Store.get('mdm.item', sugar.id).store_temp_min_c === '' || Store.get('mdm.item', sugar.id).store_temp_min_c == null);
r = api('attributes.save', { category_id: dairy.id, add_set: 'food' }, store);
check('the storekeeper cannot set a category\'s details', !r.ok && code(r) === 'no_access', code(r));
d = ok(api('attributes.save', { category_id: dairy.id, add_set: 'food' }, smgr), 'food set');
check('the food set adds its 12 details (INS number, FSSAI, ADI with its unit, halal…)', d.own.length === 12 && d.own.some(x => x.code === 'ins_no' && x.label === 'INS / E number') &&
  d.own.some(x => x.code === 'adi' && x.kind === 'number' && x.unit === 'mg/kg body weight') && d.own.some(x => x.code === 'halal' && x.kind === 'yes_no'), d.own.map(x => x.code));
d = ok(api('attributes.save', { category_id: dairy.id, add_set: 'food' }, smgr), 'again');
check('adding the set again adds nothing', d.own.length === 12);
r = api('attributes.save', { category_id: dairy.id, defs: d.own.concat([{ label: 'Pack', kind: 'choice', choices: 'Tin' }]) }, smgr);
check('a choice needs at least two choices', !r.ok && /at least two choices/.test(err(r)), err(r));
d = ok(api('attributes.save', { category_id: dairy.id, defs: d.own.concat([{ label: 'Fat %', kind: 'number', unit: '%', required: true }, { label: 'Pack', kind: 'choice', choices: 'Tin, Carton' }]) }, smgr), 'own');
const fat = d.own.find(x => x.label === 'Fat %'), pack = d.own.find(x => x.label === 'Pack'), halal = d.own.find(x => x.code === 'halal');
check('own details are added with a code made from the name', fat && fat.code === 'fat' && fat.required && pack.choices.join('|') === 'Tin|Carton' && d.own.length === 14, d.own.map(x => x.code));
const cheese = ok(api('categories.save', { name: 'Cheese', parent_id: dairy.id }, smgr), 'cheese').categories.find(c => c.name === 'Cheese');
const L1 = ok(api('items.get', {}, smgr), 'lk1');
check('a sub-category carries the details of the category above it', (L1.attrDefs[cheese.id] || []).length === 14 && L1.attrDefs[cheese.id][0].from === 'Dairy');
const gsave = x => api('items.save', Object.assign({}, ok(api('items.get', { id: ghee.id }, smgr), 'gg').item, { tax_code_id: g5, hsn_sac: '0405', attributes: x }), smgr);
r = gsave({});
check('a required detail must be filled in', !r.ok && /Fat %: required/.test(err(r)), err(r));
r = gsave({ [fat.id]: 'lots' });
check('a number detail takes a number', !r.ok && /Fat %: enter a number/.test(err(r)), err(r));
r = gsave({ [fat.id]: '99.8', [halal.id]: 'maybe' });
check('yes or no only', !r.ok && /Halal: yes or no/.test(err(r)), err(r));
r = gsave({ [fat.id]: '99.8', [pack.id]: 'Jar' });
check('a choice takes one of its choices', !r.ok && /Pack: pick one of Tin, Carton/.test(err(r)), err(r));
d = ok(gsave({ [fat.id]: '99.8', [halal.id]: 'yes', [pack.id]: 'Tin' }), 'attrs');
check('the details are kept and come back on the item', d.item.attributes[fat.id] === '99.8' && d.item.attributes[halal.id] === 'yes' && Store.find('mdm.item_attribute', a => a.item_id === ghee.id).length === 3);
d = ok(gsave({ [fat.id]: '99.7', [halal.id]: '', [pack.id]: 'Tin' }), 'attrs2');
check('a detail emptied is taken off; a changed one is updated', d.item.attributes[halal.id] === undefined && d.item.attributes[fat.id] === '99.7' && Store.find('mdm.item_attribute', a => a.item_id === ghee.id).length === 2);
{
  const dl = ok(api('attributes.list', { category_id: dairy.id }, smgr), 'al');
  d = ok(api('attributes.save', { category_id: dairy.id, defs: dl.own.filter(x => x.id !== pack.id) }, smgr), 'drop pack');
  check('a detail taken off the category stops showing; the values already given stay', d.own.find(x => x.id === pack.id).status === 'inactive' &&
    !ok(api('items.get', {}, smgr), 'l').attrDefs[dairy.id].some(x => x.id === pack.id) && Store.find('mdm.item_attribute', a => a.item_id === ghee.id && a.attribute_def_id === pack.id).length === 1);
}

// ================= 3. places and stock
const main = dtMainStore_(userOf(smgr));
const loc = b => ok(api('locations.save', b, smgr), b.name).saved;
const cold = loc({ name: 'Cold room', code: 'C', kind: 'area', parent_id: main, storage_class: 'refrigerated', temp_min_c: 2, temp_max_c: 6, rh_min_pct: 40, rh_max_pct: 70 });
const crack = loc({ name: 'Cold rack', code: 'C-R1', kind: 'rack', parent_id: cold });
const cbin = loc({ name: 'Cold bin 1', code: 'C-R1-B1', kind: 'bin', parent_id: crack });
const dry = loc({ name: 'Dry area', code: 'D', kind: 'area', parent_id: main, storage_class: 'dry_ambient', temp_min_c: 15, temp_max_c: 30 });
const drack = loc({ name: 'Dry rack', code: 'D-R1', kind: 'rack', parent_id: dry });
const dbin1 = loc({ name: 'Dry bin 1', code: 'D-R1-B1', kind: 'bin', parent_id: drack });
const dbin2 = loc({ name: 'Dry bin 2', code: 'D-R1-B2', kind: 'bin', parent_id: drack });
const chem = loc({ name: 'Chemical cage', code: 'H', kind: 'area', parent_id: main, storage_class: 'hazardous' });
const quar = loc({ name: 'Quarantine bay', code: 'Q', kind: 'area', parent_id: main, storage_class: 'quarantine_hold' });
[[butter, 100], [onion, 50], [thinner, 40], [sugar, 200]].forEach(x => ok(api('items.opening', { id: x[0].id, qty: x[1], unit_cost: 10 }, dt), 'open ' + x[0].name));
const put = (tok, item, to, qty, extra) => api('putaway.save', Object.assign({ from_location_id: main, lines: [{ item_id: item.id, to_location_id: to, qty }] }, extra || {}), tok);

// ================= 4. the storage check
r = put(store, butter, dbin1, 10);
d = ok(r, 'ask');
check('butter (2 to 8 °C, refrigerated) into the dry area: the check asks, naming the temperature and the kind of place, and nothing moves',
  d.storageCheck && d.storageCheck.mode === 'advise' && d.storageCheck.canPlace === true && d.storageCheck.problems.length === 2 &&
  d.storageCheck.problems[0] === 'Butter needs 2 to 8 °C; Dry bin 1 is kept at 15 to 30 °C' && d.storageCheck.problems[1] === 'Butter needs a refrigerated place; Dry bin 1 is dry ambient' && onHand(butter, dbin1) === 0, d.storageCheck);
d = ok(put(store, butter, cbin, 30), 'cold');
check('into the cold room (2 to 6 °C, inside 2 to 8; refrigerated from the room) it goes straight in', !d.storageCheck && onHand(butter, cbin) === 30);
d = ok(put(store, onion, dbin1, 20), 'onion');
check('onion powder (10 to 35 °C) fits the dry area (15 to 30 °C)', !d.storageCheck && onHand(onion, dbin1) === 20);
d = ok(put(store, butter, dbin2, 10), 'ask2');
check('butter into Dry bin 2: also the odour — it takes up what the onion powder in the dry area gives off', d.storageCheck && d.storageCheck.problems.length === 3 &&
  d.storageCheck.problems[2] === 'Butter takes up odour and Onion powder in Dry area gives it off', d.storageCheck && d.storageCheck.problems);
d = ok(put(store, butter, dbin2, 10, { storage_ok: true, storage_reason: 'Cold room full today' }), 'anyway');
const ex1 = Store.find('purchase.storage_exception', e => e.item_id === butter.id && e.location_id === dbin2);
check('placed anyway: the goods move and the exception is kept with its problems, the mode and the reason',
  onHand(butter, dbin2) === 10 && ex1.length === 1 && ex1[0].check_mode === 'advise' && ex1[0].reason === 'Cold room full today' && ex1[0].problems.split('\n').length === 3 && Number(ex1[0].qty) === 10);
check('the store manager is told', notes(smgr, /Butter in Dry bin 2 placed despite the storage or capacity check/).length === 1);
d = ok(put(store, thinner, dbin1, 5), 'thinner');
check('paint thinner (flammable, kept away from allergens) into the dry area: hazardous goods place needed, and butter (milk) is in the area',
  d.storageCheck && d.storageCheck.problems.length === 2 && d.storageCheck.problems[0] === 'Paint thinner is flammable: it goes only into a flammable or hazardous goods place' &&
  d.storageCheck.problems[1] === 'Paint thinner is kept away from goods with allergens: Butter is in Dry area', d.storageCheck && d.storageCheck.problems);
d = ok(put(store, thinner, chem, 40), 'cage');
check('into the chemical cage (hazardous) it goes straight in', !d.storageCheck && onHand(thinner, chem) === 40);
d = ok(api('transfers.save', { kind: 'in_branch', from_location_id: cbin, to_location_id: quar, lines: [{ item_id: butter.id, qty: 5 }] }, store), 'quar');
check('a quarantine place is not asked to be refrigerated, but its temperature still counts', d.storageCheck && d.storageCheck.problems.length === 1 &&
  d.storageCheck.problems[0] === 'Butter needs 2 to 8 °C; Quarantine bay keeps no set temperature', d.storageCheck && d.storageCheck.problems);
d = ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: sugar.id, to_location_id: dbin2, qty: 10 }, { item_id: onion.id, to_location_id: cbin, qty: 5 }] }, store), 'two');
check('two lines in one save: only the line with a problem is named (onion powder at 10 °C at least; the cold room is 2 to 6 °C), and it also meets the butter',
  d.storageCheck && d.storageCheck.problems.length === 2 && d.storageCheck.problems.includes('Onion powder needs 10 to 35 °C; Cold bin 1 is kept at 2 to 6 °C') &&
  d.storageCheck.problems.includes('Onion powder gives off odour and Butter in Cold room takes it up'), d.storageCheck && d.storageCheck.problems);
// refusing
setS('storage.check', 'block');
d = ok(put(store, sugar, dbin2, 10), 'sugar');
check('refuse mode: goods without a problem go in as before', !d.storageCheck && onHand(sugar, dbin2) === 10);
d = ok(put(store, butter, dbin1, 5), 'b ask');
check('refuse mode: the storekeeper is told the goods cannot go there', d.storageCheck.mode === 'block' && d.storageCheck.canPlace === false && d.storageCheck.needReason === true);
r = put(store, butter, dbin1, 5, { storage_ok: true, storage_reason: 'x' });
check('…and cannot place them anyway', !r.ok && code(r) === 'storage_blocked' && onHand(butter, dbin1) === 0, code(r));
r = put(smgr, butter, dbin1, 5, { storage_ok: true });
check('the store manager may, with a reason', !r.ok && /storage_reason:Say why/.test(err(r)), err(r));
d = ok(put(smgr, butter, dbin1, 5, { storage_ok: true, storage_reason: 'For the bakery order this afternoon' }), 'override');
check('…and the exception says it was placed in refuse mode', onHand(butter, dbin1) === 5 && Store.find('purchase.storage_exception', e => e.location_id === dbin1 && e.check_mode === 'block' && e.reason === 'For the bakery order this afternoon').length === 1);
setS('storage.check', 'off');
d = ok(put(store, butter, dbin1, 5), 'off');
check('with the check off, nothing is asked', !d.storageCheck && onHand(butter, dbin1) === 10);
setS('storage.check', 'advise');
setS('storage.params', 'humidity,hazard,odour,allergens,keep_away');
d = ok(put(store, butter, dbin1, 5), 'params');
check('with temperature and kind of place not in use, only the odour is named', d.storageCheck && d.storageCheck.problems.length === 1 && /takes up odour/.test(d.storageCheck.problems[0]), d.storageCheck && d.storageCheck.problems);
check('the item form shows only the parameters in use', !ok(api('items.get', {}, smgr), 'l').storageLk.on.temperature);
setS('storage.params', 'temperature,humidity,class,hazard,odour,allergens,keep_away,light,cold_chain,pests,stacking');
d = ok(api('transfers.save', { kind: 'in_branch', from_location_id: cbin, to_location_id: dbin1, lines: [{ item_id: butter.id, qty: 5 }] }, store), 'move');
check('moving stock is checked at the place the goods go', d.storageCheck && d.storageCheck.problems.length === 3);
d = ok(api('transfers.save', { kind: 'in_branch', from_location_id: cbin, to_location_id: dbin1, lines: [{ item_id: butter.id, qty: 5 }], storage_ok: true }, store), 'move2');
check('…and placed anyway it posts and keeps the exception against the transfer', d.status === 'posted' && Store.find('purchase.storage_exception', e => e.source_id === d.id).length === 1);
d = ok(api('adjust.save', { note: 'Found behind the door', lines: [{ item_id: butter.id, location_id: dbin2, direction: 'in', qty: 2, reason: 'found', unit_cost: 10 }] }, store), 'found');
check('goods found are checked at the place they are found in', d.storageCheck && d.storageCheck.problems.length === 3);
d = ok(api('adjust.save', { note: 'Sugar found', lines: [{ item_id: butter.id, location_id: dbin2, direction: 'out', qty: 1, reason: 'damaged' }] }, store), 'out');
check('goods going out are not checked', !d.storageCheck && d.no);
// the list
d = ok(api('storage.check', {}, smgr), 'list');
const row = p => d.rows.find(x => x.item === 'Butter' && x.placeId === p);
check('the Storage check lists the goods kept where they should not be, with what is wrong', row(dbin2) && row(dbin2).qty === 10 && row(dbin2).problems.length === 3 && row(dbin1) && !row(cbin) &&
  !d.rows.some(x => x.item === 'Sugar') && d.rows.some(x => x.item === 'Onion powder' && x.placeId === dbin1 && /gives off odour/.test(x.problems[0])), d.rows.map(x => x.item + '@' + x.place.slice(-5) + ' ' + x.qty + ' ' + x.problems.length));
check('…and the latest placements made despite it', d.exceptions.length === 3 && !d.rows.some(x => x.placeId === main) && d.exceptions[0].by === 'Kumar Store');

// ================= 5. environment log
check('the Storage readings tile shows once a place has a range', tiles(store).includes('env_log') && tiles(acct).includes('env_log'));
let E = ok(api('env.list', {}, store), 'env');
check('places with their own range are listed (not the bins inside them)', E.places.some(p => p.id === cold && p.temp.min === 2 && p.temp.max === 6 && p.rh.max === 70) && E.places.some(p => p.id === dry) && !E.places.some(p => p.id === cbin || p.id === main));
r = api('env.save', { location_id: cold, temp_c: 4 }, acct);
check('Accounts cannot record a reading', !r.ok && code(r) === 'no_access');
r = api('env.save', { location_id: main, temp_c: 4 }, store);
check('a place with no range takes no readings', !r.ok && /has no temperature or humidity range/.test(err(r)), err(r));
r = api('env.save', { location_id: cold }, store);
check('a reading needs the temperature or the humidity', !r.ok && /Enter the temperature or the humidity/.test(err(r)), err(r));
r = api('env.save', { location_id: cold, temp_c: 4, read_at: new Date(Date.now() + 3600e3).toISOString() }, store);
check('a reading cannot be in the future', !r.ok && /has not come yet/.test(err(r)), err(r));
E = ok(api('env.save', { location_id: cold, temp_c: 4, rh_pct: 50 }, store), 'r1');
check('4 °C and 50 % in the cold room: in range', E.readings.length === 1 && E.readings[0].out === false && E.readings[0].temp === 4 && E.result.out === 0);
// a batch item in the cold room
ok(api('modules.apply', { changes: [{ code: 'EXP', on: true }] }, dt), 'EXP on');
const cream = ok(mk({ name: 'Fresh cream', tracking: 'batch_expiry', shelf_life_days: 30, store_temp_min_c: 2, store_temp_max_c: 8, storage_class_needed: 'refrigerated' }), 'cream').item;
ok(api('items.opening', { id: cream.id, qty: 20, unit_cost: 50, batches: [{ batch_no: 'CR-1', expiry_date: day(20), qty: 20 }] }, dt), 'open cream');
ok(put(store, cream, cbin, 20), 'cream in');
const lot = () => Store.find('purchase.stock_lot', l => l.item_id === cream.id && l.lot_no === 'CR-1')[0];
E = ok(api('env.save', { location_id: cold, temp_c: 9 }, store), 'r2');
check('9 °C: out of range, with what was wrong; the batch is not held while the setting is off',
  E.readings[0].out === true && E.readings[0].problem === '9 °C (kept at 2 to 6 °C)' && lot().status === 'available' && E.result.held === 0, E.readings[0]);
check('the store manager is told', notes(smgr, /Cold room: 1 reading out of range, e.g. 9 °C/).length === 1);
setS('storage.hold_on_breach', 'yes');
E = ok(api('env.save', { location_id: cold, temp_c: 7 }, store), 'r3');
check('7 °C is out of the room\'s range (2 to 6) but inside the cream\'s own (2 to 8): nothing is held', E.readings[0].out === true && lot().status === 'available' && E.result.held === 0);
E = ok(api('env.save', { location_id: cold, temp_c: 10.5 }, store), 'r4');
check('10.5 °C breaks the cream\'s range: its batch goes on hold, and the reading says so', lot().status === 'on_hold' && /^Storage breach: 10\.5 °C \(kept at 2 to 8 °C\) in Cold room on /.test(lot().status_reason) &&
  E.readings[0].held === 1 && E.result.held === 1, lot().status_reason);
check('the notice names the butter, which is not kept by batch', notes(smgr, /1 batch\(es\) put on hold.*not kept by batch that may be affected: Butter/).length === 1);
r = api('batches.status', { id: lot().id, to: 'available', reason: 'Checked: still cold inside the cartons', version: lot().version }, smgr);
check('the store manager can release the held batch as usual', r.ok && lot().status === 'available', err(r));
// a logger file
const t0 = new Date(E.readings[0].at);
r = api('env.import', { location_id: cold, rows: [{ at: 'yesterday', temp: 4 }] }, store);
check('a logger row whose time is not a date is refused', !r.ok && /Row 1: the time is not a date/.test(err(r)), err(r));
const at = m => new Date(Date.now() - m * 60000).toISOString();
E = ok(api('env.import', { location_id: cold, rows: [{ at: t0.toISOString(), temp: 10.5 }, { at: at(90), temp: 3.5, rh: 55 }, { at: at(60), temp: 12, rh: 60 }, { at: at(30), temp: 5, rh: '' }] }, store), 'import');
check('a logger file: the reading already there is skipped, 3 are added, 1 is out of range and the cream is held again',
  E.result.added === 3 && E.result.skipped === 1 && E.result.out === 1 && E.result.held === 1 && lot().status === 'on_hold' &&
  Store.find('purchase.environment_reading', x => x.location_id === cold && x.source === 'logger_file').length === 3, E.result);
check('the readings list, newest first, with the place\'s last reading', E.readings.length === 7 && E.places.find(p => p.id === cold).last.temp === 10.5 && E.places.find(p => p.id === cold).outWeek === 4);
setS('storage.hold_on_breach', 'no');

// ================= 6. set-up again; books
setupAll();
check('setupAll again adds no second setting', Store.find('cfg.settings', s => s.key === 'storage.check').length === 1 && Config.setting(co().id, 'storage.check') === 'advise');
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, stock and edit log agree', ic.issues === 0, ic); }
done();
