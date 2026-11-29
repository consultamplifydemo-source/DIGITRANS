// Drop 21.3: fleet and trips. Suma adds KL07AB1234 (own), its insurance running out in 10 days. Anu drives it Kochi → Thrissur for
// Lulu Group at ₹6,000 freight, odometer 10,000; a second trip on it, and a start below 10,000 later, are refused. Fuel ₹2,500 for 25 L
// is a draft payment voucher Dr Vehicle running expenses. The trip ends at 10,250: 250 km, 10 km a litre. Ravi bills the freight: a
// draft order of ₹6,000, once. The night reminds Suma of the insurance once.
const { check, signInAs, party, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const t = hr20('213'), { ok } = t, err = r => (r.errors || []).map(e => e.message).join(' | ');
  check('off until DigiTrans switches the module on', !api('flt.home', {}, t.T.sm).ok);
  t.mods(['FLT']);
  const su = ok(api('users.save', { name: 'Ravi Sales', login: 'ravi213@demo.in', roles: ['SALES_MGR'] }, t.dt), 's'), sm = signInAs('ravi213@demo.in', su.tempPin, '693213');
  const au = ok(api('users.save', { name: 'Biju Acc', login: 'biju213@demo.in', roles: ['ACCOUNTANT'] }, t.dt), 'a'), acct = signInAs('biju213@demo.in', au.tempPin, '582213');
  const cu = ok(api('parties.save', party({ name: 'Lulu Group', phone: '9847321301' }), sm), 'c').party;
  const g18 = ok(api('items.get', {}, t.dt), 'tx').taxes.find(x => x.rate === 18).id;
  const svc = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Transport services', hsn_sac: '996511', rate: 1 }, t.dt), 'svc').item;
  ok(api('items.verifyTax', { id: svc.id, version: Store.get('mdm.item', svc.id).version }, acct), 'v');
  const soon = dtYmd_(new Date(dtDay_().getTime() + 10 * 864e5));
  let h = ok(api('flt.vehicleSave', { regNo: 'kl 07 ab 1234', name: 'Tata 407', ownership: 'own', insurance: soon, permit: '2027-06-30' }, t.T.sm), 'veh');
  const veh = h.vehicles[0];
  check('the vehicle in capitals, its insurance running out shown', veh.regNo === 'KL07AB1234' && veh.due.length === 1 && veh.due[0].doc === 'insurance', veh);
  check('the same number twice is refused', !api('flt.vehicleSave', { regNo: 'KL07AB1234', ownership: 'own' }, t.T.sm).ok);
  const bank = h.banks.find(b => !b.cash) || h.banks[0];
  let r = ok(api('flt.tripSave', { vehicleId: veh.id, driverId: t.E.anu.id, partyId: cu.id, from: 'Kochi', to: 'Thrissur', startOn: dtYmd_(dtDay_()), odoStart: 10000, freight: 6000, freightItemId: svc.id }, t.T.sm), 'trip');
  const trip = r.trip;
  check('Suma starts the trip with Anu driving: a number, under way', /^TRP\//.test(trip.no) && trip.status === 'open' && trip.driver === 'Anu', trip);
  let x = api('flt.tripSave', { vehicleId: veh.id, driverName: 'Raju', from: 'Kochi', to: 'Aluva', startOn: dtYmd_(dtDay_()), odoStart: 10000 }, t.T.sm);
  check('the vehicle cannot go on a second trip at the same time', !x.ok && /on another trip/.test(err(x)), err(x));
  r = ok(api('flt.expense', { tripId: trip.id, kind: 'fuel', amount: 2500, litres: 25, bankAccountId: bank.id }, t.T.sm), 'fuel');
  const vo = Store.get('fin.voucher', Store.find('ops.trip_expense', e => e.trip_id === trip.id)[0].voucher_id);
  const line = Store.find('fin.voucher_line', l => l.voucher_id === vo.id && Number(l.debit) > 0)[0];
  check('fuel ₹2,500: a draft payment voucher on Vehicle running expenses', vo.status === 'draft' && vo.kind === 'payment' && Number(line.debit) === 2500 && Store.get('mdm.ledger', line.ledger_id).code === '5340', [vo.status, line.debit]);
  check('it cannot be cancelled once money is paid', !api('flt.cancel', { id: trip.id, version: Store.get('ops.trip', trip.id).version, reason: 'x' }, t.T.sm).ok);
  x = api('flt.end', { id: trip.id, version: Store.get('ops.trip', trip.id).version, endOn: dtYmd_(dtDay_()), odoEnd: 9990 }, t.T.sm);
  check('an end reading below the start is refused', !x.ok);
  r = ok(api('flt.end', { id: trip.id, version: Store.get('ops.trip', trip.id).version, endOn: dtYmd_(dtDay_()), odoEnd: 10250 }, t.T.sm), 'end');
  check('done: 250 km, 10 km a litre', r.trip.status === 'done' && r.trip.km === 250 && r.kmpl === 10, [r.trip.km, r.kmpl]);
  x = api('flt.tripSave', { vehicleId: veh.id, driverName: 'Raju', from: 'Kochi', to: 'Aluva', startOn: dtYmd_(dtDay_()), odoStart: 10100 }, t.T.sm);
  check('a new trip cannot start below the last reading', !x.ok && /10250/.test(err(x)), err(x));
  check('Anu cannot bill the freight', !api('flt.bill', { id: trip.id }, t.T.anu).ok);
  r = ok(api('flt.bill', { id: trip.id }, sm), 'bill');
  const so = Store.get('sales.sales_order', r.order.id);
  check('Ravi bills it: a draft order of ₹6,000 to Lulu Group', r.trip.status === 'billed' && so.status === 'draft' && Number(so.taxable_value) === 6000 && so.customer_party_id === cu.id, [so.status, so.taxable_value]);
  check('billed once', !api('flt.bill', { id: trip.id }, sm).ok);
  h = ok(api('flt.home', {}, t.T.sm), 'h');
  check('the vehicle: odometer 10250, 10 km a litre', h.vehicles[0].odo === 10250 && h.vehicles[0].kmpl === 10, h.vehicles[0]);
  const user = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
  dtFltNightly_(user);
  const tell = () => Store.find('wf.notification', n => /KL07AB1234: insurance runs out/.test(n.body || '')).length;
  const n1 = tell(); dtFltNightly_(user);
  check('the night tells the people who keep the vehicles, once', n1 >= 1 && tell() === n1, [n1, tell()]);
  const k = await uikit('213');
  ok(api('user.language', { lang: 'ml' }, t.T.sm), 'ml');
  await k.signIn(t.L.sm, t.PIN.sm); await k.p.evaluate(() => { S.flTab = 'vehicles'; }); await k.go('fleet', 1500);
  let txt = await k.text();
  check('Vehicles (Malayalam): KL07AB1234 with its insurance due', txt.includes('വാഹനങ്ങൾ') && txt.includes('KL07AB1234') && txt.includes('ഇൻഷുറൻസ്'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-vehicles');
  done(); process.exit(process.exitCode || 0);
})();
