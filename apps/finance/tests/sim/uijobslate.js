// 31 Dec 2026: the warning that a background job stopped, on Home, on a phone, in each language; only for the DigiTrans account.
const { signInAs, addUser } = require('./lib.js'), uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Meera Super', login: 'meeraujl@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'u'); signInAs('meeraujl@demo.in', u.tempPin, '482915');
  const hourly = typeof jobHourly === 'function';   // the HR app has no hourly job
  jobDispatcher(); if (hourly) jobHourly(); jobNightly();
  const k = await uikit('jobslate'), p = k.p, box = () => p.evaluate(() => { const e = document.querySelector('#jobslate'); return e ? e.innerText : ''; });
  await k.signIn('digitrans.admin', '730519');
  k.expect('jobs running: no warning', (await box()) === '', await box());
  Jobs.state('recovery', { last_run_at: new Date('2026-12-28T14:33:00+05:30') });
  Store.all('cfg.job_state').filter(j => /^(doc_read|vendor_portal|book_escalate)/.test(j.job)).forEach(j => Jobs.state(j.job, { last_run_at: new Date('2026-12-28T14:33:00+05:30') }));
  Store.all('cfg.job_state').filter(j => /^(all_capitals|day_end_count|tickets|approval_reminders)/.test(j.job)).forEach(j => Jobs.state(j.job, { last_run_at: new Date('2026-12-28T14:33:00+05:30') }));
  const words = { en: ['Background jobs have stopped', 'Every 15 minutes', 'Every hour', 'setupAll'], hi: ['हर 15 मिनट', 'हर घंटे', 'setupAll'], ml: ['ഓരോ 15 മിനിറ്റിലും', 'ഓരോ മണിക്കൂറിലും', 'setupAll'] };
  for (const lang of Object.keys(words)) {
    ok(api('user.language', { lang }, signInAs('digitrans.admin', '730519', '730519')), lang);
    await k.signIn('digitrans.admin', '730519');
    const t = await box();
    k.expect(lang + ': the two that stopped, since when, and what to do', words[lang].filter(w => hourly || !/hour|घंटे|മണിക്കൂറ/.test(w)).every(w => t.includes(w)) && t.includes('28/12/2026') && !/Every night|हर रात|എല്ലാ രാത്രിയും/.test(t), t);
    k.expect(lang + ': fits a phone', await k.fits()); await k.shot(lang);
  }
  await k.signIn('meeraujl@demo.in', '482915');
  k.expect('the client Super admin sees nothing of it', (await box()) === '', await box());
  await k.done();
})();
