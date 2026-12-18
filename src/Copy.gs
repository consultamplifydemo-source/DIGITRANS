/**
 * Drop 12.2: copy this system (DigiTrans only). A copy is a folder of its own, DigiTrans › <code>, with its own files, its own copy of
 * the script and its own sign-in page; nothing it does touches this system. Kinds: blank (starts from the seeds), setup (our set-up, no
 * records, parties, items or people) and records (everything, for training or testing). Sealed fields (PAN, Aadhaar, bank accounts,
 * salaries) are never copied: the key stays with this system. The steps are asked for one by one by the page, so none runs long.
 * In the copy's script, startCopy() is run once from the editor: it finds its own folder, then runs setupAll().
 */
var COPY_ACTIONS = {
  'copy.info': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiCopyInfo_(p, u); } },
  'copy.start': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiCopyStart_(p, u); } },
  'copy.file': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiCopyFile_(p, u); } },
  'copy.finish': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiCopyFinish_(p, u); } }
};
var COPY_KINDS_ = ['blank', 'setup', 'records'];
var COPY_NOTE_ = 'DigiTrans copy: ';

/* ---------------------------------------------------------------- what a blank system keeps */
/** The people's own records that stay while only the records are cleared. */
var BLANK_HR_KEEP_ = ['training_program', 'position_history', 'document', 'nominee', 'asset_issue', 'salary_structure', 'facility_subscription', 'tax_declaration', 'leave_ledger', 'roster'];
var BLANK_MASTERS_ = ['party', 'party_address', 'party_contact', 'party_contact_point', 'party_document', 'customer', 'vendor', 'vendor_item', 'vendor_document', 'item', 'item_attribute', 'item_checklist', 'item_check_param',
  'item_uom_conversion', 'price_list_item', 'scheme', 'licence', 'licence_event', 'employee', 'position', 'user_permission', 'user_module'];
/** level records: is the table emptied when the set-up and the masters stay; level masters: when only the set-up stays. */
function dtBlankClears_(full, level) {
  var s = full.split('.')[0], t = full.split('.')[1];
  if (s === 'cfg') return ['session', 'tx_log', 'job_state', 'import_batch'].indexOf(t) >= 0;
  if (s === 'mdm') return t === 'asset' || (level === 'masters' && BLANK_MASTERS_.indexOf(t) >= 0);
  if (s === 'wf') return t !== 'alert_rule' && !(t === 'delegation' && level !== 'masters');
  if (s === 'hr') return level === 'masters' || BLANK_HR_KEEP_.indexOf(t) < 0;
  if (s === 'rpt') return t !== 'saved_view' || level === 'masters';
  if (s === 'rnd') return t !== 'parameter';   // Drop 26: the R&D parameter library is set-up (seeded once, step 68); projects, trials and results are records
  return true;
}
/**
 * Empty a system's files. files: {'schema|year': spreadsheet}, cfg: its config spreadsheet. o: {level, supers (keep the Super admins'
 * sign-ins at level masters), settings: {key: value}, noDocs}. Rows that stay lose what pointed at something emptied (and go when they
 * cannot be without it). Works on spreadsheets handed to it, so the copy and the reset share it.
 */
