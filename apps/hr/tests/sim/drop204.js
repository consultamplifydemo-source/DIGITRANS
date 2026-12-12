// Drop 20.4: training. Fire safety is a must for Store Keepers, again every 12 months: Anu and Babu are due. HR plans a session today
// with 1 place; Suma (their manager) puts Anu in; Anu cannot put Babu in; the session is full for Babu. HR marks Anu attended, 80,
// passed, and closes it: Anu is no longer due, Babu still is. Anu rates it 4. Her history shows on her page for Suma.
const { check, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const t = hr20('204'), { ok } = t, err = r => (r.errors || []).map(e => e.message).join(' | ');
  // HR app: setupAll switches every module of the app on, so it is switched off first to show the refusal
  ok(api('modules.apply', { changes: [{ code: 'TRN', on: false }] }, t.dt), 'TRN off');
  check('off until DigiTrans switches the module on', !api('tr.home', {}, t.hr).ok);
  t.mods(['TRN']);
  let h = ok(api('tr.programSave', { title: 'Fire safety', kind: 'safety', mode: 'classroom', hours: 3, mandatory: true, designations: [t.D.sk], refresh: 12 }, t.hr), 'prog');
  const prog = h.programs[0];
  check('a programme, a must for Store Keepers', prog.title === 'Fire safety' && prog.mandatory && prog.designations.join() === t.D.sk);
  check('a must needs its designations', !api('tr.programSave', { title: 'X', kind: 'skill', mode: 'online', mandatory: true, designations: [] }, t.hr).ok);
  h = ok(api('tr.home', {}, t.hr), 'h');
  check('Anu and Babu are due; Suma is not (another designation)', h.due.map(x => x.employee).sort().join() === 'Anu,Babu', h.due);
  const today = dtYmd_(dtDay_());
  let s = ok(api('tr.sessionSave', { programId: prog.id, start: today, end: today, time: '10:00', place: 'Store', trainer: 'Fire officer', capacity: 1 }, t.hr), 'ses');
  check('the session takes the programme\'s title', s.session.title === 'Fire safety' && s.session.status === 'planned');
  const sid = s.session.id;
  check('a storekeeper cannot plan sessions', !api('tr.sessionSave', { title: 'x', start: today }, t.T.anu).ok);
  let r = api('tr.nominate', { sessionId: sid, employeeIds: [t.E.babu.id] }, t.T.anu);
  check('Anu cannot put Babu in', !r.ok && /not in your team/.test(err(r)), err(r));
  s = ok(api('tr.nominate', { sessionId: sid, employeeIds: [t.E.anu.id] }, t.T.sm), 'nom');
  check('Suma puts Anu in; Anu is told', s.attendees.map(a => a.name).join() === 'Anu' && Store.find('wf.notification', n => /Training: Fire safety/.test(n.body || '')).length === 1);
  r = api('tr.nominate', { sessionId: sid, employeeIds: [t.E.babu.id] }, t.hr);
  check('the session is full for Babu', !r.ok && /places left/.test(err(r)), err(r));
  s = ok(api('tr.session', { id: sid }, t.hr), 's');
  r = api('tr.mark', { sessionId: sid, version: s.session.version, done: true, rows: [{ id: s.attendees[0].id, status: 'nominated' }] }, t.hr);
  check('it cannot close while someone is not marked', !r.ok && /Mark everyone/.test(err(r)), err(r));
  s = ok(api('tr.mark', { sessionId: sid, version: s.session.version, done: true, rows: [{ id: s.attendees[0].id, status: 'attended', score: 80, passed: true }] }, t.hr), 'mark');
  check('closed: Anu attended, 80, passed', s.session.status === 'done' && s.attendees[0].status === 'attended' && s.attendees[0].score === 80 && s.attendees[0].passed === true);
  h = ok(api('tr.home', {}, t.hr), 'h2');
  check('Anu is no longer due; Babu still is', h.due.map(x => x.employee).join() === 'Babu', h.due);
  const a = ok(api('tr.session', { id: sid }, t.T.anu), 'as');
  check('Anu may rate it', a.can.rate && a.mine.status === 'attended');
  ok(api('tr.feedback', { id: a.mine.id, version: a.mine.version, rating: 4, comment: 'Useful' }, t.T.anu), 'fb');
  check('rated 4: HR sees it with the comment', ok(api('tr.session', { id: sid }, t.hr), 's3').attendees[0].rating === 4);
  const hist = ok(api('tr.history', { employeeId: t.E.anu.id }, t.T.sm), 'hist');
  check('Suma sees Anu\'s history; Babu does not', hist.rows.length === 1 && hist.rows[0].title === 'Fire safety' && ok(api('tr.history', { employeeId: t.E.anu.id }, t.T.babu), 'h3').rows === null);
  const k = await uikit('204');
  ok(api('user.language', { lang: 'hi' }, t.T.anu), 'hi');
  await k.signIn(t.L.anu, t.PIN.anu); await k.p.evaluate(() => { S.tngTab = 'mine'; }); await k.go('training', 1500);
  let txt = await k.text();
  check('My training (Hindi): Fire safety, attended, 80', txt.includes('मेरा प्रशिक्षण') && txt.includes('Fire safety') && txt.includes('80'), txt.slice(0, 500));
  check('fits a phone', await k.fits()); await k.shot('1-mine');
  await k.signIn(t.loginHr, t.pinHr); await k.p.evaluate(() => { S.tngTab = 'calendar'; }); await k.go('training', 1500);
  txt = await k.text();
  check('HR\'s calendar lists the session under its month', txt.includes('Fire safety') && txt.includes(String(new Date().getFullYear())), txt.slice(0, 400));
  check('fits a phone (calendar)', await k.fits()); await k.shot('2-calendar');
  done(); process.exit(process.exitCode || 0);
})();
