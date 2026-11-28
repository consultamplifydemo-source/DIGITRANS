// Kerala Steelcraft Industries (made up): a steel furniture and storage maker near Kochi. Everything here is invented;
// identity numbers are valid in form only (lib/ids.js). Slugs name the values the steps keep ($v_<slug>, $i_<slug>).
const { pan, gstin, mobile } = require('../../lib/ids.js');
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const DOMAIN = '@steelcraft.test';

/* ---------------------------------------------------------------- people who sign in */
const people = {
  owner: ['Mathew Kurian', ['OWNER']], gm: ['Susan Thomas', ['GM']], accm: ['Rekha Nair', ['ACC_MGR']], acct: ['Vinod Menon', ['ACCOUNTANT']],
  cash: ['Fathima Beevi', ['CASHIER']], buyer: ['Arjun Pillai', ['PURCHASE_EXEC']], storem: ['Shaji Varghese', ['STORE_MGR']],
  store1: ['Biju Paul', ['STOREKEEPER']], store2: ['Ramesh Kumar', ['STOREKEEPER']], prod: ['Gopakumar R', ['PROD_SUP']],
  qc: ['Anitha Joseph', ['PROD_SUP']], salesm: ['Joseph Antony', ['SALES_MGR']], sales1: ['Divya Mohan', ['SALES_EXEC']], sales2: ['Nikhil Das', ['SALES_EXEC']],
  hr: ['Sreeja Ramesh', ['HR_MGR']]
};
const login = k => k + DOMAIN;

/* ---------------------------------------------------------------- item categories */
const categories = [
  { name: 'Raw steel', purchase_class: 'production' }, { name: 'Sheets', parent: 'Raw steel' }, { name: 'Pipes and sections', parent: 'Raw steel' },
  { name: 'Hardware and fasteners', purchase_class: 'production' }, { name: 'Powder coatings', purchase_class: 'production' },
  { name: 'Packing materials', purchase_class: 'consumables' }, { name: 'Shop consumables', purchase_class: 'consumables' },
  { name: 'Steel furniture', purchase_class: 'production' }, { name: 'Storage racks', parent: 'Steel furniture' }, { name: 'Cabinets and almirahs', parent: 'Steel furniture' },
  { name: 'Sub-assemblies', purchase_class: 'production' }
];

/* ---------------------------------------------------------------- items (GST 18 % throughout in this made-up book) */
const items = [];
const add = (name, category, hsn, uom, rate, o) => items.push(Object.assign({ name, kind: 'goods', category, hsn_sac: hsn, gst_rate: '18', base_uom: uom, rate: String(rate) }, o || {}));
[0.8, 1.0, 1.2, 1.6, 2.0].forEach(t => ['CR', 'HR'].forEach(k => add(k + ' sheet ' + t.toFixed(1) + ' mm', 'Sheets', k === 'CR' ? '7209' : '7208', 'KGS', k === 'CR' ? 68 : 62,
  { purchase_rate: String(k === 'CR' ? 64 : 58), reorder_level: '500', reorder_qty: '2000', inspection_required: 'yes' })));
[['Square pipe', [20, 25, 32, 40]], ['Round pipe', [19, 25, 32]], ['Angle', [25, 32, 40, 50]], ['Flat bar', [20, 25, 32]]].forEach(([n, sizes]) =>
  sizes.forEach(s => add(n + ' ' + s + ' mm', 'Pipes and sections', n === 'Angle' || n === 'Flat bar' ? '7216' : '7306', 'KGS', 66, { purchase_rate: '61', reorder_level: '300', reorder_qty: '1000', inspection_required: 'yes' })));
[['Bolt M6 x 20', 3], ['Bolt M8 x 25', 5], ['Bolt M10 x 30', 8], ['Nut M6', 1], ['Nut M8', 1.5], ['Nut M10', 2], ['Washer M6', 0.5], ['Washer M8', 0.7], ['Self-tapping screw 8 x 19', 0.8], ['Rivet 4 mm', 0.6]].forEach(([n, r]) =>
  add(n, 'Hardware and fasteners', '7318', 'NOS', r * 1.4, { purchase_rate: String(r), reorder_level: '2000', reorder_qty: '10000', unit2: 'BOX', unit2_factor: '100', buy_in: 'BOX' }));
