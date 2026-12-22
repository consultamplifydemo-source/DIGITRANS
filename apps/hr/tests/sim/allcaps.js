// 21 Dec 2026 (the full system's allcaps.js, for the HR app): a company that keeps typed text in capitals (setting text.capitals = all).
// Off by default: nothing changes. On: every save in capitals, names, addresses, notes and typed numbers; e-mails, links, placeholders and
// settings' codes as typed; the lists the app looks up by name still found; old records brought in step by the job, in parts, once;
// setupAll adds nothing twice.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id, get = k => Store.find('cfg.settings', s => s.key === k && s.company_id === co)[0];

// ---------- the rule
const cases = [['ravi kumar', 'RAVI KUMAR'], ['pH below 6', 'PH BELOW 6'], ['write to Ravi@demo.in today', 'WRITE TO Ravi@demo.in TODAY'], ['see https://x.in/aB now', 'SEE https://x.in/aB NOW'],
  ['Dear {{candidate_name}}, hello', 'DEAR {{candidate_name}}, HELLO'], ['राम store', 'राम STORE'], ['രാമൻ', 'രാമൻ'], ['{"a":"b"}', '{"a":"b"}'], ['{see note', '{SEE NOTE'], ['', '']];
check('the rule: capitals, but e-mails, links, placeholders and JSON as typed', cases.every(c => dtCapAll_(c[0]) === c[1]), cases.map(c => dtCapAll_(c[0])));
check('exit interview answers are put in capitals, the questions kept', dtCapsAllVal_('hr.separation', 'exit_interview', '{"why":"better pay","recommend":"yes"}') === '{"why":"BETTER PAY","recommend":"yes"}');

// ---------- off by default
check('the setting is there and off (first)', get('text.capitals') && get('text.capitals').value === 'first' && ok(api('me', {}, dt), 'me').caps === 'first');
const owner = addUser(dt, 'Omana Owner', 'omana.caps@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema.caps@demo.in', ['HR_MGR']);
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const md = ok(api('designations.save', { title: 'Managing Director X', dept: 'D1', level: 'L1', grade: 1, head: true, role: roleId('OWNER') }, dt), 'md').rows.find(x => x.title === 'Managing Director X').id;
const pos = ok(api('positions.save', { designationId: md, headcount: 3, top: true }, owner), 'pos').saved.id;
const d1 = ok(api('designations.save', { title: 'senior welder', code: 'sw-1', dept: 'D5', level: 'L4' }, dt), 'des').rows.find(x => /^senior welder$/i.test(x.title));
check('off: first letter only', d1.title === 'Senior welder', d1.title);
const e1 = ok(api('employees.save', { first: 'ravi', last: 'kumar', type: 'permanent', joined: '2026-04-01', positionId: pos, phone: '9847022221', personalEmail: 'ravi@demo.in', address: { country_code: 'IN', address_line1: 'mg road 12', city: 'aluva', state_code: '32', pin_code: '683101' } }, hr), 'emp').employee;
check('off: the employee starts with capitals, the rest as typed', Store.get('mdm.employee', e1.id).first_name === 'Ravi' && Store.get('mdm.employee', e1.id).city === 'Aluva');
check('nothing to convert while no company is on all', dtCapsAllJob_(Jobs.sysUser()) === 0);

// ---------- on, by the Settings page
const s0 = ok(api('settings.list', {}, dt), 'sl').settings.find(x => x.key === 'text.capitals');
check('Settings shows it with its two choices', s0 && s0.choices.join() === 'first,all' && s0.group === 'general', s0);
ok(api('settings.save', { key: 'text.capitals', version: s0.version, value: 'all' }, dt), 'on');
check('the page is told (me.caps = all)', ok(api('me', {}, dt), 'me').caps === 'all');
const d2 = ok(api('designations.save', { title: 'pipe fitter', code: 'pf-2', dept: 'D5', level: 'L4' }, dt), 'des2').rows.find(x => /^pipe fitter$/i.test(x.title));
check('a new designation in capitals', Store.get('mdm.designation', d2.id).title === 'PIPE FITTER', Store.get('mdm.designation', d2.id).title);
const e2 = ok(api('employees.save', { first: 'sara', last: 'khan', type: 'permanent', joined: '2026-04-01', positionId: pos, phone: '9847022222', personalEmail: 'Sara@Demo.in', uan: '100200300400', address: { country_code: 'IN', address_line1: 'mg road 14', city: 'kochi', state_code: '32', pin_code: '682001' } }, hr), 'emp2').employee;
const r2 = Store.get('mdm.employee', e2.id);
check('a new employee: names and address in capitals, the e-mail as the screen keeps it', r2.first_name === 'SARA' && r2.last_name === 'KHAN' && r2.city === 'KOCHI' && r2.address_line1 === 'MG ROAD 14' && r2.personal_email === 'sara@demo.in', [r2.first_name, r2.city, r2.personal_email]);
const n0 = Store.all('wf.audit_log').length;
ok(api('designations.save', { id: d2.id, version: Store.get('mdm.designation', d2.id).version, title: 'pipe fitter', code: 'PF-2', dept: 'D5', level: 'L4' }, dt), 'again');
check('sent back in small letters: no change of name in the edit log', !Store.all('wf.audit_log').slice(n0).some(a => /title|PIPE FITTER/i.test(String(a.after) + String(a.reason))), Store.all('wf.audit_log').slice(n0).map(a => a.reason + ' ' + a.after));
const crit = get('rec.criteria');
ok(api('settings.save', { key: 'rec.criteria', version: crit.version, value: 'experience|attitude' }, dt), 'crit');
const route = get('att.route_wfh');
ok(api('settings.save', { key: 'att.route_wfh', version: route.version, value: 'line_hr' }, dt), 'route');
check('wording settings follow; codes do not', get('rec.criteria').value === 'EXPERIENCE|ATTITUDE' && get('att.route_wfh').value === 'line_hr', [get('rec.criteria').value, get('att.route_wfh').value]);
const kind = dtChoices_('hr.statutory_filing', 'kind')[0];
ok(api('stat.fileSave', { period: '2026-11', kind, filedOn: '2026-12-10', reference: 'ack-77' }, dt), 'file');
const same = api('stat.fileSave', { period: '2026-11', kind, filedOn: '2026-12-10', reference: 'ack-77' }, dt);
check('a filing already recorded is found by its reference, whatever the capitals', !same.ok && Store.find('hr.statutory_filing', f => /^ack-77$/i.test(f.reference)).length === 1, [same.ok, Store.find('hr.statutory_filing', f => /^ack-77$/i.test(f.reference)).map(f => f.reference)]);

