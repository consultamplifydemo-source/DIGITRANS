// Drop 23.4: only the GST number makes a party unique. A party sharing a PAN, phone or e-mail with another is a separate party when both
// carry GST numbers and they differ (one business registered in several states, or a proprietor with several businesses).
// It is saved; for a company, LLP, partnership or the like the person is warned (a note), for a proprietor or an individual not.
// The same GST number is still a duplicate; so is a match where either side has no GST number. The import follows the same rule.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sa = addUser(dt, 'Ravi', 'ravi234@demo.in', ['CLIENT_SUPER']);
const gstin = (pan, st) => { const g = st + pan + '1Z'; return g + dtGstinCheck_(g); };
const KA = { state: '29', city: 'Bengaluru', pin: '560001' }, AS = { state: '18', city: 'Guwahati', pin: '781001' }, KL = { state: '32', city: 'Kochi', pin: '682016' };

// a company in three states: same PAN, same phone, three GST numbers
const CP = 'AAACC5378C';
const a = api('parties.save', party(Object.assign({ name: 'Control Print Kerala', party_type: 'company', pan: CP, gstin: gstin(CP, '32'), phone: '9845075580', vendor: true }, KL)), sa);
check('the first registration is saved', a.ok && a.data.party, a);
let b = api('parties.save', party(Object.assign({ name: 'Control Print Karnataka', party_type: 'company', pan: CP, gstin: gstin(CP, '29'), phone: '9845075580', vendor: true }, KA)), sa);
check('a second GST registration of the same company is saved as its own party', b.ok && b.data.party && !b.data.duplicates, b);
check('… with a warning naming the party it shares its PAN and phone with', b.ok && (b.notes || []).some(n => /Control Print Kerala/.test(n)), b.notes);
const sameG = api('parties.save', party(Object.assign({ name: 'Control Print again', party_type: 'company', pan: CP, gstin: gstin(CP, '29'), phone: '9845075581', vendor: true }, KA)), sa);
check('the same GST number is still a duplicate', sameG.ok && sameG.data.duplicates && sameG.data.duplicates[0].why === 'gstin' && !sameG.data.party, sameG);

// a proprietor with two businesses: one PAN, two GST numbers, no warning
const PP = 'AKDPP3728M';
ok(api('parties.save', party(Object.assign({ name: 'Regent Poly Packs', pan: PP, gstin: gstin(PP, '32'), phone: '9447458662', vendor: true }, KL)), sa), 'p1');
const p2 = api('parties.save', party(Object.assign({ name: 'Regent Agencies', pan: PP, gstin: gstin(PP, '29'), phone: '9447458663', vendor: true }, KA)), sa);
check('a proprietor\'s second business with its own GST number is saved', p2.ok && p2.data.party, p2);
check('… without a warning', p2.ok && !(p2.notes || []).length, p2.notes);

// no GST number on one side: nothing tells them apart, so it stays a duplicate
const noG = api('parties.save', party(Object.assign({ name: 'Regent Traders', pan: PP, phone: '9447458664', vendor: true }, KL)), sa);
check('a new party without a GST number sharing the PAN is a duplicate', noG.ok && noG.data.duplicates && !noG.data.party, noG);
ok(api('parties.save', party(Object.assign({ name: 'Malabar Stores', phone: '9447001234', vendor: true }, KL)), sa), 'unreg');
const vsUnreg = api('parties.save', party(Object.assign({ name: 'Malabar Stores Karnataka', party_type: 'company', pan: 'AAACM4321K', gstin: gstin('AAACM4321K', '29'), phone: '9447001234', vendor: true }, KA)), sa);
check('a registered party sharing a phone with an unregistered one is a duplicate', vsUnreg.ok && vsUnreg.data.duplicates && !vsUnreg.data.party, vsUnreg);

// the import: the three registrations of one company in one file all come in
const cat = Store.all('mdm.business_category').find(c => c.name === 'Paper, printing and packaging').name;
const IP = 'AAACJ7777Q', row = (st, city, pin, state) => ({ name: 'Jamespack ' + city, party_type: 'company', business_category: cat, gstin: gstin(IP, st), pan: IP, mobile: '9446937422',
  email: 'sales@jamespack.in', address_line1: 'Industrial Estate', city, state, pin_code: pin, vendor_category: 'goods_supplier' });
const rows = [row('32', 'Kochi', '682016', 'Kerala'), row('29', 'Bengaluru', '560001', 'Karnataka'), row('18', 'Guwahati', '781001', 'Assam')];
const r = api('imports.run', { kind: 'vendors', rows, firstRow: 3, fileName: 'v.xlsx' }, sa);
check('three registrations of one company import from one file', r.ok && r.data.ok === 3 && r.data.failed === 0, r.ok ? r.data : r);
check('… and the import warns about the shared PAN', r.ok && (r.notes || []).some(n => /Jamespack/.test(n)), r.notes);
const again = api('imports.run', { kind: 'vendors', rows, firstRow: 3, fileName: 'v.xlsx' }, sa);
check('importing the same file again adds nothing (same GST numbers)', again.ok && again.data.ok === 0 && again.data.failed === 3, again.ok ? again.data : again);
done();
