/**
 * Drop 8.4: recruitment, rebuilt from the HRMS applicant tracking system (ATS project: Requisitions, Applicants, StageMovement,
 * Scorecards, ExternalUsers, OfferLetters, Onboarding, PortalApi, Whatsapp, Reports) on the DigiTrans core.
 *
 * Requisition → candidates → stages → interviews and scorecards → offer → acceptance → joining (the employee is made) → onboarding.
 *  - A requisition is raised by HR or by the line manager of the position (the holder of the position it reports to), for an open
 *    position with vacancies; someone other than the raiser with hr.requisition.approve approves it (the owner included: no
 *    exemption). Filled is counted from candidates who joined, never stored as a running total.
 *  - Candidates only against an approved requisition with places left. The same phone applying again is a warning, not a block,
 *    with the cooling period after a rejection (a keyed hash of the phone survives anonymisation).
 *  - Ten stages, one at a time, forward or back, each move with an outcome. A no-show is recorded without moving. Reject (with a
 *    reason) closes from any stage; hold parks; reopen undoes either, logged. From offer discussion on, the stages move only by
 *    the offer, its answer and the joining.
 *  - Interviews: scheduled with an employee or an outside interviewer; one scorecard per interviewer per stage (sending again
 *    corrects it). The line manager who raised the requisition must score before an offer, and their reject closes the candidacy.
 *  - Outside interviewers get an expiring invitation link — no account, no password. They accept confidentiality first, then see
 *    only the candidates assigned to them (name, position, stage, CV) and their own scorecard; never salary, notes or the pipeline.
 *  - The candidate's link (invite-only, expiring, a new one stops the old) shows a fixed list of fields: the stage in plain words,
 *    the current offer letter and its answer, their preferences and CV. Their data is used only after they agree (consent).
 *  - Offers: monthly salary components; take-home, statutory deductions, employer contributions and cost to company worked out by
 *    the payroll rules on the day and frozen. Above the requisition's range (setting rec.offer_approval) the Owner or GM approves.
 *    A revision is a new version; the earlier is superseded. The letter is made from the OFFER_LETTER template as a PDF.
 *  - Accepting creates the onboarding checklist (from mdm.onboarding_item at that moment). Joining makes the employee (with the
 *    one-time sign-in), the approved salary from the offer, and links the checklist.
 *  - Messages are prepared from templates as WhatsApp click-to-chat links; the log says link opened or copied, never sent.
 */
var REC_STAGES_ = ['applied', 'screening', 'phone_screen', 'interview_1', 'interview_2', 'reference_check', 'offer_discussion', 'offer_issued', 'offer_response', 'joined'];
var REC_MANUAL_LAST_ = 'offer_discussion';
var REC_CLOSED_ = ['rejected', 'joined', 'withdrawn', 'expired'];
var REC_STAGE_LABEL_ = { applied: 'Application received', screening: 'Screening', phone_screen: 'Phone call', interview_1: 'Interview 1', interview_2: 'Interview 2', reference_check: 'Reference check',
  offer_discussion: 'Offer discussion', offer_issued: 'Offer sent', offer_response: 'Offer answered', joined: 'Joined' };
var RECRUIT_ACTIONS = {
  'rec.home': { fn: function (p, u) { return apiRecHome_(p, u); }, self: true },
  'rec.reqSave': { fn: function (p, u) { return apiRecReqSave_(p, u); }, self: true },
  'rec.reqDecide': { fn: function (p, u) { return apiRecReqDecide_(p, u); } },   // Drop 20.3: the department head, HR or management, by the request's stage
  'rec.reqClose': { fn: function (p, u) { return apiRecReqClose_(p, u); }, self: true },
  'rec.check': { fn: function (p, u) { return apiRecCheck_(p, u); }, p: 'hr.candidate.create' },
  'rec.candSave': { fn: function (p, u) { return apiRecCandSave_(p, u); }, any: ['hr.candidate.create', 'hr.candidate.edit'] },
  'rec.cand': { fn: function (p, u) { return apiRecCand_(p, u); }, self: true },
  'rec.move': { fn: function (p, u) { return apiRecMove_(p, u); }, p: 'hr.candidate.edit' },
  'rec.schedule': { fn: function (p, u) { return apiRecSchedule_(p, u); }, p: 'hr.candidate.edit' },
  'rec.close': { fn: function (p, u) { return apiRecClose_(p, u); }, p: 'hr.candidate.edit' },
  'rec.portalLink': { fn: function (p, u) { return apiRecPortalLink_(p, u); }, p: 'hr.candidate.edit' },
  'rec.cvAdd': { fn: function (p, u) { return apiRecCvAdd_(p, u); }, p: 'hr.candidate.edit' },
  'rec.cvGet': { fn: function (p, u) { return apiRecCvGet_(p, u); }, self: true },
  'rec.score': { fn: function (p, u) { return apiRecScore_(p, u); }, self: true },
  'rec.consent': { fn: function (p, u) { return apiRecConsent_(p, u); }, p: 'hr.candidate.edit' },
  'rec.extList': { fn: function (p, u) { return apiRecExtList_(p, u); }, p: 'hr.external_interviewer.view' },
  'rec.extSave': { fn: function (p, u) { return apiRecExtSave_(p, u); }, any: ['hr.external_interviewer.create', 'hr.external_interviewer.edit'] },
  'rec.extLink': { fn: function (p, u) { return apiRecExtLink_(p, u); }, p: 'hr.external_interviewer.edit' },
  'rec.estimate': { fn: function (p, u) { return apiRecEstimate_(p, u); }, any: ['hr.offer.create', 'hr.offer.view'] },
  'rec.offerIssue': { fn: function (p, u) { return apiRecOfferIssue_(p, u); }, p: 'hr.offer.create' },
  'rec.offerDecide': { fn: function (p, u) { return apiRecOfferDecide_(p, u); }, p: 'hr.offer.approve' },
  'rec.offerResponse': { fn: function (p, u) { return apiRecOfferResponse_(p, u); }, p: 'hr.offer.edit' },
  'rec.offerRevoke': { fn: function (p, u) { return apiRecOfferRevoke_(p, u); }, p: 'hr.offer.edit' },
  'rec.offerPdf': { fn: function (p, u) { return apiRecOfferPdf_(p, u); }, p: 'hr.offer.view' },
  'rec.join': { fn: function (p, u) { return apiRecJoin_(p, u); }, p: 'hr.candidate.join' },
  'rec.task': { fn: function (p, u) { return apiRecTask_(p, u); }, self: true },
  'rec.taskAdd': { fn: function (p, u) { return apiRecTaskAdd_(p, u); }, p: 'hr.onboarding_task.edit' },
  'rec.draft': { fn: function (p, u) { return apiRecDraft_(p, u); }, any: ['hr.candidate.edit', 'hr.candidate_message.create'] },
  'rec.logMessage': { fn: function (p, u) { return apiRecLogMessage_(p, u); }, any: ['hr.candidate.edit', 'hr.candidate_message.create'] },
  'rec.templates': { fn: function (p, u) { return apiRecTemplates_(p, u); }, p: 'mdm.message_template.view' },
  'rec.templateSave': { fn: function (p, u) { return apiRecTemplateSave_(p, u); }, p: 'mdm.message_template.edit' },
  'rec.onbItemSave': { fn: function (p, u) { return apiRecOnbItemSave_(p, u); }, any: ['mdm.onboarding_item.create', 'mdm.onboarding_item.edit'] },
  'rec.report': { fn: function (p, u) { return apiRecReport_(p, u); }, p: 'hr.candidate.view' }
};

/* ---------------------------------------------------------------- helpers */
/** Who sees the Recruitment tile: recruitment people and approvers, line managers of a position with a vacancy or a requisition they raised,
 *  and anyone asked to interview. */
function dtRecTile_(u) {
  if (u.can('hr.candidate.view') || u.can('hr.requisition.approve') || u.can('hr.requisition.create') || u.can('hr.offer.approve')) return true;
  if (Store.find('hr.requisition', function (r) { return r.raised_by === u.id; }).length) return true;
  var me = dtEmpOf_(u); if (!me) return false;
  if (Store.find('hr.candidate_stage_log', function (l) { return l.interviewer_employee_id === me.id; }).length) return true;
  if (!!me.position_id && Store.find('mdm.position', function (pos) { return pos.reports_to_position_id === me.position_id && pos.status === 'open'; }).length > 0) return true;
  var md = me.position_id && Store.get('mdm.designation', (Store.get('mdm.position', me.position_id) || {}).designation_id);   // Drop 20.3: a department head
  return !!(md && dtBool_(md.is_department_head));
}
function dtRecStage_(s) { return REC_STAGES_.indexOf(s); }
function dtRecLabel_(s) { return REC_STAGE_LABEL_[s] || s; }
function dtRecHash_(t) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'dtrec|' + t, Utilities.Charset.UTF_8)); }
function dtRecPhoneHash_(companyId, e164) { return dtRecHash_('ph|' + companyId + '|' + String(e164 || '').replace(/\D/g, '')); }
function dtAppUrl_(user) {
  var u = dtSetting_(user, 'rec.app_url', '');
  if (u) return u;
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}
function dtRecUser_(id) { var u = id ? Store.get('mdm.user', id) : null; return u ? u.display_name || '' : ''; }
function dtRecPos_(req) { var pos = Store.get('mdm.position', req.position_id), des = pos ? Store.get('mdm.designation', pos.designation_id) : null; return { pos: pos, des: des, title: dtPosTitle_(pos), dept: des ? des.department_code : '' }; }
function dtRecDeptName_(code) { var d = Store.find('mdm.department', function (x) { return x.code === code; })[0]; return d ? d.name : code; }
function dtRecCompany_() { var c = dtCompanyNow_(); return c.trade_name || c.legal_name || ''; }
/** People holding a position now. */
function dtPosHolders_(posId) { return Store.find('mdm.employee', function (e) { return e.position_id === posId && dtActiveEmp_(e) && !e.deleted_at; }); }
/** The line manager of a position: whoever holds the position it reports to. */
function dtPosLineManagers_(pos) { return pos && pos.reports_to_position_id ? dtPosHolders_(pos.reports_to_position_id) : []; }
function dtRecIsLineManager_(user, pos) { var me = dtEmpOf_(user); return !!me && dtPosLineManagers_(pos).some(function (e) { return e.id === me.id; }); }
function dtRecJoined_(reqId) { return Store.find('hr.candidate', function (c) { return c.requisition_id === reqId && c.status === 'joined'; }).length; }
function dtRecOpenPlaces_(req) { return Math.max(0, dtNum_(req.headcount) - dtRecJoined_(req.id)); }
/** Vacancies of a position: its headcount less holders, less places still open on other live requisitions. */
function dtPosVacancies_(pos, exceptReqId, idx) {
  // HR app (Task 7): idx {holders: {positionId: [employees]}, reqs: {positionId: [live requisitions]}, joined: {requisitionId: n}} read once by report 16.03
  var reqs = idx ? (idx.reqs[pos.id] || []) : Store.find('hr.requisition', function (r) { return r.position_id === pos.id && (r.status === 'pending' || r.status === 'approved'); });
  var open = 0; reqs.filter(function (r) { return r.id !== exceptReqId; }).forEach(function (r) { open += idx ? Math.max(0, dtNum_(r.headcount) - (idx.joined[r.id] || 0)) : dtRecOpenPlaces_(r); });
  return Math.max(0, dtNum_(pos.headcount) - (idx ? (idx.holders[pos.id] || []).length : dtPosHolders_(pos.id).length) - open);
}
function dtRecCriteria_(user, req) { return String((req && req.criteria) || dtSetting_(user, 'rec.criteria', 'Relevant experience|Role knowledge|Communication|Attitude and fit|Reliability')).split('|').map(function (s) { return s.trim(); }).filter(Boolean); }
function dtRecLog_(tx, user, cand, to, outcome, extra) {
  extra = extra || {};
  tx.insert('hr.candidate_stage_log', { candidate_id: cand.id, from_stage: cand.stage || '', to_stage: to, outcome: outcome, scheduled_at: extra.at || '', mode: extra.mode || '', venue: extra.venue || '',
    interviewer_employee_id: extra.interviewer || '', external_interviewer_id: extra.external || '', notes: extra.notes || '', changed_by: user ? user.id : '' });
}
/** May this user see the candidate: recruitment people; the line manager who raised the requisition; an interviewer assigned to them. */
function dtRecAccess_(user, cand) {
  if (user.can('hr.candidate.view')) return 'hr';
  var req = Store.get('hr.requisition', cand.requisition_id), me = dtEmpOf_(user);
  if (req && req.raised_by === user.id) return 'line';
  if (me && Store.find('hr.candidate_stage_log', function (l) { return l.candidate_id === cand.id && l.interviewer_employee_id === me.id; }).length) return 'panel';
  return '';
}
function dtRecCand_(id, user) { var c = Store.get('hr.candidate', id); if (!c || !dtRecAccess_(user, c)) throw new DtError('not_found', 'Not found'); return c; }

