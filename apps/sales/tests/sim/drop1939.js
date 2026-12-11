// Drop 19.39: a new item named like one there already is asked about first. "Steel Rack" exists; saving "steel  rack" from the
// screen answers with the item there (nothing saved); confirmed, it is added; another name saves at once; an import is not stopped.
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id, base = { base_uom: 'NOS', tax_code_id: g18, hsn_sac: '7326', rate: 500 };
const first = ok(api('items.save', Object.assign({ name: 'Steel Rack' }, base), dt), 'first').item;
const n0 = Store.find('mdm.item', i => /steel/i.test(i.name)).length;
let d = ok(api('items.save', Object.assign({ name: 'steel  rack' }, base), dt), 'again');
check('the same name (any case, spaces) answers with the item there and saves nothing', d.same && d.same.length === 1 && d.same[0].id === first.id && Store.find('mdm.item', i => /steel/i.test(i.name)).length === n0, d);
d = ok(api('items.save', Object.assign({ name: 'steel  rack', confirmSame: true }, base), dt), 'confirmed');
check('confirmed, it is added', d.item && d.item.id !== first.id && Store.find('mdm.item', i => /steel/i.test(i.name)).length === n0 + 1);
check('another name saves at once', !!ok(api('items.save', Object.assign({ name: 'Steel shelf' }, base), dt), 'other').item);
check('editing the existing item is not asked', !!ok(api('items.save', Object.assign({ id: first.id, version: Store.get('mdm.item', first.id).version, name: 'Steel Rack' }, base), dt), 'edit').item);
check('the save an import uses is not stopped (it has its own checks)', !!apiItemSave_(Object.assign({ name: 'Steel Rack' }, base), Auth.user(dt)).item);
done();
