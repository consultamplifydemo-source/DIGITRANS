// HR app: install, seeds and jobs (Task 4). setupAll on an empty simulator builds only the kept tables, seeds only kept tables
// with the HR set-up (SA_SETTINGS_, SA_GROUPS_, SA_LEDGERS_, SA_SERIES_, SA_APPROVALS_, SA_REASONS_, SA_TEMPLATES_ and the HR
// lists in Seed.gs, every value copied from the full system's seed steps), and a second run changes nothing; the 11 modules are
// on; every key the kept code reads (ledger settings, settings, number series) is seeded, and every seeded setting is read; the
// two jobs (15-minute and nightly; no hourly approval reminders: RH3) run with every step ok and only HR's steps; with only an HR Manager, an Owner and an Accounts Manager a month's
// payroll goes from calculated to dues paid, an expense claim is approved and repaid by bank, a loan is paid out and its first
// instalment recovered in the run, a statutory filing is recorded, and every journal balances on seeded ledgers; startFresh
// makes a new system in DigiTrans › acme (and refuses DigiTrans › hr); healthCheck finds every setting, ledger and series.
const fs = require('fs'), path = require('path');
const { check, signInAs, done, G } = require('./lib.js');
const dd = require('./dictionary.json');
const rowsOf = k => { const [h, ...r] = dd[k]; return r.map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
const snap = () => JSON.stringify(Object.keys(G.files).sort().map(id => [G.files[id].name, (G.files[id].ss ? G.files[id].ss.sheets : []).map(s => [s.name, s.data])]));
const reset = () => { Object.keys(G.cache).forEach(k => delete G.cache[k]); Object.assign(Config, { _ss: {}, _dd: null, _files: null }); Store._memo = {}; Store._known = {}; if (Store._tails) Store._tails = {}; DT_CLIENT_ = null; Store.scope(null); };
const has = (name) => { try { return eval('typeof ' + name) !== 'undefined'; } catch (e) { return false; } };
const ok = (x, w) => { if (!x.ok) throw new Error(w + ' ' + JSON.stringify(x).slice(0, 600)); return x.data; };
// RH2: money paid out of a bank account gives no note (no bank-limit check: HR records no money coming in); okn keeps every note
const NOTES = [], okn = (x, w) => { (x.notes || []).forEach(n => NOTES.push(w + ': ' + n)); return ok(x, w); };

// ---- setupAll again: nothing written
reset();
const before = snap(), nFiles = Object.keys(G.files).length;
let log = setupAll();
check('setupAll again: an empty log', Array.isArray(log) && log.length === 0, log);
check('setupAll again: no row, no tab, no file', snap() === before && Object.keys(G.files).length === nFiles);

// ---- every kept table has its tab, headers in dictionary order; nothing else
const tables = rowsOf('dd_table'), cols = rowsOf('dd_column');
const keptFull = new Set(tables.map(t => t.schema + '.' + t.table));
const bad = [];
tables.forEach(t => {
  const full = t.schema + '.' + t.table, want = cols.filter(c => c.schema === t.schema && c.table === t.table).sort((a, b) => a.pos - b.pos).map(c => c.column);
  let sh = null; try { sh = Config.ssFor(full).getSheetByName(t.table); } catch (e) { }
  const have = sh ? sh.data[0] || [] : null;
  if (!have || have.join('|') !== want.join('|')) bad.push(full);
});
check('every kept table (' + tables.length + ') has its tab with the dictionary\'s headers in order', bad.length === 0, bad);
const keptNames = new Set(tables.map(t => t.table).concat(['files']));
const extra = [];
const dataIds = Object.values(Config.files()).filter(id => !/_config$/.test(G.files[id].name));
dataIds.forEach(id => G.files[id].ss.sheets.forEach(s => { if (!keptNames.has(s.name)) extra.push(G.files[id].name + '.' + s.name); }));
check('no data file has a tab of a left-out table', extra.length === 0, extra);
check('no file of a schema that is not kept', dataIds.every(id => { const m = /^hr_([a-z]+)/.exec(G.files[id].name); return !m || tables.some(t => t.schema === m[1]); }), Object.values(Config.files()).map(id => G.files[id].name));

// ---- modules: the 11 of Task 1, all on
const want = 'CORE C1 C2 C5 C7 C8 C12 PRF TRN WFP FBK'.split(' ').sort();
const sw = Store.all('cfg.module_switch');
check('the modules seeded are the 11 of the app', JSON.stringify(sw.map(s => s.module_code).sort()) === JSON.stringify(want), sw.map(s => s.module_code));
check('every module is on (PRF, TRN, WFP, FBK too)', sw.length === 11 && sw.every(s => dtBool_(s.is_on)), sw.filter(s => !dtBool_(s.is_on)).map(s => s.module_code));

// ---- the seeds are the declarative HR set-up, and nothing more
const LISTS = ['SA_SETTINGS_', 'SA_GROUPS_', 'SA_LEDGERS_', 'SA_SERIES_', 'SA_APPROVALS_', 'SA_REASONS_', 'SA_TEMPLATES_', 'SA_WORK_RULES_', 'SA_SHIFTS_', 'SA_LEAVE_TYPES_', 'SA_COMPONENTS_', 'SA_RATES_', 'SA_ONBOARDING_'];
check('Seed.gs declares ' + LISTS.join(', '), LISTS.every(has), LISTS.filter(x => !has(x)));
check('DT_MIGRATIONS is empty', Object.keys(DT_MIGRATIONS).length === 0, DT_MIGRATIONS);
const setKeys = Store.all('cfg.settings').map(x => x.key);
const lists = LISTS.every(has);
const same = (a, b) => JSON.stringify(a.slice().sort()) === JSON.stringify(b.slice().sort());
if (lists) {
  const wantKeys = SA_SETTINGS_.map(s => s[0]).concat(SA_LEDGERS_.filter(l => l[4]).map(l => l[4][0]));
  check('the settings seeded are exactly SA_SETTINGS_ and the ledger settings (' + wantKeys.length + ')', same(setKeys, wantKeys), setKeys.filter(k => wantKeys.indexOf(k) < 0).concat(wantKeys.filter(k => setKeys.indexOf(k) < 0).map(k => 'missing ' + k)));
  const sv = {}; Store.all('cfg.settings').forEach(s => { sv[s.key] = s; });
  const wrong = SA_SETTINGS_.filter(s => !sv[s[0]] || String(sv[s[0]].value) !== s[1] || sv[s[0]].module !== s[2]).map(s => s[0]);
  check('each setting has its value and module', wrong.length === 0, wrong);
  check('the ledger groups seeded are exactly SA_GROUPS_ (' + SA_GROUPS_.length + ')', same(Store.all('mdm.ledger_group').map(g => g.name), SA_GROUPS_.map(g => g[0])), Store.all('mdm.ledger_group').map(g => g.name));
  check('the ledgers seeded are exactly SA_LEDGERS_ (' + SA_LEDGERS_.length + ')', same(Store.all('mdm.ledger').map(l => String(l.code)), SA_LEDGERS_.map(l => l[0])), Store.all('mdm.ledger').map(l => String(l.code)));
  const gname = {}; Store.all('mdm.ledger_group').forEach(g => { gname[g.id] = g.name; });
  const off = SA_LEDGERS_.filter(l => { const x = Store.find('mdm.ledger', y => String(y.code) === l[0])[0]; return !x || x.name !== l[1] || gname[x.ledger_group_id] !== l[2] || x.ledger_type !== l[3] || dtBool_(x.allow_manual_posting) !== !!l[5] || String(x.sch3_line || '') !== (l[6] || ''); }).map(l => l[0]);
  check('every ledger has its name, group, type, vouchers allowed and Schedule III line', off.length === 0, off);
  const ledSet = SA_LEDGERS_.filter(l => l[4]).filter(l => { const s = Store.find('cfg.settings', x => x.key === l[4][0])[0], x = Store.find('mdm.ledger', y => String(y.code) === l[0])[0]; return !s || !x || s.value !== x.id || s.module !== l[4][1]; }).map(l => l[0]);
  check('every ledger setting names its ledger', ledSet.length === 0, ledSet);
  check('the number series seeded are exactly SA_SERIES_ (' + SA_SERIES_.length + ')', same(Store.all('mdm.number_series').map(n => n.document_type + ' ' + n.pattern), SA_SERIES_.map(n => n[0] + ' ' + n[1])), Store.all('mdm.number_series').map(n => n.document_type + ' ' + n.pattern));
  check('the approval types seeded are exactly SA_APPROVALS_ (' + SA_APPROVALS_.length + ': HR raises no approval request of its own)', same(Store.all('mdm.transaction_type').map(t => t.code), SA_APPROVALS_.map(a => a.type.code)) && Store.all('mdm.authority_rule').length === 0);
  check('the reasons seeded are exactly SA_REASONS_ (' + SA_REASONS_.length + ')', same(Store.all('mdm.reason_code').map(r => r.kind + ':' + r.code + ':' + r.label), SA_REASONS_.map(r => r[0] + ':' + r[1] + ':' + r[2])));
  check('the message templates seeded are exactly SA_TEMPLATES_ (' + SA_TEMPLATES_.length + ')', same(Store.all('mdm.message_template').map(r => r.code + ':' + r.audience + ':' + r.body.length), SA_TEMPLATES_.map(r => r[0] + ':' + r[2] + ':' + r[3].length)));
  check('the experience letter names awards ({{RECOGNITION}}, Drop 20.7)', /\{\{RECOGNITION\}\}/.test(Store.find('mdm.message_template', t => t.code === 'EXPERIENCE_LETTER')[0].body));
  const wr = Store.all('mdm.work_rule'), sh = Store.all('mdm.shift');
  check('work rules GEN and FAC and shifts GEN, A, B, C', same(wr.map(r => r.code), SA_WORK_RULES_.map(r => r.code)) && same(sh.map(s => s.code), SA_SHIFTS_.map(s => s[0])));
  const fac = wr.find(r => r.code === 'FAC'), gen = wr.find(r => r.code === 'GEN');
  check('the factory rule: 9 h, OT 2×, 75 h a quarter, countersign above 4 h, calendar days; its shift A; the office rule 50 h and shift GEN', fac && Number(fac.daily_hours) === 9 && Number(fac.ot_rate_multiplier) === 2 && Number(fac.ot_quarterly_cap_hours) === 75 && Number(fac.ot_countersign_above_hours) === 4 && fac.pay_days_basis === 'calendar'
    && (Store.get('mdm.shift', fac.default_shift_id) || {}).code === 'A' && Number(gen.ot_quarterly_cap_hours) === 50 && (Store.get('mdm.shift', gen.default_shift_id) || {}).code === 'GEN' && dtBool_(sh.find(s => s.code === 'C').crosses_midnight), [fac, gen]);
  check('the leave types (' + SA_LEAVE_TYPES_.length + '): CL 12 a year, EL 1 per 20 days after 180, LOP unpaid', same(Store.all('mdm.leave_type').map(t => t.code), SA_LEAVE_TYPES_.map(t => t.code))
    && Number(Store.find('mdm.leave_type', t => t.code === 'CL')[0].days_per_year) === 12 && Number(Store.find('mdm.leave_type', t => t.code === 'EL')[0].work_days_per_day) === 20 && !dtBool_(Store.find('mdm.leave_type', t => t.code === 'LOP')[0].paid));
  check('the salary components (' + SA_COMPONENTS_.length + ')', same(Store.all('mdm.salary_component').map(c => c.code), SA_COMPONENTS_.map(c => c[0])));
  check('the statutory rates (' + SA_RATES_.length + ': Drop 8.3\'s 29 and Drop 12.5\'s 16 older slabs)', Store.all('mdm.statutory_rate').length === SA_RATES_.length && SA_RATES_.length === 45, Store.all('mdm.statutory_rate').length);
  check('the onboarding list (' + SA_ONBOARDING_.length + ')', Store.all('mdm.onboarding_item').length === SA_ONBOARDING_.length);
}
check('cash and bank accounts on ledgers 1200 and 1210, the bank printed on bills', Store.all('mdm.bank_account').length === 2 && Store.all('mdm.bank_account').some(b => b.account_kind === 'cash' && String((Store.get('mdm.ledger', b.ledger_id) || {}).code) === '1200') && Store.all('mdm.bank_account').some(b => b.account_kind === 'current' && dtBool_(b.is_default_receipt) && String((Store.get('mdm.ledger', b.ledger_id) || {}).code) === '1210'));
check('a designation for each job role, off like its role', Store.all('mdm.role').filter(r => r.kind === 'job').every(r => Store.find('mdm.designation', d => d.default_role_id === r.id && /^JR-/.test(d.code)).length === 1));

// every key the kept code reads is seeded (or listed here with why not); every setting seeded is read
const SRC = path.join(__dirname, '../../src');
const code = fs.readdirSync(SRC).filter(f => /\.gs$/.test(f) && !/^(Seed|Admin|Util|Dictionary|Countries|Help\w*|Glossary\w*)\.gs$/.test(f)).map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
const NOT_SEEDED = {   // read with a default, and the full system seeds them nowhere either
  'rec.signatory_name': 'blank until HR fills it (Drop 8.4 lists it empty, so step 27 skips it)', 'rec.signatory_title': 'as rec.signatory_name', 'rec.app_url': 'blank = the deployment\'s own address',
  'brand.tab_title': 'the Company page writes it (Drop 23.10)', 'brand.tab_icon': 'as brand.tab_title', 'brand.primary': 'the Company page\'s colours', 'brand.accent': 'as brand.primary'
};
const readKeys = new Set();
let m; const RX = [/(?:dtSetting_|Config\.setting|dtTabSetting_|dtEclNum_|dtPayNum_|dtExitNum_|Ledger\.setting|dtPayLedger_)\([^,()]+,\s*'([a-z0-9_]+\.[a-z0-9_]+)'/g, /'(ledger\.[a-z0-9_]+)'/g];
RX.forEach(rx => { while ((m = rx.exec(code))) readKeys.add(m[1]); });
// keys built at run time, enumerated: the attendance routes (dtAttRoute_ in Attendance.gs) and the review settings (dtRvSet_ in People.gs: 'review.' + k)
const RT = /'(att\.route_[a-z_]+)'/g; while ((m = RT.exec(code))) readKeys.add(m[1]);
const RV = /dtRvSet_\([^,()]+,\s*'([a-z_]+)'/g, rv = []; while ((m = RV.exec(code))) { rv.push(m[1]); readKeys.add('review.' + m[1]); }
check('the computed keys are found: three attendance routes, five review settings', ['att.route_regularisation', 'att.route_short_permission', 'att.route_wfh'].every(k => readKeys.has(k)) && same([...new Set(rv)], ['bands', 'increment', 'method', 'second_level', 'self']), [...readKeys].filter(k => /^(att\.route|review)/.test(k)));
const unseeded = [...readKeys].filter(k => setKeys.indexOf(k) < 0 && !NOT_SEEDED[k]);
check('every setting the code reads by name is seeded (' + readKeys.size + ' keys)', unseeded.length === 0, unseeded);
// every ledger code the kept code looks up by a literal (CLAIM_KINDS_ and any 'NNNN' compared with a ledger code) is seeded
const codes = new Set(); const CK = /var CLAIM_KINDS_ = \{([^}]*)\}/.exec(code); (CK ? CK[1].match(/'(\d{4})'/g) || [] : []).forEach(x => codes.add(x.slice(1, 5)));
const LC = /(?:\.code\)?\s*===\s*|CLAIM_KINDS_\[[^\]]*\]\s*\|\|\s*|(?:led|ledger)\[)'(\d{4})'/g;   // a ledger's code compared, the claim kinds' fallback, a ledger looked up by code while ((m = LC.exec(code))) codes.add(m[1]);
const ledCodes = lists ? SA_LEDGERS_.map(l => l[0]) : [];
check('every ledger code the code names is seeded (' + [...codes].sort().join(', ') + ')', codes.size >= 5 && [...codes].every(c => ledCodes.indexOf(c) >= 0), [...codes].filter(c => ledCodes.indexOf(c) < 0));
const series = new Set(); const SX = /Numbers\.next\([^,]+,[^,]+,\s*'([a-z_]+)'/g; while ((m = SX.exec(code))) series.add(m[1]);
const docTypes = Store.all('mdm.number_series').map(n => n.document_type);
check('every number series the code takes is seeded (' + [...series].join(', ') + ')', [...series].every(s => docTypes.indexOf(s) >= 0), [...series].filter(s => docTypes.indexOf(s) < 0));
const unread = setKeys.filter(k => { const tail = k.slice(k.indexOf('.') + 1); return code.indexOf("'" + k + "'") < 0 && code.indexOf('"' + k + '"') < 0 && code.indexOf("'" + tail + "'") < 0 && code.indexOf("'." + tail + "'") < 0; });
check('every setting seeded is read by the app\'s code', unread.length === 0, unread);
const ASIS = ['export.under_lut', 'hr.employee_code_pattern', 'hr.profile_on_first_sign_in'];   // the Company page's LUT choice; the two HR keys are shown under their key, as in the full system
const offPage = setKeys.filter(k => !SETTING_SPEC[k] && !SETTING_HIDDEN_.test(k) && ASIS.indexOf(k) < 0);
check('every setting seeded is on the Settings page or hidden (or shown under its key as in the full system)', offPage.length === 0, offPage);
const otherDept = setKeys.filter(k => !/^(backup|approvals|home|hr|att|leave|rec|exit|pay|claim|review|bank|export|ledger|text)\./.test(k));   // text.capitals: every installation's (22 Dec 2026)
check('no setting of a department or module this app leaves out', otherDept.length === 0, otherDept);
check('every approval type\'s table is kept', Store.all('mdm.transaction_type').every(t => keptFull.has(t.source_table)));

// ---- the DigiTrans account
let r = api('auth.signIn', { login: 'digitrans.admin', secret: '246810' });
check('digitrans.admin signs in with PIN 246810 and must change it', r.ok && r.data.mustChange === true, r);
const tok = signInAs('digitrans.admin', '246810', '519730');
const me = api('me', {}, tok);
check('the DigiTrans account opens its home', me.ok && me.data.tiles.length > 5, me);
['pay.setup', 'att.setup', 'leave.types', 'rec.home', 'exit.home', 'stat.home', 'expclaims.list', 'rv.home', 'tr.home', 'wf.home', 'fb.home', 'banks.list'].forEach(a => { const x = api(a, {}, tok); check('the ' + a + ' screen opens', x.ok, x); });

// ---- call 3: only an HR Manager, an Owner and an Accounts Manager (never the Super admin) run a month
const user = (login, name, roles, p) => { const u = ok(api('users.save', { name, login, roles }, tok), 'u ' + login); return signInAs(login, u.tempPin, p); };
const hr = user('hema@demo.in', 'Hema HR', ['HR_MGR'], '482731'), owner = user('omana@demo.in', 'Omana Owner', ['OWNER'], '371902'), acc = user('arun@demo.in', 'Arun Accounts', ['ACC_MGR'], '593184');
const clockWas = DT_NOW_, at = (ymd, hm) => new Date(ymd + 'T' + (hm || '10:00') + ':00+05:30'), clock = (ymd, hm) => { DT_NOW_ = () => at(ymd, hm); };
const cr = c => { const l = Store.find('mdm.ledger', x => String(x.code) === c)[0]; return l ? Math.round(Store.all('fin.journal_line').filter(x => x.ledger_id === l.id && !x.deleted_at).reduce((a, x) => a + Number(x.credit || 0), 0) * 100) / 100 : NaN; };
const bal = c => { const l = Store.find('mdm.ledger', x => String(x.code) === c)[0]; return l ? Math.round(Store.all('fin.journal_line').filter(x => x.ledger_id === l.id && !x.deleted_at).reduce((a, x) => a + Number(x.debit || 0) - Number(x.credit || 0), 0) * 100) / 100 : NaN; };
let flow = null, F = {};
try {
  clock('2026-09-01');
  const D = ok(api('designations.save', { title: 'Office Assistant', dept: 'D1', level: 'L4', grade: 4 }, hr), 'des').rows.find(x => x.title === 'Office Assistant' && !/^JR-/.test(x.code)).id;
  const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'site').rows.find(s => s.name === 'Head office').id;
  const P = ok(api('positions.save', { designationId: D, headcount: 2, siteId: ho }, owner), 'pos').saved.id;
  const res = ok(api('employees.save', { type: 'permanent', joined: '2026-04-01', giveAccess: true, first: 'Anu', positionId: P, phone: '9847300004', uan: '100900800701', esic: '3100200301', bank: '50100200301', ifsc: 'HDFC0001234', att: { mode: 'not_tracked' } }, hr), 'employee');
  const anu = signInAs(res.secrets.login, res.secrets.pin, '617283'), E = res.employee;
  let s = ok(api('pay.salarySave', { employeeId: E.id, from: '2026-04-01', components: { BASIC: 10000, DA: 2000, HRA: 4000, CONV: 1600 }, reason: 'joining', regime: 'new' }, hr), 'salary').salaries[0];
  ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, owner), 'salary approved');
  // a salary advance in September: asked by Anu, decided by HR and the Owner (no line manager above her), paid out by Accounts
  clock('2026-09-15');
  ok(api('loan.ask', { kind: 'salary_advance', purpose: 'Onam festival', amount: 3000, instalments: 3 }, anu), 'loan ask');
  let a = Store.find('hr.employee_account', x => x.employee_id === E.id)[0];
  ok(api('loan.decide', { id: a.id, version: a.version, decision: 'approve' }, hr), 'loan hr');
  a = Store.get('hr.employee_account', a.id);
  const ownerId = Store.find('mdm.user', u => u.login === 'omana@demo.in')[0].id;
  F.topStage = a.status === 'pending' && String(a.approver_ids).split(',').includes(ownerId);   // pay.loan_route line_hr_top: no line manager, HR, then the top
  ok(api('loan.decide', { id: a.id, version: a.version, decision: 'approve' }, owner), 'loan top'); a = Store.get('hr.employee_account', a.id);
  const bank = ok(api('pay.banks', {}, acc), 'banks')[0];
  clock('2026-09-21');
  okn(api('loan.pay', { id: a.id, version: a.version, bankId: bank.id, date: '2026-09-21', ref: 'NEFT-778' }, acc), 'loan paid out');
  F.loan = Store.get('hr.employee_account', a.id);
  // October payroll: HR calculates, Accounts approves, HR releases, Accounts posts, pays the salaries and the PF dues
  clock('2026-11-05');
  let run = ok(api('pay.calc', { period: '2026-10' }, hr), 'calc');
  const rid = run.run.id, v = () => Store.get('hr.payroll_run', rid).version;
  ok(api('pay.approve', { id: rid, version: v() }, acc), 'approve'); ok(api('pay.authorise', { id: rid, version: v() }, hr), 'authorise'); ok(api('pay.post', { id: rid, version: v() }, acc), 'post');
  okn(api('pay.markPaid', { id: rid, version: v(), bankId: bank.id, date: '2026-11-06', ref: 'BULK-1106' }, acc), 'paid');
  run = okn(api('pay.payDues', { id: rid, version: v(), kind: 'pf', bankId: bank.id, date: '2026-11-14', ref: 'ECR-OCT' }, acc), 'pf dues');
  ['esi', 'pt'].forEach(k => { run = okn(api('pay.payDues', { id: rid, version: v(), kind: k, bankId: bank.id, date: '2026-11-14', ref: k.toUpperCase() + '-OCT' }, acc), k + ' dues'); });
  F.run = Store.get('hr.payroll_run', rid); F.dues = run.dues;
  F.slip = ok(api('pay.slip', { runId: rid, employeeId: E.id, id: (Store.find('hr.payslip', x => x.payroll_run_id === rid)[0] || {}).id }, hr), 'slip');
  ok(api('stat.fileSave', { period: '2026-10', kind: 'pf_ecr', filedOn: '2026-11-14', reference: 'TRRN-2611001', amount: 1 }, acc), 'filing');
  F.filing = Store.all('hr.statutory_filing');
  // an expense claim: Anu claims, Accounts approves and repays by bank
  DT_NOW_ = clockWas;
  const day = n => dtYmd_(new Date(Date.now() + n * 86400000));
  let c = ok(api('expclaims.save', { purpose: 'Client visit', lines: [{ expense_date: day(-2), kind: 'travel', description: 'Bus', amount: 150 }, { expense_date: day(-2), kind: 'phone', description: 'Recharge', amount: 199 }] }, anu), 'claim');
  c = ok(api('expclaims.decide', { id: c.id, version: c.version, decision: 'approve' }, acc), 'claim approved');
  c = Store.get('fin.expense_claim', c.id);
  okn(api('expclaims.pay', { ids: [c.id], how: 'bank', bankId: bank.id, date: day(0), ref: 'NEFT-C1' }, acc), 'claim repaid');
  F.claim = Store.get('fin.expense_claim', c.id);
  // a second claim for a local purchase, approved by Accounts (posted to Consumables 5310) and not yet repaid
  let c2 = ok(api('expclaims.save', { purpose: 'Office supplies', lines: [{ expense_date: day(-1), kind: 'local_purchase', description: 'Printer paper', amount: 120 }] }, anu), 'claim 2');
  ok(api('expclaims.decide', { id: c2.id, version: c2.version, decision: 'approve' }, acc), 'claim 2 approved');
  F.claim2 = Store.get('fin.expense_claim', c2.id);
  flow = F;
} catch (e) { flow = e.message; DT_NOW_ = clockWas; }
DT_NOW_ = clockWas;
check('call 3: the month runs with an HR Manager, an Owner and an Accounts Manager only', flow && typeof flow === 'object', flow);
if (flow && typeof flow === 'object') {
  const inst = Store.find('hr.recovery_instalment', i => i.employee_account_id === F.loan.id).sort((x, y) => String(x.period).localeCompare(String(y.period)));
  check('the advance ₹3,000 runs in three ₹1,000 instalments from October', F.loan.status === 'running' && inst.length === 3 && inst[0].period === '2026-10' && Number(F.loan.instalment_amount) === 1000, [F.loan.status, inst.map(i => i.period)]);
  check('the run is paid', F.run.status === 'paid', F.run.status);
  check('the October instalment is recovered in the run', Number(inst[0].deducted) === 1000 && !!inst[0].payslip_id, inst[0]);
  check('PF paid with its challan', F.dues && F.dues.pf && F.dues.pf.paid && F.dues.pf.paid.ref === 'ECR-OCT', F.dues);
  check('the statutory filing is recorded', F.filing.length === 1 && F.filing[0].reference === 'TRRN-2611001');
  check('the claim ₹349 is approved and repaid by bank', F.claim.status === 'paid' && F.claim.paid_how === 'bank' && Number(F.claim.total_approved) === 349, F.claim);
  // figures worked by hand (Labour Codes wages = basic + DA = ₹12,000; HRA and conveyance ₹5,600 are within half of ₹17,600)
  check('salaries ₹17,600 + employer PF ₹1,560 (12 % ₹1,440, EDLI 0.5 % ₹60, admin 0.5 % ₹60) + employer ESI ₹390 (3.25 %) are expensed', bal('5400') === 17600 && bal('5410') === 1560 && bal('5420') === 390, ['5400', '5410', '5420'].map(bal));
  check('the advance: ₹3,000 out, ₹1,000 recovered, ₹2,000 still owed', bal('1460') === 2000, bal('1460'));
  check('the loan route reached the Owner (pay.loan_route line_hr_top: no line manager, HR, then the top)', F.topStage === true);
  check('salaries, PF, ESI, PT and TDS payable are settled', ['2400', '2410', '2420', '2430', '2440'].every(c => bal(c) === 0), ['2400', '2410', '2420', '2430', '2440'].map(bal));
  check('net pay ₹14,903 = 17,600 − PF 1,440 − ESI 90 − PT 167 (₹1,000 a half-year ÷ 6) − advance 1,000; TDS nil', cr('2400') === 14903 && cr('2410') === 3000 && cr('2420') === 480 && cr('2430') === 167 && cr('2440') === 0, ['2400', '2410', '2420', '2430', '2440'].map(cr));
  check('the bank paid ₹21,899 = advance 3,000 + net 14,903 + PF 3,000 + ESI 480 + PT 167 + claim 349', bal('1210') === -21899, bal('1210'));
  check('RH2: the loan payout, wages, PF, ESI and PT dues and the claim repaid take the bank to −₹21,899 with no note (no bank-limit check here)', NOTES.length === 0, NOTES);
  check('RH2: no bank-limit setting is seeded or on the Settings page', setKeys.indexOf('bank.overdraw') < 0 && !SETTING_SPEC['bank.overdraw'] && typeof dtBankLimitCheck_ === 'undefined');
  check('the claims: Travelling ₹150, Telephone ₹199 repaid; the local purchase ₹120 on Consumables 5310 (CLAIM_KINDS_), still owed to Anu', F.claim2.status === 'approved' && bal('5500') === 150 && bal('5520') === 199 && bal('5310') === 120 && bal('2470') === -120, [bal('5500'), bal('5520'), bal('5310'), bal('2470')]);
}
const je = Store.all('fin.journal_entry').filter(j => !j.deleted_at), seededLed = new Set(Store.all('mdm.ledger').map(l => l.id));
const unbal = je.filter(j => { const ls = Store.find('fin.journal_line', l => l.journal_entry_id === j.id && !l.deleted_at); return Math.abs(ls.reduce((s, l) => s + Number(l.debit || 0) - Number(l.credit || 0), 0)) > 0.001; });
check('every journal (' + je.length + ') balances', je.length >= 5 && unbal.length === 0, unbal.map(j => j.voucher_no));
check('every journal line lands on a seeded ledger', Store.all('fin.journal_line').every(l => seededLed.has(l.ledger_id)));
check('the journals take the seeded series JV', je.every(j => /^JV\//.test(j.voucher_no)), je.map(j => j.voucher_no));

// ---- the jobs: each step ok, HR's steps only
jobDispatcher(); jobNightly();
check('RH3: no hourly job and no approval-reminder setting', typeof jobHourly === 'undefined' && typeof dtApprovalReminders_ === 'undefined' && setKeys.indexOf('approvals.remind_hours') < 0 && !SETTING_SPEC['approvals.remind_hours']);
const js = Store.all('cfg.job_state');
const notOk = js.filter(j => !/^ok/.test(String(j.last_result)));
check('every job step is ok', notOk.length === 0, notOk.map(j => j.job + ': ' + j.last_result));
['recovery', 'year_files', 'backup', 'settings', 'period_end', 'hr_moves_exits', 'attendance', 'recruitment', 'leave', 'exits', 'transfers', 'integrity', 'archive'].forEach(j =>
  check('job step ' + j + ' ran', js.some(x => x.job === j)));
const dropped = js.filter(x => /^(approval_reminders|doc_read|gst_rates|reporting|investments|borrowings|records|budgets|cheques|itc_180|documents|lending|reminders|sourcing|lab|scoring|batches|quick|vendor_portal|book_escalate|stores_report|tickets|day_end_count|count_abc|job_work|fleet|fees|work|contracts2|crm|quarantine|loyalty|rent)$/.test(x.job));
check('no job step of a department or module this app leaves out', dropped.length === 0, dropped.map(j => j.job));

// ---- healthCheck: the app's settings, ledgers and series
const own = { getEmail: () => 'owner@demo.in' };
global.Session = { getEffectiveUser: () => own, getActiveUser: () => own };
const hc = JSON.parse(healthCheck());
const miss = [];
hc.companies.forEach(c => ['settings', 'ledgers', 'series'].forEach(k => Object.keys(c[k]).forEach(x => { if (c[k][x] === 'MISSING') miss.push(k + ' ' + x); })));
check('healthCheck: one company, nothing missing', hc.companies.length === 1 && miss.length === 0, miss);
if (lists) {
  const c0 = hc.companies[0];
  check('healthCheck lists every setting, ledger and number series of the app', Object.keys(c0.settings).length === setKeys.length && Object.keys(c0.ledgers).length === SA_LEDGERS_.length && Object.keys(c0.series).length === SA_SERIES_.length, [Object.keys(c0.settings).length, Object.keys(c0.ledgers).length, Object.keys(c0.series).length]);
}

// ---- startFresh in DigiTrans › acme; refused in DigiTrans › hr
const fid = (name, parent) => Object.keys(G.folders).find(k => G.folders[k].name === name && (!parent || G.folders[k].parent === parent));
const dtRoot = fid('DigiTrans');
let n = 0; const folder = (name, parent) => { const k = 'ff' + (++n); G.folders[k] = { name, parent }; return k; };
const live = Object.assign({}, G.props);
{
  const ownF = folder('hr', dtRoot), sid0 = 'sf' + (++n); G.files[sid0] = { name: 'DigiTrans HR', mime: 'script', parent: ownF };
  global.__SCRIPT = sid0; let err = null; try { startFresh(); } catch (e) { err = e; }
  check('startFresh refuses DigiTrans › hr (the app\'s own folder)', !!err && /may not be named hr/.test(err.message) && !/demo/.test(err.message), err && err.message);
  global.__SCRIPT = '';
}
const acme = folder('acme', dtRoot), sid = 'sf' + (++n); G.files[sid] = { name: 'DigiTrans HR', mime: 'script', parent: acme };
Object.keys(G.props).forEach(k => delete G.props[k]); global.__SCRIPT = sid; reset();
// no seed touches a left-out table: every row setupAll writes is in a kept table
const touched = new Set(), origIns = global.dtSetupInsert_, origUpd = global.dtSetupUpdate_;
const tabOf = (ss, t) => { const f = Object.values(G.files).find(x => x.ss === ss); const mm = f && /^acme_([a-z]+)/.exec(f.name); return (mm ? (mm[1] === 'config' ? 'cfg' : mm[1]) : '?') + '.' + t; };
global.dtSetupInsert_ = function (ss, t) { touched.add(tabOf(ss, t)); return origIns.apply(this, arguments); };
global.dtSetupUpdate_ = function (ss, t) { touched.add(tabOf(ss, t)); return origUpd.apply(this, arguments); };
let flog; try { flog = startFresh(); } catch (e) { flog = e.stack; }
global.dtSetupInsert_ = origIns; global.dtSetupUpdate_ = origUpd;
check('startFresh returns setupAll\'s log', Array.isArray(flog), String(flog).slice(0, 600));
const outside = [...touched].filter(t => !keptFull.has(t));
check('no seed touches a left-out table (' + touched.size + ' tables written)', touched.size > 20 && outside.length === 0, outside);
reset();
check('startFresh makes acme_config', G.props.CONFIG_ID && G.files[G.props.CONFIG_ID].name === 'acme_config' && G.files[G.props.CONFIG_ID].parent === fid('config', acme));
check('its data files are acme_', Object.values(Config.files()).length > 2 && Object.values(Config.files()).every(id => /^acme_/.test(G.files[id].name)));
check('the new system has the 11 modules on', Store.all('cfg.module_switch').filter(s => dtBool_(s.is_on)).length === 11);
reset(); log = setupAll(); check('setupAll after startFresh changes nothing', Array.isArray(log) && log.length === 0, log);
Object.keys(G.props).forEach(k => delete G.props[k]); Object.assign(G.props, live); global.__SCRIPT = ''; reset();
done();
