/**
 * Drop 12.3: reset to blank (DigiTrans only), for the day a system that was tried out goes live. It cannot run by accident:
 * - it is off until script property ALLOW_RESET is set to yes by hand in the Apps Script project (Project Settings); a reset takes it off again;
 * - every file is first copied to backup › Before reset <date time>, and the reset waits RESET_WAIT_ minutes after that;
 * - the words RESET <company> are typed, with the DigiTrans account's own PIN or password.
 * Levels: records (documents, postings, stock, attendance and pay go; set-up, parties, items, people and users stay) and masters (only the
 * set-up and the Super admins' sign-ins stay). What goes is decided in Copy.gs (dtBlankClears_, dtEmpty_). Files in Drive › documents stay.
 */
var RESET_ACTIONS = {
  'reset.info': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiResetInfo_(p, u); } },
  'reset.prepare': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiResetPrepare_(p, u); } },
  'reset.backup': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiResetBackup_(p, u); } },
  'reset.run': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiResetRun_(p, u); } },
  'reset.drop': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiResetDrop_(p, u); } }
};
var RESET_LEVELS_ = ['records', 'masters'], RESET_WAIT_ = 10, RESET_LIFE_ = 120;   // minutes

function dtResetWords_() { var c = Store.acrossCompanies(function () { return Store.all('mdm.company'); })[0] || {}; return 'RESET ' + String(c.legal_name || '').trim(); }
function dtResetTicket_() { var s = dtProps_().getProperty('RESET_TICKET'); return s ? JSON.parse(s) : null; }
function dtResetOn_() { return dtProps_().getProperty('ALLOW_RESET') === 'yes'; }
function dtResetMust_(user) { dtCopyDt_(user); if (!dtResetOn_()) throw new DtError('no_access', 'Resetting is off in this system'); }
function apiResetInfo_(p, user) {
  dtCopyDt_(user); var t = dtResetOn_() ? dtResetTicket_() : null, plan = dtCopyPlan_(), left = t ? plan.filter(function (x) { return !t.files[x.key]; }) : [], n = {};
  if (dtResetOn_()) ['mdm.party', 'mdm.item', 'mdm.employee', 'mdm.user', 'sales.sales_order', 'sales.invoice', 'purchase.purchase_order', 'fin.journal_entry'].forEach(function (f) { n[f.split('.')[1]] = Store.acrossCompanies(function () { return Store.all(f).length; }); });
  return { on: dtResetOn_(), words: dtResetWords_(), wait: RESET_WAIT_, counts: n, ticket: t ? { level: t.level, mine: t.by === user.id, left: left.map(function (x) { return { key: x.key, name: dtCopyName_(dtClient_(), x.key) }; }), files: plan.length,
    ready: t.done ? new Date(t.done + RESET_WAIT_ * 60000).toISOString() : '', ends: t.done ? new Date(t.done + RESET_LIFE_ * 60000).toISOString() : '' } : null };
}
/** p.level: begin; the backup is made file by file. */
function apiResetPrepare_(p, user) {
  dtResetMust_(user); if (RESET_LEVELS_.indexOf(p.level) < 0) throw new DtError('invalid', 'invalid', [{ field: 'level', message: 'Pick what to clear' }]);
  var f = DriveApp.getFolderById(dtProps_().getProperty('BACKUP_FOLDER_ID')).createFolder('Before reset ' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH-mm'));
  dtProps_().setProperty('RESET_TICKET', JSON.stringify({ level: p.level, by: user.id, folder: f.getId(), files: {}, done: 0 }));
  return apiResetInfo_({}, user);
}
function apiResetBackup_(p, user) {
  dtResetMust_(user); var t = dtResetTicket_(), plan = dtCopyPlan_(), x = plan.filter(function (k) { return k.key === p.key; })[0]; if (!t || !x || t.by !== user.id) throw new DtError('not_found', 'Start again');
  if (!t.files[x.key]) { t.files[x.key] = DriveApp.getFileById(x.id).makeCopy(dtCopyName_(dtClient_(), x.key), DriveApp.getFolderById(t.folder)).getId(); if (plan.every(function (k) { return t.files[k.key]; })) t.done = Date.now(); dtProps_().setProperty('RESET_TICKET', JSON.stringify(t)); }
  return apiResetInfo_({}, user);
}
function apiResetDrop_(p, user) { dtCopyDt_(user); dtProps_().setProperty('RESET_TICKET', ''); return apiResetInfo_({}, user); }
/** p: {level, words, secret}. */
function apiResetRun_(p, user) {
  dtResetMust_(user);
  var t = dtResetTicket_(), plan = dtCopyPlan_(), now = Date.now(), errs = [], u = Store.get('mdm.user', user.id), s = String(p.secret || ''), m = function (h, salt) { return !!h && !!salt && dtHashSecret_(s, salt) === h; };
  if (!t || t.by !== user.id || t.level !== p.level) throw new DtError('not_found', 'Start again');
  if (!t.done || plan.some(function (x) { return !t.files[x.key]; })) throw new DtError('invalid', 'The backup is not finished');
  if (now < t.done + RESET_WAIT_ * 60000) throw new DtError('invalid', 'Wait until ' + Utilities.formatDate(new Date(t.done + RESET_WAIT_ * 60000), 'Asia/Kolkata', 'HH:mm'));
  if (now > t.done + RESET_LIFE_ * 60000) throw new DtError('invalid', 'The backup is too old by now: start again');
  if (String(p.words || '').trim() !== dtResetWords_()) errs.push({ field: 'words', message: 'Type ' + dtResetWords_() });
  if (!(m(u.pin_hash, u.pin_salt) || m(u.password_hash, u.password_salt) || m(u.secret_hash, u.secret_salt))) errs.push({ field: 'secret', message: 'Enter your PIN or password' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Object.keys(t.files).forEach(function (k) { var f = null; try { f = DriveApp.getFileById(t.files[k]); } catch (e) { f = null; } if (!f || f.isTrashed()) throw new DtError('invalid', 'A backup file is gone: start again'); });
  var lock = LockService.getScriptLock(), files = {}, n; if (!lock.tryLock(30000)) throw new DtError('busy', 'Someone is saving: try again');
  try {
    plan.forEach(function (x) { if (x.key !== 'config') files[x.key] = Config.open(x.id); });
    Store.scope(null); n = dtEmpty_(files, Config.configSS(), Config.dd(), { level: t.level, supers: true });
    Object.keys(Config.dd().tables).forEach(function (f) { Store.forget(f); }); Store._memo = {}; Store._known = {};
    dtProps_().setProperty('RESET_TICKET', ''); dtProps_().setProperty('ALLOW_RESET', ''); dtProps_().setProperty('ASIDE_THROUGH', '');
  } finally { dtUnlock_(lock); Store.scope(user.companyId); }
  Tx.run('reset', user, function (tx) { tx.log('mdm.company', user.companyId, 'delete', 'System reset (' + t.level + '); backup kept in Before reset'); });
  return { done: true, tabs: n, level: t.level };
}
