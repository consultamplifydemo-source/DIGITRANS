// Drop 19.80: typed text starts with a capital. Pass 1 (every free-text column of the dictionary decided), pass 2 (the rule on its
// own), pass 3 (every way a save comes in: a screen, an edit, an Excel import, the public booking page, a save that changes a row it
// inserted, an upgrade of old rows, and the values the code compares left alone).
const { check, signInAs, done } = require('./lib.js');
const d = require('./dictionary.json'), H = d.dd_column[0], ix = k => H.indexOf(k);
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };

// ---------- pass 1: every free-text column is either capitalised or kept, with why
const free = d.dd_column.slice(1).filter(r => /^(text|varchar)/.test(r[ix('type')]) && !r[ix('choices')] && !r[ix('ref')] && !r[ix('sensitive')]);
const keep = []; Object.keys(CAPS_KEEP_).forEach(k => CAPS_KEEP_[k].forEach(n => keep.push(n)));
const undecided = [...new Set(free.map(r => r[ix('column')]).filter(n => CAPS_NAMES_.indexOf(n) < 0 && keep.indexOf(n) < 0))];
check('pass 1: every free-text column name (' + new Set(free.map(r => r[ix('column')])).size + ') is capitalised or kept with a reason', undecided.length === 0, undecided);
const both = CAPS_NAMES_.filter(n => keep.indexOf(n) >= 0);
check('pass 1: no name is in both lists', both.length === 0, both);
const all = new Set(d.dd_column.slice(1).map(r => r[0] + '.' + r[1] + '.' + r[ix('column')]));
const stale = Object.keys(CAPS_TABLE_).filter(k => !all.has(k)).concat([...new Set(CAPS_NAMES_.concat(keep))].filter(n => !free.some(r => r[ix('column')] === n)));
check('pass 1: every name in the lists is a free-text column that exists (none left over)', stale.length === 0, stale);
const sealed = d.dd_column.slice(1).filter(r => r[ix('sensitive')] && CAPS_NAMES_.indexOf(r[ix('column')]) >= 0).map(r => r[0] + '.' + r[1] + '.' + r[ix('column')]);
check('pass 1: sealed and masked columns are never touched (' + sealed.length + ' share a name with a capitalised one)', sealed.every(k => { const [s, t, c] = k.split('.'); return !dtCapsCols_(s + '.' + t)[c]; }), sealed);
const on = free.filter(r => dtCapsColOn_(r[0] + '.' + r[1], { n: r[ix('column')], t: r[ix('type')], ch: '', ref: '', s: '' }));
console.log('   ' + on.length + ' of ' + free.length + ' free-text columns are capitalised');

// ---------- pass 2: the rule
const cases = [['ravi kumar', 'Ravi kumar'], ['  ravi', '  Ravi'], ['"urgent" please', '"Urgent" please'], ['(see note)', '(See note)'], ['Ravi', 'Ravi'],
  ['pH below 6', 'pH below 6'], ['iPhone 15', 'iPhone 15'], ['eBay order', 'eBay order'], ['3 bags short', '3 bags short'], ['{{name}} joined', '{{name}} joined'],
  ['ravi@demo.in', 'ravi@demo.in'], ['www.site.in is down', 'www.site.in is down'], ['https://x.in', 'https://x.in'], ['राम', 'राम'], ['രാമൻ', 'രാമൻ'],
  ['éclair', 'Éclair'], ['a', 'A'], ['', ''], ['x-ray done', 'X-ray done']];
const bad = cases.filter(c => dtCapFirst_(c[0]) !== c[1]).map(c => c[0] + ' → ' + dtCapFirst_(c[0]));
check('pass 2: first letter capital, the rest as typed; pH, iPhone, numbers, placeholders, e-mails, links, Hindi and Malayalam left alone', bad.length === 0, bad);
check('pass 2: numbers, dates and blanks pass through', dtCapFirst_(12) === 12 && dtCapFirst_(null) === null && dtCapFirst_(undefined) === undefined);

