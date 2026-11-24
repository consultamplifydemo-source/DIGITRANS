/**
 * Drop 10.6 (design work/drop10/accounts-design.md): TDS on vendors deposited and returned, TDS customers keep back from us, TCS.
 * - Deductions are the journal tax lines (tds deducted_by_us, tcs collected; dtTdList_). A challan covers whole deductions of one
 *   section; Dr TDS (or TCS) payable and interest / Cr bank. Cancelled by a reversing journal while its quarter is not filed.
 * - Due by the 7th of the next month (TDS of March: 30 April). Interest is suggested per month or part, and can be changed.
 * - Quarterly: the data of Form 140 (TDS) and Form 143 (TCS) with challans and PANs, what is missing, the acknowledgement, and the
 *   certificates given (the official ones come from the tax portal; from here a printable statement).
 * - Kept back by customers: entered on the receipt (Dr TDS kept back; the bills are settled by money and TDS together), matched with
 *   the lines of our tax statement by TAN, amount and year.
 * - TCS (tcs.enabled): on goods with a TCS code, on the value with GST, not from customers with a declaration; without a PAN the
 *   higher of twice the rate and 5 %. The payment codes and TCS rates are entered or confirmed by Accounts, not fetched.
 */
var TDS_ACTIONS = {
  'tdsr.get': { p: 'fin.tds_challan.view', fn: function (p, u) { return apiTdGet_(p, u); } },
  'tdsr.challan': { p: 'fin.tds_challan.create', fn: function (p, u) { return apiTdChallan_(p, u); } },
  'tdsr.cancel': { p: 'fin.tds_challan.cancel', fn: function (p, u) { return apiTdCancel_(p, u); } },
  'tdsr.file': { p: 'fin.tds_return.create', fn: function (p, u) { return apiTdFile_(p, u); } },
  'tdsr.filed': { p: 'fin.tds_return.create', fn: function (p, u) { return apiTdFiled_(p, u); } },
  'tdsr.cert': { p: 'fin.tds_certificate.create', fn: function (p, u) { return apiTdCert_(p, u); } },
  'tdsr.code': { p: 'fin.tds_return.create', fn: function (p, u) { return apiTdCode_(p, u); } },
  'tdsr.tan': { p: 'fin.tds_return.create', fn: function (p, u) { return apiTdTan_(p, u); } },
  'tdsr.bring': { p: 'fin.tds_credit.create', fn: function (p, u) { return apiTdBring_(p, u); } },
  'tdsr.link': { p: 'fin.tds_credit.edit', fn: function (p, u) { return apiTdLink_(p, u); } },
  'tdsr.unlink': { p: 'fin.tds_credit.edit', fn: function (p, u) { return apiTdUnlink_(p, u); } },
  'tdsr.tcsItem': { p: 'mdm.item.tax.edit', fn: function (p, u) { return apiTdTcsItem_(p, u); } },
  'tdsr.tcsCust': { p: 'mdm.item.tax.edit', fn: function (p, u) { return apiTdTcsCust_(p, u); } }
};
function dtTdYear_(p, user) { var y = String(p.year || ''); if (/^\d{4}-\d{2}$/.test(y)) return y; var fy = Ledger.year(user, dtDay_()), a = Number(dtYmd_(fy.start_date).slice(0, 4)); return a + '-' + String(a + 1).slice(2); }
/** The financial year and quarter of a date. */
function dtTdQuarter_(d) { var s = dtYmd_(dtDay_(d)), y = Number(s.slice(0, 4)), m = Number(s.slice(5, 7)), a = m >= 4 ? y : y - 1; return { year: a + '-' + String(a + 1).slice(2), q: m >= 4 ? Math.floor((m - 4) / 3) + 1 : 4 }; }
function dtTdDue_(kind, d) { var s = dtYmd_(dtDay_(d)), n = dtPeriodAdd_(s.slice(0, 7), 1); return dtDay_(n + (kind === 'tds' && s.slice(5, 7) === '03' ? '-30' : '-07')); }
function dtTdPanOf_(pt) { var x = ''; try { x = pt && pt.pan ? String(dtUnseal_(pt.pan) || '') : ''; } catch (e) { x = ''; } return x || (pt && pt.gstin ? String(pt.gstin).slice(2, 12) : ''); }
/** Every deduction (tds) and collection (tcs): whose, when, on what, and the challan that covered it. */
function dtTdList_(user) {
  var jl = {}, je = {}, dep = {}, ch = {}, out = [];
  Store.find('fin.journal_line', function () { return true; }).forEach(function (l) { jl[l.id] = l; }); Store.find('fin.journal_entry', function () { return true; }).forEach(function (e) { je[e.id] = e; });
  Store.find('fin.tds_challan', function (c) { return c.status === 'posted'; }).forEach(function (c) { ch[c.id] = c; });
  Store.find('fin.tds_deposit', function (d) { return !!ch[d.tds_challan_id]; }).forEach(function (d) { dep[d.journal_tax_line_id] = ch[d.tds_challan_id]; });
  Store.find('fin.journal_tax_line', function (t) { return (t.component === 'tds' && t.direction === 'deducted_by_us') || (t.component === 'tcs' && t.direction === 'collected'); }).forEach(function (t) {
    var l = jl[t.journal_line_id], e = l && je[l.journal_entry_id]; if (!e || dtBool_(e.is_reversed)) return;
    var row = null; try { row = e.source_id ? Store.get(e.source_table, e.source_id) : null; } catch (x) { row = null; } row = row || {};
    var pid = row.vendor_party_id || row.charge_party_id || row.customer_party_id || row.transporter_party_id || row.party_id || '', pt = pid ? dtParty_(pid) : {}, tc = dtTaxCode_(t.tax_code_id), q = dtTdQuarter_(e.posting_date), pan = dtTdPanOf_(pt) || String(row.transporter_pan || ''), v = t.component === 'tds' && pid ? dtVendorByParty_(pid) || {} : {};
    out.push({ id: t.id, kind: t.component, entryId: e.id, source: dtJournalSource_(e), date: dtDay_(e.posting_date), year: q.year, q: q.q, partyId: pid, party: pt.legal_name || pt.name || row.transporter_name || '', pan: pan, doc: String(row.vendor_bill_no || row.invoice_no || row.freight_no || e.voucher_no), codeId: t.tax_code_id,
      section: dtTdsSectionOn_(tc, e.posting_date), name: tc.name || '', payCode: tc.pay_code || '', base: dtNum_(t.taxable_value), rate: dtNum_(t.rate), amount: Ledger.r2(dtNum_(l.credit) - dtNum_(l.debit)), due: dtTdDue_(t.component, e.posting_date), challan: dep[t.id] || null,
      lower: t.component === 'tds' && dtNum_(t.rate) < dtNum_(tc.rate) ? String(v.tds_lower_cert_no || '') : '' });
  });
  return out.sort(function (a, b) { return a.date - b.date || String(a.doc).localeCompare(String(b.doc)); });
}
/** Months or part months from the deduction to the deposit, when late. */
function dtTdMonths_(d, due, paid) { if (paid <= due) return 0; var a = dtYmd_(d), b = dtYmd_(paid); return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)) + 1; }
function dtTdInterest_(user, x, paid) { return Ledger.r2(x.amount * dtTdMonths_(x.date, x.due, paid) * dtNum_(dtSetting_(user, x.kind + '.interest_pct', x.kind === 'tds' ? '1.5' : '1')) / 100); }
function dtTdOut_(x) {
  return { id: x.id, kind: x.kind, date: dtYmd_(x.date), party: x.party, partyId: x.partyId, pan: x.pan ? 'XXXXXX' + x.pan.slice(-4) : '', doc: x.doc, section: x.section, codeId: x.codeId, base: x.base, rate: x.rate, amount: x.amount, due: dtYmd_(x.due), source: x.source, entryId: x.entryId, challan: x.challan ? x.challan.challan_no : '', q: x.q, year: x.year };
}
/** tdsr.get {year?, quarter?, kind?}. */
function apiTdGet_(p, user) {
  var year = dtTdYear_(p, user), now = dtDay_(), q = Number(p.quarter) || dtTdQuarter_(now).q, all = dtTdList_(user), groups = {};
  all.filter(function (x) { return !x.challan; }).forEach(function (x) {
    var k = x.kind + '|' + x.codeId + '|' + dtYmd_(x.due), g = groups[k] = groups[k] || { key: k, kind: x.kind, codeId: x.codeId, section: x.section, name: x.name, payCode: x.payCode, due: dtYmd_(x.due), late: x.due < now, amount: 0, interest: 0, rows: [] };
    g.amount = Ledger.r2(g.amount + x.amount); g.interest = Ledger.r2(g.interest + dtTdInterest_(user, x, now)); g.rows.push(dtTdOut_(x));
  });
  var rets = Store.find('fin.tds_return', function (r) { return r.fiscal_year === year; }), certs = Store.find('fin.tds_certificate', function (c) { return c.fiscal_year === year && dtNum_(c.quarter) === q; });
  var forms = ['tds', 'tcs'].map(function (kind) {
    var list = all.filter(function (x) { return x.kind === kind && x.year === year && x.q === q; }), by = {}, form = kind === 'tds' ? 'f140' : 'f143', r = rets.filter(function (z) { return z.form === form && dtNum_(z.quarter) === q; })[0];
    list.forEach(function (x) { var k = x.partyId || x.party, g = by[k] = by[k] || { partyId: x.partyId, party: x.party, pan: x.pan ? 'XXXXXX' + x.pan.slice(-4) : '', base: 0, amount: 0, open: 0, cert: '' }; g.base = Ledger.r2(g.base + x.base); g.amount = Ledger.r2(g.amount + x.amount); if (!x.challan) g.open = Ledger.r2(g.open + x.amount); });
    certs.filter(function (c) { return c.kind === kind; }).forEach(function (c) { if (by[c.party_id]) by[c.party_id].cert = c.certificate_no; });
    return { kind: kind, form: form, count: list.length, amount: list.reduce(function (s, x) { return Ledger.r2(s + x.amount); }, 0), open: list.filter(function (x) { return !x.challan; }).reduce(function (s, x) { return Ledger.r2(s + x.amount); }, 0), noPan: list.filter(function (x) { return !x.pan; }).length, noCode: list.filter(function (x) { return !x.payCode; }).length, due: dtTdReturnDue_(year, q), filed: r ? { ack: r.ack_no, on: dtYmd_(r.filed_on) } : null, parties: Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return a.party.localeCompare(b.party); }) };
  });
  return { tan: dtSetting_(user, 'tds.tan', ''), year: year, quarter: q, years: dtTdYears_(user), today: dtYmd_(now), groups: Object.keys(groups).sort().map(function (k) { return groups[k]; }).sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; }), forms: forms,
    challans: Store.find('fin.tds_challan', function (c) { return c.company_id === user.companyId; }).sort(function (a, b) { return dtDay_(b.paid_on) - dtDay_(a.paid_on); }).slice(0, 60).map(function (c) { var tc = dtTaxCode_(c.tax_code_id); return { id: c.id, version: c.version, kind: c.kind, section: tc.section || '', no: c.challan_no, bsr: c.bsr_code, on: dtYmd_(c.paid_on), tax: dtNum_(c.tax), interest: dtNum_(c.interest), fee: dtNum_(c.fee), total: dtNum_(c.total), status: c.status, why: c.cancel_reason || '' }; }),
    ours: dtTdOurs_(user, year), tcs: dtTdTcs_(user),
    codes: Store.find('mdm.tax_code', function (t) { return (t.kind === 'tds' || t.kind === 'tcs') && (!t.valid_to || dtDay_(t.valid_to) >= now); }).map(function (t) { return { id: t.id, version: t.version, kind: t.kind, name: t.name, section: t.section || '', rate: dtNum_(t.rate), payCode: t.pay_code || '' }; }).sort(function (a, b) { return String(a.section).localeCompare(String(b.section)) || a.rate - b.rate; }),
    banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash'; }).map(function (b) { return { id: b.id, name: dtBrcName_(b) }; }),
    can: { challan: user.can('fin.tds_challan.create'), cancel: user.can('fin.tds_challan.cancel'), file: user.can('fin.tds_return.create'), cert: user.can('fin.tds_certificate.create'), bring: user.can('fin.tds_credit.create'), link: user.can('fin.tds_credit.edit'), tcs: user.can('mdm.item.tax.edit') } };
}
function dtTdYears_(user) { var m = {}; Store.find('mdm.fiscal_year', function (y) { return y.company_id === user.companyId; }).forEach(function (y) { var a = Number(dtYmd_(y.start_date).slice(0, 4)); m[a + '-' + String(a + 1).slice(2)] = true; }); return Object.keys(m).sort().reverse(); }
function dtTdReturnDue_(year, q) { var a = Number(year.slice(0, 4)); return ['', a + '-07-31', a + '-10-31', (a + 1) + '-01-31', (a + 1) + '-05-31'][q]; }
/** tdsr.challan {ids, bsr_code, challan_no, paid_on, bankId, interest, fee}: the deductions of one section, whole. */
function apiTdChallan_(p, user) {
  var errs = [], bsr = String(p.bsr_code || '').trim(), no = String(p.challan_no || '').trim(), on = dtDateIn_(p.paid_on), bank = p.bankId ? Store.get('mdm.bank_account', p.bankId) : null, interest = Ledger.r2(dtNum_(p.interest)), fee = Ledger.r2(dtNum_(p.fee)), ids = p.ids || [];
  if (!/^\d{7}$/.test(bsr)) errs.push({ field: 'bsr_code', message: 'The BSR code has 7 digits' });
  if (!/^\d{1,5}$/.test(no)) errs.push({ field: 'challan_no', message: 'The challan number has up to 5 digits' });
  if (!on || on === 'bad' || on > dtDay_()) errs.push({ field: 'paid_on', message: 'Pick the date paid' });
  if (!bank || bank.company_id !== user.companyId || bank.account_kind === 'cash') errs.push({ field: 'bankId', message: 'Pick the bank account' });
  if (!(interest >= 0)) errs.push({ field: 'interest', message: 'Enter zero or more' }); if (!(fee >= 0)) errs.push({ field: 'fee', message: 'Enter zero or more' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  no = ('00000' + no).slice(-5);
  Tx.run('tds_challan', user, function (tx) {
    var list = dtTdList_(user).filter(function (x) { return ids.indexOf(x.id) >= 0; });
    if (!list.length || list.length !== ids.length) throw new DtError('invalid', 'Tick the deductions this challan is for');
    if (list.some(function (x) { return x.challan; })) throw new DtError('changed', 'A deduction is already deposited');
    if (list.some(function (x) { return x.kind !== list[0].kind || x.codeId !== list[0].codeId; })) throw new DtError('invalid', 'One challan is for one section');
    if (list.some(function (x) { return x.date > on; })) throw new DtError('invalid', 'invalid', [{ field: 'paid_on', message: 'Before a deduction was made' }]);
    if (Store.find('fin.tds_challan', function (c) { return c.status === 'posted' && c.bsr_code === bsr && c.challan_no === no && dtDay_(c.paid_on).getTime() === on.getTime(); }).length) throw new DtError('invalid', 'invalid', [{ field: 'challan_no', message: 'This challan is already here' }]);
    var tax = list.reduce(function (s, x) { return Ledger.r2(s + x.amount); }, 0), kind = list[0].kind, extra = Ledger.r2(interest + fee);
    var c = tx.insert('fin.tds_challan', { kind: kind, tax_code_id: list[0].codeId, bsr_code: bsr, challan_no: no, paid_on: on, bank_account_id: bank.id, tax: tax, interest: interest, fee: fee, total: Ledger.r2(tax + extra), journal_entry_id: '', cancel_reason: '', status: 'posted' });
    list.forEach(function (x) { tx.insert('fin.tds_deposit', { tds_challan_id: c.id, journal_tax_line_id: x.id, amount: x.amount }); });
    var je = Ledger.post(tx, user, { voucherType: 'payment', date: on, sourceTable: 'fin.tds_challan', sourceId: c.id, module: 'C2', narration: (kind === 'tds' ? 'TDS ' : 'TCS ') + list[0].section + ' challan ' + bsr + '/' + no,
      lines: [{ ledger_id: Ledger.setting(user, kind === 'tds' ? 'ledger.tds_payable' : 'ledger.tcs_payable'), debit: tax }, { ledger_id: Ledger.setting(user, 'ledger.tds_interest'), debit: extra }, { ledger_id: bank.ledger_id, credit: Ledger.r2(tax + extra), line_narration: no }] });
    tx.update('fin.tds_challan', c.id, { journal_entry_id: je.id });
    tx.log('fin.tds_challan', c.id, 'post', 'Challan ' + bsr + '/' + no + ' ₹' + Ledger.r2(tax + extra).toFixed(2));
  });
  return apiTdGet_(p, user);
}
function apiTdCancel_(p, user) {
  var why = String(p.reason || '').trim(); if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('tds_challan_cancel', user, function (tx) {
    var c = Store.get('fin.tds_challan', p.id); if (!c || c.company_id !== user.companyId || c.status !== 'posted') throw new DtError('not_found', 'Not found');
    dtTdList_(user).filter(function (x) { return x.challan && x.challan.id === c.id; }).forEach(function (x) { if (dtTdIsFiled_(x)) throw new DtError('invalid', 'The return of quarter ' + x.q + ' of ' + x.year + ' is filed with this challan'); });
    var e = Store.get('fin.journal_entry', c.journal_entry_id);
    Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(e.posting_date), sourceTable: 'fin.tds_challan.undo', sourceId: c.id, module: 'C2', narration: 'Challan ' + c.bsr_code + '/' + c.challan_no + ' cancelled: ' + why,
      lines: Store.find('fin.journal_line', function (l) { return l.journal_entry_id === e.id; }).map(function (l) { return { ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit), line_narration: l.line_narration || '' }; }) });
    tx.update('fin.tds_challan', c.id, { status: 'cancelled', cancel_reason: why }, p.version); tx.log('fin.tds_challan', c.id, 'cancel', why);
  });
  return apiTdGet_(p, user);
}
function dtTdIsFiled_(x) { return Store.find('fin.tds_return', function (r) { return r.form === (x.kind === 'tds' ? 'f140' : 'f143') && r.fiscal_year === x.year && dtNum_(r.quarter) === x.q; }).length > 0; }
/** tdsr.file {kind, year, quarter}: the deductee and challan rows of Form 140 / 143, with full PANs (logged). */
function apiTdFile_(p, user) {
  var kind = p.kind === 'tcs' ? 'tcs' : 'tds', year = dtTdYear_(p, user), q = Number(p.quarter), list = dtTdList_(user).filter(function (x) { return x.kind === kind && x.year === year && x.q === q; }), seen = {}, ch = [];
  if (!list.length) throw new DtError('invalid', 'Nothing in this quarter');
  var rows = [['Section', 'Payment code', 'PAN', 'Name', 'Document', 'Date', kind === 'tds' ? 'Amount paid or credited' : 'Amount received or debited', 'Rate %', kind === 'tds' ? 'TDS' : 'TCS', 'BSR code', 'Challan number', 'Date deposited', 'Remark']];
  list.forEach(function (x) {
    var c = x.challan; if (c) seen[c.id] = c;
    rows.push([x.section, x.payCode, x.pan || 'PANNOTAVBL', x.party, x.doc, dtGstDmy_(x.date, '/'), x.base, x.rate, x.amount, c ? c.bsr_code : '', c ? c.challan_no : '', c ? dtGstDmy_(c.paid_on, '/') : '', !x.pan ? 'No PAN: higher rate' : x.lower ? 'Lower rate, certificate ' + x.lower : c ? '' : 'Not deposited']);
  });
  ch.push(['Section', 'BSR code', 'Challan number', 'Date deposited', 'Tax', 'Interest', 'Fee', 'Total', 'Used in this quarter']);
  Object.keys(seen).forEach(function (id) { var c = seen[id], tc = dtTaxCode_(c.tax_code_id); ch.push([tc.section || '', c.bsr_code, c.challan_no, dtGstDmy_(c.paid_on, '/'), dtNum_(c.tax), dtNum_(c.interest), dtNum_(c.fee), dtNum_(c.total), list.filter(function (x) { return x.challan && x.challan.id === id; }).reduce(function (s, x) { return Ledger.r2(s + x.amount); }, 0)]); });
  Tx.run('tds_file', user, function (tx) { tx.log('fin.tds_return', user.companyId, 'export', (kind === 'tds' ? 'Form 140' : 'Form 143') + ' data of ' + year + ' quarter ' + q + ' made'); });
  return { fileName: (kind === 'tds' ? 'Form140_' : 'Form143_') + year + '_Q' + q + '.xlsx', tan: dtSetting_(user, 'tds.tan', ''), deductees: rows, challans: ch };
}
/** tdsr.filed {kind, year, quarter, ack_no, on}. */
function apiTdFiled_(p, user) {
  var kind = p.kind === 'tcs' ? 'tcs' : 'tds', year = dtTdYear_(p, user), q = Number(p.quarter), ack = String(p.ack_no || '').trim(), on = dtDateIn_(p.on), errs = [], form = kind === 'tds' ? 'f140' : 'f143';
  if (!ack) errs.push({ field: 'ack_no', message: 'msg.required' });
  if (!on || on === 'bad' || on > dtDay_()) errs.push({ field: 'on', message: 'Pick the date it was filed' });
  if ([1, 2, 3, 4].indexOf(q) < 0) errs.push({ field: 'quarter', message: 'Pick the quarter' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('tds_filed', user, function (tx) {
    if (Store.find('fin.tds_return', function (r) { return r.form === form && r.fiscal_year === year && dtNum_(r.quarter) === q; }).length) throw new DtError('invalid', 'Already marked filed');
    var list = dtTdList_(user).filter(function (x) { return x.kind === kind && x.year === year && x.q === q; });
    if (!list.length) throw new DtError('invalid', 'Nothing in this quarter');
    if (list.some(function (x) { return !x.challan; })) throw new DtError('invalid', 'Some deductions are not deposited yet');
    var r = tx.insert('fin.tds_return', { form: form, fiscal_year: year, quarter: q, ack_no: ack, filed_on: on }); tx.log('fin.tds_return', r.id, 'commit', 'Filed, ' + ack);
  });
  return apiTdGet_(p, user);
}
/** tdsr.cert {kind, partyId, year, quarter, certificate_no, on}. */
function apiTdCert_(p, user) {
  var kind = p.kind === 'tcs' ? 'tcs' : 'tds', year = dtTdYear_(p, user), q = Number(p.quarter), no = String(p.certificate_no || '').trim(), on = p.on ? dtDateIn_(p.on) : dtDay_(), errs = [];
  if (!no) errs.push({ field: 'certificate_no', message: 'msg.required' }); if (!on || on === 'bad' || on > dtDay_()) errs.push({ field: 'on', message: 'Pick the date' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (!dtTdList_(user).some(function (x) { return x.kind === kind && x.year === year && x.q === q && x.partyId === p.partyId; })) throw new DtError('not_found', 'Not found');
  Tx.run('tds_certificate', user, function (tx) {
    var old = Store.find('fin.tds_certificate', function (c) { return c.party_id === p.partyId && c.kind === kind && c.fiscal_year === year && dtNum_(c.quarter) === q; })[0];
    if (old) tx.update('fin.tds_certificate', old.id, { certificate_no: no, given_on: on }); else tx.insert('fin.tds_certificate', { party_id: p.partyId, kind: kind, fiscal_year: year, quarter: q, certificate_no: no, given_on: on });
  });
  return apiTdGet_(p, user);
}
/** tdsr.code {id, version, pay_code, rate?}: the payment code; a TCS rate may be corrected here. */
function apiTdCode_(p, user) {
  var t = Store.get('mdm.tax_code', p.id), ch = { pay_code: String(p.pay_code || '').trim().slice(0, 12) }; if (!t || (t.kind !== 'tds' && t.kind !== 'tcs')) throw new DtError('not_found', 'Not found');
  if (t.kind === 'tcs' && p.rate !== undefined && p.rate !== '') { var r = Number(p.rate); if (!(r > 0 && r <= 30)) throw new DtError('invalid', 'invalid', [{ field: 'rate', message: 'Check the rate' }]); ch.rate = r; if (r !== dtNum_(t.rate)) ch.name = String(t.name).replace(/[\d.]+%/, r + '%'); }
  Tx.run('tds_code', user, function (tx) { tx.update('mdm.tax_code', t.id, ch, p.version); });
  return apiTdGet_(p, user);
}

/** tdsr.tan {tan}: our own TAN, for the returns. */
function apiTdTan_(p, user) {
  var tan = String(p.tan || '').trim().toUpperCase(); if (!/^[A-Z]{4}\d{5}[A-Z]$/.test(tan)) throw new DtError('invalid', 'invalid', [{ field: 'tan', message: 'A TAN has 4 letters, 5 digits and a letter' }]);
  Tx.run('tds_tan', user, function (tx) {
    var s = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && x.key === 'tds.tan'; })[0];
    if (s) tx.update('cfg.settings', s.id, { value: tan }); else tx.insert('cfg.settings', { key: 'tds.tan', value: tan, module: 'C2', locked_by_digitrans: false });
  });
  return apiTdGet_(p, user);
}

/* ---------------------------------------------------------------- kept back by customers */
function dtTdKept_(year) {
  return dtTdKeptAll_().filter(function (r) { return r.status === 'posted' && dtTdQuarter_(r.receipt_date).year === year; });
}
/** Receipts with TDS kept back, and (Drop 11.3) loan and investment entries with TDS kept back, in the same shape; _t = their table. */
function dtTdKeptAll_() {
  var out = Store.find('fin.receipt', function (r) { return dtNum_(r.tds_deducted) > 0; });
  [['fin.borrowing_txn', 'fin.borrowing', 'borrowing_id', 'loan_no', 'lender'], ['fin.investment_txn', 'fin.investment', 'investment_id', 'inv_no', 'issuer']].forEach(function (x) {
    if (!Config.table(x[0])) return;
    Store.find(x[0], function (t) { return dtNum_(t.tds_kept) > 0 && t.status === 'posted'; }).forEach(function (t) { var b = Store.get(x[1], t[x[2]]) || {}; out.push({ id: t.id, _t: x[0], company_id: t.company_id, receipt_no: b[x[3]], receipt_date: t.txn_date, party_id: t.party_id || '', _name: b[x[4]], tds_deducted: t.tds_kept, amount: t.cash, status: t.status, tds_credit_id: t.tds_credit_id }); });
  });
  return out;
}
function dtTdKeptOne_(id) { return dtTdKeptAll_().filter(function (r) { return r.id === id; })[0] || null; }
function dtTdCredited_(c) { return c.receipt_id || c.source_id || ''; }
function dtTdTie_(tx, c, r, version) { tx.update('fin.tds_credit', c.id, Object.assign(r._t ? { source_table: r._t, source_id: r.id } : { receipt_id: r.id }, r.party_id ? { party_id: r.party_id } : {}), version); tx.update(r._t || 'fin.receipt', r.id, { tds_credit_id: c.id }); }
function dtTdOurs_(user, year) {
  var kept = dtTdKept_(year), st = Store.find('fin.tds_credit', function (c) { return c.fiscal_year === year; }), rc = {};
  var rOut = function (r) { return { id: r.id, no: r.receipt_no, date: dtYmd_(r.receipt_date), party: r.party_id ? dtParty_(r.party_id).name : r._name || '', partyId: r.party_id, tds: dtNum_(r.tds_deducted), amount: dtNum_(r.amount) }; };
  dtTdKeptAll_().forEach(function (r) { rc[r.id] = r; });
  var sOut = function (c) { return { id: c.id, version: c.version, tan: c.tan, deductor: c.deductor || '', section: c.section || '', date: dtYmd_(c.txn_date), paid: dtNum_(c.amount_paid), tds: dtNum_(c.tds), party: c.party_id ? dtParty_(c.party_id).name : '', partyId: c.party_id || '', receipt: rc[dtTdCredited_(c)] ? rOut(rc[dtTdCredited_(c)]) : null }; };
  var sum = function (l, f) { return l.reduce(function (s, x) { return Ledger.r2(s + f(x)); }, 0); };
  return { books: sum(kept, function (r) { return dtNum_(r.tds_deducted); }), statement: sum(st, function (c) { return dtNum_(c.tds); }), matched: st.filter(dtTdCredited_).map(sOut), onlyStatement: st.filter(function (c) { return !dtTdCredited_(c); }).map(sOut), onlyBooks: kept.filter(function (r) { return !r.tds_credit_id; }).map(rOut) };
}
var TD_HEADS_ = { tan: /\btan\b/i, name: /name|deductor/i, section: /section/i, date: /date/i, paid: /paid|credited/i, tds: /tax deducted|tds/i };
/** tdsr.bring {year, rows}: rows of our tax statement (Form 168, the old 26AS): TAN, name, section, date, amount, TDS. */
function apiTdBring_(p, user) {
  var year = dtTdYear_(p, user), rows = (p.rows || []).filter(function (r) { return r && r.length; }), map = null, hr = -1, problems = [], lines = [], seen = {}, n = 0, dup = 0;
  if (rows.length > 5000) throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'Too many rows' }]);
  for (var i = 0; i < Math.min(rows.length, 40) && hr < 0; i++) {
    var m = {}, used = {}; ['tan', 'tds', 'paid', 'date', 'section', 'name'].forEach(function (k) { for (var c = 0; c < rows[i].length; c++) if (!used[c] && TD_HEADS_[k].test(String(rows[i][c] || ''))) { m[k] = c; used[c] = true; break; } });
    if (m.tan !== undefined && m.tds !== undefined && m.date !== undefined) { map = m; hr = i; }
  }
  if (hr < 0) throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'The columns TAN, date and tax deducted were not found' }]);
  for (var j = hr + 1; j < rows.length; j++) {
    var r = rows[j], tan = String(r[map.tan] || '').trim().toUpperCase(), tds = dtBrcMoney_(r[map.tds]), paid = map.paid === undefined ? 0 : dtBrcMoney_(r[map.paid]), d = dtBrcDate_(r[map.date], 'dmy');
    if (!/^[A-Z]{4}\d{5}[A-Z]$/.test(tan)) { if (tds) problems.push('Row ' + (j + 1) + ': the TAN cannot be read'); continue; }
    if (!d || isNaN(tds) || isNaN(paid)) { problems.push('Row ' + (j + 1) + ': the date or amount cannot be read'); continue; }
    if (!tds) continue;
    if (dtTdQuarter_(d).year !== year) { problems.push('Row ' + (j + 1) + ': ' + d + ' is not in ' + year); continue; }
    var k = [tan, d, paid, tds].join('|'); seen[k] = (seen[k] || 0) + 1;
    lines.push({ tan: tan, deductor: map.name === undefined ? '' : String(r[map.name] || '').trim().slice(0, 120), section: map.section === undefined ? '' : String(r[map.section] || '').trim().slice(0, 30), date: d, paid: paid, tds: tds, key: k + '#' + seen[k] });
  }
  if (problems.length) throw new DtError('invalid', 'invalid', problems.slice(0, 10).map(function (x) { return { field: 'file', message: x }; }));
  if (!lines.length) throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'No lines found' }]);
  Tx.run('tds_statement', user, function (tx) {
    var have = {}; Store.find('fin.tds_credit', function (c) { return c.company_id === user.companyId; }).forEach(function (c) { have[c.line_key] = true; });
    var byTan = {}; Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.tan; }).forEach(function (c) { byTan[String(c.tan).toUpperCase()] = c.party_id; });
    lines.forEach(function (l) { if (have[l.key]) { dup++; return; } tx.insert('fin.tds_credit', { fiscal_year: year, tan: l.tan, deductor: l.deductor, section: l.section, txn_date: dtDay_(l.date), amount_paid: l.paid, tds: l.tds, party_id: byTan[l.tan] || '', line_key: l.key, receipt_id: '' }); n++; });
  });
  var done = user.can('fin.tds_credit.edit') ? dtTdMatch_(user, year) : 0, out = apiTdGet_(p, user); out.brought = n; out.already = dup; out.matchedNow = done;
  return out;
}
/** A line and a receipt of the same customer and TDS, when there is only one possibility both ways. */
function dtTdMatch_(user, year) {
  var n = 0;
  Tx.run('tds_match', user, function (tx) {
    var st = Store.find('fin.tds_credit', function (c) { return c.fiscal_year === year && !dtTdCredited_(c) && c.party_id; }), rs = dtTdKept_(year).filter(function (r) { return !r.tds_credit_id; });
    var fit = function (c, r) { return r.party_id === c.party_id && Math.abs(dtNum_(r.tds_deducted) - dtNum_(c.tds)) <= 1; };
    st.forEach(function (c) { var a = rs.filter(function (r) { return fit(c, r); }); if (a.length !== 1 || st.filter(function (z) { return fit(z, a[0]); }).length !== 1) return; dtTdTie_(tx, c, a[0]); n++; });
  });
  return n;
}
/** tdsr.link {id, receiptId}: by hand; the customer's TAN is remembered. */
function apiTdLink_(p, user) {
  Tx.run('tds_link', user, function (tx) {
    var c = Store.get('fin.tds_credit', p.id), r = dtTdKeptOne_(p.receiptId);
    if (!c || !r || c.company_id !== user.companyId || r.company_id !== user.companyId || !(dtNum_(r.tds_deducted) > 0) || r.status !== 'posted') throw new DtError('not_found', 'Not found');
    if (dtTdCredited_(c) || r.tds_credit_id) throw new DtError('changed', 'Already matched');
    if (Math.abs(dtNum_(c.tds) - dtNum_(r.tds_deducted)) > 1) throw new DtError('invalid', 'The TDS differs: ₹' + dtNum_(c.tds).toFixed(2) + ' in the statement, ₹' + dtNum_(r.tds_deducted).toFixed(2) + ' in our books');
    var cust = r.party_id ? dtCustomerByParty_(r.party_id) : null; if (cust && cust.tan && String(cust.tan).toUpperCase() !== c.tan) throw new DtError('invalid', dtParty_(r.party_id).name + ' deducts under TAN ' + cust.tan);
    dtTdTie_(tx, c, r, p.version);
    if (cust && !cust.tan) tx.update('mdm.customer', cust.id, { tan: c.tan });
    if (r.party_id) Store.find('fin.tds_credit', function (z) { return z.tan === c.tan && !z.party_id && z.id !== c.id; }).forEach(function (z) { tx.update('fin.tds_credit', z.id, { party_id: r.party_id }); });
  });
  dtTdMatch_(user, dtTdYear_(p, user));
  return apiTdGet_(p, user);
}
function apiTdUnlink_(p, user) {
  Tx.run('tds_unlink', user, function (tx) { var c = Store.get('fin.tds_credit', p.id); if (!c || c.company_id !== user.companyId || !dtTdCredited_(c)) throw new DtError('not_found', 'Not found'); tx.update(c.source_table || 'fin.receipt', dtTdCredited_(c), { tds_credit_id: '' }); tx.update('fin.tds_credit', c.id, { receipt_id: '', source_table: '', source_id: '' }, p.version); });
  return apiTdGet_(p, user);
}

