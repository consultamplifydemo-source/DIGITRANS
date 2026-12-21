/**
 * Drop 10.1 (design work/drop10/accounts-design.md): chart of accounts, opening balances, vouchers and expense bills.
 * - Chart of accounts: ledger groups and ledgers as a tree, each on a line of Schedule III (Division I); a ledger may name its own
 *   line, else its group's (or the nearest group up). Control, tax and stock ledgers take no vouchers (the documents post there);
 *   ledgers the settings point at are kept by DigiTrans (renamed or regrouped, never stopped).
 * - Opening balances at one cut-over date: each save posts an opening voucher (OB) of only the changes, balanced to ledger.opening
 *   (3100); customers, vendors and stock come from the opening dues and opening stock already posted against the same ledger, so
 *   when everything is in, 3100 is nil.
 * - Vouchers: journal (MJ), contra (CT), payment to ledgers (BP), receipt from ledgers (BR); expense bills without an order (EB) with
 *   GST (input credit allowed or blocked), reverse charge and TDS, payable by the vendor's payment term. Raised by one person, posted
 *   by another (fin.voucher.post); above the poster's tier (approval type 'voucher') it waits in Approvals and approving posts it.
 */
var ACCOUNTS_ACTIONS = {
  'coa.get': { any: ['mdm.ledger.edit', 'mdm.ledger.create', 'fin.voucher.create', 'fin.voucher.post', 'fin.voucher.view'], fn: function (p, u) { return apiCoaGet_(p, u); } },
  'coa.groupSave': { any: ['mdm.ledger_group.create', 'mdm.ledger_group.edit'], fn: function (p, u) { return apiCoaGroupSave_(p, u); } },
  'coa.ledgerSave': { any: ['mdm.ledger.create', 'mdm.ledger.edit'], fn: function (p, u) { return apiCoaLedgerSave_(p, u); } },
  'banks.save': { any: ['mdm.bank_account.create', 'mdm.bank_account.edit'], fn: function (p, u) { return apiBankSave_(p, u); } },   // Drop 19.13
  'banks.list': { any: ['mdm.bank_account.create', 'mdm.bank_account.edit'], fn: function (p, u) { return apiBanksList_(p, u); } },   // ABTEC 12 Dec 2026: Pay vendors › Our bank accounts, without the chart of accounts
  'opening.get': { any: ['fin.voucher.post', 'fin.voucher.view'], fn: function (p, u) { return apiOpeningGet_(p, u); } },
  'opening.save': { p: 'fin.voucher.post', fn: function (p, u) { return apiOpeningSave_(p, u); } },
  'vouchers.list': { any: ['fin.voucher.view', 'fin.voucher.create', 'fin.voucher.post'], fn: function (p, u) { return apiVoucherList_(p, u); } },
  'vouchers.lookups': { p: 'fin.voucher.create', fn: function (p, u) { return apiVoucherLookups_(p, u); } },
  'vouchers.get': { any: ['fin.voucher.view', 'fin.voucher.create', 'fin.voucher.post'], fn: function (p, u) { return apiVoucherGet_(p, u); } },
  'vouchers.save': { p: 'fin.voucher.create', fn: function (p, u) { return apiVoucherSave_(p, u); } },
  'vouchers.post': { p: 'fin.voucher.post', fn: function (p, u) { return apiVoucherPost_(p, u); } },
  'vouchers.cancel': { any: ['fin.voucher.create', 'fin.voucher.post'], fn: function (p, u) { return apiVoucherCancel_(p, u); } },
  'vouchers.reverse': { p: 'fin.voucher.create', fn: function (p, u) { return apiVoucherReverse_(p, u); } },
  'vouchers.file': { any: ['fin.voucher.view', 'fin.voucher.create', 'fin.voucher.post'], fn: function (p, u) { return apiVoucherFile_(p, u); } }
};

/** Ledger types the documents keep: no voucher posts to them (nor can that be switched on). */
var ACC_CONTROL_ = ['receivable_control', 'payable_control', 'stock', 'tax', 'grni', 'wip', 'customer_advance', 'vendor_advance', 'employee_advance', 'employee_payable',
  'inter_company', 'inter_branch', 'accumulated_depreciation', 'fixed_asset', 'payroll', 'marketplace_clearing', 'unbilled_revenue', 'customer_deposit'];
/** Ledgers whose opening balances come from their own lists (opening dues, opening stock), not from the opening trial balance. */
var ACC_FROM_LISTS_ = ['receivable_control', 'payable_control', 'stock'];
/** Schedule III (Division I) lines a group or ledger may be put on, by its nature. */
var SCH3_BY_NATURE_ = {
  equity: ['share_capital', 'other_equity'],
  liability: ['lt_borrowings', 'deferred_tax_liability', 'other_lt_liabilities', 'lt_provisions', 'st_borrowings', 'trade_payables', 'other_current_liabilities', 'st_provisions'],
  asset: ['ppe', 'cwip', 'intangible_assets', 'nc_investments', 'deferred_tax_asset', 'lt_loans_advances', 'other_nc_assets', 'current_investments', 'inventories', 'trade_receivables', 'cash_bank', 'st_loans_advances', 'other_current_assets'],
  income: ['revenue_operations', 'other_income'],
  expense: ['materials_consumed', 'employee_benefits', 'finance_costs', 'depreciation', 'other_expenses', 'tax_expense']
};
var VOUCHER_DOC_ = { journal: 'journal_voucher', contra: 'contra_voucher', payment: 'payment_voucher', receipt: 'receipt_voucher', expense_bill: 'expense_bill', opening: 'opening_balance' };
var VOUCHER_JTYPE_ = { journal: 'journal', contra: 'contra', payment: 'payment', receipt: 'receipt', expense_bill: 'purchase', opening: 'opening' };

/* ---------------------------------------------------------------- helpers */
/** Ledgers the settings point at (ledger.sales, ledger.cogs …): kept by DigiTrans. */
function dtLedgerRefs_(user) {
  var m = {}; Store.find('cfg.settings', function (s) { return s.company_id === user.companyId && /^ledger\./.test(s.key) && s.value; }).forEach(function (s) { m[s.value] = s.key; });
  return m;
}
/** Balance (debit − credit) of every ledger from the journals; only the opening journals when asked. */
function dtLedgerBalances_(user, openingOnly) {
  var je = null;
  if (openingOnly) { je = {}; Store.find('fin.journal_entry', function (e) { return e.voucher_type === 'opening'; }).forEach(function (e) { je[e.id] = true; }); }
  var b = {}, skip = {}, pl = {};
  if (!openingOnly) {   // Drop 10.8: income and expense ledgers show this financial year only
    var byG = dtLedgerGroupsById_(user), fs = dtFyNow_(user), start = fs ? dtDay_(fs.start_date) : null;
    Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).forEach(function (l) { var n = dtLedgerNature_(byG, l); if (n === 'income' || n === 'expense') pl[l.id] = true; });
    if (start) Store.find('fin.journal_entry', function (e) { return e.voucher_type === 'closing' || dtDay_(e.posting_date) < start; }).forEach(function (e) { skip[e.id] = true; });
  }
  Store.find('fin.journal_line', function (l) { return (!je || je[l.journal_entry_id]) && !(pl[l.ledger_id] && skip[l.journal_entry_id]); }).forEach(function (l) { b[l.ledger_id] = Ledger.r2((b[l.ledger_id] || 0) + dtNum_(l.debit) - dtNum_(l.credit)); });
  return b;
}
function dtLedgerGroupsById_(user) { var m = {}; Store.find('mdm.ledger_group', function (g) { return g.company_id === user.companyId; }).forEach(function (g) { m[g.id] = g; }); return m; }
/** The Schedule III line of a group: its own, else the nearest group up that has one. */
function dtGroupLine_(byG, gid) { var g = byG[gid], n = 0; while (g && n++ < 20) { if (g.sch3_line) return g.sch3_line; g = byG[g.parent_id]; } return ''; }
function dtLedgerNature_(byG, led) { return (byG[led.ledger_group_id] || {}).nature || ''; }
/** A voucher may post to this ledger. */
function dtVoucherAllowed_(led) { return !!led && led.status !== 'stopped' && dtBool_(led.allow_manual_posting) && ACC_CONTROL_.indexOf(led.ledger_type) < 0; }
function dtVoucherLines_(id) { return Store.find('fin.voucher_line', function (l) { return l.voucher_id === id && !l.deleted_at; }).sort(function (a, b) { return a.line_no - b.line_no; }); }

