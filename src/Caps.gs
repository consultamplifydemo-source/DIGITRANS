/**
 * Drop 19.80. Text people type starts with a capital letter: "ravi kumar" is saved as "Ravi kumar".
 * One rule, applied in the one write path (Tx.insert and Tx.update in Core.gs), so screens, Excel imports, the vendor, candidate and
 * booking pages and the background jobs all save it the same way. Only the first letter changes; the rest stays as typed.
 *
 * Which columns: a free-text column (text or varchar in the dictionary, no choices, no reference, not sealed or masked) whose name is
 * in CAPS_NAMES_. Every other free-text column name is in CAPS_KEEP_ with why it stays as typed (codes, numbers, e-mails, phones,
 * links, hashes, JSON, times, words the code compares). tests/sim/caps.js fails on a free-text column named in neither list, so a
 * new column is decided when it is made. CAPS_TABLE_ decides a column of one table against its name's list.
 *
 * What is left alone: a value whose first letter comes after something other than spaces or quotes ({{placeholder}}, 3 bags,
 * #12), a first word whose second letter is a capital (pH, iPhone, eBay), an e-mail or a link (@, http, www.), Hindi and Malayalam
 * (no capitals). Old rows are brought in step once by dtCapsExisting_ (setupAll, upgrade step 61).
 */
