/**
 * Purchase Management System — shared lookups and the approvals engine.
 * Moved unchanged from the full system's Sales.gs (Drop 4), without the sales-order branches: every approval here belongs
 * to a document whose module registers it in dtApprovalSource_ (Purchase.gs). When the sales module comes back, its
 * order approvals plug into dtApprovalSource_ the same way.
 */
var APPROVAL_ACTIONS = {
  'approvals.list': { p: 'wf.approval_request.view', fn: apiApprovals_ },
  'approvals.decide': { p: 'wf.approval_request.approve', fn: apiApprovalDecide_ }
};

var LEVELS_ = ['L1', 'L2', 'L3', 'L4'];   // L1 is the highest authority

// ---------------------------------------------------------------- shared lookups
function dtParty_(partyId) { return Store.get('mdm.party', partyId) || {}; }
function dtBillAddr_(partyId) {
  return Store.find('mdm.party_address', function (a) { return a.party_id === partyId && (a.address_kind === 'billing' || a.address_kind === 'registered'); })[0] || null;
}
function dtBranchState_(user) { var b = Store.get('mdm.branch', user.branchId) || Store.all('mdm.branch')[0]; return String(b.state_code || (Store.get('mdm.company', user.companyId) || {}).state_code); }
function dtDefaultLoc_(user) { return (Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtBool_(l.holds_stock); })[0] || {}).id || ''; }
function dtTaxCode_(id) { return Store.get('mdm.tax_code', id) || { gst_rate: 0, cess_rate: 0 }; }
function dtNum_(n) { return Number(n || 0); }
function dtAddDays_(d, n) { var x = new Date(d); x.setDate(x.getDate() + Number(n || 0)); return x; }
function dtR4_(n) { return Math.round(Number(n) * 10000) / 10000; }

/** GST on a taxable value: CGST+SGST inside the branch's state, IGST across states. */
function dtGst_(taxable, taxCode, intra, zeroRated) {
  var rate = zeroRated ? 0 : dtNum_(taxCode.gst_rate), cessRate = zeroRated ? 0 : dtNum_(taxCode.cess_rate);
  var t = { rate: rate, cgst: 0, sgst: 0, igst: 0, cess: Ledger.r2(taxable * cessRate / 100) };
  if (intra) { t.cgst = Ledger.r2(taxable * rate / 200); t.sgst = Ledger.r2(taxable * rate / 200); } else t.igst = Ledger.r2(taxable * rate / 100);
  t.total = Ledger.r2(t.cgst + t.sgst + t.igst + t.cess);
  return t;
}

// ---------------------------------------------------------------- approvals
/**
 * Users who may decide: for a limit type, people of the required level or higher in the department with the approve right;
 * for a decision type, people holding the decision permission. Never the person who raised it. Falls back to L1.
 */
function dtApprovers_(user, tt, need, dept) {
  var company = Store.get('mdm.company', user.companyId);
  var people = Store.find('mdm.user', function (u) { return u.status === 'active' && u.id !== user.id; }).map(function (u) { return { u: u, c: Auth.context(u, company, '') }; });
  var depOf = {}; Store.all('mdm.role').forEach(function (r) { depOf[r.code] = r.department_code; });
  var perm = tt.code === 'document_waiver' ? 'mdm.party.waive' : 'wf.approval_request.approve';
  var ok = people.filter(function (x) {
    if (!x.c.can(perm)) return false;
    if (tt.kind === 'decision') return true;
    if (String(need).indexOf('R:') === 0) return x.c.roles.indexOf(need.slice(2)) >= 0;   // a role tier, such as the General Manager
    if (String(need).indexOf('U:') === 0) return x.u.id === need.slice(2);                  // a named person, such as a department head
    return LEVELS_.indexOf(x.c.level) <= LEVELS_.indexOf(need) && x.c.roles.some(function (r) { return depOf[r] === dept; });
  });
  if (!ok.length) ok = people.filter(function (x) { return x.c.level === 'L1' && x.c.can(perm); });
  // the DigiTrans account only steps in when nobody at the client can
  var client = ok.filter(function (x) { return !x.c.isDigiTrans; });
  return (client.length ? client : ok);
}

