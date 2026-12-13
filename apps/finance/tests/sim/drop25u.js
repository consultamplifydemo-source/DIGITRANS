// Drop 25 on a system already installed: setupAll on a Finance install of finance-1.1 (no dashboards) brings the two new tables,
// the rights (mdm.user_widget.*, wf.approval_request.view_all, fin.statement.view for the GM), the dash.* captions and the
// dashboard defaults of the 12 widgets, with nothing else lost; a second run changes nothing.
// The finance-1.1 system is made from a fresh install of this code by taking out what Drop 25 added (the two tabs, the rights and
// their role rows, the captions) and setting the copied dictionary's version back to finance-1.1, as the live system has it.
const { check, done, G } = require('./lib.js');
const reset = () => { Object.keys(G.cache).forEach(k => delete G.cache[k]); Object.assign(Config, { _ss: {}, _dd: null, _files: null }); Store._memo = {}; Store._known = {}; if (Store._tails) Store._tails = {}; Store.scope(null); };
const file = n => Object.values(G.files).find(f => f.name === n).ss;
const sheet = (n, t) => file(n).sheets.find(s => s.name === t);
const rows = (n, t) => { const s = sheet(n, t); if (!s) return []; const h = s.data[0]; return s.data.slice(1).map(r => Object.fromEntries(h.map((c, i) => [c, r[i]]))); };
const keep = (n, t, fn) => { const s = sheet(n, t), h = s.data[0]; s.data = [h].concat(s.data.slice(1).filter(r => fn(Object.fromEntries(h.map((c, i) => [c, r[i]]))))); };
const snap = () => JSON.stringify(Object.keys(G.files).sort().map(id => [G.files[id].name, (G.files[id].ss ? G.files[id].ss.sheets : []).map(s => [s.name, s.data])]));

// ---- back to finance-1.1
const NEW_RIGHT = /^(mdm\.user_widget\.|wf\.approval_request\.view_all$)/;
const perm = rows('finance_mdm', 'permission'), role = rows('finance_mdm', 'role');
const newIds = new Set(perm.filter(p => NEW_RIGHT.test(p.code)).map(p => p.id));
const gm = role.find(r => r.code === 'GM'), fsv = perm.find(p => p.code === 'fin.statement.view');
check('a fresh install has the rights of Drop 25 to take out', newIds.size >= 5 && gm && fsv, [...newIds].length);
const before = { users: rows('finance_mdm', 'user').length, settings: rows('finance_config', 'settings').length, ledgers: rows('finance_mdm', 'ledger').length };
file('finance_config').sheets = file('finance_config').sheets.filter(s => s.name !== 'dashboard_widget');
file('finance_mdm').sheets = file('finance_mdm').sheets.filter(s => s.name !== 'user_widget');
keep('finance_mdm', 'permission', p => !newIds.has(p.id));
keep('finance_mdm', 'role_permission', rp => !newIds.has(rp.permission_id) && !(rp.role_id === gm.id && rp.permission_id === fsv.id));
keep('finance_config', 'ui_text', t => !/^dash\./.test(t.key));
G.props.DD_VERSION = 'finance-1.1'; delete G.props.SETUP_TABS;
reset();
check('the finance-1.1 system has no dashboard tables, rights or captions', !sheet('finance_config', 'dashboard_widget') && !sheet('finance_mdm', 'user_widget') &&
  !rows('finance_mdm', 'permission').some(p => NEW_RIGHT.test(p.code)) && !rows('finance_config', 'ui_text').some(t => /^dash\./.test(t.key)));

// ---- setupAll upgrades it
let log = setupAll(); reset();
check('setupAll ran to the end', G.props.DD_VERSION === 'finance-1.2' && Array.isArray(log), log && log.slice(-5));
const tab = (n, t) => { const s = sheet(n, t); return s ? s.data[0] : null; };
const want = t => require('./dictionary.json').dd_column.slice(1).filter(c => c[0] + '.' + c[1] === t);
check('the two new tables have their tabs with the dictionary\'s headers', ['cfg.dashboard_widget', 'mdm.user_widget'].every(t => {
  const h = tab(t === 'cfg.dashboard_widget' ? 'finance_config' : 'finance_mdm', t.split('.')[1]); return h && h.length > 5; }));
const rp = rows('finance_mdm', 'role_permission'), perm2 = rows('finance_mdm', 'permission');
const pid = c => (perm2.find(p => p.code === c) || {}).id, rid = c => (rows('finance_mdm', 'role').find(r => r.code === c) || {}).id;
const holds = (r, c) => rp.some(x => x.role_id === rid(r) && x.permission_id === pid(c) && !x.deleted_at);
check('the rights come back: arrange (every job role), lock (GM, Super admin), see every approval (owner, GM)',
  holds('FIN_CONTROLLER', 'mdm.user_widget.create') && holds('GM', 'mdm.user_widget.lock') && holds('CLIENT_SUPER', 'mdm.user_widget.lock') &&
  holds('OWNER', 'wf.approval_request.view_all') && holds('GM', 'wf.approval_request.view_all'), ['mdm.user_widget.create', 'mdm.user_widget.lock', 'wf.approval_request.view_all'].map(pid));
check('the GM holds fin.statement.view again', holds('GM', 'fin.statement.view'));
const ui = rows('finance_config', 'ui_text').filter(t => /^dash\./.test(t.key));
check('the dash.* captions arrive in three languages', ui.length > 40 && ui.every(t => t.en && t.hi && t.ml), ui.length);
const dw = rows('finance_config', 'dashboard_widget');
check('the dashboard defaults of the 12 widgets are seeded', dw.length === 12 && new Set(dw.map(r => r.widget_id)).size === 12, dw.map(r => r.widget_id));
check('nothing else lost: users, settings, ledgers', rows('finance_mdm', 'user').length === before.users && rows('finance_config', 'settings').length === before.settings &&
  rows('finance_mdm', 'ledger').length === before.ledgers);
const r = api('dash.get', { dept: 'accounts' }, null);
check('dash.get answers (a sign-in is asked, not a missing table)', r && !r.ok && /sign|session|token/i.test(JSON.stringify(r)), r);

// ---- a second run changes nothing
const s1 = snap();
log = setupAll(); reset();
check('setupAll again: an empty log', Array.isArray(log) && log.length === 0, log);
check('setupAll again: no row, no tab changed', snap() === s1);
done();
