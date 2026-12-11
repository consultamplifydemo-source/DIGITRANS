/**
 * Drop 10.2.1: employees' expense claims (design work/drop10/accounts-design.md, "Petty cash and expense claims").
 *
 * An employee claims money spent for work: a purpose and lines (date, kind, what it was, amount; own vehicle by km at claim.km_rate),
 * with a photo or PDF of the bill above claim.bill_above. The stages of claim.route decide: the line manager (skipped when there is
 * none), then Accounts (holders of fin.expense_claim.approve), never the claimant or whoever raised it. Accounts may allow less on a
 * line (with a reason) and picks the expense ledger; Accounts' approval posts it (Dr the expenses / Cr Expense claims payable with the
 * employee). It can be sent back (the employee changes it and sends it again) or turned down. Holders of fin.expense_claim.pay repay
 * it by bank (Dr Expense claims payable / Cr bank) or with the next salary: payroll adds it to net pay outside the salary (no tax,
 * PF or ESI) and posting the payroll clears the payable (Payroll.gs, dtEclForPay_ / dtEclPaid_).
 * Not here: GST input credit on claims; netting against a travel advance.
 */
var CLAIM_ACTIONS = {
  'expclaims.list': { fn: function (p, u) { return apiEclList_(p, u); }, self: true },
  'expclaims.get': { fn: function (p, u) { return apiEclGet_(p, u); }, self: true },
  'expclaims.save': { fn: function (p, u) { return apiEclSave_(p, u); }, self: true },
  'expclaims.withdraw': { fn: function (p, u) { return apiEclWithdraw_(p, u); }, self: true },
  'expclaims.decide': { fn: function (p, u) { return apiEclDecide_(p, u); }, self: true },
  'expclaims.pay': { fn: function (p, u) { return apiEclPay_(p, u); }, p: 'fin.expense_claim.pay' },
  'expclaims.file': { fn: function (p, u) { return apiEclFile_(p, u); }, self: true }
};
/** Kinds of expense and the ledger each is posted to unless Accounts picks another. */
var CLAIM_KINDS_ = { travel: '5500', own_vehicle: '5500', lodging: '5500', food: '5510', phone: '5520', local_purchase: '5310', other: '5530' };
var CLAIM_ROUTES_ = { line_accounts: ['line', 'accounts'], accounts: ['accounts'] };
var CLAIM_STAGE_LABEL_ = { line: 'line manager', accounts: 'Accounts' };

