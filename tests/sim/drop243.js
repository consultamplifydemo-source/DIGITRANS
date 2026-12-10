// Drop 24.3: Find that is fast, predictive and forgiving. The shared engine of Index.html (the block between FIND-ENGINE-START and
// FIND-ENGINE-END) is run here on its own: words in any order, punctuation ignored, one typo forgiven, Hindi and Malayalam, digits with
// spaces, best matches first, the matched part marked, archived rows left out unless asked for, kept lists for 5 minutes and dropped by a
// save; and 5,000 rows answered in well under 30 ms a query.
const fs = require('fs'), path = require('path'), vm = require('vm');
let failures = 0;
const check = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 400))); if (!cond) failures++; };
const page = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
const a = page.indexOf('/* FIND-ENGINE-START'), b = page.indexOf('/* FIND-ENGINE-END */');
check('the engine block is in the page', a > 0 && b > a);
const calls = [], quiet = [];
const box = { value: '' };
const ctx = {
  S: { page: 'parties', token: 't' }, console,
  esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  ms: () => '', T: (k, d) => d, debounceT: 0, setTimeout: (f) => 0, clearTimeout: () => {},
  $: sel => sel === '#pq' ? box : sel === '#pq_sg' ? { innerHTML: '' } : null, v: id => id === 'pq' ? box.value.trim() : '',
  call: (action, p, done) => { calls.push([action, p]); done(ctx.__answer(action, p)); },
  google: { script: { run: { withSuccessHandler(s) { this.s = s; return this; }, withFailureHandler() { return this; }, api(a, p) { quiet.push([a, p]); this.s({ ok: true, data: ctx.__answer(a, p) }); } } } },
  document: { activeElement: null }, Date,
  quietCall: (a, p, done) => { quiet.push([a, p]); done(ctx.__answer(a, p)); }
};
ctx.__answer = () => [];
vm.createContext(ctx); vm.runInContext(page.slice(a, b), ctx);
const E = ctx;
const spec = { f: ['name', 'code', 'phone'], say: 'name' };
const rows = () => [
  { id: '1', name: 'A.B. Tec Engineers', code: 'P1', phone: '+91 98470 12345' },
  { id: '2', name: 'Rod, steel 12 mm', code: 'RS12' },
  { id: '3', name: 'Steel rack', code: 'SR' },
  { id: '4', name: 'Wooden rack', code: 'WR' },
  { id: '5', name: 'स्टील रैक', code: 'H1' },
  { id: '6', name: 'സ്റ്റീൽ റാക്ക്', code: 'M1' },
  { id: '7', name: 'Rack for steel pipes', code: 'RP' },
  { id: '8', name: 'Stainless steel rod (SS-304)', code: 'SS304' }
];
const names = (q, r) => E.findMatch(spec, r || rows(), q).map(x => x.name);
check('abtec finds A.B. Tec', names('abtec').includes('A.B. Tec Engineers'), names('abtec'));
check('"a.b. tec" finds it too', names('a.b. tec')[0] === 'A.B. Tec Engineers', names('a.b. tec'));
check('rod steel finds "Rod, steel" (any order, comma ignored)', names('rod steel').includes('Rod, steel 12 mm') && names('steel rod').includes('Rod, steel 12 mm'), names('rod steel'));
check('stell finds steel (one letter wrong)', names('stell').includes('Steel rack') && names('stell').includes('Rod, steel 12 mm'), names('stell'));
check('one letter missing, added or two swapped', names('stel rack').includes('Steel rack') && names('steeel').includes('Steel rack') && names('setel').includes('Steel rack'), [names('stel rack'), names('steeel'), names('setel')]);
check('no typo forgiven under 4 letters', names('rak').length === 0, names('rak'));
check('typos only when nothing matches exactly', names('steel').every(n => /steel/i.test(n)), names('steel'));
check('every word must match', names('steel wooden').length === 0, names('steel wooden'));
// ranking: the name starting with the query first, then words at a word's start, then inside, then typos; ties by the shorter name
const rk = names('steel');
check('rank: the name starting with the query first', rk[0] === 'Steel rack', rk);
check('rank: start of a word before inside a word', names('rack').indexOf('Rack for steel pipes') === 0 && names('rack').indexOf('Steel rack') < names('rack').length, names('rack'));
const inside = E.findMatch({ f: ['name'], say: 'name' }, [{ id: 'x', name: 'Bookrack' }, { id: 'y', name: 'Big rack' }], 'rack').map(x => x.name);
check('rank: a word starting with it before one with it inside', inside[0] === 'Big rack', inside);
check('rank: ties go to the shorter name', names('rack')[1] === 'Steel rack' && names('rack')[2] === 'Wooden rack', names('rack'));
const twin = [{ id: 'b', name: 'Blue rack' }, { id: 'g', name: 'Grey rack' }], sp1 = { f: ['name'], say: 'name' };
check('rank: as listed when nothing else differs', E.findMatch(sp1, twin, 'rack').map(x => x.id).join() === 'b,g');
check('rank: then the most recently used (Grey used last comes first)', E.findMatch(sp1, twin, 'rack', { g: 0 }).map(x => x.id).join() === 'g,b', E.findMatch(sp1, twin, 'rack', { g: 0 }));
const tie = E.findMatch({ f: ['name'], say: 'name' }, [{ id: 'a', name: 'Pipe A' }, { id: 'b', name: 'Pipe B' }], 'pipe', { b: 0 }).map(x => x.name);
check('rank: of two equal names, the one used last first', tie[0] === 'Pipe B', tie);
check('no words: the list as it came', E.findMatch(spec, rows(), '  ').map(x => x.id).join() === '1,2,3,4,5,6,7,8');
check('Hindi letters are kept and found', names('स्टील')[0] === 'स्टील रैक', names('स्टील'));
check('Malayalam letters are kept and found', names('റാക്ക്')[0] === 'സ്റ്റീൽ റാക്ക്', names('റാക്ക്'));
check('a number typed with spaces is found', names('98470 12345')[0] === 'A.B. Tec Engineers' && names('9847012345')[0] === 'A.B. Tec Engineers', names('98470 12345'));
check('brackets and hyphens ignored: ss304 and "ss 304"', names('ss304')[0] === 'Stainless steel rod (SS-304)' && names('ss 304')[0] === 'Stainless steel rod (SS-304)', names('ss 304'));
check('no typo forgiven in a number: 9847012346 does not find 9847012345', names('9847012346').length === 0, names('9847012346'));
check('nor a number one digit short or long', names('984701234').length === 1 && names('98470123456').length === 0, [names('984701234'), names('98470123456')]);
check('two letters are not matched across words (ds is not rod steel)', names('ds').length === 0, names('ds'));
check('three letters are (dst finds rod steel? no: abt finds A.B. Tec)', names('abt')[0] === 'A.B. Tec Engineers', names('abt'));
check('normalising: lower case, dots gone, marks to spaces', E.findNorm('  A.B.  Tec-Ltd/(Kochi), ') === 'ab tec ltd kochi', E.findNorm('  A.B.  Tec-Ltd/(Kochi), '));
// the matched part marked, safely
check('the match is marked', E.findMark('Steel rack', 'stee') === '<mark>Stee</mark>l rack', E.findMark('Steel rack', 'stee'));
check('marked across dots: A.B. for "ab"', E.findMark('A.B. Tec', 'ab') === '<mark>A.B</mark>. Tec', E.findMark('A.B. Tec', 'ab'));
check('two words marked', E.findMark('Rod, steel', 'steel rod') === '<mark>Rod</mark>, <mark>steel</mark>', E.findMark('Rod, steel', 'steel rod'));
check('marking escapes what it shows', E.findMark('<b>Rack</b> & co', 'rack') === '&lt;b&gt;<mark>Rack</mark>&lt;/b&gt; &amp; co', E.findMark('<b>Rack</b> & co', 'rack'));
check('no words: escaped only', E.findMark('a<b', '') === 'a&lt;b');
// archived rows: never without the box
const listA = [{ id: '1', name: 'Live one' }, { id: '2', name: 'Old one', archived: true }, { id: '3', name: 'Older one', _archived: true }];
let got = null;
ctx.__answer = (act, p) => listA.map(r => Object.assign({}, r));
E.FIND_SPEC_['parties.list'] = { f: ['name'], cap: 200, say: 'name' };
box.value = ''; E.findCall('parties.list', { role: '', archived: false }, 'pq', r => { got = r; });
check('without Include archived: no archived rows in the list', got.map(r => r.name).join() === 'Live one', got);
box.value = 'one'; E.findCall('parties.list', { role: '', archived: false }, 'pq', r => { got = r; });
check('nor in what is found as one types', got.map(r => r.name).join() === 'Live one', got);
box.value = ''; E.findCall('parties.list', { role: '', archived: true }, 'pq', r => { got = r; });
check('with Include archived: the archived rows too', got.length === 3, got);
check('the kept list is per Include archived (two server calls, two kept lists)', calls.length === 2 && Object.keys(E.FIND_).length === 2 && calls[0][1].archived === false && calls[1][1].archived === true, calls);
// kept lists: drawn at once, refreshed quietly after a while, gone after 5 minutes or a save
calls.length = 0; box.value = ''; E.findCall('parties.list', { role: '', archived: false }, 'pq', r => { got = r; });
check('the screen again within 5 minutes: drawn from what is kept, no call', calls.length === 0 && got.length === 1, calls);
const k0 = Object.keys(E.FIND_).find(k => /false/.test(k)); E.FIND_[k0].at -= 60000; quiet.length = 0;
E.findCall('parties.list', { role: '', archived: false }, 'pq', r => { got = r; });
check('after a while it is refreshed quietly (no busy cover, no second visible call)', calls.length === 0 && quiet.length === 1, [calls, quiet]);
E.FIND_[Object.keys(E.FIND_).find(k => /false/.test(k))].at -= 400000;
E.findCall('parties.list', { role: '', archived: false }, 'pq', r => { got = r; });
check('after 5 minutes it is read again', calls.length === 1, calls);
E.findForget('parties.list'); E.findForget('items.get'); E.findForget('crm.home');
check('reads keep the lists', Object.keys(E.FIND_).length === 2);
E.findForget('parties.save');
check('a save drops every kept list', Object.keys(E.FIND_).length === 0);
E.findCall('parties.list', { role: '' }, 'pq', () => {}); E.findForget('orders.confirm');
check('so does any other change (orders.confirm)', Object.keys(E.FIND_).length === 0);
// which calls are reads (the kept lists stay) and which are saves (they go)
['batches.status', 'disputes.resolve', 'vendors.status', 'comm.plan', 'banks.layout', 'pos.open', 'count.open', 'sv.status', 'lab.report', 'frn.report', 'home.layout', 'talk.get', 'ann.get', 'exit.get']
  .forEach(a => check('a save is not a read: ' + a, !E.findIsRead(a)));