/* ---------------------------------------------------------------- chart of accounts */
function apiCoaGet_(p, user) {
  var refs = dtLedgerRefs_(user), bal = dtLedgerBalances_(user), byG = dtLedgerGroupsById_(user);
  var groups = Object.keys(byG).map(function (k) { return byG[k]; }).sort(function (a, b) { return dtNum_(a.sort_order) - dtNum_(b.sort_order) || String(a.name).localeCompare(b.name); });
  return {
    groups: groups.map(function (g) { return { id: g.id, version: g.version, name: g.name, parentId: g.parent_id || '', nature: g.nature, sch3: g.sch3_line || '', sch3Eff: dtGroupLine_(byG, g.id), root: !g.parent_id }; }),
    ledgers: Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); }).map(function (l) {
      var control = ACC_CONTROL_.indexOf(l.ledger_type) >= 0;
      return { id: l.id, version: l.version, code: l.code, name: l.name, groupId: l.ledger_group_id, nature: dtLedgerNature_(byG, l), type: l.ledger_type, sch3: l.sch3_line || '',
        sch3Eff: l.sch3_line || dtGroupLine_(byG, l.ledger_group_id), manual: !control && dtBool_(l.allow_manual_posting), control: control, kept: !!refs[l.id],
        costCentre: dtBool_(l.cost_centre_required), status: l.status || 'active', note: l.note || '', balance: bal[l.id] || 0 };
    }),
    lines: SCH3_BY_NATURE_, canEdit: user.can('mdm.ledger.edit') || user.can('mdm.ledger.create'),
    banks: dtBankRows_(user, bal), canBank: user.can('mdm.bank_account.create') || user.can('mdm.bank_account.edit')   // Drop 19.13
  };
}

/* ---------------------------------------------------------------- Drop 19.13: bank and cash accounts */
var BANK_KINDS_ = ['current', 'savings', 'overdraft', 'cash_credit', 'cash', 'upi_wallet'], BANK_LIMITED_ = ['overdraft', 'cash_credit'];
/** The accounts with their balance and what is left: for an overdraft or cash credit the limit plus the balance, else the balance. */
function dtBankRows_(user, bal) {
  return Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) {
    var l = Store.get('mdm.ledger', b.ledger_id) || {}, lim = BANK_LIMITED_.indexOf(b.account_kind) >= 0 ? dtNum_(b.limit_amount) : 0, bl = Ledger.r2(bal[b.ledger_id] || 0);
    return { id: b.id, version: b.version, name: l.name || b.bank_name || '', code: l.code || '', kind: b.account_kind, bankName: b.bank_name || '', branch: b.branch_name || '', last4: b.account_no_last4 || '', ifsc: b.ifsc || '', upi: b.upi_id || '',
      defaultReceipt: dtBool_(b.is_default_receipt), limit: lim, balance: bl, available: Ledger.r2(lim + bl),
      layout: b.account_kind === 'cash' || typeof dtBankLayout_ !== 'function' ? null : dtBankLayout_(b), customLayout: !!b.payment_file_layout };   // Drop 19.70
  }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); });
}
/** banks.save {id?, version, name, kind, bank_name, branch_name, account_no, account_no_confirm, ifsc, upi_id, is_default_receipt, limit_amount}: a new one gets its own ledger. */
function apiBankSave_(p, user) {
  var old = p.id ? Store.get('mdm.bank_account', p.id) : null; if (p.id && (!old || old.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!user.can(old ? 'mdm.bank_account.edit' : 'mdm.bank_account.create')) throw new DtError('no_access', 'msg.no_access');
  var errs = [], name = String(p.name || '').trim(), kind = old ? (p.kind || old.account_kind) : p.kind, lim = dtNum_(p.limit_amount), ifsc = String(p.ifsc || '').toUpperCase().replace(/\s+/g, ''), acc = String(p.account_no || '').replace(/[\s-]/g, '').toUpperCase();
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (BANK_KINDS_.indexOf(kind) < 0) errs.push({ field: 'kind', message: 'Pick the kind of account' });
  if (old && (old.account_kind === 'cash') !== (kind === 'cash')) errs.push({ field: 'kind', message: 'A cash account stays cash, a bank account stays a bank account' });
  if (lim < 0) errs.push({ field: 'limit_amount', message: 'Enter the limit as a positive amount' }); else if (lim > 0 && BANK_LIMITED_.indexOf(kind) < 0) errs.push({ field: 'limit_amount', message: 'A limit is only for overdraft and cash credit accounts' });
  if (ifsc && !IFSC_RE.test(ifsc)) errs.push({ field: 'ifsc', message: 'Check the IFSC: 4 letters, 0, then 6 letters or digits' });
  if (acc && acc.indexOf('*') < 0) { if (!/^[A-Z0-9]{6,20}$/.test(acc)) errs.push({ field: 'account_no', message: 'Check the account number' }); else if (String(p.account_no_confirm || '').replace(/[\s-]/g, '').toUpperCase() !== acc) errs.push({ field: 'account_no_confirm', message: 'The two account numbers are not the same' }); } else acc = '';
  var dupName = Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && String(l.name).toLowerCase() === name.toLowerCase() && (!old || l.id !== old.ledger_id); }).length; if (name && dupName) errs.push({ field: 'name', message: 'A ledger with this name exists' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { account_kind: kind, bank_name: String(p.bank_name || '').trim(), branch_name: String(p.branch_name || '').trim(), ifsc: ifsc, upi_id: String(p.upi_id || '').trim(), is_default_receipt: kind !== 'cash' && !!p.is_default_receipt, limit_amount: BANK_LIMITED_.indexOf(kind) >= 0 ? lim : '' };
  if (acc) { row.account_no = Crypto.enc(acc); row.account_no_last4 = acc.slice(-4); }
  Tx.run(old ? 'bank_edit' : 'bank_create', user, function (tx) {
    if (row.is_default_receipt) Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && dtBool_(b.is_default_receipt) && (!old || b.id !== old.id); }).forEach(function (b) { tx.update('mdm.bank_account', b.id, { is_default_receipt: false }); });
    if (old) { var l = Store.get('mdm.ledger', old.ledger_id); if (l && !dtSameText_(l.name, name, user.companyId)) tx.update('mdm.ledger', l.id, { name: name }); tx.update('mdm.bank_account', old.id, row, p.version); return; }
    var type = kind === 'cash' ? 'cash' : 'bank', same = Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && l.ledger_type === type; }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); })[0]
      || Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && (l.ledger_type === 'bank' || l.ledger_type === 'cash'); })[0];
    if (!same) throw new DtError('invalid', 'There is no bank or cash group in the Chart of accounts');
    var taken = {}; Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).forEach(function (l) { taken[String(l.code)] = true; });
    var code = Number(same.code) || 1210; do { code++; } while (taken[String(code)]);
    var led = tx.insert('mdm.ledger', { code: String(code), name: name, ledger_group_id: same.ledger_group_id, ledger_type: type, sch3_line: same.sch3_line || '', cost_centre_required: false, allow_manual_posting: true, status: 'active', note: '' });
    tx.insert('mdm.bank_account', Object.assign({ ledger_id: led.id }, row));
  });
  return p.only ? apiBanksList_(p, user) : apiCoaGet_({}, user);   // only: the bank accounts screen of Pay vendors
}
/** banks.list: our bank and cash accounts alone (Pay vendors › Our bank accounts), for a company whose chart of accounts is hidden. */
function apiBanksList_(p, user) {
  return { banks: dtBankRows_(user, dtLedgerBalances_(user)), canBank: user.can('mdm.bank_account.create') || user.can('mdm.bank_account.edit') };
}
/**
 * Inside Ledger.post: money going out of a bank or cash account beyond its overdraft or cash credit limit (or below nil when it has none).
 * Setting bank.overdraw: off; warn (a note with the save); block (refused). The balance is what is posted so far plus this entry.
 */
