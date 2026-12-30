/**
 * DigiTrans web app entry points. Pages call api(action, payload, token) only.
 */
function doGet(e) {
  var q = (e && e.parameter) || {};
  if (q.c || q.x || q.v || q.vr) {   // an invitation link (candidate, outside interviewer, vendor, vendor registration): its own small page, no sign-in
    var t = HtmlService.createTemplateFromFile('Portal'); t.kind = q.c ? 'c' : q.x ? 'x' : q.v ? 'v' : 'vr'; t.token = String(q.c || q.x || q.v || q.vr).replace(/[^A-Za-z0-9_\-=]/g, '');
    return t.evaluate().setTitle('Application').addMetaTag('viewport', 'width=device-width, initial-scale=1').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
  }
  if (q.book || q.bs) {   // Drop 19.77: the online booking page (?book=<the company's link>) and a request's status (?bs=<its own link>)
    var b = HtmlService.createTemplateFromFile('Booking'); b.kind = q.bs ? 'bs' : 'book'; b.token = String(q.bs || q.book).replace(/[^A-Za-z0-9_\-=]/g, '');
    return b.evaluate().setTitle(q.bs ? 'Your booking' : 'Book online').addMetaTag('viewport', 'width=device-width, initial-scale=1').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
  }
  // Drop 19.29: the page has no template tags, so it is served as it is (the template engine went through all 1.6 MB on every open)
  // Drop 23.10: the tab's name and icon are this installation's own (the page runs in Google's frame and cannot set them itself)
  var tab = dtTabBrand_();
  var out = HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(tab.title)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
  // Google refuses an icon address that does not end in an image type, and a refusal would stop the page: never let the icon do that
  if (tab.icon) { try { out.setFaviconUrl(tab.icon); } catch (e) { console.warn('tab icon refused: ' + e); } }
  return out;
}

/** Drop 23.10: the browser tab's name (setting brand.tab_title, else the first company's name) and icon (setting brand.tab_icon: a Drive
 * file shared by link, which the browser fetches without a sign-in). Kept in the cache under tab:b2, dropped by company.tab; never
 * stops the page from opening. */
function dtTabBrand_() {
  try {
    // the cache keeps the file id, not the address, so a change to how the address is made needs no cache to run out
    var hit = Cache_.get('tab:b2');
    if (!hit || !hit.title) {
      var c = Store.all('mdm.company')[0] || {};
      hit = { title: 'DigiTrans', iconId: '' };
      if (c.id) {
        hit.title = dtTabSetting_(c.id, 'brand.tab_title') || c.trade_name || c.legal_name || 'DigiTrans';
        hit.iconId = dtTabSetting_(c.id, 'brand.tab_icon');
      }
      Cache_.put('tab:b2', hit);
    }
    return { title: hit.title, icon: dtTabIconUrl_(hit.iconId) };
  } catch (e) { return { title: 'DigiTrans', icon: '' }; }
}
/** A tab setting's value: 'none' (a setting cannot be blank) reads as not set. */
function dtTabSetting_(companyId, key) { var v = String(Config.setting(companyId, key, '') || ''); return v === 'none' ? '' : v; }
// Apps Script checks that the address ends in an image type; Drive ignores the extra &.png
function dtTabIconUrl_(fileId) { return fileId ? 'https://drive.google.com/thumbnail?sz=w64&id=' + encodeURIComponent(fileId) + '&.png' : ''; }
var TAB_TITLE_MAX_ = 40, TAB_ICON_MAX_ = 50 * 1024;
/** What the Company page shows: the tab name as set ('' = the company's name, given as fallback) and the icon's link. */
function dtTabOut_(companyId) {
  var c = Store.get('mdm.company', companyId) || {};
  return { title: dtTabSetting_(companyId, 'brand.tab_title'), fallback: c.trade_name || c.legal_name || 'DigiTrans', icon: dtTabIconUrl_(dtTabSetting_(companyId, 'brand.tab_icon')) };
}
/** company.tab {title} | {dataUrl: a PNG or JPEG made square and small in the browser} | {removeIcon: true}. */
function apiCompanyTab_(p, user) {
  var set = {}, made = '', old = dtTabSetting_(user.companyId, 'brand.tab_icon');
  if (p.title !== undefined) {
    if (p.title !== null && typeof p.title !== 'string') throw new DtError('invalid', 'invalid', [{ field: 'tab_title', message: 'Enter text' }]);   // pass 4
    var t = String(p.title || '').replace(/\s+/g, ' ').trim();
    if (t.length > TAB_TITLE_MAX_) throw new DtError('invalid', 'invalid', [{ field: 'tab_title', message: 'At most ' + TAB_TITLE_MAX_ + ' characters' }]);
    set['brand.tab_title'] = t;
  }
  if (p.removeIcon) set['brand.tab_icon'] = '';
  else if (p.dataUrl !== undefined) {
    var m = /^data:(image\/(png|jpeg));base64,([A-Za-z0-9+\/=]+)$/.exec(String(p.dataUrl || ''));
    if (!m) throw new DtError('invalid', 'invalid', [{ field: 'tab_icon', message: 'Use a PNG or JPG picture' }]);
    var bytes = Utilities.base64Decode(m[3]);
    if (bytes.length > TAB_ICON_MAX_) throw new DtError('invalid', 'invalid', [{ field: 'tab_icon', message: 'The picture is too large (50 KB at most)' }]);
    var f = dtDocsRoot_().createFile(Utilities.newBlob(bytes, m[1], 'tab-icon.' + (m[2] === 'png' ? 'png' : 'jpg')));
    f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);   // the browser fetches the icon for the tab without a sign-in
    made = f.getId(); set['brand.tab_icon'] = made;
  }
  if (!Object.keys(set).length) throw new DtError('invalid', 'Nothing to change');
  try {
    Tx.run('tab_brand', user, function (tx) {
      Object.keys(set).forEach(function (k) {
        var row = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && x.key === k; })[0], val = set[k] || 'none';
        if (row) { if (String(row.value || '') !== val) tx.update('cfg.settings', row.id, { value: val }); }
        else if (set[k]) tx.insert('cfg.settings', { key: k, value: val, module: 'CORE', locked_by_digitrans: false });
      });
    });
  } catch (e) { if (made) { try { DriveApp.getFileById(made).setTrashed(true); } catch (x) { /* gone */ } } throw e; }
  if (set['brand.tab_icon'] !== undefined && old && old !== set['brand.tab_icon']) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) { /* already gone */ } }
  Cache_.drop('tab:b2');
  return { tab: dtTabOut_(user.companyId) };
}
function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

