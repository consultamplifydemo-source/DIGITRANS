// Drop 23, the final review's fixes: the repeat rule after the store maps a line, no lifting of one's own block, a turned-down
// emergency not repaid, the asset tick in Help, sending a wrong bill back, and the minor ones (races, photos, branch state, holders).
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const said = r => JSON.stringify(r).slice(0, 400);
const hr20 = require('./hr20.js');
const H = hr20('231');
const dt = H.dt;
const co = Store.all('mdm.company')[0].id;
{ const sr = Store.find('cfg.settings', x => x.company_id === co && x.key === 'quick.no_approver_levels')[0]; Store.apply('cfg.settings', [], [{ id: sr.id, row: Object.assign({}, sr, { value: 'none' }) }]); Store.forget('cfg.settings'); Store._memo = {}; }   // Drop 23.2: these checks are of the approver's path, so every level needs one here (drop232.js tests L1 and L2 without)
const id = t => Auth.user(t).id;
const sys = Jobs.sysUser(co);
const ymd = d => Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd');
const qrow = i => Store.get('purchase.quick_purchase', i);
const lineOf = q => Store.find('purchase.quick_purchase_line', l => l.quick_purchase_id === q && !l.deleted_at).sort((a, b) => a.line_no - b.line_no);
const notes = (uid, no) => Store.find('wf.notification', n => n.recipient_id === uid && n.body.indexOf(no) >= 0);
const ago = (i, h) => { Store.apply('purchase.quick_purchase', [], [{ id: i, row: Object.assign({}, qrow(i), { created_at: new Date(Date.now() - h * 3600e3) }) }]); Store.forget('purchase.quick_purchase'); Store._memo = {}; };
const exec3 = addUser(dt, 'Deepa Sales', 'deepa23f@demo.in', ['SALES_EXEC']);
const boss = addUser(dt, 'Sunil Sales Manager', 'sunil23f@demo.in', ['SALES_MGR']);
const boss2 = addUser(dt, 'Sara Sales Manager', 'sara23f@demo.in', ['SALES_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar23f@demo.in', ['STOREKEEPER']);
const store2 = addUser(dt, 'Kiran Store', 'kiran23f@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accountant', 'biju23f@demo.in', ['ACCOUNTANT']);
const pur = addUser(dt, 'Hari Purchase Exec', 'hari23f@demo.in', ['PURCHASE_EXEC']);
const staff = n => addUser(dt, n + ' Staff', n.toLowerCase() + '23f@demo.in', ['STAFF']);
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const spot = (appr, lines, extra) => Object.assign({ kind: 'spot', approverId: id(appr), purposeKind: 'repair', assetNote: 'Site generator', reason: 'Needed on site', lines }, extra || {});
const emg = (appr, lines, extra) => Object.assign({ kind: 'emergency', approverId: id(appr), purposeKind: 'repair', assetNote: 'Site generator', reason: 'Lorry broke down', lines }, extra || {});
const free = (desc, rate) => [{ description: desc, uom: 'NOS', qty: 1, estRate: rate }];
const decideAs = (appr, qid, decision, comment) => { const it = ok(api('approvals.list', {}, appr), 'al').find(x => x.order && x.order.id === qid); return ok(api('approvals.decide', { stepId: it.stepId, version: it.version, decision, comment: comment || '' }, appr), 'decide'); };
const bill = (t, qid, extra) => { const lns = lineOf(qid);
  return api('quick.bill', Object.assign({ id: qid, billNo: 'B-' + qid.slice(0, 4), billDate: ymd(new Date()), shopName: 'Sree Hardware', shopPhone: '9847011111', amount: dtNum_(lns.reduce((a, l) => a + l.qty * l.est_rate, 0)), gstAmount: 0, paidBy: 'employee',
    lines: lns.map(l => ({ id: l.id, rate: l.est_rate })) }, extra || {}), t); };
const storeAll = (t, qid, o) => ok(api('quick.store', { id: qid, lines: lineOf(qid).map(l => Object.assign({ id: l.id, outcome: 'used' }, o || {})) }, t), 'store');
const spotBought = (t, desc, rate, appr) => { const q = ok(api('quick.save', spot(appr || exec3, free(desc, rate)), t), 'spot ' + desc).id; decideAs(appr || exec3, q, 'approve'); ok(bill(t, q), 'bill ' + desc); return q; };

// ================================================================ 1. The repeat rule keeps the words after the store maps a line
const rainItem = ok(api('items.save', { name: 'Rain sheet 23F', hsn_sac: '3926', base_uom: 'NOS', rate: 1500, tax_code_id: g18 }, dt), 'rain').item;
const hoseItem = ok(api('items.save', { name: 'Hose pipe 5 m', hsn_sac: '3917', base_uom: 'NOS', rate: 600, tax_code_id: g18 }, dt), 'hose').item;
const sA = staff('Appu'), sB = staff('Binu'), sC = staff('Chitti'), sD = staff('Dinu');
const qT = spotBought(sA, 'Tarpaulin 10x12', 1500);
storeAll(store, qT, { itemId: rainItem.id });
check('fix 1: the store mapped the free-text line to the item', lineOf(qT)[0].item_id === rainItem.id && lineOf(qT)[0].description === 'Tarpaulin 10x12');
let r = api('quick.save', spot(exec3, [{ description: 'tarpaulin 10 x 12', uom: 'NOS', qty: 1, estRate: 1400 }]), sB);
check('fix 1: another person\'s spot of "tarpaulin 10 x 12" is refused after the store mapped it', !r.ok && /Ask to buy instead/.test(said(r)), said(r));
r = api('quick.save', spot(exec3, [{ itemId: rainItem.id, qty: 1, estRate: 1400 }]), sB);
check('fix 1: a catalogue pick of the mapped item is refused too', !r.ok && /Ask to buy instead/.test(said(r)), said(r));
ok(api('quick.save', spot(exec3, free('Hose pipe 5m', 600)), sC), 'hose free text');
r = api('quick.save', spot(exec3, [{ itemId: hoseItem.id, qty: 1, estRate: 600 }]), sD);
check('fix 1: a catalogue pick of "Hose pipe 5 m" after a free-text "Hose pipe 5m" is refused', !r.ok && /Ask to buy instead/.test(said(r)), said(r));
check('fix 1: dtQuickItemKeys_ gives the id and the words', JSON.stringify(dtQuickItemKeys_({ item_id: 'X', description: 'Hose pipe 5 m' })) === JSON.stringify(['i:X', 't:hosepipe5m']), dtQuickItemKeys_({ item_id: 'X', description: 'Hose pipe 5 m' }));

// ================================================================ 2. An L1 or L2 buyer cannot lift their own block
const qB = ok(api('quick.save', emg(H.owner, free('Clutch cable', 900)), boss), 'boss emergency').id;
ago(qB, 25); ok(bill(boss, qB), 'late bill');
check('fix 2: the L2 buyer is blocked', dtBool_(qrow(qB).blocked));
check('fix 2: the buyer is not offered Lift the block', ok(api('quick.get', { id: qB }, boss), 'get').can.unblock === false);
r = api('quick.unblock', { id: qB, reason: 'I was busy' }, boss);
check('fix 2: the L2 buyer cannot lift their own block', !r.ok && dtBool_(qrow(qB).blocked), said(r));
const sE = staff('Elsa');
const qE = ok(api('quick.save', emg(H.owner, free('Brake shoe', 800), { buyerId: id(sE) }), boss2), 'entered for Elsa').id;
ago(qE, 26); ok(bill(sE, qE), 'late bill elsa');
r = api('quick.unblock', { id: qE, reason: 'Fine' }, boss2);
check('fix 2: the one who entered it cannot lift the block either', !r.ok && dtBool_(qrow(qE).blocked), said(r));
r = api('quick.unblock', { id: qB, reason: 'Shop gave the bill next day' }, boss2);
check('fix 2: another L2 lifts it', r.ok && !dtBool_(qrow(qB).blocked), said(r));

// ================================================================ 3. A turned-down emergency the employee paid: not repaid
const accU = Auth.user(acct), S = k => Config.setting(co, k, '');
const ours = dtBranchState_(accU), gOurs = (() => { const b = ours + 'ABCDE1234F1Z'; return b + dtGstinCheck_(b + '0'); })();
const owedL = S('ledger.employee_purchases'), purL = S('ledger.purchase_expense'), cgL = S('ledger.cgst_input'), sgL = S('ledger.sgst_input');
const jOf = (src, i) => Store.find('fin.journal_entry', j => j.source_table === src && j.source_id === i)[0];
const jls = je => je ? Store.find('fin.journal_line', x => x.journal_entry_id === je.id) : [];
const amt = (je, led, side) => Ledger.r2(jls(je).filter(x => x.ledger_id === led).reduce((a, x) => a + dtNum_(x[side]), 0));
const sT = staff('Tara');
const qN = ok(api('quick.save', emg(exec3, free('Battery 23F', 1180)), sT), 'tara').id;
ok(bill(sT, qN, { shopGstin: gOurs, taxInvoice: true, amount: 1180, gstAmount: 180, lines: lineOf(qN).map(l => ({ id: l.id, rate: 1000, gst_rate: 18 })) }), 'bill tara');
decideAs(exec3, qN, 'reject', 'Use the spare');
storeAll(store, qN);
ok(api('quick.account', { id: qN }, acct), 'acc tara');
check('fix 3: the buyer of a turned-down emergency hears Accounts will decide, not that it will be repaid', notes(id(sT), qrow(qN).qp_no).some(n => /Accounts will decide whether it is repaid/.test(n.body)) && !notes(id(sT), qrow(qN).qp_no).some(n => /will be repaid/.test(n.body)), notes(id(sT), qrow(qN).qp_no).map(n => n.body));
check('fix 3: the bill took input GST: Dr 1,000 + 90 + 90 / Cr owed 1,180', amt(jOf('purchase.quick_purchase', qN), owedL, 'credit') === 1180 && amt(jOf('purchase.quick_purchase', qN), cgL, 'debit') === 90);
r = api('quick.repay', { ids: [qN], way: 'none' }, acct);
check('fix 3: not repaid needs a reason', !r.ok && !qrow(qN).repay_way, said(r));
const sP = staff('Pinky'), qP = spotBought(sP, 'Valve 23F', 500); storeAll(store, qP); ok(api('quick.account', { id: qP }, acct), 'acc pinky');
r = api('quick.repay', { ids: [qP], way: 'none', reason: 'No' }, acct);
check('fix 3: not repaid is refused for a purchase not turned down', !r.ok && !qrow(qP).repay_way, said(r));
check('fix 3: quick.get offers Do not repay only on the turned-down one', ok(api('quick.get', { id: qN }, acct), 'g').can.noRepay === true && ok(api('quick.get', { id: qP }, acct), 'g').can.noRepay === false);
r = api('quick.repay', { ids: [qN], way: 'none', reason: 'Bought against instructions' }, acct);
const jN = jOf('purchase.quick_purchase.repaid', qN);
check('fix 3: not repaid: Dr owed ₹1,180 / Cr expense ₹1,000, CGST ₹90, SGST ₹90', r.ok && amt(jN, owedL, 'debit') === 1180 && amt(jN, purL, 'credit') === 1000 && amt(jN, cgL, 'credit') === 90 && amt(jN, sgL, 'credit') === 90, [said(r), jls(jN).map(x => [x.ledger_id === owedL ? 'owed' : x.ledger_id, x.debit, x.credit])]);
const owedOf = qid => { const q = qrow(qid); return Ledger.r2(Store.find('fin.journal_line', x => x.ledger_id === owedL && [q.journal_entry_id, q.repay_journal_id].indexOf(x.journal_entry_id) >= 0).reduce((a, x) => a + dtNum_(x.credit) - dtNum_(x.debit), 0)); };
check('fix 3: nothing is owed to the buyer any more', owedOf(qN) === 0, owedOf(qN));
check('fix 3: repay way none, when and why kept; still accounted until reviewed', qrow(qN).repay_way === 'none' && !!qrow(qN).repaid_at && /against instructions/.test(qrow(qN).repay_reason) && qrow(qN).status === 'accounted' && qrow(qN).repay_journal_id === jN.id, qrow(qN));
check('fix 3: the buyer is told it will not be repaid', notes(id(sT), qrow(qN).qp_no).some(n => /not be repaid/.test(n.body)));
check('fix 3: repaying after that is refused', !api('quick.repay', { ids: [qN], way: 'bank', bankAccountId: Store.find('mdm.bank_account', b => b.company_id === co)[0].id, reason: 'x' }, acct).ok);
const inw = dtGstInward_(accU, dtGstCtx_(accU, {})).filter(x => x.id === jN.id)[0];
check('fix 3: the input GST taken back shows in the input list as a note against the shop\'s bill', !!inw && inw.kind === 'credit_note' && inw.tax === -180 && inw.party === 'Sree Hardware', inw && [inw.kind, inw.tax, inw.party]);
const rvw = dtQuickReviewers_(accU, qrow(qN));
const reviewer = [pur, H.owner, H.T.gm, boss, boss2].find(t => rvw.indexOf(id(t)) >= 0);
ok(api('quick.review', { id: qN, note: 'Keep a spare battery' }, reviewer), 'review');
check('fix 3: closed once reviewed', qrow(qN).status === 'closed', qrow(qN).status);

// ================================================================ 4. Help: the asset tick refuses a spot purchase
const tq = HELP_TOPICS.filter(x => x.id === 'quick_buy')[0];
const eq = tq.ifs.filter(x => x[0] === 'Equipment kept for years')[0];
check('fix 4: Help says ticking the asset box refuses a spot purchase', !!eq && /refus/i.test(eq[1]) && /purchase order/.test(eq[1]) && !/the store then records it/.test(eq[1]), eq && eq[1]);
const fs = require('fs'), path = require('path'), src = f => fs.readFileSync(path.join(__dirname, '../../src', f), 'utf8');
check('fix 4: the form shows a hint beside the tick', /qb\.asset_hint/.test(src('Index.html')));
['hi', 'ml'].forEach(L => { const tr = dtHelpTr_(L).topics.quick_buy; check('Help ' + L + ': steps and what-ifs match the English by count', tr && tr.steps.length === tq.steps.length && tr.ifs.length === tq.ifs.length, tr && [tr.steps.length, tq.steps.length, tr.ifs.length, tq.ifs.length]); });

// ================================================================ 5. A wrong bill sent back to the buyer
const sS = staff('Sini'), qS = spotBought(sS, 'Ladder 6 ft', 2000);
const t0 = qrow(qS).bill_entered_at;
check('fix 5: the buyer cannot send it back', !api('quick.sendBack', { id: qS, reason: 'x' }, sS).ok);
r = api('quick.sendBack', { id: qS, reason: '' }, store);
check('fix 5: a reason is needed', !r.ok && qrow(qS).status === 'bought', said(r));
r = api('quick.sendBack', { id: qS, reason: 'Rate on the bill is ₹1,800' }, store);
check('fix 5: the store sends it back: approved again, the bill kept to edit', r.ok && qrow(qS).status === 'approved' && qrow(qS).bill_no === 'B-' + qS.slice(0, 4) && /1,800/.test(qrow(qS).sent_back_reason) && qrow(qS).sent_back_by === id(store), [said(r), qrow(qS).status]);
check('fix 5: the buyer and the approver are told', notes(id(sS), qrow(qS).qp_no).some(n => /sent back/i.test(n.body)) && notes(id(exec3), qrow(qS).qp_no).some(n => /sent back/i.test(n.body)));
check('fix 5: logged with the reason', Store.find('wf.audit_log', a => a.record_id === qS && /1,800/.test(a.reason || '')).length > 0);
const gS = ok(api('quick.get', { id: qS }, sS), 'get sent back');
check('fix 5: the buyer may enter the bill again; the old bill comes with it', gS.can.bill === true && gS.q.bill_no === qrow(qS).bill_no && gS.q.sent_back_reason !== '' && gS.lines[0].rate === 2000, [gS.can, gS.q.sent_back_reason]);
check('fix 5: a sent-back purchase cannot be withdrawn', !api('quick.withdraw', { id: qS, reason: 'never mind' }, sS).ok && qrow(qS).status === 'approved');
r = bill(sS, qS, { amount: 1800, lines: lineOf(qS).map(l => ({ id: l.id, rate: 1800 })) });
check('fix 5: the corrected bill is taken; the first bill time kept', r.ok && qrow(qS).status === 'bought' && dtNum_(qrow(qS).amount) === 1800 && new Date(qrow(qS).bill_entered_at).getTime() === new Date(t0).getTime(), said(r));
storeAll(store, qS);
ok(api('quick.account', { id: qS }, acct), 'acc ladder');
check('fix 5: Accounts record the corrected figures', amt(jOf('purchase.quick_purchase', qS), owedL, 'credit') === 1800 && amt(jOf('purchase.quick_purchase', qS), purL, 'debit') === 1800);
r = api('quick.sendBack', { id: qS, reason: 'Too late' }, acct);
check('fix 5: refused once Accounts recorded it', !r.ok && qrow(qS).status === 'accounted', said(r));
// Accounts send back a stored one: the store entry is undone, the employee asset row it made goes
const anu = H.T.anu, qA = spotBought(anu, 'Torch 23F', 700, H.T.sm);
ok(api('quick.store', { id: qA, gateRef: 'G-1', lines: lineOf(qA).map(l => ({ id: l.id, outcome: 'asset', holderId: id(anu) })) }, store), 'store asset');
const asset1 = lineOf(qA)[0].asset_issue_id;
r = api('quick.sendBack', { id: qA, reason: 'Wrong shop' }, store2);
check('fix 5: the store cannot send back what it has recorded', !r.ok && qrow(qA).status === 'stored', said(r));
r = api('quick.sendBack', { id: qA, reason: 'Wrong shop name' }, acct);
check('fix 5: Accounts send back a stored one: the store entry is undone', r.ok && qrow(qA).status === 'approved' && !qrow(qA).stored_by && !qrow(qA).gate_ref && !lineOf(qA)[0].outcome && !lineOf(qA)[0].asset_issue_id, [said(r), qrow(qA).status]);
check('fix 5: and the employee asset row it made is gone', !Store.get('hr.asset_issue', asset1) || !!Store.get('hr.asset_issue', asset1).deleted_at);
ok(bill(anu, qA, { shopName: 'Sree Hardwares' }), 'rebill torch');
ok(api('quick.store', { id: qA, lines: lineOf(qA).map(l => ({ id: l.id, outcome: 'asset', holderId: id(anu) })) }, store), 'store asset 2');
const asset2 = lineOf(qA)[0].asset_issue_id;
Tx.run('t', sys, tx => tx.update('hr.asset_issue', asset2, { status: 'returned', return_status: 'returned', returned_on: dtDay_() }));
r = api('quick.sendBack', { id: qA, reason: 'Wrong again' }, acct);
check('fix 5: refused when the employee asset it made has moved on', !r.ok && qrow(qA).status === 'stored', said(r));
// lateness is the first bill's
const sL = staff('Lali'), qL = ok(api('quick.save', emg(exec3, free('Fan belt 23F', 400)), sL), 'lali').id;
ago(qL, 2); ok(bill(sL, qL), 'on time');
ok(api('quick.sendBack', { id: qL, reason: 'Photo missing' }, store), 'send back lali');
check('fix 5: an emergency goes back to asked', qrow(qL).status === 'asked');
ago(qL, 30);
r = bill(sL, qL);
check('fix 5: corrected 30 hours after raising, still not late (the first bill was on time)', r.ok && !dtBool_(qrow(qL).late) && !dtBool_(qrow(qL).blocked), [said(r), qrow(qL).late]);
check('fix 5: the bill reminder skips a sent-back bill', (() => { Tx.run('t', sys, tx => tx.update('purchase.quick_purchase', qL, { status: 'asked' })); const n = dtQuickNightly_(Auth.user(acct), false).reminded; Tx.run('t', sys, tx => tx.update('purchase.quick_purchase', qL, { status: 'bought' })); return n === 0; })());

// ================================================================ R. Nothing taken back after Do not repay (re-review)
const coves = ok(api('items.save', { name: 'Gloves 23F', hsn_sac: '6116', base_uom: 'NOS', rate: 50, tax_code_id: g18 }, dt), 'gloves 23f').item;
const sR = staff('Rani'), qR = ok(api('quick.save', emg(exec3, [{ description: 'Gloves', uom: 'NOS', qty: 4, estRate: 50 }, { description: 'Drill 23F', uom: 'NOS', qty: 1, estRate: 2000 }]), sR), 'rani').id;
ok(bill(sR, qR), 'bill rani');
decideAs(exec3, qR, 'reject', 'Not needed');
const LR = lineOf(qR);
ok(api('quick.store', { id: qR, lines: [{ id: LR[0].id, itemId: coves.id, outcome: 'issued', holderId: id(sR) }, { id: LR[1].id, outcome: 'asset', holderId: id(H.T.anu) }] }, store), 'store rani');
ok(api('quick.account', { id: qR }, acct), 'acc rani');
ok(api('quick.repay', { ids: [qR], way: 'none', reason: 'Bought against instructions' }, acct), 'no repay rani');
const locR = dtDefaultLoc_(sys), jCount = () => Store.find('fin.journal_entry', j => j.source_table === 'purchase.quick_purchase_line').length, stockR = () => Store.find('purchase.stock_balance', b => b.item_id === coves.id).reduce((a, b) => a + dtNum_(b.on_hand), 0);
const j0 = jCount(), s0 = stockR();
check('R: quick.get offers no Take back once not repaid', ok(api('quick.get', { id: qR }, store), 'g rani').can.takeBack === false);
r = api('quick.takeBack', { lineId: LR[0].id, locId: locR }, store);
check('R: take-back after Do not repay is refused; books and stock unchanged', !r.ok && /not repaid/i.test(said(r)) && jCount() === j0 && stockR() === s0 && !lineOf(qR)[0].taken_back_at, [said(r), jCount() - j0, stockR() - s0]);
const aR = Store.get('hr.asset_issue', lineOf(qR)[1].asset_issue_id);
check('R: the asset of a not-repaid purchase is no company cost', !!aR && dtNum_(aR.unit_cost) === 0, aR && [aR.charge_kind, aR.unit_cost]);
check('R: the screen has the not-taken-back caption', /qb\.no_take_back/.test(src('Index.html')));
// sending back a stored purchase clears an open exit-clearance row for the asset it made
const qC = spotBought(anu, 'Lamp 23F', 600, H.T.sm);
ok(api('quick.store', { id: qC, lines: lineOf(qC).map(l => ({ id: l.id, outcome: 'asset', holderId: id(anu) })) }, store), 'store lamp');
const aC = lineOf(qC)[0].asset_issue_id, clr = Utilities.getUuid(), sepC = Utilities.getUuid();
Store.apply('hr.separation', [{ id: sepC, company_id: co, employee_id: Store.get('hr.asset_issue', aC).employee_id, status: 'approved', version: 1, created_at: new Date() }], []); Store.forget('hr.separation');   // a separation in progress, written straight in (the test needs only the row)
Store.apply('hr.exit_clearance', [Object.assign({}, { id: clr, company_id: co, separation_id: sepC, employee_id: Store.get('hr.asset_issue', aC).employee_id, department_code: 'D6', source: 'asset', source_table: 'hr.asset_issue', source_id: aC, item: 'Lamp', status: 'open', version: 1, created_at: new Date() })], []); Store.forget('hr.exit_clearance'); Store._memo = {};
r = api('quick.sendBack', { id: qC, reason: 'Wrong shop' }, acct);
check('R: sending back a stored purchase clears the open clearance row of its asset', r.ok && Store.get('hr.exit_clearance', clr).status === 'cleared' && /sent back/i.test(Store.get('hr.exit_clearance', clr).note), [said(r), Store.get('hr.exit_clearance', clr)]);

// ================================================================ M1. Withdraw and edit look again inside the lock
const sM = staff('Mini'), qM = ok(api('quick.save', spot(exec3, free('Padlock 23F', 300)), sM), 'mini').id;
const realRun = Tx.run;
Tx.run = function (name) { if (name === 'quick_save') { Tx.run = realRun; decideAs(exec3, qM, 'approve'); } return realRun.apply(this, arguments); };
r = api('quick.save', Object.assign({ id: qM }, spot(exec3, free('Padlock 23F', 350))), sM);
Tx.run = realRun;
check('M1: an edit racing the approval is refused; the purchase stays approved', !r.ok && qrow(qM).status === 'approved' && qrow(qM).decision === 'approved', [said(r), qrow(qM).status, qrow(qM).decision]);
const sW = staff('Wini'), qW = ok(api('quick.save', emg(exec3, free('Jack 23F', 900)), sW), 'wini').id;
Tx.run = function (name) { if (name === 'quick_withdraw') { Tx.run = realRun; ok(bill(sW, qW), 'bill in the race'); } return realRun.apply(this, arguments); };
r = api('quick.withdraw', { id: qW, reason: 'not needed' }, sW);
Tx.run = realRun;
check('M1: a withdraw racing the bill is refused; the purchase stays bought', !r.ok && qrow(qW).status === 'bought', [said(r), qrow(qW).status]);

// ================================================================ M3. A failure on the second photo bins the first
const quickFiles = () => { const root = dtDocsRoot_(), it = root.getFoldersByName('quick purchases'); if (!it.hasNext()) return 0; const months = it.next().getFolders(); let n = 0; while (months.hasNext()) { const fi = months.next().getFiles(); while (fi.hasNext()) { fi.next(); n++; } } return n; };
const pdf = nm => ({ dataUrl: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 ' + nm).toString('base64'), name: nm + '.pdf' });
const sF = staff('Femi'), qF = ok(api('quick.save', spot(exec3, free('Door closer 23F', 900)), sF), 'femi').id; decideAs(exec3, qF, 'approve');
const before = quickFiles(), realFolder = dtQuickFolder_;
let made = 0;
dtQuickFolder_ = function (d) { const f = realFolder(d); return { createFile: b => { if (++made === 2) throw new Error('Drive is full'); return f.createFile(b); } }; };
r = bill(sF, qF, { files: [pdf('one'), pdf('two')] });
dtQuickFolder_ = realFolder;
check('M3: the second photo failing refuses the bill and bins the first', !r.ok && quickFiles() === before && qrow(qF).status === 'approved', [said(r), before, quickFiles()]);

// ================================================================ M4. GST split by the purchase's own branch
const kaBranch = Tx.run('t', sys, tx => tx.insert('mdm.branch', { name: 'Bengaluru 23F', branch_type: 'branch', state_code: '29', country_code: 'IN', address_line1: 'MG Road', city: 'Bengaluru', pin_code: '560001', opened_on: dtDay_() }));
const kaId = (kaBranch && kaBranch.id) || Store.find('mdm.branch', b => b.name === 'Bengaluru 23F')[0].id;
const sK = staff('Kavya'), qK = ok(api('quick.save', spot(exec3, free('Wire 23F', 1180)), sK), 'kavya').id; decideAs(exec3, qK, 'approve');
Tx.run('t', sys, tx => tx.update('purchase.quick_purchase', qK, { branch_id: kaId }));
ok(bill(sK, qK, { shopGstin: gOurs, taxInvoice: true, amount: 1180, gstAmount: 180, lines: lineOf(qK).map(l => ({ id: l.id, rate: 1000, gst_rate: 18 })) }), 'bill ka');
storeAll(store, qK); ok(api('quick.account', { id: qK }, acct), 'acc ka');
const jK = jOf('purchase.quick_purchase', qK), igL = S('ledger.igst_input');
check('M4: a shop in Kerala on a Karnataka branch\'s purchase is IGST ₹180, not CGST and SGST', amt(jK, igL, 'debit') === 180 && amt(jK, cgL, 'debit') === 0, jls(jK).map(x => [x.ledger_id, x.debit, x.credit]));

// ================================================================ M5. Who may hold goods
const sH = staff('Hema'), qH = spotBought(sH, 'Spanner 23F', 300);
const dtId = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0].id;
r = api('quick.store', { id: qH, lines: lineOf(qH).map(l => ({ id: l.id, outcome: 'issued', holderId: dtId })) }, store);
check('M5: the DigiTrans account cannot hold goods', !r.ok && qrow(qH).status === 'bought', said(r));
const far = addUser(dt, 'Far Away', 'far23f@demo.in', ['STAFF']), farId = id(far);
const coB = ok(api('companies.add', { legal_name: 'Far Traders LLP', constitution: 'llp', pan: 'AAKFF1234L', state_code: '32', city: 'Kochi' }, dt), 'company B').id;
Store.find('mdm.user_role', x => x.user_id === farId).forEach(x => Tx.run('t', sys, tx => tx.update('mdm.user_role', x.id, { company_id: coB })));
check('M5: Far works in the other company only', Auth.companies(Store.get('mdm.user', farId)).map(c => c.id).join() === coB);
r = api('quick.store', { id: qH, lines: lineOf(qH).map(l => ({ id: l.id, outcome: 'issued', holderId: farId })) }, store);
check('M5: someone of another company cannot hold goods', !r.ok && qrow(qH).status === 'bought', said(r));
r = api('quick.store', { id: qH, lines: lineOf(qH).map(l => ({ id: l.id, outcome: 'issued', holderId: id(sH) })) }, store);
check('M5: the buyer holds them', r.ok, said(r));

// ================================================================ M6 and 6: Help on the jobs; the scenario clock
const nb = tq.ifs.filter(x => x[0] === 'No bill 20 hours on')[0];
check('M6: Help says every 15 minutes for the bill reminder only; reviews and shops at night', !!nb && /every 15 minutes/i.test(nb[1]) && /each night/i.test(nb[1]) && !/Each night and every 15 minutes/.test(nb[1]), nb && nb[1]);
check('6: the scenario clock takes {hours: 0}', /p\.hours !== undefined/.test(fs.readFileSync(path.join(__dirname, '../scenarios/run.js'), 'utf8')));
check('6: the quick_buy tile has one comment', (src('Api.gs').split('\n').filter(l => /a: 'quick_buy'/.test(l))[0] || '').split('//').length === 2);
done();