[['Hinge 75 mm', 18], ['Handle chrome', 45], ['Lock 4-lever', 160], ['Lock cam', 85], ['Drawer channel 450 mm', 120], ['Rubber leg cap', 4], ['Castor wheel 50 mm', 65], ['Shelf clip', 2]].forEach(([n, r]) =>
  add(n, 'Hardware and fasteners', '8302', 'NOS', r * 1.35, { purchase_rate: String(r), reorder_level: '200', reorder_qty: '1000' }));
['Grey', 'Ivory', 'Black', 'Blue', 'Green'].forEach(c => add('Powder coat ' + c, 'Powder coatings', '3208', 'KGS', 420,
  { purchase_rate: '360', tracking: 'batch_expiry', shelf_life_days: '365', pick_rule: 'fefo', unit2: 'BOX', unit2_factor: '20', buy_in: 'BOX', reorder_level: '100', reorder_qty: '400', inspection_required: 'yes' }));
[['Carton 5-ply large', 'NOS', 95], ['Carton 5-ply small', 'NOS', 55], ['Stretch film roll', 'NOS', 380], ['Bubble wrap roll', 'NOS', 650], ['Corner guard', 'NOS', 6], ['Packing tape', 'NOS', 40]].forEach(([n, u, r]) =>
  add(n, 'Packing materials', n.startsWith('Carton') ? '4819' : '3923', u, r * 1.3, { purchase_rate: String(r), reorder_level: '50', reorder_qty: '200' }));
[['Welding wire 0.8 mm', 'KGS', 210], ['CO2 gas cylinder refill', 'NOS', 900], ['Grinding disc 4 in', 'NOS', 28], ['Cutting disc 14 in', 'NOS', 260], ['Degreaser', 'LTR', 140], ['Phosphating chemical', 'LTR', 175]].forEach(([n, u, r]) =>
  add(n, 'Shop consumables', n.includes('gas') ? '2811' : n.includes('disc') ? '6804' : n.includes('wire') ? '7229' : '3824', u, r * 1.25, { purchase_rate: String(r), reorder_level: '20', reorder_qty: '100' }));
// sub-assemblies and finished goods (sold; made here)
[['Rack shelf panel 900 mm', 'NOS', 420], ['Almirah door panel', 'NOS', 950], ['Drawer box 450 mm', 'NOS', 780]].forEach(([n, u, r]) => add(n, 'Sub-assemblies', '9403', u, r));
const goods = [
  ['Slotted angle rack 5-shelf', 'Storage racks', 6200], ['Slotted angle rack 6-shelf', 'Storage racks', 7100], ['Office rack 4-shelf', 'Storage racks', 5400],
  ['Heavy-duty pallet rack', 'Storage racks', 18500], ['Shoe rack 4-tier', 'Storage racks', 2400], ['Steel almirah 2-door', 'Cabinets and almirahs', 11800],
  ['Steel almirah 4-door', 'Cabinets and almirahs', 19500], ['Filing cabinet 4-drawer', 'Cabinets and almirahs', 14200], ['Locker 12-door', 'Cabinets and almirahs', 26500],
  ['Tool cabinet', 'Cabinets and almirahs', 16800], ['Steel cot single', 'Steel furniture', 7800], ['Office table steel top', 'Steel furniture', 9200]
];
goods.forEach(([n, c, r]) => add(n, c, '9403', 'NOS', r, { floor_price: String(Math.round(r * 0.88)), reorder_level: '5', reorder_qty: '10', warranty_months: '12' }));

