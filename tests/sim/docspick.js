// 24 Dec 2026: a party's documents are uploaded, filed and read as they are picked (parties.docUpload); the save only links them.
require('./drop4.js');
const { check, addUser, party, done } = require('./lib.js');
console.log('--- Documents uploaded as they are picked');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const errOf = r => (r.errors || []).map(e => (e.field || '') + ': ' + e.message).join(' | ');
const on = (k, v) => { const s = Store.find('cfg.settings', x => x.key === k)[0]; Store.apply('cfg.settings', [], [{ id: s.id, row: Object.assign({}, s, { value: v }) }]); Store._memo = {}; };
['parties.strict_ids', 'parties.verify_checklist', 'parties.read_documents', 'parties.require_documents'].forEach(k => on(k, 'yes'));
const u0 = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
Store.apply('mdm.user', [], [{ id: u0.id, row: Object.assign({}, u0, { pin_hash: dtHashSecret_('111222', u0.pin_salt || 's'), pin_salt: u0.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
Store._memo = {}; const dt = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }), 'dt').token;
const buyer = addUser(dt, 'Pooja Purchase', 'poojadp@demo.in', ['PURCHASE_EXEC']), other = addUser(dt, 'Biju Purchase', 'bijudp@demo.in', ['PURCHASE_EXEC']), store = addUser(dt, 'Prod Sup', 'psdp@demo.in', ['PROD_SUP']);
const file = (kind, text) => ({ kind, dataUrl: 'data:application/pdf;base64,' + Buffer.from(text).toString('base64'), fileName: kind + '.pdf' });
const P = 'AAACN1234F', G = '32' + P + '1Z' + dtGstinCheck_('32' + P + '1Z');
const texts = { gst_certificate: 'GSTIN ' + G + ' NILA PACKAGING', pan_card: 'PAN ' + P + ' NILA PACKAGING', cancelled_cheque: 'NILA PACKAGING 50100077001234 HDFC0009901' };
const kinds = Object.keys(texts), ids = { gstin: G, pan: P, legal: 'Nila Packaging' };
const body = (docs, x) => Object.assign(party(Object.assign({ name: 'Nila Packaging', party_type: 'company', gstin: G, phone: '9847055501', customer: false, vendor: true }, x)), { documents: docs,
  banks: [{ holder_name: 'Nila Packaging', account_no: '50100077001234', account_no_confirm: '50100077001234', ifsc: 'HDFC0009901', bank_name: 'HDFC Bank', is_primary: true }] });
const docsOf = id => Store.find('mdm.party_document', d => d.party_id === id && d.status === 'active');
const folderOf = id => { const f = DriveApp.getFileById(id); return f.getParents ? f.getParents().next().getName() : null; };

let r = api('parties.docUpload', Object.assign(file('pan_card', texts.pan_card), ids), store);
check('someone who cannot add parties cannot upload', !r.ok, r);
r = api('parties.docUpload', { kind: 'pan_card', dataUrl: 'data:image/png;base64,AAAA', fileName: 'x.png' }, buyer);
check('only a PDF or JPEG is taken', !r.ok && /doc_pan_card: Attach a PDF or a JPEG photo/.test(errOf(r)), r);

const up = kinds.map(k => ok(api('parties.docUpload', Object.assign(file(k, texts[k]), ids), buyer), k));
check('each file picked is taken with a reference and read at once', up.every(u => u.ref && u.read.status === 'read') && up[0].read.found.number.state === 'match' && !up.some(u => u.warn), up);
r = ok(api('parties.docUpload', Object.assign(file('pan_card', 'PAN AAACX9999F SOMEONE'), ids), buyer), 'wrong');
check('a file of another party is flagged as it is picked, its PAN masked', /not the PAN entered/.test(r.warn || '') && !/AAACX9999F/.test(JSON.stringify(r)), r);
const wrongRef = r.ref;
check('nothing kept in the cache shows the text or the PAN in clear', !Object.values(cacheDump()).some(v => /AAACN1234F|AAACX9999F|NILA/.test(v)));
function cacheDump() { const c = CacheService.getScriptCache(), out = {}; up.map(u => u.ref).concat(wrongRef).forEach(k => { out[k] = String(c.get('docup:' + k)); }); return out; }

const refs = kinds.map((k, i) => ({ kind: k, ref: up[i].ref, fileName: k + '.pdf' }));
r = api('parties.save', body(refs), other);
check('another person cannot use the references', !r.ok && /Save again/.test(errOf(r)) && r.errors.some(e => e.resend), r);
r = api('parties.save', body([refs[0], { kind: 'cancelled_cheque', ref: up[1].ref }, refs[1]]), buyer);
check('a reference is only for the document it was picked as', !r.ok && /doc_cancelled_cheque/.test(errOf(r)), r);
r = api('parties.save', body([refs[0], { kind: 'pan_card', ref: wrongRef }, refs[2]]), buyer);
check('the save still refuses a wrong file', !r.ok && /doc_pan_card: This file shows \*+999F, not the PAN entered/.test(errOf(r)), r);

global.__OCR_CALLS = 0; let made = 0; const real = DriveApp.getFolderById; DriveApp.getFolderById = id => { made++; return real(id); };
r = api('parties.save', body(refs), buyer); DriveApp.getFolderById = real;
check('after a refusal the same references still save', r.ok && !r.data.duplicates, r);
check('…reading no file and touching no Drive folder', global.__OCR_CALLS === 0 && made === 0, { ocr: global.__OCR_CALLS, folders: made });
const nila = r.data.party, nd = docsOf(nila.id);
check('the three documents are filed on the party, read, with their size and name', nd.length === 3 && nd.every(d => d.read_status === 'read' && d.file_ref && Number(d.size_kb) >= 1 && /^Nila Packaging - /.test(d.file_name) && d.file_hash), nd);
check('…and open', ok(api('parties.docGet', { id: nd[0].id }, dt), 'get').dataUrl.length > 40);
r = api('parties.save', body(refs, { name: 'Copycat', phone: '9847055502' }), buyer);
check('a reference is used once', !r.ok && /Save again/.test(errOf(r)), r);

// ---- old way still works, and a file that could not be read waits for the job
const P2 = 'AAACK2222F', G2 = '32' + P2 + '1Z' + dtGstinCheck_('32' + P2 + '1Z');
global.__OCR_FAIL = true;
const u2 = ok(api('parties.docUpload', Object.assign(file('pan_card', 'PAN ' + P2 + ' KOLLAM'), { gstin: G2 }), buyer), 'u2');
check('a file that cannot be read now is still taken', u2.ref && u2.read.status === 'pending');
global.__OCR_FAIL = false;
r = api('parties.save', Object.assign(body([file('gst_certificate', 'GSTIN ' + G2 + ' KOLLAM'), { kind: 'pan_card', ref: u2.ref }, file('cancelled_cheque', 'KOLLAM 50100077001234 HDFC0009901')], { name: 'Kollam', gstin: G2, phone: '9847055503' })), buyer);
check('files sent with the save and references go together', r.ok && docsOf(r.data.party.id).length === 3, r);
const kp = docsOf(r.data.party.id).find(d => d.doc_kind === 'pan_card');
check('…the unread one waits for the job', kp.read_status === 'pending');

// ---- the 15-minute job files them in the party's folder and bins what nobody saved
const abandoned = JSON.parse(CacheService.getScriptCache().get('docup:' + wrongRef)).fileId, F = DriveApp.getFileById;
check('before the job the files wait in one folder', folderOf(nd[0].file_ref) === folderOf(abandoned) && folderOf(abandoned) !== 'Nila Packaging', folderOf(abandoned));
const sys = Jobs.sysUser(); sys.companyId = Store.get('mdm.party', nila.id).company_id; dtDocReadJob_(sys);
check('the job moves them to the party\'s folder under their names', nd.every(d => folderOf(d.file_ref) === 'Nila Packaging' && F(d.file_ref).getName() === d.file_name));
check('…reads the unread one', Store.get('mdm.party_document', kp.id).read_status === 'read');
check('…and leaves a file picked today alone', !F(abandoned).isTrashed());
const now = Date.now; Date.now = () => now() + 25 * 3600000; dtDocReadJob_(sys); Date.now = now;
check('a file nobody saved is binned after a day', F(abandoned).isTrashed());
check('…never one on a party', nd.every(d => !F(d.file_ref).isTrashed()) && !F(kp.file_ref).isTrashed());
done && done();
