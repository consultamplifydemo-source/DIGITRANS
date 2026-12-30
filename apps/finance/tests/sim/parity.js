// Finance app parity (13 Dec 2026): the full system's fixes since the fork, ported where the app holds the code. Each section
// fails on the code before its port. Main's commits: ff66e70 bad input, 6e662fe users at your level, 9af158d and 24a8127 party edit
// and Verify, 606c136 jobs once a day and setupAll's caches, 3406417 Lang 9, 3244121 reports, 5ba5ccd screens, 4b614cd bank accounts.
const fs = require('fs'), path = require('path');
const { check, signInAs, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const page = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
const dt = signInAs('digitrans.admin', '246810', '730519');
['parties.require_documents', 'parties.strict_ids', 'parties.verify_checklist', 'parties.read_documents'].forEach(k => { const x = Store.find('cfg.settings', y => y.key === k)[0]; if (x) Store.apply('cfg.settings', [], [{ id: x.id, row: Object.assign({}, x, { value: 'no' }) }]); });
const user = (login, name, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'user ' + login); return { tok: signInAs(login, u.tempPin, pin), id: u.id || Store.find('mdm.user', x => x.login === login)[0].id }; };
const today = dtYmd_(dtDay_()), S = {};

// ================================================================ ff66e70: bad input refused cleanly
{
  const JSRX = /\bundefined\b|\bNaN\b|\[object |Cannot read|is not a function|is not defined|of null|TypeError|ReferenceError|\bnull\b/;
  const logN = () => { Store.forget('wf.audit_log'); Store._memo = {}; return Store.all('wf.audit_log').length; };
  const refused = (name, action, payload, raw) => {
    const n0 = logN(); let r, threw = null;
    try { r = (raw ? apiRaw : api)(action, payload, dt); } catch (e) { threw = String(e && e.stack || e).split('\n')[0]; }
    const clean = !threw && r && r.ok === false && Array.isArray(r.errors) && r.errors.length && r.errors.every(e => e && e.code !== 'server' && typeof e.message === 'string' && e.message.trim() && !JSRX.test(e.message));
    check('bad input: ' + name + ' is refused cleanly', clean, threw || r);
    check('bad input: ' + name + ': nothing written', logN() === n0, (r && r.ok) ? 'saved' : n0);
    return r;
  };
  refused('modules.apply with changes as an object', 'modules.apply', { changes: { a: 1 } }, true);
  refused('modules.apply with changes as a word', 'modules.apply', { changes: 'abc' }, true);
  const em = refused('modules.apply naming an object as a module', 'modules.apply', { changes: [{ code: { a: 1 }, on: true }] }, true);
  check('bad input: the module message does not show the object', em && !JSON.stringify(em.errors || []).includes('[object'), em);
  refused('users.save with roles as a number', 'users.save', { name: 'Odd Roles', login: 'odd.roles@demo.in', roles: 5 });
  refused('users.save with an id that does not exist', 'users.save', { id: '00000000-0000-0000-0000-000000000000', name: 'Nobody', login: 'nobody@demo.in', roles: [] });
  refused('users.save with an object for the id', 'users.save', { id: { a: 1 }, name: 'Nobody', login: 'nobody2@demo.in', roles: [] });
  refused('parties.check with phones as an object', 'parties.check', { e164: { a: 1 } });
  refused('jobroles.apply with changes as a word', 'jobroles.apply', { reason: 'Testing it', changes: 'abc' });
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Parity service', hsn_sac: '9987', rate: 100 }, dt), 'item').item;
  const row = Store.get('mdm.item', it.id);
  const body = { id: it.id, version: row.version, base_uom: 'NOS', tax_code_id: g18, name: 'Parity service', hsn_sac: '9987', rate: 100 };
  refused('items.save with a huge MRP', 'items.save', Object.assign({}, body, { mrp: 1e18 }));
  refused('items.save with a GST rate that does not exist', 'items.save', Object.assign({}, body, { tax_follows_hsn: false, tax_code_id: '00000000-0000-0000-0000-000000000000' }));
  refused('items.save with the barcode as an object', 'items.save', Object.assign({}, body, { barcode: { a: 1 } }));
  const led = c => Store.find('mdm.ledger', l => l.code === c)[0];
  const jl = [{ ledger_id: led('5310').id, debit: 100 }, { ledger_id: led('5530').id, credit: 100 }];
  refused('vouchers.save dated 31 February', 'vouchers.save', { kind: 'journal', narration: 'Bad date', voucher_date: '2026-02-31', lines: jl });
  refused('vouchers.save dated with a word', 'vouchers.save', { kind: 'journal', narration: 'Bad date', voucher_date: 'abc', lines: jl });
  check('bad input: dtDateBad_ judges dates (31 Feb, 13th month, words, numbers, far years bad; a real day good)', dtDateBad_('2026-02-31') && dtDateBad_('2026-13-01') && dtDateBad_('abc') && dtDateBad_(5) && dtDateBad_('3026-01-01') && !dtDateBad_('2026-02-28') && !dtDateBad_(new Date()) && !dtDateBad_(''));
}

// ================================================================ 6e662fe: nobody takes over the sign-in of someone at their level or above
{
  const refusedNA = r => r && r.ok === false && (r.errors || []).some(e => e.code === 'no_access');
  const sa = user('sa.p@demo.in', 'Sys Admin', ['SYS_ADMIN'], '613842'), own = user('own.p@demo.in', 'Owner P', ['OWNER'], '624913'),
    sup = user('sup.p@demo.in', 'Super P', ['CLIENT_SUPER'], '635124'), gm = user('gm.p@demo.in', 'GM P', ['GM'], '646235'), ac = S.ac = user('acct.p@demo.in', 'Accountant P', ['ACCOUNTANT'], '657346');
  const v = u => Store.get('mdm.user', u.id);
  [[own, 'the owner'], [sup, 'the Super admin'], [gm, 'the General Manager (same level)']].forEach(([t, who]) => {
    check('users: the System administrator cannot give ' + who + ' a new PIN', refusedNA(api('users.resetPin', { id: t.id }, sa.tok)));
    check('users: ...nor disable ' + who, refusedNA(api('users.save', { id: t.id, version: v(t).version, name: v(t).display_name, login: v(t).login, status: 'disabled', roles: [] }, sa.tok)));
    check('users: ...nor open ' + who + "'s access", refusedNA(api('access.get', { userId: t.id }, sa.tok)));
    check('users: ...nor change it', refusedNA(api('access.save', { userId: t.id, reason: 'parity', changes: [{ code: 'fin.voucher.view', state: 'deny' }] }, sa.tok)));
  });
  check('users: the owner is still active', v(own).status === 'active');
  const ul = api('users.list', {}, sa.tok), row = id => ul.ok && ul.data.users.find(x => x.id === id);
  check("users: the list offers the System administrator no edit, PIN or access on the owner and the Super admin, and does on the Accountant", ul.ok && row(own.id).manage === false && row(sup.id).manage === false && row(ac.id).manage === true, ul.ok ? [row(own.id), row(ac.id)] : ul);
  check('users: the roles the System administrator may give are marked', ul.ok && ul.data.roles.find(x => x.code === 'OWNER').give === false && ul.data.roles.find(x => x.code === 'ACCOUNTANT').give === true);
  check("users: the System administrator still opens the Accountant's access and gives a new PIN", api('access.get', { userId: ac.id }, sa.tok).ok && api('users.resetPin', { id: ac.id }, sa.tok).ok);
  check('users: the owner cannot give the Super admin a new PIN', refusedNA(api('users.resetPin', { id: sup.id }, own.tok)));
  check('users: the Super admin gives the owner a new PIN, the DigiTrans account the Super admin', api('users.resetPin', { id: own.id }, sup.tok).ok && api('users.resetPin', { id: sup.id }, dt).ok);
  check('users: the page hides edit, PIN and access where the person may not, and greys roles one may not give', /d\.canEdit && u\.manage !== false/.test(page) && /d\.canReset && u\.manage !== false/.test(page) && /u\.manage !== false && u\.id !== d\.me/.test(page) && /r\.give !== false/.test(page));
  check('users: Help says why edit, PIN or Access is missing, in three languages', /No edit, PIN or Access button on a person/.test(fs.readFileSync(path.join(__dirname, '../../src/HelpData.gs'), 'utf8')) && /बदलें, PIN या पहुँच बटन नहीं/.test(fs.readFileSync(path.join(__dirname, '../../src/HelpHi.gs'), 'utf8')) && /തിരുത്തുക, PIN, ആക്സസ് ബട്ടണുകൾ ഇല്ല/.test(fs.readFileSync(path.join(__dirname, '../../src/HelpMl.gs'), 'utf8')));
}

// ================================================================ 9af158d, 24a8127: a vendor editor cannot change who the party is; Udyam kept; Verify grey
{
  ok(api('jobroles.apply', { reason: 'Parity test', changes: [{ code: 'TREASURY_EXEC', on: true }] }, dt), 'job role on');
  const tre = user('tre.p@demo.in', 'Treasury P', ['TREASURY_EXEC'], '668457'), acm = S.acm = user('accm.p@demo.in', 'Accounts P', ['ACC_MGR'], '679568');
  check('party: the treasury executive edits vendors but not parties', (() => { const u = Auth.user(tre.tok); return u.can('mdm.vendor.edit') && !u.can('mdm.party.edit'); })());
  const V = S.V = ok(api('parties.save', party({ name: 'Sharma Supplies', phone: '9847011001', customer: false, vendor: true }), acm.tok), 'v').party;
  const field = (r, f) => !r.ok && (r.errors || []).some(e => e.field === f);
  let r = editParty(tre.tok, V.id, b => { b.name = 'Sharma Supplies Kochi'; });
  check('party: the treasury executive changing the trade name is refused on it, not answered Saved', field(r, 'name'), r);
  check('party: ...and nothing changed', Store.get('mdm.party', V.id).name === 'Sharma Supplies');
  r = editParty(tre.tok, V.id, b => { b.legal_name = 'Sharma Supplies Private Limited'; }); check('party: ...the legal name likewise', field(r, 'legal_name'), r);
  r = editParty(tre.tok, V.id, b => { b.party_type = 'company'; }); check('party: ...the legal form likewise', field(r, 'party_type'), r);
  r = editParty(tre.tok, V.id, b => { b.gstin = '32ABCPS1234K1Z5'; }); check('party: ...the GST number likewise', field(r, 'gstin'), r);
  r = editParty(tre.tok, V.id, b => { b.pan = 'ABCPS1234K'; }); check('party: ...the PAN likewise', field(r, 'pan'), r);
  r = editParty(tre.tok, V.id, b => { b.msme_category = 'micro'; }); check('party: ...the MSME category likewise', field(r, 'msme_category'), r);
  r = editParty(tre.tok, V.id, b => { b.address = Object.assign({}, b.address, { address_line1: 'Broadway 7' }); });
  check('party: the treasury executive may still change the address', r.ok, r);
  check('party: the form shows the identity fields read-only to a role editor', /var rid = !isNew && !can\.party && !x\.canFix \? ' disabled' : ro;/.test(page) && ['p_name', 'p_legal_name', 'p_party_type', 'p_gstin', 'p_pan', 'p_msme_category'].every(id => new RegExp("'" + id + "'[^\\n]*?\\brid\\b").test(page)));
  const co = Store.get('mdm.party', V.id);
  Store.apply('mdm.party', [], [{ id: co.id, row: Object.assign({}, co, { msme_category: 'micro', udyam_no: 'UDYAM-KL-07-0012345' }) }]); Store.forget('mdm.party'); Store._memo = {};
  r = editParty(acm.tok, V.id, b => { b.address = Object.assign({}, b.address, { city: 'Ernakulam' }); });
  check('party: an edit from the screen keeps the Udyam number', r.ok && Store.get('mdm.party', V.id).udyam_no === 'UDYAM-KL-07-0012345', [r.ok, Store.get('mdm.party', V.id).udyam_no]);
  r = editParty(acm.tok, V.id, b => { b.udyam_no = 'UDYAM-KL-07-0099999'; });
  check('party: a Udyam number sent is saved', r.ok && Store.get('mdm.party', V.id).udyam_no === 'UDYAM-KL-07-0099999', r);
  // Verify is grey while a required document is missing (the server refuses it then)
  const rd = Store.find('cfg.settings', y => y.key === 'parties.require_documents')[0];
  Store.apply('cfg.settings', [], [{ id: rd.id, row: Object.assign({}, rd, { value: 'yes' }) }]); Store.forget('cfg.settings'); Store._memo = {};
  const g = api('parties.get', { id: V.id }, dt);
  check('party: parties.get names the documents still missing', g.ok && Array.isArray(g.data.party.docsMissing) && g.data.party.docsMissing.length > 0, g.ok ? g.data.party.docsMissing : g);
  Store.apply('cfg.settings', [], [{ id: rd.id, row: Object.assign({}, rd, { value: 'no' }) }]); Store.forget('cfg.settings'); Store._memo = {};
  check('party: the Verify button is grey while documents are missing', /x\.docsMissing && x\.docsMissing\.length \? ' disabled title="/.test(page));
}

// ================================================================ 606c136: reminders once a day a company; setupAll drops the cached copies
{
  const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0];
  let eb = ok(api('vouchers.save', { kind: 'expense_bill', narration: 'Stationery', party_id: S.V.id, vendor_bill_no: 'PAR/1', vendor_bill_date: today, lines: [{ ledger_id: led('5310').id, amount: 1000 }] }, user('acct2.p@demo.in', 'Accountant Q', ['ACCOUNTANT'], '681479').tok), 'expense bill');
  ok(api('vouchers.post', { id: eb.id, version: eb.version }, S.acm.tok), 'post');
  const sys = Jobs.sysUser(), pays = () => { Store.forget('wf.notification'); Store._memo = {}; return Store.all('wf.notification').filter(n => /to pay by/.test(n.message || n.text || n.body || JSON.stringify(n))).length; };
  const n0 = pays(), r1 = dtReminders_(sys, new Date()), n1 = pays(), r2 = dtReminders_(sys, new Date()), n2 = pays();
  check('jobs: the first reminder run tells the payers of the bill due', r1 && r1.payables >= 1 && n1 > n0, [r1, n0, n1]);
  check('jobs: a nightly run started again the same day tells nobody twice', n2 === n1 && r2 === 'sent today already', [r2, n1, n2]);
  const r3 = dtReminders_(sys, dtAddDays_(dtDay_(), 1));
  check('jobs: the next day it goes again', r3 && r3.payables >= 1 && pays() > n2, [r3]);
  // setupAll: the cached copy of a table is void at its end, so the new captions are served at once
  const c = CacheService.getScriptCache();
  Store.all('cfg.ui_text'); c.put(Store._tk('cfg.ui_text') + ':n', '3', 21600);
  const mark = c.get(Store._vk('cfg.ui_text'));
  setupAll();
  check('jobs: setupAll voids the cached copies and renews the change marks at its end', c.get(Store._tk('cfg.ui_text') + ':n') === '0' && c.get(Store._vk('cfg.ui_text')) !== mark, [c.get(Store._tk('cfg.ui_text') + ':n'), mark]);
}

// ================================================================ 3406417 Lang 9: statuses in words, captions in three languages, phone wrapping
{
  check('lang 9: dtWordOf_ names a status in the screens\' words', typeof dtWordOf_ === 'function' && dtWordOf_('part_settled') !== 'part_settled' && !/_/.test(dtWordOf_('part_settled')) && dtWordOf_('on_hold') === 'on hold' && dtWordOf_('') === '');
  const raw = [];
  fs.readdirSync(path.join(__dirname, '../../src')).filter(x => /\.gs$/.test(x)).forEach(x => fs.readFileSync(path.join(__dirname, '../../src', x), 'utf8').split('\n').forEach((l, i) => { if (/DtError\([^;]*' \+ [a-zA-Z.]*\.status\b/.test(l) && !/dtWordOf_/.test(l)) raw.push(x + ':' + (i + 1)); }));
  check('lang 9: no server message names a status as stored', raw.length === 0, raw);
  const hi = uiBundle_('hi').text, ml = uiBundle_('ml').text;
  check('lang 9: the Company, Modules, Users and Access labels are captions in Hindi and Malayalam', ['app.name_on_bills', 'app.cin_reg', 'app.district', 'app.idle_minutes', 'app.mod_platform', 'app.needs', 'app.reset_pin', 'app.give_own', 'app.features'].every(k => hi[k] && ml[k] && hi[k] !== ml[k]), ['app.name_on_bills', 'app.needs'].map(k => [hi[k], ml[k]]));
  check('lang 9: no English left in those page lines', !/'Sign out after \(minutes idle\)'/.test(page.replace(/T\('app\.idle_minutes', 'Sign out after \(minutes idle\)'\)/g, '')) && !/alert\('One-time PIN for/.test(page) && !/aria-label="Reset PIN"/.test(page) && !/'<span class="muted">Needs '/.test(page));
  check('lang 9: on a phone a button keeps its words inside its border, titles break at / and -, the screen icon gives way', /\.row\.wrap>\.btn\.grow\{flex:1 1 9em;min-width:min-content\}/.test(page) && /<wbr>/.test(page) && /@media \(max-width:480px\)\{header\.bar>\.ms\{display:none\}\}/.test(page));
}

// ================================================================ 3244121 reports: MSME before the first year, 10.24 Deposit by a date, 10.13 and 12.02 in words
{
  const m = api('msme.report', { asOn: '2020-06-01' }, dt);
  check('reports: the MSME report on a day before the first year is empty, not an error', m.ok, m);
  const run = (id, extra) => api('registers.run', Object.assign({ id, from: today, to: today }, extra || {}), dt);
  const tds = run('tds');
  check('reports: 10.24 Deposit by is a date column', tds.ok && (tds.data.columns.find(c => c.k === 'deposit') || {}).kind === 'date', tds.ok ? tds.data.columns : tds);
  const au = run('audit');
  check('reports: 10.13 names each record by its label, not its table name', au.ok && au.data.rows.length > 0 && au.data.rows.every(r => !/^[a-z]+\.[a-z_]+$/.test(r.table)), au.ok ? au.data.rows.slice(0, 3).map(r => r.table) : au);
  check('reports: 10.13 shows a reason code in words', au.ok && au.data.rows.every(r => !/^[a-z]+(_[a-z0-9]+)+$/.test(r.reason)), au.ok ? au.data.rows.filter(r => /_/.test(r.reason)).slice(0, 3).map(r => r.reason) : au);
  const rel = run('related');
  check('reports: 12.02 Relation is shown through its caption (a status column), not the code with spaces', rel.ok && (rel.data.columns.find(c => c.k === 'relation') || {}).kind === 'status', rel.ok ? rel.data.columns : rel);
}

// ================================================================ 5ba5ccd screens: messages never cover buttons, a refresh waits for a slow screen
{
  check('screens: while messages show, the screen and an open pop-up start below them (toastRoom)', /function toastRoom\(\)/.test(page) && /new MutationObserver\(toastRoom\)\.observe\(box/.test(page) && /main::before\{content:'';display:block;height:var\(--toast-room,0px\)/.test(page) && /\.modal\{padding-top:var\(--toast-top,0px\)\}/.test(page));
  check('screens: a refresh waits while the screen\'s calls are out and goes Home only when nothing drew (whereDrawn_)', /function whereDrawn_\(page, n, home\)/.test(page) && /whereDrawn_\(w\.page, 0, home\)/.test(page) && !/var a = \$\('#app'\); if \(!a \|\| !a\.textContent\.trim\(\)\) home\(\);/.test(page));
}

// ================================================================ 4b614cd: Bank and cash accounts from Pay vendors and the Payment queue
{
  const b = api('banks.list', {}, S.acm.tok);
  check('banks: banks.list answers the bank accounts alone for who keeps them', b.ok && Array.isArray(b.data.banks) && b.data.banks.length > 0 && !b.data.groups && b.data.canBank === true, b);
  const one = b.ok ? b.data.banks[0] : null;
  const sv = one ? api('banks.save', { id: one.id, version: one.version, name: one.name, kind: one.kind, bank_name: one.bankName || '', branch_name: one.branch || '', ifsc: one.ifsc || '', upi_id: one.upi || '', is_default_receipt: !!one.defaultReceipt, limit_amount: one.limit || '', only: true }, S.acm.tok) : null;
  check('banks: banks.save {only} answers the bank accounts alone', sv && sv.ok && Array.isArray(sv.data.banks) && !sv.data.groups, sv);
  const me = api('me', {}, S.acm.tok);
  check('banks: me tells the page who keeps bank accounts', me.ok && me.data.may && !!me.data.may['mdm.bank_account.edit'], me.ok ? me.data.may : me);
  check('banks: Pay vendors and the Payment queue show Bank and cash accounts', /function banksBtn\(\)/.test(page) && /'<main>' \+ banksBtn\(\) \+ paySoon\(d\.soon\)/.test(page) && /'pending_actions', true\) \+ '<main>' \+ banksBtn\(\)/.test(page) && /PAGES\.banks = function/.test(page) && /only: !!S\.bankOnly/.test(page));
  check('banks: Help on Pay vendors explains it in three languages', ['HelpData', 'HelpHi', 'HelpMl'].every(x => fs.readFileSync(path.join(__dirname, '../../src', x + '.gs'), 'utf8').split("pay").length > 1) && /Our own bank account is not set up yet/.test(fs.readFileSync(path.join(__dirname, '../../src/HelpData.gs'), 'utf8')));
}

// ================================================================ the installed dtfinance gets the new captions: the dictionary version is raised
{
  const props = PropertiesService.getScriptProperties();
  props.setProperty('DD_VERSION', 'finance-1.0');   // as dtfinance was installed on 12 Dec 2026
  const hiBefore = (Store.find('cfg.ui_text', x => x.key === 'app.name_on_bills')[0] || {}).hi;
  setupAll(); Store.forget('cfg.ui_text');
  const row = Store.find('cfg.ui_text', x => x.key === 'app.name_on_bills')[0] || {};
  check('version: setupAll on a system installed at finance-1.0 copies the new dictionary and its captions', props.getProperty('DD_VERSION') === DT_DICTIONARY_VERSION && DT_DICTIONARY_VERSION !== 'finance-1.0' && !!row.hi && !!row.ml, [props.getProperty('DD_VERSION'), hiBefore, row.hi]);
  check('version: the dictionary shipped is newer than the one dtfinance was installed with (finance-1.0), and DT.DD_VERSION follows it', DT_DICTIONARY_VERSION !== 'finance-1.0' && DT.DD_VERSION === DT_DICTIONARY_VERSION, [DT_DICTIONARY_VERSION, DT.DD_VERSION]);
}

done();