/** Tiles on the home screen: action key, permission needed, group (department) on the grouped home screen, page. */
var TILE_GROUPS = ['mgmt', 'sales', 'purchase', 'stores', 'ops', 'rnd', 'accounts', 'quality', 'masters', 'hr', 'reports', 'mywork', 'admin'];   // Drop 25.1: ops and mgmt are departments; Drop 26: rnd
var TILES = [
  { a: 'order', p: 'sales.sales_order.view', g: 'sales', page: 'orders' },
  { a: 'leads', p: 'sales.lead.view', mod: 'C9', g: 'sales', page: 'leads' },   // Drop 13.1
  { a: 'quotes', p: 'sales.quotation.view', g: 'sales', page: 'quotes' },
  { a: 'deliver', p: 'sales.delivery.create', g: 'stores', page: 'deliver' },
  { a: 'bill', p: 'sales.invoice.view', g: 'sales', page: 'bills' },
  { a: 'collect', p: 'fin.receipt.create', g: 'accounts', page: 'collect' },
  { a: 'buy', p: 'purchase.purchase_order.view', g: 'purchase', page: 'buy' },
  { a: 'issue', p: 'purchase.purchase_request.issue', g: 'stores', page: 'issue' },
  { a: 'gate', any: ['purchase.gate_entry.create', 'purchase.gate_entry.release'], g: 'stores', page: 'gate' },
  { a: 'receive', p: 'purchase.goods_receipt.create', g: 'stores', page: 'receive' },
  { a: 'inspect', any: ['purchase.goods_receipt.inspect', 'purchase.goods_receipt.deviation'], g: 'quality', page: 'inspect' },
  { a: 'lab', any: ['purchase.lab_sample.edit', 'purchase.lab_sample.report', 'purchase.lab_sample.override'], g: 'quality', page: 'lab', setting: ['sampling.enabled', 'yes'] },
  { a: 'count', any: ['purchase.stock_count.create', 'purchase.stock_count.verify'], g: 'stores', page: 'count', setting: ['stock.mode', 'daily_count'] },
  { a: 'returns', p: 'purchase.return_note.view', g: 'stores', page: 'returns' },
  { a: 'claims', p: 'purchase.quality_claim.view', g: 'quality', page: 'claims' },
  { a: 'disputes', p: 'purchase.bill_dispute.view', g: 'purchase', page: 'disputes' },
  { a: 'supplier_bill', p: 'purchase.supplier_bill.view', g: 'accounts', page: 'pbills' },
  { a: 'pay', p: 'fin.payment.create', g: 'accounts', page: 'pay' },
  { a: 'debit_notes', p: 'purchase.debit_note.view', g: 'purchase', page: 'debitNotes' },
  { a: 'landed', any: ['purchase.landed_cost.create'], g: 'accounts', page: 'landed' },
  { a: 'jobwork', p: 'purchase.job_work_challan.view', g: 'purchase', page: 'jobwork' },
  { a: 'credit_notes', any: ['sales.credit_note.view', 'sales.credit_note.receive'], g: 'sales', page: 'creditNotes' },
  { a: 'bounces', p: 'fin.receipt.bounce', g: 'accounts', page: 'bounces' },
  { a: 'queue', any: ['fin.payment.create'], g: 'accounts', page: 'queue', setting: ['purchase.payment_mode', 'queue'] },
  { a: 'scores', p: 'purchase.vendor_score.view', g: 'purchase', page: 'scores' },
  { a: 'registers', any: ['purchase.stock_balance.report', 'purchase.registers.view', 'sales.credit_note.view', 'fin.receipt.bounce', 'purchase.freight_payment.view', 'fin.refund_voucher.view', 'sales.return_disposition.view', 'mdm.group_entity.edit'], g: 'reports', page: 'registers' },
  { a: 'request', p: 'purchase.purchase_request.create', g: 'mywork', page: 'requests' },
  { a: 'rfq', p: 'purchase.rfq.view', g: 'purchase', page: 'rfqs' },
  { a: 'contracts', p: 'purchase.vendor_contract.view', g: 'purchase', page: 'contracts' },
  { a: 'vendors', any: ['mdm.vendor.review', 'mdm.vendor.activate', 'mdm.vendor.edit'], g: 'purchase', page: 'vendors' },
  { a: 'party', any: ['mdm.customer.create', 'mdm.customer.edit', 'mdm.vendor.create', 'mdm.vendor.edit', 'mdm.party.edit', 'mdm.party.verify', 'mdm.customer.credit.edit', 'mdm.party.contacts'], g: 'masters', page: 'parties' },
  { a: 'item', p: 'mdm.item.view', g: 'masters', page: 'items' },
  { a: 'stock', p: 'purchase.stock_balance.view', g: 'stores', page: 'stock' },
  { a: 'stock_alerts', any: ['purchase.purchase_request.issue', 'purchase.purchase_order.create'], g: 'stores', page: 'stockAlerts' },
  { a: 'locations', any: ['mdm.location.create', 'mdm.location.edit'], mod: 'X1', g: 'stores', page: 'locations' },
  { a: 'putaway', p: 'purchase.stock_transfer.create', mod: 'X1', g: 'stores', page: 'putaway', test: function (u) { return u.can('purchase.stock_transfer.create') && typeof dtHasBins_ === 'function' && dtHasBins_(u); } },
  { a: 'transfers', any: ['purchase.stock_transfer.create', 'purchase.stock_transfer.receive'], mod: 'X1', g: 'stores', page: 'transfers' },
  { a: 'adjustments', any: ['purchase.inventory_adjustment.create', 'purchase.inventory_adjustment.approve'], mod: 'X1', g: 'stores', page: 'adjustments' },
  { a: 'add_stock', p: 'purchase.inventory_adjustment.create', mod: 'X1', g: 'stores', page: 'addStock' },   // Drop 22: goods found, for the Stock on hand part
  { a: 'batches', any: ['purchase.stock_lot.view', 'purchase.stock_lot.release', 'purchase.stock_lot.recall'], mod: 'X1', g: 'stores', page: 'batches', test: function (u) { return typeof dtBatchTile_ === 'function' && dtBatchTile_(u); } },
  { a: 'counts', any: ['purchase.physical_count.create', 'purchase.physical_count.edit', 'purchase.physical_count.review'], mod: 'X1', g: 'stores', page: 'counts' },
  { a: 'picks', any: ['purchase.pick_list.create', 'purchase.pick_list.edit'], mod: 'X1', g: 'stores', page: 'picks' },
  { a: 'labels', p: 'mdm.location.label', mod: 'X1', g: 'stores', page: 'labels' },
  { a: 'stores_dash', p: 'purchase.stock_balance.report', g: 'stores', page: 'dash', dept: 'stores', test: function (u) { return u.can('purchase.stock_balance.report') || (typeof dtDashTile_ === 'function' && dtDashTile_('stores')(u)); } },   // Drop 25: opens the dashboard page (dept stores); Stock value and the 30-day chart open the old Stores dashboard
  // Drop 25: department dashboards; a tile shows when the person has one allowed widget there; the page reads the tile's dept.
  // Drop 25.1: these tiles are not sent to the page: `me` turns them into dashDepts (the department opens on its dashboard); they stay here for Help and the parts
  { a: 'dash_sales', mod: 'C3', g: 'sales', page: 'dash', dept: 'sales', test: function (u) { return typeof dtDashTile_ === 'function' && dtDashTile_('sales')(u); } },
  { a: 'dash_purchase', mod: 'C4', g: 'purchase', page: 'dash', dept: 'purchase', test: function (u) { return typeof dtDashTile_ === 'function' && dtDashTile_('purchase')(u); } },
  { a: 'dash_accounts', mod: 'C1', g: 'accounts', page: 'dash', dept: 'accounts', test: function (u) { return typeof dtDashTile_ === 'function' && dtDashTile_('accounts')(u); } },
  { a: 'dash_hr', mod: 'C7', g: 'hr', page: 'dash', dept: 'hr', test: function (u) { return typeof dtDashTile_ === 'function' && dtDashTile_('hr')(u); } },
  { a: 'dash_ops', g: 'ops', page: 'dash', dept: 'ops', test: function (u) { return typeof dtDashTile_ === 'function' && dtDashTile_('ops')(u); } },
  { a: 'dash_mgmt', g: 'mgmt', page: 'dash', dept: 'mgmt', test: function (u) { return typeof dtDashTile_ === 'function' && dtDashTile_('mgmt')(u); } },
  { a: 'env_log', any: ['purchase.environment_reading.create', 'purchase.environment_reading.view'], mod: 'X1', g: 'stores', page: 'envLog', test: function (u) { return typeof dtEnvTile_ === 'function' && dtEnvTile_(u); } },
  { a: 'approve', p: 'wf.approval_request.approve', test: function (u) { return u.can('wf.approval_request.approve') || (typeof dtDxDecider_ === 'function' && dtDxDecider_(u)) || (typeof dtQuickWaiting_ === 'function' && dtQuickWaiting_(u) > 0); }, g: 'top', page: 'approvals' },   // Drop 23: a senior named on a spot or emergency purchase
  { a: 'company', p: 'mdm.company.edit', g: 'admin', page: 'company' },
  { a: 'hsn', p: 'mdm.item.tax.edit', g: 'masters', page: 'hsn' },
  { a: 'settings', any: ['cfg.settings.edit', 'mdm.authority_rule.edit'], g: 'admin', page: 'settings' },
  { a: 'departments', p: 'mdm.department.rules', g: 'admin', page: 'departments' },
  { a: 'numbers', p: 'mdm.number_series.edit', g: 'admin', page: 'numbers' },
  { a: 'archive', p: 'cfg.archive_policy.view', g: 'admin', page: 'archive' },
  { a: 'users', p: 'mdm.user.view', g: 'admin', page: 'users' },
  { a: 'job_roles', p: 'mdm.role.switch', g: 'admin', page: 'jobRoles' },
  { a: 'switches', p: 'cfg.module_switch.view', g: 'admin', page: 'modules' },
  { a: 'edit_log', p: 'wf.audit_log.view', g: 'admin', page: 'editlog' },
  { a: 'dispose', any: ['sales.credit_note.dispose'], g: 'stores', page: 'dispose' },
  { a: 'freight', p: 'purchase.freight_payment.create', g: 'stores', page: 'freight' },
  { a: 'refunds', p: 'fin.refund_voucher.create', g: 'accounts', page: 'refunds', setting: ['receipts.refund_voucher', 'yes'] },
  { a: 'checks', p: 'wf.check_record.create', g: 'quality', page: 'checks' },
  { a: 'checklists', p: 'mdm.item_checklist.create', g: 'quality', page: 'checklistsAll' },
  { a: 'categories', any: ['mdm.item_category.create', 'mdm.item_category.edit'], g: 'masters', page: 'categories' },
  { a: 'imports', p: 'cfg.import.run', g: 'masters', page: 'imports', test: function (u) { return u.can('cfg.import.run') && dtImportAny_(u); } },   // Drop 22: only when something can be imported
  { a: 'verify_parties', g: 'accounts', page: 'verifyParties', test: function (u) { return typeof dtMayVerify_ === 'function' ? dtMayVerify_(u) : u.can('mdm.party.verify'); } },   // Drop 17.5: Verify
  { a: 'employees', p: 'mdm.employee.view', g: 'hr', page: 'employees' },
  { a: 'org_chart', p: 'mdm.position.view', g: 'hr', page: 'orgChart' },
  { a: 'work_sites', any: ['mdm.work_site.create', 'mdm.work_site.edit'], g: 'hr', page: 'workSites' },
  { a: 'profile_changes', p: 'hr.profile_change.decide', g: 'hr', page: 'profileChanges' },
  { a: 'my_profile', emp: true, g: 'mywork', page: 'myProfile' },
  { a: 'my_attendance', emp: true, mod: 'C7', g: 'mywork', page: 'attendance' },
  { a: 'my_leave', emp: true, mod: 'C7', g: 'mywork', page: 'leave' },
  { a: 'team_attendance', mod: 'C7', test: function (u) { return typeof dtHasTeam_ === 'function' && dtHasTeam_(u); }, g: 'hr', page: 'teamAttendance' },
  { a: 'my_pay', emp: true, mod: 'C8', g: 'mywork', page: 'myPay' },
  { a: 'payroll', mod: 'C8', any: ['hr.payroll_run.view', 'hr.salary_structure.approve', 'hr.employee_account.pay', 'hr.tax_declaration.verify'], g: 'hr', page: 'payroll' },
  { a: 'overtime', mod: 'C8', test: function (u) { return typeof dtOtScope_ === 'function' && (u.can('hr.overtime_record.countersign') || dtOtScope_(u).length > 0); }, g: 'hr', page: 'overtime' },
  { a: 'pay_setup', mod: 'C8', any: ['mdm.salary_component.edit', 'mdm.statutory_rate.edit', 'mdm.salary_component.view'], g: 'hr', page: 'paySetup' },
  { a: 'recruitment', mod: 'C7', test: function (u) { return typeof dtRecTile_ === 'function' && dtRecTile_(u); }, g: 'hr', page: 'recruitment' },
  { a: 'exits', mod: 'C7', test: function (u) { return typeof dtExitTile_ === 'function' && dtExitTile_(u); }, g: 'hr', page: 'exits' },
  { a: 'my_exit', emp: true, mod: 'C7', g: 'mywork', page: 'myExit' },
  { a: 'statutory', mod: 'C8', any: ['hr.statutory.export', 'hr.statutory_filing.view'], g: 'hr', page: 'statutory' },
  { a: 'att_setup', mod: 'C7', any: ['mdm.work_rule.edit', 'mdm.shift.edit', 'mdm.holiday_calendar.create', 'mdm.holiday_calendar.edit', 'mdm.leave_type.edit'], g: 'hr', page: 'attSetup' },
  { a: 'group_entities', any: ['mdm.group_entity.edit', 'mdm.group_entity.create'], g: 'admin', page: 'groups' },
  { a: 'coa', any: ['mdm.ledger.edit', 'fin.voucher.create', 'fin.voucher.post'], g: 'accounts', page: 'coa' },   // Drop 10.1
  { a: 'vouchers', any: ['fin.voucher.create', 'fin.voucher.post'], g: 'accounts', page: 'vouchers' },
  { a: 'expense_bills', any: ['fin.voucher.create', 'fin.voucher.post'], g: 'accounts', page: 'expenseBills' },
  { a: 'opening', p: 'fin.voucher.post', g: 'accounts', page: 'opening' },
  { a: 'books', p: 'fin.journal_entry.view', g: 'accounts', page: 'books' },   // Drop 10.2
  { a: 'statements', test: function (u) { var s = typeof dtSides_ === 'function' ? dtSides_(u) : {}; return u.can('fin.open_item.view') && !!(s.receivable || s.payable); }, g: 'accounts', page: 'statements' },
  { a: 'petty_cash', test: function (u) { return u.can('fin.voucher.create') || u.can('mdm.bank_account.edit') || Store.find('mdm.bank_account', function (b) { return b.custodian_user_id === u.id; }).length > 0; }, g: 'accounts', page: 'pettyCash' },
  { a: 'investments', p: 'fin.investment.view', g: 'accounts', page: 'investments' },   // Drop 11.3
  { a: 'borrowings', p: 'fin.borrowing.view', g: 'accounts', page: 'borrowings' },   // Drop 11.2
  { a: 'forex', mod: 'EXIM', test: function (u) { return typeof dtFxOn_ === 'function' && dtFxOn_(u) && u.can('fin.open_item.view') && (u.can('fin.receipt.view') || u.can('fin.payment.view')); }, g: 'accounts', page: 'forex' },   // Drop 11.4
  { a: 'consol', test: function (u) { return u.can('fin.consol_entity.view') && Store.acrossCompanies(function () { return Store.all('mdm.company'); }).filter(function (c) { return !c.deleted_at; }).length > 1; }, g: 'mgmt', page: 'consol' },   // Drop 11.5
  { a: 'mis', p: 'rpt.monthly_fact.view', g: 'mgmt', page: 'mis' },   // Drop 12.1
  { a: 'copy_system', p: 'cfg.module_switch.switch', g: 'admin', page: 'copySystem', test: function (u) { return u.isDigiTrans; } },   // Drop 12.2
  { a: 'reset_system', p: 'cfg.module_switch.switch', g: 'admin', page: 'resetSystem', test: function (u) { return u.isDigiTrans && typeof dtResetOn_ === 'function' && dtResetOn_(); } },   // Drop 12.3: only while ALLOW_RESET is on
  { a: 'tasks', p: 'wf.task.view', mod: 'X5', g: 'mywork', page: 'tasks' },   // Drop 13.2
  { a: 'messages', p: 'wf.message.view', mod: 'X8', g: 'mywork', page: 'messages' },
  { a: 'announcements', p: 'wf.announcement.view', mod: 'X8', g: 'mywork', page: 'announcements' },
  { a: 'production', p: 'ops.work_order.view', mod: 'PRD', g: 'ops', page: 'production' },   // Drop 14.1
  { a: 'mrp', p: 'ops.mrp.plan', mod: 'MRP', g: 'ops', page: 'mrp' },
  { a: 'serials', mod: 'SER', test: function (u) { return u.can('purchase.stock_lot.view') && typeof dtSerialTile_ === 'function' && dtSerialTile_(u); }, g: 'stores', page: 'serials' },   // Drop 14.3
  { a: 'tickets', p: 'ops.ticket.view', mod: 'TKT', g: 'ops', page: 'tickets' },   // Drop 15.1
  { a: 'service_jobs', p: 'ops.service_job.view', mod: 'SVC', g: 'ops', page: 'serviceJobs' },
  { a: 'timesheets', p: 'ops.timesheet.create', mod: 'TMS', g: 'mywork', page: 'timesheets' },   // Drop 15.3
  { a: 'contracts2', p: 'sales.contract.view', mod: 'X6', g: 'sales', page: 'contracts2' },   // Drop 16.1
  { a: 'pos', any: ['sales.pos_bill.create', 'sales.pos_session.approve'], mod: 'POS', g: 'sales', page: 'pos' },   // Drop 16.2
  { a: 'commission', mod: 'COM', test: function (u) { return typeof dtComTile_ === 'function' && dtComTile_(u); }, g: 'sales', page: 'commission' },   // Drop 16.3
  { a: 'records', p: 'wf.record_doc.view', mod: 'C11', g: 'mywork', page: 'records' },   // Drop 16.4
  { a: 'licences', p: 'mdm.licence.view', mod: 'LIC', g: 'admin', page: 'licences' },
  { a: 'training', mod: 'TRN', test: function (u) { return typeof dtTrTile_ === 'function' && dtTrTile_(u); }, g: 'mywork', page: 'training' },   // Drop 20.4
  { a: 'workforce', mod: 'WFP', test: function (u) { return typeof dtWfTile_ === 'function' && dtWfTile_(u); }, g: 'hr', page: 'workforce' },   // Drop 20.5
  { a: 'rentals', p: 'ops.rental.view', mod: 'RNT', g: 'sales', page: 'rentals' },   // Drop 21.1
  { a: 'deployments', p: 'ops.deployment.view', mod: 'CTR', g: 'sales', page: 'deployments' },   // Drop 21.2
  { a: 'fleet', p: 'ops.trip.view', mod: 'FLT', g: 'stores', page: 'fleet' },   // Drop 21.3
  { a: 'client_stock', p: 'ops.warehouse_move.view', mod: 'WMS', g: 'stores', page: 'clientStock' },   // Drop 21.4
  { a: 'kitchen', p: 'ops.kitchen_order.view', mod: 'KOT', g: 'sales', page: 'kitchen' },   // Drop 21.5
  { a: 'bookings', p: 'ops.booking.view', mod: 'RES', g: 'sales', page: 'bookings' },   // Drop 21.6
  { a: 'appointments', p: 'ops.appointment.view', mod: 'APT', g: 'sales', page: 'appointments' },   // Drop 21.7
  { a: 'patients', p: 'ops.patient.view', mod: 'PAT', g: 'sales', page: 'patients' },   // Drop 21.8
  { a: 'courses', p: 'ops.enrolment.view', mod: 'ENR', g: 'sales', page: 'courses' },   // Drop 21.9
  { a: 'events', p: 'ops.event.view', mod: 'EVT', g: 'sales', page: 'events' },   // Drop 21.10
  { a: 'members', p: 'ops.member.view', mod: 'LOY', g: 'sales', page: 'members' },   // Drop 21.11
  { a: 'beats', p: 'ops.beat_visit.view', mod: 'DMS', g: 'sales', page: 'beats' },   // Drop 21.12
  { a: 'franchise', p: 'ops.franchise.view', mod: 'FRN', g: 'sales', page: 'franchise' },   // Drop 21.13
  { a: 'online', p: 'ops.online_order.view', mod: 'ECM', g: 'sales', page: 'online' },   // Drop 21.14
  { a: 'settlements', p: 'ops.mkp_settlement.view', mod: 'MKP', g: 'accounts', page: 'settlements' },   // Drop 21.15
  { a: 'collections', p: 'ops.collection_note.view', mod: 'LOAN', g: 'accounts', page: 'collections' },   // Drop 21.16
  { a: 'properties', p: 'ops.property.view', mod: 'PRP', g: 'sales', page: 'properties' },   // Drop 21.17
  { a: 'funds', p: 'ops.donation.view', mod: 'FUND', g: 'accounts', page: 'funds' },   // Drop 21.18
  { a: 'farm', p: 'ops.crop_cycle.view', mod: 'CRP', g: 'stores', page: 'farm' },   // Drop 21.19
  { a: 'weighing', p: 'ops.weighing.view', mod: 'WST', g: 'stores', page: 'weighing' },   // Drop 21.20
  { a: 'formulas', p: 'ops.formula.view', mod: 'BAT', g: 'stores', page: 'formulas' },   // Drop 21.21
  { a: 'rnd_lab', p: 'rnd.project.view', mod: 'RND', g: 'rnd', page: 'rnd' },   // Drop 26: the R&D lab
  { a: 'feedback', mod: 'FBK', test: function (u) { return typeof dtFbTile_ === 'function' && dtFbTile_(u); }, g: 'mywork', page: 'feedback' },   // Drop 20.6
  { a: 'reviews', mod: 'PRF', test: function (u) { return typeof dtRvTile_ === 'function' && dtRvTile_(u); }, g: 'mywork', page: 'reviews' },   // Drop 20.2
  { a: 'send_docs', p: 'wf.outgoing_document.create', test: function (u) { return typeof dtPdfTile_ === 'function' && dtPdfTile_(u); }, g: 'mywork', page: 'sendDocs' },   // Drop 17.1
  { a: 'budgets', mod: 'X7', test: function (u) { return typeof dtBudSees_ === 'function' && dtBudOn_(u) && dtBudSees_(u); }, g: 'accounts', page: 'budgets' },   // Drop 11.1
  { a: 'audit_room', p: 'fin.audit_query.view', g: 'accounts', page: 'auditRoom' },   // Drop 10.9
  { a: 'period_end', p: 'fin.period_lock.view', g: 'accounts', page: 'periodEnd' },   // Drop 10.8
  { a: 'fixed_assets', p: 'fin.depreciation_run.view', mod: 'X2', g: 'accounts', page: 'fixedAssets' },   // Drop 10.7
  { a: 'tds_returns', p: 'fin.tds_challan.view', g: 'accounts', page: 'tdsReturns' },   // Drop 10.6
  { a: 'gst_returns', p: 'fin.gst_return.view', g: 'accounts', page: 'gstReturns' },   // Drop 10.5
  { a: 'bank_recon', p: 'fin.bank_statement.view', g: 'accounts', page: 'bankRecon' },   // Drop 10.4
  { a: 'cheques', any: ['fin.pdc.create', 'fin.pdc.view'], g: 'accounts', page: 'cheques', test: function (u) { return u.can('fin.pdc.view') && (u.can('fin.receipt.view') || u.can('fin.payment.view')); } },
  { a: 'finals', p: 'fin.statement.view', g: 'accounts', page: 'finals' },   // Drop 10.3
  { a: 'quick_buy', p: 'purchase.quick_purchase.create', test: function (u) { return dtUserPartOn_(u, 'desk') ? u.can('purchase.quick_purchase.create') : u.can('purchase.quick_purchase.account'); }, g: 'mywork', page: 'quickBuy' },   // Drop 23: spot and emergency purchases; in the Accounts product only Accounts' step (task 9)
  { a: 'exp_claims', test: function (u) { return typeof dtEclTile_ === 'function' && dtEclTile_(u); }, g: 'mywork', page: 'expClaims' },   // Drop 10.2.1
  { a: 'group_balances', p: 'fin.ic_settlement.view', g: 'accounts', page: 'groupBalances', test: function (u) { return u.can('fin.ic_settlement.view') && Store.all('mdm.company').length > 1; } },
  { a: 'group_report', p: 'mdm.group.view', g: 'mgmt', page: 'groupReport', test: function (u) { return u.can('mdm.group.view') && Store.all('mdm.company').length > 1; } }
];

