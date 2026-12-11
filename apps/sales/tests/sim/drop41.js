// Drop 4.1: the review — international parties, several phones and emails, vendors, business types,
// Super admin naming, hidden DigiTrans account, modules switched by DigiTrans only, logo, option labels, exports.
const { check, signInAs, addUser, cat, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 400)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const exec = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const smgr = addUser(dt, 'Ravi Sales Manager', 'rsm@demo.in', ['SALES_MGR']);
const store = addUser(dt, 'Mini Purchase', 'mini@demo.in', ['STORE_MGR']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);

// ---- Super admin naming, DigiTrans account hidden
let u = ok(api('users.list', {}, sup), 'users');
check('client sees "Super admin", not "Client Super admin"', u.roles.some(r => r.code === 'CLIENT_SUPER' && r.name === 'Super admin') && !u.roles.some(r => /client/i.test(r.name)), u.roles.map(r => r.name));
check('client sees no DigiTrans role and no DigiTrans user', !u.roles.some(r => r.code === 'DT_SUPER') && !u.users.some(x => x.login === 'digitrans.admin'), u.users.map(x => x.login));
let log = ok(api('editlog.list', {}, owner), 'log');
const dtRows = log.filter(r => r.system);
check('edit log shows DigiTrans changes as "System", never by name', dtRows.length > 0 && !log.some(r => /digitrans/i.test(r.who)), log.slice(0, 3));
check('DigiTrans still sees its own name', ok(api('editlog.list', {}, dt), 'l').some(r => /DigiTrans/.test(r.who)));

// ---- modules: DigiTrans only
// Sales app: every module starts on and EXIM (foreign currency) is not in the app, so the client tries to switch POS off
// (through the server as it is, not lib.js's switch helper), DigiTrans switches POS off, the client no longer sees it, and on again.
for (const [who, tok] of [['Super admin', sup], ['Owner', owner]]) {
  const r = apiRaw('modules.switch', { code: 'POS', on: false }, tok);
  check(who + ' cannot switch a module', !r.ok && r.errors[0].code === 'no_access', r);
}
var m0 = ok(apiRaw('modules.switch', { code: 'POS', on: false }, dt), 'dt switch off');
let m = ok(api('modules.list', {}, owner), 'ml');
check('client sees only modules that are on, without switches', m.modules.every(x => x.on) && m.canSwitch === false && !m.modules.some(x => x.code === 'POS'), m.modules.length);
m = ok(apiRaw('modules.switch', { code: 'POS', on: true }, dt), 'dt switch');
check('DigiTrans switches a bought module on (POS)', m.modules.find(x => x.code === 'POS').on && m.canSwitch, [m.modules.find(x => x.code === 'POS'), m.canSwitch]);
check('no lock action any more', api('modules.lock', { code: 'POS', locked: true }, dt).errors[0].code === 'unknown');

// ---- parties: international, several phones and emails
const L = ok(api('parties.get', {}, exec), 'lookups');
check('242 countries, India first, with dialling codes', L.countries.length === 242 && L.countries[0].code === 'IN' && L.countries.find(c => c.code === 'AE').dial === '971', L.countries.slice(0, 2));
check('kinds of business are many and grouped', L.categories.length > 100 && new Set(L.categories.map(c => c.group)).size >= 12, L.categories.length);
check('"buys from us as" has 12 choices', L.segments.length === 12 && L.segments.includes('overseas_buyer'), L.segments);
check('sales can add customers, not vendors', L.can.customer && !L.can.vendor);
const uaeCat = cat('Importer');
let body = party({ name: 'Gulf Spice Trading LLC', country: 'AE', city: 'Dubai', region: 'Dubai', pin: '', line1: 'Al Ras, Deira', cat: uaeCat, segment: 'overseas_buyer', party_type: 'company',
  points: [
    { channel: 'mobile', country_code: 'AE', value: '050 123 4567', label: 'office', has_whatsapp: true },
    { channel: 'landline', country_code: 'AE', value: '04 234 5678', label: 'accounts' },
    { channel: 'mobile', country_code: 'IN', value: '+91 98470 55555', label: 'sales' },
    { channel: 'email', value: 'Orders@GulfSpice.ae', label: 'purchase' },
    { channel: 'email', value: 'accounts@gulfspice.ae', label: 'accounts' }],
  contact: { name: 'Ahmed Rahman', designation: 'Purchase manager', mobile: { country_code: 'AE', value: '55 765 4321' }, email: { value: 'ahmed@gulfspice.ae' } } });
