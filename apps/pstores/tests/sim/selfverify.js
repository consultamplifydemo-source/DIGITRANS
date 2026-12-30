// 30 Dec 2026: nobody verifies a party, or checks an item's tax, whose checked details they changed themselves (before, only whoever created it was refused).
const { check, addUser, signInAs, editParty, party, done } = require('./lib.js');
console.log('--- Verifying your own changes');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const errOf = r => (r.errors || []).map(e => (e.field || '') + ': ' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const own = addUser(dt, 'Meera Super', 'meera@demo.in', ['CLIENT_SUPER']), acc = addUser(dt, 'Bindu Accounts', 'bindusv@demo.in', ['ACC_MGR']), acc2 = addUser(dt, 'Tom Accounts', 'tomsv@demo.in', ['ACCOUNTANT']), mgr = addUser(dt, 'Sabu Stores', 'sabusv@demo.in', ['STORE_MGR']);
const uid = t => Auth.user(t).id, P = id => Store.get('mdm.party', id);
let ph = 9847077100;
const make = (name, extra) => ok(api('parties.save', party(Object.assign({ name, phone: String(ph++), party_type: 'company' }, extra || {})), own), 'make ' + name).party.id;
const verify = (id, t) => api('parties.verify', { id, version: P(id).version }, t);
const flags = (id, t) => { const x = ok(api('parties.unverified', {}, t), 'list').parties.find(y => y.id === id) || {}; return [!!x.mine, !!x.changed]; };
const edit = (id, ch, t) => editParty(t, id, b => Object.assign(b, ch));
const refused = r => !r.ok && /[Ss]omeone other/.test(JSON.stringify(r.errors));
const file = (text) => ({ dataUrl: 'data:application/pdf;base64,' + Buffer.from(text).toString('base64'), fileName: 'scan.pdf' });

// ---- who the party is
const a = make('Alpha Traders');
check('the one who created it is refused, as before', refused(verify(a, own)));
ok(edit(a, { name: 'Alpha Trading House' }, acc), 'rename');
check('an accountant who changed its name cannot verify it', refused(verify(a, acc)), verify(a, acc));
check('the list tells them: changed, not added', JSON.stringify(flags(a, acc)) === '[false,true]', flags(a, acc));
check('the form is told too', ok(api('parties.get', { id: a }, acc), 'g').party.changedByMe === true && ok(api('parties.get', { id: a }, acc2), 'g2').party.changedByMe === false);
check('another accountant is told it waits, once', Store.find('wf.notification', n => n.recipient_id === uid(acc2) && /Alpha Trading House/.test(n.body) && /changed by Bindu Accounts/.test(n.body)).length === 1);
ok(edit(a, { name: 'Alpha Trading Co' }, acc), 'rename again');
check('...not again for the next change', Store.find('wf.notification', n => n.recipient_id === uid(acc2) && /changed by Bindu Accounts/.test(n.body)).length === 1);
check('they can still send it back', ok(api('parties.sendBack', { id: a, version: P(a).version, reason: 'GST certificate is missing' }, acc), 'back') && P(a).verification === 'returned');
ok(edit(a, { name: 'Alpha Trading Co Two' }, own), 'corrected');
check('the earlier change still counts after it is corrected', refused(verify(a, acc)));
let r = verify(a, acc2);
check('another accountant verifies it', r.ok && P(a).verification === 'verified', r);
check('...and the list of who changed it starts again', !P(a).details_changed_by, P(a).details_changed_by);

// ---- a verified party changed: whoever changed it does not verify it again; whoever verified it before may
ok(edit(a, { name: 'Alpha Trading Three' }, acc2), 'rename verified');
check('a verified party renamed waits again, and not for the one who renamed it', P(a).verification === 'unverified' && refused(verify(a, acc2)));
check('...the other verifiers are told', Store.find('wf.notification', n => n.recipient_id === uid(acc) && /Alpha Trading Three/.test(n.body)).length === 1);
check('the earlier changer may verify this one', verify(a, acc).ok);

// ---- address, bank account, documents
const b = make('Beta Stores');
ok(edit(b, { address: Object.assign({}, ok(api('parties.get', { id: b }, acc), 'g').party.address, { city: 'Thrissur' }) }, acc), 'address');
check('changing the address counts', refused(verify(b, acc)));
const c = make('Gamma Foods');
r = edit(c, { banks: [{ holder_name: 'Gamma Foods', account_no: '123456789012', account_no_confirm: '123456789012', ifsc: 'SBIN0001234', bank_name: 'SBI', is_primary: true }] }, acc);
check('a bank account is added', r.ok, r); check('adding a bank account counts', refused(verify(c, acc)));
const d = make('Delta Agencies'), v0 = P(d).version;
r = ok(api('parties.docAdd', { partyId: d, documents: [Object.assign(file('licence'), { kind: 'other', label: 'Trade licence' })] }, acc), 'doc');
check('adding a document counts', refused(verify(d, acc)));
check('...and the open form learns the party\'s new version', r.partyVersion && r.partyVersion.was === v0 && r.partyVersion.now === P(d).version && P(d).version > v0, r.partyVersion);
const e0 = make('Epsilon Labs'); ok(api('parties.docAdd', { partyId: e0, documents: [Object.assign(file('licence E'), { kind: 'other', label: 'Drug licence' })] }, own), 'doc e');
const de = Store.find('mdm.party_document', x => x.party_id === e0 && x.status === 'active')[0];
ok(api('parties.docExpiry', { id: de.id, label: 'Drug licence', expires: true, expires_on: '2031-03-31' }, acc), 'expiry');
check('setting a document\'s last valid day counts', refused(verify(e0, acc)) && verify(e0, acc2).ok);

// ---- what does not count
const f = make('Zeta Works');
ok(edit(f, {}, acc), 'save unchanged');
check('saving it unchanged does not count', JSON.stringify(flags(f, acc)) === '[false,false]', [flags(f, acc), P(f).details_changed_by]);
const g0 = ok(api('parties.get', { id: f }, own), 'g').party, pts = g0.points.map(x => Object.assign({}, x)); pts.push({ channel: 'email', label: 'office', value: 'office@zeta.in', is_primary: true });
ok(edit(f, { points: pts }, mgr), 'mail'); check('a phone or e-mail does not count', !P(f).details_changed_by, P(f).details_changed_by);
check('...and it can be verified', verify(f, acc).ok);

// ---- an item's tax
const gst = n => Store.find('mdm.tax_code', t => t.kind === 'gst' && Number(t.gst_rate) === n && !t.valid_to)[0].id, I = id => Store.get('mdm.item', id);
const item = ok(api('items.save', { name: 'Cotton waste', hsn_sac: '5202', tax_code_id: gst(18), base_uom: 'KGS', rate: 40, category_id: (Store.all('mdm.item_category')[0] || {}).id }, mgr), 'item').item.id;
const itax = (t) => { const x = ok(api('items.get', { id: item }, t), 'ig').item; return x; }, vt = t => api('items.verifyTax', { id: item, version: I(item).version }, t);
r = api('items.save', Object.assign(itax(acc), { tax_code_id: gst(5) }), acc);
check('Accounts corrects the item\'s rate', r.ok && I(item).tax_code_id === gst(5), r);
check('...and cannot check it themselves', refused(vt(acc)), vt(acc));
let li = ok(api('verify.list', {}, acc), 'vl').items.find(x => x.id === item);
check('the Verify list says so', li && !li.mine && li.changed === true, li);
check('the item form says so', itax(acc).taxChangedByMe === true && itax(acc2).taxChangedByMe === false);
check('another accountant checks it', vt(acc2).ok && I(item).tax_status === 'verified' && !I(item).tax_changed_by);
done();
