// Parity with the full system (13 Dec 2026): the fixes main made after the app was cut (dd-3.04), ported where the app holds the code.
//  party   9af158d: a customer editor without mdm.party.edit is refused a change to who the party is (not kept back silently);
//          an edit keeps the Udyam number
//  docs    24a8127: parties.get sends docsMissing, so Approve stays grey while a required document waits
//  screens 5ba5ccd: a refresh waits for a slow screen (whereDrawn_), messages never cover buttons (toastRoom), Checks does not ask
//          for the done list from someone who may only fill checks in (the GM)
//  bad     ff66e70: a list sent as anything else, an impossible date, a huge number, an object for text, junk in a message
//  roles   6e662fe: an L2 administrator cannot take over the owner's, the Super admin's or the GM's sign-in (dtMayManageUser_)
//  lang9   3406417: server messages name a status in the screens' words (dtWordOf_); page labels as app. captions; phone CSS
//  jobs10  606c136: the overdue-customer reminders go once a day; setupAll drops the cached copies at its end
const fs = require('fs'), path = require('path');
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const SRC = path.join(__dirname, '../../src');
const page = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');
const dt = signInAs('digitrans.admin', '246810', '730519');
const has = n => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } };

// ---------------------------------------------------------------- party (9af158d)
const exec = addUser(dt, 'Asha Sales', 'asha.par@demo.in', ['SALES_EXEC']);
const acc = addUser(dt, 'Meera Accounts', 'meera.par@demo.in', ['ACC_MGR']);
check('party: the sales executive edits customers but not parties', (() => { const u = Auth.user(exec); return u.can('mdm.customer.edit') && !u.can('mdm.party.edit'); })());
const C = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847011001' }), exec), 'c').party;
const field = (r, f) => !r.ok && (r.errors || []).some(e => e.field === f);
let r = editParty(exec, C.id, b => { b.name = 'Sharma Traders Kochi'; });
check('party: the sales executive changing the trade name is refused on it', field(r, 'name'), r);
check('party: …and nothing changed', Store.get('mdm.party', C.id).name === 'Sharma Traders');
r = editParty(exec, C.id, b => { b.legal_name = 'Sharma Traders Private Limited'; });
check('party: …the legal name likewise', field(r, 'legal_name'), r);
r = editParty(exec, C.id, b => { b.party_type = 'company'; });
check('party: …the legal form likewise', field(r, 'party_type'), r);
r = editParty(exec, C.id, b => { b.gstin = '32ABCPS1234K1Z5'; });
check('party: …the GST number likewise', field(r, 'gstin'), r);
r = editParty(exec, C.id, b => { b.msme_category = 'micro'; });
check('party: …the MSME category likewise', field(r, 'msme_category'), r);
r = editParty(exec, C.id, b => { b.address = Object.assign({}, b.address, { address_line1: 'Broadway 7' }); });
check('party: the sales executive may still change the address', r.ok && Store.find('mdm.party_address', a => a.party_id === C.id && !a.deleted_at)[0].address_line1 === 'Broadway 7', r);
r = editParty(acc, C.id, b => { b.name = 'Sharma Traders Kochi'; });
check('party: Accounts changes the trade name', r.ok && Store.get('mdm.party', C.id).name === 'Sharma Traders Kochi', r);
check('party: the form shows the identity fields read-only to a role editor', /var rid = !isNew && !can\.party && !x\.canFix \? ' disabled' : ro;/.test(page) &&
  ['p_name', 'p_legal_name', 'p_party_type', 'p_gstin', 'p_pan', 'p_msme_category'].every(id => new RegExp("'" + id + "'[^\\n]*?\\brid\\b").test(page)));
{ const co = Store.get('mdm.party', C.id);
  Store.apply('mdm.party', [], [{ id: co.id, row: Object.assign({}, co, { msme_category: 'micro', udyam_no: 'UDYAM-KL-07-0012345' }) }]); Store.forget('mdm.party'); }
r = editParty(acc, C.id, b => { b.address = Object.assign({}, b.address, { city: 'Ernakulam' }); });
check('party: an edit from the screen keeps the Udyam number', r.ok && Store.get('mdm.party', C.id).udyam_no === 'UDYAM-KL-07-0012345', [r.ok, Store.get('mdm.party', C.id).udyam_no]);