/**
 * Drop 22: the parts of tiles that are not opened by a right alone (`test:` or an employee's own tile). A tile is hidden when every
 * part listed is off (adjustments: the store's own screen, every reason; add_stock: Stock on hand); a tile not listed follows the rights it tests. approve, verify_parties, send_docs, my_profile, copy_system and
 * reset_system belong to no part; statements, consol, cheques, group_balances and group_report follow their rights.
 */
var TILE_PARTS_ = { putaway: ['stores'], adjustments: ['stores'], add_stock: ['onhand'], batches: ['stores'], env_log: ['stores'], serials: ['stores'],
  team_attendance: ['people'], overtime: ['people'], recruitment: ['people'], exits: ['people'], training: ['people'], workforce: ['people'],
  feedback: ['people'], reviews: ['people'], my_attendance: ['people'], my_leave: ['people'], my_pay: ['people'], my_exit: ['people'],
  quick_buy: ['desk', 'accounts'], petty_cash: ['accounts'], forex: ['accounts'], budgets: ['accounts'], exp_claims: ['accounts'], commission: ['sales'] };
function dtTilePart_(a) { return TILE_PARTS_[a] || []; }
/** The tiles a person has (also used by `me`). */
function dtMyTiles_(user, emp) {
  var off = user.partsOff;
  return TILES.filter(function (t) {
    if (off && (t.test || t.emp || TILE_PARTS_[t.a]) && dtPartsAllOff_(off, dtTilePart_(t.a))) return false;   // Drop 22: a part that is off
    if (t.mod && user.modules && user.modules[t.mod] === false) return false;
    if (t.mod && user.hiddenModules && user.hiddenModules[t.mod]) return false;   // hidden for this person on the Access screen
    return (t.emp ? !!emp : t.test ? t.test(user, emp) : t.any ? t.any.some(function (x) { return user.can(x); }) : user.can(t.p)) && (!t.setting || Config.setting(user.companyId, t.setting[0], '') === t.setting[1]);
  });
}

var ACTIONS = {
  'me': { fn: apiMe_ },
  'auth.changeSecret': { fn: apiChangeSecret_, allowMustChange: true },
  'auth.signOut': { fn: apiSignOut_, allowMustChange: true },
  'user.language': { fn: apiLanguage_ },
  'modules.list': { p: 'cfg.module_switch.view', fn: apiModules_ },
  'modules.switch': { p: 'cfg.module_switch.switch', fn: apiModuleSwitch_ },
  'modules.apply': { p: 'cfg.module_switch.switch', fn: apiModuleApply_ },
  'profile.set': { p: 'cfg.module_switch.switch', fn: apiProfileSet_ },   // Drop 23.6
  'parts.apply': { p: 'cfg.module_switch.view', fn: apiPartsApply_ },   // Drop 22: DigiTrans only, checked inside
  'users.list': { p: 'mdm.user.view', fn: apiUsers_ },
  'users.save': { p: 'mdm.user.edit', fn: apiUserSave_ },
  'users.resetPin': { p: 'mdm.user.reset_secret', fn: apiUserReset_ },
  'company.get': { p: 'mdm.company.view', fn: apiCompany_ },
  'company.save': { p: 'mdm.company.edit', fn: apiCompanySave_ },
  'company.logo': { p: 'mdm.company.edit', fn: apiCompanyLogo_ },
  'company.colours': { p: 'mdm.company.edit', fn: apiCompanyColours_ },
  'company.tab': { p: 'mdm.company.edit', fn: apiCompanyTab_ },
  'numbers.list': { p: 'mdm.number_series.view', fn: apiNumbers_ },
  'numbers.save': { p: 'mdm.number_series.edit', fn: apiNumberSave_ },
  'editlog.list': { p: 'wf.audit_log.view', fn: apiEditLog_ }
};

function api(action, payload, token, ifStamp) {   // Drop 24.5: ifStamp, the stamp of the answer the page keeps (never inside payload)
  try {
    Store.scope(null);   // Drop 8.6.1: the company comes from the session (Auth.user), never from an earlier call
    Store._reads = {}; Store._cc = null;   // Drop 24.5: the tables this call reads, sign-in included
    if (action === 'auth.signIn') return Auth.signIn(payload.login, payload.secret, payload.code);
    if (action === 'ui.texts') return { ok: true, data: uiBundleFor_(payload && payload.lang, payload && payload.uiv) };
    if (action === 'brand') return { ok: true, data: dtBrand_() };
    if (action === 'help.public') return { ok: true, data: apiHelpPublic_(payload) };
    if (action === 'help.topic' && !token) return { ok: true, data: apiHelpTopic_(payload, null) };   // Drop 18.1: the sign-in topics before sign-in
    if (String(action).indexOf('portal.') === 0) { var pd = dtJsonSafe_(dtPortalApi_(action, payload)); return { ok: true, data: pd, caps: dtCapsMode_((dtCompanyNow_() || {}).id) }; }   // invitation links: the token decides
    if (typeof Archive !== 'undefined') Archive._memo = {};
    if (typeof DT_ASIDE_ !== 'undefined') { DT_ASIDE_ = null; Store._old = null; Store._whole = false; }
    var spec = dtActionSpec_(action);
    if (action === 'company.switch') { var cu = Auth.user(token); DT_SEES_DT_ = !!cu.isDigiTrans; return { ok: true, data: dtStampTimes_(dtJsonSafe_(apiMe_(payload || {}, Auth.switchTo(token, cu, payload && payload.id)))) }; }
    if (!spec) return { ok: false, errors: [{ code: 'unknown', message: 'Unknown action' }] };
    Store._sh = {}; Store._shOn = true;   // Drop 19.93: a tab found once a call
    var cacheS = CACHE_READS_[action], cacheP = cacheS ? dtCacheParams_(action, payload) : null;   // Drop 24.5: an answer the page may keep
    if (cacheP != null && cacheS.mode === 'stamp') dtCachePre_(action, cacheP, ifStamp);   // marks before any row is read
    var warmGot = dtWarmCall_(action, !!Store._cc, Store._cc ? Store._cc.more.map(Store._sk) : null);   // Drop 19.93: the cached tables this call reads, in two or three cache trips
    if (Store._cc) { dtCacheMore_(warmGot); if (Store._cc && !Store._cc.rec && Store._learned && Store._learned.length) { try { Store.warm(Store._learned); } catch (e) {} } }   // Drop 24.5: marks first, then the rows
    var user = Auth.user(token); DT_SEES_DT_ = !!user.isDigiTrans;   // Drop 22.2
    if (user.mustChange && !spec.allowMustChange) return { ok: false, mustChange: true, errors: [{ code: 'must_change', message: 'signin.change_pin' }] };
    if (!dtActionGuard_(action, spec, user)) return { ok: false, errors: [{ code: 'no_access', message: 'msg.no_access' }] };
    if (Store._cc && ifStamp && dtCacheSame_(user, ifStamp)) return { ok: true, same: true };   // Drop 24.5: nothing it read has changed
    var run = function () { return dtStampTimes_(dtJsonSafe_(dtItemsBc_(payload && payload.archived && ARCHIVE_READS[action] ? Store.withArchive(function () { return spec.fn(payload, user); }) : spec.fn(payload || {}, user)))); };
    DT_NOTES_ = [];   // Drop 17.2: warnings a save gives without stopping (expired documents under warn)
    // Drop 22: a save from the page keeps the columns of parts that are off (Rules.check); never an Excel import or the scenario runner
    if (typeof DT_PAGE_SAVE_ !== 'undefined') DT_PAGE_SAVE_ = !Tx.trace && String(action).indexOf('imports.') !== 0 && !user.isDigiTrans;
    var data = typeof dtAsideWants_ === 'function' && dtAsideWants_(payload) ? Store.withAside(run) : run();   // Drop 12.4: an old date reads the old years
    var res = { ok: true, data: data }; if (DT_NOTES_.length) res.notes = dtJsonSafe_(DT_NOTES_); DT_NOTES_ = null;
    dtWarmLearn_(action);
    if (Store._cc) { var stamp = dtCacheStamp_(user, Store._readsList(), Store._cc.marks); if (stamp && !res.notes) res.stamp = stamp; }   // Drop 24.5
    else if (cacheP != null && cacheS.mode === 'draw' && !res.notes) res.draw = { figures: cacheS.figures.slice() };   // kept without its figures, always fetched again
    return res;
  } catch (e) {
    if (e instanceof DtError) return { ok: false, session: e.code === 'session', errors: dtJsonSafe_(e.errors.length ? e.errors : [{ code: e.code, message: e.message }]) };
    console.error(e && e.stack || e);
    return { ok: false, errors: [{ code: 'server', message: 'Something went wrong: ' + (e && e.message) }] };
  } finally {
    if (Object.keys(Store._dirty).length) dtFlushRenew_();   // Drop 24.5: a write outside a save lock, sent and its marks renewed
    Store._cc = null; DT_SEES_DT_ = false; Store.scope(null); Store._shOn = false; Store._sh = {}; if (typeof DT_PAGE_SAVE_ !== 'undefined') DT_PAGE_SAVE_ = false; }
}

