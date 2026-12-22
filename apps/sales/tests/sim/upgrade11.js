// The live dtsales runs the code of commit b60b2ee with dictionary sales-1.0 (tests/sim/legacy/s-b60b2ee/src, its server files as they
// were, without the Help data). This proves that such a system, with data in it, upgrades to this code (sales-1.1: the parity fixes,
// Drops 24.5, 25 and 25.1) with setupAll: the dashboard tables and their seeds arrive, the Lang 9 captions come with Hindi and Malayalam
// (they need the version raised: setupAll copies the dictionary only when its version changes), the retired Home switch is hidden,
// a second run changes nothing, no row is lost, and the work goes on: people sign in, the Sales dashboard shows the sale made before
// the upgrade, a new sale is billed and the books and the edit-log chain stay whole.
const path = require('path');
process.env.DT_UPGRADE_FROM = path.join(__dirname, 'legacy/s-b60b2ee/src');
const before = {};
global.__UPGRADE_HOOK = function () {   // with the older code loaded: users, an item in stock, a customer, a sale billed
  const ok = (r, w) => { if (!r.ok) throw new Error('old ' + w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
  const sign = (login, first, pin) => { const r = ok(api('auth.signIn', { login, secret: first }), 'in ' + login); if (r.mustChange) api('auth.changeSecret', { secret: pin, confirm: pin }, r.token); return r.token; };
  ['parties.require_documents', 'parties.strict_ids', 'parties.verify_checklist', 'parties.read_documents'].forEach(k => { const s1 = Store.find('cfg.settings', x => x.key === k)[0]; if (s1) Store.apply('cfg.settings', [], [{ id: s1.id, row: Object.assign({}, s1, { value: 'no' }) }]); });   // as lib.js does for the tests
  const dt = sign('digitrans.admin', '246810', '730519'), tok = {};
  [['acc', 'Meera', 'ACC_MGR', '471811'], ['acct', 'Biju', 'ACCOUNTANT', '582811'], ['store', 'Kumar', 'STORE_MGR', '815811'], ['exec', 'Asha', 'SALES_MGR', '693811']].forEach(([k, name, role, pin]) => {
    const u = ok(api('users.save', { name, login: k + 'up11@demo.in', roles: [role] }, dt), 'u'); tok[k] = sign(k + 'up11@demo.in', u.tempPin, pin);
  });
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
  ok(api('items.verifyTax', { id: rope.id, version: rope.version }, tok.acct), 'v');
  ok(api('items.opening', { id: rope.id, qty: 1000, unit_cost: 40 }, tok.store), 'o');
  const cat = Store.all('mdm.business_category')[0].id;
  const c = ok(api('parties.save', { name: 'Sharma Traders', party_type: 'proprietorship', business_category_id: cat, isCustomer: true, isVendor: false,
    address: { country_code: 'IN', address_line1: 'MG Road 12', city: 'Kochi', state_code: '32', pin_code: '682016' },
    points: [{ channel: 'mobile', country_code: 'IN', value: '9847011811', label: 'office', is_primary: true }], customer: { segment: 'wholesaler' }, vendor: {} }, tok.exec), 'c').party;
  const x = ok(api('parties.get', { id: c.id, noLookups: true }, tok.acc), 'g').party;
  ok(api('parties.save', { id: x.id, version: x.version, name: x.name, legal_name: x.legal_name, party_type: x.party_type, business_category_id: x.business_category_id, gstin: x.gstin, pan: x.pan,
    address: x.address, points: x.points, contact: x.contact, customer: Object.assign(x.customer || {}, { credit_limit: 900000, credit_status: 'open' }), vendor: {}, isCustomer: true, isVendor: false }, tok.acc), 'credit');
  const custId = Store.find('mdm.customer', y => y.party_id === c.id)[0].id;
  const so = ok(api('orders.save', { customerId: custId, lines: [{ item_id: rope.id, qty: 10 }], confirm: true }, tok.exec), 'so').order;
  ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty: 10 }] }, tok.store), 'd');
  const inv = ok(api('invoices.create', { orderId: so.id }, dt), 'inv');
  Object.assign(before, { rope: rope.id, cust: c.id, invoices: Store.all('sales.invoice').length, journals: Store.all('fin.journal_entry').length,
    parties: Store.all('mdm.party').length, users: Store.all('mdm.user').length, audit: Store.all('wf.audit_log').length,
    version: PropertiesService.getScriptProperties().getProperty('DD_VERSION'), invNo: (inv.invoice || inv).invoice_no,
    homeGrouping: Store.find('cfg.settings', x => x.key === 'home.grouping').length });
};
const { check, signInAs, party, done, G } = require('./lib.js');   // loads the older code, the hook, this code, and setupAll on top
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const prop = k => PropertiesService.getScriptProperties().getProperty(k);
const snap = () => JSON.stringify(Object.keys(G.files).sort().map(id => [G.files[id].name, (G.files[id].ss ? G.files[id].ss.sheets : []).map(s => [s.name, s.data])]));
const fresh = () => { Object.assign(Config, { _ss: {}, _dd: null, _files: null }); Store._memo = {}; Store._known = {}; if (Store._tails) Store._tails = {}; Auth._idx = null; };

