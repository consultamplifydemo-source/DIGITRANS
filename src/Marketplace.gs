/**
 * Drop 21.15: marketplace settlement (module MKP). A marketplace's settlement file (order reference, sale, commission and fees,
 * TCS, TDS, payout) is read by the page and matched to our bills by the order reference (the bill's order carries it in its PO
 * number, or the bill number itself); what does not match is listed. Posting: one receipt from the marketplace customer for the sale
 * less TDS (TDS kept back, as on Collect), set off against the matched bills; and a draft payment voucher taking the fees (to
 * `ledger.marketplace_fees`) and TCS (to `ledger.tcs_collected`) back out of the bank, so the bank shows the payout.
 */
var MARKET_ACTIONS = {
  'mkp.home': { p: 'ops.mkp_settlement.view', fn: function (p, u) { return apiMkpHome_(p, u); } },
  'mkp.check': { p: 'ops.mkp_settlement.create', fn: function (p, u) { return apiMkpCheck_(p, u); } },
  'mkp.post': { p: 'ops.mkp_settlement.create', fn: function (p, u) { return apiMkpPost_(p, u); } }
};
dtIndRegister_(MARKET_ACTIONS);
function dtMkpOn_(user) { dtIndOn_(user, 'MKP', 'ops.mkp_settlement'); }
function dtMkpList_(v) { if (typeof v === 'string') { try { v = JSON.parse(v || '[]'); } catch (e) { v = []; } } return v || []; }
function apiMkpHome_(p, user) {
  dtMkpOn_(user);
  return { settlements: Store.find('ops.mkp_settlement', function (x) { return x.company_id === user.companyId; }).sort(function (a, b) { return dtDay_(b.settle_on) - dtDay_(a.settle_on); }).map(function (x) { var ls = dtMkpList_(x.lines); return { id: x.id, no: x.settle_no, marketplace: x.marketplace, on: dtYmd_(x.settle_on), sale: dtNum_(x.sale), fees: dtNum_(x.fees), tcs: dtNum_(x.tcs), tds: dtNum_(x.tds), payout: dtNum_(x.payout), lines: ls.length, receiptNo: x.receipt_id ? (Store.get('fin.receipt', x.receipt_id) || {}).receipt_no || '' : '', voucherNo: x.voucher_id ? (Store.get('fin.voucher', x.voucher_id) || {}).voucher_no || '' : '' }; }),
    customers: dtIndCustomers_(user), banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash'; }).map(function (b) { return { id: b.id, name: (Store.get('mdm.ledger', b.ledger_id) || {}).name || b.bank_name || '' }; }), can: { post: user.can('ops.mkp_settlement.create') } };
}
/** Our open bill for an order reference: the bill number, or a bill whose order's PO number holds the reference. */
function dtMkpBill_(user, partyId, ref) {
  var r = String(ref || '').trim().toLowerCase(); if (!r) return null;
  var bills = Store.find('sales.invoice', function (i) { return i.company_id === user.companyId && i.customer_party_id === partyId && i.status === 'issued'; });
  return bills.filter(function (i) { return String(i.invoice_no || '').toLowerCase() === r; })[0] || bills.filter(function (i) { var so = i.sales_order_id ? Store.get('sales.sales_order', i.sales_order_id) : null, po = so ? String(so.customer_po_no || '').toLowerCase() : ''; return po && (po === r || po.split(/\s+/).indexOf(r) >= 0 || po.slice(-r.length - 1) === ' ' + r); })[0] || null;
}
function dtMkpOpen_(inv) { var oi = Store.find('fin.open_item', function (o) { return o.document_no === inv.invoice_no && o.side === 'receivable'; })[0]; return oi ? dtNum_(oi.balance != null && oi.balance !== '' ? oi.balance : oi.amount) : 0; }
/** mkp.check {partyId, rows: [{ref, sale, fees, tcs, tds, payout}]}: each row matched to a bill, with what is wrong; and the totals. */
function apiMkpCheck_(p, user) {
  dtMkpOn_(user); if (!dtCustomerByParty_(p.partyId)) throw new DtError('invalid', 'invalid', [{ field: 'partyId', message: 'Pick the customer the marketplace bills are made to' }]);
  var seen = {}, lines = (p.rows || []).filter(function (r) { return String(r.ref || '').trim(); }).map(function (r) {
    var x = { ref: String(r.ref).trim(), sale: Ledger.r2(dtPrNo_(r.sale) || 0), fees: Ledger.r2(Math.abs(dtPrNo_(r.fees) || 0)), tcs: Ledger.r2(Math.abs(dtPrNo_(r.tcs) || 0)), tds: Ledger.r2(Math.abs(dtPrNo_(r.tds) || 0)), payout: Ledger.r2(dtPrNo_(r.payout) || 0) }, inv = dtMkpBill_(user, p.partyId, x.ref);
    x.problem = !inv ? 'no bill' : seen[inv.id] ? 'twice in the file' : Store.find('ops.mkp_settlement', function (s) { return s.company_id === user.companyId && dtMkpList_(s.lines).some(function (l) { return l.invoiceId === inv.id; }); }).length ? 'settled before' : Math.abs(Ledger.r2(x.sale - x.fees - x.tcs - x.tds) - x.payout) > 0.01 ? 'sale less fees, TCS and TDS is not the payout' : Math.abs(dtNum_(inv.grand_total) - x.sale) > 1 ? 'the bill is ' + dtNum_(inv.grand_total) : '';
    if (inv) { seen[inv.id] = 1; x.invoiceId = inv.id; x.invoiceNo = inv.invoice_no; x.due = dtMkpOpen_(inv); } return x;
  });
  var ok = lines.filter(function (l) { return !l.problem; }), sum = function (k) { return Ledger.r2(ok.reduce(function (s, l) { return s + l[k]; }, 0)); };
  return { lines: lines, matched: ok.length, unmatched: lines.length - ok.length, sale: sum('sale'), fees: sum('fees'), tcs: sum('tcs'), tds: sum('tds'), payout: sum('payout') };
}
/** mkp.post {marketplace, partyId, rows, on, bankAccountId, ref}: the matched lines settled: receipt and draft payment voucher. */
function apiMkpPost_(p, user) {
  var c = apiMkpCheck_(p, user); if (!c.matched) throw new DtError('invalid', 'Nothing matches our bills');
  if (!String(p.marketplace || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'marketplace', message: 'Name the marketplace' }]);
  var bank = Store.get('mdm.bank_account', p.bankAccountId); if (!bank || bank.company_id !== user.companyId) throw new DtError('invalid', 'invalid', [{ field: 'bankAccountId', message: 'Pick the bank it came into' }]);
  var ok = c.lines.filter(function (l) { return !l.problem; });
  var rc = apiReceiptCreate_({ partyId: p.partyId, amount: Ledger.r2(c.sale - c.tds), tds: c.tds, mode: 'neft_rtgs', instrument_no: String(p.ref || p.marketplace).trim().slice(0, 40), bank_account_id: bank.id, receipt_date: p.on || undefined, billIds: ok.map(function (l) { return Store.find('fin.open_item', function (o) { return o.document_no === l.invoiceNo && o.side === 'receivable'; }).map(function (o) { return o.id; })[0]; }).filter(Boolean) }, user);
  var vlines = []; if (c.fees > 0) vlines.push({ ledger_id: Ledger.setting(user, 'ledger.marketplace_fees'), amount: c.fees }); if (c.tcs > 0) vlines.push({ ledger_id: Ledger.setting(user, 'ledger.tcs_collected'), amount: c.tcs });
  var vid = '';
  if (vlines.length) { var vo = apiVoucherSave_({ kind: 'payment', voucher_date: p.on || dtYmd_(dtDay_()), narration: p.marketplace + ' settlement ' + (p.ref || '') + ': fees and TCS kept back', bank_account_id: bank.id, lines: vlines }, user); vid = (vo && (vo.voucher || vo).id) || ''; }
  var id; Tx.run('mkp_settlement', user, function (tx) { id = tx.insert('ops.mkp_settlement', { settle_no: Numbers.next(tx, user, 'settlement'), marketplace: String(p.marketplace).trim(), customer_party_id: p.partyId, settle_on: p.on ? dtDateIn_(p.on) : dtDay_(), bank_account_id: bank.id, payout_ref: String(p.ref || '').trim(), sale: c.sale, fees: c.fees, tcs: c.tcs, tds: c.tds, payout: c.payout, lines: ok.map(function (l) { return { ref: l.ref, sale: l.sale, fees: l.fees, tcs: l.tcs, tds: l.tds, payout: l.payout, invoiceId: l.invoiceId, invoiceNo: l.invoiceNo }; }), receipt_id: rc.id, voucher_id: vid, status: 'posted' }).id; });
  return Object.assign(apiMkpHome_({}, user), { posted: { id: id, receiptNo: rc.no, voucherId: vid, left: c.lines.filter(function (l) { return l.problem; }) } });
}
