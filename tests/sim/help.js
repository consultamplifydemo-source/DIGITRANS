// Drop 8.0.1: the Help guide. Each person sees the topics for their own tiles; every flowchart node points to a
// topic or flowchart that exists; the sign-in help is public; every page in the app is covered by a topic.
const { check, signInAs, addUser, done } = require('./lib.js');
const fs = require('fs'), path = require('path');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 800)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sales = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);   // purchase system: the purchase executive
const store = addUser(dt, 'Sunil Store', 'sunil@demo.in', ['STOREKEEPER']);
const acc = addUser(dt, 'Meera Accounts', 'meera@demo.in', ['ACC_MGR']);
const hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);

// ---- content is well formed
const ids = {}; HELP_TOPICS.forEach(t => { check('topic ' + t.id + ' is defined once', !ids[t.id]); ids[t.id] = t; });
const tileA = {}; TILES.forEach(t => { tileA[t.a] = t; });
check('every topic names real tiles', HELP_TOPICS.every(t => (t.tiles || []).every(a => tileA[a])));
check('every topic has a summary and steps', HELP_TOPICS.every(t => t.sum && t.steps.length && t.steps.every(s => s.length === 2 && s[0] && s[1])));
check('related topics exist', HELP_TOPICS.every(t => (t.rel || []).every(r => ids[r])));
check('every tile has a help topic', TILES.every(t => HELP_TOPICS.some(h => (h.tiles || []).indexOf(t.a) >= 0 || (t.emp && h.emp))));
const groups = HELP_GROUPS.map(g => g.g);
check('every topic sits in a help group', HELP_TOPICS.every(t => groups.indexOf(t.g) >= 0));
const flowIds = HELP_FLOWS.map(f => f.id);
let nodesOk = true, edgesOk = true, cellsOk = true;
HELP_FLOWS.forEach(f => {
  const n = {}, cells = {};
  f.nodes.forEach(x => { n[x[0]] = x; const k = x[2] + ',' + x[3]; if (cells[k]) { cellsOk = false; console.log('  overlap', f.id, x[0], cells[k]); } cells[k] = x[0];
    const ref = x[5]; if (ref && !(ref.indexOf('flow:') === 0 ? flowIds.indexOf(ref.slice(5)) >= 0 : ids[ref])) { nodesOk = false; console.log('  bad ref', f.id, x[0], ref); } });
  f.edges.forEach(e => { if (!n[e[0]] || !n[e[1]]) { edgesOk = false; console.log('  bad edge', f.id, e); } });
});
check('flowchart nodes point to real topics and flowcharts', nodesOk);
check('flowchart edges join real nodes', edgesOk);
check('no two flowchart boxes share a place', cellsOk);
check('topic flows exist', HELP_TOPICS.every(t => !t.flow || flowIds.indexOf(t.flow) >= 0));
const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
const pages = [...new Set([...html.matchAll(/PAGES\.(\w+)\s*=/g)].map(m => m[1]))];
const covered = {}; HELP_TOPICS.forEach(t => (t.pages || []).forEach(p => covered[p] = t.id));
const missing = pages.filter(p => !covered[p] && ['vendorView'].indexOf(p) < 0);
check('every screen opens Help at a topic (' + (missing.join(', ') || 'all covered') + ')', missing.length === 0);

// ---- no two functions share a name (a later one would silently replace the earlier one)
const gsNames = {}, dupGs = [];
fs.readdirSync(path.join(__dirname, '../../src')).filter(f => f.endsWith('.gs')).forEach(f => {
  [...fs.readFileSync(path.join(__dirname, '../../src', f), 'utf8').matchAll(/^function ([A-Za-z0-9_$]+)\(/gm)].forEach(m => { if (gsNames[m[1]]) dupGs.push(m[1] + ' (' + gsNames[m[1]] + ', ' + f + ')'); gsNames[m[1]] = f; });
});
check('server: every function name is used once (' + (dupGs.join('; ') || 'none twice') + ')', !dupGs.length);
const pgNames = [...html.matchAll(/^function ([A-Za-z0-9_$]+)\(/gm)].map(m => m[1]), dupPg = pgNames.filter((n, i) => pgNames.indexOf(n) !== i);
check('page: every function name is used once (' + (dupPg.join(', ') || 'none twice') + ')', !dupPg.length);

// ---- each person sees their own work
const g = tok => ok(api('help.guide', {}, tok), 'guide');
const has = (h, id) => h.topics.some(t => t.id === id);
const hs = g(sales), hst = g(store), ha = g(acc), hh = g(hr), hd = g(dt);
check('a purchase executive sees purchase orders and the basics', has(hs, 'buy') && has(hs, 'start') && has(hs, 'signin') && has(hs, 'request'));
check('a purchase executive does not see paying vendors or users', !has(hs, 'pay') && !has(hs, 'users'));
check('a storekeeper sees give from store and receiving', has(hst, 'issue') && has(hst, 'receive') && !has(hst, 'pay') && !has(hst, 'users'));
check('the Accounts manager sees supplier bills, payments and verification', has(ha, 'supplier_bill') && has(ha, 'pay') && has(ha, 'verify_parties'));
check('HR can ask to buy but does not buy', has(hh, 'request') && !has(hh, 'buy'));
check('the DigiTrans account sees every topic', hd.topics.length === HELP_TOPICS.length);
const ord = hs.topics.find(t => t.id === 'buy');
check('a topic says who does it, by role', ord.who.indexOf('Purchase Executive') >= 0 && ord.who.indexOf('DigiTrans Super admin') < 0, ord.who);
check('a topic opens its screen for someone who has it', ord.open && ord.open.page === 'buy');
check('related topics are limited to what the person may see', hs.topics.every(t => t.rel.every(r => has(hs, r))));
check('everyone gets every flowchart', hs.flows.length === HELP_FLOWS.length);
const p2p = hs.flows.find(f => f.id === 'p2p');
check('in a flowchart, a purchase executive\'s own steps are marked', p2p.nodes.some(n => n.mine && n.topic === 'buy'));
check('steps done by others are not marked and carry no topic, but say who does them', p2p.nodes.some(n => !n.mine && !n.topic && n.who.length > 0 && n.k !== 'auto'));
const sysSteps = []; HELP_FLOWS.forEach(f => f.nodes.filter(x => x[1] === 'auto' && !x[5]).forEach(x => sysSteps.push([f.id, x[0]])));
check('steps done by the system say so', sysSteps.length > 0 && sysSteps.every(s => hs.flows.find(f => f.id === s[0]).nodes.find(n => n.id === s[1]).who[0] === 'The system'), sysSteps);
const pub = ok(api('help.public', {}), 'public');
check('the sign-in help is open before signing in, and nothing else', pub.topics.length === 1 && pub.topics[0].id === 'signin');
const sz = JSON.stringify(hd).length;
check('the whole guide is small enough to load in one call (' + Math.round(sz / 1024) + ' KB)', sz < 200000);
done();
