// Drop 26 task 8 on screen, phone width (375 px), Malayalam: the R&D lab. Hari (R&D Head) opens the R&D lab from Home, finds the
// project, opens it and trial 1 (made by Sona, passed: rnd26.js), sees the tests grid with pH and its grade, and the Approve button;
// Sona does not see Approve on her own trial; Lalu (lab technician) sees no cost and no ingredient; Sona's draft trial form keeps
// Save grey until a quantity changes, works out the line's cost live and saves it. Every screen fits the phone.
const uikit = require('./uikit.js');
const rnd = require('./rnd26.js');
(async () => {
  const c = rnd.setup('2608'), { ok, users } = c, S_ = c.spec;
  ['hari', 'sona', 'lalu'].forEach(k => ok(api('user.language', { lang: 'ml' }, users[k]), 'ml ' + k));
  const t1 = rnd.trial(c, { made: true }).trial;
  [['Cell count', '2e8'], ['pH', '7.0'], ['Contamination', 'pass'], ['Moisture', '5']].forEach(x => ok(api('rnd.result', { trialId: t1.id, specLineId: S_[x[0]].id, value: x[1] }, users.lalu), 'res ' + x[0]));
  ok(api('rnd.studyStart', { trialId: rnd.trial(c, { made: true }).trial.id, condition: 'c54_accelerated', startOn: dtIstYmd_(new Date()), days: '0,14' }, users.sona), 'study');   // final review I2: a check due today for register 14.03, on a trial of its own
  const t2 = rnd.trial(c).trial;   // a draft, saved by Sona
  const pinOf = k => ({ hari: '614', sona: '625', lalu: '636' }[k] + '608'), login = k => k + '2608@demo.in';

  const k = await uikit('26', { width: 375, height: 812 }), p = k.p;
  p.on('dialog', d => d.accept('ok'));
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };

  // ---- 1. Hari: Home → R&D lab → the project
  await k.signIn(login('hari'), pinOf('hari'));
  const cap = await p.evaluate(() => I('rnd_lab').caption);
  k.expect('Home shows the R&D lab (the department of one task), in Malayalam', cap === 'ആർ ആൻഡ് ഡി ലാബ്' && !!(await p.$('.tile:has-text("' + cap + '")')), cap);
  await p.click('.tile:has-text("' + cap + '")'); await k.wait(1500);
  let t = await k.text();
  k.expect('the R&D lab lists the project', await p.evaluate(() => S.page) === 'rnd' && t.includes('Neem bio-pesticide') && t.includes(c.project.code), t.slice(0, 300));
  k.expect('… with Malayalam tabs and the stage in words (Projects, Due checks; Trials under way)', t.includes('പ്രോജക്റ്റുകൾ') && t.includes('ബാക്കി പരിശോധനകൾ') && t.includes('പരീക്ഷണങ്ങൾ നടക്കുന്നു'), t.slice(0, 400));
  await p.fill('#rnd_q', 'zinc'); await k.wait(400);
  k.expect('Find leaves out a project that does not match', !(await k.text()).includes('Neem bio-pesticide'));
  await p.fill('#rnd_q', 'neem'); await k.wait(400);
  k.expect('… and finds it by a word of its name', (await k.text()).includes('Neem bio-pesticide'));
  k.expect('the projects screen fits the phone', await k.fits()); await k.shot('1-projects');
  for (const tab of ['due', 'params', 'reports']) { await p.click('#rnd_tab_' + tab); await k.wait(800); k.expect('the ' + tab + ' tab fits the phone', await k.fits()); }
  t = await k.text();
  k.expect('Reports names the three R&D registers', await p.$$eval('#app button[onclick*="openRegister(\'rnd_"]', xs => xs.length) === 3);
  // final review I2: the registers show the lab's own words in Malayalam: a check due reads To be checked, never the shared "to pay"
  await p.evaluate(() => openRegister('rnd_shelf')); await k.wait(1500);
  t = await k.text();
  k.expect('14.03 in Malayalam: the due check reads പരിശോധിക്കാനുണ്ട്, never അടയ്ക്കണം (to pay)', t.includes('പരിശോധിക്കാനുണ്ട്') && !t.includes('അടയ്ക്കണം'), t.slice(0, 600));
  await p.evaluate(() => openRegister('rnd_results')); await k.wait(1500);
  t = await k.text();
  k.expect('14.02 in Malayalam: a good result reads ശരി, as on the trial', t.includes('ശരി') && !t.includes('നല്ലത്'), t.slice(0, 600));
  await p.evaluate(() => go('rnd')); await k.wait(1000); await p.click('#rnd_tab_reports'); await k.wait(800);
  await p.click('#rnd_tab_projects'); await k.wait(800);

  await p.click('button[onclick*="rndOpenProject(\'' + c.project.id + '\')"]'); await k.wait(1500);
  t = await k.text();
  k.expect('the project shows its specification and trial 1 with its cost per unit', t.includes('Cell count') && t.includes(t1.no) && t.includes('₹38.15'), t.slice(0, 400));
  k.expect('… its stage in words, never a code', !/\b(shelf_life|on_hold|wettable_powder|biopesticide)\b/.test(t));
  k.expect('the project screen fits the phone', await k.fits()); await k.shot('2-project');
  await p.evaluate(() => rndSpecForm(1)); await k.wait(800);
  k.expect('the pH check opens with its limits to change', await p.$eval('#rs_min', e => e.value) === '6.5' && await p.$eval('#rs_max', e => e.value) === '7.5' && !!(await p.$('#modal #rs_mand:checked')));
  k.expect('… its Save grey until something changes', await p.$eval('#modal button[onclick="saveRndSpec()"]', b => b.disabled));
  await p.evaluate(() => closeModal());
  await p.evaluate(() => rndProjectForm(null)); await k.wait(800);
  k.expect('New project asks the kind of product in words', (await p.textContent('#rpf_type')).includes('ജൈവ കീടനാശിനി') && await k.fits());
  await p.evaluate(() => closeModal());

  // ---- 2. trial 1: the grid, the grade, Approve
  await p.click('button[onclick*="rndOpenTrial(\'' + t1.id + '\')"]'); await k.wait(1500);
  t = await k.text();
  const ph = '[data-cell="' + S_['pH'].id + '|0"]';
  k.expect('the tests grid shows pH 7.0 graded good', !!(await p.$(ph)) && (await p.textContent(ph)).includes('7.0') && !!(await p.$(ph + ' .rgrade.good')), await p.$(ph) && await p.textContent(ph));
  k.expect('the grid scrolls inside its card', await p.$eval('#rnd_grid', e => getComputedStyle(e).overflowX === 'auto'));
  k.expect('Hari may approve Sona\'s passed trial: the button is there', !!(await p.$('#rnd_approve')));
  k.expect('… the trial says Passed and First test in Malayalam, a cell\'s grade in words', t.includes('പാസായി') && t.includes('ആദ്യ പരിശോധന') && (await p.textContent(ph)).includes('ശരി'));
  k.expect('the trial shows its lines and cost to Hari', t.includes('Talc') && t.includes('₹381.5'), t.slice(0, 500));
  k.expect('the History button is in the header', !!(await p.$('#histbtn')));
  k.expect('the trial screen fits the phone', await k.fits()); await k.shot('3-trial');
  await p.click(ph); await k.wait(500);
  k.expect('a cell opens its result pop-up with the value', !!(await p.$('#modal #rr_val')));
  await p.evaluate(() => closeModal());

  // ---- 3. Sona: no Approve on her own trial; her draft's form
  await k.signIn(login('sona'), pinOf('sona'));
  await p.evaluate(id => rndOpenTrial(id), t1.id); await k.wait(1500);
  k.expect('Sona sees no Approve on the trial she made', !(await p.$('#rnd_approve')) && await p.evaluate(() => S.page) === 'rndTrial');
  await p.evaluate(id => rndOpenTrial(id), t2.id); await k.wait(1500);
  await p.click('#rnd_edit'); await k.wait(1500);
  k.expect('the trial form opens with the item picker', await p.evaluate(() => S.page) === 'rndTrialForm' && !!(await p.$('#rl_i0_find')));
  k.expect('Save is grey until something changes', await p.$eval('#rnd_save', b => b.disabled));
  await p.fill('#rl_q0', '0.2'); await k.wait(400);
  k.expect('… and lights up once a quantity changes', !(await p.$eval('#rnd_save', b => b.disabled)));
  t = await k.text();
  k.expect('the line\'s cost is worked out live (0.2 BAG of neem cake: ₹200, total ₹481.50)', (await p.textContent('#rl_x0')).includes('₹200') && t.includes('₹481.5'), await p.textContent('#rl_x0'));
  k.expect('the trial form fits the phone', await k.fits()); await k.shot('4-form');
  await p.click('#rnd_save'); await k.wait(1500);
  k.expect('Save keeps the new quantity and opens the trial', await p.evaluate(() => S.page) === 'rndTrial' && Number(Store.find('rnd.trial_line', l => l.trial_id === t2.id && Number(l.seq) === 1)[0].qty) === 0.2);

  // Sona starts a shelf-life study on her made trial: the points show across the grid
  await p.evaluate(id => rndOpenTrial(id), t1.id); await k.wait(1500);
  await p.click('button[onclick="rndStudyOpen()"]'); await k.wait(500);
  await p.selectOption('#rss_cond', 'c40'); await p.fill('#rss_days', '0,30'); await k.wait(300);
  await p.click('#modal button[onclick="saveRndStudy()"]'); await k.wait(1500);
  t = await k.text();
  const points = Store.find('rnd.stability_point', x => !x.deleted_at && (Store.get('rnd.stability_study', x.study_id) || {}).trial_id === t1.id).length;   // trial 1's own (another trial has a study for 14.03)
  k.expect('the study is started: two check points across the grid, To be checked', points === 2 && (await p.$$('#rnd_grid thead th')).length === 4 && t.includes('പരിശോധിക്കാനുണ്ട്'), t.slice(-600));
  k.expect('the trial with its study fits the phone', await k.fits()); await k.shot('5-study');

  // ---- 4. Lalu: no cost, no ingredient
  await k.signIn(login('lalu'), pinOf('lalu'));
  await p.evaluate(id => rndOpenTrial(id), t1.id); await k.wait(1500);
  t = await k.text();
  k.expect('Lalu sees the trial and its tests', t.includes(t1.no) && !!(await p.$(ph)));
  k.expect('… but no ingredient and no cost', !t.includes('Talc') && !t.includes('Neem cake') && !t.includes('₹'), t.slice(0, 600));
  k.expect('… and no Approve, Edit or file box', !(await p.$('#rnd_approve')) && !(await p.$('#rnd_edit')) && !(await p.$('#rnd_files')));
  k.expect('Lalu\'s trial screen fits the phone', await k.fits());
  await p.evaluate(id => rndOpenProject(id), c.project.id); await k.wait(1500);
  t = await k.text();
  k.expect('Lalu\'s project screen shows no cost', !t.includes('₹') && t.includes(t1.no));
  await p.evaluate(id => rndOpenTrial(id), t1.id); await k.wait(1500);
  const moist = '[data-cell="' + S_['Moisture'].id + '|0"]';
  await p.click(moist); await k.wait(500); await p.fill('#rr_val', '9'); await k.wait(300);
  await p.click('#modal button[onclick="saveRndResult()"]'); await k.wait(1500);
  k.expect('Lalu enters moisture again from the grid: 9 is graded rejected', (await p.textContent(moist)).includes('9') && !!(await p.$(moist + ' .rgrade.rejected')));
  k.expect('a notice about a trial opens it (REF_OPEN)', await p.evaluate(() => REF_OPEN['rnd.trial'] === 'rndOpenTrial' && typeof rndOpenTrial === 'function' && NOTICE_PAGE.rndTrial === 'rnd'));
  // ---- 5. Hari approves trial 1 (a passed trial: a note asked, not needed)
  await k.signIn(login('hari'), pinOf('hari'));
  await p.evaluate(id => rndOpenTrial(id), t1.id); await k.wait(1500);
  await p.click('#rnd_approve'); await k.wait(1500);
  k.expect('Hari approves it: approved, the project points at it, Approve is gone', Store.get('rnd.trial', t1.id).status === 'approved' && Store.get('rnd.project', c.project.id).approved_trial_id === t1.id && !(await p.$('#rnd_approve')) && (await k.text()).includes('അംഗീകരിച്ചു'));
  await k.done();
})();
