// Drop 20.6: staff feedback and surveys. Anu sends Suma (her department head) a named suggestion and an anonymous concern; the
// anonymous one carries no user and its edit-log entry is the system account; Suma reads both (the concern without a name) and
// answers it; Anu sees the answer under What I sent; Babu sees neither. HR runs an anonymous survey for Stores with 2 questions and
// results from 2 answers: with Anu's answer only nothing shows; after Babu's it shows 4.5 and 50 % yes; nobody answers twice.
const { check, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const t = hr20('206'), { ok } = t, err = r => (r.errors || []).map(e => e.message).join(' | ');
  // HR app: setupAll switches every module of the app on, so it is switched off first to show the refusal
  ok(api('modules.apply', { changes: [{ code: 'FBK', on: false }] }, t.dt), 'FBK off');
  check('off until DigiTrans switches the module on', !api('fb.home', {}, t.T.anu).ok);
  t.mods(['FBK']);
  let h = ok(api('fb.home', {}, t.T.anu), 'h');
  check('Anu may give feedback, to her head too', h.can.give && h.can.head);
  ok(api('fb.send', { to: 'head', kind: 'suggestion', text: 'A second trolley for the store', anonymous: false }, t.T.anu), 's1');
  ok(api('fb.send', { to: 'head', kind: 'concern', text: 'The racks near the door are unsafe', anonymous: true }, t.T.anu), 's2');
  const anon = Store.find('hr.feedback', f => /racks/.test(f.text))[0], sys = Store.find('mdm.user', u => u.is_protected === true || u.is_protected === 'TRUE')[0];
  check('the anonymous one has no giver, and was written by the system account', anon.giver_user_id === '' && anon.created_by === sys.id && !!anon.giver_key, [anon.giver_user_id, anon.created_by]);
  const log = Store.find('wf.audit_log', l => l.record_id === anon.id || (l.after && String(l.after).indexOf(anon.id) >= 0));
  check('its edit-log entry is the system account, not Anu', log.length && log.every(l => l.user_id === sys.id), log.map(l => l.user_id));
  let s = ok(api('fb.home', {}, t.T.sm), 'sm');
  check('Suma reads both: the suggestion from Anu, the concern without a name', s.inbox.length === 2 && s.inbox.find(f => f.kind === 'suggestion').from === 'Anu' && s.inbox.find(f => f.kind === 'concern').from === '' && s.inbox.find(f => f.kind === 'concern').anonymous, s.inbox);
  check('Babu sees neither', ok(api('fb.home', {}, t.T.babu), 'b').inbox.length === 0);
  const c = s.inbox.find(f => f.kind === 'concern');
  ok(api('fb.reply', { id: c.id, version: c.version, reply: 'Fixed on Monday' }, t.T.sm), 'reply');
  h = ok(api('fb.home', {}, t.T.anu), 'h2');
  check('Anu sees the answer to her anonymous concern under What I sent', h.mine.length === 2 && h.mine.find(f => f.kind === 'concern').reply === 'Fixed on Monday');
  check('feedback needs words', !api('fb.send', { to: 'hr', kind: 'idea', text: 'ok' }, t.T.anu).ok);
  // surveys
  let sv = ok(api('sv.save', { title: 'How is work in the store?', questions: [{ q: 'How happy are you at work?', kind: 'rating' }, { q: 'Do you have the tools you need?', kind: 'yes_no' }, { q: 'Anything else?', kind: 'text' }], audience: 'departments', departments: ['D4'], anonymous: true, opens: dtYmd_(dtDay_()), closes: dtYmd_(dtAddDays_(dtDay_(), 7)), minAnswers: 2 }, t.hr), 'sv');
  check('a storekeeper cannot make a survey', !api('sv.save', { title: 'x', questions: [{ q: 'y' }], opens: '2026-12-01', closes: '2026-12-02' }, t.T.anu).ok);
  sv = ok(api('sv.status', { id: sv.id, version: sv.version, to: 'open' }, t.hr), 'open');
  check('opened: Anu and Babu are asked; George (another department) is not', ok(api('fb.home', {}, t.T.anu), 'a').open.length === 1 && ok(api('fb.home', {}, t.T.gm), 'g').open.length === 0);
  ok(api('sv.answer', { id: sv.id, answers: [5, 'yes', 'More light'] }, t.T.anu), 'a1');
  check('Anu cannot answer twice', !api('sv.answer', { id: sv.id, answers: [1, 'no', ''] }, t.T.anu).ok);
  const ans = Store.find('hr.survey_answer', a => a.survey_id === sv.id)[0];
  check('the anonymous answer was written by the system account', ans.created_by === sys.id);
  let res = ok(api('sv.results', { id: sv.id }, t.hr), 'r1');
  check('with one answer the results stay hidden', res.hidden && res.answers === 1);
  let x = api('sv.answer', { id: sv.id, answers: [9, 'maybe', ''] }, t.T.babu);
  check('answers are checked: 1 to 5 and yes or no', !x.ok && /1 to 5/.test(err(x)) && /Yes or no/.test(err(x)), err(x));
  ok(api('sv.answer', { id: sv.id, answers: [4, 'no', ''] }, t.T.babu), 'a2');
  res = ok(api('sv.results', { id: sv.id }, t.hr), 'r2');
  check('two answers: happiness 4.5, tools 50 % yes, the words kept; Stores shown apart', !res.hidden && res.questions[0].avg === 4.5 && res.questions[1].yes === 50 && res.questions[2].texts.join() === 'More light' && res.departments[0].dept === 'D4', res);
  check('Suma (head of Stores) sees the results too; Anu does not', ok(api('sv.results', { id: sv.id }, t.T.sm), 'r3').answers === 2 && !api('sv.results', { id: sv.id }, t.T.anu).ok);
  const k = await uikit('206');
  ok(api('user.language', { lang: 'ml' }, t.T.anu), 'ml');
  await k.signIn(t.L.anu, t.PIN.anu); await k.p.evaluate(() => { S.fbTab = 'mine'; }); await k.go('feedback', 1500);
  let txt = await k.text();
  check('What I sent (Malayalam): the anonymous concern with its answer', txt.includes('ഞാൻ അയച്ചത്') && txt.includes('Fixed on Monday') && txt.includes('പേരില്ലാതെ'), txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-mine');
  await k.p.evaluate(() => { S.fbTab = 'give'; drawFeedback(); }); await k.wait(300);
  check('fits a phone (give)', await k.fits()); await k.shot('2-give');
  done(); process.exit(process.exitCode || 0);
})();
