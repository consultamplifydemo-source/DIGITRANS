// Drop 19.74: the workflow audit, three passes over what the code does against what Help says (topics and flowcharts).
//  1. Lifecycles: every status of every document (a table with a status of three choices or more) is named in a topic or flowchart box
//     of that document: tables are tied to topics through the rights of the actions their screens call.
//  2. Actions: every action a screen calls belongs to a topic, and what it allows beyond seeing and entering (approve, post, cancel,
//     verify, release, return, ...: the last word of its right) is said in that topic.
//  3. By itself: every background job (Jobs.run) and every setting on the Settings page is said in Help, where its work is explained.
//   REPORT=1 node tests/sim/helpflow.js   writes work/help18/flow.md
//   node tests/sim/helpflow.js            the guard
const fs = require('fs'), path = require('path');
require('./lib.js');   // the server code in the simulator
const H = require('./helpfull.js');
const ROOT = path.join(__dirname, '../..'), W = path.join(ROOT, 'work/help18');
const allow = fs.existsSync(path.join(W, 'flow-allow.json')) ? JSON.parse(fs.readFileSync(path.join(W, 'flow-allow.json'), 'utf8')) : {};
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dictionary.json'), 'utf8'));
const cap = {}; dict.ui_text.slice(1).forEach(r => { cap[r[0]] = r[1]; });
const { topics, flows } = H.helpData(), norm = H.norm, bodies = H.pageBodies();
// ---- the actions and the rights they need
const ACT = {}; Object.keys(global).filter(k => /(^|_)ACTIONS$/.test(k) && global[k] && typeof global[k] === 'object').forEach(k => Object.keys(global[k]).forEach(a => { if (!ACT[a]) ACT[a] = global[k][a]; }));
const rightsOf = a => { const e = ACT[a] || {}; return [].concat(e.p || [], e.any || []); };
const tableOf = r => { const x = String(r).split('.'); return x.length >= 3 ? x[0] + '.' + x[1] : ''; };
// ---- what each page calls, and each topic
const callsOf = {}; Object.keys(bodies.all).forEach(p => { const s = new Set(), re = /\bcall\('([a-zA-Z0-9_.]+)'/g; let m; while ((m = re.exec(bodies.all[p]))) s.add(m[1]); callsOf[p] = s; });
const words = {}; topics.forEach(t => { words[t.id] = H.topicText(t); });
const flowText = {}; flows.forEach(f => (f.nodes || []).forEach(n => { if (n[5] && !/^flow:/.test(n[5])) flowText[n[5]] = (flowText[n[5]] || '') + ' ' + norm(n[4]); }));
const textOf = ids => ids.map(id => (words[id] || '') + ' ' + (flowText[id] || '')).join(' ');
const topicActs = {}; topics.forEach(t => { const s = new Set(); (t.pages || []).forEach(p => (callsOf[p] || []).forEach(a => s.add(a))); topicActs[t.id] = s; });
const has = (text, phrase) => { const n = norm(phrase); if (!n) return true; if (text.includes(n)) return true; const w = n.split(' ').filter(x => x.length > 3); return w.length > 0 && w.every(x => text.includes(x.replace(/(ies|es|s|ed|ing)$/, ''))); };
// ---- pass 1: lifecycles. work/help18/docs.json names the topic that explains each document (a table with a status of three choices or
// more that a screen acts on); every such table must be in it, and every status said in that topic or its flowchart boxes.
const DOCS = JSON.parse(fs.readFileSync(path.join(W, 'docs.json'), 'utf8'));
const statusesOf = tb => { if (!Config.has(tb)) return []; const c = Config.table(tb).cols.find(x => x.n === 'status'); return c && c.ch ? c.ch.split(',').map(x => x.trim()).filter(Boolean) : []; };
const statusName = v => cap['status.' + v] || cap['opt.' + v] || v.replace(/_/g, ' ');
function pass1() {
  const acted = new Set(); topics.forEach(t => topicActs[t.id].forEach(a => rightsOf(a).forEach(r => { const tb = tableOf(r); if (tb) acted.add(tb); })));
  const unlisted = [...acted].filter(tb => statusesOf(tb).length >= 3 && !DOCS[tb] && !allow['doc:' + tb]).sort();
  const miss = [];
  Object.keys(DOCS).sort().forEach(tb => {
    const text = textOf([DOCS[tb]]);
    statusesOf(tb).forEach(v => { if (allow['status:' + tb + ':' + v]) return; if (!has(text, statusName(v)) && !has(text, v.replace(/_/g, ' '))) miss.push({ table: tb, status: v, said: statusName(v), topics: [DOCS[tb]] }); });
  });
  miss.unlisted = unlisted;
  return miss;
}
// ---- pass 2: actions
const VERB = { direct: 'without an order', approve: 'approv', post: 'post', cancel: 'cancel', verify: 'verif', release: 'releas', reject: 'turn down|reject', bounce: 'return|bounc', recall: 'recall', retest: 'retest', receive: 'receiv|count',
  pay: 'pay|paid', countersign: 'countersign', waive: 'waiv', encash: 'encash', switch: 'switch', lock: 'lock', close: 'close', reopen: 'open again|reopen', decide: 'decid|approv', decide_hr: 'hr', decide_top: 'owner|gm|top',
  override: 'override|anyway|skip|force|another batch', dispose: 'dispos|decid', label: 'label', export: 'download|excel|export|file', import: 'import|excel', invite: 'invit', assign: 'give|assign', issue: 'give|issue', output: 'output|made|finished', plan: 'plan', join: 'join',
  suspend: 'suspend', reset_secret: 'pin|reset', view_all: 'all', view_sensitive: 'sensitive|full|unmask|show', storage_override: 'anyway|override', expiry_exception: 'exception|carry on', waive_doc: 'waiv', report: 'report', unlock: 'lock', finish: 'finish', file: 'file', bulk: 'together|tick',
  allocate: 'set against|tick', authorise: 'authoris|releas', approve_top: 'owner|gm|managing', handover: 'hand|goes out|out', deviation: 'deviation', short_close: 'close short|short', serial: 'serial' };
function pass2() {
  const owned = new Set(); topics.forEach(t => (t.pages || []).forEach(p => owned.add(p)));
  const lost = [], unsaid = [];
  Object.keys(callsOf).forEach(p => { if (!owned.has(p) && callsOf[p].size && !allow['page:' + p]) lost.push(p + ' (' + [...callsOf[p]].slice(0, 5).join(', ') + ')'); });
  // what each document's rights allow beyond seeing and entering (approve, post, cancel, verify, ...) is said in its topic
  const perms = dict.permission.slice(1).map(r => r[0]);
  Object.keys(DOCS).forEach(tb => {
    const text = textOf([DOCS[tb]]);
    perms.filter(p => p.indexOf(tb + '.') === 0).forEach(p => {
      const v = p.slice(tb.length + 1).replace(/\./g, '_'); if (['view', 'create', 'edit', 'delete'].includes(v) || /_(view|edit|create)$/.test(v) || allow['verb:' + tb + ':' + v]) return;
      const re = VERB[v] || v.replace(/_/g, ' '); if (!new RegExp(re, 'i').test(text)) unsaid.push({ topic: DOCS[tb], right: p, action: '', looks: re });
    });
  });
  const onScreen = new Set(); Object.values(callsOf).forEach(s => s.forEach(a => onScreen.add(a)));
  // an action named in the page in any way (a quoted name, a name built as 'credit.' + kind) counts as on a screen
  const page = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
  const named = a => { const [p, s] = a.split('.'); return page.includes(a) || page.includes("'" + p + ".' +") || page.includes("'" + p + ".'+") || (s && page.includes("'" + s + "'")); };
  const offScreen = Object.keys(ACT).filter(a => !onScreen.has(a) && !named(a) && !/^(portal|help|scenario|auth|me$|brand|ui\.)/.test(a) && !allow['offscreen:' + a]).sort();
  return { lost, unsaid, offScreen };
}
// ---- pass 3: by itself
const JOBS = require(path.join(W, 'jobs.json'));   // job → {topic, says: words Help must use}
function pass3() {
  const code = fs.readdirSync(path.join(ROOT, 'src')).filter(f => /\.gs$/.test(f)).map(f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')).join('\n');
  const jobs = new Set(); let m; const re = /Jobs\.run\('([a-z_0-9]+)'|\brun\('([a-z_0-9]+)', function/g; while ((m = re.exec(code))) jobs.add(m[1] || m[2]);
  const jobMiss = [];
  jobs.forEach(j => { const x = JOBS[j]; if (!x) return jobMiss.push({ job: j, why: 'not in work/help18/jobs.json' }); if (x.none) return; const text = textOf([].concat(x.topic)); if (!new RegExp(x.says, 'i').test(text)) jobMiss.push({ job: j, why: 'topic ' + x.topic + ' does not say /' + x.says + '/' }); });
  const all = textOf(topics.map(t => t.id)), setMiss = [];
  Object.keys(SETTING_SPEC).forEach(k => { const s = SETTING_SPEC[k]; if (s.hidden || allow['setting:' + k]) return; if (!has(all, s.label)) setMiss.push({ key: k, group: s.group, label: s.label }); });
  return { jobs: [...jobs], jobMiss, setMiss };
}
const r1 = pass1(), r2 = pass2(), r3 = pass3();
if (process.env.REPORT) {
  const L = ['# Workflow audit', '', '## Pass 1: documents not in docs.json (' + r1.unlisted.length + ')', '', r1.unlisted.join(', '), '', '## Pass 1: statuses not said (' + r1.length + ')', ''].concat(r1.map(x => '- ' + x.table + ' **' + x.status + '** ("' + x.said + '") in ' + x.topics.join(', ')),
    ['', '## Pass 2: screens calling actions no topic opens (' + r2.lost.length + ')', ''], r2.lost.map(x => '- ' + x), ['', '## Pass 2: what a right allows, not said in the topic (' + r2.unsaid.length + ')', ''],
    r2.unsaid.map(x => '- ' + x.topic + ': ' + x.right + ' (' + x.action + ') — looked for /' + x.looks + '/'), ['', '## Pass 2: actions no screen calls (' + r2.offScreen.length + ', for review)', '', r2.offScreen.join(', '),
    '', '## Pass 3: background jobs not said (' + r3.jobMiss.length + ' of ' + r3.jobs.length + ')', ''], r3.jobMiss.map(x => '- ' + x.job + ': ' + x.why), ['', '## Pass 3: settings not said in any topic (' + r3.setMiss.length + ' of ' + Object.keys(SETTING_SPEC).length + ')', ''],
    r3.setMiss.map(x => '- ' + x.group + ' · `' + x.key + '` ' + x.label));
  fs.writeFileSync(path.join(W, 'flow.md'), L.join('\n'));
  console.log('pass1 statuses ' + r1.length + '; pass2 lost pages ' + r2.lost.length + ', rights unsaid ' + r2.unsaid.length + ', off-screen actions ' + r2.offScreen.length + '; pass3 jobs ' + r3.jobMiss.length + '/' + r3.jobs.length + ', settings ' + r3.setMiss.length);
  process.exit(0);
}
let fail = 0; const bad = m => { console.log('FAIL ' + m); fail++; }, ok = m => console.log('PASS ' + m);
r1.unlisted.length ? bad('pass 1: documents with a status that no topic is named for (work/help18/docs.json): ' + r1.unlisted.join(', ')) : ok('pass 1: every document a screen acts on has its topic');
r1.length ? bad('pass 1: ' + r1.length + ' statuses not said: ' + r1.slice(0, 20).map(x => x.table + ':' + x.status).join(', ')) : ok('pass 1: every status of every document is said in its topics or flowcharts');
r2.lost.length ? bad('pass 2: screens calling actions no topic opens: ' + r2.lost.join('; ')) : ok('pass 2: every action a screen calls belongs to a topic');
r2.unsaid.length ? bad('pass 2: ' + r2.unsaid.length + ' rights not said: ' + r2.unsaid.slice(0, 20).map(x => x.topic + ':' + x.right).join(', ')) : ok('pass 2: what every right allows is said in its topic');
r2.offScreen.length ? bad('pass 2: actions no screen calls (add a button, or list it in flow-allow.json as offscreen:<action> with the reason): ' + r2.offScreen.join(', ')) : ok('pass 2: every action is called by a screen or listed as script-only');
r3.jobMiss.length ? bad('pass 3: jobs not said: ' + r3.jobMiss.map(x => x.job + ' (' + x.why + ')').join('; ')) : ok('pass 3: every one of the ' + r3.jobs.length + ' background jobs is said in Help');
r3.setMiss.length ? bad('pass 3: ' + r3.setMiss.length + ' settings not said: ' + r3.setMiss.slice(0, 20).map(x => x.key).join(', ')) : ok('pass 3: every setting on the Settings page is said in Help');
console.log(fail ? fail + ' FAILED' : 'ALL PASSED'); process.exitCode = fail ? 1 : 0;