var CAPS_NAMES_ = [
  // names of people, places and things
  'name', 'legal_name', 'trade_name', 'display_name', 'full_name', 'first_name', 'middle_name', 'last_name', 'other_names', 'group_name',
  'requested_name', 'guest_name', 'buyer_name', 'vendor_name', 'supplier_name', 'contact_person', 'contact_name', 'holder_name',
  'emergency_name', 'emergency_relation', 'guardian_name', 'relationship', 'transporter_name', 'driver_name', 'driver', 'agency_name',
  'organisation', 'transporter', 'lender', 'issuer', 'insurer', 'grantor', 'firm', 'authority', 'trainer', 'provider', 'witness', 'received_by',
  'ok_by', 'got_by', 'deductor', 'bank_name', 'branch_name', 'drawn_on', 'designation', 'role_title', 'kra_title', 'title', 'label',
  'split_name', 'marketplace', 'channel', 'courier', 'thing', 'item', 'plan', 'uom',
  // addresses and places
  'address', 'address_line1', 'address_line2', 'city', 'district', 'region', 'place', 'place_seen', 'from_place', 'to_place', 'ship_to',
  'venue', 'area', 'location', 'current_location', 'territory', 'season',
  // what people write
  'asset_note', 'note', 'notes', 'remark', 'remarks', 'comment', 'comments', 'description', 'details', 'narration', 'line_narration', 'purpose',
  'subject', 'body', 'text', 'reply', 'question', 'terms', 'parameter', 'method', 'process', 'issue', 'fault', 'came_with',
  'solution', 'work_done', 'finding', 'findings', 'condition', 'condition_on_return', 'security', 'interest', 'outcome', 'citation',
  'strengths', 'to_improve', 'skills', 'criteria', 'preferences', 'justification', 'corrective_action', 'storage_note', 'warranty_note',
  'jd_purpose', 'jd_duties', 'jd_qualification', 'jd_experience', 'jd_skills', 'exit_interview', 'task', 'request_note',
  'decision_note', 'close_note', 'closing_note', 'closed_note', 'end_note', 'lost_note', 'match_note', 'purchase_note', 'quotes_note',
  'rate_note', 'scope_note', 'wait_note', 'reject_note', 'adjust_note', 'damage_note', 'company_note', 'auditor_note', 'reason_note',
  'response_note', 'rejection_note', 'reward_note', 'resolution_note', 'escalation_note', 'vendor_ack_note',
  'manager_comment', 'second_comment', 'employee_comment', 'self_comment', 'stock_note', 'review_note', 'unblock_reason', 'shop_name', 'repay_reason', 'account_note', 'sent_back_reason',   // Drop 23
  'objective', 'condition_note', 'method_note',   // Drop 26: an R&D project's aim, a shelf-life condition, how a test was done
  // reasons
  'reason', 'cancel_reason', 'decline_reason', 'reopen_reason', 'status_reason', 'pick_reason', 'hold_reason', 'switch_reason',
  'suspension_reason', 'returned_reason', 'waiver_reason', 'choice_reason', 'track_reason', 'rate_override_reason', 'award_reason',
  'reject_reason', 'deviation_reason', 'decision_reason', 'short_reason', 'bounce_reason', 'return_reason', 'unlock_reason',
  'void_reason', 'out_void_reason', 'waive_reason', 'free_why', 'end_reason', 'undo_reason', 'close_reason', 'cut_reason', 'drop_reason', 'tune_reason',
  'stage_reason', 'stop_reason', 'skip_reason'   // Drop 26: an R&D project put on hold or dropped, a study stopped, a check skipped
];
var CAPS_KEEP_ = {
  // made by the system, or compared by the code
  system: ['tx_id', 'source_table', 'source_id', 'module', 'module_code', 'fiscal_year', 'route', 'history', 'changes', 'before',
    'letters', 'checks', 'dues', 'flags', 'problem', 'problems', 'last_problem', 'last_text', 'source_label', 'counted_as', 'job', 'job_name',
    'position', 'last_result', 'template', 'link', 'watches', 'action', 'icon', 'key', 'en', 'hi', 'ml', 'caption_en', 'caption_hi',
    'caption_ml', 'topic', 'detail', 'reward_kind', 'rejection_reason', 'schema', 'schema_table', 'spreadsheet_id', 'depends_on', 'next_value', 'value', 'stage', 'from_stage', 'to_stage', 'period',
    'band', 'final_band', 'measure', 'split', 'split_key', 'segment', 'section', 'request_source', 'source', 'promise_status', 'response_by',
    'sale_token', 'session_ref', 'tx_ref', 'ref_table', 'pair_key', 'line_key', 'observed', 'criteria_scores',
    'approval_fields', 'choices', 'pattern', 'sealed', 'reason_kind', 'sex', 'tags', 'allergens', 'keep_away_from', 'common_control', 'colour',
    'weekly_off', 'days', 'unit', 'purpose_kind', 'widget_id', 'default_roles'],   // Drop 25: a dashboard widget's id and the role codes it starts on for
  // codes and document numbers people copy from paper, kept exactly
  codes: ['code', 'doc_no', 'document_no', 'invoice_no', 'vendor_bill_no', 'bill_no', 'challan_no', 'vendor_challan_no', 'vendor_invoice_no',
    'eway_bill_no', 'ack_no', 'irn', 'signed_qr', 'batch_no', 'lot_no', 'serial_no', 'serial_text', 'identifier', 'instrument_no', 'cheque_no',
    'reference', 'hsn_sac', 'pin_code', 'barcode', 'other_barcodes', 'vehicle_no', 'reg_no', 'registration_no', 'lr_no', 'awb', 'udyam_no',
    'cin_llpin', 'uan', 'esic_no', 'bsr_code', 'port_code', 'sb_no', 'folio', 'certificate_no', 'licence_no', 'policy_no', 'tds_lower_cert_no',
    'tds_section', 'tcs_declaration', 'old_section', 'pay_code', 'gst_uqc', 'dial_code', 'trunk_prefix', 'employee_code', 'role_code',
    'profile_code', 'reports_to_role_code', 'assignee_role_code', 'department_code', 'template_code', 'reason_code', 'gstr1_arn', 'gstr3b_arn',
    'gstin', 'vendor_gstin', 'seller_gstin', 'from_gstin', 'to_gstin', 'old_gstin', 'new_gstin', 'pan',
    'upi_id', 'seal_no', 'sample_code', 'asset_no', 'ref_no', 'source_no', 'customer_po', 'customer_po_no', 'ext_order_no', 'client_ref',
    'sanction_ref', 'bill_ref', 'paid_ref', 'pay_reference', 'payout_ref', 'quote_ref', 'coa_ref', 'report_ref', 'evidence_ref', 'attachment_ref',
    'weighbridge_ref', 'vendor_ack_ref', 'receipt_document_ref', 'contract_no', 'claim_no', 'voucher_no', 'refund_no', 'ticket_no', 'so_no',
    'lead_no', 'quote_no', 'delivery_no', 'delivery_nos', 'pr_no', 'po_no', 'rfq_no', 'grn_no', 'entry_no', 'return_no', 'credit_note_no',
    'vendor_credit_note_no', 'transfer_no', 'recall_no', 'count_no', 'pick_no', 'adj_no', 'debit_no', 'lc_no', 'credit_no', 'receipt_no',
    'payment_no', 'freight_no', 'loan_no', 'inv_no', 'wo_no', 'job_no', 'pdc_no', 'rental_no', 'trip_no', 'move_no', 'kot_no', 'booking_no',
    'appt_no', 'visit_no', 'enrol_no', 'event_no', 'member_no', 'online_no', 'settle_no', 'lease_no', 'donation_no', 'cycle_no',
    'requisition_no', 'candidate_no', 'boe_no', 'qp_no', 'shop_gstin', 'gate_ref', 'serials',
    'trial_no', 'target_value'],   // Drop 26: an R&D trial's number; a spec's target as written (e.g. ≥ 1×10⁸, 6.5–7.5)   // Drop 23: purchase number, shop's GST number, gate reference, serial numbers
  // e-mails, phones, logins, links and files
  contact: ['email', 'personal_email', 'work_email', 'primary_email', 'requested_email', 'sent_to', 'phone', 'primary_phone', 'requested_phone',
    'emergency_phone', 'buyer_phone', 'shop_phone', 'phone_e164', 'e164', 'login', 'deployment_url', 'documents_folder', 'logo_drive_file', 'drive_file',
    'file_name', 'file_ref', 'file', 'mime_type', 'cv_file_ref', 'cv_file_name', 'photo_file_ref', 'in_photo_ref', 'out_photo_ref', 'letter_file_ref'],
  // secrets and their fingerprints
  secret: ['portal_token_hash',
    'token_hash', 'request_token_hash', 'request_device_hash', 'phone_hash', 'account_hash', 'pan_hash', 'file_hash', 'document_hash',
    'prev_hash', 'row_hash', 'giver_key', 'respondent_key'],
  // lists of ids, numbers and times kept as text
  numbers: ['approver_ids', 'assigned_site_ids', 'allowed_category_ids', 'vendor_party_ids', 'party_ids', 'present_ids', 'candidate_ids',
    'start_time', 'end_time', 'shift_start', 'shift_end', 'requested_in', 'requested_out', 'intended_time', 'due_time', 'visit_time',
    'time_from', 'lab_sample_qty', 'sample_qty', 'sample_size']
};
/** A column of one table decided against its name's list: true = capitalised, false = kept as typed. */
var CAPS_TABLE_ = {
  'cfg.tx_log.name': false,              // the save's name, e.g. booking_request
  'wf.notification.body': false,         // a notice exactly as the app wrote it, in the recipient's language
  'hr.candidate_message.text': false,    // exactly what was prepared for WhatsApp or e-mail
  'ops.collection_point.route': true,    // a route name people type (e.g. Aluva east)
  'ops.collection_round.route': true,
  'mdm.exchange_rate.source': true,      // e.g. FBIL reference rate
  'wf.conversation.last_text': true      // the latest message shown on the list, as the message itself (found by pass 4)
};
/** Tables never touched: the edit log is a sealed record (its rows are hashed into a chain), the others are written by the app itself. */
var CAPS_NEVER_ = ['wf.audit_log', 'wf.audit_heartbeat', 'cfg.tx_log', 'cfg.job_state', 'wf.notification'];
var CAPS_SKIP_ = ['"', "'", '“', '‘', '(', ' ', '\t', '\n', '\r'];
/** The text with its first letter in capital, else as it was. */
function dtCapFirst_(s) {
  if (typeof s !== 'string' || !s) return s;
  var i = 0; while (i < s.length && CAPS_SKIP_.indexOf(s.charAt(i)) >= 0) i++;
  var c = s.charAt(i); if (!c || c.toUpperCase() === c || c.toLowerCase() !== c) return s;   // not a small letter (a capital, a digit, Hindi, Malayalam)
  var nx = s.charAt(i + 1); if (nx && nx.toUpperCase() === nx && nx.toLowerCase() !== nx) return s;   // pH, iPhone, eBay
  var word = s.slice(i).split(/\s/)[0]; if (/@|^https?:|^www\./i.test(word)) return s;   // an e-mail or a link
  return s.slice(0, i) + c.toUpperCase() + s.slice(i + 1);
}
var CAPS_COLS_ = {};
/** The columns of a table whose text is capitalised: {column: true}. */
function dtCapsCols_(full) {
  if (CAPS_COLS_[full]) return CAPS_COLS_[full];
  var out = {}, t; if (CAPS_NEVER_.indexOf(full) >= 0) return (CAPS_COLS_[full] = out);
  try { t = Config.table(full); } catch (e) { return (CAPS_COLS_[full] = out); }
  t.cols.forEach(function (c) { if (dtCapsColOn_(full, c)) out[c.n] = true; });
  return (CAPS_COLS_[full] = out);
}
/** Is this column (as the dictionary gives it: n, t, ch, ref, s) capitalised? */
function dtCapsColOn_(full, c) {
  if (CAPS_NEVER_.indexOf(full) >= 0 || !/^(text|varchar)/.test(String(c.t || '')) || c.ch || c.ref || c.s) return false;
  var k = full + '.' + c.n; if (k in CAPS_TABLE_) return CAPS_TABLE_[k];
  return CAPS_NAMES_.indexOf(c.n) >= 0;
}
/** The values of an insert or a change, capitalised where the column says so (a copy when asked). */
function dtCapsRow_(full, obj, copy) {
  if (!obj) return obj;
  var cols = dtCapsCols_(full), out = copy ? {} : obj;
  Object.keys(obj).forEach(function (k) { out[k] = cols[k] ? dtCapFirst_(obj[k]) : obj[k]; });
  return out;
}
/** Every live row (all companies, every year file): {table.column: [count, an example]} of values that should start with a capital and do not. */
function dtCapsScan_() {
  var out = {}, dd = Config.dd();
  Store.acrossCompanies(function () { Object.keys(dd.tables).forEach(function (full) {
    var cols = Object.keys(dtCapsCols_(full)); if (!cols.length) return;
    var rows; try { rows = Store.all(full, true); } catch (e) { return; }
    rows.forEach(function (r) { cols.forEach(function (c) { var v = r[c]; if (typeof v === 'string' && dtCapFirst_(v) !== v) { var k = full + '.' + c; out[k] = out[k] || [0, v.slice(0, 40)]; out[k][0]++; } }); });
  }); });
  return out;
}
/** Upgrade step 61: old rows in step, in every file of the schema (main, years, archive), one write per tab that changed. */
function dtCapsExisting_(ctx, log) {
  // 18 Dec 2026: once a pass has gone through every tab, it is never run again (new rows are capitalised as they are saved, dtCapsRow_);
  // it read every tab of every file on every setupAll, up to four minutes, which with the rest went past Google's six.
  var props = PropertiesService.getScriptProperties(); if (props.getProperty('CAPS_EXISTING') === 'done') return 0;
  var files = dtReadTab_(Config.configSS().getSheetByName('files')).rows, dd = Config.dd(), n = 0, tabs = 0, start = Date.now(), cut = false;
  var late = function () { return Date.now() - start > 240000 || (typeof DT_SETUP_T0_ !== 'undefined' && DT_SETUP_T0_ && Date.now() - DT_SETUP_T0_ > 270000); };
  Object.keys(dd.tables).forEach(function (full) {
    var cols = dtCapsCols_(full); if (!Object.keys(cols).length) return;
    var schema = full.split('.')[0], name = full.split('.')[1];
    files.filter(function (f) { return f.schema === schema && f.spreadsheet_id; }).forEach(function (f) {
      if (late()) { cut = true; return; }   // the rest on the next run (setupAll is run again until it changes nothing)
      var sh; try { sh = Config.open(f.spreadsheet_id).getSheetByName(name); } catch (e) { return; }
      if (!sh || sh.getLastRow() < 2) return;
      var rg = sh.getDataRange(), v = rg.getValues(), head = v[0].map(String), at = {}, changed = 0;
      head.forEach(function (h, i) { at[h] = i; });
      for (var r = 1; r < v.length; r++) {
        var hit = false;
        Object.keys(cols).forEach(function (c) { var i = at[c]; if (i == null) return; var x = dtCapFirst_(v[r][i]); if (x !== v[r][i]) { v[r][i] = x; hit = true; } });
        if (!hit) continue;
        changed++;
        if (at.version != null) v[r][at.version] = Number(v[r][at.version] || 0) + 1;
        if (at.updated_at != null) v[r][at.updated_at] = new Date();
        if (at.updated_by != null) v[r][at.updated_by] = (ctx && ctx.userId) || '';
      }
      if (!changed) return;
      rg.setValues(v); n += changed; tabs++;
      try { Store.forget(full); } catch (e) {}
    });
  });
  if (n) log.push('Capital first letters: ' + n + ' rows in ' + tabs + ' tabs');
  if (!cut) props.setProperty('CAPS_EXISTING', 'done');
  return n;
}