let r = api('parties.save', { ...body, points: [{ channel: 'mobile', country_code: 'AE', value: '1234', label: 'office' }] }, exec);
check('UAE number with too few digits refused, with the rule', !r.ok && /8–9 digits after \+971/.test(r.errors[0].message), r);
r = api('parties.save', { ...body, address: { ...body.address, country_code: 'XX' } }, exec);
check('unknown country refused', !r.ok && r.errors.some(e => e.field === 'country_code'), r);
let gulf = ok(api('parties.save', body, exec), 'gulf').party;
check('foreign customer: no GST state, region kept, GST registration "overseas"', gulf.address.country_code === 'AE' && gulf.address.state_code === '' && gulf.address.region === 'Dubai' && gulf.gst_registration === 'overseas', gulf.address);
check('five phones and emails kept, numbers in national form', gulf.points.length === 5 && gulf.points.find(p => p.label === 'office').value === '501234567', gulf.points.map(p => p.value));
check('trunk 0 dropped and +971 prefix applied', gulf.points.find(p => p.channel === 'landline').e164 === '+97142345678', gulf.points.find(p => p.channel === 'landline'));
check('typed +91 number recognised as Indian', gulf.points.find(p => p.label === 'sales').e164 === '+919847055555');
check('emails stored in lower case', gulf.points.some(p => p.value === 'orders@gulfspice.ae'));
check('first phone and first email became the main ones', gulf.phone === '+971501234567' && gulf.email === 'orders@gulfspice.ae' && gulf.points.filter(p => p.is_primary).length === 2, [gulf.phone, gulf.email]);
check('WhatsApp flag kept on the mobile', gulf.points.find(p => p.label === 'office').has_whatsapp === true);
check('contact person with an international mobile and an email', gulf.contact.name === 'Ahmed Rahman' && gulf.contact.mobile.e164 === '+971557654321' && gulf.contact.email.value === 'ahmed@gulfspice.ae', gulf.contact);
check('kind of business saved', gulf.business_category_id === uaeCat);

r = api('parties.save', party({ name: 'Another Gulf Co', country: 'AE', city: 'Sharjah', cat: uaeCat, points: [{ channel: 'email', value: 'ACCOUNTS@gulfspice.ae', label: 'office' }] }), exec);
check('duplicate found through a second email address', r.ok && r.data.duplicates && r.data.duplicates[0].why === 'email', r);
r = api('parties.save', party({ name: 'Another Gulf Co', country: 'AE', city: 'Sharjah', cat: uaeCat, points: [{ channel: 'mobile', country_code: 'AE', value: '+971 4 234 5678', label: 'office' }] }), exec);
check('duplicate found through a landline typed with +971', r.ok && r.data.duplicates && r.data.duplicates[0].why === 'phone', r);

// change the main phone, drop one, add one
r = editParty(exec, gulf.id, b => {
  b.points = b.points.filter(p => p.label !== 'sales');
  b.points.forEach(p => { if (p.channel !== 'email') p.is_primary = p.channel === 'landline'; });
  b.points.push({ channel: 'mobile', country_code: 'SA', value: '512345678', label: 'dispatch' });
});
gulf = ok(r, 'edit').party;
check('edit: main phone moved, one removed, a Saudi number added', gulf.phone === '+97142345678' && gulf.points.length === 5 && gulf.points.some(p => p.e164 === '+966512345678') && !gulf.points.some(p => p.label === 'sales'), gulf.points.map(p => p.e164 || p.value));