/* ---------------------------------------------------------------- outputs */
function dtRecReqOut_(r, user) {
  var p = dtRecPos_(r), joined = dtRecJoined_(r.id), sens = user && user.can('hr.requisition.view_sensitive') || (user && r.raised_by === user.id);
  return { id: r.id, version: r.version, no: r.requisition_no, positionId: r.position_id, position: p.title, department: dtRecDeptName_(p.dept), reason: r.reason, justification: r.justification, headcount: dtNum_(r.headcount),
    joined: joined, open: Math.max(0, dtNum_(r.headcount) - joined), type: r.employment_type, ctcMin: sens ? dtUnseal_(r.ctc_min) : '', ctcMax: sens ? dtUnseal_(r.ctc_max) : '', target: dtYmd_(r.target_join_date),
    criteria: r.criteria || '', status: r.status, raisedBy: dtRecUser_(r.raised_by), raisedById: r.raised_by, decidedBy: dtRecUser_(r.decided_by), decisionNote: r.decision_note || '',
    candidates: Store.find('hr.candidate', function (c) { return c.requisition_id === r.id; }).length, mine: user && r.raised_by === user.id,
    stage: r.status === 'pending' ? r.stage || 'top' : '', waitsOnMe: !!user && dtReqWaitsOn_(r, user), log: (dtPdJson_(r.stage_log) || []).map(function (x) { return { stage: x.stage, by: dtRecUser_(x.by), at: x.at, decision: x.decision, note: x.note || '' }; }) };
}
function dtRecCandRow_(c) {
  var req = Store.get('hr.requisition', c.requisition_id) || {}, p = req.id ? dtRecPos_(req) : { title: '' };
  return { id: c.id, version: c.version, no: c.candidate_no, name: c.full_name, phone: c.phone, email: c.email || '', position: p.title, requisitionId: c.requisition_id, requisitionNo: req.requisition_no || '',
    stage: c.stage, stageLabel: dtRecLabel_(c.stage), status: c.status, source: c.source, noShows: dtNum_(c.no_show_count), updated: c.updated_at || c.created_at };
}
/* ---------------------------------------------------------------- Drop 20.3: the hiring route */
/** Setting rec.requisition_route: top (management decides), head_top (the department head, then management), head_hr_top (head, HR, management). */
function dtReqRoute_(user) { var r = String(Config.setting(user.companyId, 'rec.requisition_route', 'top')); return ['top', 'head_top', 'head_hr_top'].indexOf(r) >= 0 ? r : 'top'; }
/** Is this person the head of the position's department: they hold a department-head designation of that department, or its head position. */
function dtRecIsDeptHead_(user, pos) {
  var me = dtEmpOf_(user), des = pos && Store.get('mdm.designation', pos.designation_id); if (!me || !des || !me.position_id) return false;
  var mine = Store.get('mdm.position', me.position_id), md = mine && Store.get('mdm.designation', mine.designation_id);
  if (md && dtBool_(md.is_department_head) && md.department_code === des.department_code) return true;
  var dept = Store.find('mdm.department', function (x) { return x.code === des.department_code; })[0];
  return !!(dept && dept.head_position_id && dept.head_position_id === me.position_id);
}
/** Does the department of a position have a head who is not the raiser. */
function dtRecHasHead_(pos, raiserId) {
  var des = Store.get('mdm.designation', pos.designation_id); if (!des) return false;
  return Store.find('mdm.position', function (x) { var d = Store.get('mdm.designation', x.designation_id); return d && dtBool_(d.is_department_head) && d.department_code === des.department_code && x.status !== 'abolished'; })
    .some(function (x) { return dtPosHolders_(x.id).some(function (e) { var u = dtUserOfEmp_(e); return u && u.id !== raiserId; }); });
}
/** The stage after this one on the route (head skipped when the raiser is the head or there is none; HR skipped when HR raised it). */
function dtReqNext_(user, pos, raiser, from) {
  var route = dtReqRoute_(user), order = route === 'top' ? ['top'] : route === 'head_top' ? ['head', 'top'] : ['head', 'hr', 'top'];
  var i = from ? order.indexOf(from) + 1 : 0;
  for (; i < order.length; i++) {
    if (order[i] === 'head' && (dtRecIsDeptHead_(raiser, pos) || !dtRecHasHead_(pos, raiser.id))) continue;
    if (order[i] === 'hr' && raiser.can('hr.requisition.create')) continue;
    return order[i];
  }
  return '';
}
/** Does this request wait for this person now. */
function dtReqWaitsOn_(r, user) {
  if (r.status !== 'pending' || r.raised_by === user.id) return false;
  var st = r.stage || 'top', pos = Store.get('mdm.position', r.position_id);
  return st === 'head' ? dtRecIsDeptHead_(user, pos) : st === 'hr' ? user.can('hr.requisition.create') : user.can('hr.requisition.approve');
}
/** The people who decide a request at a stage. */
function dtReqDeciders_(user, r, st) {
  var pos = Store.get('mdm.position', r.position_id);
  var list = st === 'head' ? Store.find('mdm.user', function (u) { return u.status === 'active' && dtRecIsDeptHead_({ id: u.id }, pos); }) : dtUsersWith_(user, st === 'hr' ? 'hr.requisition.create' : 'hr.requisition.approve');
  return list.filter(function (u) { return u.id !== r.raised_by; });
}
function apiRecHome_(p, user) {
  var me = dtEmpOf_(user), hr = user.can('hr.candidate.view'), out = { can: {
    raise: user.can('hr.requisition.create'), approve: user.can('hr.requisition.approve'), candidates: hr, add: user.can('hr.candidate.create'), edit: user.can('hr.candidate.edit'),
    offer: user.can('hr.offer.create'), offerApprove: user.can('hr.offer.approve'), join: user.can('hr.candidate.join'), external: user.can('hr.external_interviewer.view'),
    templates: user.can('mdm.message_template.view'), report: hr } };
  // requisitions: HR and approvers see all; a line manager sees the ones they raised
  out.requisitions = Store.find('hr.requisition', function (r) { return hr || out.can.approve || r.raised_by === user.id || dtReqWaitsOn_(r, user) || dtRecIsDeptHead_(user, Store.get('mdm.position', r.position_id)); })
    .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }).map(function (r) { return dtRecReqOut_(r, user); });
  out.waitingRequisitions = out.requisitions.filter(function (r) { return r.waitsOnMe; });
  out.route = dtReqRoute_(user);
  out.waitingOffers = out.can.offerApprove ? Store.find('hr.offer', function (o) { return o.status === 'pending_approval' && o.issued_by !== user.id; }).map(function (o) { var c = Store.get('hr.candidate', o.candidate_id) || {}; return { id: o.id, candidateId: c.id, name: c.full_name, rowVersion: o.version, version: dtNum_(o.offer_version) }; }) : [];
  // positions this user may raise a requisition for
  out.positions = Store.find('mdm.position', function (pos) { return pos.status === 'open' && (out.can.raise || dtRecIsLineManager_(user, pos) || dtRecIsDeptHead_(user, pos)); })
    .map(function (pos) { return { id: pos.id, title: dtPosTitle_(pos), vacancies: dtPosVacancies_(pos) }; }).filter(function (x) { return x.vacancies > 0; });
  out.can.raise = out.can.raise || out.positions.length > 0;
  if (hr) out.candidates = Store.find('hr.candidate', function (c) { return !c.anonymised_at && (p.all || REC_CLOSED_.indexOf(c.status) < 0 || c.status === 'joined' && Store.find('hr.onboarding_task', function (t) { return t.candidate_id === c.id && t.status === 'pending' && dtBool_(t.required); }).length); })
    .sort(function (a, b) { return new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at); }).map(dtRecCandRow_);
  // my interviews: candidates where I am the interviewer, or of requisitions I raised
  var mine = {};
  if (me) Store.find('hr.candidate_stage_log', function (l) { return l.interviewer_employee_id === me.id && l.outcome === 'scheduled'; }).forEach(function (l) { mine[l.candidate_id] = l; });
  Store.find('hr.requisition', function (r) { return r.raised_by === user.id; }).forEach(function (r) { Store.find('hr.candidate', function (c) { return c.requisition_id === r.id; }).forEach(function (c) { if (!mine[c.id]) mine[c.id] = true; }); });
  out.interviews = Object.keys(mine).map(function (id) { return Store.get('hr.candidate', id); }).filter(function (c) { return c && REC_CLOSED_.indexOf(c.status) < 0; }).map(function (c) {
    var row = dtRecCandRow_(c), l = mine[c.id], scored = me ? Store.find('hr.interview', function (i) { return i.candidate_id === c.id && i.stage === c.stage && i.interviewer_employee_id === me.id; }).length > 0 : false;
    row.at = l && l.scheduled_at ? new Date(l.scheduled_at).toISOString() : ''; row.scored = scored; return row;
  });
  out.employees = (out.can.edit) ? Store.find('mdm.employee', function (e) { return dtActiveEmp_(e); }).map(function (e) { return { id: e.id, name: dtEmpName_(e), code: e.employee_code }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }) : [];
  out.reasons = Store.find('mdm.reason_code', function (r) { return r.kind === 'candidate_rejection' && dtBool_(r.active); }).map(function (r) { return { code: r.code, label: r.label }; });
  return out;
}

