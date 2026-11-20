// Loads setup + all library files into the simulator and returns helpers.
require('./run.js');
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = path.join(__dirname, '../../src/');
['Core.gs', 'Api.gs', 'Ledger.gs', 'Masters.gs', 'Common.gs', 'Archive.gs', 'Purchase.gs', 'Sourcing.gs', 'Admin.gs', 'Receiving.gs', 'StockCount.gs', 'Payables.gs', 'Scoring.gs', 'Registers.gs', 'Tds.gs', 'DebitNotes.gs', 'LandedCost.gs', 'JobWork.gs', 'Jobs.gs', 'Org.gs', 'Checks.gs', 'Freight.gs', 'Import.gs', 'Docs.gs', 'StockAlerts.gs', 'Help.gs', 'Roles.gs'].forEach(f => { if (fs.existsSync(SRC + f)) vm.runInThisContext(fs.readFileSync(SRC + f, 'utf8')); });
// Party documents are switched off for the older tests (drop71 switches them on); set DT_DOCS=1 to keep them on.
if (!process.env.DT_DOCS) { const s0 = Store.find('cfg.settings', x => x.key === 'parties.require_documents')[0]; if (s0) Store.apply('cfg.settings', [], [{ id: s0.id, row: Object.assign({}, s0, { value: 'no' }) }]); }
// Purchase system: the older tests switch modules on as the full system starts them off. Here the purchase modules start
// on and the others do not exist, so a switch of a module that is missing or already as asked is left out; when nothing is
// left the current state is answered, as the server would after an apply.
{
  const raw = global.api;
  global.api = function (action, payload, token) {
    if (action === 'modules.apply' || action === 'modules.switch') {
      const now = raw('modules.list', {}, token);
      if (now.ok) {
        const by = {}; now.data.modules.forEach(m => { by[m.code] = m; });
        const changes = (action === 'modules.switch' ? [{ code: payload.code, on: payload.on }] : payload.changes || []).filter(c => by[c.code] && !!by[c.code].on !== !!c.on && !by[c.code].mandatory);
        if (!changes.length) return { ok: true, data: Object.assign(now.data, { applied: [] }) };
        payload = Object.assign({}, payload, { changes }); action = 'modules.apply';
      }
    }
    return raw(action, payload, token);
  };
}
let failures = 0;
function check(name, cond, detail) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 300))); if (!cond) failures++; }
function signInAs(login, firstPin, newPin) {
  let r = api('auth.signIn', { login, secret: firstPin });
  if (!r.ok) throw new Error('sign in ' + login + ' ' + JSON.stringify(r));
  const t = r.data.token;
  if (r.data.mustChange) api('auth.changeSecret', { secret: newPin, confirm: newPin }, t);
  return t;
}
function addUser(adminTok, name, login, roles) {
  const r = api('users.save', { name, login, roles }, adminTok);
  if (!r.ok) throw new Error('add user ' + JSON.stringify(r));
  return signInAs(login, r.data.tempPin, String(300000 + Math.floor(Math.random() * 600000)));
}
/** Business category id by name (default: the first one). */
function cat(name) { const all = Store.all('mdm.business_category'); return (name ? all.find(c => c.name === name) : all[0]).id; }
/** A parties.save payload from short options. */
function party(o) {
  const country = o.country || 'IN';
  return { name: o.name, party_type: o.party_type || 'proprietorship', business_category_id: o.cat || cat(), gstin: o.gstin || '', pan: o.pan || '',
    isCustomer: o.customer === true, isVendor: o.vendor !== false,   // purchase system: parties are vendors ignoreDuplicates: !!o.ignoreDuplicates,
    address: Object.assign({ country_code: country, address_line1: o.line1 || 'MG Road 12', city: o.city || 'Kochi', state_code: o.state === undefined ? (country === 'IN' ? '32' : '') : o.state,
      pin_code: o.pin === undefined ? (country === 'IN' ? '682016' : '') : o.pin, region: o.region || '' }, o.address || {}),
    points: o.points || [{ channel: 'mobile', country_code: country, value: o.phone, label: 'office', is_primary: true }],
    contact: o.contact || null, customer: Object.assign({ segment: o.segment || 'wholesaler' }, o.customerFields || {}),
    vendor: Object.assign({ vendor_category: 'goods_supplier' }, o.vendorFields || {}) };
}
/** Read a party and save it back with changes, as the form does. */
function editParty(tok, id, mutate) {
  const g = api('parties.get', { id, noLookups: true }, tok);
  if (!g.ok) return g;
  const x = g.data.party;
  const body = { id: x.id, version: x.version, name: x.name, legal_name: x.legal_name, party_type: x.party_type, business_category_id: x.business_category_id, gstin: x.gstin, pan: x.pan,
    msme_category: x.msme_category, address: x.address, points: x.points, contact: x.contact, customer: x.customer || {}, vendor: x.vendor || {}, isCustomer: !!x.customer, isVendor: !!x.vendor };
  mutate(body);
  return api('parties.save', body, tok);
}
module.exports = { check, signInAs, addUser, cat, party, editParty, done: () => { console.log(failures ? failures + ' FAILED' : 'ALL PASSED'); process.exitCode = failures ? 1 : 0; }, G: global.__G };
