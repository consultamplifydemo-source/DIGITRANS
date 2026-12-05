// A supplier bills above the order rate, beyond the tolerance: the bill is held until a manager accepts the difference, then it posts.
const { day } = require('../lib/dates.js'), { pan, gstin, mobile } = require('../lib/ids.js');
const P = pan('Periyar Copper Works', 'company');
const L = { buyer: 'buyer.ro@scenario.test', store: 'store.ro@scenario.test', acct: 'acct.ro@scenario.test', accm: 'accm.ro@scenario.test', pmgr: 'pmgr.ro@scenario.test' };
const user = (key, name, roles) => ({ id: 'user-' + key, as: 'dt', do: 'users.save', with: { name, login: L[key], roles }, label: 'Add ' + name + ' (' + roles.join(', ') + ')', expect: { okOrDuplicate: true } });

module.exports = {
  title: 'A supplier bills above the order rate',
  story: 'Periyar Copper Works is ordered 100 kg of copper wire at ₹250 a kg plus 18 % GST. The goods arrive and are accepted, but the bill says ₹254 a kg. The company allows a bill rate up to 0.5 % or ₹1 a unit above the order (whichever is larger: ₹1.25 here), so ₹4 over is beyond it. The bill must be held, not posted, until the Purchase manager accepts the difference with a reason; the Accounts manager who entered it cannot. Once accepted it posts: the copper still in stock takes the ₹400 difference (₹25,400), and the vendor is owed the full bill.',
  steps: [
    { id: 'set', as: 'dt', do: 'settings.list', with: {}, keep: { docsVer: 'settings[key=parties.require_documents].version', tolPct: 'settings[key=purchase.rate_tolerance_pct].value', tolAmt: 'settings[key=purchase.rate_tolerance_amount].value' }, label: 'Read the settings, including the bill rate tolerance',
      working: 'Seeded: Bill rate tolerance 0.5 % and ₹1 per unit.', expect: { vars: { tolPct: '0.5', tolAmt: '1' } } },
    { id: 'docs-off', as: 'dt', do: 'settings.save', with: { key: 'parties.require_documents', version: '$docsVer', value: 'no' }, label: 'Party documents not required for this test', note: 'Uploading files is not part of this scenario; a company may choose this setting.', expect: { okOrDuplicate: true } },
    { id: 'pmgr-on', as: 'dt', do: 'jobroles.apply', with: { changes: [{ code: 'PURCHASE_MGR', on: true }], reason: 'We have a Purchase manager' }, label: 'Switch on the job role Purchase Manager',
      note: 'Job roles start switched off; a company that has a Purchase manager switches the role on under Job roles.', expect: { okOrDuplicate: true } },
    user('buyer', 'Rekha Buyer', ['PURCHASE_EXEC']), user('store', 'Manoj Store', ['STOREKEEPER']), user('acct', 'Thomas Accountant', ['ACCOUNTANT']),
    user('accm', 'Sheela Accounts Manager', ['ACC_MGR']), user('pmgr', 'Varghese Purchase Manager', ['PURCHASE_MGR']),
    { id: 'look', as: 'dt', do: 'items.get', with: {}, keep: { g18: 'taxes[rate=18].id' }, label: 'Look up the 18 % GST rate' },
    { id: 'item', as: 'dt', do: 'items.save', with: { name: 'Copper wire 2.5 mm (scenario)', base_uom: 'KGS', hsn_sac: '7408', rate: 250, tax_code_id: '$g18' }, keep: { itemId: 'item.id', itemVer: 'item.version' }, label: 'Add the item Copper wire 2.5 mm' },
    { id: 'tax', as: L.acct, do: 'items.verifyTax', with: { id: '$itemId', version: '$itemVer' }, label: 'Accounts checks the item\'s tax' },
    { id: 'kinds', as: L.buyer, do: 'parties.get', with: {}, keep: { biz: 'categories.0.id' }, label: 'Look up the kinds of business' },
    { id: 'vendor', as: L.buyer, do: 'parties.save', label: 'Purchase adds the vendor Periyar Copper Works (Kerala)',
      with: { name: 'Periyar Copper Works', party_type: 'company', business_category_id: '$biz', gstin: gstin(32, P), pan: P, isCustomer: false, isVendor: true,
        address: { country_code: 'IN', address_line1: 'Plot 12, Industrial Area', city: 'Edayar', state_code: '32', pin_code: '683502' },
        points: [{ channel: 'mobile', country_code: 'IN', value: mobile('Periyar'), label: 'office', is_primary: true }], vendor: { vendor_category: 'goods_supplier' } },
      keep: { vendorId: 'party.id', vendorVer: 'party.version' } },
    { id: 'verify', as: L.accm, do: 'parties.verify', with: { id: '$vendorId', version: '$vendorVer', checks: { party: ['details'] } }, label: 'Accounts verifies the vendor' },
    { id: 'po', as: L.buyer, do: 'po.save', with: { vendorPartyId: '$vendorId', expected_date: day(0), lines: [{ item_id: '$itemId', qty: 100, rate: 250 }] }, keep: { poId: 'order.id', poLine: 'order.lines.0.id' }, label: 'Purchase orders 100 kg at ₹250',
      working: '100 × 250 = 25,000 + 18 % GST 4,500 = 29,500.' },
    { id: 'submit', as: L.buyer, do: 'po.submit', with: { id: '$poId' }, keep: { poNo: 'order.no', poStatus: 'order.status' }, label: 'Purchase sends the order', note: '₹25,000 is below the first approval limit (₹50,000), so it is approved at once.', expect: { vars: { poStatus: 'approved' } } },
    { id: 'grn', as: L.store, do: 'grn.create', with: { poId: '$poId', lines: [{ poLineId: '$poLine', qty: 100 }] }, keep: { grnNo: 'result.no' }, label: 'The store receives and accepts 100 kg' },
    { id: 'clr0', as: L.acct, do: '@ledger', with: { key: 'ledger.grn_clearing' }, keep: { clr: 'balance' }, label: 'Read Goods received, bill pending',
      working: 'Accepted at the order rate: 100 × 250 = 25,000 credit, so the balance is −25,000.', expect: { vars: { clr: -25000 } } },
    { id: 'bill', as: L.accm, do: 'pbills.create', with: { poId: '$poId', vendor_bill_no: 'PCW/0457', vendor_bill_date: day(0), lines: [{ poLineId: '$poLine', qty: 100, rate: 254 }] },
      keep: { billId: 'id', billVer: 'version', billStatus: 'status', billMatch: 'match', billTotal: 'total', billTaxable: 'taxable' }, label: 'The Accounts manager enters the bill PCW/0457: 100 kg at ₹254',
      working: 'Tolerance = larger of 250 × 0.5 % = 1.25 and ₹1 = ₹1.25. Billed 254 − 250 = ₹4 over, beyond ₹1.25, so the bill is held. Bill: 100 × 254 = 25,400 + CGST 9 % 2,286 + SGST 9 % 2,286 = 29,972.',
      expect: { vars: { billStatus: 'on_hold', billMatch: 'on_hold', billTaxable: 25400, billTotal: 29972 } } },
    { id: 'pay0', as: L.acct, do: '@ledger', with: { key: 'ledger.payable_control' }, keep: { pay: 'balance' }, label: 'Read Vendors (payables control) while the bill is held', working: 'Held bills are not in the books: 0.', expect: { vars: { pay: 0 } } },
    { id: 'je0', as: L.acct, do: '@count', with: { table: 'fin.journal_entry', field: 'source_id', value: '$billId' }, keep: { je: 'count' }, label: 'Count journal entries for the held bill', working: 'None while it is held.', expect: { vars: { je: 0 } } },
    { id: 'self-release', as: L.accm, do: 'pbills.release', with: { id: '$billId', version: '$billVer', reason: 'Price rise' }, label: 'The Accounts manager, who entered the bill, tries to accept the difference',
      note: 'The Accounts manager may accept bill differences, but not on a bill she entered herself.', expect: { ok: false, message: 'someone else' } },
    { id: 'no-reason', as: L.pmgr, do: 'pbills.release', with: { id: '$billId', version: '$billVer', reason: '' }, label: 'The Purchase manager tries to accept without saying why', expect: { ok: false, field: 'reason' } },
    { id: 'release', as: L.pmgr, do: 'pbills.release', with: { id: '$billId', version: '$billVer', reason: 'Copper price rose on the LME; vendor agreed on phone, ₹254 for this lot only' },
      keep: { relStatus: 'status', relMatch: 'match' }, label: 'The Purchase manager accepts the ₹4 difference with a reason', expect: { vars: { relStatus: 'posted', relMatch: 'released' } } },
    { id: 'je1', as: L.acct, do: '@count', with: { table: 'fin.journal_entry', field: 'source_id', value: '$billId' }, keep: { je: 'count' }, label: 'Count journal entries for the bill', working: 'One purchase journal.', expect: { vars: { je: 1 } } },
    { id: 'clr1', as: L.acct, do: '@ledger', with: { key: 'ledger.grn_clearing' }, keep: { clr: 'balance' }, label: 'Read Goods received, bill pending', working: 'Debited 25,000 at the order rate: −25,000 + 25,000 = 0.', expect: { vars: { clr: 0 } } },
    { id: 'pv', as: L.acct, do: '@ledger', with: { key: 'ledger.price_variance' }, keep: { pv: 'balance' }, label: 'Read Price differences', working: 'Since Drop 19.84 the difference on goods still held goes into their value: all 100 kg are in stock, so nothing here.', expect: { vars: { pv: 0 } } },
    { id: 'cgst', as: L.acct, do: '@ledger', with: { key: 'ledger.cgst_input' }, keep: { cgst: 'balance' }, label: 'Read CGST input', working: '25,400 × 9 % = 2,286.', expect: { vars: { cgst: 2286 } } },
    { id: 'sgst', as: L.acct, do: '@ledger', with: { key: 'ledger.sgst_input' }, keep: { sgst: 'balance' }, label: 'Read SGST input', working: '25,400 × 9 % = 2,286.', expect: { vars: { sgst: 2286 } } },
    { id: 'pay1', as: L.acct, do: '@ledger', with: { key: 'ledger.payable_control' }, keep: { pay: 'balance' }, label: 'Read Vendors (payables control)', working: 'Owed the whole bill: 25,400 + 2,286 + 2,286 = 29,972 credit, so −29,972.', expect: { vars: { pay: -29972 } } },
    { id: 'stock', as: L.store, do: '@stock', with: { itemId: '$itemId' }, keep: { qty: 'qty', value: 'value' }, label: 'Read the stock of copper wire', note: 'Since Drop 19.84 an accepted rate difference goes onto the goods still held (where and in which batch it was received); only the part already used goes to price differences.',
      working: '100 kg at the order rate plus the accepted difference: 25,000 + 400 = 25,400.', expect: { vars: { qty: 100, value: 25400 } } }
  ]
};