function dtBankLimitCheck_(user, lines) {
  var mode = dtSetting_(user, 'bank.overdraw', 'warn'); if (mode === 'off' || !Config.has('mdm.bank_account')) return;
  var net = {}; lines.forEach(function (l) { net[l.ledger_id] = Ledger.r2((net[l.ledger_id] || 0) + dtNum_(l.credit) - dtNum_(l.debit)); });
  Object.keys(net).forEach(function (lid) {
    if (!(net[lid] > 0.005)) return;
    var b = Store.find('mdm.bank_account', function (x) { return x.ledger_id === lid; })[0]; if (!b) return;
    var bal = Store.find('fin.journal_line', function (x) { return x.ledger_id === lid; }).reduce(function (s, x) { return s + dtNum_(x.debit) - dtNum_(x.credit); }, 0);
    var lim = BANK_LIMITED_.indexOf(b.account_kind) >= 0 ? dtNum_(b.limit_amount) : 0, after = Ledger.r2(bal - net[lid]); if (after >= -lim - 0.005) return;
    var nm = (Store.get('mdm.ledger', lid) || {}).name || b.bank_name, over = Ledger.r2(-lim - after), amt = '₹' + over.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    var msg = lim ? nm + ' goes ' + amt + ' beyond its limit of ₹' + lim.toLocaleString('en-IN') : nm + ' goes below nil by ' + amt;
    if (mode === 'block') throw new DtError('invalid', 'invalid', [{ field: 'bank_account_id', message: msg + ': not saved. Bring money in first, or ask Accounts' }]);
    dtNote_(msg + '. Check the account.');
  });
}

/** p: {id?, version, name, parent_id, sch3_line}. A group takes its parent's nature; the five main groups stay at the top. */
function apiCoaGroupSave_(p, user) {
  var old = p.id ? Store.get('mdm.ledger_group', p.id) : null;
  if (p.id && !old) throw new DtError('not_found', 'Not found');
  if (!user.can(old ? 'mdm.ledger_group.edit' : 'mdm.ledger_group.create')) throw new DtError('no_access', 'msg.no_access');
  var errs = [], name = String(p.name || '').trim(), byG = dtLedgerGroupsById_(user), root = old && !old.parent_id;
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  var parent = !root && p.parent_id ? byG[p.parent_id] : null;
  if (root && p.parent_id) errs.push({ field: 'parent_id', message: 'The five main groups stay at the top' });
  if (!root && !parent) errs.push({ field: 'parent_id', message: 'Pick the group it sits under' });
  var nature = root ? old.nature : (parent || {}).nature;
  if (old && !root && parent && parent.nature !== old.nature) errs.push({ field: 'parent_id', message: 'It can move only under a group of the same kind (' + dtOptLabel_(old.nature).toLowerCase() + ')' });
  if (old && parent) { var g = parent, n = 0; while (g && n++ < 20) { if (g.id === old.id) { errs.push({ field: 'parent_id', message: 'A group cannot sit under itself' }); break; } g = byG[g.parent_id]; } }
  if (p.sch3_line && (SCH3_BY_NATURE_[nature] || []).indexOf(p.sch3_line) < 0) errs.push({ field: 'sch3_line', message: 'That Schedule III line is not for ' + dtOptLabel_(nature).toLowerCase() });
  if (Object.keys(byG).some(function (k) { return k !== (old && old.id) && String(byG[k].name).toLowerCase() === name.toLowerCase(); })) errs.push({ field: 'name', message: 'There is a group with that name already' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('coa_group', user, function (tx) {
    if (old) tx.update('mdm.ledger_group', old.id, root ? { name: name, sch3_line: p.sch3_line || '' } : { name: name, parent_id: parent.id, sch3_line: p.sch3_line || '' }, p.version);
    else {
      var kids = Object.keys(byG).filter(function (k) { return byG[k].parent_id === parent.id; }).length;
      tx.insert('mdm.ledger_group', { name: name, parent_id: parent.id, nature: nature, sort_order: dtNum_(parent.sort_order) * 10 + kids + 1, sch3_line: p.sch3_line || '' });
    }
  });
  return apiCoaGet_({}, user);
}

/** p: {id?, version, code, name, ledger_group_id, sch3_line, allow_manual_posting, cost_centre_required, status, note}. */
function apiCoaLedgerSave_(p, user) {
  var old = p.id ? Store.get('mdm.ledger', p.id) : null;
  if (p.id && !old) throw new DtError('not_found', 'Not found');
  if (!user.can(old ? 'mdm.ledger.edit' : 'mdm.ledger.create')) throw new DtError('no_access', 'msg.no_access');
  var errs = [], code = String(p.code || '').trim(), name = String(p.name || '').trim(), byG = dtLedgerGroupsById_(user), grp = byG[p.ledger_group_id];
  var type = old ? old.ledger_type : 'general', control = ACC_CONTROL_.indexOf(type) >= 0, kept = old ? !!dtLedgerRefs_(user)[old.id] : false;
  if (!code) errs.push({ field: 'code', message: 'msg.required' });
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (!grp) errs.push({ field: 'ledger_group_id', message: 'Pick its group' });
  if (code && Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && String(l.code) === code && l.id !== (old && old.id); }).length) errs.push({ field: 'code', message: 'Code ' + code + ' is taken' });
  var used = old ? Store.find('fin.journal_line', function (l) { return l.ledger_id === old.id; }).length > 0 : false;
  if (old && grp && used && (byG[old.ledger_group_id] || {}).nature !== grp.nature) errs.push({ field: 'ledger_group_id', message: 'It has postings: move it only under a group of the same kind' });
  if (grp && p.sch3_line && (SCH3_BY_NATURE_[grp.nature] || []).indexOf(p.sch3_line) < 0) errs.push({ field: 'sch3_line', message: 'That Schedule III line is not for ' + dtOptLabel_(grp.nature).toLowerCase() });
  var stop = p.status === 'stopped' && (!old || old.status !== 'stopped');
  if (stop) {
    if (control || kept) errs.push({ field: 'status', message: 'Documents post to this ledger: it cannot be stopped' });
    else if (old && Math.abs(dtLedgerBalances_(user)[old.id] || 0) >= 0.005) errs.push({ field: 'status', message: 'Bring its balance to nil first' });
    else if (old && Store.find('mdm.bank_account', function (b) { return b.ledger_id === old.id; }).length) errs.push({ field: 'status', message: 'A bank or cash account uses it' });
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { code: code, name: name, ledger_group_id: grp.id, sch3_line: p.sch3_line || '', cost_centre_required: !!p.cost_centre_required,
    allow_manual_posting: control ? false : p.allow_manual_posting !== false, status: p.status === 'stopped' ? 'stopped' : 'active', note: String(p.note || '').trim() };
  Tx.run('coa_ledger', user, function (tx) {
    if (old) tx.update('mdm.ledger', old.id, row, p.version);
    else tx.insert('mdm.ledger', Object.assign({ ledger_type: 'general' }, row));
  });
  return apiCoaGet_({}, user);
}

/* ---------------------------------------------------------------- opening balances */
function apiOpeningGet_(p, user) {
  var open = dtLedgerBalances_(user, true), byG = dtLedgerGroupsById_(user), opLed = Config.setting(user.companyId, 'ledger.opening', ''), names = dtNames_();
  return { cutover: Config.setting(user.companyId, 'accounts.cutover_date', ''), openingLedgerId: opLed, difference: Ledger.r2(open[opLed] || 0),
    ledgers: Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && l.id !== opLed && (l.status !== 'stopped' || open[l.id]); })
      .sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); }).map(function (l) {
        return { id: l.id, code: l.code, name: l.name, group: (byG[l.ledger_group_id] || {}).name || '', nature: dtLedgerNature_(byG, l), fromLists: ACC_FROM_LISTS_.indexOf(l.ledger_type) >= 0, opening: open[l.id] || 0 };
      }),
    vouchers: Store.find('fin.voucher', function (v) { return v.company_id === user.companyId && v.kind === 'opening' && v.status === 'posted'; })
      .sort(function (a, b) { return String(a.voucher_no).localeCompare(String(b.voucher_no)); }).map(function (v) { return { id: v.id, no: v.voucher_no, at: v.posted_at, by: names[v.posted_by] || '', total: dtNum_(v.total_value) }; }),
    canPost: user.can('fin.voucher.post') };
}
/**
 * p: {cutover, lines: [{ledger_id, debit, credit}]}: the opening balance wanted for each ledger. Posts one opening voucher with only the
 * changes from what is posted now, balanced to the opening ledger. The cut-over date is set by the first save and then stays.
 */
