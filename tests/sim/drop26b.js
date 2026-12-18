// Drop 26 task 2: R&D projects, the parameter library and the specification (server). Sona (R&D Scientist) starts the project
// "Neem bio-pesticide" (biopesticide, wettable powder, target cost ₹120 a KGS): RDP/<FY>/0001 at the idea stage. Sam (Sales manager) holds
// no R&D right; Lalu (Lab technician) sees the project without its target cost. The library lists the seven seeded parameters; Sona adds
// Spore count, and a second "spore COUNT" is refused. The specification: Cell count ≥ 1e8, pH 6.5–7.5, Contamination (all mandatory),
// Moisture ≤ 8 (optional); a line with min 9 and max 7 is refused. Grading by hand. On hold needs a reason; back to trials; History.
const { check, signInAs, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const s = sales19('2602'), { ok, dt } = s, err = r => (r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ');
const code = r => (r.errors || [])[0] && r.errors[0].code;

// ---- RND off: nothing answers
let r = api('rnd.home', {}, dt);
check('with RND off, rnd.home answers module_off', !r.ok && code(r) === 'module_off', r);

ok(api('modules.apply', { changes: [{ code: 'RND', on: true }], reason: 'R&D lab starts' }, dt), 'mods');
ok(api('jobroles.apply', { changes: ['RND_HEAD', 'RND_SCIENTIST', 'RND_LAB_TECH'].map(c => ({ code: c, on: true })), reason: 'R&D team joins' }, dt), 'jr');
const mk = (name, login, role, pin) => signInAs(login, ok(api('users.save', { name, login, roles: [role] }, dt), 'u ' + name).tempPin, pin);
const hari = mk('Hari', 'hari26b@demo.in', 'RND_HEAD', '614826'), sona = mk('Sona', 'sona26b@demo.in', 'RND_SCIENTIST', '625826');
const lalu = mk('Lalu', 'lalu26b@demo.in', 'RND_LAB_TECH', '636826'), sam = mk('Sam', 'sam26b@demo.in', 'SALES_MGR', '647826');

// ---- a project
r = api('rnd.projectSave', { name: '', productType: 'biopesticide', form: 'wettable_powder' }, sona);
check('a project needs a name', !r.ok && /name/.test(err(r)), err(r));
r = api('rnd.projectSave', { name: 'X', productType: 'rocket', form: 'wettable_powder' }, sona);
check('an unknown product type is refused', !r.ok && /productType/.test(err(r)), err(r));
let pr = ok(api('rnd.projectSave', { name: 'Neem bio-pesticide', productType: 'biopesticide', form: 'wettable_powder', objective: 'A neem-based wettable powder against sucking pests', targetCost: 120, targetUom: 'KGS' }, sona), 'project').project;
check('the project is RDP/<FY>/0001', /^RDP\/\d{4}-\d{2}\/0001$/.test(pr.code), pr.code);
check('a new project is at the idea stage, led by Sona', pr.stage === 'idea' && pr.ownerUserId === Store.find('mdm.user', u => u.login === 'sona26b@demo.in')[0].id, pr);
check('Sona sees the target cost ₹120 a KGS', pr.targetCost === 120 && pr.targetUom === 'KGS', pr);
const pid = pr.id;

r = api('rnd.home', {}, sam);
check('Sam (Sales manager) is refused rnd.home', !r.ok && code(r) === 'no_access', r);
r = api('rnd.projectGet', { id: pid }, sam);
check('Sam cannot open the project', !r.ok, r);
const home = ok(api('rnd.home', {}, lalu), 'home lalu');
check('Lalu sees the project on R&D lab', home.projects.length === 1 && home.projects[0].code === pr.code && home.projects[0].stage === 'idea' && home.projects[0].trials === 0, home.projects);
check('Lalu may not start projects or add parameters', home.can.project === false && home.can.param === false, home.can);
check('rnd.home sends due checks (none yet)', Array.isArray(home.due) && home.due.length === 0);
const lp = ok(api('rnd.projectGet', { id: pid }, lalu), 'get lalu');
check('Lalu sees the project without its target cost', lp.project.name === 'Neem bio-pesticide' && !('targetCost' in lp.project), lp.project);
check('Lalu may not change it', !lp.can.edit && !lp.can.spec && !lp.can.stage && !lp.can.trial, lp.can);
check('Lalu cannot save a project', !api('rnd.projectSave', { id: pid, version: pr.version, name: 'Renamed', productType: 'biopesticide', form: 'powder' }, lalu).ok);
check('the home search finds it by name and not by other words', ok(api('rnd.home', { q: 'neem' }, sona), 'q').projects.length === 1 && ok(api('rnd.home', { q: 'fertiliser zinc' }, sona), 'q2').projects.length === 0);

// a target cost from someone who cannot see costs is ignored; the head's edit keeps it
pr = ok(api('rnd.projectSave', { id: pid, version: pr.version, name: 'Neem bio-pesticide', productType: 'biopesticide', form: 'wettable_powder', targetCost: 150, targetUom: 'KGS', note: 'Pilot for the Kerala market' }, hari), 'edit').project;
check('the R&D Head edits it: target ₹150, the note kept', pr.targetCost === 150 && pr.note === 'Pilot for the Kerala market', pr);
r = api('rnd.projectSave', { id: pid, version: 1, name: 'Neem bio-pesticide', productType: 'biopesticide', form: 'wettable_powder' }, sona);
check('a save from an old copy is refused', !r.ok && code(r) === 'changed', r);
r = api('rnd.projectSave', { id: pid, version: pr.version, name: 'Neem bio-pesticide', productType: 'biopesticide', form: 'wettable_powder', startOn: '2026-02-31' }, hari);
check('a start date that is not a real day is refused', !r.ok && /startOn/.test(err(r)), err(r));
r = api('rnd.projectSave', { id: pid, version: pr.version, name: 'Neem bio-pesticide', productType: 'biopesticide', form: 'wettable_powder', startOn: '2026-12-10', targetOn: '2026-11-30' }, hari);
check('a target date before the start is refused', !r.ok && /targetOn/.test(err(r)), err(r));
pr = ok(api('rnd.projectSave', { id: pid, version: pr.version, name: 'Neem bio-pesticide', productType: 'biopesticide', form: 'wettable_powder', startOn: '2026-12-01', targetOn: '2027-03-31' }, hari), 'dates').project;
check('the dates are saved; what was left out is kept (objective, note, unit, target cost)', pr.startOn === '2026-12-01' && pr.targetOn === '2027-03-31' && pr.objective === 'A neem-based wettable powder against sucking pests' && pr.note === 'Pilot for the Kerala market' && pr.targetUom === 'KGS' && pr.targetCost === 150, pr);
pr = ok(api('rnd.projectSave', { id: pid, version: pr.version, name: 'Neem bio-pesticide', productType: 'biopesticide', form: 'wettable_powder', note: '' }, hari), 'clear').project;
check('an empty note sent clears it; the dates stay', pr.note === '' && pr.startOn === '2026-12-01' && pr.targetOn === '2027-03-31', pr);
pr = ok(api('rnd.projectSave', { id: pid, version: pr.version, name: 'Neem bio-pesticide', productType: 'biopesticide', form: 'wettable_powder', note: 'Pilot for the Kerala market' }, hari), 'note back').project;

// ---- the parameter library
let pl = ok(api('rnd.params', {}, sona), 'params');
check('the library lists the seven seeded parameters', pl.params.length === 7 && RND_PARAMS_.every(x => pl.params.some(p => p.name === x[0])), pl.params.map(p => p.name));
check('Sona may add parameters', pl.can.create === true, pl.can);
const spore = ok(api('rnd.paramSave', { name: 'Spore count', unit: 'CFU/g', kind: 'number', method: 'Plate count on PDA' }, sona), 'spore').param;
check('Spore count is added, active, a number in CFU/g', spore.status === 'active' && spore.kind === 'number' && spore.unit === 'CFU/g', spore);
r = api('rnd.paramSave', { name: 'spore COUNT', unit: 'CFU/g', kind: 'number' }, sona);
check('a second "spore COUNT" is refused', !r.ok && /name/.test(err(r)), err(r));
r = api('rnd.paramSave', { name: 'Colour', kind: 'colour' }, sona);
check('an unknown kind is refused', !r.ok && /kind/.test(err(r)), err(r));
check('Lalu cannot add a parameter', !api('rnd.paramSave', { name: 'Odour', kind: 'text' }, lalu).ok);
const retired = ok(api('rnd.paramSave', { id: spore.id, version: spore.version, name: 'Spore count', unit: 'CFU/g', kind: 'number', status: 'retired' }, sona), 'retire').param;
check('a parameter is retired, never deleted', retired.status === 'retired' && !!Store.get('rnd.parameter', spore.id), retired);
const again = ok(api('rnd.paramSave', { name: 'Spore count', unit: 'CFU/ml', kind: 'number' }, sona), 'again').param;
check('a name is free again once the old one is retired', again.status === 'active' && again.id !== spore.id);
pl = ok(api('rnd.params', {}, lalu), 'params lalu');
const P = n => pl.params.find(p => p.name === n && p.status === 'active');
check('Lalu reads the library (9 rows, retired included)', pl.params.length === 9 && pl.can.create === false, pl.params.length);

// ---- the specification
r = api('rnd.specSave', { projectId: pid, parameterId: P('Cell count').id, min: 1e8, mandatory: true }, lalu);
check('Lalu cannot add a spec line', !r.ok && code(r) === 'no_access', r);
const cell = ok(api('rnd.specSave', { projectId: pid, parameterId: P('Cell count').id, min: 1e8, mandatory: true }, sona), 'cell');
let spec = cell.spec;
check('Cell count: seq 1, CFU/g, a number, min 1e8, mandatory', spec.length === 1 && spec[0].seq === 1 && spec[0].parameter === 'Cell count' && spec[0].unit === 'CFU/g' && spec[0].kind === 'number' && spec[0].min === 1e8 && spec[0].max === null && spec[0].mandatory === true, spec[0]);
spec = ok(api('rnd.specSave', { projectId: pid, parameterId: P('pH').id, min: 6.5, max: 7.5, mandatory: true }, sona), 'ph').spec;
spec = ok(api('rnd.specSave', { projectId: pid, parameterId: P('Contamination').id, mandatory: true }, sona), 'cont').spec;
spec = ok(api('rnd.specSave', { projectId: pid, parameterId: P('Moisture').id, max: 8, mandatory: false, method: 'Karl Fischer' }, sona), 'moist').spec;
const L = n => spec.find(x => x.parameter === n);
check('four lines in order 1–4', spec.map(x => x.seq).join() === '1,2,3,4' && spec.map(x => x.parameter).join() === 'Cell count,pH,Contamination,Moisture', spec.map(x => x.seq + x.parameter));
check('pH 6.5–7.5 brings its method', L('pH').min === 6.5 && L('pH').max === 7.5 && L('pH').method === 'pH meter, 1:10 suspension', L('pH'));
check('Contamination is pass or fail, no limits', L('Contamination').kind === 'pass_fail' && L('Contamination').min === null && L('Contamination').max === null, L('Contamination'));
check('Moisture ≤ 8, optional, its own method', L('Moisture').max === 8 && L('Moisture').mandatory === false && L('Moisture').method === 'Karl Fischer' && L('Moisture').unit === '%', L('Moisture'));
r = api('rnd.specSave', { projectId: pid, parameterId: P('Active content').id, min: 9, max: 7, mandatory: true }, sona);
check('a line with min 9 and max 7 is refused', !r.ok && /max/.test(err(r)), err(r));
r = api('rnd.specSave', { projectId: pid, parameterId: P('pH').id, min: 6, mandatory: true }, sona);
check('a parameter already in the specification is refused', !r.ok && /parameterId/.test(err(r)), err(r));
r = api('rnd.specSave', { projectId: pid, parameterId: P('Viscosity').id, min: 'thick', mandatory: false }, sona);
check('a limit that is not a number is refused', !r.ok && /min/.test(err(r)), err(r));
r = api('rnd.specSave', { projectId: pid, parameterId: spore.id, mandatory: false }, sona);
check('a retired parameter cannot be added', !r.ok && /parameterId/.test(err(r)), err(r));
// a line's limits change; its kind stays the parameter's
const ph = L('pH'), ph2 = ok(api('rnd.specSave', { projectId: pid, id: ph.id, parameterId: ph.parameterId, min: 6.0, max: 7.5, unit: '', mandatory: true }, sona), 'ph2').spec.find(x => x.id === ph.id);
check('pH limits changed to 6–7.5; kind stays number', ph2.min === 6 && ph2.kind === 'number' && ph2.seq === 2, ph2);
// retiring: a line without results is deleted
r = api('rnd.specRetire', { id: L('Moisture').id }, sona);
check('retiring needs a reason', !r.ok && /reason/.test(err(r)), err(r));
const vis = ok(api('rnd.specSave', { projectId: pid, parameterId: P('Viscosity').id, max: 500, mandatory: false }, sona), 'vis').spec.find(x => x.parameter === 'Viscosity');
check('Viscosity comes in at seq 5', vis.seq === 5, vis);
spec = ok(api('rnd.specRetire', { id: vis.id, reason: 'Not needed for a powder' }, sona), 'ret').spec;
check('a line without results is taken out, not kept as retired', !spec.some(x => x.id === vis.id) && !!Store.get('rnd.spec_line', vis.id).deleted_at, spec.map(x => x.parameter));
// a line with results is retired, never deleted (a result row written straight in: results come with Task 4)
const moist = L('Moisture');
Tx.run('t', Auth.user(sona), tx => tx.insert('rnd.test_result', { trial_id: tx.insert('rnd.trial', { project_id: pid, trial_no: 'RDT/T/1', version_no: 1, batch_size: 1, batch_uom: 'KGS', status: 'testing' }).id, spec_line_id: moist.id, value: '7', number_value: 7, grade: 'good', tested_on: dtYmd_(new Date()), tested_by_user_id: Auth.user(lalu).id }));
const ms = ok(api('rnd.projectGet', { id: pid }, sona), 'g').spec.find(x => x.id === moist.id);
check('Moisture shows it has results', ms.hasResults === true, ms);
r = api('rnd.specSave', { projectId: pid, id: moist.id, parameterId: P('Viscosity').id, mandatory: false }, sona);
check('a line with results cannot take another parameter', !r.ok && /parameterId/.test(err(r)), err(r));
spec = ok(api('rnd.specRetire', { id: moist.id, reason: 'Method changed' }, sona), 'ret2').spec;
check('a line with results is retired and kept', spec.find(x => x.id === moist.id).status === 'retired' && Store.get('rnd.spec_line', moist.id).status === 'retired', spec.map(x => x.parameter + ':' + x.status));
r = api('rnd.specSave', { projectId: pid, id: moist.id, parameterId: moist.parameterId, max: 9, mandatory: false }, sona);
check('a retired line cannot be changed', !r.ok, r);

// ---- grading by hand
const g = (k, mn, mx, v) => dtRndGrade_(k, mn, mx, v);
check('7.0 within 6.5–7.5 is good', g('number', 6.5, 7.5, '7.0').grade === 'good' && g('number', 6.5, 7.5, '7.0').number === 7);
check('8 above 7.5 is rejected', g('number', 6.5, 7.5, '8').grade === 'rejected');
check('6.5 on the limit is good', g('number', 6.5, 7.5, '6.5').grade === 'good');
check('2e8 with only a lower limit 1e8 is good; 5e7 rejected', g('number', 1e8, null, '2e8').grade === 'good' && g('number', 1e8, '', '5e7').grade === 'rejected');
check('abc for a number gives an error, no grade', g('number', 6.5, 7.5, 'abc').error !== '' && g('number', 6.5, 7.5, 'abc').grade === '');
check('fail is rejected, pass good', g('pass_fail', null, null, 'fail').grade === 'rejected' && g('pass_fail', null, null, 'Pass').grade === 'good');
check('maybe for pass or fail gives an error', g('pass_fail', null, null, 'maybe').error !== '');
check('text "clear" is good; empty text is an error', g('text', null, null, 'clear').grade === 'good' && g('text', null, null, '').error !== '' && g('text', null, null, '').grade === '');
check('dtRndSeesCost_: Sona yes, Lalu no', dtRndSeesCost_(Auth.user(sona)) === true && dtRndSeesCost_(Auth.user(lalu)) === false);

// ---- stage by hand
r = api('rnd.projectStage', { id: pid, stage: 'on_hold' }, sona);
check('on hold without a reason is refused', !r.ok && /reason/.test(err(r)), err(r));
r = api('rnd.projectStage', { id: pid, stage: 'trials', reason: '' }, sona);
check('trials only from on hold', !r.ok, err(r));
r = api('rnd.projectStage', { id: pid, stage: 'approved', reason: 'x' }, sona);
check('approved is not set by hand', !r.ok, err(r));
pr = ok(api('rnd.projectStage', { id: pid, stage: 'on_hold', reason: 'Neem oil supply uncertain' }, sona), 'hold').project;
check('on hold with its reason', pr.stage === 'on_hold' && pr.stageReason === 'Neem oil supply uncertain', pr);
check('Lalu cannot change the stage', !api('rnd.projectStage', { id: pid, stage: 'trials' }, lalu).ok);
pr = ok(api('rnd.projectStage', { id: pid, stage: 'trials' }, sona), 'back').project;
check('back to trials', pr.stage === 'trials', pr);

// ---- a second project: the series runs on; dropped is final
const p2 = ok(api('rnd.projectSave', { name: 'Seaweed growth promoter', productType: 'growth_promoter', form: 'liquid' }, hari), 'p2').project;
check('the second project is …/0002', /\/0002$/.test(p2.code), p2.code);
r = api('rnd.projectStage', { id: p2.id, stage: 'dropped' }, hari);
check('dropping needs a reason', !r.ok && /reason/.test(err(r)), err(r));
ok(api('rnd.projectStage', { id: p2.id, stage: 'dropped', reason: 'Seaweed extract too costly' }, hari), 'drop');
r = api('rnd.projectSave', { id: p2.id, name: 'Seaweed growth promoter 2', productType: 'growth_promoter', form: 'liquid' }, hari);
check('a dropped project cannot be changed; the message says dropped, not a code', !r.ok && /dropped/i.test(err(r)), err(r));
check('a dropped project cannot go back to trials', !api('rnd.projectStage', { id: p2.id, stage: 'trials' }, hari).ok);

// ---- History
const h = ok(api('history.get', { table: 'rnd.project', id: pid }, sona), 'history');
check('History lists the saves of the project and its specification', h.lines.length >= 6 && h.lines.every(l => l.text && l.who), h.lines.map(l => l.who + ': ' + l.text));
check('Lalu sees the History too (he may open the project)', ok(api('history.get', { table: 'rnd.project', id: pid }, lalu), 'h lalu').lines.length === h.lines.length);
check('Sam may not', !api('history.get', { table: 'rnd.project', id: pid }, sam).ok);
done();
