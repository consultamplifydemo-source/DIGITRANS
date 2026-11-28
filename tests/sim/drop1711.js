// Drop 17.11: e-invoices for transfer invoices. Goods sent to a branch with another GSTIN get a tax invoice (Drop 17.7); a company that
// e-invoices registers it like a B2B bill: the sending branch is the seller, the receiving branch the buyer. By hand: 20 steel racks
// at ₹300 = ₹6,000, IGST 18 % = ₹1,080 (Kerala to Tamil Nadu), ₹7,080.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1711@demo.in', ['CLIENT_SUPER']);
const acct = addUser(dt, 'Biju Accountant', 'biju1711@demo.in', ['ACCOUNTANT']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh1711@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar1711@demo.in', ['STOREKEEPER']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), Store.all('mdm.company')[0], ''); };
const today = dtYmd_(dtDay_()), P = today.slice(0, 7), G = '32AAACD1234E1Z5', G2 = '33AAACD1234E1Z5';

// ---- set-up: the company and its two GSTINs, stock in the head office
check('dictionary dd-1.78: the transfer invoice keeps an e-invoice number', Number(DT.DD_VERSION) >= 1.78 && ['irn', 'ack_no', 'ack_date', 'signed_qr'].every(c => Config.table('purchase.transfer_invoice').cols.some(x => x.n === c)));
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: G, branch_type: 'head_office', state_code: '32', address_line1: 'MG Road 12', city: 'Kochi', pin_code: '682016' }), sup), 'home gstin');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const A0 = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Steel rack', hsn_sac: '7326', rate: 500 }, dt), 'item').item;
ok(api('items.verifyTax', { id: A0.id, version: A0.version }, acct), 'v');
const main = dtMainStore_(userOf(smgr));
ok(api('items.opening', { id: A0.id, qty: 100, unit_cost: 300 }, smgr), 'opening');
const br2 = ok(api('branches.save', { name: 'Coimbatore depot', branch_type: 'warehouse', gstin: G2, address_line1: 'SIDCO Estate', city: 'Coimbatore', state_code: '33', pin_code: '641021' }, sup), 'br').branches.find(b => b.name === 'Coimbatore depot');
const depot = ok(api('locations.save', { name: 'Depot store', code: 'CBE', kind: 'store', branch_id: br2.id }, smgr), 'depot').saved;
setS('transfer.cross_gstin', 'allow');
let tv = ok(api('transfers.save', { kind: 'to_branch', from_location_id: main, to_location_id: depot, lines: [{ item_id: A0.id, qty: 20 }] }, store), 'send');
const ti = tv.taxInvoice, tinv = Store.find('purchase.transfer_invoice', x => x.stock_transfer_id === tv.id)[0];
check('the transfer has its tax invoice: ₹6,000 + IGST 1,080', ti && ti.taxable === 6000 && ti.igst === 1080 && ti.total === 7080, ti);

// ---- e-invoicing off: listed, not needed
const L = () => ok(api('einv.list', { period: P, gstin: G }, acct), 'list'), doc = () => L().docs.find(d => d.id === tinv.id);
let d = doc();
check('with e-invoicing off it is listed beside the bills, marked Transfer, not needed', d && d.kind === 'transfer' && d.no === ti.no && d.need === false && d.party === 'Coimbatore depot' && d.total === 7080, d);
check('the depot\'s GSTIN does not list it (it is the head office\'s supply)', !ok(api('einv.list', { period: P, gstin: G2 }, acct), 'l2').docs.some(x => x.id === tinv.id));