function apiOpeningSave_(p, user) {
  var cut = Config.setting(user.companyId, 'accounts.cutover_date', ''), errs = [], opLed = Ledger.setting(user, 'ledger.opening');
  var date = cut ? dtDay_(cut) : p.cutover ? dtDay_(p.cutover) : null;
  if (!date) throw new DtError('invalid', 'invalid', [{ field: 'cutover', message: 'Pick the cut-over date: the day DigiTrans takes over the books' }]);
  if (cut && p.cutover && dtYmd_(dtDay_(p.cutover)) !== dtYmd_(dtDay_(cut))) errs.push({ field: 'cutover', message: 'The cut-over date is ' + dtYmd_(dtDay_(cut)) + ' and stays' });
  Ledger.year(user, date);   // refused when no financial year holds the date
  var now = dtLedgerBalances_(user, true), deltas = [];
  (p.lines || []).forEach(function (x) {
    var led = Store.get('mdm.ledger', x.ledger_id); if (!led || led.company_id !== user.companyId || led.id === opLed) return;
    var want = Ledger.r2(dtNum_(x.debit) - dtNum_(x.credit)), d = Ledger.r2(want - (now[led.id] || 0));
    if (Math.abs(d) < 0.005) return;
    if (ACC_FROM_LISTS_.indexOf(led.ledger_type) >= 0) { errs.push({ field: 'l_' + led.id, message: led.name + ': enter it as opening dues or opening stock' }); return; }
    deltas.push({ led: led, d: d });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (!deltas.length) throw new DtError('invalid', 'Nothing changed');
  var net = Ledger.r2(deltas.reduce(function (s, x) { return s + x.d; }, 0)), total = Ledger.r2(deltas.reduce(function (s, x) { return s + Math.max(0, x.d); }, 0) + Math.max(0, -net)), res = {};
  Tx.run('opening_save', user, function (tx) {
    var v = tx.insert('fin.voucher', { voucher_no: Numbers.next(tx, user, VOUCHER_DOC_.opening, date), kind: 'opening', voucher_date: date, total_value: total, narration: 'Opening balances at ' + dtYmd_(date),
      status: 'posted', posted_by: user.id, posted_at: new Date() });
    var lines = deltas.map(function (x) { return { ledger_id: x.led.id, debit: x.d > 0 ? x.d : 0, credit: x.d < 0 ? -x.d : 0 }; });
    if (Math.abs(net) >= 0.005) lines.push({ ledger_id: opLed, debit: net < 0 ? -net : 0, credit: net > 0 ? net : 0 });
    lines.forEach(function (l, i) { tx.insert('fin.voucher_line', { voucher_id: v.id, line_no: i + 1, ledger_id: l.ledger_id, debit: l.debit, credit: l.credit }); });
    var je = Ledger.post(tx, user, { voucherType: 'opening', date: date, sourceTable: 'fin.voucher', sourceId: v.id, module: 'C1', narration: v.voucher_no + ' · Opening balances', lines: lines.map(function (l) { return Object.assign({}, l); }) });
    tx.update('fin.voucher', v.id, { journal_entry_id: je.id });
    tx.log('fin.voucher', v.id, 'post', 'Opening balances: ' + deltas.length + ' ledgers');
    if (!cut) {
      var row = Store.find('cfg.settings', function (s) { return s.company_id === user.companyId && s.key === 'accounts.cutover_date'; })[0];
      if (row) tx.update('cfg.settings', row.id, { value: dtYmd_(date) });
      else tx.insert('cfg.settings', { key: 'accounts.cutover_date', value: dtYmd_(date), module: 'C1', locked_by_digitrans: false });
    }
    res.no = v.voucher_no;
  });
  var out = apiOpeningGet_({}, user); out.posted = res.no; return out;
}

/* ---------------------------------------------------------------- vouchers and expense bills */
function apiVoucherLookups_(p, user) {
  var byG = dtLedgerGroupsById_(user), today = dtDay_();
  var ledgers = Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && dtVoucherAllowed_(l); }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); })
    .map(function (l) { return { id: l.id, code: l.code, name: l.name, nature: dtLedgerNature_(byG, l), costCentre: dtBool_(l.cost_centre_required), bank: l.ledger_type === 'bank' || l.ledger_type === 'cash' }; });
  return { ledgers: ledgers,
    banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, name: l.name || b.bank_name, kind: b.account_kind, ledgerId: b.ledger_id }; }),
    vendors: Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId && ['blacklisted', 'suspended'].indexOf(v.status) < 0; }).map(function (v) { var pt = dtParty_(v.party_id); return { partyId: pt.id, name: pt.name, gstin: pt.gstin || '', tds: v.tds_tax_code_id || '' }; })
      .filter(function (v) { return v.name; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    gst: Store.find('mdm.tax_code', function (t) { return (t.kind === 'gst' || t.kind === 'gst_nil') && (!t.valid_to || dtDay_(t.valid_to) >= today); }).map(function (t) { return { id: t.id, name: t.name, rate: dtNum_(t.gst_rate) }; }).sort(function (a, b) { return a.rate - b.rate; }),
    tds: Store.find('mdm.tax_code', function (t) { return t.kind === 'tds' && (!t.valid_to || dtDay_(t.valid_to) >= today); }).map(function (t) { return { id: t.id, name: t.name }; }),
    tdsOn: Config.setting(user.companyId, 'tds.enabled', 'no') === 'yes',
    costCentres: Store.find('mdm.cost_centre', function (c) { return c.company_id === user.companyId && c.status !== 'stopped'; }).map(function (c) { return { id: c.id, name: c.name }; }) };
}