/** Drop 25: the handler of an action, from every module's action map (api() and the dashboards both find it here). */
function dtActionSpec_(action) {
  return ACTIONS[action] || (typeof MASTER_ACTIONS !== 'undefined' && MASTER_ACTIONS[action]) || (typeof SALES_ACTIONS !== 'undefined' && SALES_ACTIONS[action]) ||
    (typeof PURCHASE_ACTIONS !== 'undefined' && PURCHASE_ACTIONS[action]) ||
    (typeof SOURCING_ACTIONS !== 'undefined' && SOURCING_ACTIONS[action]) ||
    (typeof VENDOR_PORTAL_ACTIONS !== 'undefined' && VENDOR_PORTAL_ACTIONS[action]) ||
    (typeof ADMIN_ACTIONS !== 'undefined' && ADMIN_ACTIONS[action]) ||
    (typeof ARCHIVE_ACTIONS !== 'undefined' && ARCHIVE_ACTIONS[action]) ||
    (typeof RECEIVING_ACTIONS !== 'undefined' && RECEIVING_ACTIONS[action]) ||
    (typeof STOCKCOUNT_ACTIONS !== 'undefined' && STOCKCOUNT_ACTIONS[action]) ||
    (typeof PAYABLES_ACTIONS !== 'undefined' && PAYABLES_ACTIONS[action]) ||
    (typeof SCORING_ACTIONS !== 'undefined' && SCORING_ACTIONS[action]) ||
    (typeof REGISTER_ACTIONS !== 'undefined' && REGISTER_ACTIONS[action]) ||
    (typeof DEBIT_ACTIONS !== 'undefined' && DEBIT_ACTIONS[action]) ||
    (typeof LANDED_ACTIONS !== 'undefined' && LANDED_ACTIONS[action]) ||
    (typeof JOBWORK_ACTIONS !== 'undefined' && JOBWORK_ACTIONS[action]) ||
    (typeof CREDIT_ACTIONS !== 'undefined' && CREDIT_ACTIONS[action]) ||
    (typeof RECEIVABLE_ACTIONS !== 'undefined' && RECEIVABLE_ACTIONS[action]) ||
    (typeof ORG_ACTIONS !== 'undefined' && ORG_ACTIONS[action]) ||
    (typeof CHECK_ACTIONS !== 'undefined' && CHECK_ACTIONS[action]) ||
    (typeof RETURN_ACTIONS !== 'undefined' && RETURN_ACTIONS[action]) ||
    (typeof REFUND_ACTIONS !== 'undefined' && REFUND_ACTIONS[action]) ||
    (typeof FREIGHT_ACTIONS !== 'undefined' && FREIGHT_ACTIONS[action]) ||
    (typeof IMPORT_ACTIONS !== 'undefined' && IMPORT_ACTIONS[action]) ||
    (typeof DOC_ACTIONS !== 'undefined' && DOC_ACTIONS[action]) ||
    (typeof STOCK_ALERT_ACTIONS !== 'undefined' && STOCK_ALERT_ACTIONS[action]) ||
    (typeof STORES_ACTIONS !== 'undefined' && STORES_ACTIONS[action]) ||
    (typeof BATCH_ACTIONS !== 'undefined' && BATCH_ACTIONS[action]) ||
    (typeof STORAGE_ACTIONS !== 'undefined' && STORAGE_ACTIONS[action]) ||
    (typeof COUNT_ACTIONS !== 'undefined' && COUNT_ACTIONS[action]) ||
    (typeof PICK_ACTIONS !== 'undefined' && PICK_ACTIONS[action]) ||
    (typeof HR_ACTIONS !== 'undefined' && HR_ACTIONS[action]) ||
    (typeof HELP_ACTIONS !== 'undefined' && HELP_ACTIONS[action]) ||
    (typeof ATT_ACTIONS !== 'undefined' && ATT_ACTIONS[action]) ||
    (typeof LEAVE_ACTIONS !== 'undefined' && LEAVE_ACTIONS[action]) ||
    (typeof ROLE_ACTIONS !== 'undefined' && ROLE_ACTIONS[action]) ||
    (typeof PAY_ACTIONS !== 'undefined' && PAY_ACTIONS[action]) ||
    (typeof PAY_INPUT_ACTIONS !== 'undefined' && PAY_INPUT_ACTIONS[action]) ||
    (typeof RECRUIT_ACTIONS !== 'undefined' && RECRUIT_ACTIONS[action]) ||
    (typeof EXIT_ACTIONS !== 'undefined' && EXIT_ACTIONS[action]) ||
    (typeof STAT_ACTIONS !== 'undefined' && STAT_ACTIONS[action]) ||
    (typeof GROUP_ACTIONS !== 'undefined' && GROUP_ACTIONS[action]) ||
    (typeof TRANSFER_ACTIONS !== 'undefined' && TRANSFER_ACTIONS[action]) ||
    (typeof IC_ACTIONS !== 'undefined' && IC_ACTIONS[action]) ||
    (typeof ACCOUNTS_ACTIONS !== 'undefined' && ACCOUNTS_ACTIONS[action]) ||
    (typeof BOOKS_ACTIONS !== 'undefined' && BOOKS_ACTIONS[action]) ||
    (typeof MSME_ACTIONS !== 'undefined' && MSME_ACTIONS[action]) ||   // Drop 19.83
    (typeof CUSTOMS_ACTIONS !== 'undefined' && CUSTOMS_ACTIONS[action]) ||   // Drop 19.89
    (typeof QUICK_ACTIONS !== 'undefined' && QUICK_ACTIONS[action]) ||   // Drop 23
    (typeof CLAIM_ACTIONS !== 'undefined' && CLAIM_ACTIONS[action]) ||
    (typeof INVESTMENT_ACTIONS !== 'undefined' && INVESTMENT_ACTIONS[action]) ||
    (typeof FOREX_ACTIONS !== 'undefined' && FOREX_ACTIONS[action]) ||
    (typeof CONSOL_ACTIONS !== 'undefined' && CONSOL_ACTIONS[action]) ||
    (typeof MIS_ACTIONS !== 'undefined' && MIS_ACTIONS[action]) ||
    (typeof COPY_ACTIONS !== 'undefined' && COPY_ACTIONS[action]) ||
    (typeof RESET_ACTIONS !== 'undefined' && RESET_ACTIONS[action]) ||
    (typeof ASIDE_ACTIONS !== 'undefined' && ASIDE_ACTIONS[action]) ||
    (typeof CRM_ACTIONS !== 'undefined' && CRM_ACTIONS[action]) ||
    (typeof WORK_ACTIONS !== 'undefined' && WORK_ACTIONS[action]) ||
    (typeof PRODUCTION_ACTIONS !== 'undefined' && PRODUCTION_ACTIONS[action]) ||
    (typeof SERIAL_ACTIONS !== 'undefined' && SERIAL_ACTIONS[action]) ||
    (typeof SERVICE_ACTIONS !== 'undefined' && SERVICE_ACTIONS[action]) ||
    (typeof BILLING_ACTIONS !== 'undefined' && BILLING_ACTIONS[action]) ||
    (typeof POS_ACTIONS !== 'undefined' && POS_ACTIONS[action]) ||
    (typeof RECORDS_ACTIONS !== 'undefined' && RECORDS_ACTIONS[action]) ||
    (typeof PEOPLE_ACTIONS !== 'undefined' && PEOPLE_ACTIONS[action]) ||
    (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS[action]) ||
    (typeof PDF_ACTIONS !== 'undefined' && PDF_ACTIONS[action]) ||
    (typeof DOC_EXPIRY_ACTIONS !== 'undefined' && DOC_EXPIRY_ACTIONS[action]) ||
    (typeof VERIFY_ACTIONS !== 'undefined' && VERIFY_ACTIONS[action]) ||
    (typeof CREDIT_GROUP_ACTIONS !== 'undefined' && CREDIT_GROUP_ACTIONS[action]) ||
    (typeof BORROWING_ACTIONS !== 'undefined' && BORROWING_ACTIONS[action]) ||
    (typeof BUDGET_ACTIONS !== 'undefined' && BUDGET_ACTIONS[action]) ||
    (typeof AUDIT_ACTIONS !== 'undefined' && AUDIT_ACTIONS[action]) ||
    (typeof PERIOD_ACTIONS !== 'undefined' && PERIOD_ACTIONS[action]) ||
    (typeof FA_ACTIONS !== 'undefined' && FA_ACTIONS[action]) ||
    (typeof TDS_ACTIONS !== 'undefined' && TDS_ACTIONS[action]) ||
    (typeof GST_ACTIONS !== 'undefined' && GST_ACTIONS[action]) ||
    (typeof BANKING_ACTIONS !== 'undefined' && BANKING_ACTIONS[action]) ||
    (typeof FINALS_ACTIONS !== 'undefined' && FINALS_ACTIONS[action]) ||
    (typeof STOCKREP_ACTIONS !== 'undefined' && STOCKREP_ACTIONS[action]) ||
    (typeof DASH_ACTIONS !== 'undefined' && DASH_ACTIONS[action]) ||   // Drop 25: department dashboards
    (typeof HISTORY_ACTIONS !== 'undefined' && HISTORY_ACTIONS[action]) ||   // Drop 24: History on every record screen
    (typeof EXTRA_ACTIONS !== 'undefined' && EXTRA_ACTIONS[action]);
}
/** Drop 25: the rights an action asks before its handler runs (api() and the dashboards both check them here). */
function dtActionGuard_(action, spec, user) {
  if (spec.p && !user.can(spec.p)) return false;
  if (spec.any && !spec.any.some(function (c) { return user.can(c); })) return false;
  if (spec.parts && user.partsOff && dtPartsAllOff_(user.partsOff, spec.parts)) return false;   // Drop 23: an action of one part only, on a table another part shares
  if (!spec.p && !spec.any && user.partsOff && typeof dtActionParts_ === 'function' && dtPartsAllOff_(user.partsOff, dtActionParts_(action))) return false;   // Drop 22: an action that checks its rights inside, of a part that is off
  return true;
}
/** Lists and screens that can show archived records when asked (payload.archived). */
var ARCHIVE_READS = { 'requests.list': 1, 'requests.get': 1, 'po.list': 1, 'po.get': 1, 'pbills.list': 1, 'pbills.get': 1, 'orders.list': 1, 'orders.get': 1, 'invoices.list': 1, 'invoices.get': 1, 'parties.list': 1, 'parties.get': 1, 'items.list': 1, 'items.get': 1, 'tasks.home': 1, 'tasks.get': 1 };   // Drop 24.3: tasks too
/**
 * Drop 24.5: read answers the page may keep on the device, in two modes. A call is kept only without a search, a filter value outside
 * its keys, archived records or old years (dtCacheParams_); keys: the parameters it may carry (empty, false and null count as not sent).
 * - 'stamp': answers with no exact figure. The answer carries a stamp: the hash of a record kept in CacheService under cs:<stamp> for
 *   6 hours: {a: action, p: the call's parameters, key: dtCacheKey_, tables: every table the call read, marks: each table's change mark
 *   taken before its rows were read, at, until}. The page sends the stamp back as api()'s fourth argument; when the record is there, the
 *   key is the same, it has not run out (30 minutes, or sooner when one of the person's roles or rights starts or ends) and every mark
 *   is unchanged, the answer is {ok: true, same: true} and no spreadsheet is read. Anything unknown counts as changed.
 * - 'draw': answers that carry exact figures (stock available, dues, credit). Never stamped, never answered same; the envelope carries
 *   draw: {figures}, the field names the page leaves out of its copy and shows as a placeholder until the full answer, always fetched,
 *   arrives.
 * Guarded by tests/sim/drop245.js on drop4's data as three roles: no answer shows a sealed or masked value, a field named like such a
 * column, or hr row data; a 'stamp' answer has no exact figure and a 'draw' answer lists every one it carries in figures.
 */
var CACHE_READS_ = {
  'help.guide': { mode: 'stamp', keys: ['lang'] },
  'help.topic': { mode: 'stamp', keys: ['id', 'lang'] },
  'items.get': { mode: 'stamp', keys: [] },   // the item form's lookups (a new item); an item by its id is not kept
  'parties.list': { mode: 'draw', keys: [], figures: ['due', 'credit'] },
  'items.list': { mode: 'draw', keys: [], figures: ['stock'] },
  'orders.get': { mode: 'draw', keys: [], figures: ['available', 'credit'] },   // the order form's lookups (a new order)
  'cq.get': { mode: 'draw', keys: [], figures: ['available', 'credit'] },   // the quotation form's lookups
  'po.get': { mode: 'draw', keys: [], figures: ['available'] },   // the purchase order form's lookups
  'requests.get': { mode: 'draw', keys: [], figures: ['available'] }   // the request form's lookups
};
/** Script properties that change what an answer shows (tiles, old years, the system's own files): part of every stamp's key. */
var CACHE_PROPS_ = ['ALLOW_RESET', 'ALLOW_SCENARIOS', 'ASIDE_THROUGH', 'AUDIT_BREAKS_OK', 'BACKUP_FOLDER_ID', 'CLIENT_CODE', 'CONFIG_ID', 'COPY_KIND', 'DD_VERSION', 'DOCS_FOLDER_ID', 'RESET_TICKET'];
function dtCacheProps_() {
  if (Store._cc && Store._cc.props) return Store._cc.props;
  var all = {}, out = [];
  try { var sp = dtProps_(); all = typeof sp.getProperties === 'function' ? sp.getProperties() || {} : null; if (!all) { all = {}; CACHE_PROPS_.forEach(function (k) { all[k] = sp.getProperty(k); }); } } catch (e) { all = { error: String(Date.now()) }; }   // unknown: a key that matches nothing
  CACHE_PROPS_.forEach(function (k) { out.push(all[k] == null ? '' : String(all[k])); });
  if (all.error) out.push(all.error);
  if (Store._cc) Store._cc.props = out;
  return out;
}
/** Read by sign-in but not part of any answer: the session is checked again on every call, kept or not. */
var CACHE_IGNORE_ = { 'cfg.session': true };
var CACHE_MAX_MS_ = 30 * 60000;   // a stamp is never accepted older than this (a run cut off at Google's limit skips renewing its marks)
function dtCacheNow_() { return typeof dtAttNow_ === 'function' ? dtAttNow_() : new Date(); }
/** The call's parameters in a fixed order, empty ones left out; null when the call may not be kept. */
function dtCacheParams_(action, payload) {
  var spec = CACHE_READS_[action], p = payload || {}, out = {}, okk = true; if (!spec) return null;
  if (p.archived) return null;
  if (typeof dtAsideWants_ === 'function' && dtAsideWants_(p)) return null;
  Object.keys(p).sort().forEach(function (k) { var v = p[k]; if (v === '' || v === false || v == null) return; if (spec.keys.indexOf(k) < 0 || typeof v === 'object') okk = false; else out[k] = v; });
  return okk ? JSON.stringify(out) : null;
}
function dtCacheMay_(action, payload) { return dtCacheParams_(action, payload) != null; }
/** What else shapes an answer: company in scope, person, whether DigiTrans sees itself, language, day in India, dictionary, code, CACHE_PROPS_. */
function dtCacheKey_(user) {
  return JSON.stringify([Store._co || '', user.id, !!DT_SEES_DT_, user.lang || '', Utilities.formatDate(dtCacheNow_(), 'Asia/Kolkata', 'yyyy-MM-dd'), DT.DD_VERSION || '', typeof DT_BUILD_ID !== 'undefined' ? DT_BUILD_ID : 'dev', dtCacheProps_()]);
}
/** The change marks of these tables, in one trip; a missing mark is made (and kept) now, before the table is read. Null when unknown. */
function dtCacheMarks_(tables) {
  try {
    var c = CacheService.getScriptCache(), got = tables.length ? c.getAll(tables.map(Store._sk)) || {} : {}, out = {}, put = {}, n = 0;
    tables.forEach(function (f) { var v = got[Store._sk(f)]; if (v) out[f] = v; else { out[f] = put[Store._sk(f)] = Utilities.getUuid(); n++; } });
    if (n) c.putAll(put, 21600);
    return out;
  } catch (e) { return null; }
}
/**
 * Before anything is read (api() calls it ahead of dtWarmCall_), in one cache trip: the record of the stamp sent, the tables this action
 * read last time and the marks of the sign-in tables. The marks of the other tables come with dtWarmCall_'s first trip (dtCacheMore_),
 * which fetches only sign-in rows; their own rows are warmed after. Each table read later in the call that is not among them takes its
 * mark first (dtCacheSee_); a table already in memory by then had its rows before its mark, so that answer is not stamped.
 */
