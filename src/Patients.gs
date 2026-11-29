/**
 * Drop 21.8: patient records (module PAT). A patient is a customer party with a sealed record (date of birth, blood group,
 * allergies, long-term conditions); visits, from an appointment or walked in, with sealed vitals, complaint, notes, diagnosis and a
 * printable prescription; the history newest first. Only the Doctor and Nurse job roles hold these rights (and the Super admins):
 * sealed values never reach the sheet, the edit log or anyone else's screen in plain text.
 */
var PATIENT_ACTIONS = {
  'pat.home': { p: 'ops.patient.view', fn: function (p, u) { return apiPatHome_(p, u); } },
  'pat.save': { any: ['ops.patient.create', 'ops.patient.edit'], fn: function (p, u) { return apiPatSave_(p, u); } },
  'pat.get': { p: 'ops.patient.view', fn: function (p, u) { return apiPatGet_(p, u); } },
  'pat.visit': { any: ['ops.patient_visit.create', 'ops.patient_visit.edit'], fn: function (p, u) { return apiPatVisit_(p, u); } },
  'pat.visitGet': { p: 'ops.patient_visit.view', fn: function (p, u) { return apiPatVisitGet_(p, u); } }
};
var INDUSTRY_ACTIONS = (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS) || {};   // files load in name order on Apps Script
Object.keys(PATIENT_ACTIONS).forEach(function (k) { INDUSTRY_ACTIONS[k] = PATIENT_ACTIONS[k]; });
var PAT_BLOOD_ = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
function dtPatOn_(user) { dtIndOn_(user, 'PAT', 'ops.patient'); }
function dtPatOpen_(s) { if (!s) return {}; try { return JSON.parse(Crypto.dec(s)) || {}; } catch (e) { return {}; } }
function dtPatSeal_(o) { return Crypto.enc(JSON.stringify(o)); }
function dtPatAge_(dob) { if (!dob) return ''; var d = new Date(dob + 'T00:00:00+05:30'), n = dtDay_(), a = n.getFullYear() - d.getFullYear(); if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--; return a; }
function dtPatRow_(x) { var pt = dtParty_(x.party_id), s = dtPatOpen_(x.sealed), last = Store.find('ops.patient_visit', function (v) { return v.patient_id === x.id; }).sort(function (a, b) { return dtDay_(b.visit_on) - dtDay_(a.visit_on); })[0]; return { id: x.id, version: x.version, partyId: x.party_id, name: pt.name || '', phone: dtPartyContacts_(x.party_id).whatsapp || '', sex: x.sex || '', age: dtPatAge_(s.dob), blood: s.blood || '', allergies: s.allergies || '', lastVisit: last ? dtYmd_(last.visit_on) : '', status: x.status }; }
/** pat.home {q}: patients (searched by name or mobile), and today's appointments to start a visit from. */
function apiPatHome_(p, user) {
  dtPatOn_(user); var q = String(p.q || '').toLowerCase().trim();
  var rows = Store.find('ops.patient', function (x) { return x.company_id === user.companyId; }).map(dtPatRow_).filter(function (r) { return !q || r.name.toLowerCase().indexOf(q) >= 0 || r.phone.indexOf(q.replace(/\D/g, '') || '~') >= 0; }).sort(function (a, b) { return (b.lastVisit || '').localeCompare(a.lastVisit || '') || a.name.localeCompare(b.name); }).slice(0, 200);
  var today = dtYmd_(dtDay_()), byParty = {}; Store.find('ops.patient', function (x) { return x.company_id === user.companyId; }).forEach(function (x) { byParty[x.party_id] = x.id; });
  var appts = Config.has('ops.appointment') && user.modules.APT !== false ? Store.find('ops.appointment', function (a) { return a.company_id === user.companyId && dtYmd_(a.appt_on) === today && ['booked', 'arrived', 'done'].indexOf(a.status) >= 0; }).map(function (a) { var r = dtAptRow_(a); return { id: a.id, at: r.at, customer: r.customer, partyId: a.customer_party_id, service: r.service, provider: r.provider, status: a.status, patientId: byParty[a.customer_party_id] || '', visited: Store.find('ops.patient_visit', function (v) { return v.appointment_id === a.id; }).length > 0 }; }).sort(function (a, b) { return a.at.localeCompare(b.at); }) : [];
  return { patients: rows, today: appts, customers: dtIndCustomers_(user), blood: PAT_BLOOD_, can: { add: user.can('ops.patient.create'), visit: user.can('ops.patient_visit.create') } };
}
/** pat.save {id, version, partyId, sex, dob, blood, allergies, conditions}. */
function apiPatSave_(p, user) {
  dtPatOn_(user); var x = p.id ? Store.get('ops.patient', p.id) : Store.find('ops.patient', function (r) { return r.company_id === user.companyId && r.party_id === p.partyId; })[0], errs = [];
  if (x && x.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (!x && !dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the patient: add them as a customer first' });
  var dob = p.dob ? dtDateIn_(p.dob) : ''; if (dob === 'bad' || (dob && dob > dtDay_())) errs.push({ field: 'dob', message: 'Pick the date of birth' });
  if (p.blood && PAT_BLOOD_.indexOf(p.blood) < 0) errs.push({ field: 'blood', message: 'Pick one' });
  if (p.sex && ['female', 'male', 'other'].indexOf(p.sex) < 0) errs.push({ field: 'sex', message: 'Pick one' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { sex: p.sex || '', sealed: dtPatSeal_({ dob: dob ? dtYmd_(dob) : '', blood: p.blood || '', allergies: String(p.allergies || '').trim(), conditions: String(p.conditions || '').trim() }), status: p.status === 'inactive' ? 'inactive' : 'active' }, id = x ? x.id : null;
  Tx.run(x ? 'patient_edit' : 'patient_create', user, function (tx) { if (x) tx.update('ops.patient', x.id, row, x.id === p.id ? p.version : undefined); else id = tx.insert('ops.patient', Object.assign(row, { party_id: p.partyId })).id; });
  return apiPatGet_({ id: id }, user);
}
/** pat.get {id}: the record and every visit, newest first. */
function apiPatGet_(p, user) {
  dtPatOn_(user); var x = Store.get('ops.patient', p.id); if (!x || x.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var s = dtPatOpen_(x.sealed), r = dtPatRow_(x);
  r.dob = s.dob || ''; r.conditions = s.conditions || '';
  r.visits = Store.find('ops.patient_visit', function (v) { return v.patient_id === x.id; }).sort(function (a, b) { return dtDay_(b.visit_on) - dtDay_(a.visit_on) || String(b.visit_no).localeCompare(String(a.visit_no)); }).map(function (v) { var o = dtPatOpen_(v.sealed); return { id: v.id, no: v.visit_no, on: dtYmd_(v.visit_on), by: v.seen_by ? (Store.get('mdm.user', v.seen_by) || {}).display_name || '' : '', complaint: o.complaint || '', diagnosis: o.diagnosis || '', medicines: (o.prescription || []).length, status: v.status }; });
  return r;
}
/** pat.visit {id, version, patientId | partyId, appointmentId, vitals {bp, pulse, temp, weight, spo2}, complaint, notes, diagnosis, prescription: [{medicine, dose, days, note}], close}. */
function apiPatVisit_(p, user) {
  dtPatOn_(user); var v = p.id ? Store.get('ops.patient_visit', p.id) : null; if (p.id && (!v || v.company_id !== user.companyId)) throw new DtError('not_found', 'Not found'); if (v && v.status === 'closed') throw new DtError('invalid', 'This visit is closed');
  var pat = v ? Store.get('ops.patient', v.patient_id) : p.patientId ? Store.get('ops.patient', p.patientId) : null;
  if (!pat && p.partyId) { var got = apiPatSave_({ partyId: p.partyId }, user); pat = Store.get('ops.patient', got.id); }
  if (!pat || pat.company_id !== user.companyId) throw new DtError('invalid', 'invalid', [{ field: 'patientId', message: 'Pick the patient' }]);
  var ap = p.appointmentId ? Store.get('ops.appointment', p.appointmentId) : null; if (p.appointmentId && (!ap || ap.customer_party_id !== pat.party_id)) throw new DtError('invalid', 'That appointment is someone else\'s');
  var vit = p.vitals || {}, rx = (p.prescription || []).filter(function (m) { return String(m.medicine || '').trim(); }).map(function (m) { return { medicine: String(m.medicine).trim(), dose: String(m.dose || '').trim(), days: String(m.days || '').trim(), note: String(m.note || '').trim() }; });
  if (p.close && !String(p.diagnosis || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'diagnosis', message: 'Write the diagnosis before closing the visit' }]);
  var body = { vitals: { bp: String(vit.bp || '').trim(), pulse: String(vit.pulse || '').trim(), temp: String(vit.temp || '').trim(), weight: String(vit.weight || '').trim(), spo2: String(vit.spo2 || '').trim() }, complaint: String(p.complaint || '').trim(), notes: String(p.notes || '').trim(), diagnosis: String(p.diagnosis || '').trim(), prescription: rx };
  var id = v ? v.id : null;
  Tx.run(v ? 'visit_edit' : 'visit_create', user, function (tx) { var row = { sealed: dtPatSeal_(body), seen_by: user.id, status: p.close ? 'closed' : 'open' };
    if (v) tx.update('ops.patient_visit', v.id, row, p.version); else id = tx.insert('ops.patient_visit', Object.assign(row, { visit_no: Numbers.next(tx, user, 'patient_visit'), patient_id: pat.id, appointment_id: ap ? ap.id : '', visit_on: dtDay_() })).id; });
  return apiPatVisitGet_({ id: id }, user);
}
/** pat.visitGet {id}: one visit, unsealed, with the patient, for the screen and the printed prescription. */
function apiPatVisitGet_(p, user) {
  dtPatOn_(user); var v = Store.get('ops.patient_visit', p.id); if (!v || v.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var o = dtPatOpen_(v.sealed), pat = dtPatRow_(Store.get('ops.patient', v.patient_id)), co = dtCompanyNow_();
  return Object.assign({ id: v.id, version: v.version, no: v.visit_no, on: dtYmd_(v.visit_on), status: v.status, by: v.seen_by ? (Store.get('mdm.user', v.seen_by) || {}).display_name || '' : '', patient: pat, company: co.legal_name || co.name || '' }, { vitals: o.vitals || {}, complaint: o.complaint || '', notes: o.notes || '', diagnosis: o.diagnosis || '', prescription: o.prescription || [] });
}