/** Work out a voucher's lines from what was sent. Returns {head, lines}; adds to errs. */
function dtVoucherPlan_(user, kind, p, errs, oldId) {
  var date = dtDay_(p.voucher_date || new Date()), ledOk = function (id, i) {
    var led = Store.get('mdm.ledger', id);
    if (!led || led.company_id !== user.companyId) { errs.push({ field: 'line' + i, message: 'Pick a ledger' }); return null; }
    if (!dtVoucherAllowed_(led)) { errs.push({ field: 'line' + i, message: led.name + ': vouchers do not post to this ledger' }); return null; }
    return led;
  };
  var ccOk = function (led, x, i) { if (led && dtBool_(led.cost_centre_required) && !x.cost_centre_id) errs.push({ field: 'line' + i, message: led.name + ': pick a cost centre' }); };
  var bankOf = function (id, field) {
    var b = id ? Store.get('mdm.bank_account', id) : null;
    if (!b || b.company_id !== user.companyId) { errs.push({ field: field, message: 'Pick the cash or bank account' }); return null; }
    return b;
  };
  var head = { voucher_date: date, bank_account_id: '', party_id: '', vendor_bill_no: '', vendor_bill_date: '', reverse_charge: false, tds_tax_code_id: '', tds_amount: 0, taxable_value: 0, tax_total: 0, due_date: '' }, lines = [];
  if (kind === 'journal') {
    (p.lines || []).forEach(function (x, i) {
      var dr = Ledger.r2(dtNum_(x.debit)), cr = Ledger.r2(dtNum_(x.credit)); if (!x.ledger_id && !dr && !cr) return;
      var led = ledOk(x.ledger_id, i); if (!led) return;
      if (dr && cr) { errs.push({ field: 'line' + i, message: led.name + ': a line is a debit or a credit, not both' }); return; }
      if (!(dr > 0 || cr > 0)) { errs.push({ field: 'line' + i, message: led.name + ': enter the amount' }); return; }
      ccOk(led, x, i);
      lines.push({ ledger_id: led.id, debit: dr, credit: cr, cost_centre_id: x.cost_centre_id || '', narration: String(x.narration || '').trim() });
    });
    if (lines.length < 2) errs.push({ field: 'lines', message: 'A journal needs at least two lines' });
    var d = Ledger.r2(lines.reduce(function (s, l) { return s + l.debit; }, 0)), c = Ledger.r2(lines.reduce(function (s, l) { return s + l.credit; }, 0));
    if (lines.length >= 2 && Math.abs(d - c) >= 0.005) errs.push({ field: 'lines', message: 'Debits ₹' + d.toFixed(2) + ' and credits ₹' + c.toFixed(2) + ' do not agree' });
    head.total_value = d;
  } else if (kind === 'payment' || kind === 'receipt') {
    var bank = bankOf(p.bank_account_id, 'bank_account_id'), sum = 0;
    (p.lines || []).forEach(function (x, i) {
      var a = Ledger.r2(dtNum_(x.amount)); if (!x.ledger_id && !a) return;
      var led = ledOk(x.ledger_id, i); if (!led) return;
      if (bank && led.id === bank.ledger_id) { errs.push({ field: 'line' + i, message: 'That is the account the money ' + (kind === 'payment' ? 'leaves' : 'goes into') }); return; }
      if (!(a > 0)) { errs.push({ field: 'line' + i, message: led.name + ': enter the amount' }); return; }
      ccOk(led, x, i);
      lines.push({ ledger_id: led.id, debit: kind === 'payment' ? a : 0, credit: kind === 'receipt' ? a : 0, cost_centre_id: x.cost_centre_id || '', narration: String(x.narration || '').trim() });
      sum = Ledger.r2(sum + a);
    });
    if (!lines.length) errs.push({ field: 'lines', message: 'Enter at least one line' });
    if (bank) { head.bank_account_id = bank.id; lines.push({ ledger_id: bank.ledger_id, debit: kind === 'receipt' ? sum : 0, credit: kind === 'payment' ? sum : 0, cost_centre_id: '', narration: '' }); }
    head.total_value = sum;
  } else if (kind === 'contra') {
    var from = bankOf(p.bank_account_id, 'bank_account_id'), to = bankOf(p.to_bank_account_id, 'to_bank_account_id'), amt = Ledger.r2(dtNum_(p.amount));
    if (from && to && from.id === to.id) errs.push({ field: 'to_bank_account_id', message: 'Pick two different accounts' });
    if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
    if (from && to && amt > 0) { head.bank_account_id = from.id; lines = [{ ledger_id: to.ledger_id, debit: amt, credit: 0, cost_centre_id: '', narration: '' }, { ledger_id: from.ledger_id, debit: 0, credit: amt, cost_centre_id: '', narration: '' }]; }
    head.total_value = amt > 0 ? amt : 0;
  } else if (kind === 'expense_bill') {
    var pt = Store.get('mdm.party', p.party_id), vend = pt ? dtVendorByParty_(pt.id) : null, no = String(p.vendor_bill_no || '').trim();
    if (!vend || pt.company_id !== user.companyId) errs.push({ field: 'party_id', message: 'Pick the vendor' });
    else if (['blacklisted', 'suspended'].indexOf(vend.status) >= 0) errs.push({ field: 'party_id', message: pt.name + ' is ' + vend.status });
    if (!no) errs.push({ field: 'vendor_bill_no', message: 'Enter the bill number as printed' });
    if (!p.vendor_bill_date) errs.push({ field: 'vendor_bill_date', message: 'Enter the bill date' });
    var billDate = p.vendor_bill_date ? dtDay_(p.vendor_bill_date) : date;
    if (vend && no) {
      var fy = Ledger.year(user, billDate), from0 = new Date(fy.start_date), up = no.toUpperCase();
      var seen = Store.find('purchase.supplier_bill', function (x) { return x.vendor_party_id === pt.id && String(x.vendor_bill_no).toUpperCase() === up && x.status !== 'cancelled' && new Date(x.vendor_bill_date) >= from0; }).length
        || Store.find('purchase.landed_cost', function (x) { return x.charge_party_id === pt.id && String(x.vendor_bill_no).toUpperCase() === up && x.status !== 'cancelled' && new Date(x.vendor_bill_date) >= from0; }).length
        || Store.find('fin.voucher', function (x) { return x.kind === 'expense_bill' && x.id !== oldId && x.party_id === pt.id && String(x.vendor_bill_no).toUpperCase() === up && x.status !== 'cancelled' && new Date(x.vendor_bill_date) >= from0; }).length;
      if (seen) errs.push({ field: 'vendor_bill_no', message: 'Bill ' + no + ' from ' + pt.name + ' is already entered this year' });
    }
    var rcm = !!p.reverse_charge, intra = !pt || !dtVendorState_(pt.id) || dtVendorState_(pt.id) === dtBranchState_(user), taxable = 0, tax = 0;
    (p.lines || []).forEach(function (x, i) {
      var a = Ledger.r2(dtNum_(x.amount)); if (!x.ledger_id && !a) return;
      var led = ledOk(x.ledger_id, i); if (!led) return;
      var nat = (dtLedgerGroupsById_(user)[led.ledger_group_id] || {}).nature;
      if (nat !== 'expense' && nat !== 'asset') { errs.push({ field: 'line' + i, message: led.name + ': an expense bill goes to an expense or an asset ledger' }); return; }
      if (!(a > 0)) { errs.push({ field: 'line' + i, message: led.name + ': enter the amount before GST' }); return; }
      ccOk(led, x, i);
      var tc = x.tax_code_id ? Store.get('mdm.tax_code', x.tax_code_id) : null;
      if (x.tax_code_id && (!tc || (tc.kind !== 'gst' && tc.kind !== 'gst_nil'))) { errs.push({ field: 'line' + i, message: 'Pick the GST rate' }); return; }
      var g = tc && tc.kind === 'gst' ? dtGst_(a, tc, intra, false) : { cgst: 0, sgst: 0, igst: 0 };
      lines.push({ ledger_id: led.id, debit: a, credit: 0, cost_centre_id: x.cost_centre_id || '', narration: String(x.narration || '').trim(), tax_code_id: tc ? tc.id : '',
        itc: x.itc === 'blocked' ? 'blocked' : 'eligible', hsn_sac: String(x.hsn_sac || '').trim(), cgst: g.cgst, sgst: g.sgst, igst: g.igst });
      taxable = Ledger.r2(taxable + a); tax = Ledger.r2(tax + g.cgst + g.sgst + g.igst);
    });
    if (!lines.length) errs.push({ field: 'lines', message: 'Enter at least one line' });
    var tcode = p.tds_tax_code_id || (vend && vend.tds_tax_code_id) || '', t = pt && taxable > 0 && typeof dtTdsFor_ === 'function' ? dtTdsFor_(user, pt.id, taxable, billDate, tcode) : null;
    var term = vend ? Store.get('mdm.payment_term', vend.payment_term_id) || { days: 0 } : { days: 0 };
    Object.assign(head, { party_id: pt ? pt.id : '', vendor_bill_no: no, vendor_bill_date: billDate, reverse_charge: rcm, tds_tax_code_id: t && t.amount ? t.tc.id : '', tds_amount: t && t.amount ? t.amount : 0,
      taxable_value: taxable, tax_total: tax, total_value: Ledger.r2(taxable + tax), due_date: dtAddDays_(billDate, dtNum_(term.days)) });
  }
  return { head: head, lines: lines };
}