// ---------------------------------------------------------------- docs (24a8127)
{ const s = Store.find('cfg.settings', x => x.key === 'parties.require_documents')[0];
  Store.apply('cfg.settings', [], [{ id: s.id, row: Object.assign({}, s, { value: 'yes' }) }]); Store.forget('cfg.settings'); Store._memo = {};
  const g = api('parties.get', { id: C.id }, acc);
  check('docs: parties.get names the documents still missing', g.ok && Array.isArray(g.data.party.docsMissing) && g.data.party.docsMissing.length > 0, g.ok ? g.data.party.docsMissing : g);
  Store.apply('cfg.settings', [], [{ id: s.id, row: Object.assign({}, s, { value: 'no' }) }]); Store.forget('cfg.settings'); Store._memo = {}; }
check('docs: Approve is grey while a document is missing', /x\.docsMissing && x\.docsMissing\.length \? ' disabled title="/.test(page));

// ---------------------------------------------------------------- screens (5ba5ccd)
check('screens: a refresh waits for a screen still asking the server', /function whereDrawn_\(page, n, home\)/.test(page) && /whereDrawn_\(w\.page, 0, home\)/.test(page));
check('screens: messages never cover buttons (toastRoom)', /function toastRoom\(\)/.test(page) && /main::before\{content:'';display:block;height:var\(--toast-room/.test(page) && /new MutationObserver\(toastRoom\)/.test(page));
const gm = addUser(dt, 'Gopal GM', 'gopal.par@demo.in', ['GM']);
{ const me = ok(api('me', {}, gm), 'me');
  check('screens: the GM may fill checks in but not read the done list', Auth.user(gm).can('wf.check_record.create') && !Auth.user(gm).can('wf.check_record.view'));
  check('screens: me tells the page whether the done list may be read', !!me.may && !me.may['wf.check_record.view'] && !!ok(api('me', {}, dt), 'me2').may['wf.check_record.view'], me.may);
  check('screens: Checks asks for the done list only from those who may read it', /S\.ckSee = !!\(S\.me && S\.me\.may && S\.me\.may\['wf\.check_record\.view'\]\)/.test(page) && /if \(!S\.ckSee\) \{ S\.ckl = \[\]; drawChecks\(\); return; \}/.test(page)); }

// ---------------------------------------------------------------- bad (ff66e70)
check('bad: dtList_, dtDateBad_ and dtShown_ exist', has('dtList_') && has('dtDateBad_') && has('dtShown_'));
const JSRX = /\bundefined\b|\bNaN\b|\[object |Cannot read|is not a function|is not defined|of null|TypeError|ReferenceError|\bnull\b/;
const logN = () => { Store.forget('wf.audit_log'); return Store.all('wf.audit_log').length; };
const refused = (name, action, payload, tok) => {
  const n0 = logN(); let x, threw = null;
  try { x = (/^modules\./.test(action) ? apiRaw : api)(action, payload, tok || dt); } catch (e) { threw = String(e && e.stack || e).split('\n')[0]; }
  const clean = !threw && x && x.ok === false && Array.isArray(x.errors) && x.errors.length && x.errors.every(e => e && e.code !== 'server' && typeof e.message === 'string' && e.message.trim() && !JSRX.test(e.message));
  check('bad: ' + name + ' is refused cleanly', clean, threw || x);
  check('bad: ' + name + ': nothing written', logN() === n0, (x && x.ok) ? 'saved' : n0);
  return x;
};
refused('modules.apply with changes as an object', 'modules.apply', { changes: { a: 1 } });
refused('jobroles.apply with changes as a word', 'jobroles.apply', { changes: 'abc', reason: 'Test' });
refused('users.save with roles as a number', 'users.save', { name: 'Odd Roles', login: 'odd.roles@demo.in', roles: 5 });
refused('parties.check with phones as an object', 'parties.check', { e164: { a: 1 } });
{ const em = refused('modules.apply naming an object as a module', 'modules.apply', { changes: [{ code: { a: 1 }, on: true }] });
  check('bad: the module message does not show the object', em && !JSON.stringify(em.errors || []).includes('[object'), em); }
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
const custId = Store.find('mdm.customer', x => x.party_id === C.id)[0].id;
refused('orders.save dated 31 February', 'orders.save', { customerId: custId, order_date: '2026-02-31', lines: [{ item_id: rope.id, qty: 1 }] });
refused('orders.save dated with a word', 'orders.save', { customerId: custId, order_date: 'abc', lines: [{ item_id: rope.id, qty: 1 }] });
{ const it = ok(api('items.get', { id: rope.id }, dt), 'ig').item, body = Object.assign({}, it, { id: rope.id, version: it.version });
  refused('items.save with a huge rate', 'items.save', Object.assign({}, body, { rate: 1e18 }));
  refused('items.save with a GST rate that does not exist', 'items.save', Object.assign({}, body, { tax_follows_hsn: false, tax_code_id: '00000000-0000-0000-0000-000000000000' }));
  refused('items.save with the barcode as an object', 'items.save', Object.assign({}, body, { barcode: { a: 1 } })); }
refused('users.save with an id that does not exist', 'users.save', { id: '00000000-0000-0000-0000-000000000000', name: 'Nobody', login: 'nobody@demo.in', roles: [] });
refused('users.save with an object for the id', 'users.save', { id: { a: 1 }, name: 'Nobody', login: 'nobody2@demo.in', roles: [] });

// ---------------------------------------------------------------- roles (6e662fe)
const sa = addUser(dt, 'Sam Admin', 'sam.par@demo.in', ['SYS_ADMIN']);
const own = addUser(dt, 'Olivia Owner', 'olivia.par@demo.in', ['OWNER']);
const sup = addUser(dt, 'Suresh Super', 'suresh.par@demo.in', ['CLIENT_SUPER']);
const IDS = new Map([exec, own, sup, gm].map(t => [t, { id: Auth.user(t).id, roles: Auth.user(t).roles }]));
const uid = t => IDS.get(t).id, urow = t => Store.get('mdm.user', uid(t));
check('roles: the System administrator is L2 and edits users', Auth.user(sa).level === 'L2' && Auth.user(sa).can('mdm.user.edit') && Auth.user(sa).can('mdm.user.reset_secret'));
[[own, 'the owner'], [sup, 'the Super admin'], [gm, 'the General Manager (same level)']].forEach(([t, who]) => {
  const u = urow(t);
  r = api('users.resetPin', { id: u.id }, sa);
  check('roles: the System administrator cannot give ' + who + ' a new PIN', !r.ok && r.errors.some(e => e.code === 'no_access'), r);
  r = api('users.save', { id: u.id, version: u.version, name: u.display_name, login: u.login, status: 'disabled', roles: IDS.get(t).roles }, sa);
  check('roles: …nor disable ' + who, !r.ok && r.errors.some(e => e.code === 'no_access'), r);
  r = api('access.get', { userId: u.id }, sa);
  check('roles: …nor open ' + who + '\'s access', !r.ok && r.errors.some(e => e.code === 'no_access'), r);
});
check('roles: the owner is still active', urow(own).status === 'active');
r = api('users.resetPin', { id: uid(exec) }, sa);
check('roles: the System administrator still gives a sales executive a new PIN', r.ok, r);
{ const ul = ok(api('users.list', {}, sa), 'ul'), row = id => ul.users.find(x => x.id === id);
  check('roles: Users marks whom one may look after', row(uid(own)).manage === false && row(uid(sup)).manage === false && row(uid(exec)).manage === true, [row(uid(own)).manage, row(uid(exec)).manage]);
  check('roles: Users marks the roles one may give', ul.roles.find(x => x.code === 'OWNER').give === false && ul.roles.find(x => x.code === 'SALES_EXEC').give === true);
  check('roles: the Users screen hides edit, PIN and access where not allowed', /d\.canEdit && u\.manage !== false/.test(page) && /d\.canReset && u\.manage !== false/.test(page) && /r\.give !== false/.test(page)); }

// ---------------------------------------------------------------- lang9 (3406417)
check('lang9: dtWordOf_ exists', has('dtWordOf_'));
if (has('dtWordOf_')) check('lang9: dtWordOf_ gives the screens\' words, small first letter', dtWordOf_('part_delivered').indexOf('_') < 0 && dtWordOf_('on_hold') === 'on hold' && dtWordOf_('no_such_code') === 'no such code' && dtWordOf_('') === '',
  [dtWordOf_('part_delivered'), dtWordOf_('on_hold')]);
{ const raw = [];
  fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).forEach(f => fs.readFileSync(path.join(SRC, f), 'utf8').split('\n').forEach((l, i) => {
    if (/DtError/.test(l) && /' \+ [a-zA-Z]+\.(status|to)(?:\.replace\((?:'_'|\/_\/g), ' '\))?(?![\w(])/.test(l)) raw.push(f + ':' + (i + 1)); }));
  check('lang9: no server message puts a status code in as it is stored', !raw.length, raw); }
{ const GONE = ["<span class=\"muted\">This screen arrives in the next code drop.</span>", "<span class=\"muted\">Needs ' + esc", "confirm('These stay read-only until",
    'aria-label="Reset PIN"', "'<b>Roles</b>", "alert('One-time PIN for '", "confirm('Give this user a new one-time PIN?')", "alert('New one-time PIN: '",
    "fld('bk_ifsc', 'IFSC'", "fld('bk_upi', 'UPI'", "inp('legal_name', 'Legal name')", "inp('trade_name', 'Name on bills')", "inp('registration_no', 'CIN",
    "inp('district', 'District')", "inp('default_session_timeout_minutes', 'Sign out", "' text on the main colour, contrast '", "(hard to read; pick a darker or lighter colour)",
    "toast('No strong colours found in the logo'", "toast('Use a PNG or JPG picture'", "confirm('Create a separate new party anyway?')", 'aria-label="Kind"', 'placeholder="auto"',
    "' features</summary>", 'title="You can only give what you can do yourself"', '<span>Waiting for Accounts to verify (GST, PAN)</span>', "inp('min', 'Min'", "inp('max', 'Max'",
    '<label>Min<input', '<label>Max<input', "fld('ge_cin', 'CIN / LLPIN'", "['platform', 'Platform']"];
  const left = GONE.filter(s => page.indexOf(s) >= 0);
  check('lang9: no English moved to captions is written into the page', !left.length, left);
  const tight = page.split('\n').map((l, i) => { const j = l.indexOf('window.print()'), k = l.lastIndexOf('<div class="row', j); return j > 0 && k >= 0 && j - k < 400 && !/^<div class="row[^"]*\bwrap\b/.test(l.slice(k)) ? i + 1 : 0; }).filter(Boolean);
  check('lang9: every row with Print wraps on a phone', !tight.length, tight);
  check('lang9: a title breaks at / and -, and on a phone the screen icon gives its room', /'<h1>' \+ esc\(title\)\.replace\(\/\(\[\\\/-\]\)/.test(page) && /@media \(max-width:480px\)\{header\.bar>\.ms\{display:none\}\}/.test(page));
  check('lang9: a button in a wrapping row keeps its longest word inside its border', /\.row\.wrap>\.btn\.grow\{[^}]*min-width:min-content/.test(page));
  const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dictionary.json'), 'utf8')), byKey = {}; dict.ui_text.slice(1).forEach(x => { byKey[x[0]] = x; });
  const used = [...new Set([...page.matchAll(/\bT\(\s*'(app\.[a-z0-9_]+)'/g)].map(m => m[1]))];
  const missing = used.filter(k => !byKey[k] || !byKey[k][2] || !byKey[k][3]);
  check('lang9: every app. caption the page names (' + used.length + ') is in the dictionary with Hindi and Malayalam', used.indexOf('app.name_on_bills') >= 0 && !missing.length, missing); }

// ---------------------------------------------------------------- jobs10 (606c136)
{ const sys = Jobs.sysUser(Store.all('mdm.company')[0].id);
  Store.apply('fin.open_item', [{ id: Utilities.getUuid(), company_id: sys.companyId, branch_id: sys.branchId, version: 1, created_at: new Date(), party_id: C.id, side: 'receivable', kind: 'opening', document_no: 'OPN-1', document_date: new Date(2026, 9, 1), due_date: new Date(2026, 10, 1), amount: 5000, balance: 5000, status: 'open' }], []); Store.forget('fin.open_item');
  const monday = new Date(2026, 11, 14), notes = () => { Store.forget('wf.notification'); return Store.all('wf.notification').length; };
  const n0 = notes(), a = dtReminders_(sys, monday), n1 = notes(), b = dtReminders_(sys, monday), n2 = notes();
  check('jobs10: the overdue customers are reminded on the weekday', a && a.receivables >= 1 && n1 > n0, [a, n0, n1]);
  check('jobs10: a nightly run started again the same day tells nobody twice', n2 === n1 && b === 'sent today already', [b, n1, n2]);
  check('jobs10: setupAll drops the cached copies at its end', has('dtSetupDropCaches_') && /finally \{[^}]*dtSetupDropCaches_\(\)/.test(fs.readFileSync(path.join(SRC, 'Setup.gs'), 'utf8')));
  if (has('dtSetupDropCaches_')) {
    const c = CacheService.getScriptCache(), vk = Store._vk('mdm.party'), before = c.get(vk);
    Cache_.put('dd' + DT.DD_VERSION, { stale: true }); Config._dd = { stale: true };
    dtSetupDropCaches_();
    check('jobs10: …the dictionary copy and every table\'s change mark', !(Config._dd || {}).stale && !(Cache_.get('dd' + DT.DD_VERSION) || {}).stale && c.get(vk) && c.get(vk) !== before, [!!(Config._dd || {}).stale, c.get(vk), before]);
    Config.dd(); }
}
done();