function dtEmpty_(files, cfg, dd, o) {
  var done = 0, sheets = function (full) { var s = full.split('.')[0], t = full.split('.')[1]; return (s === 'cfg' ? [cfg] : Object.keys(files).filter(function (k) { return k.split('|')[0] === s; }).map(function (k) { return files[k]; })).map(function (ss) { return ss.getSheetByName(t); }).filter(function (x) { return x; }); };
  var all = Object.keys(dd.tables), clears = {}; all.forEach(function (f) { clears[f] = dtBlankClears_(f, o.level); });
  var rowsOf = function (full) { return sheets(full).reduce(function (a, sh) { return a.concat(dtReadTab_(sh).rows); }, []); };
  // whose sign-ins stay
  var keep = null;
  if (o.level === 'masters') {
    keep = {}; var sup = {}; rowsOf('mdm.role').forEach(function (r) { if (r.code === 'CLIENT_SUPER') sup[r.id] = true; });
    var held = {}; rowsOf('mdm.user_role').forEach(function (r) { if (sup[r.role_id] && !r.valid_to && !r.deleted_at) held[r.user_id] = true; });
    rowsOf('mdm.user').forEach(function (u) { if (dtBool_(u.is_protected) || (o.supers && held[u.id])) keep[u.id] = true; });
  }
  all.forEach(function (full) {
    if (full === 'cfg.files') return;
    sheets(full).forEach(function (sh) {
      var n = sh.getLastRow() - 1; if (n < 1) return;
      if (clears[full]) { sh.getRange(2, 1, n, sh.getLastColumn()).clearContent(); done++; return; }
      var t = dtReadTab_(sh), changed = false, cols = dd.tables[full].cols.filter(function (c) { return !c.std && c.ref && t.header.indexOf(c.n) >= 0; }), out = [];
      t.rows.forEach(function (r) {
        if (full === 'mdm.user' && keep && !keep[r.id]) { changed = true; return; }
        var drop = false;
        cols.forEach(function (c) { if (r[c.n] === '' || r[c.n] === null) return; if (clears[c.ref] || (c.ref === 'mdm.user' && keep && !keep[r[c.n]])) { changed = true; if (c.r) drop = true; else r[c.n] = ''; } });
        if (full === 'mdm.authority_rule' && keep && /^U:/.test(String(r.role_code || '')) && !keep[String(r.role_code).slice(2)]) drop = changed = true;
        if (drop) return;
        var set = function (k, v) { if (k in r && String(r[k]) !== String(v)) { r[k] = v; changed = true; } };
        if (full === 'mdm.number_series') set('next_number', 1);
        if (full === 'mdm.fiscal_year') { set('status', 'open'); ['locked_at', 'closed_at', 'profit', 'reopen_reason'].forEach(function (k) { set(k, ''); }); }
        if (full === 'mdm.bank_account') ['recon_from', 'recon_opening'].forEach(function (k) { set(k, ''); });
        if (full === 'mdm.item') ['last_purchase_rate', 'abc_class', 'abc_value', 'last_counted_on'].forEach(function (k) { set(k, ''); });
        if (full === 'mdm.company' && o.noDocs) ['documents_folder', 'logo_drive_file'].forEach(function (k) { set(k, ''); });
        if (full === 'cfg.settings') { if (r.key === 'accounts.cutover_date') { changed = true; return; } if (o.settings && r.key in o.settings) set('value', o.settings[r.key]); }
        out.push(t.header.map(function (h) { return r[h] === undefined || r[h] === null ? '' : r[h]; }));
      });
      if (!changed) return;
      sh.getRange(2, 1, n, t.header.length).clearContent(); if (out.length) sh.getRange(2, 1, out.length, t.header.length).setValues(out); done++;
    });
  });
  return done;
}
/** Take every sealed value (enc1:…) out of the files. */
function dtSealedOut_(files, cfg, dd) {
  var n = 0;
  Object.keys(dd.tables).forEach(function (full) {
    var cols = dd.tables[full].cols.filter(function (c) { return c.s === 'encrypt'; }); if (!cols.length) return; var s = full.split('.')[0];
    Object.keys(files).filter(function (k) { return k.split('|')[0] === s; }).forEach(function (k) {
      var sh = files[k].getSheetByName(full.split('.')[1]); if (!sh || sh.getLastRow() < 2) return; var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
      cols.forEach(function (c) {
        var i = h.indexOf(c.n); if (i < 0) return; var rng = sh.getRange(2, i + 1, sh.getLastRow() - 1, 1), v = rng.getValues(), hit = false;
        v.forEach(function (r) { if (/^enc1:/.test(String(r[0]))) { r[0] = ''; hit = true; n++; } }); if (hit) rng.setValues(v);
      });
    });
  });
  return n;
}

