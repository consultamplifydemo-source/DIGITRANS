// Parity with the full system (13 Dec 2026): the full system's fixes since the app was cut (main 5ba5ccd, ff66e70, 6e662fe,
// 3244121, 3406417, 606c136) that touch code this app holds, ported by hand. Each part fails on the code before its port.
//  roles   (6e662fe dtMayManageUser_): an L2 administrator (the HR Manager) cannot give a new PIN to, rename, switch off or change the
//          access of the owner, the General Manager or the Super admin; Users and the employee form say so (manage, give)
//  input   (ff66e70): lists sent as anything else, impossible dates, huge numbers, objects for text, unknown ids are refused cleanly
//  words   (3406417 Lang 9): a status inside a server message is in the screens' words; the page's English labels are captions
//  page    (5ba5ccd): a refresh waits for the screen to draw (whereDrawn_); messages never cover buttons (toastRoom)
//  audit   (3244121): the audit trail 10.13 names the record's table and a coded reason in words
//  setup   (606c136): setupAll drops the cached copies at its end, so what it wrote straight to the sheets is read at once
const fs = require('fs'), path = require('path');
const { check, signInAs, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const s = hr20('9013'), { dt, hr, owner, E, ok } = s;
const SRC = path.join(__dirname, '../../src') + path.sep;
const page = fs.readFileSync(SRC + 'Index.html', 'utf8');
const uid = login => Store.find('mdm.user', u => u.login === login)[0].id;
const refused = (r, code) => r && !r.ok && (!code || (r.errors || []).some(e => e.code === code));
const clean = r => r && !r.ok && !(r.errors || []).some(e => e.code === 'server');   // refused with a message, never a JavaScript error
const onField = (r, f) => r && !r.ok && (r.errors || []).some(e => e.field === f);
const supU = ok(api('users.save', { name: 'Sara Admin', login: 'sara9013@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'sup');
const sup = signInAs('sara9013@demo.in', supU.tempPin, '539013');
const sup2U = ok(api('users.save', { name: 'Sam Admin', login: 'sam9013@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'sup2');
const sup2 = signInAs('sam9013@demo.in', sup2U.tempPin, '549013');   // the input checks' admin (Sara's sign-in may be reset above on the old code)
const ownerId = uid(s.loginOwner), gmId = Store.get('mdm.employee', E.gm.id) && Store.find('mdm.user', u => u.employee_id === E.gm.id)[0].id;
const anuId = Store.find('mdm.user', u => u.employee_id === E.anu.id)[0].id, supId = uid('sara9013@demo.in');

// ---------- roles: dtMayManageUser_
check('roles: dtMayManageUser_ is here', typeof dtMayManageUser_ === 'function');
check('roles: the HR Manager cannot give the owner a new one-time PIN', refused(api('users.resetPin', { id: ownerId }, hr), 'no_access'));
check('roles: ... nor the General Manager', refused(api('users.resetPin', { id: gmId }, hr), 'no_access'));
check('roles: ... nor the Super admin', refused(api('users.resetPin', { id: supId }, hr), 'no_access'));
check('roles: ... and New one-time PIN on the GM\'s employee record is refused too', refused(api('employees.access', { id: E.gm.id }, hr), 'no_access'));
check('roles: a storekeeper (every role below L2) still gets one from the HR Manager', api('users.resetPin', { id: anuId }, hr).ok);
const ownerRow = Store.get('mdm.user', ownerId);
check('roles: the HR Manager cannot rename or switch off the owner', refused(api('users.save', { id: ownerId, version: ownerRow.version, name: 'Taken', login: ownerRow.login, lang: 'en', status: 'disabled', roles: ['OWNER'] }, hr), 'no_access') && Store.get('mdm.user', ownerId).status === 'active');
check('roles: ... nor open the owner\'s access', refused(api('access.get', { userId: ownerId }, hr), 'no_access'));
check('roles: ... nor change it', refused(api('access.save', { userId: ownerId, changes: [{ code: 'hr.payroll_run.view', state: 'deny' }], reason: 'x' }, hr), 'no_access'));
{ const r = api('users.resetPin', { id: ownerId }, sup); check('roles: the Super admin may give the owner a new PIN', r.ok, r); }
const ul = api('users.list', {}, hr);
const row = id => ((ul.data || {}).users || []).find(u => u.id === id) || {};
check('roles: Users marks whom the HR Manager may look after (manage)', ul.ok && row(ownerId).manage === false && row(gmId).manage === false && row(anuId).manage === true, ul.ok && [row(ownerId).manage, row(gmId).manage, row(anuId).manage]);
const rl = code => ((ul.data || {}).roles || []).find(r => r.code === code) || {};
check('roles: Users marks the roles the HR Manager may give (give)', rl('HR_MGR').give === false && rl('OWNER').give === false && rl('HR_EXEC').give === true);
const eg = api('employees.get', { id: E.gm.id }, hr);
check('roles: the GM\'s employee record says the HR Manager may not give him a new PIN', eg.ok && eg.data.employee.access && eg.data.employee.access.manage === false, eg.ok && eg.data.employee.access);
check('roles: the page hides edit, PIN and access where not allowed and greys roles not to give', /d\.canReset && u\.manage !== false/.test(page) && /d\.canEdit && u\.manage !== false/.test(page) && /r\.give !== false/.test(page) && /e\.access\.manage === false/.test(page));

dtHelpLoad_();
const usersTopic = HELP_TOPICS.find(t => t.id === 'users'), empTopic = HELP_TOPICS.find(t => t.id === 'employees');
check('roles: Help says why edit, PIN or Access is missing on a person, in three languages', usersTopic.ifs.some(x => x[0] === 'No edit, PIN or Access button on a person') && HELP_TR_HI_.topics.users.ifs.length === usersTopic.ifs.length && HELP_TR_ML_.topics.users.ifs.length === usersTopic.ifs.length);
check('roles: Help says New one-time PIN shows only for people below one\'s level', empTopic.ifs.some(x => /only for someone whose every role is below their own level/.test(x[1])));

// ---------- input: bad input refused cleanly
const nope = api('users.save', { id: 'no-such-user', version: 1, name: 'X', login: 'x@demo.in', lang: 'en', status: 'active', roles: [] }, sup2);
check('input: users.save with an id that does not exist says Not found', refused(nope, 'not_found'), nope);
check('input: users.save with roles that are not a list is refused on roles', onField(api('users.save', { name: 'Y', login: 'y9013@demo.in', roles: 'HR_EXEC' }, sup2), 'roles'));
check('input: modules.apply with changes that are not a list is refused on changes', onField(apiRaw('modules.apply', { changes: 'C7' }, dt), 'changes'));
check('input: modules.apply with an empty change says Unknown module, not a JavaScript error', clean(apiRaw('modules.apply', { changes: [null] }, dt)));
check('input: access.save with changes that are not a list is refused on changes', onField(api('access.save', { userId: anuId, changes: 'x', reason: 'x' }, sup2), 'changes'));
check('input: access.save with hide that is not a list is refused on hide', onField(api('access.save', { userId: anuId, hide: 5, reason: 'x' }, sup2), 'hide'));
check('input: jobroles.apply with changes that are not a list is refused', onField(api('jobroles.apply', { changes: { code: 'RECRUITER' }, reason: 'x' }, sup2), 'changes'));
check('input: jobroles.apply with an empty change is refused cleanly', clean(api('jobroles.apply', { changes: [null], reason: 'x' }, sup2)));
check('input: an import whose rows are not a list is refused on rows', onField(api('imports.check', { kind: 'employees', rows: 'x' }, sup2), 'rows'));
check('input: the browser tab\'s name must be text', onField(api('company.tab', { title: { a: 1 } }, sup2), 'tab_title'));
let dayErr = null; try { dtDay_('2026-02-31'); } catch (e) { dayErr = e; }
check('input: 2026-02-31 is not a day (it rolled over to 3 March for leave, attendance and pay)', dayErr instanceof DtError && dayErr.errors.some(e => e.code === 'date'));
check('input: a real day still works', dtDay_('2026-02-28').getDate() === 28);
{
  const t = Config.table('mdm.work_rule'), wr = Store.all('mdm.work_rule')[0], u = Auth.user(dt), on = Modules.on(u.companyId);
  const num = t.cols.find(c => !c.std && !c.c && /^numeric|integer/.test(c.t)), txt = t.cols.find(c => !c.std && !c.c && /^(text|varchar)/.test(c.t) && !c.ch && !c.ref);
  const errsOf = ch => Rules.check('mdm.work_rule', Object.assign({}, wr, ch), wr, u, on, []);
  check('input: a huge number is refused (' + num.n + ')', errsOf({ [num.n]: 1e15 }).some(e => e.field === num.n && e.code === 'number'));
  check('input: an object for text is refused (' + txt.n + ')', errsOf({ [txt.n]: { a: 1 } }).some(e => e.field === txt.n && e.code === 'text'));
  check('input: a value kept as it was is not judged again', !errsOf({}).some(e => e.code === 'number' || e.code === 'text' || e.code === 'date'));
  const dcol = Object.keys(Config.dd().tables).map(f => [f, Config.table(f).cols.find(c => !c.std && !c.c && /^date/.test(c.t))]).find(x => x[1]);
  check('input: an impossible date in a date column is refused (' + dcol[0] + '.' + dcol[1].n + ')', Rules.check(dcol[0], { [dcol[1].n]: '2026-02-31' }, null, u, on, []).some(e => e.field === dcol[1].n && e.code === 'date'));
}

// ---------- words: Lang 9
check('words: dtWordOf_ is here and says a status in words', typeof dtWordOf_ === 'function' && !/_/.test(dtWordOf_('part_settled')) && dtWordOf_('') === '');
{
  const get = Store.get; Store.get = (f, id) => f === 'hr.payroll_run' && id === 'fake' ? { id: 'fake', status: 'part_settled' } : get.call(Store, f, id);
  let msg = ''; try { dtPayRunFor_({ id: 'fake' }, 'calculated'); } catch (e) { msg = e.message; } finally { Store.get = get; }
  check('words: a payroll in the wrong state is named in words (' + msg + ')', typeof dtWordOf_ === 'function' && msg === 'This payroll is ' + dtWordOf_('part_settled'), msg);
}
const raw = ['Exit.gs', 'Payroll.gs', 'Recruit.gs', 'Statutory.gs', 'Ledger.gs'].map(f => [f, fs.readFileSync(SRC + f, 'utf8')]).map(([f, t]) => [f, (t.match(/DtError\([^;]*' \+ (\w+)\.status(\.replace\([^)]*\))?[ ,)]/g) || [])]).filter(x => x[1].length);
check('words: no server message of HR shows a stored status (Exit, Payroll, Recruit, Statutory, Ledger)', !raw.length, raw);
const APP9 = ['app.name_on_bills', 'app.cin_reg', 'app.cin', 'app.district', 'app.idle_minutes', 'app.contrast_white', 'app.contrast_dark', 'app.contrast_hard', 'app.mod_readonly', 'app.reset_pin', 'app.reset_pin_q', 'app.pin_for', 'app.pin_private', 'app.pin_change', 'app.no_logo_colours', 'app.png_jpg', 'app.soon', 'app.features', 'app.mod_platform', 'app.mod_system', 'app.mod_profile', 'app.needs', 'app.give_own'];
const texts = {}; Store.all('cfg.ui_text').forEach(x => { texts[x.key] = x; });
const missing = APP9.filter(k => !texts[k] || !texts[k].hi || !texts[k].ml);
check('words: the page\'s English labels are captions in three languages (' + APP9.length + ')', !missing.length, missing);
check('words: the page names them', APP9.every(k => page.indexOf("T('" + k + "'") >= 0), APP9.filter(k => page.indexOf("T('" + k + "'") < 0));
const english = ["inp('trade_name', 'Name on bills')", "inp('district', 'District')", "'Sign out after (minutes idle)', ' inputmode", 'aria-label="Reset PIN"', "'<b>Roles</b>", "alert('One-time PIN for '", "confirm('Give this user a new one-time PIN?')", "toast('Use a PNG or JPG picture'", "toast('No strong colours found in the logo'", "' features</summary>", 'title="You can only give what you can do yourself"', "['platform', 'Platform']", "'<span class=\"muted\">Needs '", "fld('ge_cin', 'CIN / LLPIN'", "fld('bk_ifsc', 'IFSC'", 'This screen arrives in the next code drop.</span>', "confirm('These stay read-only"].filter(x => page.indexOf(x) >= 0);
check('words: no label of those is written in English into the page', !english.length, english);
check('words: on a phone a button in a wrapping row keeps its words inside its border', /\.row\.wrap>\.btn\.grow\{flex:1 1 9em;min-width:min-content\}/.test(page));
check('words: on a phone the screen icon gives its room to the title, which breaks at / and -', /@media \(max-width:480px\)\{header\.bar>\.ms\{display:none\}\}/.test(page) && page.indexOf("esc(title).replace(/([\\/-])(?=\\S)/g, '$1<wbr>')") >= 0);
check('words: the reports\' Find row wraps', /'<div class="row wrap"><button class="btn grow" onclick="regApply\(\)">/.test(page));

// ---------- page: a refresh reopens the screen; messages never cover buttons
check('page: a refresh waits while the screen\'s calls are out (whereDrawn_)', /function whereDrawn_\(page, n, home\)/.test(page) && /whereDrawn_\(w\.page, 0, home\)/.test(page) && page.indexOf("var a = $('#app'); if (!a || !a.textContent.trim()) home();") < 0);
check('page: while messages show, the screen and a pop-up start below them (toastRoom)', /function toastRoom\(\)/.test(page) && /main::before\{content:'';display:block;height:var\(--toast-room,0px\)/.test(page) && /new MutationObserver\(toastRoom\)/.test(page));

// ---------- audit: 10.13 in words
Tx.run('parity_probe', Auth.user(dt), tx => tx.log('mdm.company', Auth.user(dt).companyId, 'update', 'part_settled'));   // a reason kept as a code
const reg = api('registers.run', { id: 'audit' }, dt);
const rows = reg.ok ? reg.data.rows : [];
check('audit: 10.13 runs', reg.ok && rows.length > 0, reg);
check('audit: the record column names the table, never its code (no hr.employee)', rows.length && rows.every(r => !/^[a-z]+\.[a-z_]+$/.test(String(r.table))), rows.slice(0, 3).map(r => r.table));
const coded = rows.filter(r => /^[a-z]+(_[a-z0-9]+)+$/.test(String(r.reason)));
check('audit: a coded reason is shown in words', !coded.length, coded.slice(0, 3).map(r => r.reason));

// ---------- setup: setupAll drops the cached copies at its end
{
  Store.all('cfg.ui_text');   // the captions are a cached table: read once, so the script cache holds them
  const fresh = () => { Store._memo = {}; Store._known = {}; Store._byId = {}; Store._raw = {}; Store._meta = {}; Config._dd = null; Config._files = null; };
  // as a deployment's setupAll does, a caption is written straight to the sheet (no save, so the cache is not told)
  const cfg = Config.configSS(), sh = cfg.getSheetByName('ui_text'), head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.getRange(sh.getLastRow() + 1, 1, 1, head.length).setValues([head.map(h => ({ key: 'app.parity_probe', en: 'Probe', hi: 'Probe', ml: 'Probe' })[h] || '')]);
  fresh();
  check('setup: before setupAll a new call still reads the cached captions (the probe is not seen)', !Store.all('cfg.ui_text').some(x => x.key === 'app.parity_probe'));
  setupAll(); fresh();
  check('setup: after setupAll a new call reads the captions setupAll left on the sheet', Store.all('cfg.ui_text').some(x => x.key === 'app.parity_probe'));
}
done();