/* ---------------------------------------------------------------- requisitions */
function apiRecReqSave_(p, user) {
  var old = p.id ? Store.get('hr.requisition', p.id) : null; if (p.id && (!old || old.status !== 'returned' || old.raised_by !== user.id)) throw new DtError('invalid', 'Only a request sent back to you can be sent again');
  var pos = Store.get('mdm.position', p.positionId), errs = [];
  if (!pos || pos.status !== 'open') throw new DtError('invalid', 'invalid', [{ field: 'positionId', message: 'Pick an open position' }]);
  if (!user.can('hr.requisition.create') && !dtRecIsLineManager_(user, pos) && !dtRecIsDeptHead_(user, pos)) throw new DtError('no_access', 'Only HR, the line manager of the position or the department head can ask to hire for it');
  var n = Math.round(Number(p.headcount)), vac = dtPosVacancies_(pos, old ? old.id : undefined);
  if (!(n >= 1)) errs.push({ field: 'headcount', message: 'At least 1' }); else if (n > vac) errs.push({ field: 'headcount', message: vac ? 'The position has ' + vac + ' vacancy(ies)' : 'The position has no vacancy: its headcount is full or already being hired for' });
  if (['new', 'replacement', 'backfill'].indexOf(p.reason) < 0) errs.push({ field: 'reason', message: 'Pick the reason' });
  if (!String(p.justification || '').trim()) errs.push({ field: 'justification', message: 'Say why the person is needed' });
  if (dtChoices_('hr.requisition', 'employment_type').indexOf(p.type) < 0) errs.push({ field: 'type', message: 'Pick one' });
  var mn = p.ctcMin === '' || p.ctcMin == null ? '' : Number(p.ctcMin), mx = p.ctcMax === '' || p.ctcMax == null ? '' : Number(p.ctcMax);
  if ((mn !== '' && (isNaN(mn) || mn < 0)) || (mx !== '' && (isNaN(mx) || mx < 0)) || (mn !== '' && mx !== '' && mx < mn)) errs.push({ field: 'ctcMax', message: 'Check the range' });
  var tgt = p.target ? dtDateIn_(p.target) : ''; if (tgt === 'bad') errs.push({ field: 'target', message: 'Check the date' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var saved, stage = dtReqNext_(user, pos, user, '') || 'top';
  Tx.run(old ? 'requisition_resend' : 'requisition_raise', user, function (tx) {
    var row = { position_id: pos.id, reason: p.reason, justification: String(p.justification).trim(), headcount: n, employment_type: p.type,
      ctc_min: mn === '' ? '' : Crypto.enc(String(mn)), ctc_max: mx === '' ? '' : Crypto.enc(String(mx)), target_join_date: tgt || '', criteria: String(p.criteria || '').trim(), status: 'pending', stage: stage };
    if (old) { tx.update('hr.requisition', old.id, Object.assign(row, { stage_log: (dtPdJson_(old.stage_log) || []).concat([{ stage: 'raised', by: user.id, at: new Date().toISOString(), decision: 'resent', note: '' }]) }), p.version); saved = Object.assign({}, old, row); }
    else saved = tx.insert('hr.requisition', Object.assign(row, { requisition_no: Numbers.next(tx, user, 'requisition'), raised_by: user.id, stage_log: [] }));
    dtReqDeciders_(user, saved, stage).forEach(function (u) { dtNotify_(tx, u.id, (user.name || '') + ' asks to hire ' + n + ' ' + dtPosTitle_(pos) + ' (' + saved.requisition_no + '). Please decide.', 'recruitment'); });
  });
  return apiRecHome_({}, user);
}
function apiRecReqDecide_(p, user) {
  var r = Store.get('hr.requisition', p.id), note = String(p.note || '').trim();
  if (!r || r.status !== 'pending') throw new DtError('not_found', 'Nothing waiting');
  if (r.raised_by === user.id) throw new DtError('no_access', 'Someone other than the person who raised it must approve the requisition');
  if (!dtReqWaitsOn_(r, user)) throw new DtError('no_access', 'msg.no_access');
  if (['approve', 'reject', 'return'].indexOf(p.decision) < 0) throw new DtError('invalid', 'Approve, send back or turn down');
  if (p.decision !== 'approve' && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  var pos = Store.get('mdm.position', r.position_id), ru = Store.get('mdm.user', r.raised_by), raiser = ru ? Auth.context(ru, Store.get('mdm.company', user.companyId)) : null, st = r.stage || 'top';
  var next = p.decision === 'approve' ? dtReqNext_(user, pos, raiser || { id: r.raised_by, can: function () { return false; } }, st) : '';
  if (p.decision === 'approve' && !next && dtNum_(r.headcount) > dtPosVacancies_(pos, r.id)) throw new DtError('invalid', 'The position no longer has that many vacancies');
  Tx.run('requisition_decide', user, function (tx) {
    var log = (dtPdJson_(r.stage_log) || []).concat([{ stage: st, by: user.id, at: new Date().toISOString(), decision: p.decision, note: note }]);
    if (p.decision === 'approve' && next) {
      tx.update('hr.requisition', r.id, { stage: next, stage_log: log }, p.version);
      dtReqDeciders_(user, r, next).forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Requisition ' + r.requisition_no + ' (' + dtPosTitle_(pos) + ') waits for you.', 'recruitment'); });
      dtNotify_(tx, r.raised_by, 'Requisition ' + r.requisition_no + ' agreed by ' + (user.name || '') + ', now with ' + (next === 'hr' ? 'HR' : 'management') + '.', 'recruitment');
      return;
    }
    var status = p.decision === 'approve' ? 'approved' : p.decision === 'return' ? 'returned' : 'rejected';
    tx.update('hr.requisition', r.id, { status: status, stage: '', stage_log: log, decided_by: user.id, decided_at: new Date(), decision_note: note }, p.version);
    dtNotify_(tx, r.raised_by, 'Requisition ' + r.requisition_no + (status === 'approved' ? ' approved: recruitment can start.' : status === 'returned' ? ' sent back to you: ' + note : ' turned down: ' + note), 'recruitment');
    if (status === 'approved') dtUsersWith_(user, 'hr.candidate.create').forEach(function (u) { if (u.id !== r.raised_by && u.id !== user.id) dtNotify_(tx, u.id, 'Requisition ' + r.requisition_no + ' approved: add candidates.', 'recruitment'); });
  });
  return apiRecHome_({}, user);
}
function apiRecReqClose_(p, user) {
  var r = Store.get('hr.requisition', p.id), note = String(p.note || '').trim();
  if (!r || ['pending', 'approved'].indexOf(r.status) < 0) throw new DtError('invalid', 'Only a live requisition can be closed');
  if (r.raised_by !== user.id && !user.can('hr.requisition.edit')) throw new DtError('no_access', 'msg.no_access');
  if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  Tx.run('requisition_close', user, function (tx) { tx.update('hr.requisition', r.id, { status: 'closed', closed_note: note }, p.version); });
  return apiRecHome_({}, user);
}

/* ---------------------------------------------------------------- candidates */
/** A phone as typed: with a + it is read as international (the country from its code), otherwise as Indian. */
function dtRecPhone_(raw) { return dtIntlPhone_(String(raw || '').trim().charAt(0) === '+' ? dtCountryOfPhone_(raw) : 'IN', raw, DT_COUNTRIES_BY_CODE_()); }
function dtCountryOfPhone_(raw) { var d = String(raw).replace(/\D/g, ''), all = DT_COUNTRIES_BY_CODE_(), best = 'IN', len = 0; Object.keys(all).forEach(function (k) { var dc = String(all[k].dial_code); if (d.indexOf(dc) === 0 && dc.length > len) { best = k; len = dc.length; } }); return best; }
function DT_COUNTRIES_BY_CODE_() { if (DT_COUNTRIES_BY_CODE_._m) return DT_COUNTRIES_BY_CODE_._m; var m = {}; Store.all('mdm.country').forEach(function (c) { m[c.code] = c; }); return (DT_COUNTRIES_BY_CODE_._m = m); }
/** rec.check {phone, name}: earlier applications by the same phone (or name), and whether a rejection's cooling period is still running. */
function apiRecCheck_(p, user) {
  var ph = dtRecPhone_(p.phone), hash = ph.e164 ? dtRecPhoneHash_(user.companyId, ph.e164) : '', name = String(p.name || '').trim().toLowerCase();
  var hits = Store.find('hr.candidate', function (c) { return (hash && c.phone_hash === hash) || (name && String(c.full_name).toLowerCase() === name); }).map(function (c) {
    var req = Store.get('hr.requisition', c.requisition_id) || {};
    return { id: c.id, no: c.candidate_no, name: c.anonymised_at ? '(removed)' : c.full_name, position: req.id ? dtRecPos_(req).title : '', status: c.status, reason: c.rejection_reason || '', applied: dtYmd_(c.created_at), on: hash && c.phone_hash === hash ? 'phone' : 'name' };
  });
  var cool = dtPayNum_(user, 'rec.cooling_months', 6), warn = '';
  hits.filter(function (h) { return h.status === 'rejected' && h.on === 'phone'; }).forEach(function (h) {
    var until = dtYmdDate_(h.applied); until.setMonth(until.getMonth() + cool);
    if (new Date(dtAttNow_()) < until) warn = 'Turned down on an application of ' + h.applied + '; the ' + cool + '-month waiting period runs until ' + dtYmd_(until) + '.';
  });
  return { matches: hits, coolingWarning: warn, phone: ph.e164 || '', phoneError: ph.error || '' };
}
function apiRecCandSave_(p, user) {
  var old = p.id ? Store.get('hr.candidate', p.id) : null, errs = [];
  if (old && !user.can('hr.candidate.edit')) throw new DtError('no_access', 'msg.no_access');
  if (!old && !user.can('hr.candidate.create')) throw new DtError('no_access', 'msg.no_access');
  if (old && old.anonymised_at) throw new DtError('invalid', 'This record was anonymised');
  var req = Store.get('hr.requisition', old ? old.requisition_id : p.requisitionId);
  if (!req) errs.push({ field: 'requisitionId', message: 'Pick the requisition' });
  else if (!old && req.status !== 'approved') errs.push({ field: 'requisitionId', message: 'Only an approved requisition takes candidates' });
  else if (!old && !dtRecOpenPlaces_(req)) errs.push({ field: 'requisitionId', message: 'Every place on this requisition is filled' });
  var name = String(p.name || '').trim(); if (!name) errs.push({ field: 'name', message: 'msg.required' });
  var ph = dtRecPhone_(p.phone); if (ph.error) errs.push({ field: 'phone', message: ph.error });
  var email = String(p.email || '').trim(); if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errs.push({ field: 'email', message: 'Check the email' });
  if (dtChoices_('hr.candidate', 'source').indexOf(p.source) < 0) errs.push({ field: 'source', message: 'Pick where they came from' });
  if (p.relocation && ['yes', 'no', 'negotiable'].indexOf(p.relocation) < 0) errs.push({ field: 'relocation', message: 'Pick one' });
  var num = function (k) { var v = p[k]; if (v === '' || v == null) return ''; v = Number(v); if (isNaN(v) || v < 0) { errs.push({ field: k, message: 'A number of 0 or more' }); return ''; } return v; };
  var cur = num('currentCtc'), exp = num('expectedCtc'), nd = num('noticeDays');
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var hash = dtRecPhoneHash_(user.companyId, ph.e164), prev = Store.find('hr.candidate', function (c) { return c.phone_hash === hash && (!old || c.id !== old.id); }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); })[0];
  var vals = { full_name: name, phone: ph.e164, phone_hash: hash, email: email, source: p.source, referred_by_employee_id: p.referredBy || '', agency_name: String(p.agency || '').trim(),
    current_ctc: cur === '' ? '' : Crypto.enc(String(cur)), expected_ctc: exp === '' ? '' : Crypto.enc(String(exp)), notice_days: nd, current_location: String(p.location || '').trim(), relocation: p.relocation || '', notes: String(p.notes || '').trim() };
  var saved;
  Tx.run(old ? 'candidate_edit' : 'candidate_add', user, function (tx) {
    if (old) { tx.update('hr.candidate', old.id, vals, p.version); saved = old; }
    else {
      saved = tx.insert('hr.candidate', Object.assign(vals, { candidate_no: Numbers.next(tx, user, 'candidate'), requisition_id: req.id, previous_candidate_id: prev ? prev.id : '', stage: 'applied', status: 'active', no_show_count: 0, created_by: user.id, preferences: '' }));
      dtRecLog_(tx, user, { id: saved.id, stage: '' }, 'applied', 'scheduled', { notes: 'Application recorded' + (prev ? ' (applied before: ' + prev.candidate_no + ')' : '') });
    }
  });
  return apiRecCand_({ id: saved.id }, user);
}
/** One candidate. Recruitment people see everything (salary figures with the sensitive right); the line manager and interviewers see the
 *  candidate, the stages, the scorecards and their own scorecard form — never HR's notes or salary. */
function apiRecCand_(p, user) {
  var c = dtRecCand_(p.id, user), access = dtRecAccess_(user, c), req = Store.get('hr.requisition', c.requisition_id) || {}, rp = req.id ? dtRecPos_(req) : {}, me = dtEmpOf_(user), hr = access === 'hr';
  var sens = hr && user.can('hr.candidate.view_sensitive');
  var out = dtRecCandRow_(c);
  Object.assign(out, { requisition: req.id ? dtRecReqOut_(req, user) : null, department: rp.dept ? dtRecDeptName_(rp.dept) : '', access: access, referredBy: c.referred_by_employee_id ? dtEmpName_(Store.get('mdm.employee', c.referred_by_employee_id)) : '',
    referredById: c.referred_by_employee_id || '', agency: c.agency_name || '', noticeDays: c.notice_days === '' ? '' : dtNum_(c.notice_days), location: c.current_location || '', relocation: c.relocation || '',
    preferences: dtPayJson_(c.preferences, {}), cv: c.cv_file_ref ? { name: c.cv_file_name } : null, previous: c.previous_candidate_id ? (Store.get('hr.candidate', c.previous_candidate_id) || {}).candidate_no : '',
    rejectionReason: c.rejection_reason || '', rejectionNote: hr ? c.rejection_note || '' : '', consent: c.consent_at ? new Date(c.consent_at).toISOString() : '', employeeId: c.employee_id || '',
    currentCtc: sens ? dtUnseal_(c.current_ctc) : '', expectedCtc: sens ? dtUnseal_(c.expected_ctc) : '', notes: hr ? c.notes || '' : '', criteria: dtRecCriteria_(user, req),
    portal: hr ? { active: !!c.portal_token_hash && dtYmd_(c.portal_expires_on) >= dtIstYmd_(dtAttNow_()), expires: dtYmd_(c.portal_expires_on) } : null });
  out.log = Store.find('hr.candidate_stage_log', function (l) { return l.candidate_id === c.id; }).sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); }).map(function (l) {
    var iv = l.interviewer_employee_id ? dtEmpName_(Store.get('mdm.employee', l.interviewer_employee_id)) : l.external_interviewer_id ? ((Store.get('hr.external_interviewer', l.external_interviewer_id) || {}).full_name || '') + ' (outside)' : '';
    return { from: l.from_stage, to: l.to_stage, toLabel: dtRecLabel_(l.to_stage), outcome: l.outcome, at: l.scheduled_at ? new Date(l.scheduled_at).toISOString() : '', mode: l.mode || '', venue: l.venue || '', interviewer: iv,
      notes: hr ? l.notes || '' : '', by: l.changed_by ? dtRecUser_(l.changed_by) : 'Candidate', on: new Date(l.created_at).toISOString() };
  });
  out.scorecards = Store.find('hr.interview', function (i) { return i.candidate_id === c.id; }).map(function (i) {
    var who = i.interviewer_employee_id ? dtEmpName_(Store.get('mdm.employee', i.interviewer_employee_id)) : ((Store.get('hr.external_interviewer', i.external_interviewer_id) || {}).full_name || '') + ' (outside)';
    return { id: i.id, stage: i.stage, stageLabel: dtRecLabel_(i.stage), who: who, mine: !!me && i.interviewer_employee_id === me.id, role: i.panel_role, scores: dtPayJson_(i.criteria_scores, {}), average: dtNum_(i.average), recommendation: i.recommendation, comments: i.comments || '', at: new Date(i.submitted_at).toISOString() };
  });
  if (hr && user.can('hr.offer.view')) out.offers = Store.find('hr.offer', function (o) { return o.candidate_id === c.id; }).sort(function (a, b) { return dtNum_(b.offer_version) - dtNum_(a.offer_version); }).map(function (o) { return dtRecOfferOut_(o, sens); });
  out.tasks = Store.find('hr.onboarding_task', function (t) { return t.candidate_id === c.id; }).sort(function (a, b) { return dtNum_(a.sort_order) - dtNum_(b.sort_order); }).map(function (t) {
    return { id: t.id, version: t.version, category: t.category, task: t.task, required: dtBool_(t.required), owner: t.owner_role, status: t.status, doneBy: dtRecUser_(t.done_by), doneAt: t.done_at ? new Date(t.done_at).toISOString() : '', note: t.note || '', mine: dtRecTaskMine_(user, t, c) };
  });
  if (hr) out.messages = Store.find('hr.candidate_message', function (m) { return m.candidate_id === c.id; }).map(function (m) { return { template: m.template_code, text: m.text, action: m.action, by: dtRecUser_(m.by_user), on: new Date(m.created_at).toISOString() }; });
  out.can = { edit: hr && user.can('hr.candidate.edit') && REC_CLOSED_.indexOf(c.status) < 0, reopen: hr && user.can('hr.candidate.edit') && ['rejected', 'withdrawn', 'expired'].indexOf(c.status) >= 0,
    score: REC_CLOSED_.indexOf(c.status) < 0 && (hr ? user.can('hr.interview.create') : true), offer: hr && user.can('hr.offer.create') && REC_CLOSED_.indexOf(c.status) < 0 && dtRecStage_(c.stage) >= dtRecStage_('offer_discussion') && c.stage !== 'joined',
    join: user.can('hr.candidate.join') && c.stage === 'offer_response' && c.status === 'offered' && Store.find('hr.offer', function (o) { return o.candidate_id === c.id && o.status === 'accepted'; }).length > 0, message: hr && user.can('hr.candidate.edit') };
  // Drop 19.90: HR can do on the candidate's behalf what the outside links do: record consent given on paper, in person or by e-mail,
  // and enter an outside interviewer's scorecard sent by e-mail or on paper
  out.can.consent = hr && user.can('hr.candidate.edit') && !c.consent_at && REC_CLOSED_.indexOf(c.status) < 0;
  out.outsideFor = hr && user.can('hr.interview.create') && REC_CLOSED_.indexOf(c.status) < 0 ? dtRecOutsideFor_(c) : [];
  if (out.can.offer) out.components = dtPayComponents_().map(function (x) { return { code: x.code, name: x.name, inWages: dtBool_(x.in_wages) }; });
  if (out.can.edit) { out.templates = Store.find('mdm.message_template', function (t) { return t.status === 'active' && t.audience !== 'letter'; }).map(function (t) { return { code: t.code, name: t.name, audience: t.audience }; });
    out.employees = Store.find('mdm.employee', function (e) { return dtActiveEmp_(e); }).map(function (e) { return { id: e.id, name: dtEmpName_(e) }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    out.outside = Store.find('hr.external_interviewer', function (x) { return x.status === 'active' && dtYmd_(x.expires_on) >= dtIstYmd_(dtAttNow_()); }).map(function (x) { return { id: x.id, name: x.full_name + (x.organisation ? ' · ' + x.organisation : '') }; });
    out.reasons = Store.find('mdm.reason_code', function (r) { return r.kind === 'candidate_rejection' && dtBool_(r.active); }).map(function (r) { return { code: r.code, label: r.label }; }); }
  return out;
}
/** rec.move {id, direction: forward|back, outcome, notes}: one stage at a time; a no-show records without moving. From offer discussion on, only
 *  the offer moves it. */
function apiRecMove_(p, user) {
  var c = dtRecCand_(p.id, user), i = dtRecStage_(c.stage), outcome = p.outcome, notes = String(p.notes || '').trim();
  if (REC_CLOSED_.indexOf(c.status) >= 0) throw new DtError('invalid', 'This candidacy is ' + dtWordOf_(c.status) + ': reopen it first');
  if (['passed', 'no_show', 'cleared'].indexOf(outcome) < 0) throw new DtError('invalid', 'invalid', [{ field: 'outcome', message: 'Pick how the stage went' }]);
  if (outcome === 'no_show') {
    Tx.run('candidate_no_show', user, function (tx) { tx.update('hr.candidate', c.id, { no_show_count: dtNum_(c.no_show_count) + 1 }, p.version); dtRecLog_(tx, user, c, c.stage, 'no_show', { notes: notes }); });
    return apiRecCand_({ id: c.id }, user);
  }
  var to = p.direction === 'back' ? i - 1 : i + 1;
  if (to < 0) throw new DtError('invalid', 'Already at the first stage');
  if (p.direction !== 'back' && i >= dtRecStage_(REC_MANUAL_LAST_)) throw new DtError('invalid', 'From offer discussion the candidate moves on by the offer: use Make an offer');
  if (p.direction === 'back' && i > dtRecStage_(REC_MANUAL_LAST_)) throw new DtError('invalid', 'Withdraw the offer to move back');
  Tx.run('candidate_move', user, function (tx) {
    tx.update('hr.candidate', c.id, { stage: REC_STAGES_[to], status: 'active' }, p.version);
    dtRecLog_(tx, user, c, REC_STAGES_[to], p.direction === 'back' ? 'cleared' : outcome, { notes: (p.direction === 'back' ? 'Moved back. ' : '') + notes });
  });
  return apiRecCand_({ id: c.id }, user);
}
/** rec.schedule {id, at, mode, venue, interviewerId | externalId, notes}: an interview or call for the current stage. */
function apiRecSchedule_(p, user) {
  var c = dtRecCand_(p.id, user), errs = [], at = p.at ? new Date(p.at) : null;
  if (REC_CLOSED_.indexOf(c.status) >= 0) throw new DtError('invalid', 'This candidacy is closed');
  if (!at || isNaN(at.getTime())) errs.push({ field: 'at', message: 'Pick the date and time' });
  if (['in_person', 'phone', 'video'].indexOf(p.mode) < 0) errs.push({ field: 'mode', message: 'Pick how' });
  var iv = p.interviewerId ? Store.get('mdm.employee', p.interviewerId) : null, ext = p.externalId ? Store.get('hr.external_interviewer', p.externalId) : null;
  if (p.interviewerId && (!iv || !dtActiveEmp_(iv))) errs.push({ field: 'interviewerId', message: 'Not found' });
  if (ext && (ext.status !== 'active' || dtYmd_(ext.expires_on) < dtIstYmd_(at || dtAttNow_()))) errs.push({ field: 'externalId', message: 'Their access has ended or ends before the interview' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('candidate_schedule', user, function (tx) {
    dtRecLog_(tx, user, c, c.stage, 'scheduled', { at: at, mode: p.mode, venue: String(p.venue || '').trim(), interviewer: iv ? iv.id : '', external: ext ? ext.id : '', notes: String(p.notes || '').trim() });
    if (ext) { var ids = String(ext.candidate_ids || '').split(',').filter(Boolean); if (ids.indexOf(c.id) < 0) { ids.push(c.id); tx.update('hr.external_interviewer', ext.id, { candidate_ids: ids.join(',') }); } }
    if (iv) dtNotifyEmp_(tx, iv.id, 'Please interview ' + c.full_name + ' (' + dtRecLabel_(c.stage) + ') on ' + Utilities.formatDate(at, 'Asia/Kolkata', 'dd MMM yyyy, hh:mm a') + '. Recruitment › My interviews.', 'recruitment');
  });
  return apiRecCand_({ id: c.id }, user);
}
/** rec.close {id, action: reject | hold | unhold | reopen | withdraw, reason?, note}. */
function apiRecClose_(p, user) {
  var c = dtRecCand_(p.id, user), note = String(p.note || '').trim(), ch = {}, outcome, msg;
  if (p.action === 'reject') {
    if (REC_CLOSED_.indexOf(c.status) >= 0) throw new DtError('invalid', 'Already closed');
    if (!Store.find('mdm.reason_code', function (r) { return r.kind === 'candidate_rejection' && r.code === p.reason; }).length) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Pick the reason' }]);
    ch = { status: 'rejected', rejection_reason: p.reason, rejection_note: note }; outcome = 'rejected';
  } else if (p.action === 'hold') { if (c.status !== 'active') throw new DtError('invalid', 'Only an active candidacy can be put on hold'); ch = { status: 'on_hold' }; outcome = 'on_hold'; }
  else if (p.action === 'unhold') { if (c.status !== 'on_hold') throw new DtError('invalid', 'Not on hold'); ch = { status: 'active' }; outcome = 'cleared'; }
  else if (p.action === 'withdraw') { if (REC_CLOSED_.indexOf(c.status) >= 0) throw new DtError('invalid', 'Already closed'); ch = { status: 'withdrawn' }; outcome = 'withdrawn'; }
  else if (p.action === 'reopen') {
    if (['rejected', 'withdrawn', 'expired'].indexOf(c.status) < 0) throw new DtError('invalid', 'Only a closed candidacy can be reopened');
    var req = Store.get('hr.requisition', c.requisition_id); if (!req || req.status !== 'approved' || !dtRecOpenPlaces_(req)) throw new DtError('invalid', 'The requisition has no places left');
    if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
    ch = { status: 'active', rejection_reason: '', rejection_note: '' }; outcome = 'reopened';
    if (dtRecStage_(c.stage) > dtRecStage_(REC_MANUAL_LAST_)) ch.stage = REC_MANUAL_LAST_;
    msg = 'Reopened from ' + c.status + (c.rejection_reason ? ' (' + c.rejection_reason + ')' : '');
  } else throw new DtError('invalid', 'Pick what to do');
  Tx.run('candidate_' + p.action, user, function (tx) {
    tx.update('hr.candidate', c.id, ch, p.version);
    dtRecLog_(tx, user, c, ch.stage || c.stage, outcome, { notes: [msg, p.reason, note].filter(Boolean).join(' — ') });
    if (p.action === 'reject' || p.action === 'withdraw') Store.find('hr.offer', function (o) { return o.candidate_id === c.id && ['issued', 'pending_approval'].indexOf(o.status) >= 0; }).forEach(function (o) { tx.update('hr.offer', o.id, { status: 'revoked', response_note: 'Candidacy closed' }); });
  });
  return apiRecCand_({ id: c.id }, user);
}
/** rec.portalLink {id}: a new invitation link for the candidate; the old one stops working. */
function apiRecPortalLink_(p, user) {
  var c = dtRecCand_(p.id, user); if (REC_CLOSED_.indexOf(c.status) >= 0 && c.status !== 'joined') throw new DtError('invalid', 'This candidacy is closed');
  var token = dtRandomToken_(), days = dtPayNum_(user, 'rec.portal_days', 90), exp = dtYmdAdd_(dtIstYmd_(dtAttNow_()), days);
  Tx.run('candidate_link', user, function (tx) { tx.update('hr.candidate', c.id, { portal_token_hash: dtRecHash_(token), portal_expires_on: dtYmdDate_(exp) }); tx.log('hr.candidate', c.id, 'update', 'Candidate link sent (until ' + exp + ')'); });
  return { url: dtAppUrl_(user) + '?c=' + token, expires: exp };
}
function dtRecCvFolder_(c) {
  var root = dtDocsRoot_();
  var it = root.getFoldersByName('recruitment'), base = it.hasNext() ? it.next() : root.createFolder('recruitment');
  var name = String(c.candidate_no || c.id).replace(/[\\\/:*?"<>|]/g, '-'), f = base.getFoldersByName(name); return f.hasNext() ? f.next() : base.createFolder(name);
}
/** A CV file from a data URL: PDF, Word or an image, at most 5 MB. */
function dtRecFileIn_(file) {
  var m = /^data:([^;]+);base64,(.*)$/.exec(String(file && file.dataUrl || ''));
  var ok = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png'];
  if (!m || ok.indexOf(m[1]) < 0) throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'A PDF, Word file or photo' }]);
  var bytes = Utilities.base64Decode(m[2]); if (bytes.length > 5 * 1024 * 1024) throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'At most 5 MB' }]);
  return Utilities.newBlob(bytes, m[1], String(file.name || 'cv').slice(0, 80));
}
function dtRecCvStore_(c, file, by) {
  var blob = dtRecFileIn_(file), f = dtRecCvFolder_(c).createFile(blob);
  if (c.cv_file_ref) { try { DriveApp.getFileById(c.cv_file_ref).setName('earlier ' + c.cv_file_name); } catch (e) { /* the earlier CV stays as a file */ } }
  return { cv_file_ref: f.getId(), cv_file_name: blob.getName() };
}
function apiRecCvAdd_(p, user) {
  var c = dtRecCand_(p.id, user), ch = dtRecCvStore_(c, p.file);
  Tx.run('candidate_cv', user, function (tx) { tx.update('hr.candidate', c.id, ch); });
  return apiRecCand_({ id: c.id }, user);
}
function apiRecCvGet_(p, user) {
  var c = dtRecCand_(p.id, user); if (!c.cv_file_ref) throw new DtError('not_found', 'No CV');
  var f = DriveApp.getFileById(c.cv_file_ref), b = f.getBlob();
  Tx.run('candidate_cv_view', user, function (tx) { tx.log('hr.candidate', c.id, 'export', 'CV opened'); });
  return { name: c.cv_file_name, dataUrl: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
}

/* ---------------------------------------------------------------- interviews and scorecards */
/** Write one scorecard (upsert per candidate, stage and interviewer). Returns whether the candidacy was closed by the line manager's reject. */
function dtRecScoreWrite_(tx, user, c, who, p, criteria) {
  var scores = {}, sum = 0, n = 0, errs = [];
  criteria.forEach(function (k) { var v = Math.round(Number((p.scores || {})[k])); if (!(v >= 1 && v <= 5)) errs.push({ field: 's_' + k, message: 'Score 1 to 5' }); else { scores[k] = v; sum += v; n++; } });
  if (['proceed', 'hold', 'reject'].indexOf(p.recommendation) < 0) errs.push({ field: 'recommendation', message: 'Pick a recommendation' });
  if (p.recommendation === 'reject' && !String(p.comments || '').trim()) errs.push({ field: 'comments', message: 'Say why' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var old = Store.find('hr.interview', function (i) { return i.candidate_id === c.id && i.stage === c.stage && (who.employee ? i.interviewer_employee_id === who.employee : i.external_interviewer_id === who.external); })[0];
  var vals = { candidate_id: c.id, stage: c.stage, interviewer_employee_id: who.employee || '', external_interviewer_id: who.external || '', panel_role: who.role, criteria_scores: JSON.stringify(scores), average: n ? Math.round(sum / n * 100) / 100 : '',
    recommendation: p.recommendation, comments: String(p.comments || '').trim(), submitted_at: new Date() };
  if (old) tx.update('hr.interview', old.id, vals); else tx.insert('hr.interview', vals);
  if (p.recommendation === 'reject' && who.role === 'line_manager' && REC_CLOSED_.indexOf(c.status) < 0) {
    tx.update('hr.candidate', c.id, { status: 'rejected', rejection_reason: 'line_manager', rejection_note: String(p.comments || '').trim() });
    dtRecLog_(tx, user, c, c.stage, 'rejected', { notes: 'Turned down by the line manager: ' + String(p.comments || '').trim() });
    return true;
  }
  return false;
}
/** Outside interviewers given this candidate (their scorecards may be entered by HR). */
function dtRecOutsideFor_(c) {
  return Store.find('hr.external_interviewer', function (x) { return x.status !== 'suspended' && String(x.candidate_ids || '').split(',').indexOf(c.id) >= 0; }).map(function (x) { return { id: x.id, name: x.full_name + (x.organisation ? ' · ' + x.organisation : '') }; });
}
/** rec.score {candidateId, scores, recommendation, comments, externalId?, how?}: the interviewer's own scorecard for the current stage; with
 *  externalId, HR enter an outside interviewer's scorecard they sent another way (Drop 19.90). */
function apiRecScore_(p, user) {
  var c = dtRecCand_(p.candidateId, user), access = dtRecAccess_(user, c), me = dtEmpOf_(user), req = Store.get('hr.requisition', c.requisition_id);
  if (REC_CLOSED_.indexOf(c.status) >= 0) throw new DtError('invalid', 'This candidacy is closed');
  if (p.externalId) {
    if (access !== 'hr' || !user.can('hr.interview.create')) throw new DtError('no_access', 'msg.no_access');
    var x = dtRecOutsideFor_(c).filter(function (y) { return y.id === p.externalId; })[0];
    if (!x) throw new DtError('invalid', 'This outside interviewer has not been given this candidate');
    var how = String(p.how || '').trim(); if (!how) throw new DtError('invalid', 'invalid', [{ field: 'how', message: 'Say how they sent it (e-mail, paper, phone)' }]);
    Tx.run('outside_scorecard', user, function (tx) { dtRecScoreWrite_(tx, user, c, { external: p.externalId, role: 'external' }, p, dtRecCriteria_(user, req)); tx.log('hr.candidate', c.id, 'update', 'Scorecard of ' + x.name + ' entered by HR (' + how + ')'); });
    return apiRecCand_({ id: c.id }, user);
  }
  if (!me) throw new DtError('no_access', 'Scorecards are filled by employees (outside interviewers use their link)');
  if (access === 'hr' && !user.can('hr.interview.create') && !(req && req.raised_by === user.id)) throw new DtError('no_access', 'msg.no_access');
  var pos = req ? Store.get('mdm.position', req.position_id) : null;
  var role = (req && req.raised_by === user.id && dtRecIsLineManager_(user, pos)) || dtRecIsLineManager_(user, pos) ? 'line_manager' : access === 'hr' ? 'hr' : (p.role && ['department_head', 'technical', 'other'].indexOf(p.role) >= 0 ? p.role : 'other');
  Tx.run('scorecard', user, function (tx) { dtRecScoreWrite_(tx, user, c, { employee: me.id, role: role }, p, dtRecCriteria_(user, req)); });
  return apiRecCand_({ id: c.id }, user);
}

/** rec.consent {id, how}: the candidate agreed outside the link (a signed form, in person, by e-mail); HR record it (Drop 19.90). */
function apiRecConsent_(p, user) {
  var c = dtRecCand_(p.id, user), how = String(p.how || '').trim();
  if (dtRecAccess_(user, c) !== 'hr') throw new DtError('no_access', 'msg.no_access');
  if (c.consent_at) throw new DtError('invalid', 'Their agreement is recorded already');
  if (!how) throw new DtError('invalid', 'invalid', [{ field: 'how', message: 'Say how they agreed (signed form, in person, e-mail)' }]);
  Tx.run('candidate_consent', user, function (tx) { tx.update('hr.candidate', c.id, { consent_at: new Date() }); dtRecLog_(tx, user, c, c.stage, 'cleared', { notes: 'Agreed to the use of their data for recruitment (' + how + '), recorded by HR' }); });
  return apiRecCand_({ id: c.id }, user);
}
/* ---------------------------------------------------------------- outside interviewers */
function dtRecExtOut_(x) {
  var ids = String(x.candidate_ids || '').split(',').filter(Boolean);
  return { id: x.id, version: x.version, name: x.full_name, organisation: x.organisation || '', phone: x.phone || '', email: x.email || '', expires: dtYmd_(x.expires_on), nda: x.nda_acknowledged_at ? new Date(x.nda_acknowledged_at).toISOString() : '',
    lastSeen: x.last_seen_at ? new Date(x.last_seen_at).toISOString() : '', status: x.status === 'active' && dtYmd_(x.expires_on) < dtIstYmd_(dtAttNow_()) ? 'expired' : x.status,
    candidates: ids.map(function (id) { var c = Store.get('hr.candidate', id); return c ? { id: c.id, name: c.full_name, no: c.candidate_no } : null; }).filter(Boolean), linkActive: !!x.token_hash };
}
function apiRecExtList_(p, user) { return { rows: Store.find('hr.external_interviewer', function () { return true; }).sort(function (a, b) { return a.full_name < b.full_name ? -1 : 1; }).map(dtRecExtOut_) }; }
function apiRecExtSave_(p, user) {
  var old = p.id ? Store.get('hr.external_interviewer', p.id) : null, errs = [], name = String(p.name || '').trim(), exp = dtDateIn_(p.expires);
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  var max = dtYmdAdd_(dtIstYmd_(dtAttNow_()), dtPayNum_(user, 'rec.external_days', 30));
  if (!exp || exp === 'bad') errs.push({ field: 'expires', message: 'Pick the last day of access' }); else if (dtYmd_(exp) > max) errs.push({ field: 'expires', message: 'At most until ' + max + ' (Settings › Recruitment)' });
  var ph = p.phone ? dtRecPhone_(p.phone) : {}; if (ph.error) errs.push({ field: 'phone', message: ph.error });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var ids = (p.candidateIds || []).filter(function (id) { var c = Store.get('hr.candidate', id); return c && REC_CLOSED_.indexOf(c.status) < 0; });
  var vals = { full_name: name, organisation: String(p.organisation || '').trim(), phone: ph.e164 || '', email: String(p.email || '').trim(), candidate_ids: ids.join(','), expires_on: exp, status: p.status === 'suspended' ? 'suspended' : 'active' };
  Tx.run('outside_interviewer', user, function (tx) { if (old) tx.update('hr.external_interviewer', old.id, vals, p.version); else tx.insert('hr.external_interviewer', Object.assign(vals, { created_by: user.id, token_hash: '' })); });
  return apiRecExtList_({}, user);
}
function apiRecExtLink_(p, user) {
  var x = Store.get('hr.external_interviewer', p.id); if (!x || x.status !== 'active') throw new DtError('invalid', 'Their access is suspended');
  if (dtYmd_(x.expires_on) < dtIstYmd_(dtAttNow_())) throw new DtError('invalid', 'Their access has ended: give a new last day first');
  var token = dtRandomToken_();
  Tx.run('outside_interviewer_link', user, function (tx) { tx.update('hr.external_interviewer', x.id, { token_hash: dtRecHash_(token) }); tx.log('hr.external_interviewer', x.id, 'update', 'Invitation link made (until ' + dtYmd_(x.expires_on) + ')'); });
  return { url: dtAppUrl_(user) + '?x=' + token, expires: dtYmd_(x.expires_on) };
}

/* ---------------------------------------------------------------- offers */
/**
 * The offer's figures by the payroll rules: wages (the 50% rule), PF, ESI, professional tax (state), TDS for a full year in the chosen
 * regime, employer contributions and gratuity (if counted in cost to company). opt: {pfMember, regime, state, date}.
 */
function dtPayEstimate_(user, comps, opt) {
  opt = opt || {}; var date = opt.date || dtIstYmd_(dtAttNow_()), all = dtPayComponents_(true), by = {}; all.forEach(function (c) { by[c.code] = c; });
  var gross = 0, inW = 0, ex = 0, lines = [];
  Object.keys(comps || {}).forEach(function (k) { var v = dtR0_(comps[k]); if (!v || !by[k]) return; gross += v; if (dtBool_(by[k].in_wages)) inW += v; else ex += v; lines.push({ code: k, name: by[k].name, amount: v }); });
  var deemed = Math.max(0, ex - gross / 2), wages = dtR0_(inW + deemed);
  var pfe = dtRate_('pf_employee', date), ceil = pfe ? pfe.ceiling : 25000, pfBase = Math.min(wages, ceil), pf = { employee: 0, employer: 0, eps: 0, edli: 0, admin: 0 };
  if (opt.pfMember !== false && wages > 0) {
    pf.employee = dtR0_(pfBase * (pfe ? pfe.rate : 12) / 100); var er = dtR0_(pfBase * ((dtRate_('pf_employer', date) || {}).rate || 12) / 100);
    pf.eps = dtR0_(pfBase * ((dtRate_('eps', date) || {}).rate || 8.33) / 100); pf.employer = er - pf.eps;
    pf.edli = dtR0_(pfBase * ((dtRate_('edli', date) || {}).rate || 0.5) / 100); pf.admin = dtR0_(pfBase * ((dtRate_('pf_admin', date) || {}).rate || 0.5) / 100);
  }
  var esiE = dtRate_('esi_employee', date), esiR = dtRate_('esi_employer', date), esiBase = dtSetting_(user, 'pay.esi_base', 'code_wages') === 'gross' ? gross : wages, esi = { employee: 0, employer: 0, covered: false };
  if (esiE && esiBase > 0 && esiBase <= esiE.ceiling) { esi.covered = true; esi.employee = Math.ceil(esiBase * esiE.rate / 100); esi.employer = Math.ceil(esiBase * (esiR ? esiR.rate : 3.25) / 100); }
  var ptRows = dtRateRows_('pt', date, opt.state || ''), pt = 0;
  if (ptRows.length && gross > 0) pt = ptRows[0].period === 'monthly' ? dtPtSlab_(ptRows, gross) : ptRows[0].period === 'half_yearly' ? dtR0_(dtPtSlab_(ptRows, gross * 6) / 6) : dtR0_(dtPtSlab_(ptRows, gross * 12) / 12);
  var regime = opt.regime === 'old' ? 'old' : 'new', std = dtPayNum_(user, regime === 'old' ? 'pay.std_deduction_old' : 'pay.std_deduction_new', regime === 'old' ? 50000 : 75000);
  var taxable = Math.max(0, Math.round((gross * 12 - std - (regime === 'old' ? pt * 12 : 0)) / 10) * 10), it = dtIncomeTax_(user, taxable, regime, date), tds = dtR0_(it.total / 12);
  var grat = dtSetting_(user, 'rec.gratuity_in_ctc', 'yes') === 'yes' ? dtR0_(wages * 15 / 26 / 12) : 0;
  var employer = pf.employer + pf.eps + pf.edli + pf.admin + esi.employer + grat, ctc = gross + employer;
  return { date: date, lines: lines, gross: dtR0_(gross), wages: wages, deemed: dtR0_(deemed), pf: pf, esi: esi, pt: pt, tax: { regime: regime, taxable: taxable, annual: it.total, monthly: tds },
    gratuity: grat, employer: dtR0_(employer), ctcMonthly: dtR0_(ctc), ctcAnnual: dtR0_(ctc * 12), takeHome: dtR0_(gross - pf.employee - esi.employee - pt - tds) };
}
/** rec.estimate {candidateId, components | fit: {annual, components (proportions)}, pfMember, regime}: the figures, or components scaled to a cost to company. */
function apiRecEstimate_(p, user) {
  var c = p.candidateId ? dtRecCand_(p.candidateId, user) : null, req = c ? Store.get('hr.requisition', c.requisition_id) : null, pos = req ? Store.get('mdm.position', req.position_id) : null;
  var state = dtPayState_({ position_id: pos ? pos.id : '', work_site_id: pos ? pos.work_site_id || '' : '' });
  var opt = { pfMember: p.pfMember !== false, regime: p.regime, state: state }, comps = p.components || {};
  if (p.fit && Number(p.fit.annual) > 0) {   // scale the proportions until the cost to company meets the figure asked
    var target = Number(p.fit.annual) / 12, base = p.fit.components || comps, lo = 0, hi = 10, scaled = {};
    var tot = 0; Object.keys(base).forEach(function (k) { tot += Number(base[k]) || 0; }); if (!(tot > 0)) throw new DtError('invalid', 'invalid', [{ field: 'components', message: 'Enter the split first (any amounts in the right proportion)' }]);
    var at = function (f) { var o = {}; Object.keys(base).forEach(function (k) { o[k] = Math.round((Number(base[k]) || 0) * f); }); return o; };
    hi = target / tot * 2;
    for (var n = 0; n < 50; n++) { var mid = (lo + hi) / 2; if (dtPayEstimate_(user, at(mid), opt).ctcMonthly < target) lo = mid; else hi = mid; }
    comps = at(hi);
  }
  var est = dtPayEstimate_(user, comps, opt);
  if (req) { var mx = Number(dtUnseal_(req.ctc_max) || 0), mn = Number(dtUnseal_(req.ctc_min) || 0); est.range = { min: mn, max: mx, above: mx > 0 && est.ctcAnnual > mx }; }
  est.components = comps; return est;
}
function dtRecOfferOut_(o, sens) {
  var snap = sens ? dtPaySealed_(o.snapshot, {}) : null;
  return { id: o.id, rowVersion: o.version, version: dtNum_(o.offer_version), status: o.status, offerDate: dtYmd_(o.offer_date), expires: dtYmd_(o.expires_on), proposedJoin: dtYmd_(o.proposed_join_date), type: o.employment_type,
    probation: dtOfferProbDays_(o), notice: o.notice_days === '' ? '' : dtNum_(o.notice_days), components: sens ? dtPaySealed_(o.components, {}) : null, snapshot: snap,
    needsApproval: dtBool_(o.needs_approval), approvedBy: dtRecUser_(o.approved_by), issuedBy: dtRecUser_(o.issued_by), joiningDate: dtYmd_(o.joining_date), responseOn: o.response_on ? new Date(o.response_on).toISOString() : '',
    responseNote: o.response_note || '', responseBy: o.response_by || '', letter: !!o.letter_file_ref };
}
/** The offer letter: the OFFER_LETTER template with the figures; a PDF in the candidate's folder. */
function dtRecOfferLetter_(o, c, user) {
  var req = Store.get('hr.requisition', o.requisition_id), rp = dtRecPos_(req), snap = dtPaySealed_(o.snapshot, {}), tpl = Store.find('mdm.message_template', function (t) { return t.code === 'OFFER_LETTER' && t.status === 'active'; })[0];
  var rows = (snap.lines || []).map(function (l) { return '<tr><td>' + dtHtmlEsc_(l.name) + '</td><td class="r">' + dtMoney_(l.amount) + '</td><td class="r">' + dtMoney_(l.amount * 12) + '</td></tr>'; }).join('');
  var table = '<table><tr><th>Component</th><th class="r">Monthly</th><th class="r">Yearly</th></tr>' + rows + '<tr class="t"><td>Gross pay</td><td class="r">' + dtMoney_(snap.gross) + '</td><td class="r">' + dtMoney_(snap.gross * 12) + '</td></tr>' +
    '<tr><td>Employer contributions (PF, pension, insurance, ESI' + (snap.gratuity ? ', gratuity' : '') + ')</td><td class="r">' + dtMoney_(snap.employer) + '</td><td class="r">' + dtMoney_(snap.employer * 12) + '</td></tr>' +
    '<tr class="t"><td>Cost to company</td><td class="r">' + dtMoney_(snap.ctcMonthly) + '</td><td class="r">' + dtMoney_(snap.ctcAnnual) + '</td></tr>' +
    '<tr><td>Less: your PF ' + dtMoney_(snap.pf && snap.pf.employee) + ', ESI ' + dtMoney_(snap.esi && snap.esi.employee) + ', professional tax ' + dtMoney_(snap.pt) + ', estimated income tax ' + dtMoney_(snap.tax && snap.tax.monthly) + '</td><td></td><td></td></tr>' +
    '<tr class="t"><td>Estimated take-home</td><td class="r">' + dtMoney_(snap.takeHome) + '</td><td></td></tr></table>';
  var d = function (ymd) { return ymd ? Utilities.formatDate(dtYmdDate_(ymd), 'Asia/Kolkata', 'dd MMMM yyyy') : 'to be agreed'; };
  var vals = { CANDIDATE_NAME: c.full_name, POSITION: rp.title, DEPARTMENT: dtRecDeptName_(rp.dept), COMPANY: dtRecCompany_(), EMPLOYMENT_TYPE: String(o.employment_type).replace('_', ' '), JOINING_DATE: d(dtYmd_(o.proposed_join_date)),
    CTC_ANNUAL: dtMoney_(snap.ctcAnnual), CTC_MONTHLY: dtMoney_(snap.ctcMonthly), OFFER_DATE: d(dtYmd_(o.offer_date)), EXPIRY_DATE: d(dtYmd_(o.expires_on)),
    PROBATION: dtOfferProbDays_(o) ? dtOfferProbDays_(o) + ' days' : 'none', NOTICE: o.notice_days ? o.notice_days + ' days' : 'as the company\'s rules say',
    SIGNATORY_NAME: dtSetting_(user, 'rec.signatory_name', '') || '', SIGNATORY_TITLE: dtSetting_(user, 'rec.signatory_title', '') || '' };
  var body = dtHtmlEsc_(tpl ? tpl.body : '').replace(/\{\{([A-Z_]+)\}\}/g, function (m, k) { return k === 'SALARY_TABLE' ? '\u0000T' : (vals[k] !== undefined ? dtHtmlEsc_(vals[k]) : m); }).replace(/\\n|\n/g, '<br>').replace('\u0000T', table);
  var css = 'body{font-family:Arial,sans-serif;font-size:12px;color:#222;margin:32px;line-height:1.5}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{padding:4px 6px;border-bottom:1px solid #ddd;text-align:left}.r{text-align:right}.t td{font-weight:bold}h1{font-size:16px}';
  var html = '<html><head><meta charset="utf-8"><style>' + css + '</style></head><body><h1>' + dtHtmlEsc_(dtRecCompany_()) + '</h1>' + body + '</body></html>';
  var name = c.candidate_no.replace(/\//g, '-') + ' offer v' + o.offer_version + '.pdf', blob = Utilities.newBlob(html, 'text/html', name.replace('.pdf', '.html')).getAs('application/pdf'); blob.setName(name);
  return dtRecCvFolder_(c).createFile(blob).getId();
}
/** rec.offerIssue {candidateId, components, offerDate, expiresOn, proposedJoin, type, probation, notice, regime, pfMember}. */
function apiRecOfferIssue_(p, user) {
  var c = dtRecCand_(p.candidateId, user), req = Store.get('hr.requisition', c.requisition_id), errs = [];
  if (REC_CLOSED_.indexOf(c.status) >= 0) throw new DtError('invalid', 'This candidacy is closed');
  if (dtRecStage_(c.stage) < dtRecStage_('offer_discussion')) throw new DtError('invalid', 'An offer is made from the offer discussion stage; ' + c.full_name + ' is at ' + dtRecLabel_(c.stage));
  if (c.stage === 'offer_response' && Store.find('hr.offer', function (o) { return o.candidate_id === c.id && o.status === 'accepted'; }).length) throw new DtError('invalid', 'The offer is already accepted');
  var cards = Store.find('hr.interview', function (i) { return i.candidate_id === c.id; });
  if (!cards.some(function (i) { return i.recommendation === 'proceed'; })) throw new DtError('invalid', 'No interviewer has recommended going ahead yet');
  // the line manager who asked for this hire must have scored the candidate
  var raiser = req ? Store.get('mdm.user', req.raised_by) : null;
  if (raiser && raiser.employee_id && dtRecIsLineManager_({ id: raiser.id }, Store.get('mdm.position', req.position_id)) && !cards.some(function (i) { return i.interviewer_employee_id === raiser.employee_id; }))
    throw new DtError('invalid', 'The line manager who asked for this hire (' + raiser.display_name + ') has not sent a scorecard yet');
  var od = dtDateIn_(p.offerDate || dtIstYmd_(dtAttNow_())), ex = p.expiresOn ? dtDateIn_(p.expiresOn) : dtYmdDate_(dtYmdAdd_(dtYmd_(od), dtPayNum_(user, 'rec.offer_days', 7))), pj = p.proposedJoin ? dtDateIn_(p.proposedJoin) : '';
  if (!od || od === 'bad') errs.push({ field: 'offerDate', message: 'Check the date' });
  if (!ex || ex === 'bad' || (od && dtYmd_(ex) < dtYmd_(od))) errs.push({ field: 'expiresOn', message: 'On or after the offer date' });
  if (pj === 'bad') errs.push({ field: 'proposedJoin', message: 'Check the date' });
  if (dtChoices_('hr.offer', 'employment_type').indexOf(p.type || req.employment_type) < 0) errs.push({ field: 'type', message: 'Pick one' });
  var comps = {}; Object.keys(p.components || {}).forEach(function (k) { var v = Number(p.components[k]); if (v > 0) comps[k] = dtR0_(v); });
  if (!Object.keys(comps).length) errs.push({ field: 'components', message: 'Enter the salary' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var est = apiRecEstimate_({ candidateId: c.id, components: comps, pfMember: p.pfMember !== false, regime: p.regime }, user);
  var rule = dtSetting_(user, 'rec.offer_approval', 'above_range'), needs = rule === 'always' || (rule === 'above_range' && !!est.range && est.range.above);
  var version = Store.find('hr.offer', function (o) { return o.candidate_id === c.id; }).length + 1, saved;
  Tx.run('offer_issue', user, function (tx) {
    Store.find('hr.offer', function (o) { return o.candidate_id === c.id && ['issued', 'pending_approval'].indexOf(o.status) >= 0; }).forEach(function (o) { tx.update('hr.offer', o.id, { status: 'superseded' }); });
    saved = tx.insert('hr.offer', { candidate_id: c.id, requisition_id: req.id, position_id: req.position_id, offer_version: version, components: Crypto.enc(JSON.stringify(comps)), snapshot: Crypto.enc(JSON.stringify(est)),
      offer_date: od, expires_on: ex, proposed_join_date: pj || '', employment_type: p.type || req.employment_type, probation_months: '', probation_days: p.probationDays !== undefined && p.probationDays !== '' && p.probationDays !== null ? Number(p.probationDays) : (p.probation === '' || p.probation == null ? '' : Math.round(Number(p.probation) * 30.4)), notice_days: p.notice === '' || p.notice == null ? '' : Number(p.notice),
      tax_regime: p.regime === 'old' ? 'old' : 'new', pf_member: p.pfMember !== false, needs_approval: !!needs, status: needs ? 'pending_approval' : 'issued', issued_by: user.id, letter_file_ref: '' });
    if (needs) dtUsersWith_(user, 'hr.offer.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'An offer to ' + c.full_name + ' (cost to company ' + dtMoney_(est.ctcAnnual) + ' a year, above the requisition\'s range) waits for your approval.', 'recruitment'); });
    else { tx.update('hr.candidate', c.id, { stage: 'offer_issued', status: 'offered' }); dtRecLog_(tx, user, c, 'offer_issued', 'offer', { notes: 'Offer v' + version + ': cost to company ' + dtMoney_(est.ctcAnnual) + ' a year, open until ' + dtYmd_(ex) }); }
  });
  if (!needs) { var fid = dtRecOfferLetter_(Store.get('hr.offer', saved.id), Store.get('hr.candidate', c.id), user); Tx.run('offer_letter', user, function (tx) { tx.update('hr.offer', saved.id, { letter_file_ref: fid }); }); }
  return apiRecCand_({ id: c.id }, user);
}
function apiRecOfferDecide_(p, user) {
  var o = Store.get('hr.offer', p.id), note = String(p.note || '').trim(); if (!o || o.status !== 'pending_approval') throw new DtError('not_found', 'Nothing waiting');
  if (o.issued_by === user.id) throw new DtError('no_access', 'Someone other than the person who made the offer must approve it');
  if (p.decision !== 'approve' && p.decision !== 'reject') throw new DtError('invalid', 'Approve or turn down');
  if (p.decision === 'reject' && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  var c = Store.get('hr.candidate', o.candidate_id);
  Tx.run('offer_decide', user, function (tx) {
    if (p.decision === 'approve') {
      tx.update('hr.offer', o.id, { status: 'issued', approved_by: user.id, approved_at: new Date() }, p.version);
      tx.update('hr.candidate', c.id, { stage: 'offer_issued', status: 'offered' });
      dtRecLog_(tx, user, c, 'offer_issued', 'offer', { notes: 'Offer v' + o.offer_version + ' approved by ' + (user.name || '') + (note ? ' — ' + note : '') });
    } else tx.update('hr.offer', o.id, { status: 'rejected', approved_by: user.id, approved_at: new Date(), response_note: note }, p.version);
    dtNotify_(tx, o.issued_by, 'Offer to ' + c.full_name + (p.decision === 'approve' ? ' approved: send it.' : ' turned down: ' + note), 'recruitment');
  });
  if (p.decision === 'approve') { var fid = dtRecOfferLetter_(Store.get('hr.offer', o.id), Store.get('hr.candidate', c.id), user); Tx.run('offer_letter', user, function (tx) { tx.update('hr.offer', o.id, { letter_file_ref: fid }); }); }
  return apiRecHome_({}, user);
}
/** The answer to an offer, recorded by HR or by the candidate on their link. Accepting needs the joining date and makes the onboarding checklist. */
function dtRecRespond_(tx, user, o, c, response, joining, note, by) {
  if (o.status !== 'issued') throw new DtError('invalid', 'This offer is ' + dtWordOf_(o.status));
  if (dtYmd_(o.expires_on) < dtIstYmd_(dtAttNow_())) throw new DtError('invalid', 'The offer expired on ' + dtYmd_(o.expires_on));
  if (response === 'accepted') {
    var j = dtDateIn_(joining); if (!j || j === 'bad') throw new DtError('invalid', 'invalid', [{ field: 'joiningDate', message: 'Give the joining date' }]);
    tx.update('hr.offer', o.id, { status: 'accepted', response_on: new Date(), joining_date: j, response_note: note || '', response_by: by });
    tx.update('hr.candidate', c.id, { stage: 'offer_response' });
    dtRecLog_(tx, user, c, 'offer_response', 'accepted', { notes: 'Accepted; joining ' + dtYmd_(j) + (note ? ' — ' + note : '') });
    if (!Store.find('hr.onboarding_task', function (t) { return t.candidate_id === c.id; }).length)
      Store.find('mdm.onboarding_item', function (i) { return i.status === 'active'; }).sort(function (a, b) { return dtNum_(a.sort_order) - dtNum_(b.sort_order); }).forEach(function (i, n) {
        tx.insert('hr.onboarding_task', { candidate_id: c.id, employee_id: '', sort_order: n + 1, category: i.category, task: i.task, required: dtBool_(i.required), owner_role: i.owner_role, status: 'pending', done_by: '', done_at: '', note: '' });
      });
  } else if (response === 'declined') {
    tx.update('hr.offer', o.id, { status: 'declined', response_on: new Date(), response_note: note || '', response_by: by });
    tx.update('hr.candidate', c.id, { stage: 'offer_response', status: 'withdrawn', rejection_note: 'Declined the offer' + (note ? ': ' + note : '') });
    dtRecLog_(tx, user, c, 'offer_response', 'declined', { notes: note || '' });
  } else throw new DtError('invalid', 'Accept or decline');
}
function apiRecOfferResponse_(p, user) {
  var o = Store.get('hr.offer', p.id); if (!o) throw new DtError('not_found', 'Not found');
  var c = dtRecCand_(o.candidate_id, user);
  Tx.run('offer_response', user, function (tx) { dtRecRespond_(tx, user, o, c, p.response, p.joiningDate, String(p.note || '').trim(), 'hr'); });
  return apiRecCand_({ id: c.id }, user);
}
function apiRecOfferRevoke_(p, user) {
  var o = Store.get('hr.offer', p.id), note = String(p.note || '').trim(); if (!o || ['issued', 'pending_approval', 'accepted'].indexOf(o.status) < 0) throw new DtError('invalid', 'Nothing to withdraw');
  if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  var c = dtRecCand_(o.candidate_id, user); if (c.status === 'joined') throw new DtError('invalid', 'Already joined');
  Tx.run('offer_revoke', user, function (tx) {
    tx.update('hr.offer', o.id, { status: 'revoked', response_note: note }, p.version);
    tx.update('hr.candidate', c.id, { stage: 'offer_discussion', status: 'active' });
    dtRecLog_(tx, user, c, 'offer_discussion', 'cleared', { notes: 'Offer v' + o.offer_version + ' withdrawn: ' + note });
  });
  return apiRecCand_({ id: c.id }, user);
}
function apiRecOfferPdf_(p, user) {
  var o = Store.get('hr.offer', p.id); if (!o || !o.letter_file_ref) throw new DtError('not_found', 'No letter');
  dtRecCand_(o.candidate_id, user); var b = DriveApp.getFileById(o.letter_file_ref).getBlob();
  return { name: b.getName(), dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(b.getBytes()) };
}

/* ---------------------------------------------------------------- joining and onboarding */
/** rec.join {candidateId, code?, siteId?, att?}: the employee is made against the requisition's position, with the one-time sign-in; the
 *  offer's salary becomes their salary (approved when the offer was approved by someone else, otherwise waiting for approval). */
function apiRecJoin_(p, user) {
  var c = dtRecCand_(p.candidateId, user), o = Store.find('hr.offer', function (x) { return x.candidate_id === c.id && x.status === 'accepted'; })[0], req = Store.get('hr.requisition', c.requisition_id);
  if (!o || c.stage !== 'offer_response' || c.status !== 'offered') throw new DtError('invalid', 'Only a candidate who accepted an offer can join');
  if (!dtRecOpenPlaces_(req)) throw new DtError('invalid', 'Every place on the requisition is filled');
  var parts = String(c.full_name).trim().split(/\s+/), first = parts.shift(), last = parts.join(' ');
  var res = apiEmployeeSave_({ first: first, last: last, positionId: o.position_id, type: o.employment_type, joined: p.joined || dtYmd_(o.joining_date), phone: c.phone, workEmail: '', code: p.code || '',
    noticeDays: o.notice_days, probationDays: dtOfferProbDays_(o), probationEnd: dtOfferProbDays_(o) ? dtYmdAdd_(dtYmd_(o.joining_date), dtOfferProbDays_(o) - 1) : o.probation_months ? dtYmdAdd_(dtYmd_(o.joining_date), Math.round(Number(o.probation_months) * 30.4) - 1) : '', siteId: p.siteId || '', att: p.att, giveAccess: p.giveAccess !== false }, user);
  var empId = res.employee ? res.employee.id : res.id, comps = dtPaySealed_(o.components, {}), approved = !!o.approved_by && o.approved_by !== user.id;
  Tx.run('candidate_join', user, function (tx) {
    tx.update('hr.candidate', c.id, { stage: 'joined', status: 'joined', employee_id: empId });
    dtRecLog_(tx, user, c, 'joined', 'joined', { notes: 'Joined as ' + (res.employee ? res.employee.code : '') });
    tx.insert('hr.salary_structure', { employee_id: empId, effective_from: dtDateIn_(p.joined || dtYmd_(o.joining_date)), components: o.components, monthly_gross: Crypto.enc(String(dtPayGross_(comps))), agreed_days: '',
      pf_member: dtBool_(o.pf_member), pf_on_full: false, eps_member: true, pt_applicable: true, tax_regime: o.tax_regime || 'new', reason: 'joining', note: 'From offer v' + o.offer_version,
      entered_by: o.issued_by, status: approved ? 'approved' : 'pending', decided_by: approved ? o.approved_by : '', decided_at: approved ? new Date() : '', decision_note: approved ? 'Approved with the offer' : '' });
    Store.find('hr.onboarding_task', function (t) { return t.candidate_id === c.id; }).forEach(function (t) { tx.update('hr.onboarding_task', t.id, { employee_id: empId }); });
    if (dtRecJoined_(req.id) + 1 >= dtNum_(req.headcount)) tx.update('hr.requisition', req.id, { status: 'filled' });
    if (!approved) dtUsersWith_(user, 'hr.salary_structure.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'The salary of ' + c.full_name + ' (from the offer) waits for your approval.', 'employees|mdm.employee|' + empId); });
  });
  var out = apiRecCand_({ id: c.id }, user); out.secrets = res.secrets || null; out.employee = res.employee || null; return out;
}
/** Is an onboarding task one this user may tick: HR for all; Accounts for accounts tasks; the line manager for their tasks. */
function dtRecTaskMine_(user, t, c) {
  if (user.can('hr.onboarding_task.edit')) return true;
  if (t.owner_role === 'accounts') return user.can('mdm.employee.bank_verify') || user.can('hr.payroll_run.post');
  if (t.owner_role === 'line_manager') { var req = Store.get('hr.requisition', c.requisition_id); return dtRecIsLineManager_(user, req ? Store.get('mdm.position', req.position_id) : null); }
  return false;
}
function apiRecTask_(p, user) {
  var t = Store.get('hr.onboarding_task', p.id); if (!t) throw new DtError('not_found', 'Not found');
  var c = Store.get('hr.candidate', t.candidate_id); if (!dtRecTaskMine_(user, t, c)) throw new DtError('no_access', 'Not your task');
  if (['pending', 'done', 'not_applicable'].indexOf(p.status) < 0) throw new DtError('invalid', 'Pick one');
  if (p.status === 'not_applicable' && dtBool_(t.required)) throw new DtError('invalid', 'A required task cannot be set aside');
  Tx.run('onboarding_task', user, function (tx) { tx.update('hr.onboarding_task', t.id, { status: p.status, done_by: p.status === 'pending' ? '' : user.id, done_at: p.status === 'pending' ? '' : new Date(), note: String(p.note || t.note || '').trim() }, p.version); });
  return apiRecCand_({ id: c.id }, user);
}
function apiRecTaskAdd_(p, user) {
  var c = dtRecCand_(p.candidateId, user), task = String(p.task || '').trim();
  if (!task) throw new DtError('invalid', 'invalid', [{ field: 'task', message: 'msg.required' }]);
  if (dtChoices_('hr.onboarding_task', 'category').indexOf(p.category) < 0) throw new DtError('invalid', 'invalid', [{ field: 'category', message: 'Pick one' }]);
  var n = Store.find('hr.onboarding_task', function (t) { return t.candidate_id === c.id; }).length;
  Tx.run('onboarding_task_add', user, function (tx) { tx.insert('hr.onboarding_task', { candidate_id: c.id, employee_id: c.employee_id || '', sort_order: n + 1, category: p.category, task: task, required: !!p.required, owner_role: p.owner || 'hr', status: 'pending', done_by: '', done_at: '', note: '' }); });
  return apiRecCand_({ id: c.id }, user);
}
/** Required onboarding tasks still open for an employee (payroll lists them). */
function dtOnboardingOpen_(empId) { return Store.find('hr.onboarding_task', function (t) { return t.employee_id === empId && dtBool_(t.required) && t.status === 'pending'; }).length; }

/* ---------------------------------------------------------------- messages */
/** rec.draft {candidateId, code, externalId?}: the template with the candidate's details; unfilled placeholders are listed, never blanked. */
function apiRecDraft_(p, user) {
  var c = dtRecCand_(p.candidateId, user), t = Store.find('mdm.message_template', function (x) { return x.code === p.code && x.status === 'active'; })[0];
  if (!t || t.audience === 'letter') throw new DtError('not_found', 'No such message');
  var req = Store.get('hr.requisition', c.requisition_id) || {}, rp = req.id ? dtRecPos_(req) : {}, sch = Store.find('hr.candidate_stage_log', function (l) { return l.candidate_id === c.id && l.outcome === 'scheduled'; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); })[0];
  var o = Store.find('hr.offer', function (x) { return x.candidate_id === c.id && ['issued', 'accepted'].indexOf(x.status) >= 0; }).sort(function (a, b) { return dtNum_(b.offer_version) - dtNum_(a.offer_version); })[0];
  var at = sch && sch.scheduled_at ? new Date(sch.scheduled_at) : null, iv = sch && sch.interviewer_employee_id ? Store.get('mdm.employee', sch.interviewer_employee_id) : null, ext = sch && sch.external_interviewer_id ? Store.get('hr.external_interviewer', sch.external_interviewer_id) : null;
  var vals = { CANDIDATE_NAME: c.full_name, POSITION: rp.title, COMPANY: dtRecCompany_(), PORTAL_LINK: p.portalUrl || '', INTERVIEW_DATE: at ? Utilities.formatDate(at, 'Asia/Kolkata', 'dd MMM yyyy') : '', INTERVIEW_TIME: at ? Utilities.formatDate(at, 'Asia/Kolkata', 'hh:mm a') : '',
    INTERVIEW_MODE: sch ? { in_person: 'in person', phone: 'by phone', video: 'by video call' }[sch.mode] || '' : '', INTERVIEW_VENUE: sch && sch.venue ? sch.venue : '', EXPIRY_DATE: o ? dtYmd_(o.expires_on) : '', JOINING_DATE: o && o.joining_date ? dtYmd_(o.joining_date) : '',
    INTERVIEWER_NAME: iv ? dtEmpName_(iv) : ext ? ext.full_name : '', INTERVIEWER_LINK: p.interviewerUrl || '' };
  var missing = [], text = String(t.body).replace(/\{\{([A-Z_]+)\}\}/g, function (m, k) { if (vals[k]) return vals[k]; missing.push(k); return m; });
  var phone = t.audience === 'interviewer' ? (iv ? iv.phone : ext ? ext.phone : '') : c.phone, digits = String(phone || '').replace(/\D/g, '');
  return { code: t.code, name: t.name, text: text, missing: missing, to: t.audience === 'interviewer' ? (vals.INTERVIEWER_NAME || '') : c.full_name, link: digits ? 'https://wa.me/' + digits + '?text=' + encodeURIComponent(text) : '' };
}
function apiRecLogMessage_(p, user) {
  var c = dtRecCand_(p.candidateId, user); if (['link_opened', 'copied'].indexOf(p.action) < 0) throw new DtError('invalid', 'Pick one');
  Tx.run('message_prepared', user, function (tx) { tx.insert('hr.candidate_message', { candidate_id: c.id, external_interviewer_id: '', template_code: String(p.code || ''), text: String(p.text || '').slice(0, 4000), action: p.action, by_user: user.id }); });
  return { ok: true };
}
function apiRecTemplates_(p, user) {
  return { templates: Store.find('mdm.message_template', function () { return true; }).map(function (t) { return { id: t.id, version: t.version, code: t.code, name: t.name, audience: t.audience, body: t.body, status: t.status }; }),
    onboarding: Store.find('mdm.onboarding_item', function () { return true; }).sort(function (a, b) { return dtNum_(a.sort_order) - dtNum_(b.sort_order); }).map(function (i) { return { id: i.id, version: i.version, category: i.category, task: i.task, required: dtBool_(i.required), owner: i.owner_role, order: dtNum_(i.sort_order), status: i.status }; }),
    can: { edit: user.can('mdm.message_template.edit'), onboarding: user.can('mdm.onboarding_item.edit') || user.can('mdm.onboarding_item.create') } };
}
function apiRecTemplateSave_(p, user) {
  var t = Store.get('mdm.message_template', p.id); if (!t) throw new DtError('not_found', 'Not found');
  var body = String(p.body || '').trim(); if (!body) throw new DtError('invalid', 'invalid', [{ field: 'body', message: 'msg.required' }]);
  Tx.run('template_save', user, function (tx) { tx.update('mdm.message_template', t.id, { name: String(p.name || t.name).trim(), body: body, status: p.status === 'inactive' ? 'inactive' : 'active' }, p.version); });
  return apiRecTemplates_({}, user);
}
function apiRecOnbItemSave_(p, user) {
  var old = p.id ? Store.get('mdm.onboarding_item', p.id) : null, task = String(p.task || '').trim();
  if (!task) throw new DtError('invalid', 'invalid', [{ field: 'task', message: 'msg.required' }]);
  if (dtChoices_('mdm.onboarding_item', 'category').indexOf(p.category) < 0) throw new DtError('invalid', 'invalid', [{ field: 'category', message: 'Pick one' }]);
  var vals = { category: p.category, task: task, required: !!p.required, owner_role: dtChoices_('mdm.onboarding_item', 'owner_role').indexOf(p.owner) >= 0 ? p.owner : 'hr', sort_order: Number(p.order) || 0, status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run('onboarding_item_save', user, function (tx) { if (old) tx.update('mdm.onboarding_item', old.id, vals, p.version); else tx.insert('mdm.onboarding_item', vals); });
  return apiRecTemplates_({}, user);
}

/* ---------------------------------------------------------------- report */
/** rec.report {from, to, requisitionId?}: worked out from the stage log, so earlier stages are never undercounted: the funnel (candidates who
 *  reached each stage), days spent in each stage, rejection reasons, and sources by candidates who reached an interview. Task 8: one
 *  requisition's candidates when asked (16.10), and how candidates closed: rejected by reason, withdrew or declined the offer, offer expired. */
function apiRecReport_(p, user) {
  var from = p.from || '0000', to = p.to || '9999', cands = Store.find('hr.candidate', function (c) { var d = dtYmd_(c.created_at); return d >= from && d <= to && (!p.requisitionId || c.requisition_id === p.requisitionId); }), ids = {};
  cands.forEach(function (c) { ids[c.id] = c; });
  var reached = {}, days = {}, nDays = {}, logs = Store.find('hr.candidate_stage_log', function (l) { return ids[l.candidate_id]; }).sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); });
  REC_STAGES_.forEach(function (s) { reached[s] = {}; days[s] = 0; nDays[s] = 0; });
  var last = {};
  logs.forEach(function (l) {
    var i = dtRecStage_(l.to_stage); if (i < 0) return;
    for (var k = 0; k <= i; k++) reached[REC_STAGES_[k]][l.candidate_id] = true;
    if (l.from_stage !== l.to_stage && last[l.candidate_id]) { var st = last[l.candidate_id]; days[st.stage] += (new Date(l.created_at) - st.at) / 864e5; nDays[st.stage]++; }
    if (l.from_stage !== l.to_stage || !last[l.candidate_id]) last[l.candidate_id] = { stage: l.to_stage, at: new Date(l.created_at) };
  });
  var reasons = {}, sources = {}, closed = { withdrawn: 0, expired: 0 }; cands.forEach(function (c) {
    if (c.status === 'rejected') reasons[c.rejection_reason || 'other'] = (reasons[c.rejection_reason || 'other'] || 0) + 1;
    if (c.status === 'withdrawn' || c.status === 'expired') closed[c.status]++;
    var s = sources[c.source] = sources[c.source] || { applied: 0, interviewed: 0, joined: 0 }; s.applied++; if (reached.interview_1[c.id]) s.interviewed++; if (c.status === 'joined') s.joined++;
  });
  var labels = {}; Store.find('mdm.reason_code', function (r) { return r.kind === 'candidate_rejection'; }).forEach(function (r) { labels[r.code] = r.label; });
  return { funnel: REC_STAGES_.map(function (s) { return { stage: s, label: dtRecLabel_(s), count: Object.keys(reached[s]).length, avgDays: nDays[s] ? Math.round(days[s] / nDays[s] * 10) / 10 : null }; }),
    reasons: Object.keys(reasons).map(function (k) { return { code: k, label: labels[k] || k, count: reasons[k] }; }).sort(function (a, b) { return b.count - a.count; }),
    sources: Object.keys(sources).map(function (k) { return Object.assign({ source: k }, sources[k]); }).sort(function (a, b) { return b.interviewed - a.interviewed; }), total: cands.length, closed: closed };
}

/* ---------------------------------------------------------------- nightly */
/** Offers past their date expire; outside interviewers past their last day expire; candidates not taken have their personal details
 *  removed after the retention period (the keyed phone hash stays for the repeat-application check). */
function dtRecNightly_(user) {
  var today = dtIstYmd_(dtAttNow_()), keep = dtPayNum_(user, 'rec.retention_months', 6), cut = dtYmdDate_(today); cut.setMonth(cut.getMonth() - keep);
  var done = { offers: 0, outside: 0, anonymised: 0 };
  var offers = Store.find('hr.offer', function (o) { return o.status === 'issued' && dtYmd_(o.expires_on) < today; });
  var outs = Store.find('hr.external_interviewer', function (x) { return x.status === 'active' && dtYmd_(x.expires_on) < today; });
  var olds = Store.find('hr.candidate', function (c) { return !c.anonymised_at && ['rejected', 'withdrawn', 'expired'].indexOf(c.status) >= 0 && new Date(c.updated_at || c.created_at) < cut; });
  if (!offers.length && !outs.length && !olds.length) return done;
  Tx.run('recruitment_nightly', user, function (tx) {
    offers.forEach(function (o) {
      tx.update('hr.offer', o.id, { status: 'expired' }); var c = Store.get('hr.candidate', o.candidate_id);
      if (c && c.status === 'offered') { tx.update('hr.candidate', c.id, { status: 'expired' }); dtRecLog_(tx, null, c, c.stage, 'expired', { notes: 'Offer v' + o.offer_version + ' expired on ' + dtYmd_(o.expires_on) }); }
      done.offers++;
    });
    outs.forEach(function (x) { tx.update('hr.external_interviewer', x.id, { status: 'expired', token_hash: '' }); done.outside++; });
    olds.forEach(function (c) {
      if (c.cv_file_ref) { try { DriveApp.getFileById(c.cv_file_ref).setTrashed(true); } catch (e) { /* already gone */ } }
      tx.update('hr.candidate', c.id, { full_name: 'Removed', phone: '-', email: '', cv_file_ref: '', cv_file_name: '', current_ctc: '', expected_ctc: '', current_location: '', preferences: '', notes: '', portal_token_hash: '', anonymised_at: new Date() });
      done.anonymised++;
    });
  });
  return done;
}

/** Drop 17.5: an offer's probation in days (older offers kept months). */
function dtOfferProbDays_(o) { return o.probation_days !== '' && o.probation_days != null ? dtNum_(o.probation_days) : (o.probation_months ? Math.round(dtNum_(o.probation_months) * 30.4) : ''); }