/* ---------------------------------------------------------------- making the copy */
function dtCopyPlan_() {
  var files = Config.files(), list = [{ key: 'config', id: Config.configSS().getId() }];
  Object.keys(files).forEach(function (k) { if (k.split('|')[0] !== 'cfg' && !list.some(function (x) { return x.id === files[k]; })) list.push({ key: k, id: files[k] }); });
  return list;
}
function dtCopyName_(code, key) { return code + '_' + (key === 'config' ? 'config' : key.split('|')[0] + (key.split('|')[1] ? '_' + key.split('|')[1] : '')); }
function dtCopyState_(code) { var s = dtProps_().getProperty('COPY_' + code); return s ? JSON.parse(s) : null; }
function dtCopyDt_(user) { if (!user.isDigiTrans) throw new DtError('no_access', 'msg.no_access'); }
function apiCopyInfo_(p, user) { dtCopyDt_(user); return { code: dtClient_(), files: dtCopyPlan_().length }; }
/** p: {code, kind}: makes the folders and answers with the files to be copied. */
function apiCopyStart_(p, user) {
  dtCopyDt_(user);
  var code = String(p.code || '').trim().toLowerCase(), kind = p.kind; if (!/^[a-z][a-z0-9_]{1,19}$/.test(code)) throw new DtError('invalid', 'invalid', [{ field: 'code', message: 'Letters, numbers and _ only, up to 20, starting with a letter' }]);
  if (COPY_KINDS_.indexOf(kind) < 0) throw new DtError('invalid', 'invalid', [{ field: 'kind', message: 'Pick what to copy' }]);
  if (code === dtClient_() || code === DT.CLIENT) throw new DtError('invalid', 'invalid', [{ field: 'code', message: 'This is the system itself: give the copy another code' }]);
  var top = dtFolder_([DT.ROOT_PATH[0]], false), st = dtCopyState_(code); if (top.getFoldersByName(code).hasNext()) throw new DtError('invalid', 'invalid', [{ field: 'code', message: st ? 'A copy with this code was begun and not finished: remove its folder in Drive, or use another code' : 'There is a system with this code already' }]);
  var root = top.createFolder(code); ['config', 'data', 'documents', 'backup'].forEach(function (n) { root.createFolder(n); });
  var plan = kind === 'blank' ? [{ key: 'config', id: '' }] : dtCopyPlan_();
  dtProps_().setProperty('COPY_' + code, JSON.stringify({ kind: kind, folder: root.getId(), files: {}, by: user.id }));
  return { code: code, kind: kind, files: plan.map(function (x) { return { key: x.key, name: dtCopyName_(code, x.key) }; }) };
}
/** Copy one file. */
function apiCopyFile_(p, user) {
  dtCopyDt_(user); var st = dtCopyState_(p.code); if (!st) throw new DtError('not_found', 'Start the copy first'); if (st.files[p.key]) return { key: p.key };
  var root = DriveApp.getFolderById(st.folder), sub = function (f, n) { var it = f.getFoldersByName(n); return it.hasNext() ? it.next() : f.createFolder(n); }, name = dtCopyName_(p.code, p.key), yr = String(p.key.split('|')[1] || '');
  var folder = p.key === 'config' ? sub(root, 'config') : /^\d{4}-/.test(yr) ? sub(sub(root, 'data'), yr) : sub(root, 'data'), src = dtCopyPlan_().filter(function (x) { return x.key === p.key; })[0], id;
  if (st.kind === 'blank') { if (p.key !== 'config') throw new DtError('not_found', 'Not found'); var ss = SpreadsheetApp.create(name); id = ss.getId(); DriveApp.getFileById(id).moveTo(folder); }
  else { if (!src) throw new DtError('not_found', 'Not found'); id = DriveApp.getFileById(src.id).makeCopy(name, folder).getId(); }
  st.files[p.key] = id; dtProps_().setProperty('COPY_' + p.code, JSON.stringify(st));
  return { key: p.key };
}
/** Point the copy at its own files, empty what it may not have, and copy the script. */
function apiCopyFinish_(p, user) {
  dtCopyDt_(user); var st = dtCopyState_(p.code); if (!st) throw new DtError('not_found', 'Start the copy first');
  var need = st.kind === 'blank' ? ['config'] : dtCopyPlan_().map(function (x) { return x.key; }); if (need.some(function (k) { return !st.files[k]; })) throw new DtError('invalid', 'Some files are not copied yet');
  var ours = dtCopyPlan_().map(function (x) { return x.id; }); Object.keys(st.files).forEach(function (k) { if (ours.indexOf(st.files[k]) >= 0) throw new DtError('invalid', 'The copy points at this system'); });   // never our own files
  var cfg = SpreadsheetApp.openById(st.files.config), cleared = 0;
  if (st.kind !== 'blank') {
    var files = {}, dd = Config.dd(); need.forEach(function (k) { if (k !== 'config') files[k] = SpreadsheetApp.openById(st.files[k]); });
    var ft = cfg.getSheetByName('files'), t = dtReadTab_(ft), n = t.rows.length; t.rows.forEach(function (r) { var id = st.files[r.schema + '|' + (r.fiscal_year || '')]; if (r.schema === 'cfg') id = st.files.config; if (!id) throw new DtError('invalid', 'A file is missing: ' + r.schema + ' ' + r.fiscal_year); r.spreadsheet_id = id; });
    if (n) ft.getRange(2, 1, n, t.header.length).setValues(t.rows.map(function (r) { return t.header.map(function (h) { return r[h]; }); }));
    if (st.kind === 'setup') cleared = dtEmpty_(files, cfg, dd, { level: 'masters', noDocs: true, settings: { 'stores.daily_report': 'no' } });
    else cleared = dtCopyRecords_(files, cfg);
    dtSealedOut_(files, cfg, dd);
  }
  try { DriveApp.getFileById(st.files.config).setDescription(COPY_NOTE_ + st.kind); } catch (e) { /* only a note */ }
  var script = ''; try { var f = DriveApp.getFileById(ScriptApp.getScriptId()).makeCopy('DigiTrans App ' + p.code, DriveApp.getFolderById(st.folder)); script = f.getId(); } catch (e) { script = ''; }
  Tx.run('copy_system', user, function (tx) { tx.log('mdm.company', user.companyId, 'export', 'System copied: ' + p.code + ' (' + st.kind + ')'); });
  dtProps_().setProperty('COPY_' + p.code, '');
  return { code: p.code, kind: st.kind, cleared: cleared, script: script };
}
/** A copy with the records: sign-ins of today and pay worked with the sealed salaries stay here; the copy sends no e-mail by itself. */
function dtCopyRecords_(files, cfg) {
  var n = 0, hr = files['hr|'], clear = function (ss, t) { var sh = ss && ss.getSheetByName(t); if (sh && sh.getLastRow() > 1) { sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent(); n++; } };
  ['session', 'tx_log', 'job_state'].forEach(function (t) { clear(cfg, t); });
  ['salary_structure', 'payroll_run', 'payslip', 'offer'].forEach(function (t) { clear(hr, t); });
  var patch = function (sh, fn) { if (!sh || sh.getLastRow() < 2) return; var t = dtReadTab_(sh); t.rows.forEach(fn); sh.getRange(2, 1, t.rows.length, t.header.length).setValues(t.rows.map(function (r) { return t.header.map(function (h) { return r[h]; }); })); };
  patch(cfg.getSheetByName('settings'), function (r) { if (r.key === 'stores.daily_report' || r.key === 'reminders.enabled') r.value = 'no'; });
  patch(files['mdm|'].getSheetByName('company'), function (r) { r.documents_folder = ''; });
  return n;
}