/** Files sent with a voucher: [{dataUrl, name}], PDF or a photo, 5 MB each. */
function dtVoucherFilesIn_(files, errs) {
  return (files || []).filter(function (f) { return f && f.dataUrl; }).map(function (f, i) {
    var m = /^data:([a-z\/+.-]+);base64,(.+)$/i.exec(String(f.dataUrl));
    if (!m || !DOC_MIMES_[m[1].toLowerCase()]) { errs.push({ field: 'files', message: 'Attach a PDF or a photo (JPG, PNG)' }); return null; }
    var bytes = Utilities.base64Decode(m[2]), kb = Math.ceil(bytes.length / 1024);
    if (kb > DOC_MAX_KB_) { errs.push({ field: 'files', message: 'A file is ' + Math.round(kb / 1024) + ' MB: at most 5 MB' }); return null; }
    return { bytes: bytes, mime: m[1].toLowerCase(), ext: DOC_MIMES_[m[1].toLowerCase()], name: String(f.name || 'file').slice(0, 80), kb: kb };
  }).filter(Boolean);
}
function dtVoucherFolder_(date) {
  var root = dtDocsRoot_(), it = root.getFoldersByName('vouchers'), vf = it.hasNext() ? it.next() : root.createFolder('vouchers');
  var ym = Utilities.formatDate(dtDay_(date), 'Asia/Kolkata', 'yyyy-MM'), m = vf.getFoldersByName(ym);
  return m.hasNext() ? m.next() : vf.createFolder(ym);
}

/**
 * p: {id?, version, kind, voucher_date, narration, lines, bank_account_id, to_bank_account_id, amount (contra), party_id, vendor_bill_no,
 *     vendor_bill_date, reverse_charge, tds_tax_code_id, files: [{dataUrl, name}]}. Saved as a draft; only the person who raised it changes it.
 */
function apiVoucherSave_(p, user) {
  var old = p.id ? Store.get('fin.voucher', p.id) : null;
  if (p.id && !old) throw new DtError('not_found', 'Not found');
  if (old && old.status !== 'draft') throw new DtError('invalid', 'This voucher is ' + dtOptLabel_(old.status).toLowerCase() + ': it can no longer be changed');
  if (old && old.created_by !== user.id) throw new DtError('no_access', 'Only the person who raised it can change it');
  var kind = old ? old.kind : p.kind, errs = [];
  if (['journal', 'contra', 'payment', 'receipt', 'expense_bill'].indexOf(kind) < 0) throw new DtError('invalid', 'invalid', [{ field: 'kind', message: 'Pick the kind of voucher' }]);
  var narr = String(p.narration || '').trim();
  if (!narr) errs.push({ field: 'narration', message: 'Say what it is for' });
  var plan = dtVoucherPlan_(user, kind, p, errs, old && old.id), files = dtVoucherFilesIn_(p.files, errs);
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (kind === 'journal') {   // Drop 10.8: reverses itself on a later day
    var ron = p.reverse_on ? dtDateIn_(p.reverse_on) : '';
    if (ron === 'bad' || (ron && ron <= dtDay_(plan.head.voucher_date))) throw new DtError('invalid', 'invalid', [{ field: 'reverse_on', message: 'Pick a day after the voucher' }]);
    plan.head.reverse_on = ron || '';
  }
  if (typeof DT_PE_REC_ !== 'undefined' && DT_PE_REC_) plan.head.recurring_voucher_id = DT_PE_REC_;
  var date = plan.head.voucher_date, made = [];
  if (files.length) {
    var folder = dtVoucherFolder_(date);
    files.forEach(function (f) { var file = folder.createFile(Utilities.newBlob(f.bytes, f.mime, f.name.replace(/\.[a-z0-9]+$/i, '') + '.' + f.ext)); made.push({ fileId: file.getId(), name: file.getName(), mime: f.mime, kb: f.kb }); });
  }
  var res = {};
  try {
    Tx.run('voucher_save', user, function (tx) {
      var head = Object.assign({}, plan.head, { kind: kind, narration: narr, status: 'draft', attachments: JSON.stringify(dtPayJson_(old && old.attachments, []).concat(made)) });
      var v;
      if (old) { tx.update('fin.voucher', old.id, head, p.version); v = Object.assign({}, old, head); dtVoucherLines_(old.id).forEach(function (l) { tx.update('fin.voucher_line', l.id, { deleted_at: new Date() }); }); }
      else { head.voucher_no = Numbers.next(tx, user, VOUCHER_DOC_[kind], date); v = tx.insert('fin.voucher', head); }
      plan.lines.forEach(function (l, i) { tx.insert('fin.voucher_line', Object.assign({ voucher_id: v.id, line_no: i + 1 }, l)); });
      if (typeof dtBrcVoucher_ === 'function') dtBrcVoucher_(tx, v);   // Drop 10.4: made from a statement line
      res.id = v.id;
    });
  } catch (e) { made.forEach(function (m) { try { DriveApp.getFileById(m.fileId).setTrashed(true); } catch (e2) { /* nothing to undo */ } }); throw e; }
  return apiVoucherGet_({ id: res.id }, user);
}

