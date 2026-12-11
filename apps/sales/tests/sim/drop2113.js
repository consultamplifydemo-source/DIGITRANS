// Drop 21.13: franchisees. Kochi Bakes is a franchisee from 1 April 2026 at 6 % of its sales plus ₹5,000 a month. It reports
// October's sales of ₹2,40,000: royalty ₹14,400 + ₹5,000 = ₹19,400, a draft order, once. November cannot be reported before it ends;
// October may be corrected until it is billed.
const { check, party, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2113'), { ok, tok, dt } = s;
  // Sales app: every module starts on at install, so DigiTrans switches FRN off first (through the server as it is) to see it closed
  ok(apiRaw('modules.apply', { changes: [{ code: 'FRN', on: false }] }, dt), 'off');
  check('off until DigiTrans switches the module on', !api('frn.home', {}, tok.exec).ok);
  ok(apiRaw('modules.apply', { changes: [{ code: 'FRN', on: true }] }, dt), 'mods');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const svc = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Franchise royalty', hsn_sac: '997331', rate: 1 }, dt), 'svc').item;
  ok(api('items.verifyTax', { id: svc.id, version: Store.get('mdm.item', svc.id).version }, tok.acct), 'v');
  const kb = s.customer('Kochi Bakes', '9847213131');
  check('a royalty or a fee is needed', !api('frn.save', { partyId: kb.partyId, serviceItemId: svc.id, from: '2026-04-01' }, tok.exec).ok);
  let h = ok(api('frn.save', { partyId: kb.partyId, territory: 'Ernakulam', pct: 6, fixed: 5000, serviceItemId: svc.id, from: '2026-04-01' }, tok.exec), 'f');
  const f = h.franchisees[0];
  check('a second agreement for the same franchisee is refused', !api('frn.save', { partyId: kb.partyId, pct: 5, serviceItemId: svc.id, from: '2026-04-01' }, tok.exec).ok);
  let r = ok(api('frn.report', { id: f.id, period: '2026-10', sales: 200000 }, tok.exec), 'r1');
  r = ok(api('frn.report', { id: f.id, period: '2026-10', sales: 240000, note: 'Corrected' }, tok.exec), 'r2');
  check('October: ₹2,40,000 × 6 % = ₹14,400 + ₹5,000 = ₹19,400 (corrected, still one report)', r.reports.length === 1 && r.reports[0].royalty === 14400 && r.reports[0].amount === 19400, r.reports);
  check('a month still running cannot be reported', !api('frn.report', { id: f.id, period: dtYmd_(dtDay_()).slice(0, 7), sales: 1000 }, tok.exec).ok);
  check('a month before the agreement cannot be reported', !api('frn.report', { id: f.id, period: '2026-02', sales: 1000 }, tok.exec).ok);
  r = ok(api('frn.bill', { id: r.reports[0].id }, tok.exec), 'bill');
  const so = Store.get('sales.sales_order', r.order.id);
  check('a draft order of ₹19,400 to Kochi Bakes, once', so.status === 'draft' && Number(so.taxable_value) === 19400 && so.customer_party_id === kb.partyId && !api('frn.bill', { id: r.reports[0].id }, tok.exec).ok);
  check('a billed month cannot be reported again', !api('frn.report', { id: f.id, period: '2026-10', sales: 1 }, tok.exec).ok);
  check('a storekeeper cannot see franchisees', !api('frn.home', {}, tok.store).ok);
  const k = await uikit('2113');
  ok(api('user.language', { lang: 'ml' }, tok.exec), 'ml');
  await k.signIn(s.login('exec'), s.pin.exec); await k.go('franchise', 1500); await k.p.evaluate(id => frnOpen(id), f.id); await k.p.waitForTimeout(800);
  const txt = await k.text();
  check('The franchisee (Malayalam): October billed ₹19,400', txt.includes('ഒരു മാസത്തെ വിൽപ്പന നൽകുക') && txt.includes('2026-10') && txt.includes('19,400'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-franchisee');
  done(); process.exit(process.exitCode || 0);
})();
