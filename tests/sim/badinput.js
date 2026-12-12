// Bad input refused cleanly (ported from the Purchase & Stores app's pass 4, Dec 2026). On drop52's data, as the DigiTrans account:
// a list sent as anything else (dtList_), impossible or wrongly written dates (dtDateBad_ in dtDay_ and Rules.check), huge numbers,
// non-dates and objects in a save (Rules.check), junk never echoed in a message, the supplier bill's negative, nil or word rate or
// quantity, items.save with a GST rate that does not exist, lab.override with an unknown sample or act, users.save with an id that does
// not exist. A clean refusal: not ok, every error with a code that is not 'server' and a plain message (no JavaScript value), and
// nothing written to the edit log.
process.on('beforeExit', () => {
  if (process.__bad) return; process.__bad = true;
  process.exitCode = 0;
  let fails = 0;
  const check = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + 'bad ' + name + (cond ? '' : '  ' + String(JSON.stringify(extra)).slice(0, 400))); };
  const pin = login => { const u = Store.find('mdm.user', x => x.login === login)[0]; Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('222333', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false }) }]); Store.forget('mdm.user'); Store._memo = {}; };
  pin('digitrans.admin');
  const tok = api('auth.signIn', { login: 'digitrans.admin', secret: '222333' }).data.token;
  const JSRX = /\bundefined\b|\bNaN\b|\[object |Cannot read|is not a function|is not defined|of null|TypeError|ReferenceError|\bnull\b/;
  const logN = () => { Store.forget('wf.audit_log'); return Store.all('wf.audit_log').length; };
  const refused = (name, action, payload) => {
    const n0 = logN(); let r, threw = null;
    try { r = api(action, payload, tok); } catch (e) { threw = String(e && e.stack || e).split('\n')[0]; }
    const clean = !threw && r && r.ok === false && Array.isArray(r.errors) && r.errors.length && r.errors.every(e => e && e.code !== 'server' && typeof e.message === 'string' && e.message.trim() && !JSRX.test(e.message));
    check(name + ' is refused cleanly', clean, threw || r);
    check(name + ': nothing written', logN() === n0, (r && r.ok) ? 'saved' : n0);
    return r;
  };
  const one = (t, fn) => Store.find(t, fn)[0];
  const item = one('mdm.item', i => i.status === 'active' && i.kind !== 'service');

  // ---- a list sent as anything else
  refused('modules.apply with changes as an object', 'modules.apply', { changes: { a: 1 } });
  refused('modules.apply with changes as a word', 'modules.apply', { changes: 'abc' });
  refused('requests.save with lines as a word', 'requests.save', { reason: 'Bolts', lines: 'abc' });
  refused('users.save with roles as a number', 'users.save', { name: 'Odd Roles', login: 'odd.roles@demo.in', roles: 5 });
  refused('parties.check with phones as an object', 'parties.check', { e164: { a: 1 } });
  // ---- junk not echoed
  const em = refused('modules.apply naming an object as a module', 'modules.apply', { changes: [{ code: { a: 1 }, on: true }] });
  check('the module message does not show the object', em && !JSON.stringify(em.errors || []).includes('[object'), em);
  // ---- impossible or wrongly written dates
  if (item) {
    refused('requests.save needed by 31 February', 'requests.save', { reason: 'Bolts for line 2', needed_by: '2026-02-31', lines: [{ item_id: item.id, qty: 5 }] });
    refused('requests.save needed by a word', 'requests.save', { reason: 'Bolts for line 2', needed_by: 'abc', lines: [{ item_id: item.id, qty: 5 }] });
    refused('requests.save needed by a number', 'requests.save', { reason: 'Bolts for line 2', needed_by: 5, lines: [{ item_id: item.id, qty: 5 }] });
  }
  const po = one('purchase.purchase_order', o => ['approved', 'part_received'].indexOf(o.status) >= 0 && dtPoLines_(o.id).some(l => dtToReceive_(l) > 0));
  const pl = po && dtPoLines_(po.id).find(l => dtToReceive_(l) > 0);
  check('drop52 leaves an order with goods to come', !!pl);
  if (pl) {
    refused('grn.create received on 31/02/2026', 'grn.create', { poId: po.id, received_on: '31/02/2026', lines: [{ poLineId: pl.id, qty: 1 }] });
    refused('grn.create received on 2026-02-31', 'grn.create', { poId: po.id, received_on: '2026-02-31', lines: [{ poLineId: pl.id, qty: 1 }] });
  }
  // ---- huge numbers and objects in a save (Rules.check)
  if (item) {
    const g = api('items.get', { id: item.id }, tok);
    const it = g.ok && g.data.item;
    if (it) {
      const body = Object.assign({}, it, { id: item.id, version: it.version });
      refused('items.save with a huge reorder level', 'items.save', Object.assign({}, body, { reorder_level: 1e18 }));
      refused('items.save with a GST rate that does not exist', 'items.save', Object.assign({}, body, { tax_follows_hsn: false, tax_code_id: '00000000-0000-0000-0000-000000000000' }));
      refused('items.save with the barcode as an object', 'items.save', Object.assign({}, body, { barcode: { a: 1 } }));
    } else check('items.get opens the item', false, g);
  }
  // ---- the supplier bill: a negative, nil or word rate or quantity
  const bl = one('purchase.po_line', l => dtBillable_P_(l) > 0 && (Store.get('purchase.purchase_order', l.purchase_order_id) || {}).status !== 'cancelled');
  check('drop52 leaves goods accepted and not billed', !!bl);
  if (bl) {
    const b = (x, q, rate) => ({ poId: bl.purchase_order_id, vendor_bill_no: 'VB-BAD-' + x, lines: [{ poLineId: bl.id, qty: q, rate }] });
    refused('pbills.create with a negative rate', 'pbills.create', b(1, 1, -5));
    refused('pbills.create with a nil rate', 'pbills.create', b(2, 1, 0));
    refused('pbills.create with a word for the rate', 'pbills.create', b(3, 1, 'abc'));
    refused('pbills.create with a huge rate', 'pbills.create', b(4, 1, 1e18));
    refused('pbills.create with a negative quantity', 'pbills.create', b(5, -1, Number(bl.net_rate)));
    refused('pbills.create with a word for the quantity', 'pbills.create', b(6, 'abc', Number(bl.net_rate)));
  }
  // ---- lab.override: an unknown sample or act
  const gl = one('purchase.grn_line', () => true);
  refused('lab.override with a sample that does not exist', 'lab.override', { id: '00000000-0000-0000-0000-000000000000', reason: 'Test it' });
  refused('lab.override with a row of another table', 'lab.override', { grnLineId: Store.all('mdm.user')[0].id, reason: 'Test it', act: 'force' });
  if (gl) refused('lab.override with an act that does not exist', 'lab.override', { grnLineId: gl.id, reason: 'Test it', act: 'zap' });
  // ---- users.save: an id that does not exist
  refused('users.save with an id that does not exist', 'users.save', { id: '00000000-0000-0000-0000-000000000000', name: 'Nobody', login: 'nobody@demo.in', roles: [] });
  refused('users.save with an object for the id', 'users.save', { id: { a: 1 }, name: 'Nobody', login: 'nobody2@demo.in', roles: [] });

  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
});
require('./drop52.js');
