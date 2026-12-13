// Drop 8.6.1: several group companies in one DigiTrans. A second company is added from the first and set up like it; every
// screen shows only the company you work in; people switch company from the header when they hold a role in both; sign-in
// remembers the company; jobs, the integrity check and upgrades run per company.
// HR app: the people, roles and switching parts (call 13). Parties, items and stock are other departments' (call 9): the records that
// show one company's data kept from the other are designations, the company's own.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const sales = addUser(dt, 'Sita Sales', 'sita@demo.in', ['HR_EXEC']);   // HR app: an HR executive (the variable keeps its name)
const A = Store.all('mdm.company')[0];
const me = t => ok(api('me', {}, t), 'me');
const userOf = tok => { const m = me(tok); return Auth.context(Store.get('mdm.user', m.id), Store.get('mdm.company', m.companyId), ''); };
const inCo = (id, fn) => { const was = Store._co; Store.scope(id); try { return fn(); } finally { Store.scope(was); } };
const rowsOf = (t, coId) => Store.acrossCompanies(() => Store.all(t).filter(r => r.company_id === coId));

// ================= 0. dictionary, rights, one company as before
check('dictionary (hr-1.2 holds dd-1.27\'s columns): the session keeps its company, a company its documents folder, a group entity its company here',
  Config.table('cfg.session').cols.some(c => c.n === 'in_company_id') && Config.table('mdm.company').cols.some(c => c.n === 'documents_folder') && Config.table('mdm.group_entity').cols.some(c => c.n === 'company_ref_id'));
check('only the two Super admins add a company (not the owner)', userOf(sup).can('mdm.company.create') && userOf(dt).can('mdm.company.create') && !userOf(owner).can('mdm.company.create'));
check('upgrade step 35: roles given before carry the company; the DigiTrans account keeps its role for every company',
  Store.find('mdm.user_role', r => r.user_id === me(sales).id).every(r => r.company_id === A.id) && Store.find('mdm.user_role', r => r.user_id === me(dt).id).every(r => !r.company_id));
check('one company: no company switch in the header', me(sup).companies.length === 0 && me(sup).companyId === A.id);
let L = ok(api('companies.list', {}, sup), 'cl');
check('companies here: one, where you work; the Super admin may add one', L.companies.length === 1 && L.companies[0].current && L.canAdd && L.states.length > 30);
check('others may not add a company', !ok(api('companies.list', {}, sales), 'cl2').canAdd && api('companies.add', { legal_name: 'X' }, owner).ok === false);

// ================= 1. what the first company holds before the second is added
// HR app: no parties, items or opening stock (call 9); a designation of the company's own instead
const desA = ok(api('designations.save', { title: 'Plant Head', dept: 'D5', level: 'L2', grade: 2 }, sup), 'dA').rows.find(x => x.title === 'Plant Head').id;
const sA = Store.find('cfg.settings', s => s.company_id === A.id && s.key === 'rec.cooling_months')[0];   // HR app: a recruitment setting (purchase.min_quotes is Purchase's)
ok(api('settings.save', { key: 'rec.cooling_months', version: sA.version, value: '4' }, sup), 'set A');
const ent = ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'sister_concern', legal_form: 'llp', pan: 'AAKFK1234L', gstin: '32AAKFK1234L1Z5', common_control: 'Omana', status: 'active' }, sup), 'ge').entities[0];

