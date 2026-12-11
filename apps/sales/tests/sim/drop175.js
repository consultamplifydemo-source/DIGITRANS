// Drop 17.5: one Verify tile by right, item tax notices, employee names and probation in days, payment terms Accounts adds. Runs Drop 8 first.
// Sales app: Drop 8 (HR) is not run and the employee names, probation, HR's Verify headings (bank details, tax declarations) are removed:
// they are HR, not in the Sales app.
const { check, addUser, done } = require('./lib.js');
console.log('--- Drop 17.5: Verify, names, probation, payment terms');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const errOf = r => (r.errors || []).map(e => (e.field || '') + ': ' + e.message).join(' | ');
const u0 = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
Store.apply('mdm.user', [], [{ id: u0.id, row: Object.assign({}, u0, { pin_hash: dtHashSecret_('111222', u0.pin_salt || 's'), pin_salt: u0.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
Store._memo = {}; const dt = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }), 'dt').token;
const acc = addUser(dt, 'Bindu Accounts', 'bindu175@demo.in', ['ACC_MGR']);
const store = addUser(dt, 'Sabu Stores', 'sabu175@demo.in', ['STORE_MGR']), sales = addUser(dt, 'Nisha Sales', 'nisha175@demo.in', ['SALES_EXEC']);
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a || x.action || x.id || x);
const uid = t => Auth.user(t).id;

// ---- payment terms
const terms = () => Store.find('mdm.payment_term', t => !t.deleted_at).map(t => Number(t.days)).sort((a, b) => a - b);
check('60, 90 and 120 days are there besides the first four', JSON.stringify(terms()) === JSON.stringify([0, 15, 30, 45, 60, 90, 120]), terms());
let r = api('terms.add', { days: 75 }, acc);
check('Accounts adds a term of its own days', r.ok && r.data.name === '75 days' && terms().indexOf(75) >= 0, r);
check('…and gets the list back to pick it', r.ok && r.data.terms.some(t => t.name === '75 days'));
r = api('terms.add', { days: 75 }, acc);
check('the same days again is not added twice', r.ok && r.data.existed && terms().filter(d => d === 75).length === 1);
check('days are whole, 0 to 365', !api('terms.add', { days: 400 }, acc).ok && !api('terms.add', { days: 7.5 }, acc).ok);
check('a sales executive cannot add terms', !api('terms.add', { days: 50 }, sales).ok);
check('the party form tells who may add a term', ok(api('parties.get', {}, acc), 'pg').can.term === true && ok(api('parties.get', {}, sales), 'ps').can.term === false);

// ---- one Verify tile, by right
check('Accounts sees the Verify tile; a sales executive does not', tiles(acc).indexOf('verify_parties') >= 0 && tiles(sales).indexOf('verify_parties') < 0);   // Sales app: HR's tile check removed (HR)
check('the tile is called Verify', Store.find('cfg.ui_action', x => x.action === 'verify_parties').some(x => x.caption_en === 'Verify' || x.caption === 'Verify' || x.label_en === 'Verify'), Store.find('cfg.ui_action', x => JSON.stringify(x).indexOf('verify_parties') >= 0));
let va = ok(api('verify.list', {}, acc), 'va');
check('Accounts gets parties, item tax and HSN rates', !!va.parties && Array.isArray(va.items) && Array.isArray(va.hsn));
// Sales app: HR's headings (bank details, tax declarations) removed: HR.
check('a sales executive cannot open it', !api('verify.list', {}, sales).ok);

// ---- item tax: a notice, the list, checked and recorded
const g18 = Store.find('mdm.tax_code', t => t.kind === 'gst' && Number(t.gst_rate) === 18 && !t.valid_to)[0].id;
const item = ok(api('items.save', { name: 'Cotton waste', hsn_sac: '5202', tax_code_id: g18, base_uom: 'KGS', rate: 40 }, store), 'item').item;
check('a new item\'s tax waits for Accounts', Store.get('mdm.item', item.id).tax_status === 'proposed');
check('those who check item tax are told', Store.find('wf.notification', n => n.recipient_id === uid(acc) && /New item, tax to check: Cotton waste \(by Sabu Stores\)/.test(n.body) && /verify_parties\|mdm.item\|/.test(n.link)).length === 1);
check('…not the person who added it', !Store.find('wf.notification', n => n.recipient_id === uid(store) && /tax to check/.test(n.body)).length);
va = ok(api('verify.list', {}, acc), 'va2');
const vi = va.items.find(x => x.id === item.id);
check('it is listed under Item tax rates with its HSN and rate', vi && vi.hsn === '5202' && vi.gst === 18 && vi.by === 'Sabu Stores' && !vi.mine, vi);
check('its HSN code waits under GST rates too', va.hsn.some(h => h.code === '5202' && h.items === 1));
r = api('items.verifyTax', { id: item.id, version: vi.version }, store);
check('the person who added it cannot check its tax', !r.ok);
ok(api('items.verifyTax', { id: item.id, version: vi.version }, acc), 'vt');
const it2 = Store.get('mdm.item', item.id);
check('the check is recorded against the person who checked, with the date', it2.tax_status === 'verified' && it2.tax_verified_by === uid(acc) && !!it2.tax_verified_on);
check('…and in the edit log', Store.find('wf.audit_log', a => a.record_id === item.id && a.user_id === uid(acc)).length >= 1);
va = ok(api('verify.list', {}, acc), 'va3');
check('it leaves the list, and its code is settled', !va.items.some(x => x.id === item.id) && !va.hsn.some(h => h.code === '5202'));

// ---- employee names and probation in days: removed (HR, not in the Sales app).

// ---- the caption on a fresh install. Sales app: the full system's check that setupAll renames the caption of a live system set up
// before 17.5 (upgrade step 58) is removed: the app's Seed.gs is for fresh installs only and has no upgrade steps from older systems.
const capRow = () => Store.find('cfg.ui_action', x => x.action === 'verify_parties')[0], txtRow = () => Store.find('cfg.ui_text', x => x.key === 'page.verify_parties')[0];
check('the tile caption is Verify in all three languages', capRow().caption_en === 'Verify' && capRow().caption_hi === 'सत्यापन' && capRow().caption_ml === 'പരിശോധന', capRow());
check('…and the page title', txtRow().en === 'Verify' && txtRow().hi === 'सत्यापन' && txtRow().ml === 'പരിശോധന', txtRow());
check('Home shows Verify', uiBundle_('en').icons.verify_parties.caption === 'Verify' && uiBundle_('ml').icons.verify_parties.caption === 'പരിശോധന');
const v1 = capRow().version; setupAll(); Store.forget('cfg.ui_action');
check('a second setupAll changes nothing', capRow().version === v1);
done();
