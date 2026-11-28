// 6. Accounts: an expense bill for machine maintenance and a telephone bill paid from the bank; each posted by someone other than
// the person who entered it.
const { step } = require('./steps.js');
const { day } = require('../../lib/dates.js');
module.exports = [
  step('vlk', 'acct', 'vouchers.lookups', {}, { label: 'Accounts opens the voucher screen', keep: { l_maint: 'ledgers[code=5320].id', l_phone: 'ledgers[code=5520].id', bank: 'banks.0.id', g18v: 'gst[rate=18].id' } }),
  step('eb-nila', 'acct', 'vouchers.save', { kind: 'expense_bill', narration: 'Press brake and shearing machine service', party_id: '$p_nila_engineering_services', vendor_bill_no: 'NES/26/311', vendor_bill_date: day(-6),
    lines: [{ ledger_id: '$l_maint', amount: 18500, tax_code_id: '$g18v' }] },
    { label: 'Accounts enters Nila Engineering\'s bill for servicing two machines', keep: { eb_nila: 'id', ebv_nila: 'version', ebt_nila: 'total' }, working: '18,500 + 18 % 3,330 = 21,830.', expect: { vars: { ebt_nila: 21830 } } }),
  step('ebp-nila', 'accm', 'vouchers.post', { id: '$eb_nila', version: '$ebv_nila' }, { label: 'The Accounts manager posts it', keep: { ebs_nila: 'status' }, expect: { vars: { ebs_nila: 'posted' } } }),
  step('pv-phone', 'acct', 'vouchers.save', { kind: 'payment', narration: 'BSNL leased line, November', bank_account_id: '$bank', lines: [{ ledger_id: '$l_phone', amount: 2360 }] },
    { label: 'Accounts pays the telephone bill of ₹2,360 from the bank', keep: { pv_phone: 'id', pvv_phone: 'version' } }),
  step('pvp-phone', 'accm', 'vouchers.post', { id: '$pv_phone', version: '$pvv_phone' }, { label: 'The Accounts manager posts it', keep: { pvs_phone: 'status' }, expect: { vars: { pvs_phone: 'posted' } } }),
  step('maint', 'accm', '@ledger', { key: 'ledger.purchases' }, { label: 'A look at the purchases ledger', keep: { purchases: 'balance' }, note: 'For the report only: the goods bought this month.' })
];
