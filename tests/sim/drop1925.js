// Drop 19.25: change selling prices together. Figures by hand, category A: Rope ₹100, Hook ₹50 (lowest price ₹48), Lamp ₹200
// (MRP ₹240, GST 18 %); category B: Bulb ₹80. +5 %, rounded to ₹1: Rope ₹105, Hook ₹52.50 → ₹53, Lamp ₹210 left (₹247.80 with GST
// is above the MRP). −10 %, rounded to ₹5: Rope ₹105 → ₹94.50 → ₹95, Hook ₹53 → ₹47.70 → ₹50 (rounding takes it back above ₹48);
// Bulb never changes (another category). The store manager may not change prices.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519');
const mgr = addUser(dt, 'Ravi Sales', 'ravi1925@demo.in', ['SALES_MGR']), store = addUser(dt, 'Kumar', 'kumar1925@demo.in', ['STORE_MGR']);
const lk = ok(api('items.get', {}, dt), 'lk'), g18 = lk.taxes.find(t => t.rate === 18).id, [A, B] = lk.categories.slice(0, 2).map(c => c.id);
const mk = (name, rate, cat, more) => ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18, hsn_sac: '9405', name, rate, item_category_id: cat }, more || {}), dt), name).item;
const rope = mk('Rope', 100, A), hook = mk('Hook', 50, A, { floor_price: 48 }), lamp = mk('Lamp', 200, A, { mrp: 240 }), bulb = mk('Bulb', 80, B);
const price = it => Number(Store.find('mdm.price_list_item', x => x.item_id === it.id && Number(x.min_qty) <= 1 && !x.deleted_at)[0].rate);
check('prices to begin with', price(rope) === 100 && price(hook) === 50 && price(lamp) === 200 && price(bulb) === 80);
let r = api('items.reprice', { categoryId: A, pct: 0, roundTo: 1 }, mgr);
check('0 % is refused', !r.ok && /pct/.test(err(r)), err(r));
check('the store manager may not change prices', !api('items.reprice', { categoryId: A, pct: 5, roundTo: 1 }, store).ok);
let d = ok(api('items.reprice', { categoryId: A, pct: 5, roundTo: 1 }, mgr), 'preview');
const row = (d, it) => d.rows.find(x => x.itemId === it.id);
check('preview +5 %: Rope ₹105, Hook ₹53; Lamp left (above the MRP); Bulb not listed', row(d, rope).newRate === 105 && row(d, hook).newRate === 53 && /MRP/.test(row(d, lamp).why) && !row(d, bulb) && d.changed === 2, d.rows);
check('a preview changes nothing', price(rope) === 100 && price(hook) === 50);
d = ok(api('items.reprice', { categoryId: A, pct: 5, roundTo: 1, apply: true }, mgr), 'apply');
check('applied: Rope ₹105, Hook ₹53, Lamp ₹200, Bulb ₹80', price(rope) === 105 && price(hook) === 53 && price(lamp) === 200 && price(bulb) === 80);
d = ok(api('items.reprice', { categoryId: '', pct: -10, roundTo: 5, apply: true }, mgr), 'down');
check('−10 % rounded to ₹5 across every category: Rope ₹95, Hook ₹50, Lamp ₹180, Bulb ₹70', price(rope) === 95 && price(hook) === 50 && price(lamp) === 180 && price(bulb) === 70, [price(rope), price(hook), price(lamp), price(bulb)]);
d = ok(api('items.reprice', { categoryId: A, pct: -10, roundTo: 1 }, mgr), 'below');
check('another −10 %: Hook ₹45 would be below its lowest price ₹48, so it is left', /lowest price/.test(row(d, hook).why) && row(d, hook).rate === 50);
check('the edit log records the change on the price list', Store.find('wf.audit_log', a => /\+5%, rounded to 1: 2 prices/.test(JSON.stringify(a))).length === 1);
done();
