/**
 * Drop 8.4: the two pages reached by an invitation link, without a DigiTrans sign-in.
 *  - ?c=<token>: a candidate. Their status in plain words, their preferences and CV, and the current offer letter with Accept or
 *    Decline. Nothing is shown before they agree to the use of their data for recruitment.
 *  - ?x=<token>: an outside interviewer. Confidentiality accepted first; then only the candidates assigned to them (name, position,
 *    stage, CV) and their own scorecard. Never salary, HR's notes, other interviewers' scores or the pipeline.
 *
 * The rule that matters: no portal call ever takes a record id from the page to decide whose record it is — the token decides.
 * An interviewer's candidate id is checked against their own assignment list. Only the token's hash is stored; a new link replaces
 * the old one at once, and every link has an end date.
 */
function dtPortalApi_(action, p) {
  p = p || {};
  // Drop 8.6.1: the link's own company is the one in scope (a group company kept in this DigiTrans)
  var rec = action.indexOf('portal.c.') === 0 ? dtPortalCand_(p.token) : action.indexOf('portal.x.') === 0 ? dtPortalExt_(p.token) : action.indexOf('portal.v.') === 0 ? dtPortalVendorOf_(p.token) : action.indexOf('portal.vr.') === 0 && typeof dtPortalRegCompany_ === 'function' ? dtPortalRegCompany_(p.token) : action.indexOf('portal.b.') === 0 && typeof dtPortalBookCompany_ === 'function' ? dtPortalBookCompany_(action, p.token) : null;
  if (rec && rec.company_id) Store.scope(rec.company_id);
  var sys = Jobs.sysUser(rec ? rec.company_id : ''); if (!sys) throw new DtError('setup', 'The app is not set up yet');
  if (action.indexOf('portal.c.') === 0) return dtPortalCandidate_(action.slice(9), p, sys);
  if (action.indexOf('portal.x.') === 0) return dtPortalOutside_(action.slice(9), p, sys);
  if (action.indexOf('portal.v.') === 0) return dtPortalVendor_(action.slice(9), p, sys);   // Drop 19.78: the vendor portal
  if (action.indexOf('portal.vr.') === 0) return dtPortalRegister_(action.slice(10), p, sys);
  if (action.indexOf('portal.b.') === 0) return dtPortalBook_(action.slice(9), p, sys);   // Drop 19.77: the online booking page
  throw new DtError('not_found', 'Not found');
}
function dtPortalCand_(token) {
  var h = token ? dtRecHash_(String(token)) : '', c = h ? Store.find('hr.candidate', function (x) { return x.portal_token_hash === h; })[0] : null;
  if (!c || c.anonymised_at || dtYmd_(c.portal_expires_on) < dtIstYmd_(dtAttNow_())) throw new DtError('link', 'This link has expired or been replaced. Please ask the company for a new one.');
  return c;
}
/** What a candidate sees: a fixed list of fields, built afresh (never a filtered copy of the record). */
function dtPortalCandOut_(c) {
  var req = Store.get('hr.requisition', c.requisition_id) || {}, rp = req.id ? dtRecPos_(req) : {};
  var o = Store.find('hr.offer', function (x) { return x.candidate_id === c.id && ['issued', 'accepted', 'declined'].indexOf(x.status) >= 0; }).sort(function (a, b) { return dtNum_(b.offer_version) - dtNum_(a.offer_version); })[0];
  var shown = { active: 'In progress', on_hold: 'On hold', offered: 'Offer made', joined: 'Joined', rejected: 'Closed', withdrawn: 'Closed', expired: 'Closed' };
  var steps = ['applied', 'screening', 'interview_1', 'offer_issued', 'joined'], at = dtRecStage_(c.stage);
  return { company: dtRecCompany_(), name: c.full_name, position: rp.title || '', applied: dtYmd_(c.created_at), status: shown[c.status] || '', stage: c.status === 'rejected' || c.status === 'withdrawn' || c.status === 'expired' ? '' : dtRecLabel_(c.stage),
    steps: steps.map(function (s) { return { label: dtRecLabel_(s), done: dtRecStage_(s) <= at }; }), consent: !!c.consent_at, cv: c.cv_file_name || '', preferences: dtPayJson_(c.preferences, {}),
    noticeDays: c.notice_days === '' ? '' : dtNum_(c.notice_days), location: c.current_location || '', relocation: c.relocation || '', expires: dtYmd_(c.portal_expires_on),
    offer: o ? { version: dtNum_(o.offer_version), status: o.status, expires: dtYmd_(o.expires_on), proposedJoin: dtYmd_(o.proposed_join_date), joiningDate: dtYmd_(o.joining_date), letter: !!o.letter_file_ref,
      open: o.status === 'issued' && dtYmd_(o.expires_on) >= dtIstYmd_(dtAttNow_()) } : null };
}
function dtPortalCandidate_(what, p, sys) {
  var c = dtPortalCand_(p.token);
  if (what === 'get') return dtPortalCandOut_(c);
  if (what === 'consent') {
    if (!c.consent_at) Tx.run('portal_consent', sys, function (tx) { tx.update('hr.candidate', c.id, { consent_at: new Date() }); dtRecLog_(tx, null, c, c.stage, 'cleared', { notes: 'Agreed to the use of their data for recruitment (link)' }); });
    return dtPortalCandOut_(Store.get('hr.candidate', c.id));
  }
  if (!c.consent_at) throw new DtError('consent', 'Please agree to the use of your details first');
  if (REC_CLOSED_.indexOf(c.status) >= 0 && what !== 'offerPdf') throw new DtError('invalid', 'This application is closed');
  if (what === 'prefs') {
    var pref = { timing: String(p.timing || '').slice(0, 200), mode: ['in_person', 'phone', 'video', ''].indexOf(p.mode || '') >= 0 ? p.mode || '' : '' }, errs = [];
    var nd = p.noticeDays === '' || p.noticeDays == null ? '' : Math.round(Number(p.noticeDays)); if (nd !== '' && !(nd >= 0 && nd <= 365)) errs.push({ field: 'noticeDays', message: '0 to 365 days' });
    if (p.relocation && ['yes', 'no', 'negotiable'].indexOf(p.relocation) < 0) errs.push({ field: 'relocation', message: 'Pick one' });
    if (errs.length) throw new DtError('invalid', 'invalid', errs);
    Tx.run('portal_preferences', sys, function (tx) { tx.update('hr.candidate', c.id, { preferences: JSON.stringify(pref), notice_days: nd, current_location: String(p.location || '').trim().slice(0, 120), relocation: p.relocation || '' }); });
    return dtPortalCandOut_(Store.get('hr.candidate', c.id));
  }
  if (what === 'cv') {
    var ch = dtRecCvStore_(c, p.file);
    Tx.run('portal_cv', sys, function (tx) { tx.update('hr.candidate', c.id, ch); dtRecLog_(tx, null, c, c.stage, 'cleared', { notes: 'CV sent by the candidate' }); });
    return dtPortalCandOut_(Store.get('hr.candidate', c.id));
  }
  var o = Store.find('hr.offer', function (x) { return x.candidate_id === c.id && ['issued', 'accepted', 'declined'].indexOf(x.status) >= 0; }).sort(function (a, b) { return dtNum_(b.offer_version) - dtNum_(a.offer_version); })[0];
  if (what === 'offerPdf') {
    if (!o || !o.letter_file_ref) throw new DtError('not_found', 'No offer letter');
    var b = DriveApp.getFileById(o.letter_file_ref).getBlob();
    return { name: 'Offer letter.pdf', dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(b.getBytes()) };
  }
  if (what === 'respond') {
    if (!o) throw new DtError('not_found', 'No offer to answer');
    Tx.run('portal_offer_response', sys, function (tx) {
      dtRecRespond_(tx, null, o, c, p.response, p.joiningDate, String(p.note || '').trim().slice(0, 500), 'portal');
      dtNotify_(tx, o.issued_by, c.full_name + (p.response === 'accepted' ? ' accepted the offer (joining ' + p.joiningDate + ').' : ' declined the offer.'), 'recruitment');
    });
    return dtPortalCandOut_(Store.get('hr.candidate', c.id));
  }
  throw new DtError('not_found', 'Not found');
}
function dtPortalExt_(token) {
  var h = token ? dtRecHash_(String(token)) : '', x = h ? Store.find('hr.external_interviewer', function (r) { return r.token_hash === h; })[0] : null;
  if (!x || x.status !== 'active' || dtYmd_(x.expires_on) < dtIstYmd_(dtAttNow_())) throw new DtError('link', 'This link has expired or been replaced. Please ask the company for a new one.');
  return x;
}
function dtPortalExtCand_(x, id) {
  if (String(x.candidate_ids || '').split(',').indexOf(String(id)) < 0) throw new DtError('not_found', 'Not found');
  var c = Store.get('hr.candidate', id); if (!c || REC_CLOSED_.indexOf(c.status) >= 0) throw new DtError('not_found', 'This candidate is no longer open');
  return c;
}
function dtPortalOutside_(what, p, sys) {
  var x = dtPortalExt_(p.token);
  if (what === 'nda') { if (!x.nda_acknowledged_at) Tx.run('outside_nda', sys, function (tx) { tx.update('hr.external_interviewer', x.id, { nda_acknowledged_at: new Date() }); tx.log('hr.external_interviewer', x.id, 'update', 'Confidentiality accepted'); }); x = Store.get('hr.external_interviewer', x.id); what = 'get'; }
  if (what === 'get') {
    if (!x.nda_acknowledged_at) return { company: dtRecCompany_(), name: x.full_name, needNda: true, expires: dtYmd_(x.expires_on) };
    Tx.run('outside_seen', sys, function (tx) { tx.update('hr.external_interviewer', x.id, { last_seen_at: new Date() }); });
    var ids = String(x.candidate_ids || '').split(',').filter(Boolean);
    return { company: dtRecCompany_(), name: x.full_name, needNda: false, expires: dtYmd_(x.expires_on),
      candidates: ids.map(function (id) { return Store.get('hr.candidate', id); }).filter(function (c) { return c && REC_CLOSED_.indexOf(c.status) < 0; }).map(function (c) {
        var req = Store.get('hr.requisition', c.requisition_id) || {}, mine = Store.find('hr.interview', function (i) { return i.candidate_id === c.id && i.stage === c.stage && i.external_interviewer_id === x.id; })[0];
        var sch = Store.find('hr.candidate_stage_log', function (l) { return l.candidate_id === c.id && l.external_interviewer_id === x.id && l.outcome === 'scheduled'; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); })[0];
        return { id: c.id, name: c.full_name, position: req.id ? dtRecPos_(req).title : '', stage: dtRecLabel_(c.stage), cv: !!c.cv_file_ref, criteria: dtRecCriteria_(sys, req),
          at: sch && sch.scheduled_at ? new Date(sch.scheduled_at).toISOString() : '', mode: sch ? sch.mode : '', venue: sch ? sch.venue || '' : '',
          mine: mine ? { scores: dtPayJson_(mine.criteria_scores, {}), recommendation: mine.recommendation, comments: mine.comments || '' } : null };
      }) };
  }
  if (!x.nda_acknowledged_at) throw new DtError('consent', 'Please accept the confidentiality terms first');
  if (what === 'cv') {
    var c = dtPortalExtCand_(x, p.candidateId); if (!c.cv_file_ref) throw new DtError('not_found', 'No CV');
    var b = DriveApp.getFileById(c.cv_file_ref).getBlob();
    Tx.run('outside_cv', sys, function (tx) { tx.log('hr.candidate', c.id, 'export', 'CV opened by outside interviewer ' + x.full_name); });
    return { name: c.cv_file_name, dataUrl: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
  }
  if (what === 'score') {
    var c2 = dtPortalExtCand_(x, p.candidateId), req2 = Store.get('hr.requisition', c2.requisition_id);
    Tx.run('outside_scorecard', sys, function (tx) { dtRecScoreWrite_(tx, sys, c2, { external: x.id, role: 'external' }, p, dtRecCriteria_(sys, req2)); });
    return dtPortalOutside_('get', { token: p.token }, sys);
  }
  throw new DtError('not_found', 'Not found');
}