/** Post (someone other than who raised it). Above what the poster may decide, it waits for approval; approving posts it. */
function apiVoucherPost_(p, user) {
  var v = Store.get('fin.voucher', p.id); if (!v || v.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (v.status !== 'draft') throw new DtError('invalid', 'This voucher is ' + dtOptLabel_(v.status).toLowerCase());
  if (p.version !== undefined && p.version !== null && p.version !== '' && Number(p.version) !== Number(v.version)) throw new DtError('changed', 'msg.record_changed');
  if (v.created_by === user.id) throw new DtError('sod', 'You raised this voucher, so someone else in Accounts must post it');
  var rule = dtAmountRule_(user, 'voucher'), total = dtNum_(v.total_value), need = rule.tt ? rule.need(total) : '', res = {};
  var bg = typeof dtBudRun_ === 'function' ? dtBudRun_(user, p, { table: 'fin.voucher', id: v.id, no: v.voucher_no, date: v.voucher_date }, dtBudVoucherParts_(v, dtVoucherLines_(v.id))) : null;   // Drop 11.1
  if (bg && bg.answer) { var bo = apiVoucherGet_({ id: v.id }, user); bo.budgetCheck = bg.answer.budgetCheck; return bo; }
  Tx.run('voucher_post', user, function (tx) {
    if (bg && bg.record) bg.record(tx);
    if (rule.tt && !dtMayDecide_(user, need)) {
      var req = dtRaiseApprovalFor_(tx, user, rule.tt, { table: 'fin.voucher', id: v.id, no: v.voucher_no, total: total, hash: '', link: 'vouchers' }, total, need, 'D2', v.narration);
      tx.update('fin.voucher', v.id, { status: 'awaiting_approval', approval_id: req.id }, p.version);
      tx.log('fin.voucher', v.id, 'update', 'Waiting for approval: ₹' + total.toFixed(2));
      res.waitingFor = req._names;
    } else dtVoucherPost_(tx, user, v, p.version);
  });
  var out = apiVoucherGet_({ id: v.id }, user); out.waitingFor = res.waitingFor || null; return out;
}
/** The journal of a voucher; an expense bill also makes the vendor's payable (due by the payment term) and uses credits waiting for it. */
function dtVoucherPost_(tx, user, v, version) {
  var lines = dtVoucherLines_(v.id), date = dtDay_(v.voucher_date), jl = [], extra = {};
  if (v.kind === 'expense_bill') {
    var pt = dtParty_(v.party_id), vend = dtVendorByParty_(pt.id) || {}, rcm = dtBool_(v.reverse_charge), place = dtBranchState_(user), taxable = 0, tax = 0;
    lines.forEach(function (l) {
      var g = { cgst: dtNum_(l.cgst), sgst: dtNum_(l.sgst), igst: dtNum_(l.igst) }, lt = Ledger.r2(g.cgst + g.sgst + g.igst), blocked = l.itc === 'blocked', tc = l.tax_code_id ? dtTaxCode_(l.tax_code_id) : null, rate = tc ? dtNum_(tc.gst_rate) : 0;
      jl.push({ ledger_id: l.ledger_id, debit: Ledger.r2(dtNum_(l.debit) + (blocked ? lt : 0)), cost_centre_id: l.cost_centre_id || '', line_narration: l.narration || '' });
      [['cgst', 'ledger.cgst_input', rate / 2], ['sgst', 'ledger.sgst_input', rate / 2], ['igst', 'ledger.igst_input', rate]].forEach(function (c) {
        var amt = g[c[0]]; if (!amt) return;
        var t = { tax_code_id: tc.id, component: c[0], taxable_value: dtNum_(l.debit), rate: c[2], place_of_supply: place, party_gstin: pt.gstin || '', hsn_sac: l.hsn_sac || '', reverse_charge: rcm };
        if (!blocked) jl.push({ ledger_id: Ledger.setting(user, c[1]), debit: amt, tax: Object.assign({ direction: 'input' }, t) });
        if (rcm) jl.push({ ledger_id: Ledger.setting(user, 'ledger.gst_rcm_payable'), credit: amt, tax: Object.assign({ direction: 'reverse_charge' }, t) });
      });
      taxable = Ledger.r2(taxable + dtNum_(l.debit)); tax = Ledger.r2(tax + lt);
    });
    var t = typeof dtTdsFor_ === 'function' ? dtTdsFor_(user, pt.id, taxable, dtDay_(v.vendor_bill_date), v.tds_tax_code_id || vend.tds_tax_code_id) : null, tdsAmt = t && t.amount ? t.amount : 0;
    var payable = Ledger.r2(taxable + (rcm ? 0 : tax) - tdsAmt);
    jl.push({ ledger_id: vend.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), credit: payable, party_id: pt.id, _pay: true });
    var tl = tdsAmt ? dtTdsLine_(user, t, pt) : null; if (tl) jl.push(tl);
    extra = { tds_base: tdsAmt ? t.base : 0, tds_amount: tdsAmt, tds_tax_code_id: tdsAmt ? t.tc.id : '' };
  } else lines.forEach(function (l) { jl.push({ ledger_id: l.ledger_id, debit: dtNum_(l.debit), credit: dtNum_(l.credit), cost_centre_id: l.cost_centre_id || '', line_narration: l.narration || '' }); });
  var je = Ledger.post(tx, user, { voucherType: VOUCHER_JTYPE_[v.kind], date: date, documentDate: v.kind === 'expense_bill' ? dtDay_(v.vendor_bill_date) : date, sourceTable: 'fin.voucher', sourceId: v.id, module: 'C1',
    narration: v.voucher_no + (v.kind === 'expense_bill' ? ' · ' + dtParty_(v.party_id).name + ' · bill ' + v.vendor_bill_no : '') + ' · ' + v.narration, lines: jl });
  if (v.kind === 'expense_bill') {
    var payLine = je._lines.filter(function (l) { return l._pay; })[0], amt = dtNum_(payLine.credit);
    if (amt > 0.005) {
      var oi = tx.insert('fin.open_item', { party_id: v.party_id, side: 'payable', kind: 'bill', journal_line_id: payLine._line.id, document_no: v.vendor_bill_no + ' (' + v.voucher_no + ')',
        document_date: dtDay_(v.vendor_bill_date), due_date: v.due_date ? dtDay_(v.due_date) : dtDay_(v.vendor_bill_date), amount: amt, balance: amt, status: 'open',
        msme_deadline: typeof dtMsmeDeadline_ === 'function' ? dtMsmeDeadline_(v.party_id, v.vendor_bill_date, v.due_date) : '' });   // Drop 19.83
      if (typeof dtUseWaitingCredits_ === 'function') dtUseWaitingCredits_(tx, v.party_id, oi, date);
    }
  }
  tx.update('fin.voucher', v.id, Object.assign({ status: 'posted', posted_by: user.id, posted_at: new Date(), journal_entry_id: je.id }, extra), version);
  if (Config.has('hr.award')) Store.find('hr.award', function (w) { return w.voucher_id === v.id && w.status === 'approved'; }).forEach(function (w) { tx.update('hr.award', w.id, { status: 'paid' }); });   // Drop 20.7: an award paid by bank
  if (typeof dtBrcPosted_ === 'function') dtBrcPosted_(tx, v, je);   // Drop 10.4
  tx.log('fin.voucher', v.id, 'post', v.voucher_no + ' ₹' + dtNum_(v.total_value).toFixed(2));
  if (v.created_by && v.created_by !== user.id) dtNotify_(tx, v.created_by, (v.kind === 'expense_bill' ? 'Expense bill ' : 'Voucher ') + v.voucher_no + ' posted', v.kind === 'expense_bill' ? 'expense_bills' : 'vouchers');
  return je;
}

/** Approvals: how a voucher shows and what deciding it means. */
var VOUCHER_SOURCE_ = {
  link: 'vouchers',
  view: function (r, user) {
    var v = Store.get('fin.voucher', r.source_id) || {}, d = apiVoucherGet_({ id: v.id }, user);
    return { icon: v.kind === 'expense_bill' ? 'request_page' : 'receipt', order: { id: v.id, no: v.voucher_no, customer: d.party || dtOptLabel_(v.kind), total: dtNum_(v.total_value), status: v.status }, reason: v.narration || null,
      lines: d.lines.map(function (l) { return { item: l.ledger + (l.costCentre ? ' · ' + l.costCentre : ''), qty: l.debit ? 'Dr' : 'Cr', list: l.debit || l.credit, pct: 0, net: l.debit || l.credit }; }) };
  },
  decide: function (tx, user, r, decision, comment, now) {
    var v = Store.get('fin.voucher', r.source_id);
    if (!v || v.status !== 'awaiting_approval') { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: now }); return { status: v ? v.status : 'gone', no: v ? v.voucher_no : '', message: 'It was withdrawn meanwhile' }; }
    if (decision === 'approve') {
      tx.update('wf.approval_request', r.id, { status: 'approved', closed_at: now });
      dtVoucherPost_(tx, user, v);
      tx.log('fin.voucher', v.id, 'approve', comment || '');
      return { status: 'posted', no: v.voucher_no };
    }
    tx.update('wf.approval_request', r.id, { status: decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
    tx.update('fin.voucher', v.id, { status: 'draft', approval_id: '' });
    tx.log('fin.voucher', v.id, 'reject', comment || '');
    if (v.created_by) dtNotify_(tx, v.created_by, (v.kind === 'expense_bill' ? 'Expense bill ' : 'Voucher ') + v.voucher_no + ' sent back: ' + (comment || ''), v.kind === 'expense_bill' ? 'expense_bills' : 'vouchers');
    return { status: 'draft', no: v.voucher_no };
  }
};

