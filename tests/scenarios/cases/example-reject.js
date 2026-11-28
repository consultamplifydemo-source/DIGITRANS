// Example: a delivery fails a mandatory check, so the whole quantity is rejected (Drop 17.9 grading).
const { day } = require('../lib/dates.js'), { pan, gstin, mobile } = require('../lib/ids.js');
const P = pan('Vembanad Steels example', 'company');
const L = { buyer: 'buyer.ex@scenario.test', store: 'store.ex@scenario.test', qc: 'qc.ex@scenario.test', acct: 'acct.ex@scenario.test', accm: 'accm.ex@scenario.test' };
const user = (key, name, roles) => ({ id: 'user-' + key, as: 'dt', do: 'users.save', with: { name, login: L[key], roles }, label: 'Add ' + name + ' (' + roles.join(', ') + ')', expect: { okOrDuplicate: true } });

module.exports = {
  title: 'A delivery fails a mandatory check',
  story: 'Vembanad Steels delivers 100 kg of MS sheet 2 mm. The receiving checklist says thickness is mandatory (1.9 – 2.1 mm, good 1.95 – 2.05) and packing optional. The inspector measures 1.7 mm. Because a mandatory point is rejected, the whole 100 kg must be rejected and a return note made, whatever the other points say; nothing goes into stock.',
  steps: [
    { id: 'qc-on', as: 'dt', do: 'modules.apply', with: { changes: [{ code: 'QC', on: true }] }, label: 'DigiTrans switches on Quality checks (QC)', expect: { okOrDuplicate: true } },
    { id: 'set', as: 'dt', do: 'settings.list', with: {}, keep: { docsVer: 'settings[key=parties.require_documents].version' }, label: 'Read the settings' },
    { id: 'docs-off', as: 'dt', do: 'settings.save', with: { key: 'parties.require_documents', version: '$docsVer', value: 'no' }, label: 'Party documents not required for this test', note: 'Uploading files is not part of this scenario.', expect: { okOrDuplicate: true } },
    user('buyer', 'Anil Buyer', ['PURCHASE_EXEC']), user('store', 'Sunil Store', ['STOREKEEPER']), user('qc', 'Deepa Inspector', ['PROD_SUP']),
    user('acct', 'Joseph Accountant', ['ACCOUNTANT']), user('accm', 'Latha Accounts Manager', ['ACC_MGR']),
    { id: 'look', as: 'dt', do: 'items.get', with: {}, keep: { g18: 'taxes[rate=18].id' }, label: 'Look up the 18 % GST rate' },
    { id: 'item', as: 'dt', do: 'items.save', with: { name: 'MS sheet 2 mm (example)', base_uom: 'KGS', hsn_sac: '7208', rate: 62, tax_code_id: '$g18' }, keep: { itemId: 'item.id', itemVer: 'item.version' }, label: 'Add the item MS sheet 2 mm' },
    { id: 'tax', as: L.acct, do: 'items.verifyTax', with: { id: '$itemId', version: '$itemVer' }, label: 'Accounts checks the item\'s tax' },
    { id: 'kinds', as: L.buyer, do: 'parties.get', with: {}, keep: { biz: 'categories.0.id' }, label: 'Look up the kinds of business' },
    { id: 'vendor', as: L.buyer, do: 'parties.save', label: 'Purchase adds the vendor Vembanad Steels',
      with: { name: 'Vembanad Steels', party_type: 'company', business_category_id: '$biz', gstin: gstin(32, P), pan: P, isCustomer: false, isVendor: true,
        address: { country_code: 'IN', address_line1: 'Industrial Estate 4', city: 'Aroor', state_code: '32', pin_code: '688534' },
        points: [{ channel: 'mobile', country_code: 'IN', value: mobile('Vembanad'), label: 'office', is_primary: true }], vendor: { vendor_category: 'goods_supplier' } },
      keep: { vendorId: 'party.id', vendorVer: 'party.version' } },
    { id: 'verify', as: L.accm, do: 'parties.verify', with: { id: '$vendorId', version: '$vendorVer', checks: { party: ['details'] } }, label: 'Accounts verifies the vendor', note: 'With no documents there is one check to tick: the party\'s details.' },
    { id: 'checklist', as: L.buyer, do: 'checklists.save', label: 'Purchase sets the receiving checklist',
      with: { itemId: '$itemId', kind: 'receiving', params: [{ parameter: 'Thickness', unit: 'mm', kind: 'number', min: 1.9, max: 2.1, goodMin: 1.95, goodMax: 2.05, mandatory: true }, { parameter: 'Packing', kind: 'pass_fail', mandatory: false }] },
      keep: { pThick: 'receiving[current=true].params[parameter=Thickness].id', pPack: 'receiving[current=true].params[parameter=Packing].id' } },
    { id: 'po', as: L.buyer, do: 'po.save', with: { vendorPartyId: '$vendorId', expected_date: day(0), lines: [{ item_id: '$itemId', qty: 100, rate: 62 }] }, keep: { poId: 'order.id', poLine: 'order.lines.0.id' }, label: 'Purchase orders 100 kg at ₹62' },
    { id: 'submit', as: L.buyer, do: 'po.submit', with: { id: '$poId' }, keep: { poNo: 'order.no', poStatus: 'order.status' }, label: 'Purchase sends the order', note: '₹6,200 + GST is below the first approval limit, so it is approved at once.', expect: { vars: { poStatus: 'approved' } } },
    { id: 'grn', as: L.store, do: 'grn.create', with: { poId: '$poId', lines: [{ poLineId: '$poLine', qty: 100 }] }, keep: { grnNo: 'result.no' }, label: 'The store receives 100 kg; it waits for inspection' },
    { id: 'pending', as: L.qc, do: 'inspect.pending', with: {}, keep: { inspId: 'pending[grn=${grnNo}].id', inspVer: 'pending[grn=${grnNo}].version' }, label: 'The inspector opens the waiting receipt' },
    { id: 'inspect', as: L.qc, do: 'inspect.save', with: { id: '$inspId', version: '$inspVer', checks: [{ paramId: '$pThick', observed: '1.7' }, { paramId: '$pPack', observed: 'pass' }] }, label: 'The inspector enters thickness 1.7 mm, packing pass',
      working: '1.7 mm is below the minimum 1.9 mm, so thickness is rejected; thickness is mandatory, so all 100 kg are rejected even though packing passed.' },
    { id: 'stock', as: L.store, do: '@stock', with: { itemId: '$itemId' }, keep: { qty: 'qty', value: 'value' }, label: 'Read the stock of MS sheet 2 mm', working: 'Nothing accepted, so nothing in stock: 0 kg worth ₹0.', expect: { vars: { qty: 0, value: 0 } } },
    { id: 'returns', as: L.store, do: '@count', with: { table: 'purchase.return_note', field: 'vendor_party_id', value: '$vendorId' }, keep: { notes: 'count' }, label: 'Count the return notes to Vembanad Steels', working: 'One full rejection makes one return note.', expect: { vars: { notes: 1 } } }
  ]
};
