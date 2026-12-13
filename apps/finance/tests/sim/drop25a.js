// Drop 25 task 1 and Drop 25.1, as the Finance app has them: the dashboard tables, rights and captions in the dictionary
// (finance-1.2, cut from dd-3.08); a department opens on its dashboard (me.dashDepts, no dashboard tile); Home always shows
// departments; Management is a department (Consolidated accounts and Reporting move there); the Home screen switch is retired.
// The app has Sales (bills, credit notes), Accounts and Management widgets only: no Purchase, Stores, HR or Production dashboard.
const fs = require('fs');
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
const gm = mk('Gita', 'gita25a@demo.in', ['GM'], '704152'), sup = mk('Sunil', 'sunil25a@demo.in', ['CLIENT_SUPER'], '471920');
const own = mk('Omar', 'omar25a@demo.in', ['OWNER'], '582930'), acc = mk('Meera', 'meera25a@demo.in', ['ACC_MGR'], '693041');
const cash = mk('Cyril', 'cyril25a@demo.in', ['CASHIER'], '604143');
const can = (tok, c) => Auth.user(tok).can(c);
check('table mdm.user_widget exists', Config.has('mdm.user_widget'));
check('table cfg.dashboard_widget exists', Config.has('cfg.dashboard_widget'));
check('the dictionary is finance-1.2 (setupAll copies a changed dictionary only when the version moves)', DT.DD_VERSION === 'finance-1.2' && DT_DICTIONARY_VERSION === 'finance-1.2');
check('GM holds mdm.user_widget.lock', can(gm, 'mdm.user_widget.lock'));
check('CLIENT_SUPER holds mdm.user_widget.lock', can(sup, 'mdm.user_widget.lock'));
check('ACC_MGR lacks mdm.user_widget.lock', !can(acc, 'mdm.user_widget.lock'));
check('OWNER holds wf.approval_request.view_all', can(own, 'wf.approval_request.view_all'));
check('GM holds wf.approval_request.view_all', can(gm, 'wf.approval_request.view_all'));
check('ACC_MGR lacks wf.approval_request.view_all', !can(acc, 'wf.approval_request.view_all'));
check('the GM holds fin.statement.view (the final statements are here: Finals.gs)', can(gm, 'fin.statement.view'));
check('ACC_MGR and CASHIER may write their own widget rows', [acc, cash].every(t => can(t, 'mdm.user_widget.create') && can(t, 'mdm.user_widget.edit') && can(t, 'mdm.user_widget.view')));
const dd = JSON.parse(fs.readFileSync(__dirname + '/dictionary.json', 'utf8'));
const txt = JSON.stringify(dd);
['dash.arrange', 'dash.card_title', 'dash.notice_set', 'dash.acc_cash', 'dash.mg_month', 'dash.sales_overdue', 'dash.work_in', 'grp_mgmt'].forEach(k => check('caption ' + k + ' present', txt.indexOf('"' + k + '"') > 0));
const m = /"dash\.arrange"[^\]\}]*/.exec(txt);
check('dash.arrange has hi and ml', m && (m[0].match(/[ऀ-ॿ]/) && m[0].match(/[ഀ-ൿ]/)), m && m[0]);
const rp = dd.role_permission, head = rp[0], holders = code => { const row = rp.find(r => r[0] === code) || []; return head.filter((x, i) => i && row[i] === 'Y').sort().join(','); };
check('only the owner, the GM and the Super admins see every approval', holders('wf.approval_request.view_all') === 'CLIENT_SUPER,DT_SUPER,GM,OWNER', holders('wf.approval_request.view_all'));
check('only the GM and the Super admins lock dashboards', holders('mdm.user_widget.lock') === 'CLIENT_SUPER,DT_SUPER,GM', holders('mdm.user_widget.lock'));
const jobs = head.filter((x, i) => i && !['DT_SUPER', 'CLIENT_SUPER', 'SYS_ADMIN', 'OWNER', 'ACC_MGR', 'ACCOUNTANT', 'CASHIER', 'SALES_MGR', 'SALES_EXEC', 'STORE_MGR', 'STOREKEEPER', 'PURCHASE_EXEC', 'PROD_SUP', 'HR_MGR', 'HR_EXEC', 'STAFF', 'GM', 'LAB', 'STAT_AUDITOR'].includes(x));
const cr = holders('mdm.user_widget.create').split(','), ed = holders('mdm.user_widget.edit').split(',');
check('every job role may arrange its own dashboard', jobs.length > 10 && jobs.every(j => cr.includes(j) && ed.includes(j)), jobs.filter(j => !cr.includes(j) || !ed.includes(j)));
// a person holding only a job role arranges and saves
ok(api('jobroles.apply', { changes: [{ code: 'FIN_CONTROLLER', on: true }], reason: 'Finance controller joins' }, dt), 'jr');
const fc = mk('Fathima', 'fathima25a@demo.in', ['FIN_CONTROLLER'], '815263');
const g = ok(api('dash.get', { dept: 'accounts' }, fc), 'g');
check('a job role may arrange (canArrange)', g.canArrange === true && g.layout.length > 0, g.layout.length);
const first = g.layout[0];
const sv = api('dash.arrange', { dept: 'accounts', items: [{ id: first.id, shown: !first.shown }] }, fc);
check('a job-role holder saves Arrange', sv.ok && ok(api('dash.get', { dept: 'accounts' }, fc), 'g2').layout.find(l => l.id === first.id).shown === !first.shown, sv);
// Drop 25.1: a department opens on its dashboard; Home always shows departments
const meOf = tok => ok(api('me', {}, tok), 'me');
const dashTile = t => /^dash_/.test(t.a) || t.page === 'dash' || !!t.dept;
[['accounts manager', acc], ['GM', gm], ['owner', own], ['Super admin', sup], ['DigiTrans', dt]].forEach(([w, tok]) => { const mm = meOf(tok); check(w + ': no dashboard tile is sent', !mm.tiles.some(dashTile), mm.tiles.filter(dashTile)); check(w + ': Home is always departments', mm.layout === 'grouped' && mm.myLayout === undefined); });
check('accounts manager: dashDepts has accounts and sales (Bills overdue), not hr', meOf(acc).dashDepts.includes('accounts') && meOf(acc).dashDepts.includes('sales') && !meOf(acc).dashDepts.includes('hr'), meOf(acc).dashDepts);
check('GM: dashDepts has mgmt', meOf(gm).dashDepts.includes('mgmt'), meOf(gm).dashDepts);
check('dashDepts follows dtDashTile_, and only the departments the app has', ['sales', 'accounts', 'mgmt'].every(d => meOf(gm).dashDepts.includes(d) === dtDashTile_(d)(Auth.user(gm))) && meOf(dt).dashDepts.every(d => ['sales', 'accounts', 'mgmt'].includes(d)), meOf(dt).dashDepts);
check('the groups list mgmt and not ops (no production or service screens here)', meOf(acc).groups.includes('mgmt') && !meOf(acc).groups.includes('ops'));
const tg = a => (TILES.filter(t => t.a === a)[0] || {}).g;
check('Consolidated accounts and Reporting are in mgmt', ['consol', 'mis'].every(a => tg(a) === 'mgmt'));
check('the dashboards are tiles of their own department (kept for Help), and none of a department the app lacks', tg('dash_sales') === 'sales' && tg('dash_accounts') === 'accounts' && tg('dash_mgmt') === 'mgmt' && !TILES.some(t => ['dash_purchase', 'dash_hr', 'dash_ops', 'stores_dash'].includes(t.a)));
const mis = meOf(own).tiles.filter(t => t.a === 'mis')[0];
check('the owner\'s Reporting tile is under Management', !mis || mis.g === 'mgmt', mis);
check('the Home screen switch is retired (home.layout refuses)', !api('home.layout', { layout: 'flat' }, acc).ok);
const sets = ok(api('settings.list', {}, sup), 'settings');
check('home.grouping is no longer on the Settings page', !JSON.stringify(sets).includes('home.grouping'));
check('captions grp_mgmt and dash.work_in in three languages', ['grp_mgmt', 'dash.work_in'].every(k => { const mm = new RegExp('"' + k.replace('.', '\\.') + '"[^\\]]*').exec(txt); return mm && /[ऀ-ॿ]/.test(mm[0]) && /[ഀ-ൿ]/.test(mm[0]); }));
done();