/* ---------------------------------------------------------------- in the copy */
/** Run once, from the editor, in the COPY's script. It refuses in the system it was copied from. */
/** A new system in its own Google account: the owner runs it once from the editor, the script sitting in a folder DigiTrans › <code>
 *  with nothing in it yet. It makes the folders and an empty <code>_config, then setupAll builds the rest from the seeds. */
function startFresh() { try { return startFreshRun_.apply(this, arguments); } finally { dtFlushRenew_(); } }   // Drop 24.5: writes sent, then their marks renewed
function startFreshRun_() {
  var props = dtProps_(), me = DriveApp.getFileById(ScriptApp.getScriptId()), ps = me.getParents(), folder = ps.hasNext() ? ps.next() : null, up = folder ? folder.getParents() : null, code = folder ? folder.getName() : '';
  if (!folder || !up.hasNext() || up.next().getName() !== DT.ROOT_PATH[0]) throw new Error('startFresh needs this script in its own folder DigiTrans › <code>.');
  if (code === DT.CLIENT) throw new Error('startFresh is for a new system only, never the demo.');
  if (!/^[a-z][a-z0-9]{1,15}$/.test(code)) throw new Error('The folder name is the client code: small letters and digits, starting with a letter (2 to 16).');
  if (props.getProperty('CLIENT_CODE') || props.getProperty('CONFIG_ID')) throw new Error('This system was started already: run setupAll if it did not finish.');
  var sub = function (name) { var it = folder.getFoldersByName(name); return it.hasNext() ? it.next() : folder.createFolder(name); };
  var cfgIt = folder.getFoldersByName('config');
  if (cfgIt.hasNext() && dtFindSheetFile_(cfgIt.next(), code + '_config')) throw new Error('This folder holds a copy of a system already: run startCopy instead.');
  var cfgFolder = sub('config'); ['data', 'documents', 'backup'].forEach(sub);
  DriveApp.getFileById(SpreadsheetApp.create(code + '_config').getId()).moveTo(cfgFolder);
  ['CONFIG_ID', 'ROOT_ID', 'DOCS_FOLDER_ID', 'BACKUP_FOLDER_ID', 'DD_VERSION', 'SETUP_TABS', 'SETUP_DONE_AT', 'ENC_KEY', 'ALLOW_SCENARIOS', 'ALLOW_RESET', 'COPY_KIND'].forEach(function (k) { props.setProperty(k, ''); });
  props.setProperty('CLIENT_CODE', code); DT_CLIENT_ = null;
  return setupAll();
}

