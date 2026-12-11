// Drop 8.0.2: Help in Hindi and Malayalam. Every flowchart box, arrow label and group is translated in both languages; each
// translated topic matches its English one step for step (else it falls back to English); a signed-in person gets Help in
// their language, with untranslated topics marked; the sign-in screen gets the sign-in topic in the language picked there.
// HR app (Task 5): its 11 flowcharts; the everyday topics of this app (Ask to buy is not here); an HR executive in Malayalam.
const { check, signInAs, addUser, done } = require('./lib.js');
dtHelpLoad_();   // Drop 24.4: in the built tree (DT_SRC) the Help data is unpacked on first use; this test reads it directly
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const LANGS = { hi: HELP_TR_HI_, ml: HELP_TR_ML_ };
const script = { hi: /[ऀ-ॿ]/, ml: /[ഀ-ൿ]/ };
const EVERYDAY = ['start', 'signin', 'screens', 'notices', 'help', 'my_profile', 'approve', 'my_attendance', 'my_leave', 'my_pay', 'my_exit'];
const DONE_GROUPS = HELP_GROUPS.map(g => g.g);   // Drop 8.0.5: every group (8.0.3 sales and stores, 8.0.4 HR, 8.0.5 the rest)

Object.keys(LANGS).forEach(lang => {
  const tr = LANGS[lang], L = lang.toUpperCase();
  check(L + ': every group named', HELP_GROUPS.every(g => script[lang].test(tr.groups[g.g] || '')), HELP_GROUPS.filter(g => !tr.groups[g.g]).map(g => g.g));
  const missingNodes = [], missingEdges = [];
  HELP_FLOWS.forEach(f => {
    const ft = tr.flows[f.id] || {};
    if (!ft.t || !ft.sum) missingNodes.push(f.id + ' title');
    f.nodes.forEach(n => { if (!(ft.nodes || {})[n[0]]) missingNodes.push(f.id + '.' + n[0]); });
    f.edges.forEach(e => { if (e[2] && !tr.edges[e[2]]) missingEdges.push(e[2]); });
  });
  check(L + ': all ' + HELP_FLOWS.length + ' flowcharts, every box translated', HELP_FLOWS.length === 11 && !missingNodes.length, missingNodes);   // HR app: overview, people, attendance, leave, payroll, recruitment, approvals, exit, setup, mywork, develop
  check(L + ': every arrow label translated', !missingEdges.length, [...new Set(missingEdges)]);
  const extra = []; HELP_FLOWS.forEach(f => Object.keys((tr.flows[f.id] || {}).nodes || {}).forEach(k => { if (!f.nodes.some(n => n[0] === k)) extra.push(f.id + '.' + k); }));
  check(L + ': no translation for a box that no longer exists', !extra.length, extra);
  const byId = {}; HELP_TOPICS.forEach(t => { byId[t.id] = t; });
  const off = Object.keys(tr.topics).filter(id => !byId[id] || !dtHelpTopicTr_(byId[id], tr));
  check(L + ': every translated topic matches its English one step for step', !off.length, off);
  check(L + ': the ' + EVERYDAY.length + ' everyday topics are translated, in ' + (lang === 'hi' ? 'Devanagari' : 'Malayalam script'),
    EVERYDAY.every(id => tr.topics[id] && script[lang].test(tr.topics[id].t) && tr.topics[id].steps.every(s => script[lang].test(s[0] + s[1]))), EVERYDAY.filter(id => !tr.topics[id]));
  const missing = HELP_TOPICS.filter(t => DONE_GROUPS.indexOf(t.g) >= 0 && !tr.topics[t.id]).map(t => t.id);
  check(L + ': every topic of the groups done so far (' + DONE_GROUPS.join(', ') + ') is translated', !missing.length, missing);
});

// a topic changed in English falls back to English
const t0 = HELP_TOPICS.find(t => t.id === 'notices'), saved = t0.steps;
t0.steps = saved.concat([['Extra step', 'Added later in English']]);
check('a topic given a new English step shows in English until its translation catches up', dtHelpTopicOut_(t0, {}, {}, HELP_TR_ML_).en === true && dtHelpTopicOut_(t0, {}, {}, HELP_TR_ML_).t === 'Notices');
t0.steps = saved;
check('…and in Malayalam again once it matches', dtHelpTopicOut_(t0, {}, {}, HELP_TR_ML_).t === 'അറിയിപ്പുകൾ');

// a signed-in person in Malayalam
const dt = signInAs('digitrans.admin', '246810', '730519');
const sales = addUser(dt, 'Asha HR', '9876543210', ['HR_EXEC']);
ok(api('user.language', { lang: 'ml' }, sales), 'ml');
const g = ok(api('help.guide', {}, sales), 'guide');
const tp = id => g.topics.find(t => t.id === id);
check('help.guide in Malayalam: the language, groups and the start topic', g.lang === 'ml' && g.groups.find(x => x.g === 'start').t === 'തുടക്കം' && tp('start').t === 'തുടക്കം' && !tp('start').en);
check('who does it is translated too (Everyone)', tp('start').who[0] === 'എല്ലാവരും', tp('start').who);
check('Drop 8.0.5: every topic is translated, none is marked English', g.topics.every(t => !t.en), g.topics.filter(t => t.en).map(t => t.id));
check('Employees is in Malayalam', tp('employees') && !tp('employees').en && tp('employees').t === HELP_TR_ML_.topics.employees.t && /[ഀ-ൿ]/.test(tp('employees').t), tp('employees') && tp('employees').t);
check('Recruitment is in Malayalam', tp('recruitment') && !tp('recruitment').en && tp('recruitment').t === HELP_TR_ML_.topics.recruitment.t);
check('searching finds a translated topic by Malayalam or English words', /ലോഗിൻ/.test(tp('signin').kw) && /pin/i.test(tp('signin').kw));
const o2c = g.flows.find(f => f.id === 'mywork');
check('flowcharts: title, boxes and arrows in Malayalam', o2c.t === 'ദിനംപ്രതിയുള്ള ജോലി' && o2c.nodes.find(n => n.id === 'c').l === 'അവധി' && o2c.edges.some(e => e[2] === 'അതെ'), [o2c.t, o2c.edges]);
ok(api('user.language', { lang: 'en' }, sales), 'en');
const ge = ok(api('help.guide', {}, sales), 'guide en');
check('back in English: everything English, nothing marked', ge.lang === 'en' && ge.topics.find(t => t.id === 'start').t === 'Getting started' && ge.topics.every(t => !t.en));

// before sign-in
const pubHi = api('help.public', { lang: 'hi' }), pubEn = api('help.public', {}), pubBad = api('help.public', { lang: 'xx' });
check('sign-in screen: the sign-in topic in Hindi when Hindi is picked', pubHi.ok && pubHi.data.topics[0].t === 'लॉग इन: पिन और पासवर्ड' && pubHi.data.groups[0].t === 'शुरुआत');
check('…in English when nothing or an unknown language is sent', pubEn.data.topics[0].t === 'Signing in: PIN and password' && pubBad.data.lang === 'en');
done();
