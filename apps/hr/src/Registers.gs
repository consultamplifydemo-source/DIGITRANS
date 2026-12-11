/**
 * Drop 5.2 — registers, each a filtered table that can be printed or exported. HR app: the purchase, stock, sales and accounts
 * registers belong to the other apps; this app lists 10.13, the audit trail (the HR reports come with the Reports tile).
 * Filters: from, to (dates). Columns carry a kind (text, date, datetime, money, num, pct, status) for display; the page downloads
 * a register to Excel.
 */
/** The rights of the registers listed; a person with any of them opens the registers (each register still checks its own). */
var REG_RIGHTS_ = ['wf.audit_log.view'];
var REGISTER_ACTIONS = {
  'registers.list': { fn: function (p, u) { return apiRegisters_(p, u); }, any: REG_RIGHTS_ },
  'registers.run': { fn: function (p, u) { return apiRegisterRun_(p, u); }, any: REG_RIGHTS_ }
};
/** [number, id, title, about, right, filters the screen shows]. */
var REGISTERS_ = [
  ['10.13', 'audit', 'Audit trail', 'Everything changed in the period', 'wf.audit_log.view']
];

function apiRegisters_(p, user) {
  var regs = REGISTERS_.filter(function (r) { return dtRegAllowed_(r, user); });
  return { registers: regs.map(function (r) { return { no: r[0], id: r[1], title: r[2], about: r[3], filters: r[5] || null }; }),
    departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }) };
}
function dtRegAllowed_(r, user) { return user.can(r[4]); }
function apiRegisterRun_(p, user) {
  var def = REGISTERS_.filter(function (r) { return r[1] === p.id; })[0]; if (!def) throw new DtError('not_found', 'Not found');
  if (!dtRegAllowed_(def, user)) throw new DtError('no_access', 'msg.no_access');
  var today = dtDay_(), from = p.from ? dtDay_(p.from) : new Date(today.getFullYear(), today.getMonth(), 1), to = p.to ? dtDay_(p.to) : today;
  var f = { user: user, from: from, to: to, dept: p.dept || '', status: p.status || '', kind: p.kind || '', inP: function (d) { if (!d) return false; var x = dtDay_(d); return x >= from && x <= to; } };
  var r = REGISTER_FN_[def[1]](f, user);
  r.filters = def[5] || null;
  r.no = def[0]; r.title = def[2]; r.about = def[3]; r.from = from; r.to = to; r.count = r.rows.length;
  (r.columns || []).forEach(function (c) { if (c.kind === 'money') c.total = Ledger.r2(r.rows.reduce(function (s, x) { return s + (Number(x[c.k]) || 0); }, 0)); });
  return r;
}

function C_(k, label, kind) { return { k: k, label: label, kind: kind || 'text' }; }
var REGISTER_FN_ = {
  audit: function (f) {
    var names = dtNames_();
    var rows = Store.find('wf.audit_log', function (a) { return f.inP(a.logged_at); }).sort(function (a, b) { return dtNum_(b.seq) - dtNum_(a.seq); }).slice(0, 2000).map(function (a) {
      return { seq: dtNum_(a.seq), at: a.logged_at, by: names[a.user_id] || a.job_name || 'System', table: a.schema_table, action: a.action, reason: a.reason || '' };
    });
    return { columns: [C_('seq', '#', 'num'), C_('at', 'When', 'datetime'), C_('by', 'Who'), C_('table', 'Record'), C_('action', 'What', 'status'), C_('reason', 'Detail')], rows: rows };
  }
};
