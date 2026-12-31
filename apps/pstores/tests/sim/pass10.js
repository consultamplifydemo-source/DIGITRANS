// Pass 10: the background jobs over a month's real data. pass6's month (request to pay) and pass7's stores are made on this code in their
// own processes (DT_DUMP, state.js) and taken up here; then jobDispatcher (every 15 minutes), jobHourly and jobNightly run, each twice in
// a row, the night after, across the month end (31 Dec → 1 Jan: vendor scores and ABC classes on the 1st) and across the year change
// (31 March → 1 April 2027: the new year's files, the financial year 2027-28, saves written in the new year's file), with the clock moved.
// Every step is recorded in cfg.job_state and none fails; a second run posts nothing again (journals, stock, dues, approvals, scores,
// files, backups, notices); archiving moves old sign-ins and saves once; backups are made once a day and dropped after backup.keep_days;
// the edit-log chain runs whole across the year files and the integrity check stays clean; no step reads a table the app leaves out.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const { check, signInAs, done, G } = require('./lib.js');
const state = require('./state.js');
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-pass10-'));
/** The clock at a day and time in India (YYYY-MM-DDTHH:MM). A day later the script's cache is long gone (6 hours at most). */
const at = s => { shift = new Real(s + ':00+05:30').getTime() - Real.now(); Object.keys(G.cache).forEach(k => delete G.cache[k]); state.fresh(); };
const ymd = d => new Real(d.getTime() + 19800000).toISOString().slice(0, 10);

// the tables a job reaches that the app leaves out
const touched = new Set(); { const lo = Store.leftOut; Store.leftOut = function (full) { const r = lo.apply(this, arguments); if (r) touched.add(full); return r; }; }

const NIGHT = ['recovery', 'year_files', 'gst_rates', 'backup', 'settings', 'period_end', 'itc_180', 'sourcing', 'documents', 'lab', 'scoring', 'job_work', 'batches', 'count_abc', 'stores_report', 'quick', 'reminders', 'integrity', 'archive'];
const HOUR = ['day_end_count', 'approval_reminders'], DISP = ['recovery', 'doc_read', 'vendor_portal', 'quick'];
function runAll(tag) {
  const t0 = Date.now(); touched.clear();
  jobDispatcher(); state.fresh(); jobHourly(); state.fresh(); jobNightly(); state.fresh();
  const js = Store.all('cfg.job_state'), by = {}; js.forEach(j => { by[j.job] = j; });
  const want = NIGHT.concat(HOUR, DISP), notRun = want.filter(j => !by[j] || new Date(by[j].last_run_at).getTime() < t0 - 1000);
  const failed = js.filter(j => new Date(j.last_run_at).getTime() >= t0 - 1000 && !/^ok/.test(j.last_result)).map(j => j.job + ': ' + j.last_result);
  check(tag + ': every step of the three jobs ran and is recorded in cfg.job_state, none failed', notRun.length === 0 && failed.length === 0, { notRun, failed });
  check(tag + ': no step reached a table the app leaves out', touched.size === 0, [...touched]);
  return by;
}
const backupFolder = () => G.props.BACKUP_FOLDER_ID;
const backups = () => Object.values(G.files).filter(f => f.parent === backupFolder() && !f.trashed);
function counts() {
  const n = t => Store.withArchive(() => Store.find(t, () => true).length);
  return { journals: n('fin.journal_entry'), lines: n('fin.journal_line'), stock: n('purchase.stock_ledger'), dues: n('fin.open_item'), allocations: n('fin.allocation'),
    approvals: n('wf.approval_request'), scores: n('purchase.vendor_score'), years: n('mdm.fiscal_year'), files: Store.all('cfg.files').length,
    lots: n('purchase.stock_lot'), requests: n('purchase.purchase_request'), notices: n('wf.notification'), backups: backups().length };
}
const same = (a, b, keys) => keys.filter(k => a[k] !== b[k]).map(k => k + ' ' + a[k] + ' → ' + b[k]);
const POSTS = ['journals', 'lines', 'stock', 'dues', 'allocations', 'approvals', 'scores', 'years', 'files', 'lots', 'requests', 'backups'];

function dtToken() {
  const u = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0], salt = dtRandomToken_();
  Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('864213', salt), pin_salt: salt, must_change_secret: false, failed_attempts: 0, locked_until: '' }) }]);
  state.fresh();
  return signInAs('digitrans.admin', '864213', '864213');
}

