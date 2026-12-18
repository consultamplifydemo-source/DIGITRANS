// Drop 26 task 3: R&D trials, versions, cost from the items' own rates, and files (server). Items: Neem cake (KGS, a BAG = 50 KGS,
// last bought at ₹20 a KGS), Talc (KGS, purchase rate ₹8), Trichoderma culture (GMS, purchase rate ₹0.50). Trial 1 of "Neem bio-pesticide",
// a batch of 10 KGS: 0.1 BAG neem cake, 4.5 KGS talc, 500 GMS culture → ₹100 + ₹36 + ₹250 = ₹386, ₹38.60 a KGS, 50 % + 45 % + 5 %.
// Talc in stock (100 KGS worth ₹700) → ₹7 a KGS: ₹31.50, total ₹381.50, kept once the trial is made. Version 2, a batch in NOS, the lab
// technician who sees no cost, dropping, a file.
const { check, signInAs, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const s = sales19('2603'), { ok, dt } = s, err = r => (r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ');
const code = r => (r.errors || [])[0] && r.errors[0].code;

ok(api('modules.apply', { changes: [{ code: 'RND', on: true }], reason: 'R&D lab starts' }, dt), 'mods');
ok(api('jobroles.apply', { changes: ['RND_HEAD', 'RND_SCIENTIST', 'RND_LAB_TECH'].map(c => ({ code: c, on: true })), reason: 'R&D team joins' }, dt), 'jr');
const mk = (name, login, role, pin) => signInAs(login, ok(api('users.save', { name, login, roles: [role] }, dt), 'u ' + name).tempPin, pin);
const hari = mk('Hari', 'hari26c@demo.in', 'RND_HEAD', '614836'), sona = mk('Sona', 'sona26c@demo.in', 'RND_SCIENTIST', '625836');
const lalu = mk('Lalu', 'lalu26c@demo.in', 'RND_LAB_TECH', '636836'), sam = mk('Sam', 'sam26c@demo.in', 'SALES_MGR', '647836');
const sonaId = Store.find('mdm.user', u => u.login === 'sona26c@demo.in')[0].id;

// ---- three items
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const item = (name, base, extra) => { const i = ok(api('items.save', Object.assign({ name, base_uom: base, tax_code_id: g18, hsn_sac: '3808', rate: 10 }, extra || {}), dt), name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, s.tok.acct), 'v ' + name); return i; };
const neem = item('Neem cake', 'KGS', { conversions: [{ uom: 'BAG', factor: 50 }] });
Tx.run('t', Auth.user(dt), tx => tx.update('mdm.item', neem.id, { last_purchase_rate: 20 }));
const talc = item('Talc', 'KGS', { purchase_rate: 8 });
const trich = item('Trichoderma culture', 'GMS', { purchase_rate: 0.5 });
check('the rate of neem cake is its last purchase rate ₹20', dtRndRate_(Store.get('mdm.item', neem.id)) === 20);
check('the rate of talc is its purchase rate ₹8', dtRndRate_(Store.get('mdm.item', talc.id)) === 8);

// ---- a project and the lookups
const pr = ok(api('rnd.projectSave', { name: 'Neem bio-pesticide', productType: 'biopesticide', form: 'wettable_powder', targetCost: 40, targetUom: 'KGS' }, sona), 'project').project;
check('the project starts at the idea stage', pr.stage === 'idea', pr);
const lk = ok(api('rnd.lookups', {}, sona), 'lookups');
const nk = lk.items.find(i => i.id === neem.id);
check('the lookups list the items with their units (neem cake: KGS and BAG)', nk && nk.uom === 'KGS' && nk.units.map(u => u.uom).join() === 'KGS,BAG' && nk.units[1].factor === 50, nk);
check('the lookups list the units', lk.uoms.some(u => u.code === 'GMS'), lk.uoms && lk.uoms.length);
check('Lalu may not ask for the lookups', !api('rnd.lookups', {}, lalu).ok);

// ---- trial 1
const lines1 = [{ itemId: neem.id, qty: 0.1, uom: 'BAG', role: 'active' }, { itemId: talc.id, qty: 4.5, uom: 'KGS', role: 'carrier' }, { itemId: trich.id, qty: 500, uom: 'GMS', role: 'active' }];
let r = api('rnd.trialSave', { projectId: pr.id, batchSize: 10, batchUom: 'KGS', lines: [{ itemId: talc.id, qty: 4.5, uom: 'LTR', role: 'carrier' }] }, sona);
check('a line in LTR for talc is refused naming the unit', !r.ok && /LTR/.test(err(r)) && /Talc/.test(err(r)), err(r));
r = api('rnd.trialSave', { projectId: pr.id, batchSize: 10, batchUom: 'KGS', lines: [{ itemId: talc.id, qty: 0, uom: 'KGS', role: 'carrier' }] }, sona);
check('a quantity of 0 is refused', !r.ok && /qty/.test(err(r)), err(r));
r = api('rnd.trialSave', { projectId: pr.id, batchSize: 10, batchUom: 'KGS', lines: [] }, sona);
check('a trial needs at least one line', !r.ok && /lines/.test(err(r)), err(r));
r = api('rnd.trialSave', { projectId: pr.id, batchSize: 0, batchUom: 'KGS', lines: lines1 }, sona);
check('a batch of 0 is refused', !r.ok && /batchSize/.test(err(r)), err(r));
r = api('rnd.trialSave', { projectId: pr.id, batchSize: 10, batchUom: 'KGS', lines: lines1 }, lalu);
check('Lalu cannot save a trial', !r.ok && code(r) === 'no_access', r);
let t1 = ok(api('rnd.trialSave', { projectId: pr.id, batchSize: 10, batchUom: 'KGS', method: 'Mix dry, sieve 100 mesh', lines: lines1 }, sona), 'trial 1');
const L = (t, id) => t.lines.find(l => l.itemId === id);
check('trial 1 is RDT/<FY>/0001, version 1, a draft', /^RDT\/\d{4}-\d{2}\/0001$/.test(t1.trial.no) && t1.trial.versionNo === 1 && t1.trial.status === 'draft', t1.trial);
check('amounts ₹100, ₹36, ₹250', L(t1, neem.id).amount === 100 && L(t1, talc.id).amount === 36 && L(t1, trich.id).amount === 250, t1.lines.map(l => l.amount));
check('neem cake: 0.1 BAG of 50 KGS at ₹20', L(t1, neem.id).uom === 'BAG' && L(t1, neem.id).factor === 50 && L(t1, neem.id).rate === 20 && L(t1, neem.id).role === 'active', L(t1, neem.id));
check('total ₹386, ₹38.60 a KGS against a target of ₹40', t1.trial.costTotal === 386 && t1.trial.costPerUnit === 38.6 && t1.trial.target === 40, t1.trial);
check('shares 50 %, 45 %, 5 %', L(t1, neem.id).pct === 50 && L(t1, talc.id).pct === 45 && L(t1, trich.id).pct === 5, t1.lines.map(l => l.pct));
check('the lines are in order 1–3', t1.lines.map(l => l.seq).join() === '1,2,3', t1.lines.map(l => l.seq));
check('Sona may edit, make, start a version and drop it', t1.can.edit && t1.can.made && t1.can.version && t1.can.drop && t1.can.file, t1.can);
check('the project moves to trials', ok(api('rnd.projectGet', { id: pr.id }, sona), 'pg').project.stage === 'trials');

// ---- rates refreshed while a draft: talc gets stock worth ₹700 for 100 KGS
ok(api('items.opening', { id: talc.id, qty: 100, unit_cost: 7 }, s.tok.store), 'talc stock');
check('the rate of talc is now its average cost ₹7', dtRndRate_(Store.get('mdm.item', talc.id)) === 7);
t1 = ok(api('rnd.trialSave', { projectId: pr.id, id: t1.trial.id, version: t1.trial.version, batchSize: 10, batchUom: 'KGS', method: 'Mix dry, sieve 100 mesh', lines: lines1 }, sona), 'trial 1 again');
check('saved again: talc ₹7, ₹31.50, total ₹381.50', L(t1, talc.id).rate === 7 && L(t1, talc.id).amount === 31.5 && t1.trial.costTotal === 381.5 && t1.trial.costPerUnit === 38.15, t1.trial);
check('still RDT/…/0001, version 1', /\/0001$/.test(t1.trial.no) && t1.trial.versionNo === 1);

// ---- made: rates frozen
r = api('rnd.trialMade', { id: t1.trial.id, madeOn: '2099-01-01' }, sona);
check('a trial cannot be made on a day after today', !r.ok && /madeOn/.test(err(r)), err(r));
r = api('rnd.trialMade', { id: t1.trial.id, madeOn: 'someday' }, sona);
check('a made-on that is not a date is refused', !r.ok && /madeOn/.test(err(r)), err(r));
const today = dtIstYmd_(new Date());
t1 = ok(api('rnd.trialMade', { id: t1.trial.id, madeOn: today }, sona), 'made');
check('trial 1 is made, by Sona, today', t1.trial.status === 'made' && t1.trial.madeOn === today && Store.get('rnd.trial', t1.trial.id).made_by_user_id === sonaId && t1.trial.madeBy === 'Sona', t1.trial);
check('a made trial may not be edited or made again', !t1.can.edit && !t1.can.made, t1.can);
r = api('rnd.trialSave', { projectId: pr.id, id: t1.trial.id, version: t1.trial.version, batchSize: 10, batchUom: 'KGS', lines: lines1 }, sona);
check('a made trial cannot be saved again', !r.ok && /made/i.test(err(r)), err(r));
ok(api('items.opening', { id: neem.id, qty: 100, unit_cost: 30 }, s.tok.store), 'neem stock');
check('neem cake now costs ₹30 a KGS', dtRndRate_(Store.get('mdm.item', neem.id)) === 30);
t1 = ok(api('rnd.trialGet', { id: t1.trial.id }, sona), 'get t1');
check('trial 1 still shows ₹381.50 (rates frozen once made)', t1.trial.costTotal === 381.5 && L(t1, neem.id).rate === 20 && L(t1, neem.id).amount === 100, t1.trial);

// ---- version 2
r = api('rnd.trialVersion', { id: t1.trial.id }, sona);
check('a version without saying what changed is refused', !r.ok && /changes/.test(err(r)), err(r));
r = api('rnd.trialVersion', { id: t1.trial.id, changes: 'Less talc' }, lalu);
check('Lalu cannot start a version', !r.ok);
const t2 = ok(api('rnd.trialVersion', { id: t1.trial.id, changes: 'Less talc' }, sona), 'version 2');
check('version 2: a draft, from trial 1, …/0002', t2.trial.versionNo === 2 && t2.trial.status === 'draft' && t2.parent.id === t1.trial.id && t2.parent.no === t1.trial.no && t2.parent.version === 1 && /\/0002$/.test(t2.trial.no), t2.trial);
check('version 2 has the same three lines, method and batch, "Less talc"', t2.lines.length === 3 && t2.lines.map(l => l.itemId).join() === [neem.id, talc.id, trich.id].join() && t2.trial.method === 'Mix dry, sieve 100 mesh' && t2.trial.batchSize === 10 && t2.trial.changes === 'Less talc', t2.lines);
check('version 2 takes today\'s rates: neem cake ₹30 → ₹150', L(t2, neem.id).rate === 30 && L(t2, neem.id).amount === 150 && t2.trial.costTotal === 431.5, t2.trial);
const t1b = ok(api('rnd.trialGet', { id: t1.trial.id }, sona), 'get t1b');
check('trial 1 lists version 2 as its child', t1b.children.length === 1 && t1b.children[0].id === t2.trial.id && t1b.children[0].version === 2, t1b.children);
r = api('rnd.trialSave', { projectId: pr.id, id: t2.trial.id, version: t2.trial.version, batchSize: 10, batchUom: 'KGS', changes: '', lines: lines1 }, sona);
check('a version saved without what changed is refused', !r.ok && /changes/.test(err(r)), err(r));

// ---- a batch counted in NOS: no shares, cost per NOS = total
const t3 = ok(api('rnd.trialSave', { projectId: pr.id, batchSize: 1, batchUom: 'NOS', lines: lines1 }, sona), 'trial NOS');
check('a batch of 1 NOS: no share for any line', t3.lines.every(l => l.pct === null), t3.lines.map(l => l.pct));
check('cost per NOS = the total', t3.trial.costPerUnit === t3.trial.costTotal && t3.trial.costTotal === 431.5, t3.trial);
check('…/0003, version 3 (no parent)', t3.trial.versionNo === 3 && t3.parent === null, t3.trial);

// ---- the project lists its trials by version
const pg = ok(api('rnd.projectGet', { id: pr.id }, sona), 'pg2');
check('the project lists three trials in version order', pg.trials.map(t => t.version).join() === '1,2,3' && pg.trials[1].parentNo === t1.trial.no && pg.trials[0].status === 'made' && pg.trials[0].madeOn === today, pg.trials);
check('Sona sees each trial\'s cost per unit', pg.trials[0].costPerUnit === 38.15 && pg.trials.every(t => t.approved === false), pg.trials);

// ---- the lab technician sees no ingredient or cost
const lt = ok(api('rnd.trialGet', { id: t1.trial.id }, lalu), 'lalu get');
check('Lalu\'s trial has no lines', !('lines' in lt), Object.keys(lt));
check('…and no cost or target', !('costTotal' in lt.trial) && !('costPerUnit' in lt.trial) && !('target' in lt.trial), lt.trial);
check('…but its number, status and method', lt.trial.no === t1.trial.no && lt.trial.status === 'made' && lt.trial.method === 'Mix dry, sieve 100 mesh', lt.trial);
check('Lalu may only enter test results on it (Drop 26.4)', Object.keys(lt.can).every(k => lt.can[k] === (k === 'test')), lt.can);
const lpg = ok(api('rnd.projectGet', { id: pr.id }, lalu), 'lalu pg');
check('Lalu\'s project lists trials without cost', lpg.trials.length === 3 && lpg.trials.every(t => !('costPerUnit' in t)), lpg.trials);
check('Sam cannot open a trial', !api('rnd.trialGet', { id: t1.trial.id }, sam).ok);

// ---- the lab technician on a draft; a trial of another project; an inactive item
const lt2 = ok(api('rnd.trialGet', { id: t2.trial.id }, lalu), 'lalu draft');
check('Lalu may do nothing on a draft either', lt2.trial.status === 'draft' && Object.keys(lt2.can).every(k => lt2.can[k] === false), lt2.can);
const prB = ok(api('rnd.projectSave', { name: 'Talc carrier study', productType: 'biopesticide', form: 'powder' }, sona), 'project B').project;
r = api('rnd.trialSave', { projectId: prB.id, id: t2.trial.id, version: t2.trial.version, batchSize: 10, batchUom: 'KGS', changes: 'Less talc', lines: lines1 }, sona);
check('a trial saved under another project is refused', !r.ok && code(r) === 'not_found', r);
const old = item('Old carrier', 'KGS', { purchase_rate: 5 });
Tx.run('t', Auth.user(dt), tx => tx.update('mdm.item', old.id, { status: 'inactive' }));
r = api('rnd.trialSave', { projectId: pr.id, batchSize: 10, batchUom: 'KGS', lines: [{ itemId: old.id, qty: 1, uom: 'KGS', role: 'carrier' }] }, sona);
check('an inactive item is refused on its line', !r.ok && /lines\[0\]\.itemId/.test(err(r)) && /Old carrier/.test(err(r)), err(r));
check('rnd.lookups does not offer it', !ok(api('rnd.lookups', {}, sona), 'lk2').items.some(i => i.id === old.id));
r = api('rnd.trialSave', { projectId: pr.id, batchSize: 10, batchUom: 'KGS', lines: [{ itemId: talc.id, qty: 1, uom: 'KGS', role: 'carrier', rate: -99 }] }, sona);
check('a rate sent with a line is ignored: talc at its own ₹7', r.ok && r.data.lines[0].rate === 7 && r.data.trial.costTotal === 7, r.data && r.data.lines);
// saved by Sona, made by Hari: Sona (who saved it, not its maker) drops it
const t5 = r.data;
ok(api('rnd.trialMade', { id: t5.trial.id, madeOn: today }, hari), 'made by Hari');
const t5d = ok(api('rnd.trialDrop', { id: t5.trial.id, reason: 'Carrier test only' }, sona), 'drop t5');
check('the person who saved it drops it though Hari made it', t5d.trial.status === 'dropped' && t5d.trial.madeBy === 'Hari', t5d.trial);

// ---- dropping
r = api('rnd.trialDrop', { id: t3.trial.id }, sona);
check('dropping needs a reason', !r.ok && /reason/.test(err(r)), err(r));
r = api('rnd.trialDrop', { id: t3.trial.id, reason: 'Wrong batch' }, sam);
check('Sam cannot drop it', !r.ok, r);
r = api('rnd.trialDrop', { id: t3.trial.id, reason: 'Wrong batch' }, lalu);
check('Lalu cannot drop it', !r.ok, r);
const t3d = ok(api('rnd.trialDrop', { id: t3.trial.id, reason: 'Wrong batch' }, sona), 'drop');
check('Sona drops her trial with a reason', t3d.trial.status === 'dropped' && t3d.trial.decisionNote === 'Wrong batch' && !t3d.can.drop && !t3d.can.edit, t3d.trial);
r = api('rnd.trialDrop', { id: t3.trial.id, reason: 'Again' }, sona);
check('a dropped trial cannot be dropped again', !r.ok, err(r));
// Hari did not make or save version 2, but approves: he may drop it
check('Hari (approver) may drop version 2', ok(api('rnd.trialGet', { id: t2.trial.id }, hari), 'hg').can.drop === true);

// ---- files
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
r = api('rnd.trialFile', { id: t1.trial.id, files: [{ dataUrl: 'data:text/plain;base64,aGk=', name: 'note.txt' }] }, sona);
check('a text file is refused', !r.ok && /files/.test(err(r)), err(r));
r = api('rnd.trialFile', { id: t1.trial.id, files: [{ dataUrl: png, name: 'jar.png' }] }, lalu);
check('Lalu cannot add a file', !r.ok, r);
const tf = ok(api('rnd.trialFile', { id: t1.trial.id, files: [{ dataUrl: png, name: 'jar.png' }] }, sona), 'file');
check('the photo is kept on the trial', tf.files.length === 1 && tf.files[0].mime === 'image/png' && tf.files[0].fileId, tf.files);
const f = ok(api('rnd.file', { id: t1.trial.id, fileId: tf.files[0].fileId }, hari), 'open');
check('Hari opens the photo', f.mime === 'image/png' && f.dataUrl === png, f.name);
check('Sam may not open it', !api('rnd.file', { id: t1.trial.id, fileId: tf.files[0].fileId }, sam).ok);
check('a file of another trial is not found', !api('rnd.file', { id: t2.trial.id, fileId: tf.files[0].fileId }, hari).ok);
check('opening it is logged as an export', Store.find('wf.audit_log', a => a.record_id === t1.trial.id && a.action === 'export').length === 1);

// ---- History of a trial
const h = ok(api('history.get', { table: 'rnd.trial', id: t1.trial.id }, sona), 'history');
check('History lists the saves of the trial and its lines', h.lines.length >= 4 && h.lines.every(l => l.text && l.who), h.lines.map(l => l.who + ': ' + l.text));
check('Sam may not see it', !api('history.get', { table: 'rnd.trial', id: t1.trial.id }, sam).ok);
done();
