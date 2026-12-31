// Jobs 10 (ported from the Purchase & Stores app's pass 10, Dec 2026): the nightly run started again the same day, and setupAll's cache.
// node tests/sim/jobs10.js runs the parts, each in a process of its own (the part is passed as JOBS10_PART, the older test as JOBS10_TEST:
// the simulator reads argv as extra source files).
//  night:<test>  runs an older test, then jobNightly the night after, and again 20 minutes later (a run started again by hand, or after a
//                step failed): the second run sends no notice and no e-mail the first did not (bill reminders, overdue customers, the
//                stores report, and every other step's notices), and posts nothing twice.
//  cache         setupAll drops the cached copies of the tables: a caption written to the sheet before setupAll (as an upgrade does)
//                is read at once after it, not up to six hours later.
'use strict';
const path = require('path');
const NIGHTS = (process.env.JOBS10_TESTS || 'drop61.js,drop1983.js,drop96.js,drop172.js,drop7.js').split(',');
const part = process.env.JOBS10_PART;
if (!part) {
  const { spawnSync } = require('child_process'); let bad = 0;
  NIGHTS.map(t => ['night', t]).concat([['cache', '']]).forEach(([k, t]) => {
    const r = spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { JOBS10_PART: k, JOBS10_TEST: t }), encoding: 'utf8', maxBuffer: 1 << 28 });
    String(r.stdout || '').split('\n').filter(l => /^(PASS|FAIL|INFO) j10 /.test(l)).forEach(l => console.log(l));
    if (r.status !== 0) { bad++; console.log('FAIL part ' + k + ' ' + t + ' (exit ' + r.status + ')' + (r.stderr ? '  ' + String(r.stderr).slice(-600) : '')); }
  });
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED');
  process.exit(bad ? 1 : 0);
}
let fails = 0;
const check = (ok, name, extra) => { console.log((ok ? 'PASS' : 'FAIL') + ' j10 ' + part + (process.env.JOBS10_TEST ? ' ' + process.env.JOBS10_TEST : '') + ' ' + name + (ok || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 1500))); if (!ok) fails++; };

if (part === 'night') {
  const T = process.env.JOBS10_TEST;
  process.on('beforeExit', () => {
    if (process.__j10) return; process.__j10 = true;
    const G = global.__G;
    const RealDate = Date; let shift = 0;
    class Fake extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + shift); } static now() { return RealDate.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
    global.Date = Fake;
    const fresh = () => { Object.keys(G.cache || {}).forEach(k => delete G.cache[k]); Store._memo = {}; if (Store._known) Store._known = {}; };
    const at = s => { shift = new RealDate(s + ':00+05:30').getTime() - RealDate.now(); fresh(); };
    const ymd = d => new RealDate(d.getTime() + 19800000).toISOString().slice(0, 10);
    global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };
    const night = ymd(new RealDate(RealDate.now() + 86400000));
    // turn on what sends things the night after: the weekly overdue-customers notice on that day, the stores report by e-mail
    const set = (k, v) => { const s = Store.find('cfg.settings', x => x.key === k); s.forEach(r => Store.apply('cfg.settings', [], [{ id: r.id, row: Object.assign({}, r, { value: v }) }])); };
    set('reminders.weekday', String(new RealDate(night + 'T12:00:00+05:30').getDay()));
    set('stores.daily_report', 'yes');
    const counts = () => { const n = t => Store.withArchive(() => Store.find(t, () => true).length);
      return { journals: n('fin.journal_entry'), stock: n('purchase.stock_ledger'), dues: n('fin.open_item'), approvals: n('wf.approval_request') }; };
    at(night + 'T01:00');
    // drop61 leaves a changed row in the edit log on purpose: the check reports it each time it reads that row, which on a Sunday is every run
    const notices = () => Store.all('wf.notification').filter(x => !/^Nightly check found \d+ problems?: Edit log: /.test(String(x.body)));
    const n0 = notices().length;
    jobNightly(); fresh();
    const n1 = notices().length, m1 = MailApp.sent.length, c1 = counts();
    const js = j => (Store.find('cfg.job_state', x => x.job === j)[0] || {}).last_result || '';
    console.log('INFO j10 night ' + T + ' first run: ' + (n1 - n0) + ' notices, ' + m1 + ' e-mails; reminders ' + js('reminders') + '; stores_report ' + js('stores_report'));
    at(night + 'T01:20');
    jobNightly(); fresh();
    const all = notices(), n2 = all.length, m2 = MailApp.sent.length, c2 = counts();
    check(n2 === n1, 'the nightly run started again the same day sends no notice twice', all.slice(n1).map(x => String(x.body).slice(0, 120)));
    check(m2 === m1, 'and no e-mail twice', MailApp.sent.slice(m1).map(x => x.to + ': ' + x.subject));
    check(JSON.stringify(c1) === JSON.stringify(c2), 'and posts nothing twice (journals, stock, dues, approvals)', [c1, c2]);
    // the next night it goes again
    if (n1 > n0 || m1) {
      at(ymd(new RealDate(new RealDate(night + 'T12:00:00+05:30').getTime() + 86400000)) + 'T01:00');
      set('reminders.weekday', String(new Date().getDay()));
      jobNightly(); fresh();
      const n3 = notices().length, m3 = MailApp.sent.length;
      check(n3 > n2 || m3 > m2 || !/payables|receivables/.test(js('reminders')) && !/sent [1-9]/.test(js('stores_report')), 'the night after, the reminders go again', [n2, n3, m2, m3, js('reminders'), js('stores_report')]);
    }
    console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
    process.exitCode = fails || process.exitCode ? 1 : 0;
  });
  require(path.join(__dirname, T));
}