/* ---------------------------------------------------------------- bills of material: [output, out qty, conversion cost, days, [[item, qty, waste %]]] */
const boms = [
  ['Rack shelf panel 900 mm', 10, 900, 1, [['CR sheet 0.8 mm', 42, 6], ['Powder coat Grey', 2.5, 0]]],
  ['Almirah door panel', 4, 800, 1, [['CR sheet 1.0 mm', 52, 5], ['Hinge 75 mm', 12, 0], ['Handle chrome', 4, 0]]],
  ['Drawer box 450 mm', 4, 600, 1, [['CR sheet 0.8 mm', 30, 5], ['Drawer channel 450 mm', 8, 0]]],
  ['Slotted angle rack 5-shelf', 1, 450, 2, [['Rack shelf panel 900 mm', 5, 0], ['Angle 32 mm', 16, 3], ['Bolt M8 x 25', 40, 2], ['Nut M8', 40, 2], ['Carton 5-ply large', 1, 0]]],
  ['Slotted angle rack 6-shelf', 1, 500, 2, [['Rack shelf panel 900 mm', 6, 0], ['Angle 32 mm', 18, 3], ['Bolt M8 x 25', 48, 2], ['Nut M8', 48, 2], ['Carton 5-ply large', 1, 0]]],
  ['Steel almirah 2-door', 1, 1600, 3, [['CR sheet 1.0 mm', 48, 5], ['Almirah door panel', 2, 0], ['Lock 4-lever', 1, 0], ['Powder coat Ivory', 1.5, 0], ['Carton 5-ply large', 1, 0], ['Stretch film roll', 0.1, 0]]],
  ['Steel almirah 4-door', 1, 2400, 3, [['CR sheet 1.0 mm', 70, 5], ['Almirah door panel', 4, 0], ['Lock 4-lever', 2, 0], ['Powder coat Ivory', 2.2, 0], ['Carton 5-ply large', 2, 0], ['Stretch film roll', 0.15, 0]]],
  ['Filing cabinet 4-drawer', 1, 1800, 3, [['CR sheet 1.0 mm', 38, 5], ['Drawer box 450 mm', 4, 0], ['Lock cam', 1, 0], ['Powder coat Grey', 1.4, 0], ['Carton 5-ply large', 1, 0]]]
];

/* ---------------------------------------------------------------- parties */
const KIND = [[/Coat|Paint|Chemical/, 'Chemicals'], [/Packag|Wrap/, 'Paper, printing and packaging'], [/Gases/, 'Gas distribution'], [/Carriers/, 'Transporter or fleet owner'],
  [/Engineering/, 'Architect or engineer'], [/Warehous|Logistics/, 'Warehousing'], [/School/, 'School'], [/Govt/, 'State government'], [/Infopark/, 'IT and software'],
  [/Steel|Iron|Pipes|Fasteners|Hardware|Abrasives/, null]];
