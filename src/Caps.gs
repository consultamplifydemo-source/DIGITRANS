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
  numbers: ['details_changed_by', 'tax_changed_by', 'approver_ids', 'assigned_site_ids', 'allowed_category_ids', 'vendor_party_ids', 'party_ids', 'present_ids', 'candidate_ids',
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
/* ---------------- 21 Dec 2026: all capitals, for a company that wants them ----------------
 * Setting text.capitals of a company: first (the rule above, for everyone) or all (ABTEC: RAVI KUMAR). With all, every column above is
 * saved in capitals, and so are the numbers and codes people type (CAPS_ALL_CODES_, CAPS_ALL_TABLE_). E-mails, links, {{placeholders}},
 * bar codes, UPI ids, logins and secrets stay as typed: capitals would break them. Hindi and Malayalam have no capitals.
 * CAPS_ALL_NEVER_: lists the app itself supplies and looks up or renames by name, letter wording, and the reporting tables. */
var CAPS_ALL_CODES_ = ['doc_no', 'vendor_bill_no', 'bill_no', 'challan_no', 'vendor_challan_no', 'vendor_invoice_no', 'batch_no', 'lot_no', 'serial_no',
  'serial_text', 'serials', 'identifier', 'instrument_no', 'cheque_no', 'reference', 'vehicle_no', 'reg_no', 'registration_no', 'lr_no', 'awb', 'udyam_no',
  'cin_llpin', 'uan', 'esic_no', 'folio', 'certificate_no', 'licence_no', 'policy_no', 'tds_lower_cert_no', 'port_code', 'sb_no', 'seal_no', 'customer_po',
  'customer_po_no', 'ext_order_no', 'client_ref', 'sanction_ref', 'bill_ref', 'paid_ref', 'pay_reference', 'payout_ref', 'quote_ref', 'coa_ref', 'report_ref',
  'weighbridge_ref', 'vendor_ack_ref', 'contract_no', 'vendor_credit_note_no', 'gate_ref', 'employee_code'];
var CAPS_ALL_TABLE_ = { 'mdm.item.code': true, 'mdm.location.code': true, 'mdm.work_site.code': true, 'fin.open_item.document_no': true, 'purchase.vendor_invoice.invoice_no': true };
var CAPS_ALL_NEVER_ = ['mdm.role', 'mdm.permission', 'mdm.transaction_type', 'mdm.country', 'mdm.gst_state', 'mdm.uom', 'mdm.tax_code', 'mdm.fiscal_year',
  'mdm.message_template', 'rpt.monthly_fact', 'cfg.module', 'cfg.dashboard_widget'];
var CAPS_ALL_JSON_ = { 'hr.separation.exit_interview': true };   // answers typed into a form, kept as JSON: the answers, never the names of the questions
/** Settings that are wording people type and print (the others are codes and numbers); none stays none. */
var CAPS_ALL_SETTINGS_ = ['pdf.footer', 'pdf.terms_sales', 'pdf.terms_purchase', 'quote.terms', 'book.terms', 'rec.signatory_name', 'rec.signatory_title', 'rec.criteria'];
/** The text in capitals; an e-mail, a link and a {{placeholder}} inside it stay as typed, and so does JSON. */
function dtCapAll_(s) {
  if (typeof s !== 'string' || !s) return s;
  if (/^\s*[\[{]/.test(s)) { try { JSON.parse(s); return s; } catch (e) {} }
  return s.split(/(\{\{[^}]*\}\}|\S*@\S+|(?:https?:\/\/|www\.)\S+)/i).map(function (x, i) { return i % 2 ? x : x.toUpperCase(); }).join('');
}
function dtCapJson_(s) {
  try { return JSON.stringify(JSON.parse(s, function (k, v) { return typeof v === 'string' && !/^(yes|no|maybe)$/.test(v) ? dtCapAll_(v) : v; })); } catch (e) { return s; }
}
/** all or first, for a company (no company on the row: all only when every company is). */
function dtCapsMode_(companyId) {
  if (companyId) return Config.setting(companyId, 'text.capitals', 'first') === 'all' ? 'all' : 'first';
  var rows = []; Store.acrossCompanies(function () { rows = Store.find('mdm.company', function (c) { return !c.deleted_at; }).map(function (c) { return Config.setting(c.id, 'text.capitals', 'first'); }); });
  return rows.length && rows.every(function (v) { return v === 'all'; }) ? 'all' : 'first';
}
var CAPS_ALL_COLS_ = {};
/** The columns kept in capitals with text.capitals = all: {column: true}. */
function dtCapsAllCols_(full) {
  if (CAPS_ALL_COLS_[full]) return CAPS_ALL_COLS_[full];
  var out = {}; if (CAPS_NEVER_.indexOf(full) >= 0 || CAPS_ALL_NEVER_.indexOf(full) >= 0) return (CAPS_ALL_COLS_[full] = out);
  var t; try { t = Config.table(full); } catch (e) { return (CAPS_ALL_COLS_[full] = out); }
  Object.keys(dtCapsCols_(full)).forEach(function (k) { out[k] = true; });
  t.cols.forEach(function (c) { if (/^(text|varchar)/.test(String(c.t || '')) && !c.ch && !c.ref && !c.s && (CAPS_ALL_CODES_.indexOf(c.n) >= 0 || CAPS_ALL_TABLE_[full + '.' + c.n])) out[c.n] = true; });
  return (CAPS_ALL_COLS_[full] = out);
}
function dtCapsAllVal_(full, col, v) { return CAPS_ALL_JSON_[full + '.' + col] ? dtCapJson_(v) : dtCapAll_(v); }
/** Do two typed texts say the same once saved by the company's rule? (a name sent back in small letters is no change) */
function dtCapsSame_(a, b, companyId) { var f = dtCapsMode_(companyId) === 'all' ? dtCapAll_ : dtCapFirst_; return f(String(a == null ? '' : a).trim()) === f(String(b == null ? '' : b).trim()); }
/** The values of an insert or a change, capitalised where the column says so (a copy when asked). */
function dtCapsRow_(full, obj, copy, companyId) {
  if (!obj) return obj;
  var out = copy ? {} : obj, keys = Object.keys(obj), all = dtCapsAllCols_(full), first = dtCapsCols_(full);
  var hit = keys.some(function (k) { return all[k] && typeof obj[k] === 'string' && obj[k]; });
  var big = hit && dtCapsMode_(obj.company_id || companyId) === 'all';   // asked only when there is text
  keys.forEach(function (k) { out[k] = big && all[k] ? dtCapsAllVal_(full, k, obj[k]) : first[k] ? dtCapFirst_(obj[k]) : obj[k]; });
  return out;
}
/**
 * Old records of a company on all capitals, brought in step by the hourly job (jobHourly): every file of a schema (main, years, archive),
 * one tab at a time under the save lock, at most `ms` a run (the next run goes on where this one stopped, script property CAPS_ALL_AT).
 * Done once for each dictionary version and set of companies on all (CAPS_ALL_DONE), so rows an upgrade adds follow too. Only the
 * columns that change are written; the edit log is never touched and says once that it was done.
 */
function dtCapsAllJob_(user, ms) {
  var mode = {}, on = [];
  Store.acrossCompanies(function () { Store.find('mdm.company', function (c) { return !c.deleted_at; }).forEach(function (c) { mode[c.id] = dtCapsMode_(c.id); if (mode[c.id] === 'all') on.push(c.id); }); });
  if (!on.length) return 0;
  var every = on.length === Object.keys(mode).length, props = PropertiesService.getScriptProperties(), key = DT.DD_VERSION + '|' + on.sort().join(',');
  if (props.getProperty('CAPS_ALL_DONE') === key) return 0;
  var at = String(props.getProperty('CAPS_ALL_AT') || '').split('#'), from = at[0] === key ? Number(at[1]) || 0 : 0, n = at[0] === key ? Number(at[2]) || 0 : 0;
  var files = dtReadTab_(Config.configSS().getSheetByName('files')).rows, dd = Config.dd(), todo = [], start = Date.now(), i;
  Object.keys(dd.tables).sort().forEach(function (full) {
    var schema = full.split('.')[0]; if (full !== 'cfg.settings' && !Object.keys(dtCapsAllCols_(full)).length) return;
    if (schema === 'cfg') { todo.push([full, '']); return; }
    files.filter(function (f) { return f.schema === schema && f.spreadsheet_id; }).sort(function (a, b) { return String(a.id).localeCompare(String(b.id)); }).forEach(function (f) { todo.push([full, f.spreadsheet_id]); });
  });
  for (i = from; i < todo.length; i++) {
    if (Date.now() - start > (ms || 100000)) break;
    n += dtCapsAllTab_(todo[i][0], todo[i][1], mode, every, user);
  }
  if (i < todo.length) { props.setProperty('CAPS_ALL_AT', key + '#' + i + '#' + n); return n; }
  props.setProperty('CAPS_ALL_DONE', key); props.setProperty('CAPS_ALL_AT', '');
  if (n) Tx.run('caps_all', user, function (tx) { tx.log('cfg.settings', (Store.find('cfg.settings', function (x) { return x.key === 'text.capitals' && x.value === 'all'; })[0] || {}).id || '', 'setting', 'Old records put in capitals: ' + n + ' rows'); });
  return n;
}
/** One tab: its rows of companies on all capitals. Returns how many rows changed. */
function dtCapsAllTab_(full, fileId, mode, every, user) {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) throw new DtError('busy', 'msg.busy');
  try {
    var sh; try { sh = (fileId ? Config.open(fileId) : Config.configSS()).getSheetByName(full.split('.')[1]); } catch (e) { return 0; }
    if (!sh || sh.getLastRow() < 2) return 0;
    var v = sh.getDataRange().getValues(), at = {}, cols = dtCapsAllCols_(full), touched = {}, n = 0, now = new Date();
    v[0].map(String).forEach(function (h, i) { at[h] = i; });
    var set = function (r, c, x) { if (at[c] == null) return; v[r][at[c]] = x; touched[c] = true; };
    for (var r = 1; r < v.length; r++) {
      if (!v[r][0]) continue;
      var co = at.company_id != null ? String(v[r][at.company_id] || '') : ''; if (co ? mode[co] !== 'all' : !every) continue;
      var hit = false;
      if (full === 'cfg.settings') {
        if (CAPS_ALL_SETTINGS_.indexOf(String(v[r][at.key])) >= 0) ['value', 'next_value'].forEach(function (c) { var x = dtCapsSetting_(v[r][at.key], v[r][at[c]], 'all'); if (x !== v[r][at[c]]) { set(r, c, x); hit = true; } });
      } else Object.keys(cols).forEach(function (c) { if (at[c] == null) return; var o = v[r][at[c]], x = dtCapsAllVal_(full, c, o); if (x !== o) { set(r, c, x); hit = true; } });
      if (!hit) continue;
      n++;
      if (at.version != null) set(r, 'version', Number(v[r][at.version] || 0) + 1);
      set(r, 'updated_at', now); if (user) set(r, 'updated_by', user.id);
    }
    if (!n) return 0;
    Object.keys(touched).forEach(function (c) { sh.getRange(2, at[c] + 1, v.length - 1, 1).setValues(v.slice(1).map(function (row) { return [row[at[c]]]; })); });
    Store.forget(full); if (typeof Archive !== 'undefined') Archive._memo = {};
    return n;
  } finally { dtUnlock_(lock); }
}
/** A setting's value as the company keeps text. */
function dtCapsSetting_(key, value, mode) { return mode === 'all' && CAPS_ALL_SETTINGS_.indexOf(String(key)) >= 0 && !/^\s*none\s*$/i.test(String(value)) ? dtCapAll_(value) : value; }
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