/** Raise an approval for any document. doc: {table, id, no, total, hash, link}. need = the authority level required (limit types). */
function dtRaiseApprovalFor_(tx, user, tt, doc, value, need, dept, reason) {
  if (!tt) throw new DtError('setup', 'Approval type missing');
  var who = dtApprovers_(user, tt, need, tt.department_code || dept);
  if (!who.length) throw new DtError('setup', 'Nobody can approve this yet. Ask your administrator to give someone the approve right.');
  var rule = need ? Store.find('mdm.authority_rule', function (r) { return r.transaction_type_id === tt.id && (String(need).indexOf('R:') === 0 ? r.role_code === need.slice(2) : r.authority_level === need && !r.role_code); })[0] : null;
  var req = tx.insert('wf.approval_request', { transaction_type_id: tt.id, source_table: doc.table, source_id: doc.id, document_hash: doc.hash,
    value: value, unit: tt.limit_unit || 'amount', department_code: tt.department_code || dept, raised_by: user.id, authority_rule_id: rule ? rule.id : '',
    status: 'submitted', owner_self_action: false, submitted_at: new Date() });
  var due = new Date(Date.now() + dtNum_(tt.response_hours || 24) * 3600000);
  who.forEach(function (x) {
    tx.insert('wf.approval_step', { approval_request_id: req.id, sequence: 1, part: doc.part || 'A', role_code: x.c.roles[0] || '', assignee_user_id: x.u.id, due_at: due });
    tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: x.u.id, channel: 'in_app', template: 'approval_waiting',
      body: tt.name + ': ' + doc.no + ' · ₹' + dtNum_(doc.total).toFixed(2) + (reason ? ' · ' + reason : ''), link: 'approvals', delivery_status: 'sent', sent_at: new Date() });
  });
  req._names = who.map(function (x) { return x.u.display_name; });
  return req;
}

function apiApprovals_(p, user) {
  var names = {}; Store.all('mdm.user', true).forEach(function (u) { names[u.id] = u.display_name; });
  var mine = Store.find('wf.approval_step', function (s) { return s.assignee_user_id === user.id && !s.decision; });
  return mine.map(function (s) {
    var r = Store.get('wf.approval_request', s.approval_request_id) || {}, tt = Store.get('mdm.transaction_type', r.transaction_type_id) || {};
    var view = dtApprovalSource_(r.source_table).view(r, user);
    return Object.assign({ stepId: s.id, version: s.version, kind: tt.code, title: tt.name, value: dtNum_(r.value), unit: r.unit, raisedBy: names[r.raised_by], at: r.submitted_at, due: s.due_at, recommend: s.part === 'R' }, view);
  }).filter(function (x) { return ['submitted', 'in_review'].indexOf((Store.get('wf.approval_request', Store.get('wf.approval_step', x.stepId).approval_request_id) || {}).status) >= 0; });
}

function apiApprovalDecide_(p, user) {
  var s = Store.get('wf.approval_step', p.stepId);
  if (!s || s.assignee_user_id !== user.id) throw new DtError('no_access', 'msg.no_access');
  if (s.decision) throw new DtError('invalid', 'Already decided');
  var r = Store.get('wf.approval_request', s.approval_request_id);
  if (['submitted', 'in_review'].indexOf(r.status) < 0) throw new DtError('invalid', 'This request is already ' + r.status);
  if (r.raised_by === user.id) throw new DtError('sod', 'msg.own_approval');
  if (['approve', 'reject', 'return'].indexOf(p.decision) < 0) throw new DtError('invalid', 'Pick approve, reject or return');
  if (p.decision !== 'approve' && !String(p.comment || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'comment', message: 'Say why, so the sender can fix it' }]);
  var tt = Store.get('mdm.transaction_type', r.transaction_type_id);
  var out = {};
  var src = dtApprovalSource_(r.source_table);   // each module decides what approval means for its documents
  Tx.run('approval_decide', user, function (tx) {
    var now = new Date();
    tx.update('wf.approval_step', s.id, { decision: p.decision, comment: p.comment || '', decided_at: now }, p.version);
    Store.find('wf.approval_step', function (x) { return x.approval_request_id === r.id && x.id !== s.id && !x.decision; }).forEach(function (x) {
      tx.update('wf.approval_step', x.id, { decision: 'noted', comment: 'Decided by ' + user.name, decided_at: now });
    });
    out.result = src.decide(tx, user, r, p.decision, p.comment || '', now);
    tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: r.raised_by, channel: 'in_app', template: 'approval_' + p.decision,
      body: tt.name + ' ' + (out.result.no || '') + ': ' + p.decision + (p.comment ? ' · ' + p.comment : ''), link: src.link, delivery_status: 'sent', sent_at: now });
  });
  return { result: out.result, waiting: apiApprovals_({}, user) };
}
