// Drop 20.1: job descriptions, KRAs and KPIs on designations. Hema (HR) writes the Store Keeper's job: purpose, duties, three KRAs
// (stock accuracy 50 %, issues on time 30 %, housekeeping 20 %) with KPIs. Weights not making 100 are refused; a KRA taken off is
// retired, not deleted; Anu (a storekeeper) sees it as My job; a storekeeper cannot change it. The screens: the designation's job
// description, HR's editor, My job (phone, Malayalam).
const { check, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const t = hr20('201'), { ok } = t, err = r => (r.errors || []).map(e => e.message).join(' | ');
  let d = ok(api('jd.get', { designationId: t.D.sk }, t.hr), 'get');
  check('a designation starts with no description or KRAs, HR may edit', d.purpose === '' && d.kras.length === 0 && d.canEdit === true);
  const kras = [{ title: 'Stock accuracy', weight: 50, kpis: [{ name: 'Count differences', target: 1, unit: '%', better: 'lower' }] },
    { title: 'Issues on time', weight: 30, kpis: [{ name: 'Requests given the same day', target: 95, unit: '%', better: 'higher' }] },
    { title: 'Housekeeping', weight: 15 }];
  let r = api('jd.save', { designationId: t.D.sk, version: d.version, purpose: 'Keeps the stores', kras }, t.hr);
  check('weights making 95 % are refused', !r.ok && /95/.test(err(r)), err(r));
  kras[2].weight = 20;
  d = ok(api('jd.save', { designationId: t.D.sk, version: d.version, purpose: 'Keeps the stores accurate and ready', duties: 'Receive goods\nIssue material\nCount stock', qualification: 'Plus two', experience: '1 year', skills: 'Tally, counting', kras }, t.hr), 'save');
  check('saved: purpose, three KRAs in order with 100 %, KPIs kept with their direction', d.purpose === 'Keeps the stores accurate and ready' && d.kras.map(k => k.title + ':' + k.weight).join(' ') === 'Stock accuracy:50 Issues on time:30 Housekeeping:20' && d.kras[0].kpis[0].better === 'lower' && d.kras[0].kpis[0].target === 1, d.kras);
  check('a storekeeper cannot change it', !api('jd.save', { designationId: t.D.sk, version: d.version, purpose: 'x', kras: [] }, t.T.anu).ok);
  const keep = d.kras.slice(0, 2).map(k => Object.assign({}, k)); keep[0].weight = 70;
  d = ok(api('jd.save', { designationId: t.D.sk, version: d.version, purpose: d.purpose, duties: d.duties, kras: keep }, t.hr), 'two');
  const all = Store.find('mdm.designation_kra', k => k.designation_id === t.D.sk);
  check('housekeeping taken off is retired, not deleted; the others keep their rows', d.kras.length === 2 && all.length === 3 && all.find(k => k.title === 'Housekeeping').status === 'retired', all.map(k => k.title + ':' + k.status));
  const mine = ok(api('jd.mine', {}, t.T.anu), 'mine');
  check('Anu sees her job: Store Keeper, 2 KRAs, 70 % and 30 %', mine.title === 'Store Keeper' && mine.kras.map(k => k.weight).join() === '70,30', mine);
  check('the DigiTrans account, with no employee record, gets none', ok(api('jd.mine', {}, t.dt), 'dt').none === true);
  const k = await uikit('201');
  ok(api('user.language', { lang: 'ml' }, t.T.anu), 'ml');
  await k.signIn(t.L.anu, t.PIN.anu); await k.go('myJob', 1500);
  let txt = await k.text();
  check('My job (Malayalam): the description, duties and the KRAs with weights', txt.includes('ജോലി വിവരണം') && txt.includes('Count stock') && txt.includes('Stock accuracy') && txt.includes('70%'), txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-myjob');
  await k.signIn(t.loginHr, t.pinHr);
  await k.p.evaluate(id => jdOpen(id), t.D.sk); await k.wait(1000); await k.p.evaluate(() => go('jdForm')); await k.wait(600);
  await k.p.evaluate(() => jdKraAdd()); await k.wait(200);
  await k.p.fill('#kt2', 'Safety'); await k.p.fill('#kw2', '10'); await k.p.dispatchEvent('#kw2', 'input');
  txt = await k.p.textContent('#jd_total');
  check('the editor adds up the weights as they are typed: 110%', txt === '110%', txt);
  await k.p.fill('#kw0', '60'); await k.p.dispatchEvent('#kw0', 'input');
  await k.p.evaluate(() => jdSave()); await k.wait(1000);
  check('saved from the editor: Safety 10 % added, 60 + 30 + 10', ok(api('jd.get', { designationId: t.D.sk }, t.hr), 'g2').kras.map(x => x.weight).join() === '60,30,10');
  check('fits a phone (editor)', await k.fits()); await k.shot('2-editor');
  done(); process.exit(process.exitCode || 0);
})();
