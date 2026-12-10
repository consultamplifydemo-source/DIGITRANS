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
  check('DD_VERSION is 3.05', DT.DD_VERSION === '3.05');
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
  done();
})();