// ---- e-invoicing on: needed, the JSON
setS('gst.einvoice', 'yes');
d = doc();
check('with e-invoicing on it needs an e-invoice number, nothing missing', d.need === true && d.bad.length === 0 && !d.irn, d);
const j = JSON.parse(ok(api('einv.json', { period: P, gstin: G, ids: [tinv.id] }, acct), 'json').json)[0];
check('the JSON: B2B tax invoice with the TI number and today\'s date', j.TranDtls.SupTyp === 'B2B' && j.DocDtls.Typ === 'INV' && j.DocDtls.No === ti.no && j.DocDtls.Dt === today.split('-').reverse().join('/'), [j.TranDtls, j.DocDtls]);
check('…seller the head office, buyer the depot: its GSTIN, address, PIN, state 33, place of supply 33, the company\'s legal name', j.SellerDtls.Gstin === G && j.BuyerDtls.Gstin === G2 && j.BuyerDtls.Pin === 641021 && j.BuyerDtls.Stcd === '33' && j.BuyerDtls.Pos === '33' && j.BuyerDtls.Addr1 === 'SIDCO Estate' && j.BuyerDtls.LglNm === 'Demo Industries Pvt Ltd', j.BuyerDtls);
const it = j.ItemList[0];
check('…the item: HSN 7326, 20 NOS at ₹300, ₹6,000, 18 %, IGST 1,080', j.ItemList.length === 1 && it.HsnCd === '7326' && it.Qty === 20 && it.UnitPrice === 300 && it.AssAmt === 6000 && it.GstRt === 18 && it.IgstAmt === 1080 && it.CgstAmt === 0 && it.TotItemVal === 7080, it);
check('…the totals as on the invoice', j.ValDtls.AssVal === 6000 && j.ValDtls.IgstVal === 1080 && j.ValDtls.CgstVal === 0 && j.ValDtls.RndOffAmt === 0 && j.ValDtls.TotInvVal === 7080, j.ValDtls);

// ---- a missing PIN is named and stops the file
const setPin = v => Tx.run('t', userOf(sup), tx => tx.update('mdm.branch', br2.id, { pin_code: v }));   // a branch saved before PINs were asked
setPin('');
check('the receiving branch\'s PIN missing is named', doc().bad.indexOf('the receiving branch\'s PIN code') >= 0, doc().bad);
let r = api('einv.json', { period: P, gstin: G, ids: [tinv.id] }, acct);
check('…and the file is refused, naming it', !r.ok && /receiving branch's PIN code/.test(err(r)), err(r));
setPin('641021');

// ---- the IRN by hand, and by the portal's answer file
const IRN1 = 'a'.repeat(63) + '1', IRN2 = 'b'.repeat(63) + '2';
ok(api('einv.save', { period: P, gstin: G, id: tinv.id, irn: IRN1, ack_no: '112610000001', ack_date: today, qr: 'QRTEXT1' }, acct), 'irn');
d = doc();
check('the IRN entered by hand is kept; it now counts as having one', d.irn === IRN1 && Store.get('purchase.transfer_invoice', tinv.id).ack_no === '112610000001');
let tg = ok(api('transfers.get', { id: tv.id }, store), 'get').taxInvoice || ok(api('transfers.get', { id: tv.id }, store), 'get').transfer.taxInvoice;
check('the transfer shows its IRN and acknowledgement', tg.irn === IRN1 && tg.ackNo === '112610000001' && tg.qr === 'QRTEXT1', tg);
r = api('einv.save', { period: P, gstin: G, id: tinv.id, irn: IRN2, ack_no: '1', ack_date: today }, acct);
check('a second IRN is refused', !r.ok);
let tv2 = ok(api('transfers.save', { kind: 'to_branch', from_location_id: main, to_location_id: depot, lines: [{ item_id: A0.id, qty: 5 }] }, store), 'send 2');
const ti2 = tv2.taxInvoice, tinv2 = Store.find('purchase.transfer_invoice', x => x.stock_transfer_id === tv2.id)[0];
const back = ok(api('einv.bring', { period: P, gstin: G, text: JSON.stringify([{ Irn: IRN2, AckNo: '112610000002', AckDt: today + ' 10:00:00', DocDtls: { Typ: 'INV', No: ti2.no } }]) }, acct), 'bring');
check('the portal\'s answer file brings the IRN of the second transfer invoice', back.brought === 1 && Store.get('purchase.transfer_invoice', tinv2.id).irn === IRN2, back);

// ---- a cancelled transfer with an IRN keeps it to remind the cancellation on the portal
tv2 = ok(api('transfers.cancel', { id: tv2.id, version: Store.get('purchase.stock_transfer', tv2.id).version, reason: 'Wrong depot' }, store), 'cancel');
check('called back: the invoice is cancelled and still shows its IRN', tv2.taxInvoice.status === 'cancelled' && tv2.taxInvoice.irn === IRN2, tv2.taxInvoice);
check('…and it leaves the e-invoice list', !L().docs.some(x => x.id === tinv2.id));
const integ = dtIntegrityCheck_(userOf(acct)); check('integrity', !integ.issues, integ);
done();
