// Drop 8.4: recruitment. A requisition raised by the line manager and approved by someone else; candidates against it only when approved;
// the stages one at a time with an outcome; a no-show counted; scorecards (the line manager's reject closes); an outside interviewer by an
// expiring link (confidentiality first, only their candidates, never salary); the offer worked out by the payroll rules (figures by hand),
// approval above the range, the PDF letter; the candidate's link (consent first, accept with a joining date, a new link stops the old);
// joining makes the employee with the offer's salary and links the checklist; messages as WhatsApp links; the funnel; the nightly job.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const sales = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const at = (ymd, hm) => new Date(ymd + 'T' + hm + ':00+05:30');
const clock = (ymd, hm) => { DT_NOW_ = () => at(ymd, hm || '10:00'); };
const ctxU = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
clock('2026-11-16');

// ================= 0. the organisation
const fac = ok(api('worksites.save', { name: 'Factory', kind: 'factory', line1: 'KINFRA', city: 'Kochi', state: '32', pin: '682030', lat: 10.0159, lng: 76.3419, radius: 200 }, hr), 'fac').rows.find(s => s.name === 'Factory').id;
const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
des('sup', { title: 'Production Supervisor', dept: 'D5', level: 'L3', reportsTo: D.gm });
des('op', { title: 'Machine Operator', dept: 'D5', level: 'L4', reportsTo: D.sup });
const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
pos('md', { designationId: D.md, headcount: 1, siteId: fac }); pos('gm', { designationId: D.gm, headcount: 1, siteId: fac }); pos('sup', { designationId: D.sup, headcount: 1, siteId: fac }); pos('op', { designationId: D.op, headcount: 2, siteId: fac });
check('the operator position reports to the supervisor position', Store.get('mdm.position', P.op).reports_to_position_id === P.sup);
const supRes = ok(api('employees.save', { first: 'Sunil', type: 'permanent', joined: '2024-06-01', positionId: P.sup, phone: '9847300002', giveAccess: true }, hr), 'sup');
const sup = signInAs(supRes.secrets.login, supRes.secrets.pin, '612347'), supEmp = supRes.employee;
const tiles = tok => ok(api('me', {}, tok), 'me').tiles.map(x => x.a);
check('the Recruitment tile: HR and the Owner, and the supervisor as line manager of the operator position; not a sales executive', tiles(hr).includes('recruitment') && tiles(owner).includes('recruitment') && tiles(sup).includes('recruitment') && !tiles(sales).includes('recruitment'));

