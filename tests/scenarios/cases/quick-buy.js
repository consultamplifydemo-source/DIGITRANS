// Drop 23 pass 1: spot and emergency purchases ("quick purchases"), every kind end to end, by the people who do each step.
// Made-up company and people. Runs on the simulator only: it moves the clock to buy at night and to enter a bill late.
const { day } = require('../lib/dates.js'), { pan, gstin, mobile } = require('../lib/ids.js');
const L = { hr: 'hema.qb@scenario.test', owner: 'omana.qb@scenario.test', sales: 'sunil.qb@scenario.test', store: 'kumar.qb@scenario.test', acct: 'biju.qb@scenario.test',
  accm: 'latha.qb@scenario.test', phead: 'prakash.qb@scenario.test' };
const PH = { thomas: mobile('Thomas QB'), ravi: mobile('Ravi QB'), mini: mobile('Mini QB') };
const SHOP = gstin(32, pan('Sree Hardware QB', 'proprietorship')), SHOP2 = gstin(32, pan('Kollam Hydraulics QB', 'company'));
const user = (key, name, roles) => ({ id: 'user-' + key, as: 'dt', do: 'users.save', with: { name, login: L[key], roles }, label: 'Add ' + name + ' (' + roles.join(', ') + ')', expect: { okOrDuplicate: true } });
const prevMonth = (() => { const [y, m] = day(0).split('-').map(Number); return m === 1 ? (y - 1) + '-12' : y + '-' + String(m - 1).padStart(2, '0'); })();
const decide = (id, who, as, q, decision, label, extra) => { const k = id.replace(/\W/g, ''); return [
  { id: id + '-find', as, do: 'approvals.list', with: {}, keep: { [k + 'Step']: '[order.id=${' + q + '}].stepId', [k + 'Ver']: '[order.id=${' + q + '}].version' }, label: who + ' opens Approvals and finds it' },
  Object.assign({ id, as, do: 'approvals.decide', with: { stepId: '$' + k + 'Step', version: '$' + k + 'Ver', decision, comment: '' }, label }, extra || {})]; };
const lines = (id, as, q, key) => ({ id, as, do: 'quick.get', with: { id: '$' + q }, keep: { [key]: 'lines.0.id', [key + 'V']: 'q.version' }, label: 'Open ' + q + ' to see its lines' });

