// Drop 21.2: staff at client sites. Lulu Mall (client Lulu Group) is linked to the Head office work site and billed as Security
// services. Anu is deployed there from 1 November at ₹800 a day: present 3 days and a half day there → 3.5 days, ₹2,800. Babu from 16
// November at ₹18,000 a month: 15 of 30 days, ₹9,000. November's bill ₹11,800; with Anu's days set to 4 it is ₹12,200 (₹3,200 +
// ₹9,000); the draft order is made once. Anu cannot be put on two sites at the same time.
const { check, signInAs, party, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const t = hr20('212'), { ok } = t, err = r => (r.errors || []).map(e => e.message).join(' | ');
  t.mods(['CTR']);
  const su = ok(api('users.save', { name: 'Ravi Sales', login: 'ravi212@demo.in', roles: ['SALES_MGR'] }, t.dt), 's'), sm = signInAs('ravi212@demo.in', su.tempPin, '693212');
  const au = ok(api('users.save', { name: 'Biju Acc', login: 'biju212@demo.in', roles: ['ACCOUNTANT'] }, t.dt), 'a'), acct = signInAs('biju212@demo.in', au.tempPin, '582212');
  const cu = ok(api('parties.save', party({ name: 'Lulu Group', phone: '9847321201' }), sm), 'c').party;
  const g18 = ok(api('items.get', {}, t.dt), 'tx').taxes.find(x => x.rate === 18).id;
  const svc = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Security services', hsn_sac: '998525', rate: 1 }, t.dt), 'svc').item;
  ok(api('items.verifyTax', { id: svc.id, version: Store.get('mdm.item', svc.id).version }, acct), 'v');
  let h = ok(api('ctr.home', {}, sm), 'h');
  const ws = h.workSites.find(w => w.name === 'Head office');
  h = ok(api('ctr.siteSave', { partyId: cu.id, name: 'Lulu Mall', city: 'Kochi', workSiteId: ws.id, serviceItemId: svc.id }, sm), 'site');
  const site = h.sites[0];
  ok(api('ctr.deploySave', { siteId: site.id, employeeId: t.E.anu.id, role: 'Security guard', from: '2026-11-01', basis: 'day', rate: 800 }, sm), 'd1');
  ok(api('ctr.deploySave', { siteId: site.id, employeeId: t.E.babu.id, role: 'Supervisor', from: '2026-11-16', basis: 'month', rate: 18000 }, t.hr), 'd2');
  h = ok(api('ctr.siteSave', { partyId: cu.id, name: 'Lulu Hypermarket', serviceItemId: svc.id }, sm), 'site2');
  let r = api('ctr.deploySave', { siteId: h.sites.find(s => s.name === 'Lulu Hypermarket').id, employeeId: t.E.anu.id, role: 'Guard', from: '2026-11-20', basis: 'day', rate: 700 }, sm);
  check('Anu cannot be on two sites at the same time', !r.ok && /deployed on another site/.test(err(r)), err(r));
  const co = Store.all('mdm.company')[0].id, att = (d, st) => ({ id: Utilities.getUuid(), company_id: co, employee_id: t.E.anu.id, attendance_date: new Date('2026-11-' + d + 'T00:00:00+05:30'), work_site_id: ws.id, status: st, source: 'manual' });
  Tx._raw('hr.attendance', [att('03', 'present'), att('04', 'present'), att('05', 'half_day'), att('06', 'present'), att('07', 'absent')]); Store.forget('hr.attendance');
  let pv = ok(api('ctr.preview', { siteId: site.id, period: '2026-11' }, sm), 'pv');
  const L = n => pv.lines.find(l => l.employee === n);
  check('November: Anu 3.5 days × ₹800 = ₹2,800; Babu 15 of 30 days × ₹18,000 = ₹9,000; ₹11,800', L('Anu').days === 3.5 && L('Anu').amount === 2800 && L('Babu').deployed === 15 && L('Babu').amount === 9000 && pv.amount === 11800, pv);
  const dep = L('Anu').deploymentId;
  pv = ok(api('ctr.bill', { siteId: site.id, period: '2026-11', days: { [dep]: 4 } }, sm), 'bill');
  const so = Store.get('sales.sales_order', pv.order.id);
  check('Anu\'s days set to 4: ₹12,200, a draft order to Lulu Group', pv.amount === 12200 && so.status === 'draft' && Number(so.taxable_value) === 12200 && so.customer_party_id === cu.id, [pv.amount, so.taxable_value]);
  check('November is billed once', !api('ctr.bill', { siteId: site.id, period: '2026-11' }, sm).ok && ok(api('ctr.preview', { siteId: site.id, period: '2026-11' }, sm), 'p2').made.orderNo === pv.order.no);
  check('a storekeeper cannot see it', !api('ctr.home', {}, t.T.anu).ok);
  const k = await uikit('212');
  ok(api('user.language', { lang: 'hi' }, sm), 'hi');
  await k.signIn('ravi212@demo.in', '693212'); await k.go('deployments', 1500);
  let txt = await k.text();
  check('People on sites (Hindi): Anu and Babu at Lulu Mall', txt.includes('साइट पर लोग') && txt.includes('Anu') && txt.includes('Lulu Mall'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-people');
  done(); process.exit(process.exitCode || 0);
})();