// ================= 1. the requisition
let home = ok(api('rec.home', {}, sup), 'home gm');
check('the line manager may raise for the operator position (2 vacancies)', home.can.raise && home.positions.some(x => x.id === P.op && x.vacancies === 2));
let r = api('rec.reqSave', { positionId: P.op, headcount: 2, reason: 'new', justification: 'Second shift', type: 'permanent' }, sales);
check('a sales executive cannot ask to hire', !r.ok);
r = api('rec.reqSave', { positionId: P.op, headcount: 3, reason: 'new', justification: 'Second shift', type: 'permanent' }, sup);
check('more than the vacancies is refused', !r.ok && /2 vacancy/.test(err(r)));
r = api('rec.reqSave', { positionId: P.op, headcount: 2, reason: 'new', justification: '', type: 'permanent' }, sup);
check('a requisition needs a reason in words', !r.ok && /justification/.test(err(r)));
home = ok(api('rec.reqSave', { positionId: P.op, headcount: 2, reason: 'new', justification: 'Second shift from January', type: 'permanent', ctcMin: 240000, ctcMax: 330000, target: '2026-12-15' }, sup), 'raise');
const req = home.requisitions[0];
check('the requisition is numbered and waits (REQ/…)', /^REQ\//.test(req.no) && req.status === 'pending' && req.open === 2 && String(Store.get('hr.requisition', req.id).ctc_max).startsWith('enc1:'));
check('the vacancy is now taken by the requisition', ok(api('rec.home', {}, sup), 'h').positions.every(x => x.id !== P.op));
check('the Owner is told', Store.find('wf.notification', n => n.recipient_id === Store.find('mdm.user', u => u.login === 'omana@demo.in')[0].id && /asks to hire 2/.test(n.body)).length === 1);
r = api('rec.reqDecide', { id: req.id, version: req.version, decision: 'approve' }, sup);
check('the person who raised it cannot approve it', !r.ok);
r = api('rec.reqDecide', { id: req.id, version: req.version, decision: 'approve' }, hr);
check('HR cannot approve requisitions', !r.ok);
r = api('rec.candSave', { requisitionId: req.id, name: 'Ravi Kumar', phone: '9846011111', source: 'walk_in' }, hr);
check('no candidates before the requisition is approved', !r.ok && /approved requisition/.test(err(r)));
r = api('rec.reqDecide', { id: req.id, version: req.version, decision: 'reject' }, owner);
check('turning down needs a reason', !r.ok && /note/.test(err(r)));
ok(api('rec.reqDecide', { id: req.id, version: req.version, decision: 'approve' }, owner), 'approve req');
check('approved; the line manager is told', Store.get('hr.requisition', req.id).status === 'approved' && Store.find('wf.notification', n => /approved: recruitment can start/.test(n.body)).length === 1);

// ================= 2. candidates and stages
let chk = ok(api('rec.check', { phone: '9846011111' }, hr), 'check');
check('a new phone: no earlier application', chk.matches.length === 0 && chk.phone === '+919846011111');
let ravi = ok(api('rec.candSave', { requisitionId: req.id, name: 'Ravi Kumar', phone: '9846011111', email: 'ravi@mail.in', source: 'walk_in', currentCtc: 216000, expectedCtc: 300000, noticeDays: 30, notes: 'Strong on CNC' }, hr), 'ravi');
check('the candidate is numbered, at Application received, salary sealed', /^CAN\//.test(ravi.no) && ravi.stage === 'applied' && ravi.status === 'active' && String(Store.get('hr.candidate', ravi.id).expected_ctc).startsWith('enc1:') && ravi.log.length === 1);
const mv = (c, b, tok) => ok(api('rec.move', Object.assign({ id: c.id, version: Store.get('hr.candidate', c.id).version }, b), tok || hr), 'move');
r = api('rec.move', { id: ravi.id, version: Store.get('hr.candidate', ravi.id).version, direction: 'forward' }, hr);
check('a move needs an outcome', !r.ok && /outcome/.test(err(r)));
ravi = mv(ravi, { direction: 'forward', outcome: 'passed', notes: 'CV fits' });
ravi = mv(ravi, { direction: 'forward', outcome: 'passed' });
check('one stage at a time: applied → screening → phone call', ravi.stage === 'phone_screen' && ravi.log.length === 3);
ravi = mv(ravi, { outcome: 'no_show', notes: 'Did not pick up' });
check('a no-show is counted without moving', ravi.stage === 'phone_screen' && ravi.noShows === 1 && ravi.log.slice(-1)[0].outcome === 'no_show');
ravi = mv(ravi, { direction: 'back', outcome: 'passed' });
check('back one stage is logged', ravi.stage === 'screening' && /Moved back/.test(ravi.log.slice(-1)[0].notes));
ravi = mv(ravi, { direction: 'forward', outcome: 'passed' }); ravi = mv(ravi, { direction: 'forward', outcome: 'passed' });
check('now at Interview 1', ravi.stage === 'interview_1');
r = api('rec.schedule', { id: ravi.id, at: '2026-11-18T11:00:00+05:30', mode: 'in_person', venue: 'Factory office', interviewerId: supEmp.id }, hr);
ravi = ok(r, 'schedule');
check('the interview is scheduled with the supervisor, who is told', ravi.log.slice(-1)[0].outcome === 'scheduled' && /Sunil/.test(ravi.log.slice(-1)[0].interviewer) && Store.find('wf.notification', n => /Please interview Ravi Kumar/.test(n.body)).length === 1);
let gv = ok(api('rec.cand', { id: ravi.id }, sup), 'gm view');
check('the line manager sees the candidate but not HR\'s notes or salary figures', gv.access === 'line' && gv.notes === '' && gv.currentCtc === '' && gv.expectedCtc === '' && gv.log.every(l => l.notes === ''), [gv.access, gv.notes, gv.currentCtc, gv.log.map(l=>l.notes)]);
check('a sales executive cannot open the candidate', !api('rec.cand', { id: ravi.id }, sales).ok);
const crit = gv.criteria, sc = (n) => { const o = {}; crit.forEach(k => { o[k] = n; }); return o; };
r = api('rec.score', { candidateId: ravi.id, scores: { [crit[0]]: 6 }, recommendation: 'proceed' }, sup);
check('every criterion is scored 1 to 5', !r.ok && /Score 1 to 5/.test(err(r)));
gv = ok(api('rec.score', { candidateId: ravi.id, scores: sc(4), recommendation: 'proceed', comments: 'Good' }, sup), 'score');
check('the supervisor\'s scorecard is the line manager\'s (average 4)', gv.scorecards.length === 1 && gv.scorecards[0].role === 'line_manager' && gv.scorecards[0].average === 4 && gv.scorecards[0].mine);
gv = ok(api('rec.score', { candidateId: ravi.id, scores: sc(5), recommendation: 'proceed' }, sup), 'score again');
check('sending again corrects the same scorecard', gv.scorecards.length === 1 && gv.scorecards[0].average === 5);
check('the supervisor has the candidate under My interviews', ok(api('rec.home', {}, sup), 'h').interviews.some(x => x.id === ravi.id && x.scored));

// ================= 3. an outside interviewer
r = api('rec.extSave', { name: 'Dr Mathew', organisation: 'CNC Institute', phone: '9847055555', expires: '2027-01-31' }, hr);
check('outside access is at most 30 days (setting)', !r.ok && /At most until 2026-12-16/.test(err(r)));
let ext = ok(api('rec.extSave', { name: 'Dr Mathew', organisation: 'CNC Institute', phone: '9847055555', expires: '2026-11-30' }, hr), 'ext').rows[0];
const xl = ok(api('rec.extLink', { id: ext.id }, hr), 'xlink'), xtok = xl.url.split('?x=')[1];
check('an invitation link, never a password; only its hash is kept', /\?x=/.test(xl.url) && Store.get('hr.external_interviewer', ext.id).token_hash !== xtok && Store.get('hr.external_interviewer', ext.id).token_hash.length > 20);
let px = ok(api('portal.x.get', { token: xtok }), 'px');
check('confidentiality comes first: nothing else is shown', px.needNda && !px.candidates);
r = api('portal.x.score', { token: xtok, candidateId: ravi.id, scores: sc(3), recommendation: 'proceed' });
check('no scorecard before confidentiality is accepted', !r.ok);
px = ok(api('portal.x.nda', { token: xtok }), 'nda');
check('after accepting: no candidates until one is assigned', !px.needNda && px.candidates.length === 0);
r = api('portal.x.score', { token: xtok, candidateId: ravi.id, scores: sc(3), recommendation: 'proceed' });
check('a candidate not assigned to them is refused', !r.ok);
ok(api('rec.schedule', { id: ravi.id, at: '2026-11-19T15:00:00+05:30', mode: 'video', externalId: ext.id }, hr), 'schedule ext');
px = ok(api('portal.x.get', { token: xtok }), 'px2');
const pxs = JSON.stringify(px);
check('they see Ravi: name, position, stage, criteria; never phone, salary or notes', px.candidates.length === 1 && px.candidates[0].name === 'Ravi Kumar' && px.candidates[0].position === 'Machine Operator' && !/9846011111|CNC\"|300000|Strong on CNC|ctc/i.test(pxs));
px = ok(api('portal.x.score', { token: xtok, candidateId: ravi.id, scores: sc(3), recommendation: 'proceed', comments: 'Knows the machines' }), 'xscore');
check('the outside scorecard is kept as theirs', px.candidates[0].mine.recommendation === 'proceed' && Store.find('hr.interview', i => i.external_interviewer_id === ext.id && i.panel_role === 'external').length === 1);
check('a made-up token is refused', !api('portal.x.get', { token: 'abc' }).ok && !api('portal.c.get', { token: xtok }).ok);

// ================= 4. turned down, again, and the line manager's reject
let meera = ok(api('rec.candSave', { requisitionId: req.id, name: 'Meera Nair', phone: '9846022222', source: 'job_portal' }, hr), 'meera');
r = api('rec.close', { id: meera.id, version: Store.get('hr.candidate', meera.id).version, action: 'reject' }, hr);
check('rejecting needs a reason from the list', !r.ok && /reason/.test(err(r)));
const reason = ok(api('rec.home', {}, hr), 'h').reasons[0].code;
meera = ok(api('rec.close', { id: meera.id, version: Store.get('hr.candidate', meera.id).version, action: 'reject', reason, note: 'Too far' }, hr), 'reject');
check('rejected with the reason', meera.status === 'rejected' && meera.rejectionReason === reason);
chk = ok(api('rec.check', { phone: '+91 98460 22222' }, hr), 'check2');
check('the same phone again: the earlier application and the 6-month waiting period', chk.matches.length === 1 && new RegExp('waiting period runs until ' + (() => { const d = new Date(Date.now() + 5.5 * 3600e3); d.setUTCMonth(d.getUTCMonth() + 6); return d.toISOString().slice(0, 10); })()).test(chk.coolingWarning));
let kiran = ok(api('rec.candSave', { requisitionId: req.id, name: 'Kiran Das', phone: '9846033333', source: 'referral', referredBy: supEmp.id }, hr), 'kiran');
kiran = ok(api('rec.score', { candidateId: kiran.id, scores: sc(2), recommendation: 'reject', comments: 'No machine experience' }, sup), 'lm reject');
check('the line manager\'s reject closes the candidacy', kiran.status === 'rejected' && kiran.rejectionReason === 'line_manager');
r = api('rec.close', { id: kiran.id, version: Store.get('hr.candidate', kiran.id).version, action: 'reopen' }, hr);
check('reopening needs a reason', !r.ok && /note/.test(err(r)));
kiran = ok(api('rec.close', { id: kiran.id, version: Store.get('hr.candidate', kiran.id).version, action: 'reopen', note: 'Second look' }, hr), 'reopen');
check('reopened and logged', kiran.status === 'active' && kiran.log.slice(-1)[0].outcome === 'reopened');
ok(api('rec.close', { id: kiran.id, version: Store.get('hr.candidate', kiran.id).version, action: 'withdraw', note: 'Took another job' }, hr), 'withdraw');

// ================= 5. the offer
ravi = mv(ravi, { direction: 'forward', outcome: 'passed' }); ravi = mv(ravi, { direction: 'forward', outcome: 'passed' });
r = api('rec.offerIssue', { candidateId: ravi.id, components: { BASIC: 15000 } }, hr);
check('no offer before offer discussion', !r.ok && /offer discussion stage/.test(err(r)));
ravi = mv(ravi, { direction: 'forward', outcome: 'passed' });
check('at Offer discussion', ravi.stage === 'offer_discussion');
r = api('rec.move', { id: ravi.id, version: Store.get('hr.candidate', ravi.id).version, direction: 'forward', outcome: 'passed' }, hr);
check('from offer discussion only the offer moves the candidate', !r.ok && /by the offer/.test(err(r)));
// Basic 15,000 + HRA 6,000 + special 4,000 = gross 25,000. Wages (basic + special) 19,000; HRA 6,000 is under half the pay, so nothing is added.
// PF on 19,000 (ceiling 25,000): employee 2,280; employer 12 % = 2,280, of which pension 8.33 % = 1,583, PF 697; EDLI 95; admin 95.
// ESI on 19,000 (≤ 21,000): employee 0.75 % = 142.5 → 143; employer 3.25 % = 617.5 → 618. Kerala PT: 25,000 × 6 = 1.5 lakh a half-year → 1,250 / 6 = 208.
// Income tax: 3,00,000 − 75,000 = 2,25,000 → nil. Gratuity 19,000 × 15 / 26 / 12 = 913.
// Employer cost 697 + 1,583 + 95 + 95 + 618 + 913 = 4,001 → cost to company 29,001 a month, 3,48,012 a year. Take-home 25,000 − 2,280 − 143 − 208 = 22,369.
const comps = { BASIC: 15000, HRA: 6000, SPECIAL: 4000 };
const est = ok(api('rec.estimate', { candidateId: ravi.id, components: comps }, hr), 'estimate');
check('the estimate: gross 25,000, wages 19,000', est.gross === 25000 && est.wages === 19000 && est.deemed === 0);
check('PF 2,280 / pension 1,583 / employer PF 697 / EDLI 95 / admin 95', est.pf.employee === 2280 && est.pf.eps === 1583 && est.pf.employer === 697 && est.pf.edli === 95 && est.pf.admin === 95, est.pf);
check('ESI 143 and 618; Kerala professional tax 208 a month; no income tax', est.esi.covered && est.esi.employee === 143 && est.esi.employer === 618 && est.pt === 208 && est.tax.monthly === 0, [est.esi, est.pt]);
check('gratuity 913; cost to company 29,001 a month, 3,48,012 a year; take-home 22,369', est.gratuity === 913 && est.ctcMonthly === 29001 && est.ctcAnnual === 348012 && est.takeHome === 22369, est);
check('above the requisition\'s range of 3,30,000', est.range.above && est.range.max === 330000);
const fit = ok(api('rec.estimate', { candidateId: ravi.id, fit: { annual: 330000, components: comps } }, hr), 'fit');
check('fitting to a cost to company of 3,30,000 keeps the split and lands within ₹24 a year', Math.abs(fit.ctcAnnual - 330000) <= 24 && fit.ctcAnnual <= 330000 + 24 && fit.components.BASIC > fit.components.HRA, [fit.ctcAnnual, fit.components]);
check('a sales executive cannot work out offers', !api('rec.estimate', { candidateId: ravi.id, components: comps }, sales).ok);
ravi = ok(api('rec.offerIssue', { candidateId: ravi.id, components: comps, proposedJoin: '2026-12-01', probation: 6, notice: 30 }, hr), 'offer');
let offer = ravi.offers[0];
check('above the range the offer waits for approval; the candidate stays at offer discussion', offer.status === 'pending_approval' && offer.needsApproval && ravi.stage === 'offer_discussion' && !offer.letter);
check('the offer is sealed in the sheet', String(Store.get('hr.offer', offer.id).snapshot).startsWith('enc1:'));
check('HR cannot approve offers', !api('rec.offerDecide', { id: offer.id, decision: 'approve' }, hr).ok);
home = ok(api('rec.home', {}, owner), 'home owner');
check('the Owner has it waiting', home.waitingOffers.some(x => x.id === offer.id));
ok(api('rec.offerDecide', { id: offer.id, version: Store.get('hr.offer', offer.id).version, decision: 'approve' }, owner), 'approve offer');
ravi = ok(api('rec.cand', { id: ravi.id }, hr), 'ravi'); offer = ravi.offers[0];
check('approved: issued, open 7 days, the letter made; the candidate at Offer sent', offer.status === 'issued' && offer.expires === '2026-11-23' && offer.letter && ravi.stage === 'offer_issued' && ravi.status === 'offered');
const pdf = ok(api('rec.offerPdf', { id: offer.id }, hr), 'pdf');
check('the letter is a PDF in the candidate\'s folder', /offer v1\.pdf$/.test(pdf.name) && /^data:application\/pdf/.test(pdf.dataUrl), pdf.name);

// ================= 6. the candidate's link
const cl = ok(api('rec.portalLink', { id: ravi.id }, hr), 'clink'), ctok = cl.url.split('?c=')[1];
check('the candidate link lasts 90 days', cl.expires === '2027-02-14');
let pc = ok(api('portal.c.get', { token: ctok }), 'pc');
check('before consent they see their status, and that consent is needed', pc.consent === false && pc.name === 'Ravi Kumar' && pc.status === 'Offer made');
r = api('portal.c.respond', { token: ctok, response: 'accepted', joiningDate: '2026-12-01' });
check('nothing can be done before consent', !r.ok);
pc = ok(api('portal.c.consent', { token: ctok }), 'consent');
check('consent recorded; the offer is open', pc.consent && pc.offer.open && pc.offer.version === 1 && !!Store.get('hr.candidate', ravi.id).consent_at, pc.offer);
check('the candidate sees a fixed list: no notes, salary they asked for, scorecards or phone', !/Strong on CNC|300000|216000|9846011111|scorecard|criteria/i.test(JSON.stringify(pc)));
check('the candidate can open the letter', /^data:application\/pdf/.test(ok(api('portal.c.offerPdf', { token: ctok }), 'cpdf').dataUrl));
const cl2 = ok(api('rec.portalLink', { id: ravi.id }, hr), 'clink2'), ctok2 = cl2.url.split('?c=')[1];
check('a new link stops the old one', !api('portal.c.get', { token: ctok }).ok && ok(api('portal.c.get', { token: ctok2 }), 'pc2').consent);
r = api('portal.c.respond', { token: ctok2, response: 'accepted' });
check('accepting needs the joining date', !r.ok && /joiningDate/.test(err(r)));
pc = ok(api('portal.c.respond', { token: ctok2, response: 'accepted', joiningDate: '2026-12-01', note: 'Thank you' }), 'accept');
ravi = ok(api('rec.cand', { id: ravi.id }, hr), 'ravi2');
check('accepted on the link: Offer answered, the checklist made from the 19 items', ravi.offers[0].status === 'accepted' && ravi.offers[0].responseBy === 'portal' && ravi.stage === 'offer_response' && ravi.tasks.length === 19 && ravi.can.join);
check('HR is told', Store.find('wf.notification', n => /Ravi Kumar accepted the offer \(joining 2026-12-01\)/.test(n.body)).length === 1);

// ================= 7. joining and onboarding
check('a sales executive cannot make the joining', !api('rec.join', { candidateId: ravi.id }, sales).ok);
ravi = ok(api('rec.join', { candidateId: ravi.id }, hr), 'join');
const newEmp = Store.get('mdm.employee', ravi.employeeId);
check('joined: an employee on the operator position from the joining date, with a one-time sign-in', ravi.status === 'joined' && ravi.stage === 'joined' && newEmp && newEmp.position_id === P.op && dtYmd_(newEmp.join_date) === '2026-12-01' && ravi.secrets && ravi.secrets.pin);
const salRow = Store.find('hr.salary_structure', s => s.employee_id === newEmp.id)[0];
check('the offer\'s salary becomes theirs, approved (the Owner approved the offer)', salRow && salRow.status === 'approved' && dtUnseal_(salRow.monthly_gross) === '25000' && dtYmd_(salRow.effective_from) === '2026-12-01' && salRow.reason === 'joining');
check('the checklist is linked to the employee; payroll sees the open required tasks', Store.find('hr.onboarding_task', t => t.employee_id === newEmp.id).length === 19 && dtOnboardingOpen_(newEmp.id) > 0);
check('one of two places filled: the requisition stays approved', Store.get('hr.requisition', req.id).status === 'approved' && ok(api('rec.home', {}, hr), 'h').requisitions[0].open === 1);
const reqTask = ravi.tasks.find(t => t.required), lmTask = ravi.tasks.find(t => t.owner === 'line_manager');
r = api('rec.task', { id: reqTask.id, version: reqTask.version, status: 'not_applicable' }, hr);
check('a required task cannot be set aside', !r.ok && /required task/.test(err(r)));
const before = dtOnboardingOpen_(newEmp.id);
ok(api('rec.task', { id: reqTask.id, version: reqTask.version, status: 'done' }, hr), 'task');
check('a task done counts down the open ones', dtOnboardingOpen_(newEmp.id) === before - 1);
if (lmTask) {
  check('a sales executive cannot tick the line manager\'s task', !api('rec.task', { id: lmTask.id, version: lmTask.version, status: 'done' }, sales).ok);
  ok(api('rec.task', { id: lmTask.id, version: lmTask.version, status: 'done' }, sup), 'lm task');
  check('the line manager ticks their own task', Store.get('hr.onboarding_task', lmTask.id).status === 'done');
}

// ================= 8. messages and the report
const dr = ok(api('rec.draft', { candidateId: meera.id, code: 'REGRET' }, hr), 'draft');
check('a regret message ready as a WhatsApp link', /^https:\/\/wa\.me\/919846022222\?text=/.test(dr.link) && /Meera Nair/.test(dr.text) && /Machine Operator/.test(dr.text) && dr.missing.length === 0);
const dr2 = ok(api('rec.draft', { candidateId: kiran.id, code: 'INTERVIEW_SCHEDULED' }, hr), 'draft2');
check('placeholders with no value are listed, not blanked', dr2.missing.includes('INTERVIEW_DATE') && /\{\{INTERVIEW_DATE\}\}/.test(dr2.text));
ok(api('rec.logMessage', { candidateId: meera.id, code: 'REGRET', text: dr.text, action: 'link_opened' }, hr), 'log');
check('the log says the link was opened, never that it was sent', Store.find('hr.candidate_message', m => m.candidate_id === meera.id)[0].action === 'link_opened');
const rep = ok(api('rec.report', {}, hr), 'report'), f = s => rep.funnel.find(x => x.stage === s).count;
check('the funnel from the stage log: 3 applied, 1 reached interview 1, 1 joined', f('applied') === 3 && f('interview_1') === 1 && f('joined') === 1 && rep.total === 3, rep.funnel);
check('rejection reasons and sources', rep.reasons.some(x => x.code === reason) && rep.sources.find(s => s.source === 'walk_in').joined === 1);
check('a sales executive cannot see the report', !api('rec.report', {}, sales).ok);

// ================= 9. a second offer within the range, and the nightly job
let sona = ok(api('rec.candSave', { requisitionId: req.id, name: 'Sona Paul', phone: '9846044444', source: 'agency', agency: 'Kochi Staffing' }, hr), 'sona');
for (let i = 0; i < 6; i++) sona = mv(sona, { direction: 'forward', outcome: 'passed' });
r = api('rec.offerIssue', { candidateId: sona.id, components: { BASIC: 12000, HRA: 5000, SPECIAL: 3000 } }, hr);
check('no offer without a scorecard that says go ahead', !r.ok && /recommended going ahead/.test(err(r)));
ok(api('rec.schedule', { id: sona.id, at: '2026-11-17T15:00:00+05:30', mode: 'video', externalId: ext.id }, hr), 'sched sona');
ok(api('portal.x.score', { token: xtok, candidateId: sona.id, scores: sc(4), recommendation: 'proceed' }), 'ext score sona');
r = api('rec.offerIssue', { candidateId: sona.id, components: { BASIC: 12000, HRA: 5000, SPECIAL: 3000 } }, hr);
check('the line manager who asked for the hire must score first', !r.ok && /has not sent a scorecard/.test(err(r)));
ok(api('rec.score', { candidateId: sona.id, scores: sc(4), recommendation: 'proceed' }, sup), 'gm score');
sona = ok(api('rec.offerIssue', { candidateId: sona.id, components: { BASIC: 12000, HRA: 5000, SPECIAL: 3000 }, expiresOn: '2026-11-20' }, hr), 'offer2');
check('within the range: issued at once with its letter', sona.offers[0].status === 'issued' && sona.offers[0].letter && sona.status === 'offered');
sona = ok(api('rec.offerIssue', { candidateId: sona.id, components: { BASIC: 12500, HRA: 5000, SPECIAL: 3000 }, expiresOn: '2026-11-20' }, hr), 'offer2b');
check('a revised offer is version 2; version 1 is superseded', sona.offers.length === 2 && sona.offers[0].version === 2 && sona.offers[1].status === 'superseded');
clock('2026-11-22');
let n = dtRecNightly_(ctxU);
check('the nightly job expires the offer past its date; the candidacy expires', n.offers === 1 && Store.get('hr.candidate', sona.id).status === 'expired' && Store.get('hr.offer', sona.offers[0].id).status === 'expired');
clock('2026-12-02');
n = dtRecNightly_(ctxU);
check('the outside interviewer\'s access ends after its last day; the link stops', n.outside === 1 && !api('portal.x.get', { token: xtok }).ok);
clock(new Date(Date.now() + 215 * 864e5).toISOString().slice(0, 10));   // 7 months from today: rows carry the real time of their last change
n = dtRecNightly_(ctxU);
const mz = Store.get('hr.candidate', meera.id);
check('after 6 months the personal details of candidates not taken are removed', n.anonymised >= 2 && mz.full_name === 'Removed' && mz.phone === '-' && mz.anonymised_at);
chk = ok(api('rec.check', { phone: '9846022222' }, hr), 'check3');
check('the repeat-application check still finds the removed record by its phone hash, without the name', chk.matches.length === 1 && chk.matches[0].name === '(removed)');
check('the employee who joined is untouched', Store.get('hr.candidate', ravi.id).full_name === 'Ravi Kumar');
done();