function dtCachePre_(action, params, ifStamp) {
  Store._cc = null;
  try {
    var c = CacheService.getScriptCache(), base = DT_WARM_BASE_.filter(function (f) { return !CACHE_IGNORE_[f]; });
    var want = ['cr:' + action, dtWarmKey_(action)].concat(ifStamp ? ['cs:' + ifStamp] : [], base.map(Store._sk));
    var got = c.getAll(want) || {}, js = function (s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
    var learned = js(got['cr:' + action]) || [], warm = js(got[dtWarmKey_(action)]) || [], rec = ifStamp ? js(got['cs:' + ifStamp]) : null;
    if (rec && (rec.a !== action || rec.p !== params || !Array.isArray(rec.tables) || !rec.marks)) rec = null;
    var marks = {}, more = [], put = {}, n = 0;
    base.forEach(function (f) { var v = got[Store._sk(f)]; if (v) marks[f] = v; else { marks[f] = put[Store._sk(f)] = Utilities.getUuid(); n++; } });
    if (n) c.putAll(put, 21600);
    learned.concat(warm, rec ? rec.tables : []).forEach(function (f) { if (typeof f === 'string' && !(f in marks) && !CACHE_IGNORE_[f] && more.indexOf(f) < 0) more.push(f); });
    Store._cc = { on: true, action: action, params: params, marks: marks, more: more, learned: learned, rec: rec, unsafe: false };
  } catch (e) { Store._cc = null; }
}
/** The marks of the other tables, from dtWarmCall_'s trip; a missing one is made now, before any of that table's rows is read. */
function dtCacheMore_(got) {
  var cc = Store._cc; if (!cc) return;
  if (!got) { cc.unsafe = true; return; }   // the trip failed: no stamp this time, and nobody's marks replaced
  try {
    var put = {}, n = 0;
    cc.more.forEach(function (f) { var v = got && got[Store._sk(f)]; if (v) cc.marks[f] = v; else { cc.marks[f] = put[Store._sk(f)] = Utilities.getUuid(); n++; } });
    if (n) CacheService.getScriptCache().putAll(put, 21600);
  } catch (e) { cc.unsafe = true; }
}
/** Store._read's hook: a table not marked yet takes its mark before its rows are read. */
function dtCacheSee_(full) {
  var cc = Store._cc; if (!cc || !cc.on || full in cc.marks || CACHE_IGNORE_[full]) return;
  if (Store._memo[full] || Store._known[full] || (Store._old && Store._old[full])) { cc.unsafe = true; cc.marks[full] = ''; return; }   // its rows came before its mark
  cc.on = false;
  try { var m = dtCacheMarks_([full]); if (m) cc.marks[full] = m[full]; else { cc.unsafe = true; cc.marks[full] = ''; } } finally { cc.on = true; }
}
/** The earliest moment after now when one of the person's roles, rights or hidden modules starts or ends (or null). */
function dtCacheEnds_(user, now) {
  var t = now.getTime(), first = null;
  var see = function (v) { if (!v) return; var x = new Date(v).getTime(); if (!isNaN(x) && x > t && (first == null || x < first)) first = x; };
  [['mdm.user_role', 'user_id'], ['mdm.user_permission', 'user_id'], ['mdm.user_module', 'user_id']].forEach(function (x) {
    if (!Config.has(x[0])) return;
    Store.all(x[0], true).forEach(function (r) { if (r[x[1]] === user.id && !r.deleted_at) { see(r.valid_from); see(r.valid_to); } });
  });
  return first;
}
/** True when the stamp sent is still good for this person: its record, key, lifetime and every mark (taken by dtCachePre_). */
function dtCacheSame_(user, ifStamp) {
  var cc = Store._cc, rec = cc && cc.rec; if (!ifStamp || !rec) return false;
  try {
    var now = dtCacheNow_().getTime();
    if (rec.key !== dtCacheKey_(user) || !(now >= rec.at) || !(now < rec.until) || now - rec.at > CACHE_MAX_MS_) return false;
    return rec.tables.every(function (f) { return !!cc.marks[f] && cc.marks[f] === rec.marks[f]; });
  } catch (e) { return false; }   // unknown is changed
}
/**
 * After the action: the stamp for its answer, or null. Every table read must have had its mark before its rows, and every mark must
 * be the same now (one more trip): a save that came in while the answer was made leaves it without a stamp. The tables read are
 * learned for the action (cr:<action>), so the next call takes their marks up front.
 */
function dtCacheStamp_(user, tables, marksBefore) {
  var cc = Store._cc; if (!cc) return null;
  cc.on = false;
  try {
    tables = tables.filter(function (f) { return !CACHE_IGNORE_[f]; });
    var c = CacheService.getScriptCache(), put = {}, stamp = null;
    var grow = tables.filter(function (f) { return cc.learned.indexOf(f) < 0; });
    if (grow.length) put['cr:' + cc.action] = JSON.stringify(cc.learned.concat(grow));
    var good = !cc.unsafe && !Object.keys(Store._dirty).some(function (f) { return !CACHE_IGNORE_[f]; }) && tables.every(function (f) { return !!marksBefore[f]; });
    if (good) {
      var now = dtCacheNow_(), got = c.getAll(tables.map(Store._sk)) || {};
      good = tables.every(function (f) { return got[Store._sk(f)] === marksBefore[f]; });
      if (good) {
        var at = now.getTime(), ends = dtCacheEnds_(user, now), marks = {};
        tables.forEach(function (f) { marks[f] = marksBefore[f]; });
        var rec = { a: cc.action, p: cc.params, key: dtCacheKey_(user), tables: tables, marks: marks, at: at, until: Math.min(at + CACHE_MAX_MS_, ends == null ? Infinity : ends) };
        stamp = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(rec), Utilities.Charset.UTF_8)).replace(/=+$/, '').slice(0, 32);
        put['cs:' + stamp] = JSON.stringify(rec);
      }
    }
    if (Object.keys(put).length) c.putAll(put, 21600);
    return stamp;
  } catch (e) { return null; }
}

/**
 * Drop 7.1: every date shown carries the time of the event. A document's own date is a calendar date (midnight); when the
 * document was entered that same day, the answer carries the time it was entered instead (its created_at), so the screen
 * shows "13/11/2026, 10:42". Planned dates (due, expected, valid until) stay dates.
 */
var STAMP_SKIP_ = /due|expect|valid|until|from|^to$|_to$|deliver_by|follow|defer|lr|since|opened|closed|birth|start|end|until|deadline|notice/i;
function dtStampTimes_(data) {
  var idx = null, seen = 0;
  var rowOf = function (id) {
    if (!idx) { idx = {}; Object.keys(Store._memo).forEach(function (t) { (Store._memo[t] || []).forEach(function (r) { if (r && r.id && r.created_at) idx[r.id] = r; }); }); }
    return idx[id];
  };
  var midnight = function (d) { return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}T18:30:00(\.000)?Z$/.test(d); };   // a calendar date in India, after JSON
  var walk = function (o, depth) {
    if (!o || typeof o !== 'object' || depth > 6 || ++seen > 20000) return;
    if (Array.isArray(o)) { o.forEach(function (x) { walk(x, depth + 1); }); return; }
    if (typeof o.id === 'string') {
      Object.keys(o).forEach(function (k) {
        var v = o[k];
        if (!(k === 'date' || /(_date|Date)$/.test(k)) || STAMP_SKIP_.test(k) || !midnight(v)) return;
        var r = rowOf(o.id), c = r && r.created_at ? new Date(r.created_at) : null, day = new Date(v);
        if (c && !isNaN(c) && Math.floor((c.getTime() + 19800000) / 86400000) === Math.floor((day.getTime() + 19800000) / 86400000)) o[k] = c.toISOString();
      });
    }
    Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') walk(o[k], depth + 1); });
  };
  walk(data, 0);
  return data;
}
/** Drop 24.3: every item a screen's lookups list (an array named ...items) carries its barcodes (bc), so the item picker finds an item
    by any of them on every screen. Only rows with an id of an item; never stops an answer. */
function dtItemsBc_(d) {
  try {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return d;
    var m = null;   // the items by id, read once (no archive look-ups)
    Object.keys(d).forEach(function (k) {
      var a = d[k]; if (!/items$/i.test(k) || !Array.isArray(a) || !a.length) return;
      a.forEach(function (x) { if (!x || typeof x !== 'object' || !x.id || x.bc != null || !x.name) return; if (!m) { m = {}; Store.all('mdm.item').forEach(function (i) { m[i.id] = i; }); } var i = m[x.id]; if (i) x.bc = dtItemBarcodes_(i).join(' '); });
    });
  } catch (e) {}
  return d;
}
function dtJsonSafe_(v) {
  var names = DT_SEES_DT_ ? null : dtDtNames_(); if (names && !names.length) names = null;   // Drop 22.2: the DigiTrans account shows as System
  return JSON.parse(JSON.stringify(v, function (k, x) { return k === '_row' ? undefined : names && typeof x === 'string' ? dtHideDtText_(x, names) : x; }));
}

function uiBundle_(lang) {
  lang = ['en', 'hi', 'ml'].indexOf(lang) >= 0 ? lang : 'en';
  var text = {}, icons = {};
  Store.all('cfg.ui_text').forEach(function (r) { text[r.key] = r[lang] || r.en; });
  Store.all('cfg.ui_action').forEach(function (r) { icons[r.action] = { icon: r.icon, caption: r['caption_' + lang] || r.caption_en, module: r.module }; });
  return { lang: lang, text: text, icons: icons };
}
/**
 * Drop 19.93: the captions are about 220 KB a language. The page keeps the last ones it got with their fingerprint (`h`) and sends
 * it (`have`); when it is still right, only {same: true} goes back. The fingerprint of each language is kept in the cache until a
 * caption is written (Store.forget) or the dictionary version changes.
 */
function dtUiHashKey_(lang) { return 'uih' + (DT.DD_VERSION || '') + ':' + lang; }
function uiBundleFor_(lang, have) {
  lang = ['en', 'hi', 'ml'].indexOf(lang) >= 0 ? lang : 'en';
  var c = CacheService.getScriptCache(), h = null;
  try { h = c.get(dtUiHashKey_(lang)); } catch (e) {}
  if (h && have && h === have) return { lang: lang, same: true, h: h };
  var b = uiBundle_(lang);
  h = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(b), Utilities.Charset.UTF_8)).slice(0, 22);
  try { c.put(dtUiHashKey_(lang), h, 21600); } catch (e) {}
  if (have && have === h) return { lang: lang, same: true, h: h };
  b.h = h; return b;
}

// ---------------------------------------------------------------- actions
function apiMe_(p, user) {
  var emp = typeof dtEmpOf_ === 'function' ? dtEmpOf_(user) : null;
  var mineT = dtMyTiles_(user, emp), dashDepts = [];
  mineT.forEach(function (t) { if (t.dept && dashDepts.indexOf(t.dept) < 0) dashDepts.push(t.dept); });   // Drop 25.1: a department with a dashboard opens on it; its tile is not sent
  var tiles = mineT.filter(function (t) { return !t.dept; }).map(function (t) { return { a: t.a, page: t.page, g: t.g || '' }; });
  var waiting = Store.find('wf.approval_step', function (s) { return s.assignee_user_id === user.id && !s.decision; }).length;
  var cos = Auth.companies(Store.get('mdm.user', user.id)).map(function (c) { return { id: c.id, name: c.trade_name || c.legal_name }; });
  return { id: user.id, name: user.name, lang: user.lang, company: user.companyName, companyId: user.companyId, companies: cos.length > 1 ? cos : [], roles: user.roles, level: user.level,
    caps: typeof dtCapsMode_ === 'function' ? dtCapsMode_(user.companyId) : 'first',   // 21 Dec 2026: how typed text is kept
    isDigiTrans: user.isDigiTrans, mustChange: user.mustChange, tiles: tiles, partsOff: user.partsOff || {}, directBill: dtDirectBillOn_(user) && dtDirectBillMay_(user), product: String(Config.setting(user.companyId, 'product.code', '') || 'full'), layout: 'grouped', dashDepts: dashDepts, groups: TILE_GROUPS, waiting: waiting, ui: uiBundleFor_(user.lang, p && p.uiv), logo: dtLogo_(user.companyId), colours: dtColours_(user.companyId), unread: typeof dtUnread_ === 'function' ? dtUnread_(user) : 0,
    stockAlerts: typeof dtStockAlertCounts_ === 'function' ? dtStockAlertCounts_(user) : null, critUnread: dtCritUnread_(user), creditGroups: user.modules.X10 !== false && user.can('mdm.customer.view') && user.can('mdm.customer.credit.edit'), kinds: user.can('mdm.business_category.create') || user.can('mdm.business_category.edit'),   // Drop 17.8: Parties › Shared credit limits
   
    hist: typeof dtHistTablesFor_ === 'function' ? dtHistTablesFor_(user) : {},   // Drop 24: the record screens whose History button shows
    jobsLate: user.isDigiTrans && typeof dtJobsLate_ === 'function' ? dtJobsLate_() : [],   // 31 Dec 2026: background jobs that stopped, told to DigiTrans only
    may: dtMeRights_(user),   // Drop 24: rights the page checks before showing a button on a screen whose list sends no flag
    employee: emp ? { id: emp.id, code: emp.employee_code, needsProfile: dtNeedsProfile_(user, emp) } : null };
}
/** Drop 24: the rights the page checks before drawing a button on a screen whose own answer carries no flag (the button crawl,
 *  tests/sim/buttoncrawl.js, found these buttons refused). Only rights the person holds are sent. */
