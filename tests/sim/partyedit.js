// 12 Dec 2026 (found in the Purchase & Stores app, a21af1e, and here too): (1) a vendor or customer editor without mdm.party.edit
// (the purchase executive) could type a new trade name, legal name, legal form, GST number, PAN or MSME on a party: the save kept the
// old value without a word and said Saved. The server now refuses each on its field and the form shows them read-only to such a
// person; the address and the role's own fields stay editable. (2) The party form has no Udyam box, so every edit from it wiped an
// imported Udyam number (MSME-1 needs it); it is kept when not sent.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const fs = require('fs'), path = require('path');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const pexec = addUser(dt, 'Priya Purchase', 'priya.pe@demo.in', ['PURCHASE_EXEC']);
const acc = addUser(dt, 'Meera Accounts', 'meera.pe@demo.in', ['ACC_MGR']);
check('the purchase executive edits vendors but not parties', (() => { const u = Auth.user(pexec); return u.can('mdm.vendor.edit') && !u.can('mdm.party.edit'); })());
check('Accounts edits parties', Auth.user(acc).can('mdm.party.edit'));

const V = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '', phone: '9847011001', customer: false, vendor: true }), pexec), 'v').party;
const field = (r, f) => !r.ok && (r.errors || []).some(e => e.field === f);
let r = editParty(pexec, V.id, b => { b.name = 'Sharma Traders Kochi'; });
check('the purchase executive changing the trade name is refused on it, not answered Saved', field(r, 'name'), r);
check('…and nothing changed', Store.get('mdm.party', V.id).name === 'Sharma Traders');
r = editParty(pexec, V.id, b => { b.legal_name = 'Sharma Traders Private Limited'; });
check('…the legal name likewise', field(r, 'legal_name'), r);
r = editParty(pexec, V.id, b => { b.party_type = 'company'; });
check('…the legal form likewise', field(r, 'party_type'), r);
r = editParty(pexec, V.id, b => { b.gstin = '32ABCPS1234K1Z5'; b.gst_registration = 'regular'; });
check('…the GST number likewise', field(r, 'gstin'), r);
r = editParty(pexec, V.id, b => { b.pan = 'ABCPS1234K'; });
check('…the PAN likewise', field(r, 'pan'), r);
r = editParty(pexec, V.id, b => { b.msme_category = 'micro'; });
check('…the MSME category likewise', field(r, 'msme_category'), r);
r = editParty(pexec, V.id, b => { b.address = Object.assign({}, b.address, { address_line1: 'Broadway 7' }); });
check('the purchase executive may still change the address', r.ok && Store.find('mdm.party_address', a => a.party_id === V.id && !a.deleted_at)[0].address_line1 === 'Broadway 7', r);
r = editParty(acc, V.id, b => { b.name = 'Sharma Traders Kochi'; });
check('Accounts changes the trade name', r.ok && Store.get('mdm.party', V.id).name === 'Sharma Traders Kochi', r);

// the form: identity fields read-only for such a person
const page = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
const pf = /var rid = !isNew && !can\.party && !x\.canFix \? ' disabled' : ro;/.test(page) && ['p_name', 'p_legal_name', 'p_party_type', 'p_gstin', 'p_pan', 'p_msme_category'].every(id => new RegExp("'" + id + "'[^\\n]*?\\brid\\b").test(page));
check('the party form shows trade name, legal name, legal form, GST number, PAN and MSME read-only to a role editor', pf);

// (2) the Udyam number
const co = Store.get('mdm.party', V.id);
Store.apply('mdm.party', [], [{ id: co.id, row: Object.assign({}, co, { msme_category: 'micro', udyam_no: 'UDYAM-KL-07-0012345' }) }]); Store.forget('mdm.party');
r = editParty(acc, V.id, b => { b.address = Object.assign({}, b.address, { city: 'Ernakulam' }); });
check('an edit from the screen keeps the Udyam number', r.ok && Store.get('mdm.party', V.id).udyam_no === 'UDYAM-KL-07-0012345', [r.ok, Store.get('mdm.party', V.id).udyam_no]);
r = editParty(acc, V.id, b => { b.udyam_no = 'UDYAM-KL-07-0099999'; });
check('a Udyam number sent is saved', r.ok && Store.get('mdm.party', V.id).udyam_no === 'UDYAM-KL-07-0099999', r);
done();
