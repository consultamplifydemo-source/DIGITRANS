// 31 Dec 2026: the DigiTrans account is told on Home when a background job has stopped running (Google can disable a trigger without a word).
const { check, addUser, signInAs, done } = require('./lib.js');
console.log('--- Background jobs that stopped');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const own = addUser(dt, 'Meera Super', 'meerajl@demo.in', ['CLIENT_SUPER']);
const late = t => ok(api('me', {}, t), 'me').jobsLate, names = t => late(t).map(x => x.job).join();
const H = 3600000, hourly = typeof jobHourly === 'function' ? jobHourly : null, L = (...xs) => xs.filter(x => x !== 'hourly' || hourly).join();   // the HR app has no hourly job
const age = (jobs, hours) => Store.all('cfg.job_state').filter(j => !jobs || jobs.indexOf(j.job) >= 0).forEach(j => Jobs.state(j.job, { last_run_at: new Date(Date.now() - hours * H) }));
const born = hours => Store.all('mdm.company').forEach(c => { const row = {}; Object.keys(c).forEach(k => { if (k !== '_row') row[k] = c[k]; }); row.created_at = new Date(Date.now() - hours * H); Store.apply('mdm.company', [], [{ id: c.id, row }]); });

check('a system just set up shows nothing, though no job has run yet', names(dt) === '', late(dt));
born(100);
check('days old and no job ever ran: all three, each never', names(dt) === L('quick', 'hourly', 'nightly') && late(dt).every(x => x.at === null), late(dt));
jobDispatcher();
check('the 15-minute job ran: records only began now, so the others get their time', names(dt) === '', late(dt));
if (hourly) hourly(); jobNightly();
check('all three ran: nothing to show', names(dt) === '', late(dt));

age(null, 1);
check('an hour ago is not late', names(dt) === '', late(dt));
age(null, 3);
check('3 hours ago: only the 15-minute job is late', names(dt) === 'quick', late(dt));
check('...with when it last ran', Math.abs(Date.now() - new Date(late(dt)[0].at) - 3 * H) < 60000, late(dt));
age(null, 5);
check('5 hours ago: the hourly job too', names(dt) === L('quick', 'hourly'), late(dt));
age(null, 31);
check('31 hours ago: all three', names(dt) === L('quick', 'hourly', 'nightly'), late(dt));
check('nobody else is told, the client Super admin included', Array.isArray(late(own)) && late(own).length === 0, late(own));
if (hourly) hourly();
check('the hourly job runs again: it leaves the list, the others stay', names(dt) === 'quick,nightly', late(dt));
jobDispatcher(); jobNightly();
check('all run again: the warning is gone', names(dt) === '', late(dt));
age(null, 31); jobDispatcher();
check('one job running does not hide the others', names(dt) === L('hourly', 'nightly'), late(dt));

const owner = { getEmail: () => 'owner@demo.in' }; global.Session = { getEffectiveUser: () => owner, getActiveUser: () => owner };
check('healthCheck lists them too', JSON.parse(healthCheck()).jobsLate.map(x => x.job).join() === L('hourly', 'nightly'));
const pp = PropertiesService.getScriptProperties(); pp.setProperty('COPY_KIND', 'records');
check('a copy with the records runs no jobs, so it does not warn', names(dt) === '', late(dt));
pp.setProperty('COPY_KIND', '');
done();