['orders.list', 'parties.get', 'me', 'payments.open', 'receipts.open', 'refunds.open', 'freight.open', 'counts.plan', 'scan.resolve', 'stock.report', 'deliveries.sent', 'orders.credit', 'apt.slots']
  .forEach(a => check('a read: ' + a, E.findIsRead(a)));
// a list cut short: the server's answer is added and everything ranked together
{
  const sp = { f: ['name'], cap: 3, say: 'name' }; E.FIND_SPEC_['x.list'] = sp;
  const first = [{ id: 'a', name: 'Rack holder' }, { id: 'b', name: 'Wall rack' }, { id: 'c', name: 'Other' }];
  ctx.__answer = (act, p) => p.q ? [{ id: 'd', name: 'Rack' }] : first.map(r => Object.assign({}, r));
  const st = ctx.setTimeout; ctx.setTimeout = f => { f(); return 0; };
  let g = null; box.value = ''; E.findCall('x.list', {}, 'pq', r => { g = r; });
  box.value = 'rack'; E.findCall('x.list', {}, 'pq', r => { g = r; });
  ctx.setTimeout = st;
  check('a list cut short: the server rows added, ranked with the rest (Rack first)', g.map(r => r.name).join() === 'Rack,Rack holder,Wall rack', g.map(r => r.name));
  // labels: an exact number not in the loaded list is asked of the server (a batch with no stock)
  E.FIND_SPEC_['y.list'] = { f: ['no'], say: 'no', askNone: true };
  ctx.__answer = (act, p) => p.q ? [{ id: 'z', no: 'LOT-77' }] : [{ id: 'q', no: 'LOT-12' }];
  ctx.setTimeout = f => { f(); return 0; }; calls.length = 0;
  box.value = ''; E.findCall('y.list', {}, 'pq', r => { g = r; });
  box.value = 'LOT-77'; E.findCall('y.list', {}, 'pq', r => { g = r; });
  ctx.setTimeout = st;
  check('an exact number not in the list: asked of the server, found', g.map(r => r.no).join() === 'LOT-77' && calls.some(c => c[1].q === 'LOT-77'), [g, calls]);
  // the kept lists and the picker's items go together
  E.FIND_['k'] = { d: [], at: Date.now() }; E.IF_REG_ = { i1: { id: 'i1', name: 'X' } }; E.findReset();
  check('findReset drops the kept lists and the picker items', Object.keys(E.FIND_).length === 0 && Object.keys(E.IF_REG_).length === 0);
}
// speed: 5,000 rows
const big = []; const words = ['steel', 'rack', 'copper', 'wire', 'pipe', 'bolt', 'nut', 'washer', 'cement', 'paint', 'brush', 'tile'];
for (let i = 0; i < 5000; i++) big.push({ id: 'r' + i, name: words[i % 12] + ' ' + words[(i * 7) % 12] + ' ' + i, code: 'C' + i, phone: '98' + String(1000000 + i * 37).padStart(8, '0') });
let t0 = Date.now(); E.findMatch(spec, big, 'steel'); const cold = Date.now() - t0;
const qs = ['steel', 'rack 12', 'stell', 'coper wire', 'c4999', '981000', 'bolt nut 3', 'paint brush', 'zzzz', 'tile'];
t0 = Date.now(); for (let n = 0; n < 5; n++) qs.forEach(q => E.findMatch(spec, big, q)); const per = (Date.now() - t0) / (5 * qs.length);
console.log('  timing: first query (works out each row once) ' + cold + ' ms; then ' + per.toFixed(2) + ' ms a query on 5,000 rows');
check('5,000 rows: under 30 ms a query (typos included)', per < 30, per);
check('5,000 rows: the first query too', cold < 150, cold);
check('5,000 rows: a typo still finds them', E.findMatch(spec, big, 'coper').length > 0);
// the server: item lookups carry barcodes and never an archived item; tasks can be read with Include archived
{
  const L = require('./lib.js');
  const okk = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 400)); return r.data; };
  const dt = L.signInAs('digitrans.admin', '246810', '730519');
  const lk = okk(api('items.get', {}, dt), 'lk'), g18 = lk.taxes.find(t => t.rate === 18).id;
  const mk = (name, extra) => okk(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18, name, hsn_sac: '7326', rate: 100, item_category_id: lk.categories[0].id }, extra || {}), dt), name).item;
  const keep = mk('Kept hook', { barcode: '8900000000017', other_barcodes: '8900000000024' }), old = mk('Old hook');
  okk(api('items.save', { id: old.id, version: Store.get('mdm.item', old.id).version, status: 'inactive', base_uom: 'NOS', tax_code_id: g18, name: 'Old hook', hsn_sac: '7326', rate: 100, item_category_id: lk.categories[0].id }, dt), 'inactive');
  okk(api('archive.record', { table: 'mdm.item', id: old.id }, dt), 'arch item');
  const reqItems = okk(api('requests.get', { id: null, archived: true }, dt), 'rq').items;
  check('server: the request lookups carry barcodes', (reqItems.find(i => i.id === keep.id) || {}).bc === '8900000000017 8900000000024', reqItems.find(i => i.id === keep.id));
  check('server: an archived item is never in the request lookups, even read with Include archived', !reqItems.some(i => i.id === old.id));
  const ordItems = okk(api('orders.get', { id: null, archived: true }, dt), 'so').items;
  check('server: nor in the order lookups', !ordItems.some(i => i.id === old.id) && ordItems.every(i => 'bc' in i));
  api('modules.apply', { changes: [{ code: 'X5', on: true }] }, dt);
  const u = okk(api('users.save', { name: 'Ravi Admin', login: 'ravi243@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'u'), sup = L.signInAs('ravi243@demo.in', u.tempPin, '815243');
  const me = Store.find('mdm.user', x => x.login === 'ravi243@demo.in')[0];
  // the lookups of other pickers carry barcodes too (adjustments)
  api('modules.apply', { changes: [{ code: 'X1', on: true }] }, dt);
  const adj = okk(api('adjust.list', {}, dt), 'adj').items || [];
  check('server: adjustment lookups carry barcodes', (adj.find(i => i.id === keep.id) || {}).bc === '8900000000017 8900000000024', adj.find(i => i.id === keep.id));

  let t = okk(api('tasks.save', { title: 'Paint the gate', assigneeId: me.id }, sup), 'task').task;
  t = okk(api('tasks.move', { id: t.id, version: t.version, to: 'done' }, sup), 'done').task;
  okk(api('archive.record', { table: 'wf.task', id: t.id }, dt), 'arch task');
  const live = okk(api('tasks.home', { tab: 'mine', done: true }, sup), 'home');
  check('server: an archived task is not listed without Include archived', !live.rows.some(r => r.id === t.id));
  const all = okk(api('tasks.home', { tab: 'mine', done: false, archived: true }, sup), 'home2');
  const row = all.rows.find(r => r.id === t.id);
  check('server: with Include archived it is listed, marked archived', !!row && row.archived === true, all.rows);
  const got = okk(api('tasks.get', { id: t.id, archived: true }, sup), 'get');
  // leads by mobile and e-mail, a ticket by its contact's phone, found in the loaded list as the server found them
  api('modules.apply', { changes: ['C9', 'X3', 'TKT'].map(c => ({ code: c, on: true })) }, dt);
  okk(api('crm.leadSave', { name: 'Chennai Stores', phone: '9840012345', email: 'buy@chennaistores.in', country: 'IN', state: '33', city: 'Chennai', source: 'exhibition', priority: 'hot', interest: 'Steel racks' }, sup), 'lead');
  const ld = okk(api('crm.home', { stage: '' }, sup), 'crm').rows, lsp = E.FIND_SPEC_['crm.home'];
  const lfind = q => E.findMatch(lsp, ld.map(r => Object.assign({}, r)), q).map(r => r.name);
  check('a lead found by its mobile', lfind('98400 12345')[0] === 'Chennai Stores', [lfind('98400 12345'), ld[0]]);
  check('a lead found by its e-mail', lfind('buy@chennaistores')[0] === 'Chennai Stores', lfind('buy@chennaistores'));
  check('a lead found by what it wants', lfind('steel racks')[0] === 'Chennai Stores', lfind('steel racks'));
  okk(api('ticket.save', { partyId: '', contact: 'Ali Khan', phone: '9847055501', subject: 'Door jammed', kind: 'complaint', priority: 'normal' }, sup), 'ticket');
  const tr = okk(api('ticket.home', { tab: 'open' }, sup), 'tt').rows, tsp = E.FIND_SPEC_['ticket.home'];
  const tfind = q => E.findMatch(tsp, tr.map(r => Object.assign({}, r)), q).map(r => r.subject);
  check('a ticket found by its contact phone', tfind('9847055501')[0] === 'Door jammed', [tfind('9847055501'), tr[0]]);
  check('a ticket found by its contact name', tfind('ali khan')[0] === 'Door jammed', tfind('ali khan'));
  check('server: and it opens, marked archived', got.task && got.task.archived === true);
}
// every registered action that writes (its handler, or what it calls two levels down, saves) must count as a save
{
  const maps = Object.keys(global).filter(k => /ACTIONS$/.test(k) && global[k] && typeof global[k] === 'object');
  const acts = {}; maps.forEach(m => Object.keys(global[m]).forEach(a => { if (!acts[a]) acts[a] = global[m][a]; }));
  const src = f => { try { return f.toString(); } catch (e) { return ''; } };
  const writes = (s, depth, seen) => {
    if (/Tx\.run\(|Store\.apply\(/.test(s)) return true; if (depth <= 0) return false;
    for (const id of (s.match(/\b(api[A-Z]\w*_|dt[A-Z]\w*_)\s*\(/g) || []).map(x => x.replace(/\s*\($/, ''))) { if (seen[id]) continue; seen[id] = 1; if (typeof global[id] === 'function' && writes(src(global[id]), depth - 1, seen)) return true; }
    return false;
  };
  const bad = Object.keys(acts).filter(a => { const sp = acts[a]; return writes(src(typeof sp === 'function' ? sp : sp.fn), 2, {}) && E.findIsRead(a); });
  check('every registered action that saves drops the kept lists (' + Object.keys(acts).length + ' actions)', bad.length === 0, bad);
}
module.exports = { failures: () => failures };
if (require.main === module) { console.log(failures ? 'FAILED ' + failures : 'ALL PASSED'); process.exit(failures ? 1 : 0); }
