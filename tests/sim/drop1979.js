// Drop 19.79: scanning at the gate and on the day-end count. scan.resolve finds a purchase order by its number (typed or scanned
// from the vendor's challan) for people who log arrivals or receive goods; a cancelled order or a draft is not offered. The gate
// screen's Scan picks the order; the day-end sheet's Scan goes to the item's line.
const { check, signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const sk = ok(api('users.save', { name: 'Ravi', login: 'ravi1979@demo.in', roles: ['STOREKEEPER'] }, dt), 'u'), store = signInAs('ravi1979@demo.in', sk.tempPin, '951979');
  const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id, day = n => dtAddDays_(dtDay_(), n), tata = Utilities.getUuid();
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const bolt = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Bolt', code: 'BLT-7', hsn_sac: '7318', rate: 10 }, dt), 'i').item;
  Tx._raw('mdm.party', [{ id: tata, company_id: co, name: 'Tata Steel', party_type: 'company', status: 'active' }]); Store.forget('mdm.party');
  const p1 = Utilities.getUuid(), p2 = Utilities.getUuid(), p3 = Utilities.getUuid();
  Tx._raw('purchase.purchase_order', [{ id: p1, company_id: co, branch_id: br, po_no: 'PO/26-27/0007', po_date: day(-3), vendor_party_id: tata, status: 'approved', expected_date: day(0), total_value: 100 },
    { id: p2, company_id: co, branch_id: br, po_no: 'PO/26-27/0008', po_date: day(-3), vendor_party_id: tata, status: 'cancelled', total_value: 100 },
    { id: p3, company_id: co, branch_id: br, po_no: 'PO/26-27/0009', po_date: day(-3), vendor_party_id: tata, status: 'draft', total_value: 100 }]);
  Tx._raw('purchase.po_line', [{ company_id: co, branch_id: br, purchase_order_id: p1, item_id: bolt.id, qty: 10, received_qty: 0, uom_code: 'NOS', rate: 10, net_rate: 10 }]);
  ['purchase.purchase_order', 'purchase.po_line'].forEach(t => Store.forget(t));

  const m = ok(api('scan.resolve', { code: 'po/26-27/0007' }, store), 'r').matches;
  check('an order number (any case) is found as the order', m.length === 1 && m[0].kind === 'order' && m[0].id === p1 && m[0].no === 'PO/26-27/0007' && m[0].vendor === 'Tata Steel', m);
  check('the order\'s own code DT:O:<id> too', ok(api('scan.resolve', { code: 'DT:O:' + p1 }, store), 'r').matches.some(x => x.kind === 'order' && x.id === p1));
  check('a cancelled order is not offered', ok(api('scan.resolve', { code: 'PO/26-27/0008' }, store), 'r').matches.length === 0);
  check('a draft order is not offered', ok(api('scan.resolve', { code: 'PO/26-27/0009' }, store), 'r').matches.length === 0);
  check('an item code still finds the item', ok(api('scan.resolve', { code: 'blt-7' }, store), 'r').matches.some(x => x.kind === 'item' && x.id === bolt.id));

  // screens
  const k = await uikit('1979');
  await k.signIn('ravi1979@demo.in', '951979');
  await k.go('gate', 1500);
  check('the gate has a Scan button beside the order', !!(await k.p.$('#ga_scan')));
  await k.p.evaluate(id => gateScanGot([{ kind: 'order', id: id, no: 'PO/26-27/0007' }]), p1); await k.wait(300);
  check('a scanned order is picked on the arrival', await k.p.$eval('#ga_po', s => s.value) === p1);
  check('the gate fits a phone', await k.fits()); await k.shot('1-gate');
  ok(api('settings.save', { key: 'stock.mode', version: ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === 'stock.mode').version, value: 'daily_count' }, dt), 'mode');
  await k.go('count', 1500);
  await k.p.evaluate(() => call('count.open', {}, function (x) { S.cnt = x; drawCount(); })); await k.wait(1500);
  check('the day-end sheet has a Scan button', !!(await k.p.$('#cnt_scan')));
  const at = await k.p.evaluate(id => { countScanGot([{ kind: 'item', id: id }]); return document.activeElement && document.activeElement.id; }, bolt.id);
  check('a scanned item goes to its count box', /^cc\d+$/.test(at || ''), at);
  check('the sheet fits a phone', await k.fits()); await k.shot('2-count');
  // the GST portal look-up beside the verify tick
  const link = await k.p.evaluate(() => pvPortalLink('32ABCDE1234F1Z5'));
  check('verify: a link to the GST portal\'s search, copying the GSTIN', link.includes('services.gst.gov.in/services/searchtp') && link.includes("pvCopyGstin('32ABCDE1234F1Z5')"), link);
  // healthCheck (clasp run): settings, ledgers, series and the jobs, per company
  const owner = { getEmail: () => 'owner@demo.in' };
  global.Session = { getEffectiveUser: () => owner, getActiveUser: () => ({ getEmail: () => 'visitor@demo.in' }) };
  let refused = false; try { healthCheck(); } catch (e) { refused = /owner/.test(e.message); }
  check('healthCheck refuses anyone but the script\'s owner', refused);
  global.Session.getActiveUser = () => owner;
  const hc = JSON.parse(healthCheck());
  check('healthCheck names the dictionary and each company\'s set-up', hc.dd === DT.DD_VERSION && hc.companies.length >= 1 && hc.companies[0].settings['gst.rule37'] === 'yes' && hc.companies[0].ledgers['1497'] !== 'MISSING' && hc.companies[0].series.transfer_invoice !== 'MISSING' && Array.isArray(hc.jobs), JSON.stringify(hc).slice(0, 600));
  done(); process.exit(process.exitCode || 0);
})();