function startCopy() { try { return startCopyRun_.apply(this, arguments); } finally { dtFlushRenew_(); } }   // Drop 24.5: writes sent, then their marks renewed
function startCopyRun_() {
  var props = dtProps_(), me = DriveApp.getFileById(ScriptApp.getScriptId()), ps = me.getParents(), folder = ps.hasNext() ? ps.next() : null, up = folder ? folder.getParents() : null, code = folder ? folder.getName() : '';
  if (!folder || !up.hasNext() || up.next().getName() !== DT.ROOT_PATH[0] || code === DT.CLIENT) throw new Error('startCopy is for a copy only: this script must be in its own folder DigiTrans › <code>.');
  if (props.getProperty('CLIENT_CODE') === code) throw new Error('This copy was started already: run setupAll if it did not finish.');
  var cf = folder.getFoldersByName('config'), f = cf.hasNext() ? dtFindSheetFile_(cf.next(), code + '_config') : null; if (!f) throw new Error('There is no ' + code + '_config in the config folder.');
  var note = ''; try { note = String(f.getDescription() || ''); } catch (e) { note = ''; }
  ['CONFIG_ID', 'ROOT_ID', 'DOCS_FOLDER_ID', 'BACKUP_FOLDER_ID', 'DD_VERSION', 'SETUP_TABS', 'SETUP_DONE_AT', 'ENC_KEY', 'ALLOW_SCENARIOS', 'ALLOW_RESET'].forEach(function (k) { props.setProperty(k, ''); });   // a copy starts with scenarios and the reset off
  props.setProperty('CLIENT_CODE', code); props.setProperty('COPY_KIND', note.indexOf(COPY_NOTE_) === 0 ? note.slice(COPY_NOTE_.length) : ''); DT_CLIENT_ = null;
  return setupAll();
}