// ================= 2. adding a group company
let r = api('companies.add', { legal_name: 'Kerala Spices LLP', constitution: 'llp', state_code: '32' }, sup);
check('a PAN is needed', !r.ok && /pan/.test(err(r)), err(r));
r = api('companies.add', { legal_name: 'Kerala Spices LLP', constitution: 'llp', pan: 'AAKFK1234L', state_code: '96' }, sup);
check('the state must be an Indian state', !r.ok && /state_code/.test(err(r)), err(r));
r = api('companies.add', { legal_name: A.legal_name, constitution: 'llp', pan: 'AAKFK1234L', state_code: '32' }, sup);
check('a company of the same name is refused', !r.ok && /legal_name/.test(err(r)), err(r));
const auditBefore = Store.acrossCompanies(() => Store.all('wf.audit_log').length);
const add = ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', gstin: '32AAKFK1234L1Z5', state_code: '32', city: 'Kochi', groupEntityId: ent.id }, sup), 'add');
const B = Store.get('mdm.company', add.id);
check('the company is made with its PAN sealed', B && B.legal_name === 'Kerala Spices LLP' && B.pan_last4 === '234L' && /^enc1:/.test(B.pan));
check('its own documents folder', !!B.documents_folder && DriveApp.getFolderById(B.documents_folder).getName() === 'Kerala Spices');
check('the group entity now points to it; adding it again is refused', Store.get('mdm.group_entity', ent.id).company_ref_id === B.id && api('companies.add', { legal_name: 'Other', constitution: 'llp', pan: 'AAKFK1234M', state_code: '32', groupEntityId: ent.id }, sup).ok === false);
const keys = rows => rows.map(r => r.key).sort().join(',');
check('settings copied (its corporate colours are its own), with the values of the company it was added from',
  keys(rowsOf('cfg.settings', B.id)) === keys(rowsOf('cfg.settings', A.id).filter(s => !/^brand\./.test(s.key))) && Config.setting(B.id, 'rec.cooling_months') === '4');
const codes = coId => rowsOf('mdm.ledger', coId).map(l => l.code).sort().join(',');
check('the chart of accounts copied, each ledger in its own group of the new company',
  codes(B.id) === codes(A.id) && rowsOf('mdm.ledger', B.id).every(l => Store.acrossCompanies(() => Store.get('mdm.ledger_group', l.ledger_group_id)).company_id === B.id));
check('ledger settings point to the new company\'s ledgers', (() => { const s = Store.acrossCompanies(() => Store.find('cfg.settings', x => x.company_id === B.id && x.key === 'ledger.salaries'))[0]; /* HR app: the salaries ledger (no sales ledger here) */ return s && Store.acrossCompanies(() => Store.get('mdm.ledger', s.value)).company_id === B.id; })());
check('number formats copied with numbers from 1, in its own year',
  rowsOf('mdm.number_series', B.id).length === rowsOf('mdm.number_series', A.id).length && rowsOf('mdm.number_series', B.id).every(n => Number(n.next_number) === 1 && Store.acrossCompanies(() => Store.get('mdm.fiscal_year', n.fiscal_year_id)).company_id === B.id));
check('module switches copied', rowsOf('cfg.module_switch', B.id).length === rowsOf('cfg.module_switch', A.id).length && rowsOf('cfg.module_switch', B.id).every(m => /Set up like/.test(m.reason)));
check('approval rules, reasons, work rules, shifts, leave types, salary components, statutory rates',
  ['mdm.authority_rule', 'mdm.reason_code', 'mdm.work_rule', 'mdm.shift', 'mdm.leave_type', 'mdm.salary_component', 'mdm.statutory_rate', 'mdm.message_template', 'mdm.onboarding_item'].every(   /* HR app: no payment terms or item categories (Sales and Purchase); the onboarding list is copied */t => rowsOf(t, B.id).length === rowsOf(t, A.id).length));
check('the ready-made job designations, reporting inside the new company',
  rowsOf('mdm.designation', B.id).length === rowsOf('mdm.designation', A.id).filter(d => /^JR-/.test(d.code)).length && rowsOf('mdm.designation', B.id).every(d => !d.reports_to_designation_id || Store.acrossCompanies(() => Store.get('mdm.designation', d.reports_to_designation_id)).company_id === B.id));