var ME_RIGHTS_ = ['fin.voucher.create', 'mdm.bank_account.create', 'mdm.bank_account.edit', 'wf.check_record.view', 'purchase.purchase_order.create', 'purchase.supplier_bill.create', 'purchase.vendor_invoice.take'];   // ABTEC 12 Dec 2026: Our bank accounts on Pay vendors; 13 Dec 2026 (Purchase & Stores pass 3): parts of Purchase orders, RFQs and Supplier bills asked only by those who may (mayI in Index.html)
function dtMeRights_(user) { var out = {}; ME_RIGHTS_.forEach(function (r) { if (user.can(r)) out[r] = 1; }); return out; }
/** Drop 7.2: unread critical stock notices (they blink). */
function dtCritUnread_(user) { return dtMyNotices_(user).filter(function (n) { return !n.read_at && n.template === 'stock_critical'; }).length; }

/**
 * Set a new PIN and/or password. {secret, confirm} sets whichever it is (6 digits = PIN, otherwise a password);
 * {password, passwordConfirm} sets a password alongside. At first sign-in (or after a reset) the one-time PIN and password
 * are both temporary: whichever is not replaced in this call is cleared, so a one-time secret never stays usable.
 * Outside that, the current PIN or password must be given ({current}).
 */
function apiChangeSecret_(p, user) {
  var u = Store.get('mdm.user', user.id), first = dtBool_(u.must_change_secret), errs = [], ch = {};
  var emp = u.employee_id ? Store.get('mdm.employee', u.employee_id) : null;
  var want = [];
  if (p.secret != null && p.secret !== '') want.push({ kind: /^\d{6}$/.test(String(p.secret)) || p.kind === 'pin' ? 'pin' : 'password', s: String(p.secret), c: String(p.confirm || ''), f: 'secret', cf: 'confirm' });
  if (p.password != null && p.password !== '') want.push({ kind: 'password', s: String(p.password), c: String(p.passwordConfirm || ''), f: 'password', cf: 'passwordConfirm' });
  if (!want.length) throw new DtError('invalid', 'invalid', [{ field: 'secret', code: 'required', message: 'msg.required' }]);
  if (!first) {
    var cur = String(p.current || ''), m = function (h, salt) { return !!h && !!salt && dtHashSecret_(cur, salt) === h; };
    if (!(m(u.pin_hash, u.pin_salt) || m(u.password_hash, u.password_salt) || m(u.secret_hash, u.secret_salt))) errs.push({ field: 'current', code: 'wrong', message: 'Enter your current PIN or password' });
  }
  want.forEach(function (w) {
    if (w.kind === 'pin') {
      if (!/^\d{6}$/.test(w.s)) errs.push({ field: w.f, code: 'weak', message: 'Use 6 digits' });
      else if (/^(\d)\1{5}$/.test(w.s) || ['123456', '654321', '246810', '012345', '123123'].indexOf(w.s) >= 0) errs.push({ field: w.f, code: 'weak', message: 'Choose a less obvious PIN' });
    } else {
      var low = w.s.toLowerCase(), bad = [String(u.login || ''), emp ? String(emp.employee_code || '') : '', String(u.display_name || '').split(' ')[0]].filter(function (x) { return x.length >= 3; });
      if (w.s.length < 8 || !/[a-z]/i.test(w.s) || !/\d/.test(w.s)) errs.push({ field: w.f, code: 'weak', message: 'signin.password_rule' });
      else if (bad.some(function (x) { return low.indexOf(x.toLowerCase()) >= 0; })) errs.push({ field: w.f, code: 'weak', message: 'Do not use your name, login or employee ID in the password' });
    }
    if (w.s !== w.c) errs.push({ field: w.cf, code: 'mismatch', message: 'The two entries differ' });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var kinds = {};
  want.forEach(function (w) { var salt = dtRandomToken_(); kinds[w.kind] = true; ch[w.kind + '_hash'] = dtHashSecret_(w.s, salt); ch[w.kind + '_salt'] = salt; });
  if (first) { if (!kinds.pin) { ch.pin_hash = ''; ch.pin_salt = ''; } if (!kinds.password) { ch.password_hash = ''; ch.password_salt = ''; } }
  ch.secret_hash = ''; ch.secret_salt = ''; ch.must_change_secret = false;
  if (!kinds.pin && kinds.password && (first || !u.pin_hash)) ch.auth_method = 'password'; else if (kinds.pin && (first || !u.password_hash)) ch.auth_method = 'pin';
  // a secret from before Drop 8 that is not being replaced moves to its own pair, so clearing secret_* loses nothing
  if (!first && u.secret_hash && !ch[(u.auth_method || 'pin') + '_hash'] && !u[(u.auth_method || 'pin') + '_hash']) { ch[(u.auth_method || 'pin') + '_hash'] = u.secret_hash; ch[(u.auth_method || 'pin') + '_salt'] = u.secret_salt; }
  Tx.run('change_secret', user, function (tx) { tx.update('mdm.user', user.id, ch); tx.log('mdm.user', user.id, 'update', 'Changed own ' + Object.keys(kinds).map(function (k) { return k === 'pin' ? 'PIN' : 'password'; }).join(' and ')); });
  var after = Store.get('mdm.user', user.id);
  return { changed: true, hasPin: !!after.pin_hash, hasPassword: !!after.password_hash };
}

/** One-time sign-in secrets for a new person or a reset: a 6-digit PIN and a 10-character password. */
function dtTempSecrets_() {
  var pin = String(Math.floor(100000 + Math.random() * 900000)), abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz', dig = '23456789', pw = '';
  for (var i = 0; i < 8; i++) pw += abc.charAt(Math.floor(Math.random() * abc.length));
  pw += dig.charAt(Math.floor(Math.random() * dig.length)) + dig.charAt(Math.floor(Math.random() * dig.length));
  var s1 = dtRandomToken_(), s2 = dtRandomToken_();
  return { pin: pin, password: pw, fields: { pin_hash: dtHashSecret_(pin, s1), pin_salt: s1, password_hash: dtHashSecret_(pw, s2), password_salt: s2, secret_hash: '', secret_salt: '', must_change_secret: true } };
}

function apiSignOut_(p, user) {
  CacheService.getScriptCache().remove('s:' + Auth._h(p.token || ''));
  var row = Store.find('cfg.session', function (x) { return x.token_hash === Auth._h(p.token || ''); })[0];
  if (row) { var r = {}; Object.keys(row).forEach(function (k) { if (k !== '_row') r[k] = row[k]; }); r.ended_at = new Date(); r.ended_reason = 'sign_out'; Store.apply('cfg.session', [], [{ id: row.id, row: r }]); }
  return { signedOut: true };
}

function apiLanguage_(p, user) {
  if (['en', 'hi', 'ml'].indexOf(p.lang) < 0) throw new DtError('invalid', 'invalid', [{ field: 'lang', message: 'Unknown language' }]);
  Tx.run('language', user, function (tx) { tx.update('mdm.user', user.id, { ui_language: p.lang }); });
  return uiBundleFor_(p.lang, p.uiv);
}

function apiModules_(p, user) {
  var cat = Store.all('cfg.module');
  var sw = {}; Store.find('cfg.module_switch', function (r) { return r.company_id === user.companyId; }).forEach(function (r) { sw[r.module_code] = r; });
  var profiles = Store.find('mdm.company_profile', function (r) { return r.company_id === user.companyId; }).map(function (r) { return r.profile_code; });
  // Drop 23.6: the primary profile; DigiTrans also gets every profile with its default modules
  var prim = Store.find('mdm.company_profile', function (r) { return r.company_id === user.companyId && dtBool_(r.is_primary); })[0];
  var plist = null;
  if (user.isDigiTrans) { var by = {}; Store.all('cfg.profile_module').forEach(function (r) { (by[r.profile_code] = by[r.profile_code] || []).push(r.module_code); });
    plist = Object.keys(by).sort(dtProfileSort_).map(function (c) { return { code: c, modules: by[c] }; }); }
  var main = prim ? prim.profile_code : (profiles[0] || '');
  var others = profiles.filter(function (c) { return c !== main; }).sort(dtProfileSort_);   // Drop 23.8: the company's other profiles
  return { profile: main, others: others, profileList: plist, profiles: profiles, modules: cat.map(function (m) {
    var s = sw[m.code] || {};
    return { code: m.code, name: m.name, kind: m.kind, mandatory: dtBool_(m.mandatory), dependsOn: JSON.parse(m.depends_on || '[]'),
      on: dtBool_(s.is_on) || dtBool_(m.mandatory), id: s.id, version: s.version };
  }).filter(function (m) { return user.isDigiTrans || m.on; }),   // the client sees what it has; DigiTrans sees the whole catalogue
  canSwitch: user.isDigiTrans && user.can('cfg.module_switch.switch'),
  // Drop 22: the company's product and parts (the client sees them read-only; only DigiTrans changes them)
  parts: (function (off) { return PARTS_.map(function (x) { return { code: x.code, on: !off[x.code] }; }); })(dtPartsOff_(user.companyId)),
  product: String(Config.setting(user.companyId, 'product.code', '') || 'full'), products: PRODUCTS_, canParts: !!user.isDigiTrans };
}

/** Drop 23.6: profiles in the dictionary's order (production, trade, retail, services, platform), then by number. */
function dtProfileSort_(a, b) {
  var g = 'MTRSP', d = g.indexOf(a.charAt(0)) - g.indexOf(b.charAt(0));
  return d || (parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10));
}
/**
 * Drop 23.6 / 23.8: p {code, reason, op}. DigiTrans keeps the company's business profiles: op 'main' (the default) makes the code the
 * main profile (a code already held as another profile swaps with the main, which becomes another profile; a new code replaces the
 * main), 'add' holds it as another profile, 'remove' drops another profile (soft delete). A profile switches no module. Logged as switch.
 */
function apiProfileSet_(p, user) {
  if (!user.isDigiTrans) throw new DtError('no_access', 'msg.no_access');
  var op = String(p.op || 'main'), code = String(p.code || '').trim().toUpperCase(), reason = String(p.reason || '').trim();
  if (['main', 'add', 'remove'].indexOf(op) < 0) throw new DtError('invalid', 'Unknown op ' + dtShown_(p.op));
  var known = {}; Store.all('cfg.profile_module').forEach(function (r) { known[r.profile_code] = true; });
  if (!known[code]) throw new DtError('invalid', 'invalid', [{ field: 'pf_code', message: 'Unknown profile ' + code }]);
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'pf_reason', message: 'msg.required' }]);
  var rows = Store.find('mdm.company_profile', function (r) { return r.company_id === user.companyId; });
  var prim = rows.filter(function (r) { return dtBool_(r.is_primary); })[0] || rows[0], same = rows.filter(function (r) { return r.profile_code === code; })[0];
  if (op === 'add') {
    if (same) throw new DtError('invalid', 'Nothing to change');
    Tx.run('profile_set', user, function (tx) {
      var id = tx.insert('mdm.company_profile', { profile_code: code, is_primary: !prim, active_from: new Date() }).id;
      tx.log('mdm.company_profile', id, 'switch', (prim ? 'Other profile added: ' : 'Profile ') + code + ': ' + reason);
    });
    return apiModules_({}, user);
  }
  if (op === 'remove') {
    if (!same || same === prim) throw new DtError('invalid', 'invalid', [{ field: 'pf_code', message: same ? 'The main profile cannot be removed' : 'Not one of the company profiles' }]);
    Tx.run('profile_set', user, function (tx) {
      tx.update('mdm.company_profile', same.id, { deleted_at: new Date() });
      tx.log('mdm.company_profile', same.id, 'switch', 'Other profile removed: ' + code + ': ' + reason);
    });
    return apiModules_({}, user);
  }
  if (prim && prim.profile_code === code && dtBool_(prim.is_primary)) throw new DtError('invalid', 'Nothing to change');
  var was = prim ? prim.profile_code : '';
  Tx.run('profile_set', user, function (tx) {
    var id;
    if (same) { tx.update('mdm.company_profile', same.id, { is_primary: true }); if (prim && prim.id !== same.id) tx.update('mdm.company_profile', prim.id, { is_primary: false }); id = same.id; }
    else if (prim) { tx.update('mdm.company_profile', prim.id, { profile_code: code, is_primary: true, active_from: new Date() }); id = prim.id; }
    else id = tx.insert('mdm.company_profile', { profile_code: code, is_primary: true, active_from: new Date() }).id;
    tx.log('mdm.company_profile', id, 'switch', 'Profile ' + (was ? was + ' → ' : '') + code + ': ' + reason);
  });
  return apiModules_({}, user);
}

/** Drop 22: the product whose parts are exactly these (on), else custom. */
function dtProductOf_(on) {
  var want = Object.keys(on).filter(function (c) { return on[c]; }).sort().join();
  for (var k in PRODUCTS_) if (PRODUCTS_[k].slice().sort().join() === want) return k;
  return 'custom';
}

