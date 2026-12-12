/**
 * Drop 21.9: enrolment and fees (module ENR). Courses (fee, instalments, classes); batches (start, days, time, trainer, places);
 * students enrolled in a batch with the fee in equal monthly instalments, each billed as a draft order when it falls due (at once
 * when due already, the rest by the nightly step `fees`); attendance by class; completion, with a printable certificate; a student
 * who leaves has the instalments not yet billed dropped.
 */
var ENROL_ACTIONS = {
  'enr.home': { p: 'ops.enrolment.view', fn: function (p, u) { return apiEnrHome_(p, u); } },
  'enr.courseSave': { any: ['ops.course.create', 'ops.course.edit'], fn: function (p, u) { return apiEnrCourseSave_(p, u); } },
  'enr.batchSave': { any: ['ops.course_batch.create', 'ops.course_batch.edit'], fn: function (p, u) { return apiEnrBatchSave_(p, u); } },
  'enr.batch': { p: 'ops.enrolment.view', fn: function (p, u) { return apiEnrBatch_(p, u); } },
  'enr.enrol': { p: 'ops.enrolment.create', fn: function (p, u) { return apiEnrEnrol_(p, u); } },
  'enr.attend': { p: 'ops.class_attendance.create', fn: function (p, u) { return apiEnrAttend_(p, u); } },
  'enr.finish': { p: 'ops.enrolment.edit', fn: function (p, u) { return apiEnrFinish_(p, u); } }
};
dtIndRegister_(ENROL_ACTIONS);
function dtEnrOn_(user) { dtIndOn_(user, 'ENR', 'ops.enrolment'); }
function dtEnrPlan_(e) { var v = e.plan; if (typeof v === 'string') { try { v = JSON.parse(v || '[]'); } catch (x) { v = []; } } return v || []; }
function dtEnrAddMonths_(ymd, n) { var d = new Date(ymd + 'T00:00:00+05:30'), y = d.getFullYear(), m = d.getMonth() + n, day = d.getDate(), last = new Date(y, m + 1, 0).getDate(); return dtYmd_(new Date(y, m, Math.min(day, last))); }
function dtEnrTaken_(batchId) { return Store.find('ops.enrolment', function (e) { return e.batch_id === batchId && e.status !== 'dropped'; }).length; }
/** enr.home: courses, batches with places taken, and the pickers. */
function apiEnrHome_(p, user) {
  dtEnrOn_(user); var courses = Store.find('ops.course', function (c) { return c.company_id === user.companyId; }).map(function (c) { return { id: c.id, version: c.version, name: c.name, serviceItemId: c.service_item_id, fee: dtNum_(c.fee), instalments: dtNum_(c.instalments), sessions: dtNum_(c.sessions) || '', status: c.status }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }), byC = {};
  courses.forEach(function (c) { byC[c.id] = c; });
  var batches = Store.find('ops.course_batch', function (b) { return b.company_id === user.companyId && (p.all || b.status === 'open'); }).map(function (b) { return { id: b.id, version: b.version, courseId: b.course_id, course: (byC[b.course_id] || {}).name || '', name: b.name, start: dtYmd_(b.start_on), days: b.days || '', time: b.class_time || '', trainer: b.trainer || '', places: dtNum_(b.places), taken: dtEnrTaken_(b.id), status: b.status }; }).sort(function (a, b) { return a.start.localeCompare(b.start); });
  return { courses: courses, batches: batches, customers: dtIndCustomers_(user), services: dtIndItems_(user, 'service'), can: { setup: user.can('ops.course.create'), batch: user.can('ops.course_batch.create'), enrol: user.can('ops.enrolment.create'), attend: user.can('ops.class_attendance.create'), finish: user.can('ops.enrolment.edit') } };
}
/** enr.courseSave {id, version, name, serviceItemId, fee, instalments, sessions, status}. */
function apiEnrCourseSave_(p, user) {
  dtEnrOn_(user); var x = p.id ? Store.get('ops.course', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  var sv = Store.get('mdm.item', p.serviceItemId); if (!sv || sv.kind !== 'service') errs.push({ field: 'serviceItemId', message: 'Pick the service billed' });
  if (!(dtPrNo_(p.fee) > 0)) errs.push({ field: 'fee', message: 'Enter the fee' });
  var n = Math.round(dtPrNo_(p.instalments || 1)); if (!(n >= 1 && n <= 24)) errs.push({ field: 'instalments', message: '1 to 24' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim(), service_item_id: sv.id, fee: Ledger.r2(dtPrNo_(p.fee)), instalments: n, sessions: p.sessions ? Math.round(dtPrNo_(p.sessions)) : '', status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'course_edit' : 'course_create', user, function (tx) { if (x) tx.update('ops.course', x.id, row, p.version); else tx.insert('ops.course', row); });
  return apiEnrHome_({}, user);
}
/** enr.batchSave {id, version, courseId, name, start, days, time, trainer, places, status}. */
function apiEnrBatchSave_(p, user) {
  dtEnrOn_(user); var x = p.id ? Store.get('ops.course_batch', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  var c = Store.get('ops.course', p.courseId); if (!c || c.company_id !== user.companyId || c.status !== 'active') errs.push({ field: 'courseId', message: 'Pick the course' });
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  var a = dtDateIn_(p.start); if (!a || a === 'bad') errs.push({ field: 'start', message: 'Pick a date' });
  var pl = Math.round(dtPrNo_(p.places)); if (!(pl >= 1)) errs.push({ field: 'places', message: 'Enter the places' }); else if (x && pl < dtEnrTaken_(x.id)) errs.push({ field: 'places', message: dtEnrTaken_(x.id) + ' are enrolled already' });
  if (p.time && dtAptMin_(p.time) == null) errs.push({ field: 'time', message: 'HH:MM' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { course_id: c.id, name: String(p.name).trim(), start_on: a, days: (p.days || []).join ? (p.days || []).join(',') : String(p.days || ''), class_time: p.time || '', trainer: String(p.trainer || '').trim(), places: pl, status: ['done', 'cancelled'].indexOf(p.status) >= 0 ? p.status : 'open' };
  Tx.run(x ? 'batch_edit' : 'batch_create', user, function (tx) { if (x) tx.update('ops.course_batch', x.id, row, p.version); else tx.insert('ops.course_batch', row); });
  return apiEnrHome_({}, user);
}
/** enr.batch {id}: the batch, its students with fees billed and attendance, and the classes held. */
function apiEnrBatch_(p, user) {
  dtEnrOn_(user); var b = Store.get('ops.course_batch', p.id); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var c = Store.get('ops.course', b.course_id) || {}, held = Store.find('ops.class_attendance', function (x) { return x.batch_id === b.id; }).sort(function (x, y) { return dtDay_(y.session_on) - dtDay_(x.session_on); });
  var students = Store.find('ops.enrolment', function (e) { return e.batch_id === b.id; }).map(function (e) { var plan = dtEnrPlan_(e), here = held.filter(function (h) { return String(h.present_ids || '').split(',').indexOf(e.id) >= 0; }).length; return { id: e.id, version: e.version, no: e.enrol_no, partyId: e.student_party_id, name: dtParty_(e.student_party_id).name || '', fee: dtNum_(e.fee), plan: plan.map(function (x) { return { due: x.due, amount: x.amount, orderNo: x.orderId ? (Store.get('sales.sales_order', x.orderId) || {}).so_no || '' : '', dropped: !!x.dropped }; }), billed: Ledger.r2(plan.filter(function (x) { return x.orderId; }).reduce(function (s, x) { return s + x.amount; }, 0)), present: here, classes: held.length, completed: e.completed_on ? dtYmd_(e.completed_on) : '', status: e.status }; }).sort(function (x, y) { return x.name.localeCompare(y.name); });
  return { batch: { id: b.id, name: b.name, course: c.name || '', start: dtYmd_(b.start_on), days: b.days || '', time: b.class_time || '', trainer: b.trainer || '', places: dtNum_(b.places), status: b.status, sessions: dtNum_(c.sessions) || '' }, students: students, classes: held.map(function (h) { return { on: dtYmd_(h.session_on), present: String(h.present_ids || '').split(',').filter(Boolean) }; }), company: (dtCompanyNow_() || {}).legal_name || '' };
}
/** Bill every instalment of an enrolment due on or before the day that is not billed yet; returns how many. */
function dtEnrBillDue_(user, e, upto) {
  var plan = dtEnrPlan_(e), c = Store.get('ops.course', (Store.get('ops.course_batch', e.batch_id) || {}).course_id) || {}, n = 0, day = dtYmd_(upto || dtDay_());
  plan.forEach(function (x, i) { if (x.orderId || x.dropped || x.due > day) return; var o = dtIndOrder_(user, e.student_party_id, [{ item_id: c.service_item_id, qty: 1, amount: x.amount }], e.enrol_no + ' ' + (c.name || '') + ' fee ' + (i + 1) + ' of ' + plan.length); x.orderId = o.id; n++; });
  if (n) Tx.run('enrolment_bill', user, function (tx) { tx.update('ops.enrolment', e.id, { plan: plan }); });
  return n;
}
/** enr.enrol {batchId, partyId, fee, instalments, firstDue}: equal monthly parts, the last taking the paisa left over. */
function apiEnrEnrol_(p, user) {
  dtEnrOn_(user); var b = Store.get('ops.course_batch', p.batchId), errs = []; if (!b || b.company_id !== user.companyId || b.status !== 'open') throw new DtError('invalid', 'invalid', [{ field: 'batchId', message: 'Pick an open batch' }]);
  var c = Store.get('ops.course', b.course_id);
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the student: add them as a customer first' });
  else if (Store.find('ops.enrolment', function (e) { return e.batch_id === b.id && e.student_party_id === p.partyId && e.status !== 'dropped'; }).length) errs.push({ field: 'partyId', message: 'Already in this batch' });
  if (dtEnrTaken_(b.id) >= dtNum_(b.places)) errs.push({ field: 'batchId', message: 'The batch is full' });
  var fee = p.fee === '' || p.fee == null ? dtNum_(c.fee) : dtPrNo_(p.fee); if (!(fee > 0)) errs.push({ field: 'fee', message: 'Enter the fee' });
  var n = p.instalments ? Math.round(dtPrNo_(p.instalments)) : dtNum_(c.instalments) || 1; if (!(n >= 1 && n <= 24)) errs.push({ field: 'instalments', message: '1 to 24' });
  var first = p.firstDue ? dtDateIn_(p.firstDue) : dtDay_(); if (first === 'bad') errs.push({ field: 'firstDue', message: 'Pick a date' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var each = Math.floor(fee / n * 100) / 100, plan = []; for (var i = 0; i < n; i++) plan.push({ due: dtEnrAddMonths_(dtYmd_(first), i), amount: i === n - 1 ? Ledger.r2(fee - each * (n - 1)) : each });
  var id; Tx.run('enrol', user, function (tx) { id = tx.insert('ops.enrolment', { enrol_no: Numbers.next(tx, user, 'enrolment'), batch_id: b.id, student_party_id: p.partyId, fee: Ledger.r2(fee), plan: plan, status: 'active' }).id; });
  dtEnrBillDue_(user, Store.get('ops.enrolment', id));
  return apiEnrBatch_({ id: b.id }, user);
}
/** enr.attend {batchId, on, present: [enrolment ids]}: a class held, once a day (saved again it is replaced). */
function apiEnrAttend_(p, user) {
  dtEnrOn_(user); var b = Store.get('ops.course_batch', p.batchId); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var d = p.on ? dtDateIn_(p.on) : dtDay_(); if (d === 'bad' || d > dtDay_() || d < dtDay_(b.start_on)) throw new DtError('invalid', 'invalid', [{ field: 'on', message: 'From the start of the batch to today' }]);
  var mine = {}; Store.find('ops.enrolment', function (e) { return e.batch_id === b.id && e.status !== 'dropped'; }).forEach(function (e) { mine[e.id] = 1; });
  var ids = (p.present || []).filter(function (x) { return mine[x]; }), old = Store.find('ops.class_attendance', function (x) { return x.batch_id === b.id && dtYmd_(x.session_on) === dtYmd_(d); })[0];
  Tx.run('class_attendance', user, function (tx) { if (old) tx.update('ops.class_attendance', old.id, { present_ids: ids.join(',') }); else tx.insert('ops.class_attendance', { batch_id: b.id, session_on: d, present_ids: ids.join(',') }); });
  return apiEnrBatch_({ id: b.id }, user);
}
/** enr.finish {id, version, to: completed | dropped, reason}: completed gives the certificate; dropped drops the parts not yet billed. */
function apiEnrFinish_(p, user) {
  dtEnrOn_(user); var e = Store.get('ops.enrolment', p.id); if (!e || e.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); if (e.status !== 'active') throw new DtError('invalid', 'This enrolment is ' + dtWordOf_(e.status));
  var ch = { status: p.to };
  if (p.to === 'completed') ch.completed_on = dtDay_();
  else if (p.to === 'dropped') { if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]); ch.drop_reason = String(p.reason).trim(); ch.plan = dtEnrPlan_(e).map(function (x) { if (!x.orderId) x.dropped = true; return x; }); }
  else throw new DtError('invalid', 'Pick what to do');
  Tx.run('enrolment_' + p.to, user, function (tx) { tx.update('ops.enrolment', e.id, ch, p.version); });
  return apiEnrBatch_({ id: e.batch_id }, user);
}
/** Nightly: every instalment that falls due today or before is billed as a draft order; whoever enrols students is told. */
function dtEnrNightly_(user) {
  if (user.modules.ENR === false || !Config.has('ops.enrolment')) return 'off';
  var n = 0; Store.find('ops.enrolment', function (e) { return e.company_id === user.companyId && e.status === 'active'; }).forEach(function (e) { n += dtEnrBillDue_(user, e); });
  if (n) Tx.run('fees_told', user, function (tx) { dtUsersWith_(user, 'ops.enrolment.create').forEach(function (u) { dtNotify_(tx, u.id, n + ' course fee orders made today: confirm and bill them', 'courses'); }); });
  return n + ' fee orders';
}
