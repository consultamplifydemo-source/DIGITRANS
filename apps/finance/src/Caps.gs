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
  'name', 'legal_name', 'trade_name', 'display_name', 'group_name',
  'supplier_name', 'holder_name',
  'lender', 'issuer', 'insurer', 'grantor', 'firm', 'authority',
  'deductor', 'bank_name', 'branch_name', 'drawn_on', 'designation', 'title', 'label',
  'split_name', 'marketplace',
  // addresses and places
  'address', 'address_line1', 'address_line2', 'city', 'district', 'region', 'place', 'place_seen',
  // what people write
  'note', 'comment', 'description', 'narration', 'line_narration',
  'subject', 'body', 'question', 'parameter',
  'security',
  'jd_purpose', 'jd_duties', 'jd_qualification', 'jd_experience', 'jd_skills',
  'decision_note', 'closing_note',
  'rate_note', 'company_note', 'auditor_note',
  // Drop 23
  // reasons
  'reason', 'cancel_reason', 'reopen_reason', 'status_reason', 'switch_reason',
  'returned_reason', 'waiver_reason',
  'bounce_reason', 'return_reason', 'unlock_reason',
  'end_reason', 'undo_reason', 'close_reason', 'tune_reason',   // Drop 25: why DigiTrans tuned a dashboard default
];
var CAPS_KEEP_ = {
  // made by the system, or compared by the code
  system: ['tx_id', 'source_table', 'source_id', 'module', 'module_code', 'fiscal_year',
    'last_problem', 'job', 'job_name',
    'position', 'last_result', 'template', 'link', 'watches', 'action', 'icon', 'key', 'en', 'hi', 'ml', 'caption_en', 'caption_hi',
    'caption_ml', 'topic', 'schema', 'schema_table', 'spreadsheet_id', 'depends_on', 'next_value', 'value',
    'measure', 'split', 'split_key', 'segment', 'section', 'promise_status',
    'session_ref', 'tx_ref', 'ref_table', 'line_key', 'observed',
    'approval_fields', 'pattern', 'common_control',
    'unit', 'widget_id', 'default_roles'],   // Drop 25: a dashboard widget's id and the role codes it starts on for
  // codes and document numbers people copy from paper, kept exactly
  codes: ['code', 'doc_no', 'document_no', 'invoice_no', 'vendor_bill_no', 'challan_no',
    'eway_bill_no', 'ack_no', 'irn', 'signed_qr', 'serial_no', 'instrument_no', 'cheque_no',
    'reference', 'hsn_sac', 'pin_code', 'barcode', 'other_barcodes', 'registration_no', 'udyam_no',
    'cin_llpin', 'bsr_code', 'port_code', 'sb_no', 'folio', 'certificate_no', 'licence_no', 'policy_no', 'tds_lower_cert_no',
    'tds_section', 'tcs_declaration', 'old_section', 'pay_code', 'gst_uqc', 'dial_code', 'trunk_prefix', 'role_code',
    'profile_code', 'reports_to_role_code', 'assignee_role_code', 'gstr1_arn', 'gstr3b_arn',
    'gstin', 'old_gstin', 'new_gstin', 'pan',
    'upi_id', 'asset_no', 'ref_no',
    'sanction_ref', 'bill_ref', 'payout_ref', 'evidence_ref',
    'voucher_no', 'refund_no',
    'credit_no', 'receipt_no',
    'payment_no', 'loan_no', 'inv_no', 'pdc_no',
    'settle_no', 'donation_no',
    ],   // Drop 23: purchase number, shop's GST number, gate reference, serial numbers
  // e-mails, phones, logins, links and files
  contact: ['email', 'primary_email', 'sent_to', 'phone', 'primary_phone',
    'e164', 'login', 'deployment_url', 'documents_folder', 'logo_drive_file', 'drive_file',
    'file_name', 'file_ref', 'mime_type', ],
  // secrets and their fingerprints
  secret: [
    'token_hash', 'account_hash', 'pan_hash', 'file_hash', 'document_hash',
    'prev_hash', 'row_hash', ],
  // lists of ids, numbers and times kept as text
  numbers: ['allowed_category_ids',
    ]
};
/** A column of one table decided against its name's list: true = capitalised, false = kept as typed. */
var CAPS_TABLE_ = {
  'cfg.tx_log.name': false,              // the save's name, e.g. booking_request
  'wf.notification.body': false,         // a notice exactly as the app wrote it, in the recipient's language
  // exactly what was prepared for WhatsApp or e-mail
  // a route name people type (e.g. Aluva east)
        // the latest message shown on the list, as the message itself (found by pass 4)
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
  var files = dtReadTab_(Config.configSS().getSheetByName('files')).rows, dd = Config.dd(), n = 0, tabs = 0, start = Date.now();
  Object.keys(dd.tables).forEach(function (full) {
    var cols = dtCapsCols_(full); if (!Object.keys(cols).length) return;
    var schema = full.split('.')[0], name = full.split('.')[1];
    files.filter(function (f) { return f.schema === schema && f.spreadsheet_id; }).forEach(function (f) {
      if (Date.now() - start > 240000) return;   // the rest on the next run (setupAll is run again until it changes nothing)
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
  return n;
}
