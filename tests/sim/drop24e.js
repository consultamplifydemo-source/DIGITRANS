// Drop 24 (item 6): the storekeeper sees no RFQs or rate contracts and has the gate; the Purchase executive still sees RFQs.
const { check, signInAs, addUser, done } = require('./lib.js');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sk = addUser(dt, 'Sunil Storekeeper', 'sunil24e@demo.in', ['STOREKEEPER']);
const px = addUser(dt, 'Priya Purchase', 'priya24e@demo.in', ['PURCHASE_EXEC']);
const tiles = t => ((api('me', {}, t).data || {}).tiles || []).map(x => x.a || x.id);
const sT = tiles(sk), pT = tiles(px);
check('storekeeper has no rfq tile', sT.indexOf('rfq') < 0, sT);
check('storekeeper has no contracts tile', sT.indexOf('contracts') < 0, sT);
check('storekeeper has the gate tile', sT.indexOf('gate') >= 0, sT);
const code = c => (((api(c, {}, sk) || {}).errors || [])[0] || {}).code;
check('rfq.list is refused', !api('rfq.list', {}, sk).ok && code('rfq.list') === 'no_access', api('rfq.list', {}, sk));
check('contracts.list is refused', !api('contracts.list', {}, sk).ok && code('contracts.list') === 'no_access', api('contracts.list', {}, sk));
check('gate.expected works', api('gate.expected', {}, sk).ok, api('gate.expected', {}, sk));
check('purchase executive still sees RFQs', pT.indexOf('rfq') >= 0 && api('rfq.list', {}, px).ok, pT);
done();
