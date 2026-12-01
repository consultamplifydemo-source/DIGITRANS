// Drop 19.77: the online booking page. Monday 30 November 2026, 8 am. Dr Anita sees people Monday to Saturday, 09:00 to 13:00;
// a consultation is 30 minutes at ₹500. Room 101 is ₹2,500 a night. A customer asks for 11:00 from the link: a Provisional
// appointment holds 11:00 until staff decide; nobody else gets it, not staff, not a second request. The cashier (level 1) is told;
// after 30 minutes the sales executive (level 2), then the manager and GM (level 3), then the owner. Whoever acts first decides.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = (ymd, hm) => { shift = new Real(ymd + 'T' + hm + ':00+05:30').getTime() - Real.now(); if (typeof Store !== 'undefined') Store._memo = {}; };
at('2026-11-30', '08:00');
const { check, done, signInAs } = require('./lib.js');
const sales19 = require('./sales19.js');
const s = sales19('977'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ') || (r.error || '') + ' ' + (r.message || '');
const user = (k, name, roles, p) => { const login = k + '977b@demo.in', u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, p); return Store.find('mdm.user', x => x.login === login)[0]; };
const uCash = user('cash', 'Ravi', ['CASHIER'], '310977'), uSx = user('sx', 'Lekha', ['SALES_EXEC'], '320977'), uOwn = user('own', 'Thomas', ['OWNER'], '330977'), uGm = user('gm', 'Anil', ['GM'], '340977');
const uMgr = Store.find('mdm.user', x => x.login === s.login('exec'))[0];
const setS = (key, value) => { const x = ok(api('settings.list', {}, dt), 's').settings.find(y => y.key === key); return ok(api('settings.save', { key, version: x.version, value }, dt), 'set ' + key); };
const notes = u => Store.find('wf.notification', n => n.recipient_id === u.id).map(n => n.body);

// ---------- Task 1: dictionary, settings, rights, link
ok(api('modules.apply', { changes: [{ code: 'APT', on: true }, { code: 'RES', on: true }] }, dt), 'mods');
check('the confirm rights: the people who book and the owner', [tok.cash, tok.sx, tok.exec, tok.gm, tok.own].every(t => Auth.user(t).can('ops.appointment.confirm') && Auth.user(t).can('ops.booking.confirm')) && !Auth.user(tok.acct).can('ops.appointment.confirm'));
const prov = Config.table('ops.appointment').cols.find(c => c.n === 'status');
check('the registers have a Provisional status', JSON.stringify(Config.table('ops.appointment').cols.find(c => c.n === 'status')).includes('provisional') && JSON.stringify(Config.table('ops.booking').cols.find(c => c.n === 'status')).includes('provisional'), prov);
const st = ok(api('settings.list', {}, dt), 'sl').settings.map(x => x.key);
check('the settings are on the Settings page', ['book.online', 'book.days_ahead', 'book.open_per_phone', 'book.per_hour', 'book.escalate_minutes', 'book.lead_minutes', 'book.terms'].every(k => st.includes(k)) && !st.includes('book.link_hash') && !st.includes('book.customer'), st.filter(k => /^book/.test(k)));
let su = ok(api('book.setup', {}, tok.exec), 'setup');
check('set-up: off, no link yet, no walk-in customer', su.online === false && su.link === false && su.customer === null && su.can === true, su);
check('the accountant may not make the link', !api('book.link', {}, tok.acct).ok);
const link = ok(api('book.link', {}, tok.exec), 'link').url, token = /[?&]book=([A-Za-z0-9_\-]+)/.exec(link)[1];
check('a link ?book=', !!token && ok(api('book.setup', {}, tok.exec), 'su').link === true);
const walk = s.customer('Walk-in online', '9847977999');
check('the walk-in customer must be a customer of ours', !api('book.customerSave', { customerId: 'nope' }, tok.exec).ok);
ok(api('book.customerSave', { customerId: walk.id }, tok.exec), 'walk');
su = ok(api('book.setup', {}, tok.exec), 'su2');
check('the online walk-in customer is kept', su.customer && su.customer.id === walk.id && su.customer.name === 'Walk-in online', su.customer);
check('while Online booking is off, the page says so', !api('portal.b.home', { token }).ok && /not taking bookings/i.test(err(api('portal.b.home', { token }))), err(api('portal.b.home', { token })));
setS('book.online', 'yes');
check('a wrong link shows nothing', !api('portal.b.home', { token: 'abc' }).ok);

done(); process.exit(process.exitCode || 0);