// Indian address rules still apply
r = api('parties.save', party({ name: 'Kerala Agencies', phone: '9847000111', pin: '6820' }), exec);
check('India: 6-digit PIN needed', !r.ok && r.errors.some(e => e.field === 'pin_code'), r);
r = api('parties.save', party({ name: 'Kerala Agencies', phone: '9847000111', state: '' }), exec);
check('India: GST state needed', !r.ok && r.errors.some(e => e.field === 'state_code'), r);
r = api('parties.save', party({ name: 'Kerala Agencies', phone: '4842345678', points: [{ channel: 'landline', country_code: 'IN', value: '0484 234 5678', label: 'office' }] }), exec);
check('India: landline with STD code accepted', r.ok && r.data.party.phone === '+914842345678', r);
r = api('parties.save', { ...party({ name: 'No Business Type', phone: '9847000222' }), business_category_id: '' }, exec);
check('kind of business is required', !r.ok && r.errors.some(e => e.field === 'business_category_id'), r);
r = api('parties.save', { ...party({ name: 'No Role', phone: '9847000333' }), isCustomer: false, isVendor: false }, exec);
check('customer, vendor or both must be ticked', !r.ok && r.errors.some(e => e.field === 'roles' && e.message === 'msg.pick_role'), r);

// ---- vendors on the same party master
r = api('parties.save', party({ name: 'Malabar Packaging', phone: '9847111222', customer: false, vendor: true, cat: cat('Paper, printing and packaging') }), exec);
check('sales executive cannot register a vendor', !r.ok && r.errors.some(e => e.field === 'roles'), r);
const pack = ok(api('parties.save', party({ name: 'Malabar Packaging', phone: '9847111222', customer: false, vendor: true, cat: cat('Paper, printing and packaging'),
  vendorFields: { vendor_category: 'goods_supplier' } }), store), 'vendor').party;
check('purchase registers a vendor-only party', pack.vendor && !pack.customer && pack.vendor.vendor_category === 'goods_supplier');
const vrow = Store.get('mdm.vendor', pack.vendor.id);
check('vendor posts to the payables control ledger', Store.get('mdm.ledger', vrow.payable_ledger_id).ledger_type === 'payable_control');
r = editParty(store, pack.id, b => { b.vendor.tds_section = '194C'; });
check('purchase cannot set TDS (Accounts field)', r.ok && !r.data.party.vendor.tds_section, r);
const t30 = L.terms.find(t => t.name === '30 days').id;
r = editParty(accMgr, pack.id, b => { b.vendor.tds_section = '194C'; b.vendor.payment_term_id = t30; });
check('Accounts sets vendor TDS section and payment days', r.ok && r.data.party.vendor.tds_section === '194C' && r.data.party.vendor.payment_term_id === t30, r);
r = editParty(smgr, pack.id, b => { b.isCustomer = true; b.customer = { segment: 'manufacturer' }; });
check('the same party becomes a customer too (both roles)', r.ok && r.data.party.customer && r.data.party.vendor, r);
let lst = ok(api('parties.list', { role: 'vendor' }, store), 'vl');
check('list filter: vendors', lst.length === 1 && lst[0].isVendor && lst[0].isCustomer, lst);
lst = ok(api('parties.list', { role: 'customer', q: 'dubai' }, exec), 'cl');
check('list shows the country for foreign parties', lst.length === 1 && lst[0].country === 'United Arab Emirates' && lst[0].phone === '+97142345678', lst);

// ---- option labels: every stored choice has a sentence-case label in three languages
const texts = {}; Store.all('cfg.ui_text').forEach(t => { texts[t.key] = t; });
const need = [...new Set([].concat(L.partyTypes, L.msme, L.segments, L.customerStatus, L.creditStatus, L.vendorCategories, L.vendorStatus, L.labels, ['mobile', 'landline', 'email', 'goods', 'service', 'active', 'disabled'],
  Config.table('mdm.company').cols.find(c => c.n === 'constitution').ch.split(',')))];
