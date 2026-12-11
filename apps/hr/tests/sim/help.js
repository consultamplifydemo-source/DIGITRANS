// Drop 8.0.1: the Help guide. Each person sees the topics for their own tiles; every flowchart node points to a
// topic or flowchart that exists; the sign-in help is public; every page in the app is covered by a topic.
// HR app (Task 5): the people are an HR executive, a Payroll executive, the HR manager and an employee with no HR role.
const { check, signInAs, addUser, done } = require('./lib.js');
dtHelpLoad_();   // Drop 24.4: in the built tree (DT_SRC) the Help data is unpacked on first use; this test reads it directly
const fs = require('fs'), path = require('path');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 800)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
ok(api('jobroles.apply', { changes: [{ code: 'PAYROLL_EXEC', on: true }], reason: 'Help test' }, dt), 'job role');
const sales = addUser(dt, 'Asha HR', 'asha@demo.in', ['HR_EXEC']);
const store = addUser(dt, 'Sunil Payroll', 'sunil@demo.in', ['PAYROLL_EXEC']);
const acc = addUser(dt, 'Meera HR manager', 'meera@demo.in', ['HR_MGR']);
const hr = addUser(dt, 'Kavya Staff', 'kavya@demo.in', ['STAFF']);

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
  [...fs.readFileSync(path.join(__dirname, '../../src', f), 'utf8').matchAll(/^(?:function ([A-Za-z0-9_$]+)\(|var ([A-Za-z0-9_$]+) =)/gm)].forEach(m => { const n = m[1] || m[2]; if (gsNames[n]) dupGs.push(n + ' (' + gsNames[n] + ', ' + f + ')'); gsNames[n] = f; });
});
check('server: every function and top-level name is used once (' + (dupGs.join('; ') || 'none twice') + ')', !dupGs.length);
const pgNames = [...html.matchAll(/^function ([A-Za-z0-9_$]+)\(/gm)].map(m => m[1]), dupPg = pgNames.filter((n, i) => pgNames.indexOf(n) !== i);
check('page: every function name is used once (' + (dupPg.join(', ') || 'none twice') + ')', !dupPg.length);

// ---- each person sees their own work
const g = tok => ok(api('help.guide', {}, tok), 'guide');
const has = (h, id) => h.topics.some(t => t.id === id);
const hs = g(sales), hst = g(store), ha = g(acc), hh = g(hr), hd = g(dt);
check('an HR executive sees employees, recruitment and the basics', has(hs, 'employees') && has(hs, 'recruitment') && has(hs, 'start') && has(hs, 'signin'));
check('an HR executive does not see job roles or copying the system', !has(hs, 'job_roles') && !has(hs, 'copy_system'));
check('a payroll executive sees payroll and Verify, not users', has(hst, 'payroll') && has(hst, 'verify_parties') && !has(hst, 'users'));
check('the HR manager sees exits, statutory returns and profile changes', has(ha, 'exits') && has(ha, 'statutory') && has(ha, 'profile_changes'));
check('an employee with no HR role does not see users or payroll', !has(hh, 'users') && !has(hh, 'payroll') && has(hh, 'start'));
check('no topic of another department is in the guide', ['order', 'quotes', 'leads', 'deliver', 'stock', 'buy', 'request', 'issue', 'receive', 'supplier_bill', 'vouchers', 'coa', 'expense_bills', 'gst_returns', 'tds_returns', 'party', 'item', 'forex', 'group_report', 'group_balances', 'tasks', 'messages', 'announcements', 'fixed_assets', 'budgets', 'quick_buy'].every(id => !HELP_TOPICS.some(t => t.id === id)));
check('the DigiTrans account sees every topic', hd.topics.length === HELP_TOPICS.length);
const ord = hst.topics.find(t => t.id === 'payroll');
check('a topic says who does it, by role', ord.who.indexOf('Payroll Executive') >= 0 && ord.who.indexOf('DigiTrans Super admin') < 0, ord.who);
check('a topic opens its screen for someone who has it', ord.open && ord.open.page === 'payroll', ord.open);
const ROLES_HERE = new Set(Store.all('mdm.role').map(r => r.name)), WHO_FIXED = ['Everyone', 'Every employee', 'Line managers', 'The system'];
check('every role named as doing a step is a role of this app', hd.topics.every(t => t.who.every(w => ROLES_HERE.has(w) || WHO_FIXED.indexOf(w) >= 0)), hd.topics.map(t => t.who).flat().filter(w => !ROLES_HERE.has(w) && WHO_FIXED.indexOf(w) < 0));
check('related topics are limited to what the person may see', hs.topics.every(t => t.rel.every(r => has(hs, r))));
check('everyone gets every flowchart', hs.flows.length === HELP_FLOWS.length);
const r2r = hst.flows.find(f => f.id === 'payroll');
check('in the payroll flowchart, a payroll executive\'s own steps are marked and open their topic', r2r.nodes.some(n => n.mine && n.topic === 'payroll'), r2r.nodes.filter(n => n.mine).map(n => n.id + ':' + n.topic));
const r2s = hs.flows.find(f => f.id === 'payroll');
check('steps done by others are not marked and carry no topic, but say who does them', r2s.nodes.some(n => !n.mine && !n.topic && n.who && n.who.length > 0));
const pub = ok(api('help.public', {}), 'public');
check('the sign-in help is open before signing in, and nothing else', pub.topics.length === 1 && pub.topics[0].id === 'signin');
const sz = JSON.stringify(hd).length;
check('the whole guide is small enough to load in one call (' + Math.round(sz / 1024) + ' KB)', sz < 400000);   // Drop 19.72: 300 KB before the flowcharts of every area; still one call, once a session
// ---- Drop 17.6: the glossary
const tIds = new Set(HELP_TOPICS.map(t => t.id)), leadOf = {};
check('every term says what it means and why it exists', HELP_TERMS.length >= 25 && HELP_TERMS.every(t => t.id && t.t && t.def && t.why && t.g && Array.isArray(t.aka)));
check('every term is listed under a Help group', HELP_TERMS.every(t => HELP_GROUPS.some(g => g.g === t.g)));
check('every topic a term points to exists', HELP_TERMS.every(t => t.lead.concat(t.rel).every(x => tIds.has(x))));
check('a topic leads with one term at most', HELP_TERMS.every(t => t.lead.every(x => { const ok1 = !leadOf[x]; leadOf[x] = t.id; return ok1; })));
check('no two terms share an id', new Set(HELP_TERMS.map(t => t.id)).size === HELP_TERMS.length);
['hi', 'ml'].forEach(l => { const tr = l === 'hi' ? GLOSSARY_TR_HI_ : GLOSSARY_TR_ML_;
  check('every term is translated into ' + l + ', and nothing else', HELP_TERMS.every(t => tr[t.id] && tr[t.id].t && tr[t.id].def && tr[t.id].why) && Object.keys(tr).every(k => HELP_TERMS.some(t => t.id === k))); });
check('the guide carries the terms, in English for an English user', hs.terms.length === HELP_TERMS.length && hs.terms.find(t => t.id === 'pf').t === 'Provident fund' && !hs.terms.some(t => t.en));
check('a term lists only the topics the person may open', hs.terms.every(t => t.lead.concat(t.rel).every(r => has(hs, r))) && hh.terms.every(t => t.lead.concat(t.rel).every(r => has(hh, r))));
ok(api('user.language', { lang: 'ml' }, sales), 'ml');
const hml = g(sales), so = hml.terms.find(t => t.id === 'pf');
check('in Malayalam the terms come in Malayalam, short forms kept', so.t === GLOSSARY_TR_ML_.pf.t && !so.en && so.aka.indexOf('UAN') >= 0, so.aka);
ok(api('user.language', { lang: 'en' }, sales), 'en');
check('before signing in, no glossary is sent', Array.isArray(pub.terms) && pub.terms.length === 0);
const sz2 = JSON.stringify(g(dt)).length;
check('the guide with the glossary still loads in one call (' + Math.round(sz2 / 1024) + ' KB)', sz2 < 380000);   // 360 KB until Drop 23.3 (the DigiTrans account's whole guide; it grows a little with each what-if)
// ---- Drop 18.1: a slim guide; a topic's text when it is opened
const gS = ok(api('help.guide', {}, store), 'guide store'), tS = gS.topics.find(t => t.id === 'payroll');
check('the guide carries titles, heads and search words, not the text', tS && !tS.steps && !tS.ifs && tS.heads.steps.length === HELP_TOPICS.find(t => t.id === 'payroll').steps.length && typeof tS.words === 'string' && tS.words.length > 20, tS && Object.keys(tS));
const bS = ok(api('help.topic', { id: 'payroll' }, store), 'topic');
check('help.topic gives the topic\'s steps, what-ifs and tips', bS.steps.length === HELP_TOPICS.find(t => t.id === 'payroll').steps.length && Array.isArray(bS.ifs) && Array.isArray(bS.tips));
check('what-ifs reach the page as [title, text] only (the controls they explain stay on the server)', bS.ifs.every(f => f.length === 2));
const hidden = HELP_TOPICS.find(t => !t.all && !t.emp && !gS.topics.some(x => x.id === t.id));
check('a topic the person cannot open is refused', hidden && !api('help.topic', { id: hidden.id }, store).ok, hidden && hidden.id);
const pubT = HELP_TOPICS.find(t => t.pub), pr = api('help.topic', { id: pubT.id, lang: 'hi' }, '');
check('before sign-in the sign-in topic is given, in the language picked', pr.ok && pr.data.steps.length === pubT.steps.length, pr);
check('…and no other topic', !api('help.topic', { id: 'payroll' }, '').ok);
const all = JSON.stringify(gS.topics.map(t => ok(api('help.topic', { id: t.id }, store), 't')));
check('the guide and every topic\'s text stay loadable (' + Math.round(JSON.stringify(gS).length / 1024) + ' KB + ' + Math.round(all.length / 1024) + ' KB)', JSON.stringify(gS).length < 260000 && all.length < 600000);
const hS = gS.howto || [], hA = ok(api('help.guide', {}, dt), 'g dt').howto || [], hSa = ok(api('help.guide', {}, sales), 'g sales').howto || [];
check('How do I… comes with the guide, only for topics the person can open: the payroll executive gets Run payroll, the employee with no HR role does not get Reset a PIN', hS.some(h => h.id === 'h_run_payroll') && !ok(api('help.guide', {}, hr), 'g c').howto.some(h => h.id === 'h_reset_user') && hA.some(h => h.id === 'h_reset_user'), [hS.map(h => h.id), hSa.map(h => h.id)]);
ok(api('user.language', { lang: 'ml' }, store), 'ml'); const hMl = ok(api('help.guide', {}, store), 'g').howto.find(h => h.id === 'h_run_payroll'); ok(api('user.language', { lang: 'en' }, store), 'en');
check('…each opens its step or what-if by place, the question in the person\'s language', hS.every(h => /^[si][0-9]+$/.test(h.at)) && hMl && !hMl.en && hMl.q !== hS.find(h => h.id === 'h_run_payroll').q, hS.map(h => h.at));
done();
