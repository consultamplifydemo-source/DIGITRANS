// 30 Dec 2026: a party Accounts sent back can be corrected by the person who added it, whatever their role may change otherwise; a save by
// someone who cannot correct it does not send it back to Accounts as corrected.
const { check, addUser, signInAs, editParty, party, done } = require('./lib.js');
console.log('--- A party sent back, corrected by whoever added it');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const role = c => { const r = Store.find('mdm.role', x => x.code === c)[0]; return r && dtRoleOn_(r); };
// who adds parties but does not keep them: the Purchase executive and the Sales executive (either may be missing in a department app)
const cans = ok(api('parties.get', {}, dt), 'cans').can;   // an app without customers has no sales executive adding them
const EX = [cans.vendorModule && 'PURCHASE_EXEC', cans.customerModule && 'SALES_EXEC'].filter(c => c && role(c)); if (!EX.length) throw new Error('no role that adds parties without keeping them');
const acc = addUser(dt, 'Bindu Accounts', 'bindusb@demo.in', ['ACC_MGR']), acc2 = addUser(dt, 'Tom Accounts', 'tomsb@demo.in', ['ACCOUNTANT']), boss = addUser(dt, 'Meera Super', 'meerasb@demo.in', ['CLIENT_SUPER']);
const uid = t => Auth.user(t).id, P = id => Store.get('mdm.party', id), get = (id, t) => ok(api('parties.get', { id }, t), 'get').party;
const edit = (id, ch, t) => editParty(t, id, b => Object.assign(b, ch));
const back = (id, why, t) => ok(api('parties.sendBack', { id, version: P(id).version, reason: why }, t || acc), 'back');
const notes = (t, rx) => Store.find('wf.notification', n => n.recipient_id === uid(t) && rx.test(n.body)).length;
let ph = 9847088100, first = null;
EX.forEach((R, i) => {
  const vendor = R === 'PURCHASE_EXEC', me = addUser(dt, 'Adder ' + i, 'adder' + i + '@demo.in', [R]), other = addUser(dt, 'Other ' + i, 'other' + i + '@demo.in', [R]); first = first || me;
  const may = u => { const c = Auth.user(u); return c.can('mdm.party.create') && !c.can('mdm.party.edit'); };
  check(R + ': adds parties and does not keep them', may(me));
  const id = ok(api('parties.save', party({ name: 'Wrong Name ' + i, phone: String(ph++), party_type: 'company', vendor, customer: !vendor }), me), 'make').party.id;
  let r = edit(id, { name: 'Right Name ' + i }, me);
  check(R + ': cannot rename it while it waits, as before', !r.ok && r.errors.some(e => e.field === 'name'), r.errors);
  check(R + ': the form is told so', get(id, me).canFix === false && get(id, me).canBanks === false);
  back(id, 'The name and address are wrong');
  check(R + ': once sent back the form opens for whoever added it, not for a colleague', get(id, me).canFix === true && get(id, me).canBanks === true && get(id, other).canFix === false);
  // a colleague with the same role: their save changes nothing Accounts asked for, and does not hand it back
  r = edit(id, { name: 'Someone Else ' + i }, other);
  check(R + ': a colleague still cannot rename it', !r.ok && r.errors.some(e => e.field === 'name'), r.errors);
  r = edit(id, {}, other);
  check(R + ': a colleague\'s save leaves it sent back', P(id).verification === 'returned' && P(id).returned_reason === 'The name and address are wrong' && !notes(acc, new RegExp('Corrected party to verify: Wrong Name ' + i)), [r.ok, P(id).verification]);
  // the one who added it corrects everything that is checked
  r = edit(id, { name: 'Right Name ' + i, legal_name: 'Right Name Private Limited', address: Object.assign({}, get(id, me).address, { city: 'Thrissur' }),
    banks: [{ holder_name: 'Right Name', account_no: '12345678901' + i, account_no_confirm: '12345678901' + i, ifsc: 'SBIN0001234', bank_name: 'SBI', is_primary: true }] }, me);
  check(R + ': whoever added it corrects the names, the address and the bank account', r.ok && P(id).name === 'Right Name ' + i && P(id).legal_name === 'Right Name Private Limited' && get(id, acc).address.city === 'Thrissur' && Store.find('mdm.party_bank_account', b => b.party_id === id && b.status === 'active').length === 1, r.errors || P(id));
  check(R + ': it goes back to Accounts, who are told', P(id).verification === 'unverified' && !P(id).returned_reason && notes(acc, new RegExp('Corrected party to verify: (Right|Wrong) Name ' + i)) === 1);
  check(R + ': the form is closed to them again', get(id, me).canFix === false && !edit(id, { name: 'Again ' + i }, me).ok);
  check(R + ': they still cannot verify it', !api('parties.verify', { id, version: P(id).version }, me).ok);
  r = api('parties.verify', { id, version: P(id).version }, acc2);
  check(R + ': an accountant verifies it', r.ok, r.errors);
  check(R + ': verified, they cannot change it', !edit(id, { name: 'After ' + i }, me).ok);
  // the right to add parties taken away: no longer
  const id2 = ok(api('parties.save', party({ name: 'Taken ' + i, phone: String(ph++), party_type: 'company', vendor, customer: !vendor }), me), 'make2').party.id; back(id2, 'The legal form is wrong');
  const pid = Store.find('mdm.permission', x => x.code === 'mdm.party.create')[0].id, ctx = Auth.user(me), real = ctx.can;
  check(R + ': only while they may add parties', dtMayFixParty_(ctx, P(id2)) === true && dtMayFixParty_(Object.assign({}, ctx, { can: c => c !== 'mdm.party.create' && real.call(ctx, c) }), P(id2)) === false, pid);
});
// ---- nobody who can correct it gets the notice: those who keep the parties do
const id3 = ok(api('parties.save', party({ name: 'Left Behind', phone: String(ph++), party_type: 'company', vendor: EX[0] === 'PURCHASE_EXEC', customer: EX[0] !== 'PURCHASE_EXEC' }), first), 'left').party.id;
const cr = Store.get('mdm.user', P(id3).created_by); Store.apply('mdm.user', [], [{ id: cr.id, row: Object.assign({}, cr, { status: 'disabled' }) }]); Store._memo = {};
back(id3, 'The PAN is missing');
check('when whoever added it has left, those who keep the parties are told', notes(boss, /Party sent back by Bindu Accounts: Left Behind/) === 1 && notes(acc2, /Left Behind · The PAN/) === 1, Store.find('wf.notification', n => /sent back by.*Left Behind/.test(n.body)).length);
check('...and one of them corrects it', edit(id3, { name: 'Left Behind Two' }, boss).ok && P(id3).verification === 'unverified');
done();
