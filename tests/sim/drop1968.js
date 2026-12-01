// Drop 19.68: items linked to vendors. Resin and Steel; Kerala Polymers is linked to both (from the vendor), Cochin Chemicals to Resin
// only (from the item's Supplied by), Malabar Resins to nothing. With "Order only items linked to the vendor" on: an order of Steel from
// Cochin is refused, from Kerala it is saved; Cochin quotes for Resin but not Steel; Malabar cannot be invited to the RFQ; a temporary
// vendor on an emergency order is not checked. Supplied by keeps the order of preference; Vendor items come from Excel. The screens:
// the purchase order's item list shows only the vendor's items, the vendor list only vendors with every item; the item shows Supplied by.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const sup = addUser(dt, 'Ravi Admin', 'ravi1968@demo.in', ['CLIENT_SUPER']), prod = addUser(dt, 'Suresh Production', 'suresh1968@demo.in', ['PROD_SUP']);
  const acct = addUser(dt, 'Biju Accounts', 'biju1968@demo.in', ['ACCOUNTANT']), accMgr = addUser(dt, 'Meera Accounts Manager', 'meera1968@demo.in', ['ACC_MGR']);
  const pu = api('users.save', { name: 'Priya Purchase', login: 'priya1968@demo.in', roles: ['PURCHASE_EXEC'] }, dt).data; const pexec = signInAs('priya1968@demo.in', pu.tempPin, '361968');
  const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const mk = (name, hsn) => { const it = ok(api('items.save', { name, hsn_sac: hsn, base_uom: 'KGS', rate: 200, tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v'); return it; };
  const resin = mk('Resin', '3907'), steel = mk('Steel rod', '7214');
  const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
  const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847196801'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847196802'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847196803');
  ok(api('vendors.items', { partyId: A.id, items: [{ item_id: resin.id, preference: 1, lead_time_days: 7 }, { item_id: steel.id, preference: 1 }] }, sup), 'A items');
  // from the item: Cochin first, Kerala second, for Resin
  let s = ok(api('items.vendors', { itemId: resin.id, vendors: [{ vendor_party_id: B.id }, { vendor_party_id: A.id, lead_time_days: 7 }] }, sup), 'resin vendors').suppliers;
  check('Supplied by keeps the order: Cochin first, Kerala second', s.map(x => x.name).join() === 'Cochin Chemicals,Kerala Polymers' && s[1].lead === 7, s);
  check('…the vendor side sees the same link (Kerala: Resin at preference 2)', ok(api('vendors.get', { partyId: A.id }, sup), 'vg').items.find(x => x.item_id === resin.id).preference === 2);
  check('only people who change vendors keep Supplied by', !api('items.vendors', { itemId: resin.id, vendors: [] }, prod).ok);
  check('a vendor twice is refused', /twice/.test(err(api('items.vendors', { itemId: resin.id, vendors: [{ vendor_party_id: B.id }, { vendor_party_id: B.id }] }, sup))));
  const ig = ok(api('items.get', { id: resin.id }, sup), 'ig');
  check('the item shows Supplied by and who may change it', ig.item.suppliers.length === 2 && ig.canLinkVendors && ig.vendorChoices.some(v => v.id === C.id));

  // the check off: everything goes as before
  let r = api('po.save', { vendorPartyId: B.id, lines: [{ item_id: steel.id, qty: 10, rate: 60 }] }, pexec);
  check('with the setting off, Steel can be ordered from Cochin', r.ok, err(r));
  setS('purchase.enforce_vendor_items', 'yes');
  check('po.get says the check is on', ok(api('po.get', {}, pexec), 'pg').enforceVendorItems === true);
  r = api('po.save', { vendorPartyId: B.id, lines: [{ item_id: resin.id, qty: 10, rate: 190 }, { item_id: steel.id, qty: 10, rate: 60 }] }, pexec);
  check('on: Steel from Cochin is refused, naming it', !r.ok && /Cochin Chemicals is not approved to supply Steel rod/.test(err(r)), err(r));
  r = api('po.save', { vendorPartyId: A.id, lines: [{ item_id: resin.id, qty: 10, rate: 190 }, { item_id: steel.id, qty: 10, rate: 60 }] }, pexec);
  check('on: both from Kerala are saved', r.ok, err(r));

  // quotes and the RFQ
  const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: resin.id, qty: 100 }, { item_id: steel.id, qty: 50 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
  const lr = req.lines.find(l => l.item_id === resin.id).id, ls = req.lines.find(l => l.item_id === steel.id).id;
  r = api('quotes.save', { requestId: req.id, vendorPartyId: B.id, lines: [{ request_line_id: lr, rate: 190 }, { request_line_id: ls, rate: 62 }] }, pexec);
  check('a quote from Cochin for Steel is refused', !r.ok && /not approved to supply Steel rod/.test(err(r)), err(r));
  r = api('quotes.save', { requestId: req.id, vendorPartyId: B.id, lines: [{ request_line_id: lr, rate: 190 }] }, pexec);
  check('…for Resin alone it is saved', r.ok, err(r));
  const due = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
  r = api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id, C.id], reply_by: due }, pexec);
  check('Malabar (no items linked) cannot be invited', !r.ok && /Malabar Resins supplies none of the items/.test(err(r)), err(r));
  const rfq = ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id], reply_by: due }, pexec), 'rfq');
  check('Kerala and Cochin can; rfq.get sends the links', rfq.enforceVendorItems && rfq.vendorItems.filter(x => x.vendorId === A.id).length === 2);

  // a temporary vendor on an emergency order is not checked
  Tx.run('t', Auth.user(sup), tx => tx.update('mdm.vendor', dtVendorByParty_(C.id).id, { status: 'temporary' }));
  r = api('po.save', { track: 'emergency', track_reason: 'Line stopped without resin', vendorPartyId: C.id, lines: [{ item_id: resin.id, qty: 5, rate: 210 }] }, pexec);
  check('a temporary vendor on an emergency order needs no links', r.ok, err(r));
  Tx.run('t', Auth.user(sup), tx => tx.update('mdm.vendor', dtVendorByParty_(C.id).id, { status: 'active' }));

  // from Excel
  const rows = [{ vendor: 'Malabar Resins', item: 'Resin', preference: '3', lead_days: '10', min_order: '25' }, { vendor: 'Nobody Ltd', item: 'Resin' }, { vendor: 'Malabar Resins', item: 'Glass' }, { vendor: 'Malabar Resins', item: 'Resin' }];
  const spec = ok(api('imports.spec', {}, sup), 'spec').kinds.vendor_items;
  check('Vendor items is an import kind', spec && spec.allowed && spec.cols.map(c => c.key).join() === 'vendor,item,preference,lead_days,min_order');
  const ch = ok(api('imports.check', { kind: 'vendor_items', rows, firstRow: 3 }, sup), 'check');
  check('check: row 3 good; 4 no vendor, 5 no item, 6 the same as row 3', ch.ok === 1 && ch.errors.map(e => e.row).join() === '4,5,6' && /row 3/.test(ch.errors[2].errors[0].message), ch.errors);
  ok(api('imports.run', { kind: 'vendor_items', rows: rows.slice(0, 1), firstRow: 3, fileName: 'links.xlsx' }, sup), 'run');
  const ml = Store.find('mdm.vendor_item', x => x.vendor_party_id === C.id && x.item_id === resin.id);
  check('Malabar now supplies Resin, preference 3, 10 days, 25 minimum', ml.length === 1 && Number(ml[0].preference) === 3 && Number(ml[0].lead_time_days) === 10 && Number(ml[0].min_order_qty) === 25, ml);
  ok(api('imports.run', { kind: 'vendor_items', rows: [{ vendor: 'Malabar Resins', item: 'Resin', lead_days: '12' }], firstRow: 3 }, sup), 'run2');
  const ml2 = Store.find('mdm.vendor_item', x => x.vendor_party_id === C.id && x.item_id === resin.id);
  check('imported again: updated, not doubled (12 days, preference kept)', ml2.length === 1 && Number(ml2[0].lead_time_days) === 12 && Number(ml2[0].preference) === 3);
  // taking a link away from the item side
  ok(api('items.vendors', { itemId: resin.id, vendors: [{ vendor_party_id: B.id }, { vendor_party_id: A.id }] }, sup), 'drop C');
  check('Malabar taken off Resin from the item', !Store.find('mdm.vendor_item', x => x.vendor_party_id === C.id && x.item_id === resin.id).length);

  // the screens, in Malayalam on a phone
  const k = await uikit('1968');
  ok(api('user.language', { lang: 'ml' }, pexec), 'ml');
  await k.signIn('priya1968@demo.in', '361968');
  await k.p.evaluate(() => newPo()); await k.p.waitForTimeout(900);
  await k.p.selectOption('#po_vendor', B.id); await k.p.waitForTimeout(700);
  let opts = await k.p.$$eval('#po_add option', o => o.map(x => x.textContent).filter(t => !t.startsWith('+')));
  k.expect('Cochin picked: only Resin to add', opts.length === 1 && opts[0].startsWith('Resin'), opts);
  k.expect('the note says only its items are listed (Malayalam)', (await k.text()).includes('ഈ വെണ്ടറുമായി ബന്ധിപ്പിച്ച ഇനങ്ങൾ മാത്രം കാണിക്കുന്നു'));
  await k.p.evaluate(() => addPoLine(document.querySelector('#po_add option:nth-child(2)').value)); await k.p.waitForTimeout(400);
  await k.p.evaluate(sid => { S.poDraft.lines.push({ item_id: sid, qty: 1, rate: 60 }); PAGES.poForm(); }, steel.id); await k.p.waitForTimeout(500);
  k.expect('a Steel line on Cochin is marked Not supplied by this vendor', (await k.text()).includes('ഈ വെണ്ടർ ഇത് നൽകുന്നില്ല'));
  const vs = await k.p.$$eval('#po_vendor option', o => o.map(x => x.textContent));
  k.expect('with Resin and Steel on the order: Kerala listed, Malabar not, Cochin kept and marked', vs.some(t => t.includes('Kerala Polymers')) && !vs.some(t => t.includes('Malabar')) && vs.some(t => t.includes('Cochin') && t.includes('എല്ലാ ഇനത്തിനും അല്ല')), vs);
  k.expect('the form fits the phone', await k.fits()); await k.shot('1-po');
  await k.p.evaluate(id => { call('items.get', { id: id }, function (d) { S.item = d; go('itemForm'); }); }, resin.id); await k.p.waitForTimeout(1200);
  const t2 = await k.text();
  k.expect('the item shows Supplied by with Cochin first (Malayalam)', t2.includes('വിതരണം ചെയ്യുന്നവർ') && t2.indexOf('Cochin Chemicals') >= 0 && t2.indexOf('Cochin Chemicals') < t2.indexOf('Kerala Polymers') && t2.includes('ആദ്യ തിരഞ്ഞെടുപ്പ്'), t2.slice(0, 300));
  await k.shot('2-item');
  done(); await k.done();
})();