check('the older code was sales-1.0 and made its sale', before.version === 'sales-1.0' && before.invoices === 1, before);
check('the older install seeded home.grouping (now retired)', before.homeGrouping === 1, before.homeGrouping);
check('the upgrade raised the dictionary to ' + DT.DD_VERSION, prop('DD_VERSION') === DT.DD_VERSION && /^sales-1\.([1-9]|\d\d)$/.test(DT.DD_VERSION), prop('DD_VERSION'));

// ---- a second setupAll changes nothing
fresh();
const s1 = snap(); const log2 = setupAll();
check('setupAll again: an empty log', Array.isArray(log2) && log2.length === 0, log2);
check('setupAll again: no row, no tab, no file changes', snap() === s1);

// ---- no row lost
fresh();
check('no invoice, journal, party or user lost', Store.all('sales.invoice').length === before.invoices && Store.all('fin.journal_entry').length >= before.journals &&
  Store.all('mdm.party').length === before.parties && Store.all('mdm.user').length === before.users, [Store.all('sales.invoice').length, Store.all('mdm.party').length, Store.all('mdm.user').length]);
check('the edit log kept every row', Store.all('wf.audit_log').length >= before.audit);

// ---- the new tables, seeds and captions
check('tables mdm.user_widget and cfg.dashboard_widget exist with their tabs', Config.has('mdm.user_widget') && Config.has('cfg.dashboard_widget') &&
  !!Config.ssFor('mdm.user_widget').getSheetByName('user_widget') && !!Config.ssFor('cfg.dashboard_widget').getSheetByName('dashboard_widget'));
const seeded = Store.all('cfg.dashboard_widget');
check('a dashboard default row per widget (' + DASH_WIDGETS_.length + ')', DASH_WIDGETS_.every(w => seeded.some(r => r.widget_id === w.id)) && seeded.length === DASH_WIDGETS_.length, seeded.map(r => r.widget_id));
const cfgId = Object.keys(G.files).find(id => G.files[id].name === 'sales_config'), uiTab = G.files[cfgId].ss.sheets.find(s => s.name === 'dd_ui_text') || G.files[cfgId].ss.sheets.find(s => s.name === 'ui_text');
const uiRow = key => { const h = uiTab.data[0]; return uiTab.data.slice(1).map(r => Object.fromEntries(h.map((c, i) => [c, r[i]]))).find(r => (r.key || r.text_key) === key); };
['app.name_on_bills', 'dash.arrange', 'dash.work_in'].forEach(k => { const r = uiRow(k); check('caption ' + k + ' arrived in the config with Hindi and Malayalam', !!r && /[ऀ-ॿ]/.test(JSON.stringify(r)) && /[ഀ-ൿ]/.test(JSON.stringify(r)), r); });
const bh = uiBundleFor_('hi'), bm = uiBundleFor_('ml'), tx = b => (b.text || (b.b && b.b.text) || {});
check('the page gets the new captions in Hindi and Malayalam (dash.arrange, app.name_on_bills), not English left over from a cached bundle', ['dash.arrange', 'app.name_on_bills'].every(k => /[\u0900-\u097F]/.test(tx(bh)[k] || '') && /[\u0D00-\u0D7F]/.test(tx(bm)[k] || '')), [tx(bh)['dash.arrange'], tx(bm)['app.name_on_bills'], Object.keys(bh)]);

// ---- the work goes on with the people made before the upgrade
const tok = { exec: signInAs('execup11@demo.in', '693811'), store: signInAs('storeup11@demo.in', '815811'), acc: signInAs('accup11@demo.in', '471811'), sup: signInAs('digitrans.admin', '730519') };
const me = ok(api('me', {}, tok.exec), 'me exec');
check('Home is departments: the sales manager has the Sales department and no dashboard tile', me.layout === 'grouped' && me.dashDepts.includes('sales') && !me.tiles.some(t => /^dash_|^stores_dash$/.test(t.a)), [me.layout, me.dashDepts]);
const sets = ok(api('settings.list', {}, tok.sup), 'settings');
check('home.grouping stays in the settings tab but is no longer on the Settings page', Store.find('cfg.settings', x => x.key === 'home.grouping').length === 1 && !JSON.stringify(sets).includes('home.grouping'));
const g = ok(api('dash.get', { dept: 'sales' }, tok.exec), 'dash');
check('the Sales dashboard counts the sale made before the upgrade (₹1,000 this month)', g.data.sales_month && g.data.sales_month.value === 1000, g.data.sales_month);
const so = ok(api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === before.cust)[0].id, lines: [{ item_id: before.rope, qty: 5 }], confirm: true }, tok.exec), 'so').order;
ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty: 5 }] }, tok.store), 'd');
ok(api('invoices.create', { orderId: so.id }, tok.sup), 'inv');
check('a new sale is billed after the upgrade and the dashboard shows both (₹1,500)', ok(api('dash.get', { dept: 'sales' }, tok.exec), 'dash2').data.sales_month.value === 1500);
const arr = api('dash.arrange', { dept: 'sales', items: [{ id: 'sales_month', shown: false }] }, tok.exec);
check('the sales manager arranges the dashboard (a row in mdm.user_widget)', arr.ok && Store.all('mdm.user_widget').length === 1, arr);
const integ = dtIntegrityCheck_(Jobs.sysUser(), true);   // whole edit-log chain, across the upgrade
check('integrity after the upgrade: books, stock and the edit-log chain whole', integ.issues === 0, integ);
done();