/** Drop 22: p {product?, parts?: {code: bool}, reason}. DigiTrans picks the company's product or single parts; both settings in one save, one edit-log row. */
function apiPartsApply_(p, user) {
  if (!user.isDigiTrans) throw new DtError('no_access', 'msg.no_access');
  var reason = String(p.reason || '').trim();
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  var known = {}; PARTS_.forEach(function (x) { known[x.code] = true; });
  var offNow = dtPartsOff_(user.companyId), on = {}, was = {};
  PARTS_.forEach(function (x) { was[x.code] = !offNow[x.code]; on[x.code] = was[x.code]; });
  if (p.product) {
    if (!PRODUCTS_[p.product]) throw new DtError('invalid', 'Unknown product ' + p.product);
    PARTS_.forEach(function (x) { on[x.code] = PRODUCTS_[p.product].indexOf(x.code) >= 0; });
  }
  Object.keys(p.parts || {}).forEach(function (c) { if (!known[c]) throw new DtError('invalid', 'Unknown part ' + c); on[c] = !!p.parts[c]; });
  var product = dtProductOf_(on), codeNow = String(Config.setting(user.companyId, 'product.code', '') || 'full');
  var applied = PARTS_.filter(function (x) { return on[x.code] !== was[x.code]; }).map(function (x) { return { code: x.code, on: on[x.code] }; });
  if (!applied.length && product === codeNow) throw new DtError('invalid', 'Nothing to change');
  var offList = PARTS_.filter(function (x) { return !on[x.code]; }).map(function (x) { return x.code; }).join(',') || 'none';
  var rows = {}; Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && /^product\./.test(x.key); }).forEach(function (x) { rows[x.key] = x; });
  Tx.run('parts_apply', user, function (tx) {
    var ids = {};
    [['product.code', product], ['product.parts_off', offList]].forEach(function (kv) {
      var r = rows[kv[0]];
      if (r) { tx.update('cfg.settings', r.id, { value: kv[1], next_value: '', next_effective_from: '' }); ids[kv[0]] = r.id; }
      else ids[kv[0]] = tx.insert('cfg.settings', { key: kv[0], value: kv[1], module: 'CORE', locked_by_digitrans: true }).id;
    });
    // one edit-log row for the pair, with what was and what is now
    tx.audit = tx.audit.filter(function (a) { return a.table !== 'cfg.settings'; });
    tx.audit.push({ table: 'cfg.settings', id: ids['product.code'], action: 'switch', before: { product: codeNow, parts_off: (rows['product.parts_off'] || {}).value || 'none' }, after: { product: product, parts_off: offList },
      reason: 'Product: ' + product + (applied.length ? '; ' + applied.map(function (a) { return a.code + (a.on ? ' on' : ' off'); }).join(', ') : '') + ': ' + reason });
  });
  var out = apiModules_({}, user);
  out.applied = applied;
  return out;
}

function apiModuleSwitch_(p, user) { return apiModuleApply_({ changes: [{ code: p.code, on: !!p.on }], reason: p.reason, confirm: p.confirm }, user); }

/** Several module changes checked together and saved in one go: dependencies are judged on the state after all of them. */
function apiModuleApply_(p, user) {
  if (!user.isDigiTrans) throw new DtError('no_access', 'msg.no_access');   // switched on after purchase and a workflow study: DigiTrans only
  var cat = {}; Store.all('cfg.module').forEach(function (m) { cat[m.code] = m; });
  var now = Modules.on(user.companyId), after = {}, changes = [], seen = {};
  Object.keys(now).forEach(function (k) { if (now[k]) after[k] = true; });
  dtList_(p.changes, 'changes').forEach(function (c) {
    var m = c && cat[c.code];
    if (!m) throw new DtError('invalid', 'Unknown module ' + dtShown_(c && c.code));
    if (seen[c.code]) return; seen[c.code] = true;
    if (dtBool_(m.mandatory)) throw new DtError('invalid', m.code + ' is always on');
    if (!!c.on === !!now[c.code]) return;   // no change
    changes.push({ code: c.code, on: !!c.on });
    if (c.on) after[c.code] = true; else delete after[c.code];
  });
  if (!changes.length) throw new DtError('invalid', 'Nothing to change');
  var problems = [];
  Object.keys(after).forEach(function (k) {
    var m = cat[k]; if (!m) return;
    var miss = JSON.parse(m.depends_on || '[]').filter(function (d) { return !after[d] && !dtBool_((cat[d] || {}).mandatory); });
    if (miss.length) problems.push(k + ' needs ' + miss.join(', '));
  });
  if (problems.length) throw new DtError('invalid', 'These changes leave modules without what they need: ' + problems.join('; '));
  var open = [];
  changes.forEach(function (c) { if (!c.on) dtOpenDocs_(c.code, user).forEach(function (x) { open.push(c.code + ': ' + x); }); });
  if (open.length && !p.confirm) return { needConfirm: true, open: open.slice(0, 50) };
  var rows = {}; Store.find('cfg.module_switch', function (r) { return r.company_id === user.companyId; }).forEach(function (r) { rows[r.module_code] = r; });
  Tx.run('module_switch', user, function (tx) {
    changes.forEach(function (c) {
      var s = rows[c.code], v = { is_on: c.on, changed_by: user.id, changed_at: new Date(), reason: p.reason || '' };
      if (s) tx.update('cfg.module_switch', s.id, v); else tx.insert('cfg.module_switch', Object.assign({ module_code: c.code }, v));
      tx.log('cfg.module_switch', c.code, 'switch', (c.on ? 'on' : 'off') + (p.reason ? ': ' + p.reason : ''));
    });
  });
  var out = apiModules_({}, dtPartsApply_(Auth.context(Store.get('mdm.user', user.id), Store.get('mdm.company', user.companyId), user.sessionRef)));
  out.applied = changes;
  return out;
}

/** Open documents that would become read-only if a module is switched off. */
function dtOpenDocs_(code, user) {
  var out = [];
  if (code === 'C3') Store.find('sales.sales_order', function (r) { return ['closed', 'cancelled', 'invoiced'].indexOf(r.status) < 0; }).forEach(function (r) { out.push('Order ' + r.so_no); });
  if (code === 'X1') Store.find('sales.delivery', function (r) { return ['delivered', 'returned'].indexOf(r.status) < 0; }).forEach(function (r) { out.push('Delivery ' + r.delivery_no); });
  if (code === 'C5') Store.find('fin.receipt', function (r) { return r.status === 'draft'; }).forEach(function (r) { out.push('Receipt ' + r.receipt_no); });
  return out.slice(0, 50);
}

function apiUsers_(p, user) {
  var roles = Store.all('mdm.role').filter(function (r) { return r.code !== 'DT_SUPER' || user.isDigiTrans; });
  var ur = Store.all('mdm.user_role');
  // Drop 8.6.1: the people who work in this company (a role here); people of the other group companies are offered apart
  var here = {}, many = Store.all('mdm.company').length > 1, others = [];
  Store.all('mdm.user').forEach(function (u) { here[u.id] = !many || Auth.companies(u).some(function (c) { return c.id === user.companyId; }); });
  if (many && user.can('mdm.user.edit')) others = Store.all('mdm.user').filter(function (u) { return !here[u.id] && !dtBool_(u.is_protected) && u.status === 'active'; }).map(function (u) {
    return { id: u.id, version: u.version, login: u.login, name: u.display_name, method: u.auth_method, lang: u.ui_language, companies: Auth.companies(u).map(function (c) { return c.trade_name || c.legal_name; }) };
  });
  var seen = {}; Store.all('cfg.session').forEach(function (x) { var t = x.last_seen_at || x.started_at; if (t && (!seen[x.user_id] || new Date(t) > new Date(seen[x.user_id]))) seen[x.user_id] = t; });   // Drop 19.47: last signed in, one pass
  var users = Store.all('mdm.user').filter(function (u) { return here[u.id] && (!dtBool_(u.is_protected) || user.isDigiTrans); }).map(function (u) {
    return { id: u.id, version: u.version, login: u.login, name: u.display_name, kind: u.user_kind, method: u.auth_method, lang: u.ui_language,
      status: u.status, protected: dtBool_(u.is_protected), manage: dtMayManageUser_(user, u), mustChange: dtBool_(u.must_change_secret), lastSeen: seen[u.id] || '', employee: u.employee_id && typeof dtEmpName_ === 'function' ? (function (e) { return e ? { id: e.id, code: e.employee_code, name: dtEmpName_(e), status: e.status } : null; })(Store.get('mdm.employee', u.employee_id)) : null,   // Drop 19.73
      roles: ur.filter(function (x) { return x.user_id === u.id && dtRoleCurrent_(x); }).map(function (x) { var r = Store.get('mdm.role', x.role_id); return r ? r.code : ''; }),
      dash: typeof dtDashMaySet_ === 'function' && dtDashMaySet_(user, u, ur.filter(function (x) { return x.user_id === u.id && dtRoleCurrent_(x); }).map(function (x) { var r = Store.get('mdm.role', x.role_id); return r && dtRoleOn_(r) && r.authority_level; }).filter(Boolean).sort()[0]) };   // Drop 25: may set this person's dashboard
  });
  // Drop 19.73: employees with no sign-in, to link a user to (for those who may link)
  var linked = {}; Store.all('mdm.user').forEach(function (u) { if (u.employee_id) linked[u.employee_id] = 1; });
  var noSignIn = (user.can('mdm.employee.access') || user.can('mdm.user.edit')) && Config.has('mdm.employee') && typeof dtEmpName_ === 'function' ? Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.status !== 'exited' && !linked[e.id]; }).map(function (e) { return { id: e.id, code: e.employee_code, name: dtEmpName_(e) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) : [];
  return { noSignIn: noSignIn, canMakeEmployee: user.can('mdm.employee.create'), users: users, roles: roles.map(function (r) { return { code: r.code, name: r.name, level: r.authority_level, on: dtRoleOn_(r), kind: r.kind || 'system', dept: r.department_code || '', give: dtMayGiveRole_(user, r) }; }), canEdit: user.can('mdm.user.edit'), canReset: user.can('mdm.user.reset_secret'), canAccess: user.can('mdm.user_permission.edit'), canDash: user.can('mdm.user_widget.lock'), me: user.id, others: others };
}

function apiUserSave_(p, user) {
  var roles = {}; Store.all('mdm.role').forEach(function (r) { roles[r.code] = r; });
  var want = dtList_(p.roles, 'roles').filter(function (c) { return typeof c === 'string' && roles[c]; });
  if (want.indexOf('DT_SUPER') >= 0 && !user.isDigiTrans) throw new DtError('no_access', 'msg.no_access');
  if (want.indexOf('CLIENT_SUPER') >= 0 && !(user.isDigiTrans || user.roles.indexOf('CLIENT_SUPER') >= 0)) throw new DtError('no_access', 'msg.no_access');
  // nobody changes their own roles, and a role at your own level or above is given or taken away only by the Super admin or an owner (L1)
  if (p.id && p.id === user.id && !user.isDigiTrans) {
    var mine = Store.find('mdm.user_role', function (x) { return x.user_id === user.id && dtRoleCurrent_(x); }).map(function (x) { return (Store.get('mdm.role', x.role_id) || {}).code; }).filter(Boolean).sort().join(',');
    if (mine !== want.slice().sort().join(',')) throw new DtError('no_access', 'Someone else must change your own roles');
  }
  var heldNow = p.id && Store.find('mdm.user_role', function (x) { return x.user_id === p.id && dtRoleCurrent_(x); }).some(function (x) { return (Store.get('mdm.role', x.role_id) || {}).code === 'STAT_AUDITOR'; });
  if (want.indexOf('STAT_AUDITOR') >= 0 && !heldNow) throw new DtError('invalid', 'Statutory Auditor is given under Audit, with an end date');   // Drop 10.9
  if (heldNow && want.some(function (c) { return c !== 'STAT_AUDITOR'; })) throw new DtError('invalid', 'An auditor holds no other role');
  var heldBefore = p.id ? Store.find('mdm.user_role', function (x) { return x.user_id === p.id && dtRoleCurrent_(x); }).map(function (x) { return (Store.get('mdm.role', x.role_id) || {}).code; }).filter(Boolean) : [];
  var moved = want.filter(function (c) { return heldBefore.indexOf(c) < 0; }).concat(heldBefore.filter(function (c) { return want.indexOf(c) < 0; }));
  moved.forEach(function (c) { if (roles[c] && !dtMayGiveRole_(user, roles[c])) throw new DtError('no_access', roles[c].name + ' is at your level or above: the Super admin gives or removes it'); });
  var pin = null, pw = null, result = {}, endFor = null;
  Tx.run('user_save', user, function (tx) {
    var id = p.id;
    if (id) {
      var before = typeof id === 'string' ? Store.get('mdm.user', id) : null;
      if (!before) throw new DtError('not_found', 'Not found');   // pass 4
      if (dtBool_(before.is_protected) && !(user.isDigiTrans && user.id === id)) throw new DtError('no_access', 'msg.no_access');
      if (!dtMayManageUser_(user, before)) throw new DtError('no_access', 'This person holds a role at your level or above: the Super admin changes their sign-in');   // roles pass 5
      tx.update('mdm.user', id, { login: String(p.login).trim().toLowerCase(), display_name: p.name, ui_language: p.lang || 'en', status: p.status || 'active', auth_method: p.method || before.auth_method || 'pin' }, p.version);
      if ((p.status || 'active') !== 'active' && before.status === 'active') endFor = id;
    } else {
      var ts = dtTempSecrets_(); pin = ts.pin; pw = ts.password;
      var row = tx.insert('mdm.user', Object.assign({ login: String(p.login || '').trim().toLowerCase(), display_name: p.name, user_kind: 'employee', auth_method: p.method || 'pin',
        employee_id: p.employeeId || '', mfa_enabled: false, ui_language: p.lang || 'en',
        default_branch_id: user.branchId, failed_attempts: 0, is_protected: false, status: 'active' }, ts.fields));
      id = row.id;
    }
    var current = Store.find('mdm.user_role', function (x) { return x.user_id === id && dtRoleCurrent_(x); });
    current.forEach(function (x) {
      var code = (Store.get('mdm.role', x.role_id) || {}).code;
      if (want.indexOf(code) < 0) {
        if (code === 'DT_SUPER' && !user.isDigiTrans) return;
        tx.update('mdm.user_role', x.id, { valid_to: new Date() });
      }
    });
    want.forEach(function (code) {
      if (!current.some(function (x) { return (Store.get('mdm.role', x.role_id) || {}).code === code; }) && !dtRoleOn_(roles[code])) throw new DtError('invalid', roles[code].name + ' is switched off: switch it on under Job roles first');
      if (!current.some(function (x) { return (Store.get('mdm.role', x.role_id) || {}).code === code; }))
        tx.insert('mdm.user_role', { user_id: id, role_id: roles[code].id, company_id: user.companyId, branch_id: '', valid_from: new Date() });
    });
    result.id = id;
  });
  if (endFor) Auth.endSessions(endFor, 'disabled');
  return { id: result.id, tempPin: pin, tempPassword: pw };
}

function apiUserReset_(p, user) {
  var u = Store.get('mdm.user', p.id);
  if (!u) throw new DtError('not_found', 'Not found');
  if (dtBool_(u.is_protected) && !(user.isDigiTrans && user.id === u.id)) throw new DtError('no_access', 'msg.no_access');
  if (!dtMayManageUser_(user, u)) throw new DtError('no_access', 'This person holds a role at your level or above: the Super admin gives them a new PIN');   // roles pass 5
  var ts = dtTempSecrets_();
  Tx.run('reset_secret', user, function (tx) { tx.update('mdm.user', u.id, Object.assign({ failed_attempts: 0, locked_until: '' }, ts.fields)); tx.log('mdm.user', u.id, 'update', 'One-time PIN and password issued'); });
  Auth.endSessions(u.id, 'secret_reset');
  return { tempPin: ts.pin, tempPassword: ts.password };
}

var COMPANY_FIELDS = ['legal_name', 'trade_name', 'constitution', 'pan', 'registration_no', 'address_line1', 'address_line2', 'city', 'district', 'state_code', 'pin_code', 'default_session_timeout_minutes'];
function apiCompany_(p, user) {
  var c = Store.get('mdm.company', user.companyId), out = { id: c.id, version: c.version };
  COMPANY_FIELDS.forEach(function (f) { out[f] = f === 'pan' ? (c.pan_last4 ? '******' + c.pan_last4 : '') : c[f]; });
  out.states = Store.all('mdm.gst_state').map(function (s) { return { code: s.code, name: s.name }; });
  out.constitutions = Config.table('mdm.company').cols.filter(function (x) { return x.n === 'constitution'; })[0].ch.split(',');
  out.export_under_lut = String(Config.setting(user.companyId, 'export.under_lut', 'no')) === 'yes' ? 'yes' : 'no';
  out.tab = dtTabOut_(user.companyId);
  return out;
}
function apiCompanySave_(p, user) {
  var ch = {};
  COMPANY_FIELDS.forEach(function (f) { if (p[f] !== undefined) ch[f] = p[f]; });
  if (ch.pan && /^[A-Z]{5}\d{4}[A-Z]$/.test(String(ch.pan).toUpperCase())) { ch.pan = Crypto.enc(String(ch.pan).toUpperCase()); ch.pan_last4 = String(p.pan).slice(-4).toUpperCase(); }
  else if (ch.pan && String(ch.pan).indexOf('******') === 0) delete ch.pan;
  else if (ch.pan) throw new DtError('invalid', 'invalid', [{ field: 'pan', code: 'format', message: 'PAN looks like ABCDE1234F' }]);
  if (ch.pin_code && !/^\d{6}$/.test(String(ch.pin_code))) throw new DtError('invalid', 'invalid', [{ field: 'pin_code', code: 'format', message: '6 digits' }]);
  var lut = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && x.key === 'export.under_lut'; })[0];
  var wantLut = p.export_under_lut === 'yes' ? 'yes' : p.export_under_lut === 'no' ? 'no' : null;
  Tx.run('company_save', user, function (tx) {
    tx.update('mdm.company', user.companyId, ch, p.version);
    // exports under a Letter of Undertaking (LUT) are billed without IGST
    if (wantLut && lut && lut.value !== wantLut) tx.update('cfg.settings', lut.id, { value: wantLut });
    else if (wantLut && !lut) tx.insert('cfg.settings', { key: 'export.under_lut', value: wantLut, module: 'C2', locked_by_digitrans: false });
  });
  return apiCompany_({}, user);
}

