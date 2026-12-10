/**
 * Repair rows written in the old column order after setupAll had already added the Drop 7 columns (the live web app was
 * still the earlier version). Such a row has every value from the first new column onwards one or more places to the left;
 * it is recognised by its version cell, which then holds a non-number while the old layout gives a whole number.
 * Safe to run more than once: rows that are right are left alone. setupAll runs it; it can also be run on its own.
 */
var DD18_COLUMNS_ = {"mdm.user": ["id", "employee_id", "login", "display_name", "user_kind", "auth_method", "secret_hash", "secret_salt", "must_change_secret", "mfa_enabled", "totp_secret", "ui_language", "default_branch_id", "session_timeout_minutes", "last_login_at", "failed_attempts", "locked_until", "access_expires_on", "is_protected", "status", "version", "created_by", "created_at", "updated_by", "updated_at", "deleted_at", "tx_id"], "mdm.item_category": ["id", "company_id", "name", "parent_id", "default_tax_code_id", "sampling_rate_pct", "version", "created_by", "created_at", "updated_by", "updated_at", "deleted_at", "tx_id"], "mdm.item_checklist": ["id", "company_id", "item_id", "kind", "version_no", "effective_from", "status", "note", "version", "created_by", "created_at", "updated_by", "updated_at", "deleted_at", "tx_id"], "purchase.purchase_order": ["id", "company_id", "branch_id", "po_no", "po_date", "po_type", "track", "track_reason", "rfq_id", "oral_approved_by", "oral_approved_at", "written_approval_due", "sent_method", "vendor_ack_on", "vendor_ack_ref", "amendment_no", "vendor_party_id", "purchase_request_id", "supplier_quote_id", "deliver_to_location_id", "expected_date", "payment_term_id", "vendor_state_code", "taxable_value", "tax_total", "total_value", "quotes_note", "approval_id", "sent_at", "status", "version", "created_by", "created_at", "updated_by", "updated_at", "deleted_at", "tx_id"], "sales.credit_note_line": ["id", "company_id", "branch_id", "credit_note_id", "line_no", "invoice_line_id", "item_id", "qty", "rate", "taxable_value", "tax_code_id", "cgst", "sgst", "igst", "cess", "return_stock", "qty_received", "condition", "location_id", "stock_ledger_id", "version", "created_by", "created_at", "updated_by", "updated_at", "deleted_at", "tx_id"], "wf.approval_request": ["id", "company_id", "branch_id", "transaction_type_id", "source_table", "source_id", "document_hash", "value", "unit", "department_code", "raised_by", "authority_rule_id", "decision_right_ids", "status", "owner_self_action", "submitted_at", "closed_at", "version", "created_by", "created_at", "updated_by", "updated_at", "deleted_at", "tx_id"]};
function repairShiftedRows(sheetFor) { try { return repairShiftedRowsRun_.apply(this, arguments); } finally { dtFlushRenew_(); } }   // Drop 24.5: writes sent, then their marks renewed
function repairShiftedRowsRun_(sheetFor) {
  var log = [];
  Object.keys(DD18_COLUMNS_).forEach(function (full) {
    var sh;
    try { sh = sheetFor ? sheetFor(full) : Store._sheet(full); } catch (e) { return; }
    if (!sh) return;
    var n = dtRepairSheet_(full, sh);
    if (n) { log.push('Rows put back in their columns: ' + full + ' (' + n + ')'); if (!sheetFor) Store.forget(full); }
  });
  try { Cache_.drop('dd' + DT.DD_VERSION); } catch (e) {}
  Logger.log(log.length ? log.join('\n') : 'No shifted rows found');
  return log;
}
/** One tab; returns the number of rows put back. setupAll calls it before it changes a tab's columns (Drop 8), so the
 *  shifted rows are mended against the header they were written next to. */
function dtRepairSheet_(full, sh) {
  var old = DD18_COLUMNS_[full]; if (!old || !sh) return 0;
  {
    var lr = sh.getLastRow(), lc = sh.getLastColumn(); if (lr < 2 || !lc) return 0;
    var all = sh.getRange(1, 1, lr, lc).getValues(), head = all[0].map(function (x) { return String(x).trim(); });
    var vNew = head.indexOf('version'), vOld = old.indexOf('version'); if (vNew < 0 || vOld < 0 || head.length <= old.length) return 0;
    var whole = function (x) { return /^\d+$/.test(String(x).trim()) && Number(x) > 0; }, fixed = 0;
    for (var i = 1; i < all.length; i++) {
      var r = all[i];
      if (!r[0] || whole(r[vNew]) || !whole(r[vOld])) continue;
      var byName = {}; old.forEach(function (c, j) { byName[c] = r[j]; });
      sh.getRange(i + 1, 1, 1, head.length).setValues([head.map(function (c) { return c in byName ? byName[c] : ''; })]);
      fixed++;
    }
    if (fixed) { try { Store.forget(full); } catch (e) {} }   // Drop 24.5: rows written straight to the tab renew its change mark
    return fixed;
  }
}
