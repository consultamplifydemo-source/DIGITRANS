// Drop 26 task 1: department D7 Research & Development, schema rnd, module RND and its tables, the three R&D job roles,
// the number series RDP and RDT, and the seeded parameter library. A second setupAll adds nothing.
const fs = require('fs');
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const RND_TABLES = ['parameter', 'project', 'spec_line', 'trial', 'trial_line', 'stability_study', 'stability_point', 'test_result'];

// ---- department, schema, file and tabs
check('DD_VERSION is 3.09', DT.DD_VERSION === '3.09', DT.DD_VERSION);
const d7 = Store.find('mdm.department', d => d.code === 'D7')[0];
check('department D7 Research & Development on schema rnd', d7 && d7.name === 'Research & Development' && d7.transaction_schema === 'rnd', d7);
const fileRow = Store.all('cfg.files').find(f => f.schema === 'rnd');
check('cfg.files has the rnd file', !!fileRow, Store.all('cfg.files').map(f => f.schema));
const rndFile = fileRow && Object.values(global.__G.files).find(f => f.ss && f.ss.getId() === fileRow.spreadsheet_id);
check('the rnd file holds all eight tabs', rndFile && RND_TABLES.every(t => rndFile.ss.getSheetByName(t)), rndFile && rndFile.ss.sheets.map(s => s.name));
RND_TABLES.forEach(t => check('table rnd.' + t + ' is in the dictionary', Config.has('rnd.' + t)));
const cols = t => Config.table(t).cols.map(c => c.n);
check('rnd.project has code, product_type, form, stage, target_cost', ['code', 'product_type', 'form', 'stage', 'target_cost', 'target_uom', 'owner_user_id', 'approved_trial_id'].every(c => cols('rnd.project').includes(c)), cols('rnd.project'));
check('rnd.trial has trial_no, version_no, cost_total, files', ['trial_no', 'version_no', 'parent_trial_id', 'cost_total', 'cost_per_unit', 'files', 'made_by_user_id'].every(c => cols('rnd.trial').includes(c)), cols('rnd.trial'));
check('rnd.spec_line has parameter_id', cols('rnd.spec_line').includes('parameter_id'));
check('rnd.test_result has file and point_id', ['file', 'point_id', 'number_value', 'grade'].every(c => cols('rnd.test_result').includes(c)));

// ---- job roles and designations
const role = c => Store.find('mdm.role', r => r.code === c && !r.deleted_at)[0];
const head = role('RND_HEAD'), sci = role('RND_SCIENTIST'), tech = role('RND_LAB_TECH');
check('RND_HEAD: job, L2, D7, reports to GM, off', head && head.kind === 'job' && head.authority_level === 'L2' && head.department_code === 'D7' && head.reports_to_role_code === 'GM' && head.status === 'inactive', head);
check('RND_SCIENTIST: job, L3, reports to RND_HEAD, off', sci && sci.kind === 'job' && sci.authority_level === 'L3' && sci.reports_to_role_code === 'RND_HEAD' && sci.status === 'inactive', sci);
check('RND_LAB_TECH: job, L4, reports to RND_HEAD, off', tech && tech.kind === 'job' && tech.authority_level === 'L4' && tech.reports_to_role_code === 'RND_HEAD' && tech.status === 'inactive', tech);
const des = c => Store.find('mdm.designation', d => d.code === c && !d.deleted_at && d.company_id === co)[0];
const dHead = des('JR-RND_HEAD'), dSci = des('JR-RND_SCIENTIST'), dTech = des('JR-RND_LAB_TECH');
check('designations JR-RND_* exist, off, in D7', [dHead, dSci, dTech].every(d => d && d.status === 'inactive' && d.department_code === 'D7'), [dHead, dSci, dTech]);
check('the lab technician and scientist report to the R&D Head', dSci && dTech && dSci.reports_to_designation_id === dHead.id && dTech.reports_to_designation_id === dHead.id);

