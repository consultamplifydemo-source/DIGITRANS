// 2. Masters: items, the GST rate book, vendors and customers (verified by Accounts), checklists, opening stock and dues.
const { D, step, importRows } = require('./steps.js');
const { day } = require('../../lib/dates.js');
const hsns = [...new Set(D.items.map(i => i.hsn_sac))];
const dmy = ymd => ymd.split('-').reverse().join('-');
const stockOf = i => i.category === 'Sheets' ? 2500 : i.category === 'Pipes and sections' ? 1200 : i.base_uom === 'NOS' && i.category === 'Hardware and fasteners' ? (Number(i.purchase_rate) < 10 ? 20000 : 400)
  : i.category === 'Packing materials' ? 150 : i.category === 'Shop consumables' ? 40 : ['Storage racks', 'Cabinets and almirahs', 'Steel furniture'].includes(i.category) ? 6 : 0;
const opening = D.items.filter(i => i.tracking !== 'batch_expiry' && stockOf(i) > 0)
  .map(i => ({ item: i.name, qty: String(stockOf(i)), unit_cost: String(i.purchase_rate || Math.round(Number(i.rate) * 0.62)) }));

module.exports = [
  ...importRows('items', 'dt', 'items', D.items, 'Import the items'),
  step('taxes', 'acct', 'hsn.list', {}, { label: 'Accounts opens the GST rate book', keep: Object.assign({ g18: 'taxes[rate=18].id' }, ...hsns.map(h => ({ ['h' + h]: 'rows[code=' + h + '].id', ['hv' + h]: 'rows[code=' + h + '].version' }))) }),
  ...hsns.map(h => step('hsn-' + h, 'acct', 'hsn.save', { id: '$h' + h, version: '$hv' + h, tax_code_id: '$g18', description: 'HSN ' + h },
    { label: 'Accounts sets 18 % on HSN ' + h + ' as checked', note: 'Items with this code follow the rate book, so their tax is checked with it.' })),
  step('unchecked', 'acct', '@count', { table: 'mdm.item', field: 'tax_status', value: 'proposed' }, { label: 'Count items whose tax is still unchecked', keep: { unchecked: 'count' }, working: 'Every item follows its HSN code, and every code is now checked: 0 left.', expect: { vars: { unchecked: 0 } } }),
  ...importRows('vendors', 'dt', 'vendors', D.vendors, 'Import the 15 vendors'),
  ...importRows('customers', 'dt', 'customers', D.customers, 'Import the 25 customers with their credit limits and payment terms'),
  step('parties', 'accm', 'parties.list', {}, { label: 'Accounts lists the parties to verify', keep: Object.assign({}, ...D.vendors.concat(D.customers).map(p => ({ ['p_' + D.slug(p.name)]: '[name=' + p.name + '].id' })), ...D.customers.map(p => ({ ['c_' + D.slug(p.name)]: '[name=' + p.name + '].customerId' }))) }),
  ...D.vendors.concat(D.customers).map(p => step('verify-' + D.slug(p.name), 'accm', 'parties.verify', { id: '$p_' + D.slug(p.name), checks: { party: ['details'] } }, { label: 'Accounts verifies ' + p.name })),
  ...importRows('opening', 'dt', 'opening_stock', opening, 'Import the opening stock (' + opening.length + ' items, at cost)'),
  ...importRows('dues', 'dt', 'opening_dues', [
    { party: 'Lulu Office Systems', side: 'receivable', document_no: 'KSI/25-26/0891', document_date: dmy(day(-50)), due_date: dmy(day(-20)), amount: '118000' },
    { party: 'Thrissur Furniture Mart', side: 'receivable', document_no: 'KSI/25-26/0902', document_date: dmy(day(-40)), due_date: dmy(day(-10)), amount: '64900' },
    { party: 'Ernakulam Warehousing', side: 'receivable', document_no: 'KSI/25-26/0915', document_date: dmy(day(-35)), due_date: dmy(day(-5)), amount: '212400' },
    { party: 'Malabar Steel Traders', side: 'payable', document_no: 'MST/4471', document_date: dmy(day(-30)), due_date: dmy(day(0)), amount: '295000' },
    { party: 'Kerala Fasteners Co', side: 'payable', document_no: 'KF/1188', document_date: dmy(day(-25)), due_date: dmy(day(5)), amount: '41300' }
  ], 'Import the dues from before (3 customers owe, 2 vendors are owed)'),
  step('items', 'buyer', 'items.list', {}, { label: 'Purchase opens the item list', keep: Object.assign({}, ...D.items.map(i => ({ ['i_' + D.slug(i.name)]: '[name=' + i.name + '].id' }))) }),
  ...[['CR sheet 0.8 mm', 0.8], ['CR sheet 1.0 mm', 1.0], ['CR sheet 1.2 mm', 1.2]].map(([n, t]) => step('cl-' + D.slug(n), 'buyer', 'checklists.save', {
    itemId: '$i_' + D.slug(n), kind: 'receiving', params: [
      { parameter: 'Thickness', unit: 'mm', kind: 'number', min: +(t * 0.92).toFixed(2), max: +(t * 1.08).toFixed(2), goodMin: +(t * 0.96).toFixed(2), goodMax: +(t * 1.04).toFixed(2), mandatory: true },
      { parameter: 'Surface rust', kind: 'grade', mandatory: true },
      { parameter: 'Packing intact', kind: 'pass_fail', mandatory: false }] },
    { label: 'Purchase sets the receiving checklist of ' + n, note: 'Thickness ±8 % is the limit and ±4 % is good; rust is graded by eye; packing is optional.',
      keep: { ['ck_' + D.slug(n) + '_t']: 'receiving[current=true].params[parameter=Thickness].id', ['ck_' + D.slug(n) + '_r']: 'receiving[current=true].params[parameter=Surface rust].id', ['ck_' + D.slug(n) + '_p']: 'receiving[current=true].params[parameter=Packing intact].id' } }))
];