check('a head office branch in its state', rowsOf('mdm.branch', B.id).length === 1 && rowsOf('mdm.branch', B.id)[0].state_code === '32' && rowsOf('mdm.branch', B.id)[0].gstin === '32AAKFK1234L1Z5');   // HR app: no store (mdm.location is Purchase & Stores)
check('nothing else copied: no people, and not the company\'s own designations', rowsOf('mdm.employee', B.id).length === 0 && !rowsOf('mdm.designation', B.id).some(d => d.title === 'Plant Head'));   // HR app: parties, items and stock are not here
check('the Super admin holds the Super admin role there', Store.acrossCompanies(() => Store.find('mdm.user_role', x => x.company_id === B.id && x.user_id === me(sup).id)).length === 1);
check('the edit log records the new company', Store.acrossCompanies(() => Store.all('wf.audit_log').slice(auditBefore)).some(a => a.schema_table === 'mdm.company' && a.record_id === B.id && /set up like/.test(a.reason)));

// ================= 3. who works where; switching
check('the Super admin and DigiTrans now see two companies; Sales only its own (no switch)', me(sup).companies.length === 2 && me(dt).companies.length === 2 && me(sales).companies.length === 0);
r = api('company.switch', { id: B.id }, sales);
check('a person without a role there cannot switch to it', !r.ok, r);
let m = ok(api('company.switch', { id: B.id }, sup), 'sw');
check('switching: the header shows the new company', m.company === 'Kerala Spices' && m.companyId === B.id);
check('the switch is in the edit log', Store.acrossCompanies(() => Store.all('wf.audit_log')).some(a => a.action === 'switch' && a.record_id === B.id));
check('in the new company: not the designations of the first', !ok(api('designations.list', {}, sup), 'dl').rows.some(d => d.id === desA));
check('a record of the first company cannot be opened from the second', api('jd.get', { id: desA }, sup).ok === false);
const desB = ok(api('designations.save', { title: 'Spice Grader', dept: 'D5', level: 'L3', grade: 3 }, sup), 'dB').rows.find(x => x.title === 'Spice Grader').id;
check('a designation of the second company', Store.acrossCompanies(() => Store.get('mdm.designation', desB)).company_id === B.id);
// HR app: the kinds of business and GST rates shared by the group are Sales and Finance tables, not here
const st = ok(api('settings.list', {}, sup), 'sl').settings.find(x => x.key === 'rec.cooling_months');
ok(api('settings.save', { key: 'rec.cooling_months', version: st.version, value: '2' }, sup), 'set B');
check('settings are each company\'s own', Config.setting(B.id, 'rec.cooling_months') === '2' && Config.setting(A.id, 'rec.cooling_months') === '4');
check('Settings, users and the edit log show this company only', ok(api('editlog.list', {}, sup), 'el').every(x => true) && Store.acrossCompanies(() => Store.all('wf.audit_log')).filter(a => a.company_id === A.id).length > 0 &&
  (() => { const shown = ok(api('editlog.list', {}, sup), 'el2').map(x => x.seq); const aRows = Store.acrossCompanies(() => Store.all('wf.audit_log')).filter(a => a.company_id === A.id).map(a => a.seq); return !shown.some(s => aRows.indexOf(s) >= 0); })());

// ================= 4. people across the group
let U = ok(api('users.list', {}, sup), 'ul');
check('Users lists the people who work here; the others are offered apart', U.users.every(u => u.name !== 'Sita Sales') && U.others.some(u => u.name === 'Sita Sales' && u.companies.join() === A.trade_name), U.others);
ok(api('users.save', { id: me(sales).id, version: Store.get('mdm.user', me(sales).id).version, name: 'Sita Sales', login: 'sita@demo.in', roles: ['HR_MGR'] }, sup), 'give');
check('given a role here, the same person now works in both', me(sales).companies.length === 2);
check('her roles are per company: HR manager here, HR executive in the first', (() => { const s = ok(api('company.switch', { id: B.id }, sales), 'ssw'); const rb = s.roles.slice(); const a = ok(api('company.switch', { id: A.id }, sales), 'ssw2'); return rb.join() === 'HR_MGR' && a.roles.join() === 'HR_EXEC'; })());
check('approvers are found in the company only: an HR manager of the second does not approve for the first',
  inCo(A.id, () => dtUsersInRole_('HR_MGR')).every(u => u.id !== me(sales).id) && inCo(B.id, () => dtUsersInRole_('HR_MGR')).some(u => u.id === me(sales).id));