// ---- rights, from the installed role rights
const permCode = {}; Store.all('mdm.permission').forEach(p => { if (!p.deleted_at) permCode[p.id] = p.code; });
const rights = c => { const r = role(c); return Store.find('mdm.role_permission', x => x.role_id === r.id && !x.deleted_at).map(x => permCode[x.permission_id]).filter(Boolean); };
const has = (c, code) => rights(c).includes(code);
check('rnd.trial.approve is a right', Object.values(permCode).includes('rnd.trial.approve'));
check('the lab technician enters results', has('RND_LAB_TECH', 'rnd.test_result.create') && has('RND_LAB_TECH', 'rnd.test_result.edit'));
check('the lab technician sees projects, trials, specs, parameters, studies, points and results', ['rnd.project', 'rnd.spec_line', 'rnd.parameter', 'rnd.trial', 'rnd.stability_study', 'rnd.stability_point', 'rnd.test_result'].every(t => has('RND_LAB_TECH', t + '.view')));
check('the lab technician never sees trial lines', !rights('RND_LAB_TECH').some(c => c.startsWith('rnd.trial_line.')), rights('RND_LAB_TECH').filter(c => c.startsWith('rnd.')));
check('the lab technician cannot approve or change projects', !has('RND_LAB_TECH', 'rnd.trial.approve') && !has('RND_LAB_TECH', 'rnd.project.create') && !has('RND_LAB_TECH', 'rnd.trial.create'));
check('the scientist works every R&D table but does not approve', ['rnd.project.create', 'rnd.trial.edit', 'rnd.trial_line.view', 'rnd.trial_line.create', 'rnd.stability_study.create', 'rnd.parameter.create'].every(c => has('RND_SCIENTIST', c)) && !has('RND_SCIENTIST', 'rnd.trial.approve'));
['RND_HEAD', 'GM', 'OWNER'].forEach(c => check(c + ' holds rnd.trial.approve', has(c, 'rnd.trial.approve')));
check('the R&D Head decides approvals', has('RND_HEAD', 'wf.approval_request.approve') && has('RND_HEAD', 'rnd.trial_line.view'));
check('the owner and the GM see every R&D table', ['OWNER', 'GM'].every(c => RND_TABLES.every(t => has(c, 'rnd.' + t + '.view'))));
check('the owner and the GM change nothing in R&D', ['OWNER', 'GM'].every(c => !rights(c).some(x => x.startsWith('rnd.') && !x.endsWith('.view') && x !== 'rnd.trial.approve')), ['OWNER', 'GM'].map(c => rights(c).filter(x => x.startsWith('rnd.') && !x.endsWith('.view') && x !== 'rnd.trial.approve')));
['CLIENT_SUPER', 'SALES_MGR', 'STORE_MGR', 'ACC_MGR', 'ACCOUNTANT', 'SYS_ADMIN', 'PROD_SUP', 'LAB', 'STAT_AUDITOR', 'HR_MGR'].forEach(c =>
  check(c + ' holds no R&D right', !rights(c).some(x => x.startsWith('rnd.')), rights(c).filter(x => x.startsWith('rnd.'))));
// in the dictionary: only the R&D roles, the owner, the GM and the DigiTrans account hold any rnd right
const dd = JSON.parse(fs.readFileSync(__dirname + '/dictionary.json', 'utf8'));
const rp = dd.role_permission, rh = rp[0];
const holders = new Set(); rp.slice(1).filter(r => String(r[0]).startsWith('rnd.')).forEach(r => rh.forEach((x, i) => { if (i && r[i] === 'Y') holders.add(x); }));
check('only R&D roles, the owner, the GM and DigiTrans hold rnd rights (no job role through a base role)', [...holders].sort().join(',') === 'DT_SUPER,GM,OWNER,RND_HEAD,RND_LAB_TECH,RND_SCIENTIST', [...holders].sort());

// ---- module
const mods = ok(api('modules.list', {}, dt), 'modules');
const rnd = mods.modules.find(m => m.code === 'RND');
check('module RND is listed, off, depends on nothing', rnd && !rnd.on && rnd.dependsOn.length === 0 && /Research and development/.test(rnd.name), rnd);
check('module RND belongs to D7', Store.all('cfg.module').find(m => m.code === 'RND').owner_dept === 'D7');
check('profile M2 has RND among its default modules', Store.all('cfg.profile_module').some(r => r.profile_code === 'M2' && r.module_code === 'RND'));
check('RND is in no product part', !PARTS_.some(p => (p.modules || []).includes('RND')));