const kindOf = (name, isVendor) => { const k = KIND.find(([re]) => re.test(name)); return k && k[1] ? k[1] : (isVendor ? 'Metals and metal products' : 'Wood and furniture'); };
const party = (name, type, city, pin, extra) => {
  const p = pan(name, type);
  return Object.assign({ name, party_type: type, business_category: kindOf(name, !!(extra && extra.vendor_category)), gstin: gstin(32, p), pan: p, mobile: mobile(name), address_line1: 'Building ' + (name.length * 7) + ', Main Road', city, state: '32', pin_code: pin }, extra || {});
};
const vendors = [
  ['Malabar Steel Traders', 'company', 'Kozhikode', '673001', 'goods_supplier'], ['Cochin Iron and Steel', 'company', 'Kochi', '682002', 'goods_supplier'],
  ['Periyar Pipes and Tubes', 'partnership', 'Aluva', '683101', 'goods_supplier'], ['Kerala Fasteners Co', 'proprietorship', 'Kalamassery', '683104', 'goods_supplier'],
  ['Travancore Hardware', 'proprietorship', 'Thrissur', '680001', 'goods_supplier'], ['Coastal Powder Coatings', 'company', 'Kochi', '682030', 'goods_supplier'],
  ['Spectrum Paints and Powders', 'partnership', 'Angamaly', '683572', 'goods_supplier'], ['Vembanad Packaging', 'proprietorship', 'Alappuzha', '688001', 'goods_supplier'],
  ['Green Wrap Films', 'company', 'Kochi', '682024', 'goods_supplier'], ['Kayal Industrial Gases', 'company', 'Kochi', '682501', 'goods_supplier'],
  ['Sahyadri Abrasives', 'proprietorship', 'Palakkad', '678001', 'goods_supplier'], ['Chakra Coaters (job work)', 'partnership', 'Kalamassery', '683104', 'job_worker'],
  ['Swift Road Carriers', 'proprietorship', 'Kochi', '682017', 'transporter'], ['Nila Engineering Services', 'proprietorship', 'Thrissur', '680005', 'service_provider'],
  ['Kerala Chemicals and Allied', 'company', 'Eloor', '683501', 'goods_supplier']
].map(([n, t, c, p, cat]) => party(n, t, c, p, { vendor_category: cat }));
const customers = [
  ['Lulu Office Systems', 'company', 'Kochi', '682024', 'dealer', 500000], ['Thrissur Furniture Mart', 'partnership', 'Thrissur', '680001', 'dealer', 300000],
  ['Calicut Storage Solutions', 'proprietorship', 'Kozhikode', '673004', 'dealer', 250000], ['Trivandrum Steel World', 'proprietorship', 'Thiruvananthapuram', '695001', 'retailer', 150000],
  ['Kottayam Home Needs', 'proprietorship', 'Kottayam', '686001', 'retailer', 100000], ['Kannur Office Point', 'proprietorship', 'Kannur', '670001', 'retailer', 100000],
  ['Palakkad Steel House', 'partnership', 'Palakkad', '678014', 'dealer', 200000], ['Kollam Furnishers', 'proprietorship', 'Kollam', '691001', 'retailer', 80000],
  ['Malappuram Traders', 'proprietorship', 'Malappuram', '676505', 'retailer', 80000], ['Ernakulam Warehousing', 'company', 'Kochi', '682030', 'manufacturer', 400000],
  ['Pathanamthitta Agencies', 'proprietorship', 'Pathanamthitta', '689645', 'retailer', 60000], ['Idukki Hill Stores', 'proprietorship', 'Thodupuzha', '685584', 'retailer', 50000],
  ['Wayanad Distributors', 'partnership', 'Kalpetta', '673121', 'distributor', 150000], ['Kasaragod Furniture Hub', 'proprietorship', 'Kasaragod', '671121', 'retailer', 60000],
  ['Alappuzha Office Mart', 'proprietorship', 'Alappuzha', '688011', 'retailer', 80000], ['St Marys School Kochi', 'trust_society', 'Kochi', '682011', 'institution', 0],
  ['Govt Polytechnic Kalamassery', 'government', 'Kalamassery', '683104', 'government', 0], ['Infopark Facilities', 'company', 'Kochi', '682042', 'institution', 300000],
  ['Kochi Logistics Park', 'company', 'Kochi', '682037', 'manufacturer', 350000], ['Muvattupuzha Steel Centre', 'proprietorship', 'Muvattupuzha', '686661', 'retailer', 70000],
  ['Perumbavoor Furniture Gallery', 'partnership', 'Perumbavoor', '683542', 'dealer', 200000], ['Chalakudy Home Store', 'proprietorship', 'Chalakudy', '680307', 'retailer', 50000],
  ['Guruvayur Traders', 'proprietorship', 'Guruvayur', '680101', 'retailer', 40000], ['Changanassery Agencies', 'proprietorship', 'Changanassery', '686101', 'retailer', 60000],
  ['Kodungallur Office World', 'proprietorship', 'Kodungallur', '680664', 'retailer', 50000]
].map(([n, t, c, p, seg, lim]) => party(n, t, c, p, { segment: seg, credit_limit: String(lim), payment_terms: lim ? '30 days' : '' }));

module.exports = { people, login, categories, items, boms, vendors, customers, slug };