function dtEclTile_(u) { return !!dtEmpOf_(u) || u.can('fin.expense_claim.view') || u.can('fin.expense_claim.approve') || u.can('fin.expense_claim.pay') || dtEclWaiting_(u).length > 0; }
function dtEclWaiting_(user) { return Store.find('fin.expense_claim', function (c) { return c.status === 'pending' && String(c.approver_ids || '').split(',').indexOf(user.id) >= 0; }); }
function dtEclLines_(id) { return Store.find('fin.expense_claim_line', function (l) { return l.expense_claim_id === id && !l.deleted_at; }).sort(function (a, b) { return dtNum_(a.line_no) - dtNum_(b.line_no); }); }
function dtEclNum_(user, key, dflt) { var v = Number(dtSetting_(user, key, dflt)); return isNaN(v) ? Number(dflt) : v; }
function dtEclLedgerFor_(user, kind) {
  var code = CLAIM_KINDS_[kind] || '5530';
  var l = Store.find('mdm.ledger', function (x) { return x.company_id === user.companyId && String(x.code) === code; })[0] || Store.find('mdm.ledger', function (x) { return x.company_id === user.companyId && String(x.code) === '5530'; })[0];
  return l ? l.id : '';
}
function dtEclStageUsers_(user, emp, stage, raisedBy) {
  var users = [];
  if (stage === 'line') users = dtLineManagers_(emp).map(function (m) { return Store.find('mdm.user', function (u) { return u.employee_id === m.id && u.status === 'active'; })[0]; }).filter(Boolean);
  else users = dtUsersWith_(user, 'fin.expense_claim.approve');
  var own = Store.find('mdm.user', function (u) { return u.employee_id === emp.id; }).map(function (u) { return u.id; });
  return users.filter(function (u) { return own.indexOf(u.id) < 0 && u.id !== raisedBy; }).map(function (u) { return u.id; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
}
function dtEclNext_(user, emp, route, from, raisedBy, done) {
  for (var i = from; i < route.length; i++) {
    var ids = dtEclStageUsers_(user, emp, route[i], raisedBy).filter(function (id) { return !done || done.indexOf(id) < 0; });
    if (ids.length) return { stage: i, ids: ids };
  }
  return null;
}
/** The decisions since the claim was last sent (a claim sent back and sent again starts its stages afresh). */
function dtEclRound_(hist) { var i = hist.length; while (i > 0 && hist[i - 1].decision !== 'resubmitted') i--; return hist.slice(i); }
function dtEclFolder_(date) {
  var root = dtDocsRoot_(), it = root.getFoldersByName('expense claims'), cf = it.hasNext() ? it.next() : root.createFolder('expense claims');
  var ym = Utilities.formatDate(dtDay_(date), 'Asia/Kolkata', 'yyyy-MM'), m = cf.getFoldersByName(ym);
  return m.hasNext() ? m.next() : cf.createFolder(ym);
}
function dtEclOut_(c) {
  var e = Store.get('mdm.employee', c.employee_id) || {}, route = String(c.route || '').split(',').filter(Boolean), st = route[dtNum_(c.stage)] || '';
  return { id: c.id, version: c.version, no: c.claim_no, date: dtYmd_(c.claim_date), employeeId: c.employee_id, employee: dtEmpName_(e), code: e.employee_code || '', purpose: c.purpose,
    claimed: dtNum_(c.total_claimed), approved: c.total_approved === '' || c.total_approved === undefined ? '' : dtNum_(c.total_approved), status: c.status,
    stage: c.status === 'pending' ? st : '', stageLabel: c.status === 'pending' ? CLAIM_STAGE_LABEL_[st] || '' : '', paidHow: c.paid_how || '', paidOn: dtYmd_(c.paid_on), note: c.note || '' };
}
/** May this person see the claim? Their own, a decider now or before, the line manager, or Accounts. */
function dtEclMay_(c, user) {
  var me = dtEmpOf_(user);
  if (me && me.id === c.employee_id) return true;
  if (String(c.approver_ids || '').split(',').indexOf(user.id) >= 0) return true;
  if (dtPayJson_(c.history, []).some(function (h) { return h.by === user.id; })) return true;
  if (user.can('fin.expense_claim.view') || user.can('fin.expense_claim.approve') || user.can('fin.expense_claim.pay')) return true;
  var emp = Store.get('mdm.employee', c.employee_id);
  return !!(me && emp && dtLineManagers_(emp).some(function (m) { return m.id === me.id; }));
}
function apiEclList_(p, user) {
  var me = dtEmpOf_(user), canPay = user.can('fin.expense_claim.pay'), canAll = user.can('fin.expense_claim.view') || canPay;
  var byNew = function (a, b) { return String(b.claim_no).localeCompare(String(a.claim_no)); };
  return {
    isEmployee: !!(me && dtActiveEmp_(me)),
    mine: me ? Store.find('fin.expense_claim', function (c) { return c.employee_id === me.id; }).sort(byNew).map(dtEclOut_) : [],
    waiting: dtEclWaiting_(user).sort(byNew).map(dtEclOut_),
    toPay: canPay ? Store.find('fin.expense_claim', function (c) { return c.status === 'approved' && c.company_id === user.companyId; }).sort(byNew).map(dtEclOut_) : [],
    all: canAll ? Store.find('fin.expense_claim', function (c) { return c.company_id === user.companyId && c.status !== 'withdrawn'; }).sort(byNew).slice(0, 200).map(dtEclOut_) : [],
    can: { pay: canPay, all: canAll },
    rules: { kmRate: dtEclNum_(user, 'claim.km_rate', 5), billAbove: dtEclNum_(user, 'claim.bill_above', 200), daysLimit: dtEclNum_(user, 'claim.days_limit', 60) },
    kinds: Object.keys(CLAIM_KINDS_),
    banks: canPay ? Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash'; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, name: l.name || b.bank_name }; }) : []
  };
}
function apiEclGet_(p, user) {
  var c = Store.get('fin.expense_claim', p.id); if (!c || c.company_id !== user.companyId || !dtEclMay_(c, user)) throw new DtError('not_found', 'Not found');
  var out = dtEclOut_(c), me = dtEmpOf_(user), route = String(c.route || '').split(','), deciding = c.status === 'pending' && String(c.approver_ids || '').split(',').indexOf(user.id) >= 0;
  out.lines = dtEclLines_(c.id).map(function (l) {
    var led = Store.get('mdm.ledger', l.ledger_id) || {};
    return { id: l.id, date: dtYmd_(l.expense_date), kind: l.kind, description: l.description, km: l.km === '' ? '' : dtNum_(l.km), amount: dtNum_(l.amount),
      approved: l.approved_amount === '' || l.approved_amount === undefined ? '' : dtNum_(l.approved_amount), reason: l.cut_reason || '', ledgerId: l.ledger_id || '', ledger: led.name ? led.code + ' · ' + led.name : '',
      files: dtPayJson_(l.attachments, []).map(function (f) { return { fileId: f.fileId, name: f.name }; }) };
  });
  out.history = dtPayJson_(c.history, []);
  out.mine = !!(me && me.id === c.employee_id);
  out.canEdit = out.mine && c.status === 'returned';
  out.canWithdraw = out.mine && (c.status === 'pending' || c.status === 'returned');
  out.canDecide = deciding;
  out.accountsStage = deciding && route[dtNum_(c.stage)] === 'accounts';
  out.canPay = c.status === 'approved' && user.can('fin.expense_claim.pay') && !out.mine;
  if (out.accountsStage) out.ledgers = Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && dtBool_(l.allow_manual_posting) && l.status !== 'stopped'; })
    .sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); }).map(function (l) { return { id: l.id, code: l.code, name: l.name }; });
  if (out.canPay) out.banks = apiEclList_({}, user).banks;
  return out;
}
/** claims.save {id?, version?, purpose, lines: [{expense_date, kind, description, km?, amount, files: [{dataUrl, name}], keep: [fileId]}]}: sent at once. */
function apiEclSave_(p, user) {
  var me = dtEmpOf_(user); if (!me || !dtActiveEmp_(me)) throw new DtError('no_access', 'Only employees can claim expenses');
  var old = p.id ? Store.get('fin.expense_claim', p.id) : null;
  if (p.id && (!old || old.employee_id !== me.id)) throw new DtError('not_found', 'Not found');
  if (old && old.status !== 'returned') throw new DtError('invalid', 'Only a claim sent back to you can be changed');
  var errs = [], purpose = String(p.purpose || '').trim(), today = dtDay_(), kmRate = dtEclNum_(user, 'claim.km_rate', 5), billAbove = dtEclNum_(user, 'claim.bill_above', 200), daysLimit = dtEclNum_(user, 'claim.days_limit', 60);
  if (!purpose) errs.push({ field: 'purpose', message: 'Say what the trip or work was' });
  var oldFiles = {}; if (old) dtEclLines_(old.id).forEach(function (l) { dtPayJson_(l.attachments, []).forEach(function (f) { oldFiles[f.fileId] = f; }); });
  var lines = (p.lines || []).filter(function (l) { return l && (l.description || l.amount || l.km); });
  if (!lines.length) errs.push({ field: 'lines', message: 'Add at least one expense' });
  var plan = lines.map(function (l, i) {
    var f = 'lines.' + i + '.', d = dtDateIn_(l.expense_date), kind = String(l.kind || ''), desc = String(l.description || '').trim(), km = '', amt = dtR2_(Number(l.amount));
    if (!d || d === 'bad') errs.push({ field: f + 'expense_date', message: 'The date it was spent' });
    else if (d > today) errs.push({ field: f + 'expense_date', message: 'Not a date to come' });
    else if (daysLimit > 0 && Math.floor((today - d) / 864e5) > daysLimit) errs.push({ field: f + 'expense_date', message: 'More than ' + daysLimit + ' days ago: ask Accounts' });
    if (!CLAIM_KINDS_[kind]) errs.push({ field: f + 'kind', message: 'Pick the kind of expense' });
    if (!desc) errs.push({ field: f + 'description', message: 'Say what it was' });
    if (kind === 'own_vehicle') {
      km = dtR2_(Number(l.km));
      if (!(kmRate > 0)) errs.push({ field: f + 'kind', message: 'Own vehicle is not paid by km here: ask Accounts' });
      else if (!(km > 0)) errs.push({ field: f + 'km', message: 'The km travelled' });
      else amt = dtR2_(km * kmRate);
    } else if (!(amt > 0)) errs.push({ field: f + 'amount', message: 'An amount above 0' });
    var keep = (l.keep || []).filter(function (id) { return oldFiles[id]; }).map(function (id) { return oldFiles[id]; });
    var files = dtVoucherFilesIn_(l.files, errs);
    if (kind && kind !== 'own_vehicle' && amt > 0 && (billAbove <= 0 || amt > billAbove) && !keep.length && !files.length) errs.push({ field: f + 'files', message: 'Attach the bill (needed above ₹' + billAbove + ')' });
    return { date: d, kind: kind, desc: desc, km: km, amount: amt, keep: keep, files: files };
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var route = (CLAIM_ROUTES_[dtSetting_(user, 'claim.route', 'line_accounts')] || CLAIM_ROUTES_.line_accounts).slice(), next = dtEclNext_(user, me, route, 0, user.id);
  if (!next) throw new DtError('invalid', 'Nobody in Accounts can check claims yet: ask your manager');
  var made = [];
  plan.forEach(function (x) {
    if (!x.files.length) { x.att = x.keep; return; }
    var folder = dtEclFolder_(x.date);
    x.att = x.keep.concat(x.files.map(function (f) { var file = folder.createFile(Utilities.newBlob(f.bytes, f.mime, f.name.replace(/\.[a-z0-9]+$/i, '') + '.' + f.ext)); var m = { fileId: file.getId(), name: file.getName(), mime: f.mime, kb: f.kb }; made.push(m); return m; }));
  });
  var total = 0; plan.forEach(function (x) { total = dtR2_(total + x.amount); });
  var res = {};
  try {
    Tx.run('claim_save', user, function (tx) {
      var hist = old ? dtPayJson_(old.history, []) : [];
      if (old) hist.push({ stage: 'employee', by: user.id, name: user.name || '', at: new Date().toISOString(), decision: 'resubmitted', note: '' });
      var head = { employee_id: me.id, claim_date: today, purpose: purpose, total_claimed: total, total_approved: '', raised_by: user.id, route: route.join(','), stage: next.stage, approver_ids: next.ids.join(','), history: JSON.stringify(hist), note: '', status: 'pending' }, c;
      if (old) { tx.update('fin.expense_claim', old.id, head, p.version); c = Object.assign({}, old, head); dtEclLines_(old.id).forEach(function (l) { tx.update('fin.expense_claim_line', l.id, { deleted_at: new Date() }); }); }
      else { head.claim_no = Numbers.next(tx, user, 'expense_claim', today); c = tx.insert('fin.expense_claim', head); }
      plan.forEach(function (x, i) {
        tx.insert('fin.expense_claim_line', { expense_claim_id: c.id, line_no: i + 1, expense_date: x.date, kind: x.kind, description: x.desc, km: x.km, amount: x.amount, approved_amount: '', cut_reason: '', ledger_id: dtEclLedgerFor_(user, x.kind), attachments: JSON.stringify(x.att) });
      });
      next.ids.forEach(function (id) { dtNotify_(tx, id, dtEmpName_(me) + ' claims ₹' + total + ' (' + purpose + '): ' + c.claim_no + '. Please check it.', 'expClaimView|fin.expense_claim|' + c.id); });
      res.id = c.id;
    });
  } catch (e) { made.forEach(function (m) { try { DriveApp.getFileById(m.fileId).setTrashed(true); } catch (e2) { /* nothing to undo */ } }); throw e; }
  return apiEclGet_({ id: res.id }, user);
}
function apiEclWithdraw_(p, user) {
  var c = Store.get('fin.expense_claim', p.id), me = dtEmpOf_(user);
  if (!c || !me || c.employee_id !== me.id) throw new DtError('not_found', 'Not found');
  if (c.status !== 'pending' && c.status !== 'returned') throw new DtError('invalid', 'Only a claim not yet approved can be withdrawn');
  Tx.run('claim_withdraw', user, function (tx) { tx.update('fin.expense_claim', c.id, { status: 'withdrawn', approver_ids: '' }, p.version); });
  return apiEclList_({}, user);
}
/**
 * claims.decide {id, version, decision: approve | return | reject, note, lines: [{id, approved, ledger_id, reason}]}.
 * Accounts' approval (the last stage) may allow less on a line, with a reason, picks the ledgers and posts the claim.
 */
function apiEclDecide_(p, user) {
  var c = Store.get('fin.expense_claim', p.id); if (!c) throw new DtError('not_found', 'Not found');
  if (c.status !== 'pending' || String(c.approver_ids || '').split(',').indexOf(user.id) < 0) throw new DtError('no_access', 'This claim is not waiting for you');
  var emp = Store.get('mdm.employee', c.employee_id), route = String(c.route).split(','), stage = route[dtNum_(c.stage)], note = String(p.note || '').trim(), errs = [];
  if (['approve', 'return', 'reject'].indexOf(p.decision) < 0) throw new DtError('invalid', 'Approve, send back or turn down');
  if (p.decision !== 'approve' && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  var hist = dtPayJson_(c.history, []); hist.push({ stage: stage, by: user.id, name: user.name || '', at: new Date().toISOString(), decision: p.decision, note: note });
  var next = p.decision === 'approve' ? dtEclNext_(user, emp, route, dtNum_(c.stage) + 1, c.raised_by, dtEclRound_(hist).map(function (h) { return h.by; })) : null;
  var finalStep = p.decision === 'approve' && !next;
  if (finalStep && stage !== 'accounts') throw new DtError('invalid', 'Nobody in Accounts can check this claim yet');
  var lines = dtEclLines_(c.id), given = {}, plan = [], total = 0;
  (p.lines || []).forEach(function (x) { if (x && x.id) given[x.id] = x; });
  if (finalStep) {
    lines.forEach(function (l, i) {
      var g = given[l.id] || {}, f = 'lines.' + i + '.', amt = dtNum_(l.amount), ok = g.approved === undefined || g.approved === '' ? amt : dtR2_(Number(g.approved)), reason = String(g.reason || '').trim();
      var led = Store.get('mdm.ledger', g.ledger_id || l.ledger_id);
      if (isNaN(ok) || ok < 0 || ok > amt) errs.push({ field: f + 'approved', message: 'From 0 to the ₹' + amt + ' claimed' });
      else if (ok < amt && !reason) errs.push({ field: f + 'reason', message: 'Say why less is allowed' });
      if (ok > 0 && (!led || led.company_id !== user.companyId || !dtBool_(led.allow_manual_posting) || led.status === 'stopped')) errs.push({ field: f + 'ledger_id', message: 'Pick the expense ledger' });
      plan.push({ line: l, amount: ok, reason: ok < amt ? reason : '', ledger: led }); total = dtR2_(total + (ok > 0 ? ok : 0));
    });
    if (!errs.length && !(total > 0)) errs.push({ field: 'lines', message: 'Nothing is allowed: turn the claim down instead' });
    if (!Config.setting(user.companyId, 'ledger.claims_payable', '')) errs.push({ field: 'lines', message: 'The Expense claims payable ledger is not set up: run setupAll' });
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var ch = { history: JSON.stringify(hist) };
  if (p.decision === 'reject') { ch.status = 'rejected'; ch.approver_ids = ''; ch.note = note; }
  else if (p.decision === 'return') { ch.status = 'returned'; ch.approver_ids = ''; ch.note = note; }
  else if (next) { ch.stage = next.stage; ch.approver_ids = next.ids.join(','); }
  else { ch.status = 'approved'; ch.approver_ids = ''; ch.total_approved = total; }
  Tx.run('claim_decide', user, function (tx) {
    if (finalStep) {
      var jl = []; plan.forEach(function (x) {
        tx.update('fin.expense_claim_line', x.line.id, { approved_amount: x.amount, cut_reason: x.reason, ledger_id: x.ledger ? x.ledger.id : x.line.ledger_id });
        if (x.amount > 0) jl.push({ ledger_id: x.ledger.id, debit: x.amount, cost_centre_id: typeof dtCcOfEmp_ === 'function' ? dtCcOfEmp_(user, emp.id) : '', line_narration: x.line.description });
      });
      jl.push({ ledger_id: Ledger.setting(user, 'ledger.claims_payable'), credit: total, employee_id: emp.id, line_narration: c.claim_no + ' ' + emp.employee_code });
      var je = Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(), sourceTable: 'fin.expense_claim', sourceId: c.id, module: 'C1', narration: c.claim_no + ' · expense claim of ' + dtEmpName_(emp) + ': ' + c.purpose, lines: jl });
      ch.journal_entry_id = je.id;
    }
    tx.update('fin.expense_claim', c.id, ch, p.version);
    var link = 'expClaimView|fin.expense_claim|' + c.id;
    if (p.decision === 'reject') dtNotifyEmp_(tx, c.employee_id, 'Your claim ' + c.claim_no + ' was turned down: ' + note, link);
    else if (p.decision === 'return') dtNotifyEmp_(tx, c.employee_id, 'Your claim ' + c.claim_no + ' was sent back to you: ' + note, link);
    else if (next) next.ids.forEach(function (id) { dtNotify_(tx, id, dtEmpName_(emp) + ' claims ₹' + c.total_claimed + ' (' + c.purpose + '): ' + c.claim_no + '. Please check it.', link); });
    else {
      dtNotifyEmp_(tx, c.employee_id, 'Your claim ' + c.claim_no + ' is approved: ₹' + total + (total < dtNum_(c.total_claimed) ? ' of ₹' + c.total_claimed : '') + '. It will be repaid to you.', link);
      dtUsersWith_(user, 'fin.expense_claim.pay').forEach(function (u) { if (u.employee_id !== emp.id) dtNotify_(tx, u.id, 'Repay ₹' + total + ' to ' + dtEmpName_(emp) + ' (' + c.claim_no + ').', link); });
    }
  });
  return apiEclGet_({ id: c.id }, user);
}
/** claims.pay {ids, how: bank | salary, bankId, date, ref}: repay approved claims; never your own. */
function apiEclPay_(p, user) {
  var me = dtEmpOf_(user), errs = [], how = p.how;
  var cs = (p.ids || []).map(function (id) { return Store.get('fin.expense_claim', id); });
  if (!cs.length || cs.some(function (c) { return !c || c.company_id !== user.companyId || c.status !== 'approved'; })) throw new DtError('invalid', 'Only approved claims can be repaid');
  if (me && cs.some(function (c) { return c.employee_id === me.id; })) throw new DtError('no_access', 'Someone else must repay your own claim');
  if (how !== 'bank' && how !== 'salary') throw new DtError('invalid', 'By bank or with salary');
  var bank, date, ref = String(p.ref || '').trim();
  if (how === 'bank') {
    bank = Store.get('mdm.bank_account', p.bankId); date = dtDateIn_(p.date);
    if (!bank || bank.company_id !== user.companyId) errs.push({ field: 'bankId', message: 'Pick the bank account' });
    if (!date || date === 'bad') errs.push({ field: 'date', message: 'Pick the date paid' });
    if (!ref) errs.push({ field: 'ref', message: 'Give the bank reference' });
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var L = Ledger.setting(user, 'ledger.claims_payable');
  Tx.run('claim_pay', user, function (tx) {
    cs.forEach(function (c) {
      var emp = Store.get('mdm.employee', c.employee_id) || {}, amt = dtNum_(c.total_approved), link = 'expClaimView|fin.expense_claim|' + c.id;
      if (how === 'salary') {
        tx.update('fin.expense_claim', c.id, { status: 'with_salary', paid_how: 'salary' });
        dtNotifyEmp_(tx, c.employee_id, 'Your claim ' + c.claim_no + ' (₹' + amt + ') will be repaid with your next salary.', link);
        return;
      }
      var je = Ledger.post(tx, user, { voucherType: 'payment', date: date, sourceTable: 'fin.expense_claim.paid', sourceId: c.id, module: 'C1', narration: c.claim_no + ' repaid to ' + dtEmpName_(emp) + ' ' + ref,
        lines: [{ ledger_id: L, debit: amt, employee_id: emp.id, line_narration: c.claim_no }, { ledger_id: bank.ledger_id, credit: amt, line_narration: ref }] });
      tx.update('fin.expense_claim', c.id, { status: 'paid', paid_how: 'bank', bank_account_id: bank.id, paid_on: date, paid_ref: ref, paid_journal_id: je.id });
      dtNotifyEmp_(tx, c.employee_id, 'Your claim ' + c.claim_no + ': ₹' + amt + ' was paid to your bank (' + ref + ').', link);
    });
  });
  return apiEclList_({}, user);
}
function apiEclFile_(p, user) {
  var c = Store.get('fin.expense_claim', p.id); if (!c || c.company_id !== user.companyId || !dtEclMay_(c, user)) throw new DtError('not_found', 'Not found');
  var a = null; dtEclLines_(c.id).forEach(function (l) { dtPayJson_(l.attachments, []).forEach(function (f) { if (f.fileId === p.fileId) a = f; }); });
  if (!a) throw new DtError('not_found', 'Not found');
  var f; try { f = DriveApp.getFileById(a.fileId); } catch (e) { throw new DtError('not_found', 'The file is no longer in Drive'); }
  Tx.run('claim_file_open', user, function (tx) { tx.log('fin.expense_claim', c.id, 'export', 'Bill opened: ' + a.name); });
  return { name: a.name, mime: a.mime, dataUrl: 'data:' + a.mime + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes()) };
}

/* ---------------------------------------------------------------- payroll */
/** Claims to repay with this person's salary: outside the pay (no tax, PF or ESI). */
function dtEclForPay_(emp) {
  var list = Store.find('fin.expense_claim', function (c) { return c.employee_id === emp.id && c.status === 'with_salary' && !c.payslip_id; }), amt = 0;
  list.forEach(function (c) { amt = dtR2_(amt + dtNum_(c.total_approved)); });
  return { ids: list.map(function (c) { return c.id; }), nos: list.map(function (c) { return c.claim_no; }), amount: amt };
}
/** Payroll posted: the claims it repaid are paid. */
function dtEclPaid_(tx, d, slipId, date, jeId) {
  ((d.claims || {}).ids || []).forEach(function (id) { tx.update('fin.expense_claim', id, { status: 'paid', payslip_id: slipId, paid_on: date, paid_journal_id: jeId }); });
}