// ---- departments in the lists
const deps = ok(api('departments.list', {}, dt), 'departments').departments;
check('departments.list includes D7', deps.some(d => d.code === 'D7' && d.name === 'Research & Development'), deps.map(d => d.code));
check('Roles.gs names D7', DEPT_NAMES_.D7 === 'Research & Development');
check('Dashboards.gs maps D7 to no dashboard', Array.isArray(DASH_DEPT_OF_.D7) && DASH_DEPT_OF_.D7.length === 0);
check('TILE_GROUPS has rnd after ops', TILE_GROUPS.indexOf('rnd') === TILE_GROUPS.indexOf('ops') + 1);
check('NUMBER_TARGETS rnd_project and rnd_trial', NUMBER_TARGETS.rnd_project.join() === 'rnd.project,code' && NUMBER_TARGETS.rnd_trial.join() === 'rnd.trial,trial_no');
check('a new group company copies the parameter library', CLONE_TABLES_.includes('rnd.parameter'));
const html = fs.readFileSync(__dirname + '/../../src/Index.html', 'utf8');
check('the page orders the rnd group after ops', /var GROUP_ORDER = \[[^\]]*'ops', 'rnd'/.test(html));
check('the page knows D7 in its fallbacks', /code: 'D7', name: 'Research & Development'/.test(html) && /EX_DEPT = \{[^}]*D7:/.test(html));
check('the clearance of an R&D leaver goes to the R&D Head', dtClearMine_({ can: () => false, roles: ['RND_HEAD'] }, { department_code: 'D7' }));

// ---- captions
const txt = JSON.stringify(dd.ui_text), act = JSON.stringify(dd.ui_action);
check('icons rnd_lab and grp_rnd', /"rnd_lab","science"/.test(act) && /"grp_rnd","science"/.test(act));
['fertiliser', 'biofertiliser', 'biopesticide', 'insecticide', 'fungicide', 'growth_promoter', 'powder', 'granule', 'liquid', 'wettable_powder', 'emulsion', 'suspension',
  'idea', 'trials', 'shelf_life', 'dropped', 'made', 'testing', 'failed', 'carrier', 'additive', 'solvent', 'ambient', 'c25', 'c30', 'c40', 'c54_accelerated'].forEach(c =>
  check('caption opt.' + c + ' in three languages', (dd.ui_text || []).some(r => r[0] === 'opt.' + c && r[1] && /[\u0900-\u097F]/.test(r[2]) && /[\u0D00-\u0D7F]/.test(r[3]))));

// ---- number series and parameters
const ser = t => Store.find('mdm.number_series', n => n.company_id === co && n.document_type === t && !n.deleted_at);
check('number series rnd_project RDP/{FY}/####', ser('rnd_project').length === 1 && ser('rnd_project')[0].pattern === 'RDP/{FY}/####', ser('rnd_project'));
check('number series rnd_trial RDT/{FY}/####', ser('rnd_trial').length === 1 && ser('rnd_trial')[0].pattern === 'RDT/{FY}/####', ser('rnd_trial'));
const params = Store.acrossCompanies(() => Store.all('rnd.parameter')).filter(p => p.company_id === co && !p.deleted_at);
check('seven seeded parameters', params.length === 7 && RND_PARAMS_.every(x => params.some(p => p.name === x[0])), params.map(p => p.name));
const cont = params.find(p => p.name === 'Contamination'), cfu = params.find(p => p.name === 'Cell count');
check('Contamination is pass or fail, Cell count a number in CFU/g', cont && cont.kind === 'pass_fail' && cfu && cfu.kind === 'number' && cfu.unit === 'CFU/g' && params.every(p => p.status === 'active'), [cont, cfu]);

// ---- the R&D Head's line: a fresh install has no General Manager designation yet (as for every job role reporting to the GM);
//      once the company has one, setupAll puts the R&D Head under it
const roleId = c => role(c).id;
const desSave = b => ok(api('designations.save', b, dt), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id;
const md = desSave({ title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
const gmD = desSave({ title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: md, role: roleId('GM') });
setupAll(); Store._memo = {}; Store._known = {};
check('the R&D Head reports to the General Manager', Store.get('mdm.designation', dHead.id).reports_to_designation_id === gmD, Store.get('mdm.designation', dHead.id).reports_to_designation_id);
check('the scientist still reports to the R&D Head', Store.get('mdm.designation', dSci.id).reports_to_designation_id === dHead.id);

// ---- a further setupAll adds nothing
const count = () => ({ dep: Store.all('mdm.department').length, ser: Store.find('mdm.number_series', n => /^rnd_/.test(n.document_type)).length,
  par: Store.acrossCompanies(() => Store.all('rnd.parameter')).length, role: Store.all('mdm.role').length, des: Store.find('mdm.designation', d => /^JR-RND/.test(d.code)).length,
  rp: Store.all('mdm.role_permission').filter(x => !x.deleted_at).length });
const before = count();
setupAll(); Store._memo = {}; Store._known = {};
const after = count();
check('a second setupAll adds no department, series, parameter, role, designation or right', JSON.stringify(before) === JSON.stringify(after), [before, after]);
done();
