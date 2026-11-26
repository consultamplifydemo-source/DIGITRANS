// Drop 17.5: one Verify tile by right, item tax notices, employee names and probation in days, payment terms Accounts adds. Runs Drop 8 first.
require('./drop8.js');
const { check, addUser, done } = require('./lib.js');
console.log('--- Drop 17.5: Verify, names, probation, payment terms');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const errOf = r => (r.errors || []).map(e => (e.field || '') + ': ' + e.message).join(' | ');
const u0 = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
Store.apply('mdm.user', [], [{ id: u0.id, row: Object.assign({}, u0, { pin_hash: dtHashSecret_('111222', u0.pin_salt || 's'), pin_salt: u0.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
Store._memo = {}; const dt = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }), 'dt').token;
const acc = addUser(dt, 'Bindu Accounts', 'bindu175@demo.in', ['ACC_MGR']), hr = addUser(dt, 'Hari HR', 'hari175@demo.in', ['HR_MGR']);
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
check('Accounts and HR see the Verify tile; a sales executive does not', tiles(acc).indexOf('verify_parties') >= 0 && tiles(hr).indexOf('verify_parties') >= 0 && tiles(sales).indexOf('verify_parties') < 0);
check('the tile is called Verify', Store.find('cfg.ui_action', x => x.action === 'verify_parties').some(x => x.caption_en === 'Verify' || x.caption === 'Verify' || x.label_en === 'Verify'), Store.find('cfg.ui_action', x => JSON.stringify(x).indexOf('verify_parties') >= 0));
let va = ok(api('verify.list', {}, acc), 'va'), vh = ok(api('verify.list', {}, hr), 'vh');
check('Accounts gets parties, item tax and HSN rates', !!va.parties && Array.isArray(va.items) && Array.isArray(va.hsn));
check('HR gets bank details and tax declarations, not parties or items', Array.isArray(vh.banks) && Array.isArray(vh.tax) && !vh.parties && !vh.items);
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

// ---- employee names
const emp0 = Store.find('mdm.employee', e => e.status !== 'exited' && e.first_name === 'George')[0];
const body = (e, extra) => { const g = ok(api('employees.get', { id: e.id }, hr), 'eg').employee; return Object.assign({ id: g.id, version: g.version, first: g.first, middle: g.middle, last: g.last, otherNames: g.otherNames, type: g.type, joined: g.joined, noticeDays: g.noticeDays, phone: g.phone, workEmail: g.workEmail }, extra); };
r = api('employees.save', body(emp0, { middle: 'Kumar', otherNames: 'Sunny' }), hr);
check('an employee takes a middle name and other names', r.ok && Store.get('mdm.employee', emp0.id).middle_name === 'Kumar' && Store.get('mdm.employee', emp0.id).other_names === 'Sunny', r);
check('the full name is first, middle, last', Store.get('mdm.employee', emp0.id).display_name === ['George', 'Kumar', emp0.last_name].filter(Boolean).join(' '), Store.get('mdm.employee', emp0.id).display_name);
check('search finds the other name', ok(api('employees.list', { q: 'sunny' }, hr), 'el').rows.some(x => x.id === emp0.id));
const g = ok(api('employees.get', { id: emp0.id }, hr), 'g2').employee;
check('the form gets both back', g.middle === 'Kumar' && g.otherNames === 'Sunny');

// ---- probation in days
r = api('employees.save', body(emp0, { probationDays: 90 }), hr);
const e1 = Store.get('mdm.employee', emp0.id), join = dtYmd_(e1.join_date);
check('probation is entered in days', r.ok && Number(e1.probation_days) === 90, r);
check('…and its end worked out: joining date + 89 days', dtYmd_(e1.probation_end_date) === dtYmdAdd_(join, 89), [join, dtYmd_(e1.probation_end_date)]);
check('the form gets the days and the end', ok(api('employees.get', { id: emp0.id }, hr), 'g3').employee.probationDays === 90);
check('days must be whole, 0 to 730', !api('employees.save', body(emp0, { probationDays: -5 }), hr).ok && /probation_days/.test(errOf(api('employees.save', body(emp0, { probationDays: 1000 }), hr))));
r = api('employees.save', body(emp0, { probationDays: '', probationEnd: dtYmdAdd_(join, 59) }), hr);
check('an end date sent alone, as before, keeps its days', r.ok && Number(Store.get('mdm.employee', emp0.id).probation_days) === 60, r);
check('an older offer in months is read as days', dtOfferProbDays_({ probation_months: 6, probation_days: '' }) === 182 && dtOfferProbDays_({ probation_months: '', probation_days: 120 }) === 120);

// ---- a live system set up before 17.5 keeps the old caption: setupAll renames it, unless the client changed it
const capRow = () => Store.find('cfg.ui_action', x => x.action === 'verify_parties')[0], txtRow = () => Store.find('cfg.ui_text', x => x.key === 'page.verify_parties')[0];
Store.apply('cfg.ui_action', [], [{ id: capRow().id, row: Object.assign({}, capRow(), { caption_en: 'Verify parties', caption_hi: 'पार्टी सत्यापन', caption_ml: 'പാർട്ടി പരിശോധന' }) }]);
Store.apply('cfg.ui_text', [], [{ id: txtRow().id, row: Object.assign({}, txtRow(), { en: 'Verify parties', hi: 'पार्टी सत्यापन', ml: 'Our own words' }) }]);
['cfg.ui_action', 'cfg.ui_text'].forEach(t => Store.forget(t));
setupAll(); ['cfg.ui_action', 'cfg.ui_text'].forEach(t => Store.forget(t));
check('setupAll renames the old tile caption to Verify in all three languages', capRow().caption_en === 'Verify' && capRow().caption_hi === 'सत्यापन' && capRow().caption_ml === 'പരിശോധന', capRow());
check('…and the page title, keeping wording the client changed', txtRow().en === 'Verify' && txtRow().hi === 'सत्यापन' && txtRow().ml === 'Our own words', txtRow());
check('Home shows Verify', uiBundle_('en').icons.verify_parties.caption === 'Verify' && uiBundle_('ml').icons.verify_parties.caption === 'പരിശോധന');
const v1 = capRow().version; setupAll(); Store.forget('cfg.ui_action');
check('a second setupAll changes nothing', capRow().version === v1);
done();
