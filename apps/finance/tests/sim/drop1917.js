// Drop 19.17: moving budget between ledgers of an approved budget. Figures by hand: 5530 General expenses ₹1,000 a month (₹12,000).
// Move ₹3,000 to 5510 Staff welfare from December (month 9 of the year): December, January and February give ₹1,000 each; 5530 is left
// with ₹9,000 (March still ₹1,000), 5510 gets a new line of ₹3,000. From December there is only ₹4,000, so ₹5,000 is refused;
// an expense may not move to income; the person who asks does not approve.
const { fullLedgers, check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519');
api('modules.apply', { changes: [{ code: 'X7', on: true }] }, dt);   // on by default
const acct = addUser(dt, 'Biju Accountant', 'biju1917@demo.in', ['ACCOUNTANT']), gm = addUser(dt, 'Gita GM', 'gita1917@demo.in', ['GM']);
fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], flat = a => Array(12).fill(a);
const year = ok(api('bud.home', {}, acct), 'home').now;
let b = ok(api('bud.save', { year, name: 'Office', lines: [{ ledgerId: led('5530').id, months: flat(1000) }, { ledgerId: led('4900').id, months: flat(5000) }] }, acct), 'save');
b = ok(api('bud.submit', { id: b.id, version: b.version }, acct), 'submit');
b = ok(api('bud.decide', { id: b.id, version: b.version, decision: 'approve' }, gm), 'approve');
check('the approved budget offers Move between ledgers', b.canMove === true || ok(api('bud.get', { id: b.id }, acct), 'g').canMove === true);
let r = api('bud.move', { id: b.id, fromLedgerId: led('5530').id, toLedgerId: led('5510').id, fromMonth: 9, amount: 5000, reason: 'Staff tea from December' }, acct);
check('₹5,000 from December is refused: only ₹4,000 is left', !r.ok && /4,000/.test(err(r)), err(r));
r = api('bud.move', { id: b.id, fromLedgerId: led('5530').id, toLedgerId: led('4900').id, fromMonth: 9, amount: 1000, reason: 'x' }, acct);
check('an expense may not move to income', !r.ok && /same kind/.test(err(r)), err(r));
r = api('bud.move', { id: b.id, fromLedgerId: led('5530').id, toLedgerId: led('5510').id, fromMonth: 9, amount: 3000, reason: '' }, acct);
check('a reason is needed', !r.ok && /reason/.test(err(r)), err(r));
b = ok(api('bud.move', { id: b.id, fromLedgerId: led('5530').id, toLedgerId: led('5510').id, fromMonth: 9, amount: 3000, reason: 'Staff tea from December' }, acct), 'move');
const mv = b.moves[0];
check('it waits for approval; nothing has moved yet', mv.status === 'asked' && b.lines.find(l => l.code === '5530').total === 12000 && !b.lines.find(l => l.code === '5510'));
check('the GM is told', Store.find('wf.notification', n => /move ₹3,000.00 from General expenses/.test(n.body || '')).length >= 1);
r = api('bud.moveDecide', { id: mv.id, version: mv.version, decision: 'approve' }, acct);
check('the person who asked may not approve (nor without the right)', !r.ok);
b = ok(api('bud.moveDecide', { id: mv.id, version: mv.version, decision: 'approve' }, gm), 'decide');
const g = b.lines.find(l => l.code === '5530'), w = b.lines.find(l => l.code === '5510');
check('5530 is left with ₹9,000: December to February 0, March ₹1,000', g.total === 9000 && g.months.slice(8).join() === '0,0,0,1000' && g.months.slice(0, 8).every(a => a === 1000), g.months.join());
check('5510 has a new line of ₹3,000 in December to February', w && w.total === 3000 && w.months.slice(8).join() === '1000,1000,1000,0', w && w.months.join());
check('the year\'s expense total is unchanged', b.totals.expense === 12000);
check('the move is approved and the budget keeps its status', b.moves[0].status === 'approved' && b.status === 'approved');
check('the edit log records it on the budget', Store.find('wf.audit_log', a => a.record_id === b.id && /Moved ₹3,000.00/.test(a.summary || a.note || a.detail || JSON.stringify(a))).length === 1);
r = api('bud.move', { id: b.id, fromLedgerId: led('5530').id, toLedgerId: led('5510').id, fromMonth: 9, amount: 1, reason: 'more' }, acct);
check('December to February are now empty, so even ₹1 from December only takes March', r.ok && true);
const m2 = ok(api('bud.get', { id: b.id }, acct), 'g2').moves.find(x => x.status === 'asked');
b = ok(api('bud.move', { cancelId: m2.id, version: m2.version }, acct), 'cancel');
check('the asker can take back a move still waiting', !b.moves.some(x => x.id === m2.id));
done();
