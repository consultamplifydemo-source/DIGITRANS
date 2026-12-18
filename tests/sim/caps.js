// Drop 19.80: typed text starts with a capital. Pass 1 (every free-text column of the dictionary decided), pass 2 (the rule on its
// own), pass 3 (every way a save comes in: a screen, an edit, an Excel import, the public booking page, a save that changes a row it
// inserted, an upgrade of old rows, and the values the code compares left alone).
const { check, signInAs, done } = require('./lib.js');
const d = require('./dictionary.json'), H = d.dd_column[0], ix = k => H.indexOf(k);
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };

// ---------- pass 1: every free-text column is either capitalised or kept, with why
const free = d.dd_column.slice(1).filter(r => /^(text|varchar)/.test(r[ix('type')]) && !r[ix('choices')] && !r[ix('ref')] && !r[ix('sensitive')]);
const keep = []; Object.keys(CAPS_KEEP_).forEach(k => CAPS_KEEP_[k].forEach(n => keep.push(n)));
const undecided = [...new Set(free.map(r => r[ix('column')]).filter(n => CAPS_NAMES_.indexOf(n) < 0 && keep.indexOf(n) < 0))];
check('pass 1: every free-text column name (' + new Set(free.map(r => r[ix('column')])).size + ') is capitalised or kept with a reason', undecided.length === 0, undecided);
const both = CAPS_NAMES_.filter(n => keep.indexOf(n) >= 0);
check('pass 1: no name is in both lists', both.length === 0, both);
const all = new Set(d.dd_column.slice(1).map(r => r[0] + '.' + r[1] + '.' + r[ix('column')]));
const stale = Object.keys(CAPS_TABLE_).filter(k => !all.has(k)).concat([...new Set(CAPS_NAMES_.concat(keep))].filter(n => !free.some(r => r[ix('column')] === n)));
check('pass 1: every name in the lists is a free-text column that exists (none left over)', stale.length === 0, stale);
const sealed = d.dd_column.slice(1).filter(r => r[ix('sensitive')] && CAPS_NAMES_.indexOf(r[ix('column')]) >= 0).map(r => r[0] + '.' + r[1] + '.' + r[ix('column')]);
check('pass 1: sealed and masked columns are never touched (' + sealed.length + ' share a name with a capitalised one)', sealed.every(k => { const [s, t, c] = k.split('.'); return !dtCapsCols_(s + '.' + t)[c]; }), sealed);
const on = free.filter(r => dtCapsColOn_(r[0] + '.' + r[1], { n: r[ix('column')], t: r[ix('type')], ch: '', ref: '', s: '' }));
console.log('   ' + on.length + ' of ' + free.length + ' free-text columns are capitalised');

// ---------- pass 2: the rule
const cases = [['ravi kumar', 'Ravi kumar'], ['  ravi', '  Ravi'], ['"urgent" please', '"Urgent" please'], ['(see note)', '(See note)'], ['Ravi', 'Ravi'],
  ['pH below 6', 'pH below 6'], ['iPhone 15', 'iPhone 15'], ['eBay order', 'eBay order'], ['3 bags short', '3 bags short'], ['{{name}} joined', '{{name}} joined'],
  ['ravi@demo.in', 'ravi@demo.in'], ['www.site.in is down', 'www.site.in is down'], ['https://x.in', 'https://x.in'], ['राम', 'राम'], ['രാമൻ', 'രാമൻ'],
  ['éclair', 'Éclair'], ['a', 'A'], ['', ''], ['x-ray done', 'X-ray done']];
const bad = cases.filter(c => dtCapFirst_(c[0]) !== c[1]).map(c => c[0] + ' → ' + dtCapFirst_(c[0]));
check('pass 2: first letter capital, the rest as typed; pH, iPhone, numbers, placeholders, e-mails, links, Hindi and Malayalam left alone', bad.length === 0, bad);
check('pass 2: numbers, dates and blanks pass through', dtCapFirst_(12) === 12 && dtCapFirst_(null) === null && dtCapFirst_(undefined) === undefined);

