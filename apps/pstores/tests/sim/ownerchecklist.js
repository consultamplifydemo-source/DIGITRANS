// 18 Dec 2026: the Owner / Managing Director makes and changes checklists (Amplify decided, for every installation).
// The role held only the right to see them, so the Checklists tile did not show for the owner.
// pstores parity (main 4a20296): this app has no dispatch, so the owner's checklist is one for job work going out.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const own = addUser(dt, 'Anil Owner', 'owner.cl@demo.in', ['OWNER']);
const gm = addUser(dt, 'Gita Manager', 'gm.cl@demo.in', ['GM']);
const tiles = tok => ok(api('me', {}, tok), 'me').tiles.map(t => t.a);

check('the owner sees the Checklists tile', tiles(own).includes('checklists'), tiles(own));
const cl = ok(api('checklists.saveAny', { kind: 'job_work_out', scope: 'all', name: 'Owner job work check', params: [
  { parameter: 'Quantity matches the bill', kind: 'yes_no', mandatory: true }] }, own), 'save');
check('the owner saves a checklist', cl && cl.version === 1 && cl.params.length === 1, cl);
const r = api('checklists.retire', { id: cl.id }, own);
check('the owner retires a checklist', r.ok, r);
check('the GM still does not make checklists', !tiles(gm).includes('checklists'));
done();