if (part === 'cache') {
  require('./lib.js');
  const cfg = Config.configSS();
  const newCall = () => { Store._memo = {}; if (Store._known) Store._known = {}; if (Store._byId) Store._byId = {}; Config._dd = null; Config._files = null; };   // a new execution: only the script cache is left
  const cut = (tab, pick) => { const sh = cfg.getSheetByName(tab), h = sh.data[0], r = sh.data.findIndex((x, i) => i > 0 && pick(x, h)); return r > 0 ? sh.data.splice(r, 1)[0] : null; };
  // the state just after a deployment, before setupAll: the new code's caption, table and file are not in the config yet
  const cap = cut('ui_text', (x, h) => x[h.indexOf('key')] === 'app.award_early');
  const tab = cut('dd_table', (x, h) => x[h.indexOf('schema')] === 'cfg' && x[h.indexOf('table')] === 'dashboard_widget');
  const file = cut('files', (x, h) => x[h.indexOf('schema')] === 'rpt');
  check(!!cap && !!tab && !!file, 'a caption, a dictionary table and a file the deployment brings', [!!cap, !!tab, !!file]);
  dtProps_().setProperty('DD_VERSION', 'dd-0');   // the dictionary in the config is older than the code's
  Store.forget('cfg.ui_text'); Store.forget('cfg.files'); Cache_.drop('dd' + DT.DD_VERSION); Cache_.drop('files'); Store.renew();
  // people work on the new code before setupAll: the dictionary, the files list and the captions are read and kept in the script cache
  newCall();
  check(!Config.has('cfg.dashboard_widget') && !Config.files()['rpt|'] && !Store.all('cfg.ui_text').some(x => x.key === 'app.award_early'), 'before setupAll they are not there, and the old copies are cached');
  setupAll();
  check(cfg.getSheetByName('ui_text').data.some(x => x[cfg.getSheetByName('ui_text').data[0].indexOf('key')] === 'app.award_early'), 'setupAll writes the caption, the table and the file to the config');
  newCall();
  check(Config.has('cfg.dashboard_widget'), 'the next call reads the new dictionary at once (setupAll dropped the cached copy), not up to six hours later');
  newCall();
  check(!!Config.files()['rpt|'], 'and the new files list');
  newCall();
  check(Store.all('cfg.ui_text').some(x => x.key === 'app.award_early'), 'and the new captions');
  newCall();
  const ml = uiBundleFor_('ml', null);
  check(ml.text && ml.text['app.award_early'], 'and the captions sent to the page (their fingerprint is not kept from before)', ml.text && ml.text['app.award_early']);
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exitCode = fails ? 1 : 0;
}