const missing = need.filter(v => !texts['opt.' + v] || !texts['opt.' + v].hi || !texts['opt.' + v].ml);
check('every choice shown on screen has a label in English, Hindi and Malayalam', missing.length === 0, missing);
check('labels are in sentence case', need.every(v => /^[A-Z0-9]/.test(texts['opt.' + v].en) && !/_/.test(texts['opt.' + v].en)), need.map(v => texts['opt.' + v].en).slice(0, 8));

// ---- logo
const png = 'data:image/png;base64,' + Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex').toString('base64');
r = api('company.logo', { dataUrl: png }, exec);
check('only company editors upload the logo', !r.ok && r.errors[0].code === 'no_access');
r = api('company.logo', { dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }, sup);
check('only PNG or JPG accepted', !r.ok && r.errors[0].field === 'logo', r);
r = api('company.logo', { dataUrl: png }, sup);
check('logo before the company details are complete: a clear message', !r.ok && /Complete and save the company details first \(missing: pan\)/.test(r.errors[0].message), r);
const co0 = ok(api('company.get', {}, sup), 'co');
ok(api('company.save', { version: co0.version, pan: 'ABCDE1234F' }, sup), 'pan');
r = ok(api('company.logo', { dataUrl: png }, sup), 'logo');
check('logo saved and returned', r.logo === png);
check('every user gets the logo with their screen data', ok(api('me', {}, exec), 'me').logo === png);
check('sign-in screen gets name and logo without signing in', (x => x.ok && x.data.logo === png && x.data.name)(api('brand', {})));
check('the logo is a file in the documents folder, its id on the company', !!Store.all('mdm.company')[0].logo_drive_file);
r = ok(api('company.logo', { remove: true }, sup), 'rm');
check('logo removed', r.logo === '' && ok(api('me', {}, exec), 'me').logo === '');

// ---- exports: place of supply 96, IGST or LUT
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
let it = ok(api('items.save', { name: 'Black pepper 500 g', hsn_sac: '0904', tax_code_id: g18, base_uom: 'NOS', rate: 400 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
ok(api('items.opening', { id: it.id, qty: 100, unit_cost: 250 }, dt), 'open');
const gulfC = ok(api('parties.get', { id: gulf.id }, exec), 'g').party.customer;
ok(editParty(accMgr, gulf.id, b => { b.customer.credit_limit = 500000; }), 'credit');
let o = ok(api('orders.save', { customerId: gulfC.id, lines: [{ item_id: it.id, qty: 10 }], confirm: true }, exec), 'order').order;
check('export order: IGST while there is no LUT', o.tax === 720 && o.status === 'confirmed', o);
const ofLut = ok(api('company.get', {}, sup), 'co');
check('LUT choice shown on the Company page (default: no)', ofLut.export_under_lut === 'no');
ok(api('company.save', { version: ofLut.version, export_under_lut: 'yes' }, sup), 'lut on');
let o2 = ok(api('orders.save', { customerId: gulfC.id, lines: [{ item_id: it.id, qty: 5 }], confirm: true }, exec), 'order2').order;
check('with LUT on: export order without IGST', o2.tax === 0 && o2.total === 2000, o2);
ok(api('deliveries.create', { orderId: o2.id, lines: o2.lines.map(l => ({ soLineId: l.id, qty: l.qty })) }, store), 'deliver');
const inv = ok(api('invoices.create', { orderId: o2.id }, exec), 'inv');
check('export invoice: type export, place of supply 96, LUT flag, no tax', inv.type === 'export' && inv.pos === '96' && inv.posName === 'Foreign country' && inv.lut === true && inv.tax === 0 && inv.total === 2000, inv);
check('export invoice shows the buyer\'s region and country', /Dubai, United Arab Emirates/.test(inv.buyer.state), inv.buyer);

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
