// Upgrade from main before Drop 26 (commit 1efbeb9, dd-3.08) to Drop 26.1 (dd-3.09): department D7, the rnd file and its
// tabs, module RND, the R&D job roles and their designations, the number series RDP and RDT and the parameter library.
// The old tree is taken from git into a temporary folder; old data must stay as it was; a second setupAll adds nothing.
const fs = require('fs'), vm = require('vm'), path = require('path'), os = require('os'), cp = require('child_process');
const G = require('./gas.js');
const REPO = path.join(__dirname, '..', '..'), NEW = path.join(REPO, 'src');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'up26-'));
cp.execFileSync('git', ['archive', '--format=tar', '-o', path.join(TMP, 'old.tar'), '1efbeb9', 'src', 'tests/sim/dictionary.json'], { cwd: REPO });
cp.execFileSync('tar', ['-xf', 'old.tar'], { cwd: TMP });
const OLD = path.join(TMP, 'src');
let failures = 0;
const check = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 400))); if (!cond) failures++; };
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 300)); return r.data; };
const loadTree = dir => vm.runInThisContext(fs.readdirSync(dir).filter(f => /\.gs$/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
  .map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n'));

// ---- 1. the system as it is live before Drop 26
const root = G.folderObj('root'), demo = root.createFolder('DigiTrans').createFolder('demo');
const cfgF = demo.createFolder('config'); demo.createFolder('data'); demo.createFolder('documents'); demo.createFolder('backup');
const cfg = new G.SS('demo_config'); cfg.sheets = [];
G.files[cfg.id] = { name: 'demo_config', mime: 'sheet', parent: cfgF.getId(), ss: cfg };
for (const [name, rows] of Object.entries(JSON.parse(fs.readFileSync(path.join(TMP, 'tests/sim/dictionary.json'), 'utf8')))) {
  const sh = cfg.insertSheet(name); sh.maxC = Math.max(26, rows[0].length); sh.maxR = Math.max(1000, rows.length + 10); sh.data = rows.map(r => r.slice());
}
loadTree(OLD);
check('old code is dd-3.08', DT.DD_VERSION === '3.08', DT.DD_VERSION);
setupAll();
const signIn = (login, pin, newPin) => { const r = ok(api('auth.signIn', { login, secret: pin }), 'sign in ' + login); if (r.mustChange) ok(api('auth.changeSecret', { secret: newPin, confirm: newPin }, r.token), 'change'); return r.token; };
const dt = signIn('digitrans.admin', '246810', '730519');
const acct = signIn('biju26@demo.in', ok(api('users.save', { name: 'Biju Accounts', login: 'biju26@demo.in', roles: ['ACCOUNTANT'] }, dt), 'user').tempPin, '583920');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const talc = ok(api('items.save', { name: 'Talc powder', hsn_sac: '2526', tax_code_id: g18, base_uom: 'KGS', rate: 70 }, dt), 'item').item;
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const desSave = b => ok(api('designations.save', b, dt), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id;
const mdD = desSave({ title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
const gmD = desSave({ title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: mdD, role: roleId('GM') });
// a group company made before Drop 26 (its module switches are copied from the first company, which has no RND row yet)
const coB = ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', gstin: '32AAKFK1234L1Z5', state_code: '32', city: 'Kochi' }, dt), 'company B').id;
check('before: no D7, no rnd file', !Store.find('mdm.department', d => d.code === 'D7').length && !Store.all('cfg.files').some(f => f.schema === 'rnd'));
const snap = () => ({ user: Store.find('mdm.user', u => u.login === 'biju26@demo.in').map(u => [u.id, u.display_name, u.status, u.version]),
  item: Store.find('mdm.item', i => i.id === talc.id).map(i => [i.name, i.hsn_sac, i.base_uom, String(i.tax_code_id), i.version]),
  deps: Store.all('mdm.department').filter(d => d.code !== 'D7').map(d => [d.code, d.name, d.transaction_schema, d.version]).sort() });
const old = JSON.stringify(snap());

// ---- 2. push Drop 26.1 and run setupAll
loadTree(NEW);
check('new code is dd-3.09', DT.DD_VERSION === '3.09', DT.DD_VERSION);
const log = setupAll(); Store._memo = {}; Store._known = {};
check('setup reports the dictionary update', log.includes('Dictionary updated to dd-' + DT.DD_VERSION), log.filter(l => /Dictionary/.test(l)));
check('the rnd file is made', log.some(l => /Created file demo_rnd/.test(l)) && Store.all('cfg.files').some(f => f.schema === 'rnd'), log.filter(l => /file/i.test(l)));
['parameter', 'project', 'spec_line', 'trial', 'trial_line', 'stability_study', 'stability_point', 'test_result'].forEach(t => check('new tab rnd.' + t, log.includes('Tab rnd.' + t), log.filter(l => /^Tab rnd/.test(l))));
const d7 = Store.find('mdm.department', d => d.code === 'D7')[0];
check('department D7 Research & Development, schema rnd', d7 && d7.name === 'Research & Development' && d7.transaction_schema === 'rnd', d7);
['RND_HEAD', 'RND_SCIENTIST', 'RND_LAB_TECH'].forEach(c => { const r = Store.find('mdm.role', x => x.code === c)[0]; check('job role ' + c + ', off', r && r.kind === 'job' && r.status === 'inactive' && r.department_code === 'D7', r); });
const co = Store.all('mdm.company')[0].id;
const des = Store.find('mdm.designation', d => /^JR-RND_/.test(d.code) && d.company_id === co);
const dOf = c => des.find(d => d.code === c) || {};
check('the R&D Head reports to the General Manager, the others to the R&D Head', dOf('JR-RND_HEAD').reports_to_designation_id === gmD && dOf('JR-RND_SCIENTIST').reports_to_designation_id === dOf('JR-RND_HEAD').id && dOf('JR-RND_LAB_TECH').reports_to_designation_id === dOf('JR-RND_HEAD').id, des.map(d => [d.code, d.reports_to_designation_id]));
check('three R&D job designations, off', des.length === 3 && des.every(d => d.status === 'inactive'), des.map(d => d.code + ':' + d.status));
const ser = t => Store.find('mdm.number_series', n => n.company_id === co && n.document_type === t);
check('number series RDP and RDT', ser('rnd_project').length === 1 && ser('rnd_project')[0].pattern === 'RDP/{FY}/####' && ser('rnd_trial').length === 1 && ser('rnd_trial')[0].pattern === 'RDT/{FY}/####');
const params = () => Store.acrossCompanies(() => Store.all('rnd.parameter')).filter(p => p.company_id === co);
check('seven parameters', params().length === 7 && params().some(p => p.name === 'Contamination' && p.kind === 'pass_fail'), params().map(p => p.name));
const mods = ok(api('modules.list', {}, dt), 'modules').modules;
check('module RND on the Modules page, off', mods.some(m => m.code === 'RND' && !m.on && m.dependsOn.length === 0), mods.filter(m => m.code === 'RND'));
const permOf = {}; Store.all('mdm.permission').forEach(p => { permOf[p.id] = p.code; });
const rnRights = c => { const r = Store.find('mdm.role', x => x.code === c)[0]; return Store.find('mdm.role_permission', x => x.role_id === r.id && !x.deleted_at).map(x => permOf[x.permission_id]).filter(x => /^rnd\./.test(x || '')); };
check('the lab technician holds results but no trial lines', rnRights('RND_LAB_TECH').includes('rnd.test_result.create') && !rnRights('RND_LAB_TECH').some(c => /^rnd\.trial_line\./.test(c)));
check('the accountant and the client Super admin hold no R&D right', !rnRights('ACCOUNTANT').length && !rnRights('CLIENT_SUPER').length, [rnRights('ACCOUNTANT'), rnRights('CLIENT_SUPER')]);
// C1 (final review): a module the catalogue gained (RND) has a switch row, off, in every company; else Modules.on leaves it undefined and every `=== false` gate stays open
const switchOf = (c, m) => Store.acrossCompanies(() => Store.all('cfg.module_switch')).filter(r => r.company_id === c && r.module_code === m && !r.deleted_at);
[co, coB].forEach((c, i) => check('company ' + (i + 1) + ': one RND switch row, off', switchOf(c, 'RND').length === 1 && !dtBool_(switchOf(c, 'RND')[0].is_on), switchOf(c, 'RND')));
[co, coB].forEach((c, i) => check('company ' + (i + 1) + ': Modules.on says RND is off', Store.acrossCompanies(() => Modules.on(c)).RND === false));
const catMods = Store.all('cfg.module').filter(m => !m.deleted_at).map(m => m.code);
[co, coB].forEach((c, i) => check('company ' + (i + 1) + ': every catalogue module has a switch row', catMods.every(m => switchOf(c, m).length === 1), catMods.filter(m => switchOf(c, m).length !== 1)));
const gm = signIn('gm26@demo.in', ok(api('users.save', { name: 'Gopan GM', login: 'gm26@demo.in', roles: ['GM'] }, dt), 'gm').tempPin, '614283');
const rcode = r => (r.errors || [])[0] && r.errors[0].code;
let rr = api('rnd.home', {}, gm); check('the GM: rnd.home answers module_off', !rr.ok && rcode(rr) === 'module_off', rr);
check('the GM: no R&D lab tile', !ok(api('me', {}, gm), 'me gm').tiles.some(t => t.a === 'rnd_lab'));
rr = api('rnd.home', {}, dt); check('the DigiTrans account: rnd.home answers module_off', !rr.ok && rcode(rr) === 'module_off', rr);
check('the DigiTrans account: no R&D lab tile', !ok(api('me', {}, dt), 'me dt').tiles.some(t => t.a === 'rnd_lab'));
check('old data untouched', JSON.stringify(snap()) === old, [old, JSON.stringify(snap())]);
check('the accountant still signs in', api('auth.signIn', { login: 'biju26@demo.in', secret: '583920' }).ok);

// ---- 3. a second setupAll adds nothing
const count = () => JSON.stringify(Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.filter(s => !/^(dd_|README$|checks$)/.test(s.name)).map(s => [f.name + '.' + s.name, s.getLastRow()])).flat());
const before = count();
const log2 = setupAll(); Store._memo = {}; Store._known = {};
check('a second setupAll changes no tab', count() === before, log2);
check('and reports nothing added', !log2.some(l => /^(Added|Seeded|Tab |Created file)/.test(l)), log2);

try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
console.log(failures ? failures + ' FAILED' : 'ALL PASSED');
process.exitCode = failures ? 1 : 0;