/* ---------------------------------------------------------------- TCS */
/** TCS on a bill: by code, on the value with GST. calc: [{it, taxable, g}]. */
function dtTcsFor_(user, pt, cust, calc) {
  var o = { base: 0, amount: 0, codes: [] }, by = {};
  if (dtSetting_(user, 'tcs.enabled', 'no') !== 'yes' || String((cust || {}).tcs_declaration || '').trim()) return o;
  calc.forEach(function (c) { var id = c.it.tcs_tax_code_id; if (!id) return; by[id] = Ledger.r2((by[id] || 0) + c.taxable + dtNum_(c.g.cgst) + dtNum_(c.g.sgst) + dtNum_(c.g.igst) + dtNum_(c.g.cess)); });
  Object.keys(by).forEach(function (id) {
    var tc = Store.get('mdm.tax_code', id); if (!tc || tc.kind !== 'tcs') return;
    var rate = dtNum_(tc.rate), pan = pt.pan_last4 || pt.pan || pt.gstin; if (!pan) rate = Math.max(rate * 2, 5);
    var a = Math.round(by[id] * rate / 100); if (!a) return;
    o.codes.push({ tc: tc, base: by[id], rate: rate, amount: a }); o.base = Ledger.r2(o.base + by[id]); o.amount = Ledger.r2(o.amount + a);
  });
  return o;
}
function dtTdTcs_(user) {
  return { on: dtSetting_(user, 'tcs.enabled', 'no') === 'yes',
    items: Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.tcs_tax_code_id; }).map(function (i) { return { id: i.id, version: i.version, name: i.name, code: (dtTaxCode_(i.tcs_tax_code_id).name || '') }; }),
    customers: Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.tcs_declaration; }).map(function (c) { return { id: c.id, version: c.version, name: dtParty_(c.party_id).name, why: c.tcs_declaration }; }),
    allItems: user.can('mdm.item.tax.edit') ? Store.find('mdm.item', function (i) { return i.company_id === user.companyId && !i.tcs_tax_code_id && i.status !== 'inactive'; }).map(function (i) { return { id: i.id, name: i.name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) : [],
    allCustomers: user.can('mdm.item.tax.edit') ? Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && !c.tcs_declaration; }).map(function (c) { return { id: c.id, name: dtParty_(c.party_id).name }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }) : [] };
}
/** tdsr.tcsItem {id, codeId}: '' takes the code off. */
function apiTdTcsItem_(p, user) {
  var i = Store.get('mdm.item', p.id), tc = p.codeId ? Store.get('mdm.tax_code', p.codeId) : null; if (!i || i.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (p.codeId && (!tc || tc.kind !== 'tcs')) throw new DtError('invalid', 'invalid', [{ field: 'codeId', message: 'Pick the TCS section' }]);
  Tx.run('tcs_item', user, function (tx) { tx.update('mdm.item', i.id, { tcs_tax_code_id: tc ? tc.id : '' }); });
  return apiTdGet_(p, user);
}
/** tdsr.tcsCust {id, why}: '' means TCS is collected again. */
function apiTdTcsCust_(p, user) {
  var c = Store.get('mdm.customer', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (p.on && !String(p.why || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'why', message: 'Say why' }]);
  Tx.run('tcs_customer', user, function (tx) { tx.update('mdm.customer', c.id, { tcs_declaration: p.on ? String(p.why).trim() : '' }); });
  return apiTdGet_(p, user);
}
