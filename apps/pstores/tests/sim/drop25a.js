// Drop 25 and 25.1 in the Purchase & Stores app: the dashboard tables, rights and captions came with dictionary pstores-1.3 (cut from
// the full system's dd-3.08); a department opens on its dashboard (dashDepts), Home always shows departments, the Home switch and the
// company setting home.grouping are retired. Only the Purchase, Stores and Accounts dashboards are here (their screens are in the app).
const fs = require('fs');
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
const gm = mk('Gita', 'gita25a@demo.in', ['GM'], '704152'), sup = mk('Sunil', 'sunil25a@demo.in', ['CLIENT_SUPER'], '471920');
const own = mk('Omar', 'omar25a@demo.in', ['OWNER'], '582930'), pe = mk('Pavan', 'pavan25a@demo.in', ['PURCHASE_EXEC'], '693041');
const smg = mk('Sara', 'sara25a@demo.in', ['STORE_MGR'], '614029'), acc = mk('Anil', 'anil25a@demo.in', ['ACC_MGR'], '725031');
const hr = mk('Hema', 'hema25a@demo.in', ['HR_EXEC'], '836042');
const can = (tok, c) => Auth.user(tok).can(c);
check('table mdm.user_widget exists', Config.has('mdm.user_widget'));
check('table cfg.dashboard_widget exists', Config.has('cfg.dashboard_widget'));
check('the dictionary is pstores-1.3 or later', /^pstores-1\.([3-9]|\d\d)$/.test(DT.DD_VERSION), DT.DD_VERSION);
check('GM holds mdm.user_widget.lock', can(gm, 'mdm.user_widget.lock'));
check('CLIENT_SUPER holds mdm.user_widget.lock', can(sup, 'mdm.user_widget.lock'));
check('PURCHASE_EXEC lacks mdm.user_widget.lock', !can(pe, 'mdm.user_widget.lock'));
check('OWNER and GM hold wf.approval_request.view_all, the purchase executive not', can(own, 'wf.approval_request.view_all') && can(gm, 'wf.approval_request.view_all') && !can(pe, 'wf.approval_request.view_all'));
check('PURCHASE_EXEC may write own widget rows', can(pe, 'mdm.user_widget.create') && can(pe, 'mdm.user_widget.edit') && can(pe, 'mdm.user_widget.view'));
const dd = JSON.parse(fs.readFileSync(__dirname + '/dictionary.json', 'utf8')), txt = JSON.stringify(dd);
['dash.arrange', 'dash.card_title', 'dash.notice_set', 'dash.work_in', 'dash.dept_purchase', 'dash.dept_stores', 'dash.dept_accounts', 'dash.pur_late', 'dash.st_value', 'dash.acc_payable'].forEach(k => {
  const m = new RegExp('"' + k.replace('.', '\\.') + '"[^\\]]*').exec(txt);
  check('caption ' + k + ' in three languages', m && /[\u0900-\u097F]/.test(m[0]) && /[\u0D00-\u0D7F]/.test(m[0]), m && m[0]);
});
// the registry holds only widgets whose screen action is in this app
check('every widget reads an action this app holds', DASH_WIDGETS_.every(w => !!dtActionSpec_(w.src)), DASH_WIDGETS_.filter(w => !dtActionSpec_(w.src)).map(w => w.id));
check('the departments are Purchase, Stores and Accounts', DASH_DEPTS_.join() === 'purchase,stores,accounts' && DASH_WIDGETS_.every(w => DASH_DEPTS_.includes(w.dept)));
check('every widget has its caption', DASH_WIDGETS_.every(w => txt.includes('"dash.' + w.id + '"')), DASH_WIDGETS_.filter(w => !txt.includes('"dash.' + w.id + '"')).map(w => w.id));
check('an unknown or left-out dashboard is refused', !api('dash.get', { dept: 'sales' }, sup).ok && !api('dash.get', { dept: 'mgmt' }, sup).ok);
// a person holding only a job role arranges and saves
ok(api('jobroles.apply', { changes: [{ code: 'PURCHASE_MGR', on: true }], reason: 'Purchase head joins' }, dt), 'jr');
const pm = mk('Prem', 'prem25a@demo.in', ['PURCHASE_MGR'], '815263');
const g = ok(api('dash.get', { dept: 'purchase' }, pm), 'g');
check('a job role may arrange (canArrange)', g.canArrange === true && g.layout.length > 0, g.layout.length);
const first = g.layout[0];
const sv = api('dash.arrange', { dept: 'purchase', items: [{ id: first.id, shown: !first.shown }] }, pm);
check('a job-role holder saves Arrange', sv.ok && ok(api('dash.get', { dept: 'purchase' }, pm), 'g2').layout.find(l => l.id === first.id).shown === !first.shown, sv);
// Drop 25.1: a department opens on its dashboard; Home always shows departments
const meOf = tok => ok(api('me', {}, tok), 'me');
const dashTile = t => /^dash_/.test(t.a) || t.a === 'stores_dash' || t.page === 'dash' || !!t.dept;
[['purchase exec', pe], ['store manager', smg], ['GM', gm], ['owner', own], ['Super admin', sup], ['DigiTrans', dt]].forEach(([w, tok]) => {
  const m = meOf(tok);
  check(w + ': no dashboard tile is sent', !m.tiles.some(dashTile), m.tiles.filter(dashTile));
  check(w + ': Home is grouped by department', m.layout === 'grouped');
});
check('purchase exec: dashDepts has purchase, stores and accounts (supplier bills on hold)', ['purchase', 'stores', 'accounts'].every(d => meOf(pe).dashDepts.includes(d)), meOf(pe).dashDepts);
check('accounts manager: dashDepts has accounts', meOf(acc).dashDepts.includes('accounts'), meOf(acc).dashDepts);
check('HR executive: only Purchase (requests to buy, which everyone may ask)', meOf(hr).dashDepts.join() === 'purchase', meOf(hr).dashDepts);
check('dashDepts follows dtDashTile_', ['purchase', 'stores', 'accounts'].every(d => meOf(smg).dashDepts.includes(d) === dtDashTile_(d)(Auth.user(smg))), meOf(smg).dashDepts);
check('the groups are this app\'s (no ops, no mgmt)', !meOf(pe).groups.includes('ops') && !meOf(pe).groups.includes('mgmt') && !meOf(pe).groups.includes('sales'));
check('the Home screen switch is retired (home.layout refuses)', !api('home.layout', { layout: 'flat' }, pe).ok);
const sets = ok(api('settings.list', {}, sup), 'settings');
check('home.grouping is no longer on the Settings page', !JSON.stringify(sets).includes('home.grouping'));
done();