// ---------- old records, in parts
const audit0 = JSON.stringify(Store.all('wf.audit_log').slice(0, 5)), roles0 = JSON.stringify(Store.all('mdm.role').map(r => r.name)), tpl0 = JSON.stringify(Store.all('mdm.message_template').map(r => r.body));
let runs = 0; const props = PropertiesService.getScriptProperties();
do { dtCapsAllJob_(Jobs.sysUser(), runs ? 15 : 0.0001); runs++; } while (!props.getProperty('CAPS_ALL_DONE') && runs < 3000);
check('done in several short runs (' + runs + ')', runs > 1 && !!props.getProperty('CAPS_ALL_DONE'));
Store._memo = {}; const o1 = Store.get('mdm.employee', e1.id), od = Store.get('mdm.designation', d1.id);
check('old employee and designation in capitals, the e-mail as it was', o1.first_name === 'RAVI' && o1.city === 'ALUVA' && od.title === 'SENIOR WELDER' && o1.personal_email === 'ravi@demo.in', [o1.first_name, o1.city, od.title, o1.personal_email]);
check('its version went up, so a form opened before is told to look again', Number(o1.version) > 1);
const low = []; Object.keys(Config.dd().tables).forEach(f => { const c = Object.keys(dtCapsAllCols_(f)); if (!c.length) return; let rows = []; try { rows = Store.all(f, true); } catch (e) {} rows.forEach(r => c.forEach(k => { if (typeof r[k] === 'string' && dtCapsAllVal_(f, k, r[k]) !== r[k]) low.push(f + '.' + k + ': ' + r[k]); })); });
check('no typed text is left in small letters', !low.length, low.slice(0, 5));
check('the edit log, role names and letter wording are untouched', JSON.stringify(Store.all('wf.audit_log').slice(0, 5)) === audit0 && JSON.stringify(Store.all('mdm.role').map(r => r.name)) === roles0 && JSON.stringify(Store.all('mdm.message_template').map(r => r.body)) === tpl0);
check('the edit log says the old records were changed, once', Store.find('wf.audit_log', a => /^Old records put in capitals/.test(String(a.reason))).length === 1);
check('run again: nothing to do', dtCapsAllJob_(Jobs.sysUser()) === 0);
check('the edit-log chain is whole', dtAuditChain_(true).valid, dtAuditChain_(true));
check('the job runs every 15 minutes (this app has no hourly job)', (() => { const n = Store.all('cfg.job_state').length; jobDispatcher(); return Store.find('cfg.job_state', j => j.job === 'all_capitals' && /^ok/.test(String(j.last_result))).length === 1 && n >= 0; })());

// ---------- setupAll after it: the lists it looks up by name (ledger groups, now in capitals) are found, nothing is added twice
const cnt = () => ['mdm.ledger', 'mdm.ledger_group', 'mdm.designation', 'mdm.role', 'cfg.settings', 'mdm.department', 'cfg.module_switch'].map(t => t + ' ' + Store.all(t, true).length).join();
check('ledger groups were put in capitals', Store.all('mdm.ledger_group').some(g => g.name === 'CURRENT LIABILITIES'), Store.all('mdm.ledger_group').map(g => g.name).slice(0, 4));
const c0 = cnt(), lg = setupAll(); Store._memo = {}; Store._known = {};
check('setupAll adds nothing twice', cnt() === c0, [c0, cnt(), lg]);
check('setupAll changes nothing', Array.isArray(lg) && !lg.length, lg);
done();
