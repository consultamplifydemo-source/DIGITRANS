// Drop 25 and 25.1 in the HR app (full system's drop25a.js, cut to the app): the dashboard tables, rights, tile and captions in the
// dictionary; who holds the two narrow rights; a job-role holder arranges; Home always shows departments: People & HR opens on its
// dashboard (me.dashDepts), no dashboard tile is sent, the Home switch and home.grouping are retired, and there is no ops or mgmt
// department here (the app has no tiles for them).
const fs = require('fs');
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const gm = mk('Gita', 'gita25a@demo.in', ['GM'], '704152'), sup = mk('Sunil', 'sunil25a@demo.in', ['CLIENT_SUPER'], '471920');
  const own = mk('Omar', 'omar25a@demo.in', ['OWNER'], '582930'), hm = mk('Hema', 'hema25a@demo.in', ['HR_MGR'], '693041');
  const st = mk('Stan', 'stan25a@demo.in', ['STAFF'], '615243');
  const can = (tok, c) => Auth.user(tok).can(c);
  check('table mdm.user_widget exists', Config.has('mdm.user_widget'));
  check('table cfg.dashboard_widget exists', Config.has('cfg.dashboard_widget'));
  check('DD_VERSION is hr-1.2 or later', /^hr-1\.(\d+)$/.test(DT.DD_VERSION) && Number(DT.DD_VERSION.split('.')[1]) >= 2, DT.DD_VERSION);
  check('GM holds mdm.user_widget.lock', can(gm, 'mdm.user_widget.lock'));
  check('CLIENT_SUPER holds mdm.user_widget.lock', can(sup, 'mdm.user_widget.lock'));
  check('HR_MGR lacks mdm.user_widget.lock', !can(hm, 'mdm.user_widget.lock'));
  check('HR_MGR and STAFF may write their own widget rows', ['create', 'edit', 'view'].every(x => can(hm, 'mdm.user_widget.' + x) && can(st, 'mdm.user_widget.' + x)));
  const dd = JSON.parse(fs.readFileSync(__dirname + '/dictionary.json', 'utf8'));
  const txt = JSON.stringify(dd);
  ['dash.arrange', 'dash.card_title', 'dash.notice_set', 'dash.work_in', 'dash.hr_headcount', 'dash.hr_notice'].forEach(k => check('caption ' + k + ' present', txt.indexOf('"' + k + '"') > 0));
  const m = /"dash\.arrange"[^\]\}]*/.exec(txt);
  check('dash.arrange has hi and ml', m && (m[0].match(/[ऀ-ॿ]/) && m[0].match(/[ഀ-ൿ]/)), m && m[0]);
  check('tile dash_hr', txt.includes('"dash_hr"'));
  const rp = dd.role_permission, head = rp[0], holders = code => { const row = rp.find(r => r[0] === code) || []; return head.filter((x, i) => i && row[i] === 'Y').sort().join(','); };
  check('only the GM and the Super admins lock dashboards (not DIRECTOR or any job role)', holders('mdm.user_widget.lock') === 'CLIENT_SUPER,DT_SUPER,GM', holders('mdm.user_widget.lock'));
  const jobs = dd.role.slice(1).filter(r => r[5] === 'job').map(r => r[0]);
  const cr = holders('mdm.user_widget.create').split(','), ed = holders('mdm.user_widget.edit').split(',');
  check('every job role may arrange its own dashboard', jobs.length >= 10 && jobs.every(j => cr.includes(j) && ed.includes(j)), jobs.filter(j => !cr.includes(j) || !ed.includes(j)));
  // a person holding only a job role arranges and saves
  ok(api('jobroles.apply', { changes: [{ code: 'PAYROLL_EXEC', on: true }], reason: 'Payroll executive joins' }, dt), 'jr');
  const pe = mk('Prem', 'prem25a@demo.in', ['PAYROLL_EXEC'], '815263');
  const g = ok(api('dash.get', { dept: 'hr' }, pe), 'g');
  check('a job role may arrange (canArrange)', g.canArrange === true && g.layout.length > 0, g.layout.length);
  const first = g.layout[0];
  const sv = api('dash.arrange', { dept: 'hr', items: [{ id: first.id, shown: !first.shown }] }, pe);
  check('a job-role holder saves Arrange', sv.ok && ok(api('dash.get', { dept: 'hr' }, pe), 'g2').layout.find(l => l.id === first.id).shown === !first.shown, sv);
  check('a dashboard of another department is refused (the app keeps only HR)', !api('dash.get', { dept: 'sales' }, sup).ok);
  // Drop 25.1: People & HR opens on its dashboard; Home always shows departments
  const meOf = tok => ok(api('me', {}, tok), 'me');
  const dashTile = t => /^dash_/.test(t.a) || t.page === 'dash' || !!t.dept;
  [['HR manager', hm], ['GM', gm], ['owner', own], ['Super admin', sup], ['DigiTrans', dt], ['staff', st]].forEach(([w, tok]) => { const x = meOf(tok); check(w + ': no dashboard tile is sent', !x.tiles.some(dashTile), x.tiles.filter(dashTile)); check(w + ': Home is always departments', x.layout === 'grouped' && x.myLayout === undefined); });
  check('HR manager: dashDepts is hr', meOf(hm).dashDepts.join() === 'hr', meOf(hm).dashDepts);
  check('owner and GM: dashDepts is hr (D1 takes the HR dashboard here)', meOf(own).dashDepts.join() === 'hr' && meOf(gm).dashDepts.join() === 'hr', [meOf(own).dashDepts, meOf(gm).dashDepts]);
  check('staff (no HR screen): no dashboard', meOf(st).dashDepts.length === 0, meOf(st).dashDepts);
  check('dashDepts follows dtDashTile_', [hm, gm, own, st].every(t => meOf(t).dashDepts.includes('hr') === dtDashTile_('hr')(Auth.user(t))));
  check('no ops or mgmt department in this app', !meOf(sup).groups.includes('ops') && !meOf(sup).groups.includes('mgmt'));
  check('the Home screen switch is retired (home.layout refuses)', !api('home.layout', { layout: 'flat' }, hm).ok);
  const sets = ok(api('settings.list', {}, sup), 'settings');
  check('home.grouping is not on the Settings page', !JSON.stringify(sets).includes('home.grouping'));
  check('captions grp_hr and dash.work_in in three languages', ['grp_hr', 'dash.work_in'].every(k => { const mm = new RegExp('"' + k.replace('.', '\\.') + '"[^\\]]*').exec(txt); return mm && /[ऀ-ॿ]/.test(mm[0]) && /[ഀ-ൿ]/.test(mm[0]); }));
  done();
})();
