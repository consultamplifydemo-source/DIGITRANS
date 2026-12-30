// pstores pass 1 (12 Dec 2026): faults found by running the full system's suites against this app.
// (1) The Checks page offered events this app's server refuses (dispatch, return inspection, gate out, document out) and opened on
//     dispatch, so it answered "Pick when the check is done" on opening; New checklist started on dispatch too.
// (2) A purchase executive (vendor editor without mdm.party.edit) could type a new name, GST number or PAN on a vendor: the screen
//     let it, the server dropped it without a word and answered saved. Now the screen shows them read-only and the server refuses them.
// (3) The Udyam number (imported; MSME-1 needs it) was wiped by any edit from the screen, which has no Udyam box.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const fs = require('fs'), path = require('path');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const page = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');

// (1) the Checks page's events
const ev = eval(/var CHECK_EVENTS = (\[[^\]]*\])/.exec(page)[1]);
check('every event on the Checks page is one the server checks', ev.length > 0 && ev.every(k => CHECK_KINDS_.indexOf(k) >= 0 && CHECK_REFS_[k]), ev);
check('the Checks page opens on one of them', /S\.ckK = CHECK_EVENTS\.indexOf\(S\.ckK\) < 0 \? CHECK_EVENTS\[0\]/.test(page));
const nk = /S\.clEd=\{kind:\\'([a-z_]+)\\'/.exec(page);
check('New checklist starts on an event the server takes', nk && CHECK_KINDS_.indexOf(nk[1]) >= 0, nk && nk[1]);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sk = addUser(dt, 'Chandran Stores', 'chandran.p1@demo.in', ['STOREKEEPER']);
ev.forEach(k => { const r = api('checks.refs', { kind: k }, dt); check('checks.refs answers for ' + k, r.ok, r); });

// (2) the vendor's identity
const pexec = addUser(dt, 'Priya Purchase', 'priya.p1@demo.in', ['PURCHASE_EXEC']);
const acc = addUser(dt, 'Meera Accounts', 'meera.p1@demo.in', ['ACC_MGR']);
const V = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847011001' }), pexec), 'v').party;
let r = editParty(pexec, V.id, b => { b.name = 'Sharma Traders Kochi'; });
check('the purchase executive changing the vendor\'s name is refused on the name, not answered saved', !r.ok && r.errors.some(e => e.field === 'name'), r);
check('…and nothing changed', Store.get('mdm.party', V.id).name === 'Sharma Traders');
r = editParty(pexec, V.id, b => { b.gstin = '32ABCDE1234F2Z4'; });
check('…the GST number likewise', !r.ok && r.errors.some(e => e.field === 'gstin'), r);
r = editParty(pexec, V.id, b => { b.address = Object.assign({}, b.address, { address_line1: 'Broadway 7' }); });
check('the purchase executive may still change the address', r.ok && Store.find('mdm.party_address', a => a.party_id === V.id && !a.deleted_at)[0].address_line1 === 'Broadway 7', r);
r = editParty(acc, V.id, b => { b.name = 'Sharma Traders Kochi'; });
check('Accounts changes the name', r.ok && Store.get('mdm.party', V.id).name === 'Sharma Traders Kochi', r);
const pf = /var rid = !isNew && !can\.party && !x\.canFix \? ' disabled' : ro;/.test(page) && ['p_name', 'p_legal_name', 'p_party_type', 'p_gstin', 'p_pan', 'p_msme_category'].every(id => new RegExp("'" + id + "'[^\\n]*?\\brid\\b").test(page));
check('the vendor form shows name, legal form, GST number, PAN and MSME read-only to a vendor editor', pf);

// (3) Udyam
const co = Store.get('mdm.party', V.id);
Store.apply('mdm.party', [], [{ id: co.id, row: Object.assign({}, co, { msme_category: 'micro', udyam_no: 'UDYAM-KL-07-0012345' }) }]); Store.forget('mdm.party');
r = editParty(acc, V.id, b => { b.address = Object.assign({}, b.address, { city: 'Ernakulam' }); });
check('an edit from the screen keeps the Udyam number', r.ok && Store.get('mdm.party', V.id).udyam_no === 'UDYAM-KL-07-0012345', [r.ok, Store.get('mdm.party', V.id).udyam_no]);
done();
