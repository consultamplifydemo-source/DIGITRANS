// Drop 21.15: marketplace payouts. Our bill for Amazon order AMZ-1 is ₹1,180. Amazon's file: AMZ-1 sale ₹1,180, fees ₹177, TCS ₹10,
// TDS ₹1, payout ₹992; AMZ-9 has no bill. Posted: a receipt of ₹1,179 with ₹1 TDS kept back settles the bill; a draft payment
// voucher takes ₹177 fees and ₹10 TCS back out of the bank, so the bank shows ₹992. AMZ-1 cannot be settled twice.
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2115'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ');
  ok(apiRaw('modules.apply', { changes: [{ code: 'MKP', on: false }] }, dt), 'off');   // Finance app: every module starts on; switched off to see it shut
  check('off until DigiTrans switches the module on', !api('mkp.home', {}, tok.acc).ok);
  ok(api('modules.apply', { changes: [{ code: 'MKP', on: true }] }, dt), 'mods');
  const amz = s.customer('Amazon buyers', '9847215151');
  // Finance app: no orders, so the file is matched by our bill number (the full system matches the order's PO number AMZ-1 too)
  const inv = s.sell(10, amz).invoice;
  check('our bill is ₹1,180', Number(inv.grand_total) === 1180, inv.grand_total);
  const rows = [{ ref: inv.invoice_no, sale: '1180', fees: '177', tcs: '10', tds: '1', payout: '992' }, { ref: 'AMZ-9', sale: '500', fees: '75', tcs: '0', tds: '0', payout: '425' }];
  const c = ok(api('mkp.check', { partyId: amz.partyId, rows }, tok.acc), 'chk');
  check('AMZ-1 matches our bill, AMZ-9 has none', c.matched === 1 && c.lines[0].invoiceNo === inv.invoice_no && c.lines[1].problem === 'no bill', c.lines);
  const bank = ok(api('mkp.home', {}, tok.acc), 'h').banks[0];
  check('sales cannot post a settlement', !api('mkp.post', { marketplace: 'Amazon', partyId: amz.partyId, rows, bankAccountId: bank.id }, tok.exec).ok);
  const h = ok(api('mkp.post', { marketplace: 'Amazon', partyId: amz.partyId, rows, bankAccountId: bank.id, ref: 'AMZ-PAY-0301' }, tok.acc), 'post');
  const rc = Store.find('fin.receipt', r => r.receipt_no === h.posted.receiptNo)[0], oi = Store.find('fin.open_item', o => o.document_no === inv.invoice_no && o.side === 'receivable')[0];
  check('a receipt of ₹1,179 with ₹1 TDS: the bill is settled', Number(rc.amount) === 1179 && Number(oi.balance) === 0, [rc.amount, oi.balance]);
  const vo = Store.get('fin.voucher', h.posted.voucherId), vl = Store.find('fin.voucher_line', l => l.voucher_id === vo.id && Number(l.debit) > 0).map(l => [Store.get('mdm.ledger', l.ledger_id).code, Number(l.debit)]).sort();
  check('a draft payment voucher: ₹10 TCS (1496) and ₹177 fees (5345)', vo.status === 'draft' && vo.kind === 'payment' && JSON.stringify(vl) === JSON.stringify([['1496', 10], ['5345', 177]]), vl);
  check('AMZ-9 is listed as left out', h.posted.left.length === 1 && h.posted.left[0].ref === 'AMZ-9');
  const again = ok(api('mkp.check', { partyId: amz.partyId, rows }, tok.acc), 'chk2');
  check('AMZ-1 cannot be settled twice', again.matched === 0 && again.lines[0].problem === 'settled before', again.lines[0]);
  const integ = dtIntegrityCheck_(Auth.user(dt)); check('integrity', !integ || !(integ.problems && integ.problems.length), integ);
  const k = await uikit('2115');
  ok(api('user.language', { lang: 'ml' }, tok.acc), 'ml');
  await k.signIn(s.login('acc'), s.pin.acc); await k.go('settlements', 1500);
  const txt = await k.text();
  check('Marketplace payouts (Malayalam): Amazon, payout ₹992', txt.includes('സെറ്റിൽമെന്റ് കൊണ്ടുവരിക') && txt.includes('Amazon') && txt.includes('992'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-payouts');
  done(); process.exit(process.exitCode || 0);
})();
