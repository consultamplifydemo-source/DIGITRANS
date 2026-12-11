// Drop 17.4: any number of contact people under a party, each with a purpose; documents go first to the person who deals with them.
require('./drop4.js');
const { check, addUser, editParty, party, done } = require('./lib.js');
console.log('--- Drop 17.4: contact people');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const errOf = r => (r.errors || []).map(e => (e.field || '') + ': ' + e.message).join(' | ');
const u0 = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
Store.apply('mdm.user', [], [{ id: u0.id, row: Object.assign({}, u0, { pin_hash: dtHashSecret_('111222', u0.pin_salt || 's'), pin_salt: u0.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
Store._memo = {}; const dt = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }), 'dt').token;
const mgr = addUser(dt, 'Ravi Sales', 'ravi174@demo.in', ['SALES_MGR']), acc = addUser(dt, 'Bindu Accounts', 'bindu174@demo.in', ['ACC_MGR']);
const person = (name, designation, purpose, mobile, email, main) => ({ name, designation, purpose, is_primary: !!main, mobile: { country_code: 'IN', value: mobile || '' }, email: { value: email || '' } });
const base = o => Object.assign(party({ name: 'Kochi Mills', phone: '9847077701' }), { points: [{ channel: 'mobile', country_code: 'IN', value: '9847077701', label: 'office', is_primary: true }, { channel: 'email', value: 'office@kochimills.in', label: 'office', is_primary: true }] }, o || {});

// ---- checks
let r = api('parties.save', base({ contacts: [person('Anil', 'Owner', 'general', '9847077702', '', true), person('', 'Accountant', 'accounts', '', 'acc@kochimills.in')] }), mgr);
check('a contact person needs a name', !r.ok && /contact1_name: msg.required/.test(errOf(r)), r);
r = api('parties.save', base({ contacts: [person('Anil', 'Owner', 'general', '9847077702', '', true), person('Beena', 'Accountant', 'accounts', '9847077702')] }), mgr);
check('the same mobile for two contact people is refused', !r.ok && /contact1_mobile: Entered twice/.test(errOf(r)), r);
r = api('parties.save', base({ contacts: [person('Anil', 'Owner', 'general', '', 'anil@', true)] }), mgr);
check('an e-mail address is checked', !r.ok && /contact0_email: Check the email address/.test(errOf(r)), r);
r = api('parties.save', base({ contacts: [person('Anil', 'Owner', 'general', '', '', true), person('', '', 'general'), person('Beena', 'Accountant', 'accounts', '', 'beena@')] }), mgr);
check('a blank row is skipped and keeps each row in its place for errors', !r.ok && /contact2_email/.test(errOf(r)) && !/contact1_/.test(errOf(r)), r);

// ---- saved
r = api('parties.save', base({ contacts: [
  person('Anil Kumar', 'Managing partner', 'general', '9847077702', 'anil@kochimills.in'),
  person('Beena', 'Chief accountant', 'accounts', '9847077703', 'accounts@kochimills.in', true),
  person('Chacko', 'Purchase manager', 'purchase', '9847077704', 'purchase@kochimills.in'),
  person('Deepa', 'Stores in charge', 'dispatch', '', 'stores@kochimills.in')] }), mgr);
check('a party with four contact people saves', r.ok, r);
const km = r.data.party;
check('all four come back, the starred one first', km.contacts.length === 4 && km.contacts[0].name === 'Beena' && km.contacts[0].is_primary && km.contacts.filter(k => k.is_primary).length === 1, km.contacts.map(k => k.name));
check('each keeps its designation and purpose', km.contacts.find(k => k.name === 'Chacko').designation === 'Purchase manager' && km.contacts.find(k => k.name === 'Chacko').purpose === 'purchase');
check('their mobiles are kept in international form', km.contacts.find(k => k.name === 'Anil Kumar').mobile.e164 === '+919847077702');
check('the main contact is still given as before', km.contact.name === 'Beena');
check('the party\'s own phones and emails stay its own', km.points.length === 2 && km.points.every(p => !p.party_contact_id));

// ---- a duplicate party found through a contact person's mobile
r = api('parties.save', party({ name: 'Mills Again', phone: '9847077704' }), mgr);
check('a new party with a contact person\'s mobile is shown as a possible duplicate', r.ok && r.data.duplicates && r.data.duplicates[0].partyId === km.id, r.data);

// ---- edit: change one, remove one, add one
const g = ok(api('parties.get', { id: km.id, noLookups: true }, mgr), 'g').party;
const list = g.contacts.map(k => Object.assign({}, k));
list.find(k => k.name === 'Deepa').remove = true;
list.find(k => k.name === 'Chacko').designation = 'Head of purchase';
list.push(person('Elsa', 'Sales coordinator', 'sales', '9847077705', 'sales@kochimills.in'));
r = api('parties.save', Object.assign(base(), { id: km.id, version: g.version, points: g.points, address: g.address, contacts: list }), mgr);
check('the list saves with a change, a removal and an addition', r.ok, r);
let now = r.ok ? r.data.party.contacts : [];
check('…Deepa is gone, Elsa is there, Chacko changed', now.length === 4 && !now.some(k => k.name === 'Deepa') && now.some(k => k.name === 'Elsa') && now.find(k => k.name === 'Chacko').designation === 'Head of purchase', now.map(k => k.name));
check('…the removed person\'s e-mail is no longer offered', !dtPdfEmails_(km.id).some(x => x.email === 'stores@kochimills.in'));
r = editParty(mgr, km.id, b => { b.contact.designation = 'Finance head'; });
check('a save sending only the main contact (as before) keeps the others', r.ok && r.data.party.contacts.length === 4 && r.data.party.contacts[0].designation === 'Finance head', r.ok ? r.data.party.contacts.map(k => k.name + '/' + k.designation) : r);

// ---- sending documents: the person who deals with it first
const inv = Store.all('sales.invoice').find(i => i.invoice_no === 'INV/2026-27/0001'), cust = inv.customer_party_id;
const cg = ok(api('parties.get', { id: cust, noLookups: true }, mgr), 'cg').party;
r = api('parties.save', Object.assign(base(), { id: cust, version: cg.version, name: cg.name, legal_name: cg.legal_name, gstin: cg.gstin, party_type: cg.party_type, business_category_id: cg.business_category_id, address: cg.address,
  points: cg.points.concat([{ channel: 'email', value: 'sharma@traders.in', label: 'office', is_primary: true }]), customer: cg.customer, isCustomer: true,
  contacts: cg.contacts.concat([person('Mohan', 'Accounts', 'accounts', '', 'mohan@traders.in'), person('Suresh', 'Buyer', 'purchase', '', 'suresh@traders.in')]) }), mgr);
check('the customer of the bill gets an accounts and a purchase contact', r.ok, r);
let info = ok(api('pdf.info', { kind: 'tax_invoice', id: inv.id }, acc), 'pi');
const picked = info.emails.filter(x => x.pick).map(x => x.email);
check('a bill is ticked for the accounts contact only', JSON.stringify(picked) === JSON.stringify(['mohan@traders.in']), info.emails);
check('…every other address is still offered, with who and what they deal with', info.emails.some(x => x.email === 'sharma@traders.in' && !x.pick) && info.emails.find(x => x.email === 'suresh@traders.in').purpose === 'purchase' && info.emails.find(x => x.email === 'mohan@traders.in').who === 'Mohan, Accounts');
info = ok(api('pdf.info', { kind: 'statement', id: cust, to: '2027-03-31' }, acc), 'ps');
check('a statement too goes to accounts', info.emails.filter(x => x.pick).map(x => x.email).join() === 'mohan@traders.in');
const so = Store.all('sales.sales_order').find(o => o.customer_party_id === cust);
info = ok(api('pdf.info', { kind: 'sales_order', id: so.id }, mgr), 'po');
check('an order, with no sales contact there, goes to the party\'s main address', info.emails.filter(x => x.pick).map(x => x.email).join() === 'sharma@traders.in', info.emails);

// ---- the customer card lists the people
const cc = ok(api('crm.customer', { partyId: km.id }, mgr), 'cc').party.people;
check('the customer card lists the contact people, the main one first, with phone and purpose', cc.length === 4 && cc[0].main && cc.find(k => k.name === 'Elsa').phone === '+919847077705' && cc.find(k => k.name === 'Elsa').purpose === 'sales', cc);
done();
