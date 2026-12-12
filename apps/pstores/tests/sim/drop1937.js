// Drop 19.37: the edit log searched. A party Kerala Spices is saved and changed; searching "kerala spices" finds its entries,
// "kerala spices nobody" finds none (every word must match), and with no words the latest entries come, at most 200.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1937@demo.in', ['CLIENT_SUPER']), exec = addUser(dt, 'Asha', 'asha1937@demo.in', ['PURCHASE_EXEC']);
const c = ok(api('parties.save', party({ name: 'Kerala Spices', phone: '9847019371' }), exec), 'c').party;
let rows = ok(api('editlog.list', { q: 'kerala spices' }, sup), 'q');
check('searching "kerala spices" finds the party\'s entries', rows.length >= 1 && rows.every(r => /kerala spices/i.test(JSON.stringify(r))), rows.length);
check('every word must match: "kerala spices nobody" finds none', ok(api('editlog.list', { q: 'kerala spices nobody' }, sup), 'q2').length === 0);
rows = ok(api('editlog.list', {}, sup), 'all');
check('no words: the latest entries, newest first, at most 200', rows.length > 0 && rows.length <= 200 && rows[0].seq >= rows[rows.length - 1].seq);
check('the purchase executive may not read the edit log', !api('editlog.list', {}, exec).ok);
done();
