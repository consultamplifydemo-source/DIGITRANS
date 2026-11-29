// Drop 21.9: enrolment and fees. Tally course, ₹9,000 in 3 monthly parts, 10 classes; the January batch has 2 places. Sharma joins
// with the first part due today: ₹3,000 is billed at once (a draft order); the second falls due in a month and is billed by the night.
// Nair joins at ₹8,000 in 3 parts: ₹2,666.66, ₹2,666.66, ₹2,666.68. The batch is then full. A class with Sharma present; Sharma
// completes; Nair leaves and the parts not yet billed are dropped.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = ymd => { shift = new Real(ymd + 'T10:00:00+05:30').getTime() - Real.now(); };
at('2026-11-30');
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('219'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ');
  check('off until DigiTrans switches the module on', !api('enr.home', {}, tok.exec).ok);
  ok(api('modules.apply', { changes: [{ code: 'ENR', on: true }] }, dt), 'mods');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const svc = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Training fee', hsn_sac: '999293', rate: 1 }, dt), 'svc').item;
  ok(api('items.verifyTax', { id: svc.id, version: Store.get('mdm.item', svc.id).version }, tok.acct), 'v');
  let h = ok(api('enr.courseSave', { name: 'Tally', serviceItemId: svc.id, fee: 9000, instalments: 3, sessions: 10 }, tok.exec), 'c');
  h = ok(api('enr.batchSave', { courseId: h.courses[0].id, name: 'January', start: '2026-11-30', days: ['mon', 'wed', 'fri'], time: '10:00', trainer: 'Mr Joseph', places: 2 }, tok.exec), 'b');
  const bid = h.batches[0].id;
  let b = ok(api('enr.enrol', { batchId: bid, partyId: s.cust.partyId, firstDue: '2026-11-30' }, tok.exec), 'e1');
  const sh = b.students[0];
  check('Sharma: ₹3,000 × 3 a month apart, the first billed at once', sh.plan.map(p => p.due).join() === '2026-11-30,2026-12-30,2027-01-30' && sh.plan[0].orderNo && !sh.plan[1].orderNo && sh.billed === 3000, sh.plan);
  check('in the same batch twice is refused', !api('enr.enrol', { batchId: bid, partyId: s.cust.partyId }, tok.exec).ok);
  const nair = s.customer('Nair', '9847219002');
  b = ok(api('enr.enrol', { batchId: bid, partyId: nair.partyId, fee: 8000, firstDue: '2026-12-15' }, tok.exec), 'e2');
  const na = b.students.find(x => x.name === 'Nair');
  check('Nair: ₹8,000 as ₹2,666.66, ₹2,666.66, ₹2,666.68, none billed yet', na.plan.map(p => p.amount).join() === '2666.66,2666.66,2666.68' && na.billed === 0, na.plan);
  const third = s.customer('Rao', '9847219003');
  const r = api('enr.enrol', { batchId: bid, partyId: third.partyId }, tok.exec);
  check('the batch is full', !r.ok && /full/.test(err(r)), err(r));
  b = ok(api('enr.attend', { batchId: bid, on: '2026-11-30', present: [sh.id] }, tok.exec), 'att');
  check('a class: Sharma 1 of 1, Nair 0 of 1', b.students.find(x => x.name === 'Sharma').present === 1 && b.students.find(x => x.name === 'Nair').present === 0 && b.classes.length === 1);
  b = ok(api('enr.attend', { batchId: bid, on: '2026-11-30', present: [sh.id, na.id] }, tok.exec), 'att2');
  check('marked again the same day: replaced, still one class', b.classes.length === 1 && b.students.find(x => x.name === 'Nair').present === 1);
  at('2026-12-30'); Store._memo = {};
  const user = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
  const res = dtEnrNightly_(user);
  tok.exec = ok(api('auth.signIn', { login: s.login('exec'), secret: s.pin.exec }), 'si').token;
  b = ok(api('enr.batch', { id: bid }, tok.exec), 'b2');
  const sh2 = b.students.find(x => x.name === 'Sharma'), na2 = b.students.find(x => x.name === 'Nair');
  check('30 December: the night bills Sharma\'s second part and Nair\'s first', res === '2 fee orders' && sh2.billed === 6000 && na2.billed === 2666.66, [res, sh2.billed, na2.billed]);
  check('run again the same night: nothing more', dtEnrNightly_(user) === '0 fee orders');
  b = ok(api('enr.finish', { id: sh2.id, version: sh2.version, to: 'completed' }, tok.exec), 'fin');
  check('Sharma completed', b.students.find(x => x.name === 'Sharma').status === 'completed');
  check('leaving needs a reason', !api('enr.finish', { id: na2.id, version: na2.version, to: 'dropped' }, tok.exec).ok);
  b = ok(api('enr.finish', { id: na2.id, version: na2.version, to: 'dropped', reason: 'Moved away' }, tok.exec), 'drop');
  const na3 = b.students.find(x => x.name === 'Nair');
  check('Nair left: the two parts not billed are dropped', na3.status === 'dropped' && na3.plan.filter(p => p.dropped).length === 2);
  at('2027-01-30'); Store._memo = {};
  check('a month later nothing is billed for Nair', dtEnrNightly_(user) === '0 fee orders');
  const k = await uikit('219');
  tok.exec = ok(api('auth.signIn', { login: s.login('exec'), secret: s.pin.exec }), 'si2').token;
  ok(api('user.language', { lang: 'ml' }, tok.exec), 'ml');
  await k.signIn(s.login('exec'), s.pin.exec); await k.p.evaluate(id => enrOpen(id), bid); await k.p.waitForTimeout(1200);
  const txt = await k.text();
  check('The batch (Malayalam): Sharma completed with a certificate', txt.includes('സർട്ടിഫിക്കറ്റ്') && txt.includes('Sharma') && txt.includes('Nair'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-batch');
  done(); process.exit(process.exitCode || 0);
})();