// ================= 5. sign-in remembers the company; sessions end everywhere
const sitaPin = '482913';
const tmp = ok(api('users.resetPin', { id: me(sales).id }, sup), 'reset');
const t1 = signInAs('sita@demo.in', tmp.tempPin, sitaPin);
const c1 = me(t1).companyId;
ok(api('company.switch', { id: B.id }, t1), 'to B');
const t2 = ok(api('auth.signIn', { login: 'sita@demo.in', secret: sitaPin }), 'si').token;
check('the next sign-in opens the company she last worked in', me(t2).companyId === B.id && me(t2).company === 'Kerala Spices', [c1, me(t2).companyId]);
const t3 = ok(api('auth.signIn', { login: 'sita@demo.in', secret: sitaPin }), 'si3').token;
ok(api('company.switch', { id: A.id }, t3), 'to A');
check('each session keeps its own company', me(t3).companyId === A.id && me(t2).companyId === B.id);
ok(api('users.save', { id: me(t2).id, version: Store.get('mdm.user', me(t2).id).version, name: 'Sita Sales', login: 'sita@demo.in', status: 'disabled', roles: ['HR_MGR'] }, sup), 'disable');
check('disabling her ends her sessions in both companies', api('me', {}, t2).session === true && api('me', {}, t3).session === true);

// ================= 6. nightly jobs, the integrity check and upgrades per company
jobNightly();
const js = Store.all('cfg.job_state').map(j => j.job);
const sfx = '@' + B.id.slice(0, 8);
check('each company\'s nightly steps run and are kept apart', js.includes('integrity') && js.includes('integrity' + sfx) && js.includes('leave' + sfx) && js.includes('archive' + sfx), js);
// HR app: the bills-to-pay reminders and notified GST rates are Purchase's and Finance's steps, not here; leave runs per company and the
// next year's files once for the group
check('the group-wide steps run once', js.includes('year_files') && !js.includes('year_files' + sfx) && js.includes('backup') && !js.includes('backup' + sfx));
const res = j => (Store.find('cfg.job_state', x => x.job === j)[0] || {}).last_result || '';
const hb = Store.acrossCompanies(() => Store.all('wf.audit_heartbeat'));
check('the integrity check passed in both companies; the edit-log chain (one for the group) is whole each time', ['integrity', 'integrity' + sfx].every(j => /^ok: \{"issues":0/.test(res(j))) &&
  hb.length === 2 && hb.every(h => dtBool_(h.chain_valid)), [res('integrity'), res('integrity' + sfx)]);
// an upgrade adds a new setting to the first company only: setupAll gives it to the other company too
const sys = Jobs.sysUser(A.id);
inCo(A.id, () => Tx.run('test_upgrade', sys, tx => { tx.insert('cfg.settings', { company_id: A.id, key: 'future.option', value: 'on', module: 'CORE', locked_by_digitrans: false }); }));
const log = setupAll();
check('setupAll tops up the other company', Config.setting(B.id, 'future.option') === 'on' && log.some(l => /set-up rows to Kerala Spices/.test(l)), log.filter(l => /set-up/.test(l)));
check('a second run adds nothing', !setupAll().some(l => /set-up rows/.test(l)));
check('the DigiTrans account switches modules in the new company', (() => { ok(api('company.switch', { id: B.id }, dt), 'dtB'); return ok(api('modules.list', {}, dt), 'ml').modules.length > 10; })());
done();
