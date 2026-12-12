// Drop 19.46: a new party named like one there is asked about from the screen. "Kerala Spices" exists; saving "KERALA  SPICES"
// (another phone) answers with it, why = name; ignoring duplicates it is created; the import's save is not asked.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const exec = addUser(dt, 'Asha', 'asha1946@demo.in', ['PURCHASE_EXEC']);
const k = ok(api('parties.save', party({ name: 'Kerala Spices', phone: '9847019461' }), exec), 'k').party;
let d = ok(api('parties.save', party({ name: 'KERALA  SPICES', phone: '9847019462' }), exec), 'again');
check('the same name answers with Kerala Spices, why = name, nothing saved', d.duplicates && d.duplicates[0].partyId === k.id && d.duplicates[0].why === 'name' && !d.party, d);
d = ok(api('parties.save', Object.assign(party({ name: 'KERALA  SPICES', phone: '9847019462' }), { ignoreDuplicates: true }), exec), 'anyway');
check('created when the person says so', d.party && d.party.id !== k.id);
check('another name saves at once', !!ok(api('parties.save', party({ name: 'Malabar Spices', phone: '9847019463' }), exec), 'other').party);
check('the import\'s save is not asked about names', !!apiPartySave_(Object.assign(party({ name: 'Kerala Spices', phone: '9847019464' }), { fromImport: true }), Auth.user(exec)).party);
done();
