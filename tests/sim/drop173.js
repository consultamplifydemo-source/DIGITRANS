// Drop 17.3: cross-checks on parties: GSTIN and PAN at entry, document numbers, bank accounts, reading the files, Accounts' checklist and send back.
require('./drop4.js');
const { check, addUser, editParty, party, done } = require('./lib.js');
console.log('--- Drop 17.3: party cross-checks');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const errOf = r => (r.errors || []).map(e => (e.field || '') + ': ' + e.message).join(' | ');
const on = (k, v) => { const s = Store.find('cfg.settings', x => x.key === k)[0]; Store.apply('cfg.settings', [], [{ id: s.id, row: Object.assign({}, s, { value: v }) }]); Store._memo = {}; };
['parties.strict_ids', 'parties.verify_checklist', 'parties.read_documents'].forEach(k => check('setting ' + k + ' seeded yes', !!Store.find('cfg.settings', x => x.key === k)[0]));
['parties.strict_ids', 'parties.verify_checklist', 'parties.read_documents'].forEach(k => on(k, 'yes'));
const u0 = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
Store.apply('mdm.user', [], [{ id: u0.id, row: Object.assign({}, u0, { pin_hash: dtHashSecret_('111222', u0.pin_salt || 's'), pin_salt: u0.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
Store._memo = {}; const dt = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }), 'dt').token;
const mgr = addUser(dt, 'Ravi Sales', 'ravi173@demo.in', ['SALES_MGR']), sales = addUser(dt, 'Nisha Sales', 'nisha173@demo.in', ['SALES_EXEC']);
const acc = addUser(dt, 'Bindu Accounts', 'bindu173@demo.in', ['ACC_MGR']), buyer = addUser(dt, 'Pooja Purchase', 'pooja173@demo.in', ['PURCHASE_EXEC']);
const uid = tok => Auth.user(tok).id;
const file = (text, mime) => ({ dataUrl: 'data:' + (mime || 'application/pdf') + ';base64,' + Buffer.from(text).toString('base64'), fileName: 'scan.pdf' });
const gstin = (pan, st) => { const g = (st || '32') + pan + '1Z'; return g + dtGstinCheck_(g); };

// ---- the GSTIN's check character
check('a real GSTIN works out to its own last character (27AAPFU0939F1ZV)', dtGstinCheck_('27AAPFU0939F1Z') === 'V');
const G1 = gstin('AAACK1234F'), bad = G1.slice(0, 14) + (G1[14] === 'A' ? 'B' : 'A');
let r = api('parties.save', party({ name: 'Kerala Spices', party_type: 'company', gstin: bad, phone: '9847066601' }), mgr);
check('a GSTIN with a wrong last character is refused at entry', !r.ok && /gstin: This GST number is not valid: its last character should be/.test(errOf(r)), r);
r = api('parties.save', party({ name: 'Kerala Spices', party_type: 'proprietorship', gstin: G1, phone: '9847066601' }), mgr);
check('a company PAN (4th letter C) on a proprietorship is refused', !r.ok && /party_type: The PAN's 4th letter \(C\) is for a company/.test(errOf(r)), r);
r = api('parties.save', party({ name: 'Kerala Spices', party_type: 'company', gstin: G1, pan: 'AAACK9999F', phone: '9847066601' }), mgr);
check('a typed PAN that is not inside the GSTIN is refused', !r.ok && /pan: The GST number carries the PAN AAACK1234F/.test(errOf(r)), r);
r = api('parties.save', party({ name: 'Ammu', party_type: 'individual', pan: 'ABCFE1234G', phone: '9847066602' }), mgr);
check('a firm PAN on an individual without GST is refused too', !r.ok && /4th letter \(F\) is for a firm/.test(errOf(r)), r);
check('LLP takes E or F', dtPanTypeOk_('AAAEK1234F', 'llp') && dtPanTypeOk_('AAAFK1234F', 'llp') && !dtPanTypeOk_('AAACK1234F', 'llp'));

// ---- document numbers at entry
const gstDoc = (no, text) => Object.assign(file(text || 'GST REG-06 certificate'), { kind: 'gst_certificate', doc_no: no || '' });
r = api('parties.save', Object.assign(party({ name: 'Kerala Spices', party_type: 'company', gstin: G1, phone: '9847066601' }), { documents: [gstDoc(gstin('AAACK1111F'))] }), mgr);
check('a GST certificate numbered other than the GSTIN is refused', !r.ok && /doc_gst_certificate: The number on the GST certificate must be the GST number entered/.test(errOf(r)), r);
const wrongPan = Object.assign(file('INCOME TAX DEPARTMENT Permanent Account Number AAACK1235F KERALA SPICES', 'image/jpeg'), { kind: 'pan_card' });
const gstOk = gstDoc('', 'Form GST REG-06 Registration Certificate GSTIN: ' + G1 + ' Legal Name: KERALA SPICES PRIVATE LIMITED');
const ksBody = docs => Object.assign(party({ name: 'Kerala Spices', party_type: 'company', gstin: G1, phone: '9847066601' }), { legal_name: 'Kerala Spices Private Limited', documents: docs });
r = api('parties.save', ksBody([gstOk, wrongPan]), mgr);
check('a PAN card that shows another PAN is refused before saving (read first)', !r.ok && /doc_pan_card: This file shows \*\*\*\*\*\*235F, not the PAN entered: it looks like another party's PAN card copy/.test(errOf(r)), r);
check('…the refusal does not show the PAN in clear', !/AAACK1235F/.test(JSON.stringify(r)));
r = api('parties.save', ksBody([gstOk, Object.assign(file('INCOME TAX DEPARTMENT Permanent Account Number AAACK1234F KERALA SPICES', 'image/jpeg'), { kind: 'pan_card' })]), mgr);
check('a clean party with the right documents saves', r.ok, r);
const ks = r.data.party, ksDocs = Store.find('mdm.party_document', d => d.party_id === ks.id && d.status === 'active');
const gd = ksDocs.find(d => d.doc_kind === 'gst_certificate'), pd = ksDocs.find(d => d.doc_kind === 'pan_card');
check('a blank number on the GST certificate is filled with the GSTIN', gd.doc_no === G1);
check('…the PAN card keeps the PAN masked, not in clear', pd.doc_no === '******234F', pd.doc_no);
check('each file keeps its fingerprint', /^[0-9a-f]{64}$/.test(gd.file_hash));

// ---- reading the files
check('the files were read before the save and kept as read', gd.read_status === 'read' && pd.read_status === 'read', [gd.read_status, pd.read_status]);
const gf = JSON.parse(gd.read_found), pf = JSON.parse(pd.read_found);
check('GST certificate: the number matches and the legal name is found', gf.number.state === 'match' && gf.name.state === 'match', gf);
check('PAN card: the PAN matches, kept masked', pf.number.state === 'match' && !/AAACK1234F/.test(pd.read_found), pf);
check('only what was found is kept, not the text', !/INCOME TAX/.test(pd.read_found));
let docs = ok(api('parties.docs', { partyId: ks.id }, acc), 'docs');
check('the documents list carries the read results', docs.documents.find(d => d.kind === 'gst_certificate').read.found.number.state === 'match');
r = api('parties.docAdd', { partyId: ks.id, documents: [Object.assign({}, gstOk, { kind: 'other', label: 'Letter' })] }, mgr);
check('the same file filed again under another document of the party is refused', !r.ok && /This file is already filed with this party as the GST registration certificate/.test(errOf(r)), r);
r = api('parties.save', Object.assign(party({ name: 'Twin Files', party_type: 'company', gstin: gstin('AAACT7777F'), phone: '9847066609' }), { documents: [gstDoc('', 'GSTIN ' + gstin('AAACT7777F')), Object.assign({}, gstDoc('', 'GSTIN ' + gstin('AAACT7777F')), { kind: 'pan_card' })] }), mgr);
check('the same file in two fields of one save is refused', !r.ok && /doc_pan_card: This is the same file as the GST registration certificate/.test(errOf(r)), r);
r = api('parties.save', Object.assign(party({ name: 'Png Files', party_type: 'company', phone: '9847066608' }), { documents: [Object.assign(file('png', 'image/png'), { kind: 'other', label: 'Photo' })] }), mgr);
check('a PNG is refused: PDF or JPEG only', !r.ok && /Attach a PDF or a JPEG photo/.test(errOf(r)), r);

// ---- the same file for another party
r = api('parties.save', Object.assign(party({ name: 'Other Spices', party_type: 'company', gstin: gstin('AAACO4321F'), phone: '9847066603' }), { documents: [Object.assign(file('INCOME TAX DEPARTMENT Permanent Account Number AAACK1234F KERALA SPICES', 'image/jpeg'), { kind: 'other', label: 'Letter' })] }), mgr);
check('the same file filed for another party gives a warning, not a refusal', r.ok && (r.notes || []).some(n => /The same Letter file is filed for Kerala Spices/.test(n)), r.notes || r);
check('…and Accounts sees which party has it', ok(api('parties.docs', { partyId: r.data.party.id }, acc), 'od').documents[0].read.sameAs[0] === 'Kerala Spices');

// ---- reading that fails: tried again by the 15-minute job, then marked unreadable
global.__OCR_FAIL = true;
r = api('parties.docAdd', { partyId: ks.id, documents: [Object.assign(file('trade licence'), { kind: 'other', label: 'Trade licence' })] }, mgr);
check('a document whose reading fails is still filed', r.ok, r);
let tl = Store.find('mdm.party_document', d => d.party_id === ks.id && d.doc_kind === 'other' && d.status === 'active')[0];
check('…waiting to be read again, one try counted', tl.read_status === 'pending' && Number(tl.read_tries) === 1, tl);
const sys = Jobs.sysUser(); dtDocReadJob_(sys); dtDocReadJob_(sys);
tl = Store.get('mdm.party_document', tl.id);
check('after three tries it is marked could not be read', tl.read_status === 'unreadable' && Number(tl.read_tries) === 3, tl);
global.__OCR_FAIL = false;
const calls = global.__OCR_CALLS; jobDispatcher();
check('the 15-minute job reads nothing more once all are done', global.__OCR_CALLS === calls);

// ---- bank accounts
const bank = o => Object.assign({ holder_name: 'Malabar Traders', account_no: '50100012345678', account_no_confirm: '50100012345678', ifsc: 'HDFC0001234', bank_name: 'HDFC Bank', branch_name: 'Kochi', is_primary: true }, o || {});
const vendorP = (o, extra) => Object.assign(party(Object.assign({ name: 'Malabar Traders', party_type: 'partnership', gstin: gstin('AAAFM1234K'), phone: '9847066610', customer: false, vendor: true }, o || {})), extra || {});
r = api('parties.save', vendorP({}, { banks: [bank({ account_no_confirm: '50100012345670' })] }), buyer);
check('the account number typed twice must agree', !r.ok && /bank0_again: The two account numbers are not the same/.test(errOf(r)), r);
r = api('parties.save', vendorP({}, { banks: [bank({ ifsc: 'HDFC1234567' })] }), buyer);
check('an IFSC must look like SBIN0001234', !r.ok && /bank0_ifsc: IFSC looks like/.test(errOf(r)), r);
r = api('parties.save', vendorP({}, { banks: [bank()], documents: [Object.assign(file('Malabar Traders  A/c No 50100012345678  IFSC HDFC0001234 CANCELLED'), { kind: 'cancelled_cheque', doc_no: '50100099999999' })] }), buyer);
check('a cheque numbered other than the main account is refused', !r.ok && /doc_cancelled_cheque: The account number on the cheque must be the main bank account/.test(errOf(r)), r);
r = api('parties.save', vendorP({}, { legal_name: 'Malabar Traders', banks: [bank()], documents: [Object.assign(file('MALABAR TRADERS  A/c No 50100012345678  IFSC HDFC0001234 CANCELLED'), { kind: 'cancelled_cheque' })] }), buyer);
check('a vendor with its bank account and cheque saves', r.ok, r);
const mt = r.data.party, ba = Store.find('mdm.party_bank_account', b => b.party_id === mt.id)[0];
check('the account number is sealed, with its last four and a fingerprint', /^enc1:/.test(ba.account_no) && ba.account_no_last4 === '5678' && !!ba.account_hash);
const cq = Store.find('mdm.party_document', d => d.party_id === mt.id && d.doc_kind === 'cancelled_cheque')[0], cf = JSON.parse(cq.read_found);
check('the cheque is read: account, IFSC and name match', cf.number.state === 'match' && cf.ifsc.state === 'match' && cf.name.state === 'match', cf);
check('…its number is kept masked', cq.doc_no === '******5678');
check('a sales executive sees the account masked', ok(api('parties.get', { id: mt.id, noLookups: true }, sales), 'gs').party.banks[0].account_no === '******5678');
check('Accounts sees it in full', ok(api('parties.get', { id: mt.id, noLookups: true }, acc), 'ga').party.banks[0].account_no === '50100012345678');
r = api('parties.save', Object.assign(party({ name: 'Malabar Twin', party_type: 'partnership', gstin: gstin('AAAFM9999K'), phone: '9847066611', customer: false, vendor: true }), { banks: [bank()] }), buyer);
check('the same bank account on another party gives a warning', r.ok && (r.notes || []).some(n => /same bank account \(ending 5678\) is on Malabar Traders/.test(n)), r.notes || r);

// ---- Accounts' checklist
const items = id => ok(api('parties.unverified', {}, acc), 'u').parties.find(x => x.id === id);
let it = items(mt.id);
check('the list offers the checklist', ok(api('parties.unverified', {}, acc), 'u').checklist === true);
check('the cheque asks for name, genuine, number and bank details', JSON.stringify(it.items.documents[0].items) === JSON.stringify(['name', 'genuine', 'number', 'bank']), it.items);
check('…and Accounts sees the bank account in full beside it', it.banks[0].account_no === '50100012345678');
let pv = Store.get('mdm.party', mt.id);
r = api('parties.verify', { id: mt.id, version: pv.version }, acc);
check('verify with nothing ticked is refused', !r.ok && /checks: Tick every check to verify \(5 left\)/.test(errOf(r)), r);
const all = x => ({ party: x.items.party, documents: Object.fromEntries(x.items.documents.map(d => [d.id, d.items])) });
const some = all(it); some.documents[it.items.documents[0].id] = ['name', 'genuine', 'number'];
r = api('parties.verify', { id: mt.id, version: pv.version, checks: some }, acc);
check('one check left unticked is still refused', !r.ok && /\(1 left\)/.test(errOf(r)), r);
r = api('parties.verify', { id: mt.id, version: pv.version, checks: all(it) }, buyer);
check('the person who entered it cannot verify', !r.ok);

// ---- send back
r = api('parties.sendBack', { id: mt.id, version: pv.version, reason: '' }, acc);
check('send back needs a reason', !r.ok && /reason: Say what needs correcting/.test(errOf(r)), r);
r = api('parties.sendBack', { id: mt.id, version: pv.version, reason: 'Cheque is blurred: upload a clear one' }, acc);
check('Accounts sends it back', r.ok && Store.get('mdm.party', mt.id).verification === 'returned', r);
check('…the person who entered it is told why', Store.find('wf.notification', n => n.recipient_id === uid(buyer) && /Party sent back by Bindu Accounts: Malabar Traders · Cheque is blurred/.test(n.body)).length === 1);
check('…a record of the outcome is kept', Store.find('mdm.party_verification', v => v.party_id === mt.id && v.outcome === 'sent_back' && v.note === 'Cheque is blurred: upload a clear one').length === 1);
check('the party screen shows the reason', ok(api('parties.get', { id: mt.id, noLookups: true }, buyer), 'gb').party.returnedReason === 'Cheque is blurred: upload a clear one');
r = api('parties.verify', { id: mt.id, version: Store.get('mdm.party', mt.id).version, checks: all(it) }, acc);
check('a sent-back party cannot be verified until corrected', !r.ok && /sent back for correction/.test(errOf(r)), r);
r = api('parties.docAdd', { partyId: mt.id, documents: [Object.assign(file('MALABAR TRADERS 50100012345678 HDFC0001234 clear copy'), { kind: 'cancelled_cheque' })] }, buyer);
check('a new cheque uploaded sends it back to Accounts', r.ok && Store.get('mdm.party', mt.id).verification === 'unverified' && !Store.get('mdm.party', mt.id).returned_reason, r);
check('…and the verifiers are told', Store.find('wf.notification', n => n.recipient_id === uid(acc) && /Corrected party to verify: Malabar Traders/.test(n.body)).length === 1);
it = items(mt.id);
r = api('parties.verify', { id: mt.id, version: Store.get('mdm.party', mt.id).version, checks: all(it) }, acc);
check('with every check ticked, Accounts verifies', r.ok && Store.get('mdm.party', mt.id).verification === 'verified', r);
const hist = ok(api('parties.get', { id: mt.id, noLookups: true }, acc), 'h').party.history;
check('the history shows verified, then sent back', hist.length === 2 && hist[0].outcome === 'verified' && hist[1].outcome === 'sent_back' && hist[0].by === 'Bindu Accounts', hist);
check('the verified record keeps what was ticked', JSON.parse(Store.find('mdm.party_verification', v => v.party_id === mt.id && v.outcome === 'verified')[0].checks).party[0] === 'details');

// ---- a changed bank account on a verified party
const pb = ok(api('parties.get', { id: mt.id, noLookups: true }, acc), 'pb').party;
r = editParty(acc, mt.id, b => { b.banks = [Object.assign({}, pb.banks[0], { account_no: '50100087654321', account_no_confirm: '50100087654321' })]; });
check('a changed bank account sends a verified party back to verification', r.ok && Store.get('mdm.party', mt.id).verification === 'unverified', r);
r = editParty(acc, mt.id, b => { b.banks = ok(api('parties.get', { id: mt.id, noLookups: true }, acc), 'q').party.banks.map(x => Object.assign({}, x, { account_no: '******' + x.last4 })); });
check('saved again with the number masked: nothing changes', r.ok && Store.find('mdm.party_bank_account', b => b.party_id === mt.id && b.status === 'active').length === 1 && Crypto.dec(Store.find('mdm.party_bank_account', b => b.party_id === mt.id && b.status === 'active')[0].account_no) === '50100087654321');

// ---- a vendor's cheque with no bank account
r = api('parties.save', Object.assign(party({ name: 'Cochin Tools', party_type: 'partnership', gstin: gstin('AAAFC2222K'), phone: '9847066620', customer: false, vendor: true }), { documents: [Object.assign(file('cheque'), { kind: 'cancelled_cheque' })] }), buyer);
const ct = r.data.party, ci = items(ct.id);
r = api('parties.verify', { id: ct.id, version: Store.get('mdm.party', ct.id).version, checks: all(ci) }, acc);
check('a cheque with no bank account entered cannot be verified', !r.ok && /banks: Enter the bank account shown on the cheque/.test(errOf(r)), r);

// ---- switched off
on('parties.read_documents', 'no'); const c0 = global.__OCR_CALLS;
r = api('parties.docAdd', { partyId: ct.id, documents: [Object.assign(file('agreement'), { kind: 'agreement' })] }, buyer);
check('with reading off, files are not read', r.ok && global.__OCR_CALLS === c0 && Store.find('mdm.party_document', d => d.party_id === ct.id && d.doc_kind === 'agreement')[0].read_status === 'off');
on('parties.verify_checklist', 'no');
r = api('parties.verify', { id: ks.id, version: Store.get('mdm.party', ks.id).version }, acc);
check('with the checklist off, verifying works as before', r.ok && Store.get('mdm.party', ks.id).verification === 'verified', r);

{
// ---- 24 Dec 2026: the PAN, account numbers and what a file shows in full for people who verify, masked for everyone else
on('parties.read_documents', 'yes');
const fb = ok(api('parties.save', Object.assign(party({ name: 'Full Traders', party_type: 'partnership', gstin: '', pan: 'AAAFF4321K', phone: '9847066777' }), {
  banks: [{ holder_name: 'Full Traders', account_no: '50100099998888', account_no_confirm: '50100099998888', ifsc: 'HDFC0001234', bank_name: 'HDFC Bank', is_primary: true }],
  documents: [Object.assign(file('PAN AAAFF4321K FULL TRADERS', 'image/jpeg'), { kind: 'pan_card' }), Object.assign(file('FULL TRADERS 50100099998888 HDFC0001234'), { kind: 'cancelled_cheque' })] }), mgr), 'full').party;
const vRow = api('verify.list', {}, acc).data.parties.parties.find(x => x.id === fb.id), docNo = (list, k) => list.find(d => d.kind === k).no;
check('Verify shows the PAN and account number in full', vRow.pan === 'AAAFF4321K' && vRow.banks[0].account_no === '50100099998888' && vRow.banks[0].ifsc === 'HDFC0001234', vRow);
check('…and the documents\' numbers', docNo(vRow.documents, 'pan_card') === 'AAAFF4321K' && docNo(vRow.documents, 'cancelled_cheque') === '50100099998888', vRow.documents);
const fa = api('parties.get', { id: fb.id }, acc).data.party, fs1 = api('parties.get', { id: fb.id }, mgr).data.party, fd = api('parties.docs', { partyId: fb.id }, buyer).data.documents;
check('the party page shows the PAN in full to Accounts, masked to Sales', fa.pan === 'AAAFF4321K' && fs1.pan === '******321K' && fs1.banks[0].account_no === '******8888', [fa.pan, fs1.pan]);
check('others see the documents\' numbers masked', docNo(fd, 'pan_card') === '******321K' && docNo(fd, 'cancelled_cheque') === '******8888', fd);
const pcard = Store.find('mdm.party_document', d => d.party_id === fb.id && d.doc_kind === 'pan_card')[0], wrong = JSON.stringify(dtDocReadMatch_({ doc_kind: 'pan_card' }, { pan: 'AAAFF4321K', legal: '' }, 'PAN AAAFF4322K'));
check('a different PAN on the file is kept masked and sealed', wrong.includes('******322K') && !wrong.includes('AAAFF4322K'), wrong);
const seen = tok => dtDocReadOut_(Object.assign({}, pcard, { read_found: wrong }), Auth.user(tok)).found.number;
check('…read in full by Accounts only', seen(acc).found[0] === 'AAAFF4322K' && seen(mgr).found[0] === '******322K' && !seen(mgr).sealed && !seen(acc).sealed);
const sealed0 = Store.get('mdm.party', fb.id).pan, form = api('parties.get', { id: fb.id }, dt).data.party;
r = api('parties.save', Object.assign({}, form, { address: Object.assign({}, form.address, { city: 'Thrissur' }), isCustomer: !!form.customer, isVendor: !!form.vendor, banks: form.banks.map(b => Object.assign({}, b, { account_no: '******' })) }), dt);
check('saving the form with the full PAN unchanged leaves the PAN alone', r.ok && form.pan === 'AAAFF4321K' && Store.get('mdm.party', fb.id).pan === sealed0, r);
}
done();