for (const set of ['pass6', 'pass7']) {
  const file = path.join(TMP, set + '.json');
  const r = spawnSync(process.execPath, [path.join(__dirname, set + '.js')], { cwd: path.join(__dirname, '../..'), encoding: 'utf8', maxBuffer: 64 << 20, env: Object.assign({}, process.env, { DT_DUMP: file, DT_UPGRADE_FROM: '' }) });
  check(set + ' made its data on this code', r.status === 0 && fs.existsSync(file), (r.stdout || '').split('\n').filter(l => /^FAIL/.test(l)).concat([(r.stderr || '').slice(-300)]));
  if (!fs.existsSync(file)) continue;
  shift = 0; state.restore(G, file); state.fresh();
  const day0 = ymd(new Date()), y = Number(day0.slice(0, 4)), m = Number(day0.slice(5, 7));
  const co = Store.all('mdm.company')[0];

  // ---- the night after, twice in a row
  const night1 = ymd(new Real(Real.now() + 86400000));
  at(night1 + 'T01:00');
  const c0 = counts();
  runAll(set + ' night 1');
  const c1 = counts();
  check(set + ' night 1: today\'s backup copies every file once', c1.backups - c0.backups === new Set([Config.configSS().getId()].concat(Object.values(Config.files()))).size, [c0.backups, c1.backups, Object.values(Config.files()).length]);
  at(ymd(new Date()) + 'T01:20');
  runAll(set + ' night 1 again');
  const c2 = counts();
  check(set + ' night 1 again: nothing posted or made twice (journals, stock, dues, approvals, scores, files, backups)', same(c1, c2, POSTS).length === 0, same(c1, c2, POSTS));
  check(set + ' night 1 again: no notice sent twice (the morning reminders go once a day)', c2.notices === c1.notices, [c1.notices, c2.notices, Store.all('wf.notification').slice(-3).map(x => x.message || x.text || x.body)]);

  // ---- the month end: the last night of the month and the 1st (vendor scores of the month, ABC classes)
  const last = new Real(Date.UTC(y, m, 0)).toISOString().slice(0, 10), first = new Real(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  at(last + 'T01:00'); runAll(set + ' ' + last);
  at(first + 'T01:00'); const s1 = runAll(set + ' ' + first);
  const c3 = counts();
  const before = night1.slice(8) === '01' ? c0 : c2;   // run on the last day of a month, the night after was already the 1st and made the scores
  check(set + ' ' + first + ': the vendor scores of the month are worked out on the 1st', c3.scores > before.scores || /ok: 0/.test(s1.scoring.last_result) && !Store.all('purchase.supplier_bill').length, [before.scores, c3.scores, s1.scoring.last_result]);
  check(set + ' ' + first + ': the ABC classes are worked out on the 1st', /ABC/.test(s1.count_abc.last_result), s1.count_abc.last_result);
  at(first + 'T01:30'); runAll(set + ' ' + first + ' again');
  const c4 = counts();
  check(set + ' ' + first + ' again: nothing posted or scored twice', same(c3, c4, POSTS).length === 0, same(c3, c4, POSTS));

  // ---- the year change: 31 March and 1 April
  const fyEnd = (m >= 4 ? y + 1 : y) + '-03-31', fyNew = (m >= 4 ? y + 1 : y) + '-04-01', label = fyNew.slice(0, 4) + '-' + String(Number(fyNew.slice(2, 4)) + 1).padStart(2, '0');
  at((m >= 4 ? y + 1 : y) + '-03-01T01:00'); runAll(set + ' 1 March');
  check(set + ' 1 March: the financial year ' + label + ' is made a month before it starts, once', Store.find('mdm.fiscal_year', f => f.name === label && f.company_id === co.id).length === 1, Store.all('mdm.fiscal_year').map(f => f.name));
  at(fyEnd + 'T01:00'); runAll(set + ' ' + fyEnd);
  const c5 = counts();
  at(fyNew + 'T01:00'); const n1 = runAll(set + ' ' + fyNew);
  const c6 = counts(), split = [...new Set(Object.values(Config.dd().tables).filter(t => t.split === 'fy').map(t => t.schema))];
  const fyFiles = Store.all('cfg.files').filter(f => f.fiscal_year === label);
  check(set + ' ' + fyNew + ': the new year\'s files are made for every schema with year tables (' + split.join(', ') + '), each listed once', split.every(s => fyFiles.filter(f => f.schema === s).length === 1) && fyFiles.length === split.length, fyFiles.map(f => f.schema));
  check(set + ' ' + fyNew + ': each with every year tab, under data › ' + label, fyFiles.every(f => { const ss = G.files[f.spreadsheet_id].ss; return Object.values(Config.dd().tables).filter(t => t.split === 'fy' && t.schema === f.schema).every(t => !!ss.getSheetByName(t.table)); })
    && fyFiles.every(f => (G.folders[G.files[f.spreadsheet_id].parent] || {}).name === label), fyFiles.map(f => G.files[f.spreadsheet_id].name));
  check(set + ' ' + fyNew + ': and no ABC classes on 1 April', /not today/.test(n1.count_abc.last_result), n1.count_abc.last_result);
  at(fyNew + 'T01:40'); runAll(set + ' ' + fyNew + ' again');
  const c7 = counts();
  check(set + ' ' + fyNew + ' again: no file, year or posting made twice', same(c6, c7, POSTS).length === 0, same(c6, c7, POSTS));
  // a save on 1 April goes to the new year's file; last year's rows still read
  at(fyNew + 'T10:00');
  const dt = dtToken();
  const item = Store.find('mdm.item', i => i.status === 'active' && i.kind !== 'service' && i.tracking !== 'serial' && !/batch/.test(i.tracking || ''))[0], loc = dtDefaultLoc_(Jobs.sysUser());
  const stockBefore = Store.all('purchase.stock_ledger').length;
  const adj = api('adjust.save', { note: 'Found on 1 April', lines: [{ item_id: item.id, location_id: loc, direction: 'in', qty: 1, reason: 'found', unit_cost: 10 }] }, dt);
  const adjRow = adj.ok && Store.find('purchase.inventory_adjustment', x => x.note === 'Found on 1 April')[0];
  if (adjRow && adjRow.status !== 'posted') { const { approvePending } = require('./poapprove.js'); approvePending(adjRow.id); }
  state.fresh();
  const newFile = G.files[fyFiles.find(f => f.schema === 'purchase').spreadsheet_id].ss.getSheetByName('stock_ledger');
  check(set + ' ' + fyNew + ': goods found that day are written in the ' + label + ' file, and last year\'s stock ledger still reads with them', adj.ok && newFile.getLastRow() >= 2 && Store.all('purchase.stock_ledger').length === stockBefore + 1, [adj.errors, newFile.getLastRow(), stockBefore, Store.all('purchase.stock_ledger').length]);
  const aud = Store.all('wf.audit_log', true);
  check(set + ' ' + fyNew + ': the edit log goes on in the new year\'s file and its chain is whole across both years', G.files[fyFiles.find(f => f.schema === 'wf').spreadsheet_id].ss.getSheetByName('audit_log').getLastRow() >= 2 && dtAuditChain_(true).valid, dtAuditChain_(true));
  const ic = dtIntegrityCheck_(Jobs.sysUser(), true);
  check(set + ' ' + fyNew + ': the integrity check is clean (journals, dues, stock and the whole edit-log chain)', ic.issues === 0, ic);
  // archiving: sign-ins and saves older than 30 days moved once
  const arch = Store.all('cfg.files').filter(f => f.fiscal_year === 'archive');
  const sessLive = Store.all('cfg.session').filter(s => (Date.now() - new Date(s.last_seen_at || s.created_at)) / 86400000 > 40).length;
  check(set + ': archiving moved the old sign-ins and saves to the archive file, and none older than its 30 days is left live', arch.some(f => f.schema === 'cfg') && sessLive === 0, [arch.map(f => f.schema), sessLive]);
  { state.fresh(); const live = Store.all('cfg.session').length; state.fresh(); const all = Store.withArchive(() => Store.find('cfg.session', () => true).length); check(set + ': and they still read with Store.withArchive', all > live, [live, all, Archive.find ? Archive.find('cfg.session', () => true).length : '']); }
  // backups: kept backup.keep_days, the older ones in the bin
  const keep = Number(Config.setting(co.id, 'backup.keep_days', '14')), stamps = backups().map(f => (/ (\d{4}-\d\d-\d\d)$/.exec(f.name) || [])[1]).filter(Boolean);
  check(set + ': backups older than ' + keep + ' days are in the bin, today\'s are there', stamps.every(s => (new Date(fyNew + 'T10:00:00+05:30') - new Date(s + 'T00:00:00+05:30')) / 86400000 <= keep) && stamps.includes(fyNew), [...new Set(stamps)]);
}
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { }
done();
