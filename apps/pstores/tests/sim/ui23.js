// Drop 23 on screen, phone width: spot and emergency purchases. Anu (storekeeper, Malayalam) raises an emergency at night and enters
// the bill with a photo; Suma (store manager, Hindi) confirms it and approves Babu's spot request before its bill; Babu enters his
// spot bill; Suma records Anu's purchase in the store; Biju (Accounts) records the bill and repays Anu with the salary.
// Each screen must fit a phone.
require('./lib.js');
const fs = require('fs'), path = require('path');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
const { signInAs } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dictionary.json'), 'utf8'));
const cap = {}; dict.ui_text.slice(1).forEach(r => { cap[r[0]] = { en: r[1], hi: r[2], ml: r[3] }; });
dict.ui_action.slice(1).forEach(r => { cap['tile.' + r[0]] = { en: r[3], hi: r[4], ml: r[5] }; });
const say = (key, lang) => (cap[key] || {})[lang] || '';
(async () => {
  const H = hr20('231'), dt = H.dt;
  const id = t => Auth.user(t).id;
  const anu = id(H.T.anu), suma = id(H.T.sm);
  const u = ok(api('users.save', { name: 'Biju Accounts', login: 'biju231@demo.in', roles: ['ACCOUNTANT'] }, dt), 'acct');
  const acct = signInAs('biju231@demo.in', u.tempPin, '583231');
  ok(api('user.language', { lang: 'ml' }, H.T.anu), 'ml'); ok(api('user.language', { lang: 'hi' }, H.T.sm), 'hi');
  // Babu asks for a spot purchase (to be approved on screen before its bill)
  const spot = ok(api('quick.save', { kind: 'spot', approverId: suma, purposeKind: 'repair', assetNote: 'Site generator', reason: 'Door hinge broke', lines: [{ description: 'Door hinge', uom: 'NOS', qty: 2, estRate: 150 }] }, H.T.babu), 'spot');

  const k = await uikit('23');
  const { p, wait, expect } = k;
  p.on('dialog', d => d.accept('Bank transfer next week'));
  // Purchase & Stores port: messages stay until tapped (Drop 17.8), so they are tapped away before each click, as a person would;
  // an item list behind its Find box (Drop 24.3) is visually hidden, so a pick goes to the list itself, as ifPick does.
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  const sel0 = p.selectOption.bind(p); p.selectOption = (sel, v, o) => sel0(sel, v, Object.assign({ force: true }, o));
  // ---- 1. Anu raises an emergency (Malayalam)
  await k.signIn(H.L.anu, H.PIN.anu); await k.go('home');
  let t = await k.text();
  const tile = await p.evaluate(() => (S.me.tiles || []).some(x => x.a === 'quick_buy') ? I('quick_buy').caption : '');
  expect('the Spot or emergency buy tile is there, in Malayalam', !!say('tile.quick_buy', 'ml') && tile === say('tile.quick_buy', 'ml'), tile);
  await k.go('quickBuy');
  expect('the quick purchases page fits a phone', await k.fits()); await k.shot('1-page');
  await p.click('#qb_emg'); await wait(1500);
  t = await k.text();
  expect('the emergency form says the bill is due within 24 hours (Malayalam)', t.includes('24'), t.slice(0, 300));
  await p.selectOption('#qn_appr', suma);
  expect('no asset field until the purpose is Repair', !(await p.$('#qn_anote')) && !(await p.$('#qn_asset')));
  await p.selectOption('#qn_kind', 'repair'); await wait(300);
  await p.fill('#qn_reason', 'Delivery van tyre burst at night');
  expect('Repair asks which asset (fixed assets off: a text box), the reason kept, no fuel note', !!(await p.$('#qn_anote')) && !(await p.$('#qn_vehicle')) && (await p.inputValue('#qn_reason')) === 'Delivery van tyre burst at night' && !(await k.text()).includes('EV'));
  await p.fill('#qn_anote', 'Delivery van KL07AB1234');
  await p.fill('#qn_d0', 'Tyre tube'); await p.fill('#qn_q0', '1'); await p.fill('#qn_r0', '850');
  expect('the form fits a phone', await k.fits()); await k.shot('2-form');
  await p.click('#qn_send'); await wait(2000);
  const q1 = Store.find('purchase.quick_purchase', r => r.buyer_user_id === anu && r.kind === 'emergency')[0];
  expect('the emergency is saved and asked of Suma', !!q1 && q1.approver_user_id === suma && q1.status === 'asked', q1 && q1.status);
  expect('the asset is kept on the purchase', !!q1 && q1.asset_note === 'Delivery van KL07AB1234' && !q1.asset_id, q1 && q1.asset_note);
  t = await k.text();
  expect('the purchase opens with the bill card', !!(await p.$('#qb_save')) && t.includes(q1.qp_no), t.slice(0, 300));
  await p.fill('#qb_no', 'TS-778'); await p.fill('#qb_shop', 'Joy Tyres'); await p.fill('#qb_phone', '9847012345');
  await p.fill('#qb_r0', '850'); await p.selectOption('#qb_g0', '0'); await p.fill('#qb_gst', '0'); await p.fill('#qb_amt', '850');
  await p.setInputFiles('#qb_photo', { name: 'bill.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('jpegbill') }); await wait(600);
  expect('the bill card fits a phone', await k.fits()); await k.shot('3-bill');
  await p.click('#qb_save'); await wait(2000);
  const q1b = Store.get('purchase.quick_purchase', q1.id);
  expect('the bill is saved with its photo: bought', q1b.status === 'bought' && q1b.bill_no === 'TS-778' && String(q1b.bill_files || '').length > 2, [q1b.status, q1b.bill_no]);
  t = await k.text();
  expect('the view shows the bill file', t.includes('bill.jpg'), t.slice(0, 500));
  expect('the view fits a phone', await k.fits()); await k.shot('4-bought');

  // ---- 2. Suma (Hindi): Approvals shows both; a quick purchase has no Send back; approve the spot; confirm the emergency
  await k.signIn(H.L.sm, H.PIN.sm);
  await k.go('approvals', 2000);
  t = await k.text();
  expect('Approvals lists the spot and the emergency', t.includes(q1.qp_no) || t.includes('Door hinge'), t.slice(0, 400));
  expect('the emergency shows Confirm (Hindi)', !!say('qb.confirm', 'hi') && t.includes(say('qb.confirm', 'hi')), say('qb.confirm', 'hi'));
  expect('no Send back on quick purchases', !!say('action.send_back', 'hi') && !t.includes(say('action.send_back', 'hi')), t.slice(0, 600));
  const EN = ['Emergency: bought without waiting', 'Spot: buys after your approval', 'Entered by', 'Spot or emergency purchase', 'Emergency purchase', 'Spot purchase', 'Repair'];
  expect('the approval cards carry no English captions on the Hindi screen', EN.every(w => !t.includes(w)), EN.filter(w => t.includes(w)));
  expect('the cards say emergency and spot in Hindi', !!say('qb.ap_emergency', 'hi') && t.includes(say('qb.ap_emergency', 'hi')) && t.includes(say('qb.ap_spot', 'hi')) && t.includes(say('qb.emergency', 'hi')));
  expect('Approvals fits a phone', await k.fits()); await k.shot('5-approvals');
  const iSpot = await p.evaluate(sid => S.appr.findIndex(a => a.order && a.order.id === sid), spot.id);
  await p.evaluate(i => decide(i, 'approve'), iSpot); await wait(1500);
  expect('the spot is approved before its bill', Store.get('purchase.quick_purchase', spot.id).status === 'approved', Store.get('purchase.quick_purchase', spot.id).status);
  await p.evaluate(x => qbOpen(x), q1.id); await wait(1500);
  expect('the emergency view offers Confirm and Turn down', !!(await p.$('#qd_yes')) && !!(await p.$('#qd_no')));
  expect('the decision view fits a phone', await k.fits()); await k.shot('6-confirm');
  await p.click('#qd_yes'); await wait(1500);
  expect('the emergency is confirmed', Store.get('purchase.quick_purchase', q1.id).decision === 'approved', Store.get('purchase.quick_purchase', q1.id).decision);

  // ---- 3. Babu: the spot bill (approved before it), then Anu's purchase recorded in the store
  await k.signIn(H.L.babu, H.PIN.babu);
  await p.evaluate(x => qbOpen(x), spot.id); await wait(1500);
  expect('the approved spot asks for its bill', !!(await p.$('#qb_save')));
  await p.fill('#qb_no', 'HW-12'); await p.fill('#qb_shop', 'Sree Hardware'); await p.fill('#qb_r0', '150'); await p.selectOption('#qb_g0', '0'); await p.fill('#qb_amt', '300');
  await p.setInputFiles('#qb_photo', { name: 'hinge.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('jpeghinge') }); await wait(600);
  await p.click('#qb_save'); await wait(2000);
  expect('the spot bill is saved: bought', Store.get('purchase.quick_purchase', spot.id).status === 'bought', Store.get('purchase.quick_purchase', spot.id).status);
  // final review: Suma (the store) sends the spot's bill back (the dialog answer above is the reason); Babu finds the form filled as before and saves it again
  await k.signIn(H.L.sm, H.PIN.sm);
  await p.evaluate(x => qbOpen(x), spot.id); await wait(1500);
  expect('the store sees Send back to correct the bill', !!(await p.$('#qb_back')));
  await p.click('#qb_back'); await wait(2000);
  expect('the spot goes back to the buyer', Store.get('purchase.quick_purchase', spot.id).status === 'approved' && Store.get('purchase.quick_purchase', spot.id).sent_back_reason === 'Bank transfer next week', Store.get('purchase.quick_purchase', spot.id).status);
  await k.signIn(H.L.babu, H.PIN.babu);
  await p.evaluate(x => qbOpen(x), spot.id); await wait(1500);
  t = await k.text();
  expect('the buyer sees why it came back', t.includes('Bank transfer next week'), t.slice(0, 400));
  expect('the bill form opens filled', (await p.inputValue('#qb_no')) === 'HW-12' && (await p.inputValue('#qb_shop')) === 'Sree Hardware' && (await p.inputValue('#qb_amt')) === '300', [await p.inputValue('#qb_no'), await p.inputValue('#qb_amt')]);
  expect('the sent-back bill fits a phone', await k.fits()); await k.shot('6b-sent-back');
  await p.fill('#qb_r0', '140'); await p.fill('#qb_amt', '280');   // the save stays grey until something is corrected
  await p.click('#qb_save'); await wait(2000);
  expect('the corrected bill is saved: bought again at ₹280', Store.get('purchase.quick_purchase', spot.id).status === 'bought' && Number(Store.get('purchase.quick_purchase', spot.id).amount) === 280, [Store.get('purchase.quick_purchase', spot.id).status, Store.get('purchase.quick_purchase', spot.id).amount]);
  // Suma (the store manager) records it: Anu bought it, so another person must
  await k.signIn(H.L.sm, H.PIN.sm);
  await k.go('quickBuy');
  await p.click('#qbt_store'); await wait(1500);
  t = await k.text();
  expect('Quick purchases to record lists Anu\'s', t.includes(q1.qp_no), t.slice(0, 400));
  expect('the store list fits a phone', await k.fits()); await k.shot('7-store-list');
  await p.evaluate(x => qbOpen(x), q1.id); await wait(1500);
  await p.selectOption('#qs_o0', 'used'); await p.fill('#qs_gate', 'Night watchman book p. 12');
  expect('the store card fits a phone', await k.fits()); await k.shot('8-store');
  await p.click('#qs_save'); await wait(2000);
  expect('the store record is made', Store.get('purchase.quick_purchase', q1.id).status === 'stored', Store.get('purchase.quick_purchase', q1.id).status);

  // ---- 4. Biju (Accounts): record the bill and repay Anu with the salary
  await k.signIn('biju231@demo.in', '583231');
  await k.go('quickBuy');
  await p.click('#qbt_bills'); await wait(1500);
  t = await k.text();
  expect('Quick purchase bills lists it', t.includes(q1.qp_no), t.slice(0, 400));
  await p.evaluate(x => qbOpen(x), q1.id); await wait(1500);
  expect('Record the bill is ready without a change', !(await p.$eval('#qa_go', b => b.disabled)));
  expect('the Accounts card fits a phone', await k.fits()); await k.shot('9-account');
  await p.click('#qa_go'); await wait(2000);
  expect('the bill is in the books', Store.get('purchase.quick_purchase', q1.id).status === 'accounted', Store.get('purchase.quick_purchase', q1.id).status);
  // (Repay with salary: payroll is not in this app) Anu is repaid by bank
  expect('Repay by bank is offered, Repay with salary is not', !!(await p.$('#qr_bank')) && !(await p.$('#qr_salary')));
  await p.click('#qr_bank'); await wait(800); await p.fill('#qr_ref', 'NEFT-23'); await p.click('#qr_go'); await wait(2000);
  const q1d = Store.get('purchase.quick_purchase', q1.id);
  expect('Anu is repaid by bank', q1d.repay_way === 'bank', q1d.repay_way);
  expect('the last view fits a phone', await k.fits()); await k.shot('10-repaid');
  // Drop 23.2: the owner (L1) buys with no approver
  await k.signIn(H.loginOwner, H.pinOwner);
  await k.go('quickBuy');
  await p.click('#qb_spot'); await wait(1500);
  t = await k.text();
  expect("the owner's form has no Approver box and says why", !(await p.$('#qn_appr')) && t.includes('No approver needed'), t.slice(0, 300));
  await p.selectOption('#qn_kind', 'other'); await wait(300);
  await p.fill('#qn_reason', 'Visitors chairs'); await p.fill('#qn_d0', 'Seat cushion'); await p.fill('#qn_q0', '1'); await p.fill('#qn_r0', '1200');
  expect('the button says Save it', (await p.textContent('#qn_send')).includes('Save it'));
  expect("the owner's form fits a phone", await k.fits()); await k.shot('11-owner');
  await p.click('#qn_send'); await wait(2000);
  const qo = Store.find('purchase.quick_purchase', r => r.buyer_user_id === id(H.T.owner || H.owner) && r.kind === 'spot')[0];
  expect("the owner's spot is approved as saved", !!qo && qo.status === 'approved' && !qo.approver_user_id, qo && qo.status);
  t = await k.text();
  expect('it opens showing No approver needed, ready for the bill', t.includes('No approver needed') && !!(await p.$('#qb_save')), t.slice(0, 300));
  await k.done();
})();