function apiVoucherGet_(p, user) {
  var v = Store.get('fin.voucher', p.id); if (!v || v.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var names = dtNames_(), bank = v.bank_account_id ? Store.get('mdm.bank_account', v.bank_account_id) : null, lines = dtVoucherLines_(v.id), mine = v.created_by === user.id;
  var appr = v.approval_id ? Store.get('wf.approval_request', v.approval_id) : null;
  return { id: v.id, version: v.version, no: v.voucher_no, kind: v.kind, date: v.voucher_date, status: v.status, narration: v.narration,
    bankAccountId: v.bank_account_id || '', bank: bank ? (Store.get('mdm.ledger', bank.ledger_id) || {}).name || bank.bank_name : '',
    partyId: v.party_id || '', party: v.party_id ? dtParty_(v.party_id).name : '', billNo: v.vendor_bill_no || '', billDate: v.vendor_bill_date || '', reverseCharge: dtBool_(v.reverse_charge),
    tdsCodeId: v.tds_tax_code_id || '', tds: dtNum_(v.tds_amount), taxable: dtNum_(v.taxable_value), tax: dtNum_(v.tax_total), total: dtNum_(v.total_value), dueDate: v.due_date || '',
    payable: v.kind === 'expense_bill' ? Ledger.r2(dtNum_(v.taxable_value) + (dtBool_(v.reverse_charge) ? 0 : dtNum_(v.tax_total)) - dtNum_(v.tds_amount)) : null,
    raisedBy: names[v.created_by] || '', postedBy: names[v.posted_by] || '', postedAt: v.posted_at || '', mine: mine, cancelReason: v.cancel_reason || '', reverseOn: v.reverse_on ? dtYmd_(v.reverse_on) : '', reversedNo: v.reversed_voucher_id ? (Store.get('fin.voucher', v.reversed_voucher_id) || {}).voucher_no || '' : '', canRepeat: v.status === 'posted' && !v.reverse_on && ['journal', 'contra', 'payment', 'receipt'].indexOf(v.kind) >= 0 && user.can('fin.recurring_voucher.create'),
    waitingFor: appr && appr.status === 'submitted' ? Store.find('wf.approval_step', function (s) { return s.approval_request_id === appr.id && !s.decision; }).map(function (s) { return names[s.assignee_user_id]; }) : [],
    attachments: dtPayJson_(v.attachments, []).map(function (a) { return { fileId: a.fileId, name: a.name, kb: a.kb }; }),
    lines: lines.map(function (l) {
      var led = Store.get('mdm.ledger', l.ledger_id) || {}, cc = l.cost_centre_id ? Store.get('mdm.cost_centre', l.cost_centre_id) : null, tc = l.tax_code_id ? dtTaxCode_(l.tax_code_id) : null;
      return { ledgerId: l.ledger_id, ledger: (led.code ? led.code + ' ' : '') + (led.name || ''), costCentreId: l.cost_centre_id || '', costCentre: cc ? cc.name : '', debit: dtNum_(l.debit), credit: dtNum_(l.credit), narration: l.narration || '',
        taxCodeId: l.tax_code_id || '', gst: tc ? dtNum_(tc.gst_rate) : null, itc: l.itc || '', hsn: l.hsn_sac || '', tax: Ledger.r2(dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.igst)) };
    }),
    canEdit: v.status === 'draft' && mine && user.can('fin.voucher.create'), canPost: v.status === 'draft' && !mine && user.can('fin.voucher.post'),
    canCancel: (v.status === 'draft' || v.status === 'awaiting_approval') && (mine || user.can('fin.voucher.post')),
    canReverse: v.status === 'posted' && ['journal', 'contra', 'payment', 'receipt'].indexOf(v.kind) >= 0 && !v.reverse_on && !v.reversed_voucher_id && user.can('fin.voucher.create') };
}

/** p: {kind: 'expense_bill' | 'vouchers' (the rest) | one kind, status}. */
function apiVoucherList_(p, user) {
  var names = dtNames_();
  return Store.find('fin.voucher', function (v) {
    if (v.company_id !== user.companyId || v.kind === 'opening') return false;
    if (p.kind === 'expense_bill' ? v.kind !== 'expense_bill' : p.kind === 'vouchers' ? v.kind === 'expense_bill' : p.kind && v.kind !== p.kind) return false;
    return !p.status || v.status === p.status;
  }).sort(function (a, b) { return String(b.voucher_no).localeCompare(String(a.voucher_no)); }).slice(0, 200).map(function (v) {
    return { id: v.id, no: v.voucher_no, kind: v.kind, date: v.voucher_date, party: v.party_id ? dtParty_(v.party_id).name : '', billNo: v.vendor_bill_no || '', total: dtNum_(v.total_value), status: v.status,
      narration: v.narration, mine: v.created_by === user.id, by: names[v.created_by] || '' };
  });
}

function apiVoucherCancel_(p, user) {
  var v = Store.get('fin.voucher', p.id); if (!v || v.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (v.status === 'posted') throw new DtError('invalid', 'A posted voucher is reversed, not cancelled');
  if (['draft', 'awaiting_approval'].indexOf(v.status) < 0) throw new DtError('invalid', 'This voucher is ' + dtOptLabel_(v.status).toLowerCase());
  if (v.created_by !== user.id && !user.can('fin.voucher.post')) throw new DtError('no_access', 'msg.no_access');
  var why = String(p.reason || '').trim();
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  Tx.run('voucher_cancel', user, function (tx) {
    if (v.approval_id) { var r = Store.get('wf.approval_request', v.approval_id); if (r && ['submitted', 'in_review'].indexOf(r.status) >= 0) tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: new Date() }); }
    tx.update('fin.voucher', v.id, { status: 'cancelled', cancel_reason: why }, p.version);
    Store.find('fin.voucher', function (o) { return o.reversed_voucher_id === v.id; }).forEach(function (o) { tx.update('fin.voucher', o.id, { reversed_voucher_id: '' }); tx.log('fin.voucher', o.id, 'update', 'Reversal cancelled: ' + v.voucher_no); });
    tx.log('fin.voucher', v.id, 'cancel', why);
  });
  return apiVoucherGet_({ id: v.id }, user);
}

/** A posted journal, contra, payment or receipt is undone by a new draft journal with the sides swapped, posted like any other. */
function apiVoucherReverse_(p, user) {
  var v = Store.get('fin.voucher', p.id); if (!v || v.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (v.status !== 'posted' || ['journal', 'contra', 'payment', 'receipt'].indexOf(v.kind) < 0) throw new DtError('invalid', 'Only a posted journal, contra, payment or receipt can be reversed here');
  if (v.reversed_voucher_id || v.reverse_on) throw new DtError('invalid', v.reversed_voucher_id ? 'It is already reversed' : 'It reverses itself on ' + dtFmt_(v.reverse_on));
  var why = String(p.reason || '').trim();
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why it is reversed' }]);
  var lines = dtVoucherLines_(v.id), res = {};
  Tx.run('voucher_reverse', user, function (tx) {
    if ((Store.get('fin.voucher', v.id) || {}).reversed_voucher_id) throw new DtError('invalid', 'It is already reversed');
    var date = dtDay_(p.voucher_date || new Date());
    var n = tx.insert('fin.voucher', { voucher_no: Numbers.next(tx, user, VOUCHER_DOC_.journal, date), kind: 'journal', voucher_date: date, total_value: dtNum_(v.total_value),
      narration: 'Reverses ' + v.voucher_no + ': ' + why, status: 'draft', attachments: '[]' });
    lines.forEach(function (l, i) { tx.insert('fin.voucher_line', { voucher_id: n.id, line_no: i + 1, ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit), cost_centre_id: l.cost_centre_id || '', narration: l.narration || '' }); });
    tx.update('fin.voucher', v.id, { reversed_voucher_id: n.id });   // a second reversal is refused; cancelling this draft frees it again
    tx.log('fin.voucher', v.id, 'update', 'Reversal raised: ' + n.voucher_no);
    res.id = n.id;
  });
  return apiVoucherGet_({ id: res.id }, user);
}

function apiVoucherFile_(p, user) {
  var v = Store.get('fin.voucher', p.id); if (!v || v.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var a = dtPayJson_(v.attachments, []).filter(function (x) { return x.fileId === p.fileId; })[0]; if (!a) throw new DtError('not_found', 'Not found');
  var f; try { f = DriveApp.getFileById(a.fileId); } catch (e) { throw new DtError('not_found', 'The file is no longer in Drive'); }
  Tx.run('voucher_file_open', user, function (tx) { tx.log('fin.voucher', v.id, 'export', 'Attachment opened: ' + a.name); });
  return { name: a.name, mime: a.mime, dataUrl: 'data:' + a.mime + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes()) };
}