// ---------- pass 3: every way in
const dt = signInAs('digitrans.admin', '246810', '730519');
// HR app: a designation from the screen, an edit, a unit made and changed in one save, a setting, an import of designations
const dsv = ok(api('designations.save', { title: 'senior welder', code: 'sw-1', dept: 'D5', level: 'L4' }, dt), 'designation');
const dg = Store.find('mdm.designation', x => /^senior welder$/i.test(x.title))[0];
check('pass 3: a screen save: the designation starts with a capital, its code as the screen keeps it', dg && dg.title === 'Senior welder' && dg.code === 'SW-1', dg && [dg.title, dg.code]);
ok(api('designations.save', { id: dg.id, version: dg.version, title: 'chief welder', code: 'SW-1', dept: 'D5', level: 'L4' }, dt), 'edit');
check('pass 3: an edit too', Store.get('mdm.designation', dg.id).title === 'Chief welder', Store.get('mdm.designation', dg.id).title);
const before = { name: 'lower case' };
Tx.run('caps_test', Auth.user(dt), tx => { const x = tx.insert('mdm.work_site', { company_id: Auth.user(dt).companyId, code: 'TST', name: 'test site', site_kind: 'office', status: 'active', radius_m: 100 }); tx.update('mdm.work_site', x.id, before); });
const u = Store.find('mdm.work_site', x => x.code === 'TST')[0];
check('pass 3: a row changed in the save that inserted it is capitalised; the caller\'s object is not changed', u.name === 'Lower case' && before.name === 'lower case', [u.name, before.name]);
const st = Store.find('cfg.settings', s => s.key === 'att.route_wfh')[0];
check('pass 3: values the code compares (a setting) are kept as typed', st && st.value === 'line_hr_top', st && st.value);
// Excel import: a designation import runs each row through the same save
const imp = api('imports.run', { kind: 'designations', rows: [{ title: 'copper winder', department: 'D5', level: 'L4' }], firstRow: 3 }, dt);
const cw = Store.find('mdm.designation', x => /^copper winder$/i.test(x.title))[0];
check('pass 3: an Excel import row is capitalised', !!cw && cw.title === 'Copper winder', cw ? cw.title : JSON.stringify(imp).slice(0, 400));
// (the full system checks its public booking page here; the HR app has no booking module)
// an old row written before this drop is brought in step by upgrade step 61, once
const old = Utilities.getUuid(), co = Store.all('mdm.company')[0].id;
Tx._raw('mdm.work_site', [{ id: old, company_id: co, code: 'OLD', name: 'old yard', site_kind: 'factory', address_line1: 'near the old gate', status: 'active', version: 1 }]); Store.forget('mdm.work_site');
let sc = dtCapsScan_();
check('pass 6: the data scan finds an old row in small letters', sc['mdm.work_site.name'] && sc['mdm.work_site.name'][0] >= 1 && sc['mdm.work_site.name'][1] === 'old yard', sc);
PropertiesService.getScriptProperties().setProperty('CAPS_EXISTING', '');   // as on a system upgraded from before the mark (18 Dec 2026)
const log = []; const n1 = dtCapsExisting_({ userId: '' }, log); Store.forget('mdm.work_site');
const op = Store.get('mdm.work_site', old);
check('pass 3: upgrade step 61 brings old rows in step (version raised)', op.name === 'Old yard' && op.address_line1 === 'Near the old gate' && Number(op.version) === 2 && n1 >= 1 && /Capital first letters/.test(log.join(' ')), [op.name, op.address_line1, op.version, log]);
check('pass 3: a second run changes nothing', dtCapsExisting_({ userId: '' }, []) === 0);
check('pass 3: a whole pass is marked done, and a later run does not scan again', PropertiesService.getScriptProperties().getProperty('CAPS_EXISTING') === 'done');
sc = dtCapsScan_();
check('pass 6: after step 61 the scan finds nothing in any table', Object.keys(sc).length === 0, sc);
check('pass 3: the edit log, notices and save records are never touched (the edit log is a hash chain)', ['wf.audit_log', 'wf.notification', 'cfg.tx_log'].every(f => !Object.keys(dtCapsCols_(f)).length));
const chain = dtAuditChain_();
check('pass 3: the edit-log chain is whole after old rows were brought in step', chain.valid, chain);
done();
