// Loads setup + all library files into the simulator and returns helpers.
require('./run.js');
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = (process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '../../src')) + path.sep;   // Drop 24.4: DT_SRC=<dir> loads another tree (the built one)
['Core.gs', 'Api.gs', 'Ledger.gs', 'Common.gs', 'Archive.gs', 'Admin.gs', 'Registers.gs', 'Jobs.gs', 'Org.gs', 'Import.gs', 'Hr.gs', 'Help.gs', 'HelpData.gs', 'Attendance.gs', 'Leave.gs', 'Roles.gs', 'Payroll.gs', 'PayInputs.gs', 'Recruit.gs', 'PortalApi.gs', 'Exit.gs', 'Statutory.gs', 'Group.gs', 'Transfer.gs', 'Claims.gs', 'People.gs', 'Verify.gs', 'Copy.gs', 'Reset.gs', 'YearsAside.gs', 'HelpHi.gs', 'HelpMl.gs', 'Glossary.gs', 'GlossaryHi.gs', 'GlossaryMl.gs', 'Provisions.gs', 'History.gs', 'Caps.gs', 'Scenario.gs'].forEach(f => { if (fs.existsSync(SRC + f)) vm.runInThisContext(fs.readFileSync(SRC + f, 'utf8')); });
// Drop 19.80 pass 4: CAPS_AUDIT=<file> records saved values that start with a small letter in a free-text column the rule leaves alone
if (process.env.CAPS_AUDIT && typeof dtCapsRow_ === 'function') {
  const capsOrig = dtCapsRow_;
  global.dtCapsRow_ = function (full, obj, copy) {
    const out = capsOrig(full, obj, copy);
    try { const t = Config.table(full); Object.keys(obj || {}).forEach(k => { const c = t.cols.find(x => x.n === k); if (!c || !/^(text|varchar)/.test(c.t) || c.ch || c.ref || c.s || dtCapsColOn_(full, c)) return; const v = out[k]; if (typeof v === 'string' && /^[\s"'(]*[a-z]/.test(v)) fs.appendFileSync(process.env.CAPS_AUDIT, JSON.stringify([full + '.' + k, v.slice(0, 80)]) + '\n'); }); } catch (e) {}
    return out;
  };
}
// Party documents are switched off for the older tests (drop71 switches them on); set DT_DOCS=1 to keep them on.
if (!process.env.DT_DOCS) { const s0 = Store.find('cfg.settings', x => x.key === 'parties.require_documents')[0]; if (s0) Store.apply('cfg.settings', [], [{ id: s0.id, row: Object.assign({}, s0, { value: 'no' }) }]); }
// Drop 17.3: the entry checks, Accounts' checklist and reading the files are switched off for the older tests (drop173 switches them on).
if (!process.env.DT_PV) ['parties.strict_ids', 'parties.verify_checklist', 'parties.read_documents'].forEach(k => { const s1 = Store.find('cfg.settings', x => x.key === k)[0]; if (s1) Store.apply('cfg.settings', [], [{ id: s1.id, row: Object.assign({}, s1, { value: 'no' }) }]); });
// HR app: the full system's tests switch modules on as it starts them off. Here the 11 modules (CORE C1 C2 C5 C7 C8 C12 PRF TRN WFP FBK) start on and
// the others do not exist, so a switch of a module that is missing or already as asked is left out; when nothing is left the
// current state is answered, as the server would after an apply.
{
  const raw = global.api;
  global.apiRaw = raw;   // the server as it is, for tests of the switches themselves
  global.api = function (action, payload, token) {
    if (action === 'modules.apply' || action === 'modules.switch') {
      const now = raw('modules.list', {}, token);
      if (now.ok) {
        const by = {}; now.data.modules.forEach(m => { by[m.code] = m; });
        const asked = action === 'modules.switch' ? [{ code: payload.code, on: payload.on }] : payload.changes || [];
        const missing = asked.filter(c => !by[c.code]).map(c => c.code);
        if (missing.length) console.log('hr: module change left out, not in this app: ' + missing.join(', '));
        const changes = asked.filter(c => by[c.code] && !!by[c.code].on !== !!c.on && !by[c.code].mandatory);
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
    isCustomer: o.customer !== false, isVendor: !!o.vendor,
    ignoreDuplicates: !!o.ignoreDuplicates,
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
// Drop 24: a test whose request waits in Approvals decides each waiting step "approve" as the person it was given to (the Approvals
// screen's own call). poapprove.js's purchase-order helper is not here: HR has no purchase orders.
function approvePending(sourceId, code) {
  let n = 0;
  for (;;) {
    const r = Store.find('wf.approval_request', x => x.source_id === sourceId && ['submitted', 'in_review'].indexOf(x.status) >= 0 && (!code || (Store.get('mdm.transaction_type', x.transaction_type_id) || {}).code === code))[0]; if (!r) break;
    const s = Store.find('wf.approval_step', x => x.approval_request_id === r.id && !x.decision)[0]; if (!s) break;
    const u = Store.get('mdm.user', s.assignee_user_id), co = Store.get('mdm.company', r.company_id) || Store.all('mdm.company')[0];
    Store.scope(co.id);
    try { apiApprovalDecide_({ stepId: s.id, version: s.version, decision: 'approve', comment: '' }, Auth.context(u, co, '')); } finally { Store.scope(null); }
    if (++n > 5) break;
  }
  return n;
}
module.exports = { check, signInAs, addUser, cat, party, editParty, approvePending, done: () => { console.log(failures ? failures + ' FAILED' : 'ALL PASSED'); process.exitCode = failures ? 1 : 0; }, G: global.__G };
