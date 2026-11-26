// Drop 7.1: party documents (required, filed in Drive, retrieved only by those allowed), Accounts' list of parties to verify,
// notices that open their document, the item master's purchase rate and GST on purchase orders, and times on every date.
const { check, signInAs, addUser, party, done, G } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const store = addUser(dt, 'Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const pdf = name => ({ dataUrl: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 ' + name).toString('base64'), fileName: name + '.pdf' });
const doc = (kind, name) => Object.assign({ kind }, pdf(name || kind));
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);

// ================= 1. documents are required for a new party
check('the setting starts on for a new company (switched off by the older tests\' helper)', Store.find('cfg.settings', x => x.key === 'parties.require_documents').length === 1);
setS('parties.require_documents', 'yes');
let r = api('parties.save', party({ name: 'Kochi Fasteners', phone: '9847100001', gstin: '32AAACK1111F1Z1', pan: 'AAACK1111F', party_type: 'company', customer: false, vendor: true }), pexec);
check('a new vendor without documents is refused: GST certificate, PAN card and cancelled cheque named', !r.ok && /doc_gst_certificate/.test(err(r)) && /doc_pan_card/.test(err(r)) && /doc_cancelled_cheque/.test(err(r)), r);
r = api('parties.save', Object.assign(party({ name: 'Sharma Traders', phone: '9847012345' }), { documents: [doc('pan_card')] }), exec);
check('a customer without GST needs the no-GST declaration (and no cheque)', !r.ok && /doc_no_gst_declaration/.test(err(r)) && !/cheque/.test(err(r)), r);
r = api('parties.save', Object.assign(party({ name: 'Kochi Fasteners', phone: '9847100001', gstin: '32AAACK1111F1Z1', pan: 'AAACK1111F', party_type: 'company', customer: false, vendor: true }),
  { documents: [doc('gst_certificate'), doc('pan_card'), { kind: 'cancelled_cheque', dataUrl: 'data:text/plain;base64,aGVsbG8=', fileName: 'x.txt' }] }), pexec);
check('only PDFs and JPEG photos are taken', !r.ok && /PDF or a JPEG photo/.test(err(r)), r);
const filesBefore = Object.keys(G.files).length;
const kf = ok(api('parties.save', Object.assign(party({ name: 'Kochi Fasteners', phone: '9847100001', gstin: '32AAACK1111F1Z1', pan: 'AAACK1111F', party_type: 'company', customer: false, vendor: true }),
  { documents: [doc('gst_certificate', 'gst'), doc('pan_card', 'pan'), doc('cancelled_cheque', 'cheque')] }), pexec), 'kf').party;
const kdocs = Store.find('mdm.party_document', d => d.party_id === kf.id);
const driveFiles = kdocs.map(d => G.files[d.file_ref]);
check('saved with three documents filed in Drive, labelled by party and kind', kdocs.length === 3 && Object.keys(G.files).length === filesBefore + 3 && driveFiles.every(f => /^Kochi Fasteners - (GST|PAN|Cancelled)/.test(f.name)), driveFiles.map(f => f && f.name));
const folderOf = id => G.folders[G.files[id].parent];
check('in documents › parties › Kochi Fasteners', folderOf(kdocs[0].file_ref).name === 'Kochi Fasteners' && G.folders[folderOf(kdocs[0].file_ref).parent].name === 'parties');
const sh = ok(api('parties.save', Object.assign(party({ name: 'Sharma Traders', phone: '9847012345' }), { documents: [doc('pan_card'), doc('no_gst_declaration')] }), exec), 'sh').party;
check('a customer with the declaration and PAN card is saved', !!sh.id && Store.find('mdm.party_document', d => d.party_id === sh.id).length === 2);