/**
 * Logo shown in the title bar of every screen. The page sends a PNG or JPEG already scaled down (data URL);
 * it is kept as a file in the documents folder and its id in mdm.company.logo_drive_file. remove: true takes it away.
 */
function apiCompanyLogo_(p, user) {
  var c = Store.get('mdm.company', user.companyId), fileId = '';
  if (!p.remove) {
    var m = /^data:(image\/(png|jpeg));base64,([A-Za-z0-9+\/=]+)$/.exec(String(p.dataUrl || ''));
    if (!m) throw new DtError('invalid', 'invalid', [{ field: 'logo', message: 'Use a PNG or JPG picture' }]);
    var bytes = Utilities.base64Decode(m[3]);
    if (bytes.length > 200 * 1024) throw new DtError('invalid', 'invalid', [{ field: 'logo', message: 'The picture is too large (200 KB at most)' }]);
    var folder = dtDocsRoot_();
    fileId = folder.createFile(Utilities.newBlob(bytes, m[1], 'logo.' + (m[2] === 'png' ? 'png' : 'jpg'))).getId();
  }
  var old = c.logo_drive_file;
  try {
    Tx.run(p.remove ? 'logo_remove' : 'logo_upload', user, function (tx) { tx.update('mdm.company', c.id, { logo_drive_file: fileId }); });
  } catch (e) {
    if (fileId) DriveApp.getFileById(fileId).setTrashed(true);
    if (e instanceof DtError && e.errors.length) throw new DtError('invalid', 'invalid', [{ field: 'logo', message: 'Complete and save the company details first (missing: ' + e.errors.map(function (x) { return x.field; }).join(', ') + ')' }]);
    throw e;
  }
  if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) { /* already gone */ } }
  Cache_.drop('logo:' + c.id);
  return { logo: dtLogo_(c.id) };
}

/** The company's logo as a data URL (cached), or ''. */
function dtLogo_(companyId) {
  var c = Store.get('mdm.company', companyId);
  if (!c || !c.logo_drive_file) return '';
  var key = 'logo:' + c.id, hit = Cache_.get(key);
  if (hit && hit.f === c.logo_drive_file) return hit.u;
  try {
    var blob = DriveApp.getFileById(c.logo_drive_file).getBlob();
    var u = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
    Cache_.put(key, { f: c.logo_drive_file, u: u });
    return u;
  } catch (e) { return ''; }
}

/** Corporate colours (cfg.settings brand.primary / brand.accent); empty means the standard DigiTrans colours. */
function dtColours_(companyId) {
  return { primary: Config.setting(companyId, 'brand.primary', ''), accent: Config.setting(companyId, 'brand.accent', '') };
}
function apiCompanyColours_(p, user) {
  var want = { 'brand.primary': String(p.primary || '').toUpperCase(), 'brand.accent': String(p.accent || '').toUpperCase() };
  Object.keys(want).forEach(function (k) { if (want[k] && !/^#[0-9A-F]{6}$/.test(want[k])) throw new DtError('invalid', 'invalid', [{ field: k === 'brand.primary' ? 'primary' : 'accent', message: 'Pick a colour' }]); });
  Tx.run('brand_colours', user, function (tx) {
    Object.keys(want).forEach(function (k) {
      var row = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && x.key === k; })[0];
      if (row) { if (row.value !== want[k]) tx.update('cfg.settings', row.id, { value: want[k] }); }
      else tx.insert('cfg.settings', { key: k, value: want[k], module: 'CORE', locked_by_digitrans: false });
    });
  });
  return { colours: dtColours_(user.companyId) };
}
/** Document numbers: the format and next number of each kind of document in the current year, with a preview. */
function apiNumbers_(p, user) {
  var fy = Ledger.year(user, new Date());
  var rows = Store.find('mdm.number_series', function (r) { return r.company_id === user.companyId && r.fiscal_year_id === fy.id; });
  return { year: fy.name, canEdit: user.can('mdm.number_series.edit'), rows: rows.map(function (r) {
    var ctx = { fy: fy.name, date: new Date() };
    return { id: r.id, version: r.version, type: r.document_type, pattern: r.pattern, next: Number(r.next_number),
      preview: [Numbers.format(r.pattern, Number(r.next_number), ctx), Numbers.format(r.pattern, Number(r.next_number) + 1, ctx)], problems: Numbers.check(r.document_type, r.pattern, ctx) };
  }).sort(function (a, b) { return Object.keys(NUMBER_TARGETS).indexOf(a.type) - Object.keys(NUMBER_TARGETS).indexOf(b.type); }) };
}
function apiNumberSave_(p, user) {
  var r = Store.get('mdm.number_series', p.id); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var fy = Store.get('mdm.fiscal_year', r.fiscal_year_id) || {}, pattern = String(p.pattern || '').trim(), next = Number(p.next);
  var probs = Numbers.check(r.document_type, pattern, { fy: fy.name, date: new Date() }), errs = probs.map(function (m) { return { field: 'pattern', message: m }; });
  // the running number may move forward, never back: going back could repeat numbers already issued
  if (!(next >= 1) || Math.floor(next) !== next) errs.push({ field: 'next', message: 'Enter a whole number' });
  else if (next < Number(r.next_number)) errs.push({ field: 'next', message: 'The next number can only go up (it is ' + r.next_number + ' now)' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('number_format', user, function (tx) { tx.update('mdm.number_series', r.id, { pattern: pattern, next_number: next }, p.version); });
  return apiNumbers_({}, user);
}
/** Name and logo for the sign-in screen (no sign-in needed). */
function dtBrand_() {
  var c = Store.all('mdm.company')[0] || {};
  return { name: c.trade_name || c.legal_name || 'DigiTrans', logo: c.id ? dtLogo_(c.id) : '', colours: c.id ? dtColours_(c.id) : {} };
}

/** Drop 19.37: editlog.list {q}: the latest 200 entries, or with q those among the latest EDITLOG_TAIL_ whose document, table, action,
 * reason or person holds every word (the log only grows: it read the whole year to show 200). */
var EDITLOG_TAIL_ = 5000;
function apiEditLog_(p, user) {
  var names = {}, hidden = {}, q = String(p.q || '').toLowerCase().split(/\s+/).filter(Boolean);
  Store.all('mdm.user', true).forEach(function (u) { names[u.id] = u.display_name; if (dtBool_(u.is_protected) && !user.isDigiTrans) hidden[u.id] = true; });
  var all; try { all = Store.tail('wf.audit_log', q.length ? EDITLOG_TAIL_ : 200); } catch (e) { all = Store.all('wf.audit_log').slice(q.length ? -EDITLOG_TAIL_ : -200); }
  if (typeof dtLogHidden_ === 'function') all = all.filter(function (a) { return !dtLogHidden_(user, a); });   // final review I1: no R&D row for whoever does not see R&D
  if (typeof dtLogMask_ === 'function') all = all.map(function (a) { return dtLogMask_(user, a); });   // Drop 19.78: a sealed quote's figures stay hidden, in the search too
  var rows = all.filter(function (r) { if (!q.length) return true; var t = [r.schema_table, r.action, r.after, r.before, r.reason, hidden[r.user_id] ? 'system' : names[r.user_id] || r.job_name].join(' '); if (!DT_SEES_DT_) t = dtHideDtText_(t); t = t.toLowerCase(); return q.every(function (w) { return t.indexOf(w) >= 0; }); }).reverse().slice(0, 200);
  return rows.map(function (r) {
    // the client never sees the DigiTrans account by name: its changes show as "System"
    return { seq: r.seq, at: r.logged_at, who: hidden[r.user_id] ? '' : (names[r.user_id] || r.job_name || ''), system: !!hidden[r.user_id] || (!r.user_id && !!r.job_name),
      table: r.schema_table, action: r.action, before: r.before, after: r.after, reason: r.reason };
  });
}

/** Field encryption: AES is not built into Apps Script, so values are sealed with an HMAC keystream (key in Script Properties). */
var Crypto = {
  _key: function () { return dtProps_().getProperty('ENC_KEY'); },
  enc: function (plain) {
    var iv = Utilities.getUuid(), bytes = Utilities.newBlob(plain).getBytes(), ks = Crypto._stream(iv, bytes.length);
    var x = bytes.map(function (b, i) { return (b ^ ks[i]) << 24 >> 24; });
    return 'enc1:' + iv + ':' + Utilities.base64Encode(x);
  },
  dec: function (sealed) {
    var parts = String(sealed).split(':'); if (parts[0] !== 'enc1') return sealed;
    var bytes = Utilities.base64Decode(parts[2]), ks = Crypto._stream(parts[1], bytes.length);
    return Utilities.newBlob(bytes.map(function (b, i) { return (b ^ ks[i]) << 24 >> 24; })).getDataAsString();
  },
  _stream: function (iv, n) {
    var out = [], i = 0;
    while (out.length < n) { out = out.concat(Utilities.computeHmacSha256Signature(iv + ':' + (i++), Crypto._key())); }
    return out.slice(0, n);
  }
};

/** Roles pass 5: may this person change another person's sign-in (name, login, status, a new one-time PIN) or access? DigiTrans: anyone;
 *  nobody else the DigiTrans account (rule 6); the Super admin: anyone else; nobody else the Super admin; an L1 holder (owner): anyone else;
 *  everyone else only people whose every role is below their own level (as with giving roles), so an L2 administrator cannot take over
 *  the owner's, the Super admin's or the General Manager's sign-in. Oneself: as before (own roles and access are refused apart). */
function dtMayManageUser_(user, target) {
  if (!target) return false;
  if (user.isDigiTrans) return true;
  if (dtBool_(target.is_protected)) return false;
  if (target.id === user.id) return true;
  var held = Store.find('mdm.user_role', function (x) { return x.user_id === target.id && dtRoleCurrent_(x); }).map(function (x) { return Store.get('mdm.role', x.role_id); }).filter(Boolean);
  if (user.roles.indexOf('CLIENT_SUPER') >= 0) return true;
  if (held.some(function (r) { return r.code === 'CLIENT_SUPER' || r.code === 'DT_SUPER'; })) return false;
  var mine = user.level || 'L4';
  if (mine === 'L1') return true;
  return held.every(function (r) { return r.code === 'STAFF' || (r.authority_level || 'L4') > mine; });
}
/** May this person give or take away this role? DigiTrans and the Super admin: any (the Super admin role itself only by them);
 *  an L1 holder (owner): any but the Super admin roles; everyone else: only roles below their own authority level. */
function dtMayGiveRole_(user, role) {
  if (user.isDigiTrans) return true;
  if (['DT_SUPER'].indexOf(role.code) >= 0) return false;
  if (user.roles.indexOf('CLIENT_SUPER') >= 0) return true;
  if (role.code === 'CLIENT_SUPER') return false;
  if (role.code === 'STAFF') return true;
  var mine = user.level || 'L4', theirs = role.authority_level || 'L4';
  if (mine === 'L1') return true;
  return theirs > mine;   // 'L3' > 'L2': strictly below
}

