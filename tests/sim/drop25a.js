// Drop 25 task 1: dashboard tables, rights, tiles and captions in the dictionary.
const fs = require('fs');
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const gm = mk('Gita', 'gita25a@demo.in', ['GM'], '704152'), sup = mk('Sunil', 'sunil25a@demo.in', ['CLIENT_SUPER'], '471920');
  const own = mk('Omar', 'omar25a@demo.in', ['OWNER'], '582930'), se = mk('Sara', 'sara25a@demo.in', ['SALES_EXEC'], '693041');
  const can = (tok, c) => Auth.user(tok).can(c);
  check('table mdm.user_widget exists', Config.has('mdm.user_widget'));
  check('table cfg.dashboard_widget exists', Config.has('cfg.dashboard_widget'));
  check('DD_VERSION is 3.06 or later', Number(DT.DD_VERSION) >= 3.06);
  check('GM holds mdm.user_widget.lock', can(gm, 'mdm.user_widget.lock'));
  check('CLIENT_SUPER holds mdm.user_widget.lock', can(sup, 'mdm.user_widget.lock'));
  check('SALES_EXEC lacks mdm.user_widget.lock', !can(se, 'mdm.user_widget.lock'));
  check('OWNER holds wf.approval_request.view_all', can(own, 'wf.approval_request.view_all'));
  check('GM holds wf.approval_request.view_all', can(gm, 'wf.approval_request.view_all'));
  check('SALES_EXEC lacks wf.approval_request.view_all', !can(se, 'wf.approval_request.view_all'));
  check('SALES_EXEC may write own widget rows', can(se, 'mdm.user_widget.create') && can(se, 'mdm.user_widget.edit') && can(se, 'mdm.user_widget.view'));
  const dd = JSON.parse(fs.readFileSync(__dirname + '/dictionary.json', 'utf8'));
  const txt = JSON.stringify(dd);
  const cap = k => { const m = (dd.ui_text || dd.uiText || []).find(r => (r.key || r.text_key || r[0]) === k); return m; };
  ['dash.arrange', 'dash.dept_ops', 'dash.card_title', 'dash.notice_set'].forEach(k => {
    const i = txt.indexOf('"' + k + '"'); check('caption ' + k + ' present', i > 0);
  });
  const m = /"dash\.arrange"[^\]\}]*/.exec(txt);
  check('dash.arrange has hi and ml', m && (m[0].match(/[\u0900-\u097F]/) && m[0].match(/[\u0D00-\u0D7F]/)), m && m[0]);
  ['dash_sales', 'dash_purchase', 'dash_accounts', 'dash_hr', 'dash_ops', 'dash_mgmt'].forEach(k => check('tile ' + k, txt.includes('"' + k + '"')));
  // final review: who holds the two narrow rights, in the dictionary itself (a job role never gets them through its base role)
  const rp = dd.role_permission, head = rp[0], holders = code => { const row = rp.find(r => r[0] === code) || []; return head.filter((x, i) => i && row[i] === 'Y').sort().join(','); };
  check('only the owner, the GM and the Super admins see every approval', holders('wf.approval_request.view_all') === 'CLIENT_SUPER,DT_SUPER,GM,OWNER', holders('wf.approval_request.view_all'));
  check('only the GM and the Super admins lock dashboards (not DIRECTOR or any job role)', holders('mdm.user_widget.lock') === 'CLIENT_SUPER,DT_SUPER,GM', holders('mdm.user_widget.lock'));
  const jobs = head.filter((x, i) => i && !['DT_SUPER', 'CLIENT_SUPER', 'SYS_ADMIN', 'OWNER', 'ACC_MGR', 'ACCOUNTANT', 'CASHIER', 'SALES_MGR', 'SALES_EXEC', 'STORE_MGR', 'STOREKEEPER', 'PURCHASE_EXEC', 'PROD_SUP', 'HR_MGR', 'HR_EXEC', 'STAFF', 'GM', 'LAB', 'STAT_AUDITOR'].includes(x));
  const cr = holders('mdm.user_widget.create').split(','), ed = holders('mdm.user_widget.edit').split(',');
  check('every job role may arrange its own dashboard', jobs.length > 50 && jobs.every(j => cr.includes(j) && ed.includes(j)), jobs.filter(j => !cr.includes(j) || !ed.includes(j)));
  // a person holding only a job role arranges and saves
  ok(api('jobroles.apply', { changes: [{ code: 'PURCHASE_MGR', on: true }], reason: 'Purchase head joins' }, dt), 'jr');
  const pm = mk('Prem', 'prem25a@demo.in', ['PURCHASE_MGR'], '815263');
  const g = ok(api('dash.get', { dept: 'purchase' }, pm), 'g');
  check('a job role may arrange (canArrange)', g.canArrange === true && g.layout.length > 0, g.layout.length);
  const first = g.layout[0];
  const sv = api('dash.arrange', { dept: 'purchase', items: [{ id: first.id, shown: !first.shown }] }, pm);
  check('a job-role holder saves Arrange', sv.ok && ok(api('dash.get', { dept: 'purchase' }, pm), 'g2').layout.find(l => l.id === first.id).shown === !first.shown, sv);
  // Drop 25.1: a department opens on its dashboard; Home always shows departments; ops and mgmt are departments
  const meOf = tok => ok(api('me', {}, tok), 'me');
  const dashTile = t => /^dash_/.test(t.a) || t.a === 'stores_dash' || t.page === 'dash' || !!t.dept;
  [['sales exec', se], ['GM', gm], ['owner', own], ['Super admin', sup], ['DigiTrans', dt]].forEach(([w, tok]) => { const m = meOf(tok); check(w + ': no dashboard tile is sent', !m.tiles.some(dashTile), m.tiles.filter(dashTile)); check(w + ': Home is always departments', m.layout === 'grouped' && m.myLayout === undefined); });
  check('sales exec: dashDepts has sales, not hr', meOf(se).dashDepts.includes('sales') && !meOf(se).dashDepts.includes('hr'), meOf(se).dashDepts);
  check('GM: dashDepts has mgmt', meOf(gm).dashDepts.includes('mgmt'), meOf(gm).dashDepts);
  check('dashDepts follows dtDashTile_', ['sales', 'purchase', 'accounts', 'hr', 'ops', 'mgmt'].every(d => meOf(gm).dashDepts.includes(d) === dtDashTile_(d)(Auth.user(gm))), meOf(gm).dashDepts);
  check('groups list ops and mgmt', meOf(se).groups.includes('ops') && meOf(se).groups.includes('mgmt'));
  const tg = a => (TILES.filter(t => t.a === a)[0] || {}).g;
  check('production, mrp, tickets, service jobs are in ops', ['production', 'mrp', 'tickets', 'service_jobs'].every(a => tg(a) === 'ops'));
  check('group report, consolidated accounts, MIS are in mgmt', ['group_report', 'consol', 'mis'].every(a => tg(a) === 'mgmt'));
  check('the dashboards of ops and mgmt are in their own department', tg('dash_ops') === 'ops' && tg('dash_mgmt') === 'mgmt');
  const mis = meOf(own).tiles.filter(t => t.a === 'mis')[0];
  check('the owner\'s Reporting tile is under Management', !mis || mis.g === 'mgmt', mis);
  check('the Home screen switch is retired (home.layout refuses)', !api('home.layout', { layout: 'flat' }, se).ok);
  const sets = ok(api('settings.list', {}, sup), 'settings');
  check('home.grouping is no longer on the Settings page', !JSON.stringify(sets).includes('home.grouping'));
  check('captions grp_ops, grp_mgmt and dash.work_in in three languages', ['grp_ops', 'grp_mgmt', 'dash.work_in'].every(k => { const m = new RegExp('"' + k.replace('.', '\\.') + '"[^\\]]*').exec(txt); return m && /[\u0900-\u097F]/.test(m[0]) && /[\u0D00-\u0D7F]/.test(m[0]); }));
  done();
})();