// ---------- pass 3: every way in
const dt = signInAs('digitrans.admin', '246810', '730519');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'steel bolt m8', code: 'blt-8', hsn_sac: '7318', rate: 10 }, dt), 'item').item;
const row = Store.get('mdm.item', it.id);
check('pass 3: a screen save: the item name starts with a capital, its code is kept as typed', row.name === 'Steel bolt m8' && row.code === 'blt-8', [row.name, row.code]);
ok(api('items.save', { id: it.id, version: row.version, base_uom: 'NOS', tax_code_id: g18, name: 'hex bolt m8', hsn_sac: '7318', rate: 10 }, dt), 'edit');
check('pass 3: an edit too', Store.get('mdm.item', it.id).name === 'Hex bolt m8', Store.get('mdm.item', it.id).name);
const before = { name: 'lower case' };
Tx.run('caps_test', Auth.user(dt), tx => { const x = tx.insert('mdm.uom', { code: 'TST', name: 'test units', decimals: 0, gst_uqc: 'OTH' }); tx.update('mdm.uom', x.id, before); });
const u = Store.find('mdm.uom', x => x.code === 'TST')[0];
check('pass 3: a row changed in the save that inserted it is capitalised; the caller\'s object is not changed', u.name === 'Lower case' && before.name === 'lower case', [u.name, before.name]);
const st = Store.find('cfg.settings', s => s.key === 'parties.expired_docs')[0];
check('pass 3: values the code compares (a setting) are kept as typed', st && st.value === 'warn', st && st.value);
// Excel import: an item kind of import runs each row through the same save
const imp = api('imports.run', { kind: 'item_categories', rows: [{ name: 'copper wire', purchase_class: 'production' }], firstRow: 3 }, dt);
const cw = Store.find('mdm.item_category', x => /^copper wire$/i.test(x.name))[0];
check('pass 3: an Excel import row is capitalised', !!cw && cw.name === 'Copper wire', cw ? cw.name : JSON.stringify(imp).slice(0, 400));
// the public booking page (no sign-in, the system account saves)
ok(api('modules.apply', { changes: [{ code: 'APT', on: true }] }, dt), 'apt');
const svc = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Consultation', hsn_sac: '999312', rate: 1 }, dt), 'svc').item;
Tx._raw('mdm.item', []); const iv = Store.get('mdm.item', svc.id); Tx.run('t', Auth.user(dt), tx => tx.update('mdm.item', svc.id, { tax_verified_on: new Date(), tax_status: 'verified' }));
ok(api('apt.providerSave', { name: 'dr anita', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], start: '06:00', end: '22:00' }, dt), 'p');
const pv = Store.find('ops.provider', () => true)[0];
check('pass 3: a staff screen of an industry module (provider name)', pv.name === 'Dr anita', pv.name);
const sv = ok(api('apt.serviceSave', { itemId: svc.id, minutes: 30, price: 500 }, dt), 's').services[0];
const token = /[?&]book=([A-Za-z0-9_\-]+)/.exec(ok(api('book.link', {}, dt), 'link').url)[1];
const sx = ok(api('settings.list', {}, dt), 'sl').settings.find(x => x.key === 'book.online');
ok(api('settings.save', { key: 'book.online', version: sx.version, value: 'yes' }, dt), 'on');
const day = dtYmd_(new Date(Date.now() + 2 * 864e5));
const slots = ok(api('portal.b.slots', { token, serviceId: sv.id, providerId: pv.id, on: day }), 'slots').slots;
const rq = api('portal.b.request', { token, kind: 'appt', serviceId: sv.id, providerId: pv.id, on: day, at: slots[0], name: 'sara khan', phone: '9847198001', email: 'Sara@Demo.in', note: 'first visit' });
const a = Store.find('ops.appointment', x => x.requested_phone === '+919847198001')[0];
check('pass 3: the public booking page: name and note capitalised, e-mail and phone as given', rq.ok && a.requested_name === 'Sara khan' && a.request_note === 'First visit' && a.requested_email === 'sara@demo.in', rq.ok ? [a.requested_name, a.request_note, a.requested_email] : JSON.stringify(rq).slice(0, 300));
// an old row written before this drop is brought in step by upgrade step 61, once
const old = Utilities.getUuid(), co = Store.all('mdm.company')[0].id;
Tx._raw('mdm.party', [{ id: old, company_id: co, name: 'old trader', legal_name: 'old trader pvt ltd', party_type: 'company', status: 'active', version: 1 }]); Store.forget('mdm.party');
let sc = dtCapsScan_();
check('pass 6: the data scan finds an old row in small letters', sc['mdm.party.name'] && sc['mdm.party.name'][0] >= 1 && sc['mdm.party.name'][1] === 'old trader', sc);
PropertiesService.getScriptProperties().setProperty('CAPS_EXISTING', '');   // as on a system upgraded from before the mark (18 Dec 2026)
const log = []; const n1 = dtCapsExisting_({ userId: '' }, log); Store.forget('mdm.party');
const op = Store.get('mdm.party', old);
check('pass 3: upgrade step 61 brings old rows in step (version raised)', op.name === 'Old trader' && op.legal_name === 'Old trader pvt ltd' && Number(op.version) === 2 && n1 >= 1 && /Capital first letters/.test(log.join(' ')), [op.name, op.legal_name, op.version, log]);
check('pass 3: a second run changes nothing', dtCapsExisting_({ userId: '' }, []) === 0);
check('pass 3: a whole pass is marked done, and a later run does not scan again', PropertiesService.getScriptProperties().getProperty('CAPS_EXISTING') === 'done');
sc = dtCapsScan_();
check('pass 6: after step 61 the scan finds nothing in any table', Object.keys(sc).length === 0, sc);
check('pass 3: the edit log, notices and save records are never touched (the edit log is a hash chain)', ['wf.audit_log', 'wf.notification', 'cfg.tx_log'].every(f => !Object.keys(dtCapsCols_(f)).length));
const chain = dtAuditChain_();
check('pass 3: the edit-log chain is whole after old rows were brought in step', chain.valid, chain);
done();