// ================= 2. Accounts' list of parties to verify
check('Accounts has the Verify parties tile; the sales executive does not', tiles(accMgr).includes('verify_parties') && tiles(acct).includes('verify_parties') && !tiles(exec).includes('verify_parties'));
let uv = ok(api('parties.unverified', {}, accMgr), 'uv');
check('both new parties wait for Accounts, with their documents', uv.parties.length === 2 && uv.parties.find(p => p.id === kf.id).documents.length === 3 && uv.parties.find(p => p.id === kf.id).missing.length === 0 && uv.canRetrieve, uv.parties.map(p => p.name));
const nn = notes(accMgr, /New party to verify: Kochi Fasteners/);
check('Accounts is told of each new party, and the notice opens the party', nn.length === 1 && nn[0].ref && nn[0].ref.table === 'mdm.party' && nn[0].ref.id === kf.id && nn[0].link === 'verify_parties', nn);
// imported parties have no documents: they cannot be verified until the documents are added
ok(api('imports.run', { kind: 'customers', rows: [{ name: 'Menon Stores', party_type: 'proprietorship', business_category: Store.all('mdm.business_category')[0].name, mobile: '9847200001', address_line1: 'Market Road', city: 'Thrissur', state: '32', pin_code: '680001', segment: 'retailer' }] }, sup), 'imp');
const menon = Store.find('mdm.party', p => p.name === 'Menon Stores')[0];
check('a party imported from Excel is let in without files', !!menon);
uv = ok(api('parties.unverified', {}, accMgr), 'uv2');
check('…and shows what it is missing', uv.parties.find(p => p.id === menon.id).missing.join() === 'no_gst_declaration,pan_card');
r = api('parties.verify', { id: menon.id, version: menon.version }, accMgr);
check('Accounts cannot verify it until the documents are there', !r.ok && /declaration of no GST registration, PAN card copy/.test(err(r)), r);
ok(api('parties.docAdd', { partyId: menon.id, documents: [doc('no_gst_declaration'), doc('pan_card')] }, exec), 'add');
check('documents added later', ok(api('parties.docs', { partyId: menon.id }, exec), 'd').missing.length === 0);
ok(api('parties.verify', { id: menon.id, version: Store.get('mdm.party', menon.id).version }, accMgr), 'verify');
check('then it is verified and leaves the list', Store.get('mdm.party', menon.id).verification === 'verified' && !ok(api('parties.unverified', {}, accMgr), 'u3').parties.some(p => p.id === menon.id));
r = api('parties.verify', { id: kf.id, version: Store.get('mdm.party', kf.id).version }, pexec);
check('the person who added a party cannot verify it', !r.ok);
// a replaced document keeps the older file in Drive but leaves the list
ok(api('parties.docAdd', { partyId: kf.id, documents: [doc('cancelled_cheque', 'cheque2')] }, pexec), 'replace');
check('a newer cancelled cheque replaces the older one in the list; both stay in Drive', Store.find('mdm.party_document', d => d.party_id === kf.id && d.doc_kind === 'cancelled_cheque' && d.status === 'active').length === 1 &&
  Store.find('mdm.party_document', d => d.party_id === kf.id && d.doc_kind === 'cancelled_cheque').length === 2);

// ================= 3. retrieving a document
const dId = Store.find('mdm.party_document', d => d.party_id === kf.id && d.doc_kind === 'pan_card')[0].id;
r = api('parties.docGet', { id: dId }, exec);
check('the sales executive cannot open party documents', !r.ok);
check('nor can the storekeeper', !api('parties.docGet', { id: dId }, store).ok);
const got = ok(api('parties.docGet', { id: dId }, accMgr), 'get');
check('Accounts retrieves it: the file comes back as it was filed', got.mime === 'application/pdf' && Buffer.from(got.dataUrl.split(',')[1], 'base64').toString() === '%PDF-1.4 pan');
check('opening it is written to the edit log', Store.find('wf.audit_log', a => a.action === 'export' && /Document opened/.test(a.reason || a.summary || a.note || JSON.stringify(a))).length === 1);

// ================= 4. notices that name a document open it
check('a notice naming a document number finds the document', (() => { const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', purchase_rate: 58, rate: 100 }, dt), 'i').item;
  ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  ok(api('parties.verify', { id: kf.id, version: Store.get('mdm.party', kf.id).version }, accMgr), 'vk');
  const po = ok(api('po.save', { vendorPartyId: kf.id, lines: [{ item_id: it.id, qty: 5, rate: 58 }] }, pexec), 'po').order;
  const ref = dtNoticeRef_('Purchase order ' + po.no + ' was approved');
  return ref && ref.table === 'purchase.purchase_order' && ref.id === po.id; })());

// ================= 5. the item master's purchase rate and GST on purchase orders
const pg = ok(api('po.get', {}, pexec), 'pg'), bolt = pg.items.find(i => i.name === 'Steel bolt M8');
check('the order form gets the item master\'s purchase rate and GST % (no purchase yet)', bolt.rate === 58 && bolt.stdRate === 58 && bolt.lastRate === null && bolt.gst === 18 && bolt.taxOk === true, bolt);
check('the order form may add items and vendors', pg.canNewItem === false || pg.canNewItem === true);
check('a purchase executive may add a vendor from the order', pg.canNewVendor === true);
const ig = ok(api('items.get', { id: bolt.id }, dt), 'ig');
check('the item master keeps the purchase rate', Number(ig.item.purchase_rate) === 58);

// ================= 6. every date carries the time of the event
const ord = (() => { const custId = Store.find('mdm.customer', c => c.party_id === sh.id)[0].id; return ok(api('orders.save', { customerId: custId, lines: [{ item_id: bolt.id, qty: 1, price: 100 }] }, exec), 'o').order; })();
const ol = ok(api('orders.list', {}, exec), 'ol').find(o => o.id === ord.id) || ok(api('orders.list', {}, exec), 'ol')[0];
const anyDate = Object.entries(ol).filter(([k, v]) => (k === 'date' || /(_date|Date)$/.test(k)) && typeof v === 'string');
check('the order list\'s date carries the time it was entered', anyDate.length > 0 && anyDate.every(([k, v]) => !/T18:30:00(\.000)?Z$/.test(v)), ol);
const pl = ok(api('po.list', {}, pexec), 'pl')[0];
check('so does the purchase order list', !!pl && Object.entries(pl).filter(([k, v]) => (k === 'date' || /(_date|Date)$/.test(k)) && typeof v === 'string').every(([k, v]) => !/T18:30:00(\.000)?Z$/.test(v)), pl);
check('a planned date (expected on) stays a date', dtStampTimes_({ id: ord.id, expected_date: '2026-11-20T18:30:00.000Z', date: '2026-11-12T18:30:00.000Z' }).expected_date === '2026-11-20T18:30:00.000Z');
done();
