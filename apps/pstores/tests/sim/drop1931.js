// Drop 19.31: a small firm lets the person who raised a purchase order receive its goods. By default refused (someone else
// receives); with purchase.receive_own_order = yes the buyer receives 10 racks, and the receipt's edit log says so.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1931@demo.in', ['CLIENT_SUPER']), acc = addUser(dt, 'Meera', 'meera1931@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju', 'biju1931@demo.in', ['ACCOUNTANT']);
const buyer = addUser(dt, 'Anu Owner-buyer', 'anu1931@demo.in', ['PURCHASE_EXEC', 'STOREKEEPER']);
const co = Store.all('mdm.company')[0].id, setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
check('the setting is there, under receiving, and starts at no', Config.setting(co, 'purchase.receive_own_order') === 'no' && ok(api('settings.list', {}, sup), 's').settings.some(x => x.key === 'purchase.receive_own_order' && x.group === 'receiving'));
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1931F1Z1', phone: '9847019311', customer: false, vendor: true }), buyer), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, lines: [{ item_id: it.id, qty: 10, rate: 300 }] }, buyer), 'po').order.id }, buyer), 'submit').order, buyer);
let r = api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 10 }] }, buyer);
check('by default the buyer may not receive the order they raised', !r.ok && /someone else must receive/.test(err(r)), err(r));
check('…and the receiving list says so', ok(api('grn.pending', {}, buyer), 'gp').find(x => x.id === po.id).mine === true);
setS('purchase.receive_own_order', 'yes');
check('with the setting on, the list no longer stops them', ok(api('grn.pending', {}, buyer), 'gp2').find(x => x.id === po.id).mine === false);
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 10 }] }, buyer), 'grn');
const g = Store.find('purchase.goods_receipt', x => x.purchase_order_id === po.id)[0];
check('received: 10 racks, by the buyer', g && g.received_by === Store.find('mdm.user', u => u.login === 'anu1931@demo.in')[0].id);
check('the receipt\'s edit log says it was received by the person who raised the order', Store.find('wf.audit_log', a => a.record_id === g.id && /person who raised the order/.test(JSON.stringify(a))).length === 1);
r = api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-1931', vendor_bill_date: dtYmd_(new Date()), vendor_gstin: '32AAACK1931F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 10, rate: 300 }] }, buyer);
check('the bill still needs someone other than the buyer', !r.ok);
done();