module.exports = {
  title: 'Spot and emergency purchases end to end',
  target: 'sim', why: 'it moves the clock to buy at night and to enter a bill 25 hours late',
  story: 'Ravi and Mini drive for Kollam depot; Thomas is their field supervisor. (A) Ravi needs a tarpaulin for a load: a spot purchase, approved by Thomas before he buys, ₹1,500 paid by Ravi; the store records it as issued to Ravi, Accounts records it and repays Ravi by bank, and later the store takes the tarpaulin back into stock. (B) Mini buys a pump bearing on a spot, ₹1,180 with the shop\'s GSTIN on a tax invoice (₹1,000 + 18 % GST); used up; repaid with her salary. (C) At 10:30 pm the next day Mini\'s lorry breaks down: she raises an emergency and buys a battery charger for ₹2,400 at once, but enters the bill 25 hours later: it is taken, marked late, and she is blocked until a senior (L2) lifts it; the store records the charger as her employee asset; the Purchase head reviews it; it is repaid with her salary. (D) Ravi\'s hydraulic hose bursts: an emergency of ₹11,800 (₹10,000 + 18 %) with the GSTIN, above ₹10,000 so the company pays the shop; reviewed by the Purchase head.',
  steps: [
    // ---------------------------------------------------------------- the company and its people
    { id: 'jr', as: 'dt', do: 'jobroles.apply', with: { changes: [{ code: 'PURCHASE_MGR', on: true }], reason: 'The company has a Purchase head' }, label: 'DigiTrans switches on the Purchase head job role', expect: { okOrDuplicate: true } },
    user('hr', 'Hema HR', ['HR_MGR']), user('owner', 'Omana Owner', ['OWNER']), user('sales', 'Sunil Sales Manager', ['SALES_MGR']), user('store', 'Kumar Store', ['STOREKEEPER']),
    user('acct', 'Biju Accountant', ['ACCOUNTANT']), user('accm', 'Latha Accounts Manager', ['ACC_MGR']), user('phead', 'Prakash Purchase Head', ['PURCHASE_MGR']),
    { id: 'site', as: L.hr, do: 'worksites.save', with: { name: 'Kollam depot', kind: 'office', line1: 'NH 66', city: 'Kollam', state: '32', pin: '691001', lat: 8.8932, lng: 76.6141 }, keep: { site: 'rows[name=Kollam depot].id' }, label: 'HR adds the work site Kollam depot' },
    { id: 'd-sup', as: L.hr, do: 'designations.save', with: { title: 'Field Supervisor QB', dept: 'D5', level: 'L3', grade: 3 }, keep: { dSup: 'rows[title=Field Supervisor QB].id' }, label: 'HR adds the designation Field supervisor' },
    { id: 'd-drv', as: L.hr, do: 'designations.save', with: { title: 'Driver QB', dept: 'D5', level: 'L4', grade: 5, reportsTo: '$dSup' }, keep: { dDrv: 'rows[title=Driver QB].id' }, label: 'HR adds the designation Driver, under the supervisor' },
    { id: 'p-sup', as: L.owner, do: 'positions.save', with: { designationId: '$dSup', headcount: 1, siteId: '$site' }, keep: { pSup: 'saved.id' }, label: 'The owner opens the supervisor\'s position' },
    { id: 'p-drv', as: L.owner, do: 'positions.save', with: { designationId: '$dDrv', headcount: 2, siteId: '$site', reportsTo: '$pSup' }, keep: { pDrv: 'saved.id' }, label: 'The owner opens two driver positions under it' },
    { id: 'hire-t', as: L.hr, do: 'employees.save', with: { type: 'permanent', joined: '2025-04-01', giveAccess: true, att: { mode: 'not_tracked' }, first: 'Thomas', positionId: '$pSup', phone: PH.thomas }, label: 'HR hires Thomas, field supervisor, with a sign-in' },
    { id: 'hire-r', as: L.hr, do: 'employees.save', with: { type: 'permanent', joined: '2025-04-01', giveAccess: true, att: { mode: 'not_tracked' }, first: 'Ravi', positionId: '$pDrv', phone: PH.ravi }, label: 'HR hires Ravi, driver' },
    { id: 'hire-m', as: L.hr, do: 'employees.save', with: { type: 'permanent', joined: '2025-04-01', giveAccess: true, att: { mode: 'not_tracked' }, first: 'Mini', positionId: '$pDrv', phone: PH.mini }, keep: { miniEmp: 'employee.id' }, label: 'HR hires Mini, driver' },
    { id: 'tax', as: 'dt', do: 'items.get', with: {}, keep: { g18: 'taxes[rate=18].id' }, label: 'Look up the 18 % GST rate' },
    { id: 'item', as: 'dt', do: 'items.save', with: { name: 'Tarpaulin 10x12 QB', base_uom: 'NOS', hsn_sac: '6306', rate: 1500, tax_code_id: '$g18' }, keep: { tarp: 'item.id' }, label: 'The item Tarpaulin 10x12 is on the item list (kept in stock)' },

    // ---------------------------------------------------------------- A: a spot by Ravi, approved first, issued to him, repaid by bank, taken back
    { id: 'a-who', as: PH.ravi, do: 'quick.approvers', with: { form: true }, keep: { thomas: 'rows[name=Thomas].id', ravi: 'me', mini: 'people[name=Mini].id' }, label: 'Ravi opens New spot: who may approve',
      note: 'Thomas is offered because he is Ravi\'s line manager (higher in the chart), though his roles are no higher.' },
    { id: 'a-fuel', as: PH.ravi, do: 'quick.save', with: { kind: 'spot', approverId: '$thomas', purposeKind: 'fuel', reason: 'Diesel for the trip', lines: [{ description: 'Diesel', uom: 'LTR', qty: 20, estRate: 95 }] }, label: 'Ravi tries a spot for diesel', expect: { ok: false, message: 'expense claim' } },
    { id: 'a-cap', as: PH.ravi, do: 'quick.save', with: { kind: 'spot', approverId: '$thomas', purposeKind: 'repair', reason: 'Tarp', assetNote: 'Lorry KL-02-AB-1111', lines: [{ description: 'Tarpaulin 10x12', uom: 'NOS', qty: 4, estRate: 1500 }] }, label: 'Ravi tries four tarpaulins, ₹6,000', working: '4 × 1,500 = 6,000 > the spot cap ₹5,000', expect: { ok: false, message: '5,000' } },
    { id: 'a-save', as: PH.ravi, do: 'quick.save', with: { kind: 'spot', approverId: '$thomas', purposeKind: 'repair', reason: 'Load of cement must be covered before the rain', assetNote: 'Lorry KL-02-AB-1111', lines: [{ description: 'Tarpaulin 10x12', uom: 'NOS', qty: 1, estRate: 1500 }] }, keep: { qA: 'id', noA: 'no' }, label: 'Ravi asks for one tarpaulin, about ₹1,500, Thomas to approve' },
    lines('a-get', PH.ravi, 'qA', 'lA'),
    { id: 'a-early', as: PH.ravi, do: 'quick.bill', with: { id: '$qA', billNo: 'SH-101', billDate: day(0), shopName: 'Sree Hardware', amount: 1500, gstAmount: 0, paidBy: 'employee', lines: [{ id: '$lA', rate: 1500 }] }, label: 'Ravi tries to enter the bill before Thomas approves', expect: { ok: false, message: 'Wait for the approval' } },
    ...decide('a-ok', 'Thomas', PH.thomas, 'qA', 'approve', 'Thomas approves the spot'),
    { id: 'a-bill', as: PH.ravi, do: 'quick.bill', with: { id: '$qA', billNo: 'SH-101', billDate: day(0), shopName: 'Sree Hardware', shopPhone: '0474 2700101', amount: 1500, gstAmount: 0, paidBy: 'employee', lines: [{ id: '$lA', rate: 1500 }] }, keep: { stA: 'status' }, label: 'Ravi buys it and enters the bill: ₹1,500, he paid', expect: { vars: { stA: 'bought' } } },
    { id: 'a-own', as: L.acct, do: 'quick.account', with: { id: '$qA' }, label: 'Accounts try to record it before the store entry', expect: { ok: false, message: 'store' } },
    { id: 'a-tostore', as: L.store, do: 'quick.toStore', with: {}, keep: { tsA: 'rows[id=${qA}].qp_no' }, label: 'Kumar opens Quick purchases to record' },
    { id: 'a-store', as: L.store, do: 'quick.store', with: { id: '$qA', lines: [{ id: '$lA', itemId: '$tarp', outcome: 'issued', holderId: '$ravi' }] }, keep: { stA2: 'status' }, label: 'Kumar records it as the item Tarpaulin, issued to Ravi', expect: { vars: { stA2: 'stored' } } },

    // ---------------------------------------------------------------- B: a spot by Mini with the shop's GSTIN, used up
    { id: 'b-save', as: PH.mini, do: 'quick.save', with: { kind: 'spot', approverId: '$thomas', purposeKind: 'repair', reason: 'Water pump bearing worn', assetNote: 'Water pump', lines: [{ description: 'Pump bearing 6203', uom: 'NOS', qty: 1, estRate: 1180 }] }, keep: { qB: 'id' }, label: 'Mini asks for a pump bearing, about ₹1,180' },
    lines('b-get', PH.mini, 'qB', 'lB'),
    ...decide('b-ok', 'Thomas', PH.thomas, 'qB', 'approve', 'Thomas approves'),
    { id: 'b-bill', as: PH.mini, do: 'quick.bill', with: { id: '$qB', billNo: 'SH-102', billDate: day(0), shopName: 'Sree Hardware', shopGstin: SHOP, taxInvoice: true, amount: 1180, gstAmount: 180, paidBy: 'employee', lines: [{ id: '$lB', rate: 1000, gst_rate: 18 }] },
      label: 'Mini enters the tax invoice: ₹1,000 + GST 18 % = ₹1,180, with the shop\'s GSTIN', working: '1,000 × 18 % = 180; 1,000 + 180 = 1,180' },
    { id: 'b-store', as: L.store, do: 'quick.store', with: { id: '$qB', lines: [{ id: '$lB', outcome: 'used' }] }, label: 'Kumar records the bearing as used up' },

    // ---------------------------------------------------------------- A and B recorded by Accounts
    { id: 'a-acc', as: L.acct, do: 'quick.account', with: { id: '$qA' }, keep: { stA3: 'status' }, label: 'Biju records Ravi\'s bill: Dr expense ₹1,500 / Cr owed to employees ₹1,500', expect: { vars: { stA3: 'accounted' } } },
    { id: 'b-acc', as: L.acct, do: 'quick.account', with: { id: '$qB' }, label: 'Biju records Mini\'s bill: Dr expense ₹1,000, input GST ₹180 / Cr owed ₹1,180' },
    { id: 'owed-1', as: L.acct, do: '@ledger', with: { key: 'ledger.employee_purchases' }, keep: { owed1: 'balance' }, label: 'Read Owed to employees for purchases', working: '1,500 + 1,180 = 2,680 owed (a credit: −2,680)', expect: { vars: { owed1: -2680 } } },

    // ---------------------------------------------------------------- C: an emergency at night, its bill 25 hours late
    { id: 'night', as: 'dt', do: '@clock', with: { at: day(1) + 'T22:30' }, label: 'The clock moves to 10:30 pm tomorrow' },
    { id: 'c-save', as: PH.mini, do: 'quick.save', with: { kind: 'emergency', approverId: '$thomas', purposeKind: 'repair', reason: 'Lorry will not start near Chathannoor; battery dead', assetNote: 'Lorry KL-02-CD-2222', lines: [{ description: 'Battery charger', uom: 'NOS', qty: 1, estRate: 2400 }] }, keep: { qC: 'id', noC: 'no' },
      label: 'At 10:30 pm Mini raises an emergency: a battery charger, about ₹2,400, Thomas to confirm', note: 'An emergency need not wait for the approval: Thomas is told at once.' },
    lines('c-get', PH.mini, 'qC', 'lC'),
    ...decide('c-ok', 'Thomas', PH.thomas, 'qC', 'approve', 'Thomas confirms it from his phone'),
    { id: 'late', as: 'dt', do: '@clock', with: { hours: 25 }, label: '25 hours pass without the bill' },
    { id: 'c-bill', as: PH.mini, do: 'quick.bill', with: { id: '$qC', billNo: 'AE-9', billDate: day(1), shopName: 'Auto Electricals Chathannoor', shopPhone: '0474 2590909', amount: 2400, gstAmount: 0, paidBy: 'employee', lines: [{ id: '$lC', rate: 2400 }] }, keep: { lateC: 'late', blkC: 'blocked' },
      label: 'Mini enters the bill (dated the night she bought it)', working: '25 hours > quick.bill_hours 24: taken, but late and blocked', expect: { vars: { lateC: true, blkC: true } } },
    { id: 'c-again', as: PH.mini, do: 'quick.save', with: { kind: 'emergency', approverId: '$thomas', purposeKind: 'repair', reason: 'Wiper', assetNote: 'Lorry KL-02-CD-2222', lines: [{ description: 'Wiper blade', uom: 'NOS', qty: 1, estRate: 300 }] }, label: 'Mini tries to raise another', expect: { ok: false, message: 'until the late bill is reviewed' } },
    { id: 'c-unb3', as: PH.thomas, do: 'quick.unblock', with: { id: '$qC', reason: 'Phone was dead' }, label: 'Thomas (L3) tries to lift the block', expect: { ok: false } },
    { id: 'c-unb', as: L.sales, do: 'quick.unblock', with: { id: '$qC', reason: 'Her phone was dead that night; the bill is in order' }, label: 'Sunil, a senior manager (L2), lifts the block with a reason' },
    { id: 'c-store', as: L.store, do: 'quick.store', with: { id: '$qC', lines: [{ id: '$lC', outcome: 'asset', holderId: '$mini', serials: 'BC-7781' }] }, label: 'Kumar records the charger as Mini\'s employee asset, serial BC-7781' },
    { id: 'c-asset', as: L.hr, do: '@count', with: { table: 'hr.asset_issue', field: 'employee_id', value: '$miniEmp' }, keep: { assets: 'count' }, label: 'Count the assets on Mini\'s employee record', expect: { vars: { assets: 1 } } },
    { id: 'c-acc', as: L.acct, do: 'quick.account', with: { id: '$qC' }, label: 'Biju records it: Dr expense ₹2,400 / Cr owed ₹2,400' },
    { id: 'c-review', as: L.phead, do: 'quick.review', with: { id: '$qC', note: 'Battery was four years old; replace lorry batteries at three years' }, label: 'Prakash, the Purchase head, reviews it (Thomas has no line manager here)' },

    // ---------------------------------------------------------------- D: an emergency the company pays
    { id: 'd-save', as: PH.ravi, do: 'quick.save', with: { kind: 'emergency', approverId: '$thomas', purposeKind: 'repair', reason: 'Tipper hydraulic hose burst at the quarry', assetNote: 'Lorry KL-02-AB-1111', lines: [{ description: 'Hydraulic hose 1 inch', uom: 'NOS', qty: 1, estRate: 11800 }] }, keep: { qD: 'id' }, label: 'Ravi raises an emergency: a hydraulic hose, about ₹11,800' },
    lines('d-get', PH.ravi, 'qD', 'lD'),
    { id: 'd-emp', as: PH.ravi, do: 'quick.bill', with: { id: '$qD', billNo: 'KH-55', billDate: day(2), shopName: 'Kollam Hydraulics', shopGstin: SHOP2, taxInvoice: true, amount: 11800, gstAmount: 1800, paidBy: 'employee', lines: [{ id: '$lD', rate: 10000, gst_rate: 18 }] }, label: 'Ravi says he paid ₹11,800 himself', working: '11,800 > quick.company_pays_above 10,000: the company pays the shop', expect: { ok: false, message: 'company pays' } },
    { id: 'd-bill', as: PH.ravi, do: 'quick.bill', with: { id: '$qD', billNo: 'KH-55', billDate: day(2), shopName: 'Kollam Hydraulics', shopGstin: SHOP2, taxInvoice: true, amount: 11800, gstAmount: 1800, paidBy: 'company', lines: [{ id: '$lD', rate: 10000, gst_rate: 18 }] }, label: 'Ravi enters the bill, to be paid by the company: ₹10,000 + 18 % = ₹11,800' },
    ...decide('d-ok', 'Thomas', PH.thomas, 'qD', 'approve', 'Thomas confirms it'),
    { id: 'd-store', as: L.store, do: 'quick.store', with: { id: '$qD', gateRef: 'GATE-55', lines: [{ id: '$lD', outcome: 'used' }] }, label: 'Kumar records the hose as used up' },
    { id: 'd-banks', as: L.accm, do: 'quick.get', with: { id: '$qD' }, keep: { bank: 'banks[cash=false].id' }, label: 'Latha opens it and picks the bank account' },
    { id: 'd-nobank', as: L.accm, do: 'quick.account', with: { id: '$qD' }, label: 'Latha tries to record it without naming the bank', expect: { ok: false, message: 'bank' } },
    { id: 'd-acc', as: L.accm, do: 'quick.account', with: { id: '$qD', bankAccountId: '$bank' }, label: 'Latha records it paid to the shop: Dr expense ₹10,000, input GST ₹1,800 / Cr bank ₹11,800' },
    { id: 'd-review', as: L.phead, do: 'quick.review', with: { id: '$qD', note: 'Hose was old; check hoses every month' }, keep: { stD: 'status' }, label: 'Prakash reviews it: paid by the company and reviewed, it closes', expect: { vars: { stD: 'closed' } } },
    { id: 'd-row', as: L.accm, do: '@row', with: { table: 'purchase.quick_purchase', id: '$qD' }, keep: { stDrow: 'status' }, label: 'Read the purchase', expect: { vars: { stDrow: 'closed' } } },

    // ---------------------------------------------------------------- repaying: A by bank, B and C with Mini's salary
    { id: 'owed-2', as: L.acct, do: '@ledger', with: { key: 'ledger.employee_purchases' }, keep: { owed2: 'balance' }, label: 'Read Owed to employees for purchases', working: '1,500 + 1,180 + 2,400 = 5,080 (D was paid by the company: nothing owed)', expect: { vars: { owed2: -5080 } } },
    { id: 'gst-in', as: L.acct, do: '@ledger', with: { key: 'ledger.cgst_input' }, keep: { cgst: 'balance' }, label: 'Read input CGST', working: '(180 + 1,800) ÷ 2 = 990 (shops in Kerala: CGST and SGST)', expect: { vars: { cgst: 990 } } },
    { id: 'gst-in2', as: L.acct, do: '@ledger', with: { key: 'ledger.sgst_input' }, keep: { sgst: 'balance' }, label: 'Read input SGST', expect: { vars: { sgst: 990 } } },
    { id: 'a-pay', as: L.acct, do: 'quick.repay', with: { ids: ['$qA'], way: 'bank', bankAccountId: '$bank', ref: 'NEFT-0451' }, label: 'Biju repays Ravi ₹1,500 by bank' },
    { id: 'a-row', as: L.acct, do: '@row', with: { table: 'purchase.quick_purchase', id: '$qA' }, keep: { stA4: 'status' }, label: 'Read Ravi\'s spot: repaid, so closed', expect: { vars: { stA4: 'closed' } } },
    { id: 'bc-pay', as: L.acct, do: 'quick.repay', with: { ids: ['$qB', '$qC'], way: 'salary' }, label: 'Biju marks Mini\'s two purchases to be repaid with her salary' },
    { id: 'owed-3', as: L.acct, do: '@ledger', with: { key: 'ledger.employee_purchases' }, keep: { owed3: 'balance' }, label: 'Read Owed to employees for purchases', working: '5,080 − 1,500 = 3,580, waiting for the payroll', expect: { vars: { owed3: -3580 } } },
    { id: 'sal', as: L.hr, do: 'pay.salarySave', with: { employeeId: '$miniEmp', from: '2026-04-01', components: { BASIC: 20000, HRA: 8000 }, reason: 'joining', regime: 'new' }, keep: { salId: 'salaries.0.id', salVer: 'salaries.0.version' }, label: 'HR enters Mini\'s salary' },
    { id: 'sal-ok', as: L.owner, do: 'pay.salaryDecide', with: { id: '$salId', version: '$salVer', decision: 'approve' }, label: 'The owner approves it' },
    { id: 'calc', as: L.hr, do: 'pay.calc', with: { period: prevMonth }, keep: { run: 'run.id', runV: 'run.version' }, label: 'HR calculates the payroll of ' + prevMonth, note: 'Mini\'s payslip adds "Purchases repaid ₹3,580" to her net pay, outside gross.' },
    { id: 'p-appr', as: L.accm, do: 'pay.approve', with: { id: '$run', version: '$runV' }, keep: { runV2: 'run.version' }, label: 'Latha approves the payroll' },
    { id: 'p-auth', as: L.hr, do: 'pay.authorise', with: { id: '$run', version: '$runV2' }, keep: { runV3: 'run.version' }, label: 'HR releases the payslips' },
    { id: 'p-post', as: L.accm, do: 'pay.post', with: { id: '$run', version: '$runV3' }, label: 'Latha posts the payroll: Dr owed to employees ₹3,580' },
    { id: 'owed-4', as: L.acct, do: '@ledger', with: { key: 'ledger.employee_purchases' }, keep: { owed4: 'balance' }, label: 'Read Owed to employees for purchases', working: '3,580 − 3,580 = 0', expect: { vars: { owed4: 0 } } },
    { id: 'b-row', as: L.acct, do: '@row', with: { table: 'purchase.quick_purchase', id: '$qB' }, keep: { stB: 'status' }, label: 'Mini\'s spot: repaid with the salary, closed', expect: { vars: { stB: 'closed' } } },
    { id: 'c-row', as: L.acct, do: '@row', with: { table: 'purchase.quick_purchase', id: '$qC' }, keep: { stC: 'status' }, label: 'Mini\'s emergency: repaid and reviewed, closed', expect: { vars: { stC: 'closed' } } },

    // ---------------------------------------------------------------- the store takes the tarpaulin back
    { id: 'a-locs', as: L.store, do: 'quick.get', with: { id: '$qA' }, keep: { loc: 'locs.0.id' }, label: 'Kumar opens Ravi\'s spot: Take it back' },
    { id: 'a-back', as: L.store, do: 'quick.takeBack', with: { lineId: '$lA', locId: '$loc' }, label: 'Kumar takes the tarpaulin back into the store: Dr stock ₹1,500 / Cr expense ₹1,500' },
    { id: 'a-stock', as: L.store, do: '@stock', with: { itemId: '$tarp' }, keep: { tq: 'qty', tv: 'value' }, label: 'Read the stock of Tarpaulin 10x12', working: '1 at the bill\'s ₹1,500', expect: { vars: { tq: 1, tv: 1500 } } },
    { id: 'a-twice', as: L.store, do: 'quick.takeBack', with: { lineId: '$lA', locId: '$loc' }, label: 'Kumar tries to take it back again', expect: { ok: false } },
    { id: 'reg', as: L.phead, do: 'registers.run', with: { id: 'quick', from: day(0), to: day(2) }, keep: { regRows: 'rows.length' }, label: 'Prakash runs register 10.29 Quick purchases', expect: { vars: { regRows: 4 } } }
  ]
};
