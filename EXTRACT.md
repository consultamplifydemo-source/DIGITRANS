# Purchase Management System: extract from dd-1.20

For review before the build. Source: the DigiTrans dictionary dd-1.20 (167 tables). Every table and column name below is exactly as in dd-1.20. Nothing is renamed and nothing new is added.

**In the extract:** 104 tables and 2025 columns. **Columns dropped from kept tables:** 29. **Tables left out:** 63.

Every row also has the standard columns (id, company_id, branch_id, version, created_by/at, updated_by/at, deleted_at, tx_id); they are counted above but not repeated below.

## How the tables were chosen
1. **Purchase:** the whole `purchase` schema (39 tables). This covers requests, quotes, RFQs, orders, rate contracts, gate, receiving, checks, lab, claims, returns, bills, disputes, debit notes, landed cost, freight, job work, day-end stock and vendor scores, plus the stock ledger and balance.
2. **What purchase reads:** every table the purchase code names, and every table the shared code it calls (save path, sign-in, approvals, tax, numbering, ledger, stock) needs.
3. **What purchase produces:** the stock ledger and balance, the journals with their tax lines, payable open items, allocations and vendor payments. These are kept as real tables so the finance module can later read them unchanged.

## How columns were dropped from kept tables
A column is dropped when it belongs to a module outside purchase (sales, POS, budgets, expiry, warehouse, projects, export), when it points to a table not in the extract (employee, position, decision rights), or when it is sales-only (marked *judgement*). Columns marked * are required in dd-1.20 and become optional by being absent.

| Table | Column dropped | Why |
| --- | --- | --- |
| purchase.stock_ledger | owner_party_id | module WMS |
| purchase.stock_lot | mfg_date | module EXP |
| purchase.stock_lot | expiry_date | module EXP |
| mdm.user | employee_id | points to mdm.employee (not in the extract) |
| wf.approval_request | decision_right_ids | points to mdm.decision_right (not in the extract) |
| wf.approval_step | position_id | points to mdm.position (not in the extract) |
| mdm.company | credit_grace_days * | module X10 |
| mdm.company | pos_cash_tolerance | module POS |
| mdm.company | budget_tolerance_pct | module X7 |
| mdm.company | overspend_approver | module X7 |
| mdm.department | head_position_id | points to mdm.position (not in the extract) |
| mdm.location | owner_party_id | module WMS |
| mdm.party | is_customer * | *judgement:* customer role comes back with sales |
| mdm.item | photo_document_id | module C11 |
| mdm.item | sales_uom | module C3 |
| mdm.item | is_sold * | *judgement:* sales only |
| mdm.item | shelf_life_days | module EXP |
| mdm.item | cogs_ledger_id | *judgement:* sales only (cost of goods sold on delivery) |
| mdm.item | income_ledger_id | *judgement:* sales only |
| mdm.item | floor_price | module C3 |
| fin.journal_line | employee_id | points to mdm.employee (not in the extract) |
| fin.journal_line | campaign_id | module X4 |
| fin.journal_line | project_id | module X5 |
| fin.journal_line | asset_id | module X2 |
| fin.journal_line | loan_id | module LOAN |
| fin.journal_line | currency_code | module EXIM |
| fin.journal_line | fx_amount | module EXIM |
| fin.journal_line | fx_rate | module EXIM |
| fin.open_item | employee_id | points to mdm.employee (not in the extract) |

## Tables in the extract

### Purchase (all of the purchase schema) (39)

| Table | What it holds | Module | Columns kept |
| --- | --- | --- | --- |
| purchase.stock_ledger | Stock movement | X1 | movement_date, movement_type, item_id, location_id, lot_id, qty_in, qty_out, unit_cost, value, source_table, source_id, reverses_id, posted_by, posted_at |
| purchase.stock_balance | Stock balance | X1 | item_id, location_id, lot_id, on_hand, reserved, available, value |
| purchase.stock_lot | Lot or serial | X1 | item_id, lot_no, mrp, vendor_party_id, goods_receipt_id, status |
| purchase.purchase_request | Purchase request | C4 | pr_no, request_date, requested_by, department_code, source, urgency, acknowledged_by, acknowledged_at, deferred_until, purchase_note, needed_by, reason, estimated_value, approval_id, status |
| purchase.purchase_request_line | Purchase request line | C4 | purchase_request_id, line_no, line_kind, item_id, description, qty, uom_code, estimated_rate, purpose, issued_qty, ordered_qty, closed_qty |
| purchase.supplier_quote | Supplier quote | C4 | purchase_request_id, rfq_id, vendor_party_id, quote_ref, quote_date, valid_until, delivery_days, freight, payment_term_id, taxable_value, landed_value, status, choice_reason |
| purchase.supplier_quote_line | Supplier quote line | C4 | supplier_quote_id, request_line_id, item_id, qty, rate, discount_pct |
| purchase.purchase_order | Purchase order | C4 | po_no, po_date, po_type, track, track_reason, rfq_id, oral_approved_by, oral_approved_at, written_approval_due, sent_method, vendor_ack_on, vendor_ack_ref, amendment_no, vendor_party_id, purchase_request_id, supplier_quote_id, deliver_to_location_id, expected_date, payment_term_id, vendor_state_code, taxable_value, tax_total, total_value, quotes_note, freight_terms, freight_estimate, approval_id, sent_at, status |
| purchase.po_line | Purchase order line | C4 | purchase_order_id, line_no, item_id, description, qty, uom_code, rate, discount_pct, net_rate, tax_code_id, request_line_id, rate_contract_line_id, rate_override_reason, delivery_date, coa_required, service_basis, received_qty, accepted_qty, rejected_qty, billed_qty |
| purchase.po_followup | Purchase order follow-up | C4 | purchase_order_id, followup_on, note, next_on |
| purchase.po_amendment | Purchase order amendment | C4 | purchase_order_id, amendment_no, changes, reason, value_before, value_after, approval_id, status |
| purchase.vendor_contract | Rate contract | C4 | contract_no, vendor_party_id, valid_from, valid_to, terms, escalation_note, rfq_id, activated_by, status |
| purchase.rate_contract_line | Rate contract line | C4 | vendor_contract_id, item_id, rate, min_qty, max_qty, ordered_qty |
| purchase.rfq | Request for quotation | C4 | rfq_no, purchase_request_id, issued_on, reply_by, vendor_party_ids, terms, awarded_quote_id, award_reason, awarded_as, status |
| purchase.goods_receipt | Goods received note | C4 | grn_no, purchase_order_id, vendor_party_id, received_on, received_by, location_id, receipt_kind, vendor_invoice_no, vendor_challan_no, vehicle_no, gate_entry_id, journal_entry_id, status, delivery_status |
| purchase.grn_line | Goods received line | C4 | goods_receipt_id, po_line_id, item_id, received_qty, accepted_qty, rejected_qty, inspection, inspected_by, inspected_at, reject_reason, challan_qty, checklist_id, outcome, deviation_reason, deviation_by, batch_no, expiry_date, coa_ref, unit_cost, stock_ledger_id |
| purchase.supplier_bill | Supplier bill | C4 | bill_no, vendor_bill_no, vendor_bill_date, vendor_party_id, purchase_order_id, vendor_gstin, place_of_supply, taxable_value, tax_total, round_off, total_value, due_date, match_status, hold_reason, variance_type, variance_amount, tds_tax_code_id, tds_base, tds_rate, tds_amount, released_by, journal_entry_id, status |
| purchase.bill_line | Supplier bill line | C4 | supplier_bill_id, line_no, po_line_id, item_id, qty, rate, taxable_value, tax_code_id, cgst, sgst, igst, match_result, match_note |
| purchase.gate_entry | Gate entry | C4 | entry_no, arrived_at, purchase_order_id, vendor_party_id, vendor_name, vehicle_no, challan_no, challan_date, weighbridge_ref, net_weight, logged_by, status, hold_reason, decided_by, goods_receipt_id |
| purchase.grn_check | Receiving check result | QC | grn_line_id, item_check_param_id, parameter, observed, result, evidence_ref |
| purchase.return_note | Return note | C4 | return_no, goods_receipt_id, vendor_party_id, return_date, status |
| purchase.return_note_line | Return note line | C4 | return_note_id, grn_line_id, item_id, qty, reason, findings |
| purchase.lab_sample | Lab sample | QC | sample_code, goods_receipt_id, grn_line_id, item_id, vendor_party_id, decision, decision_reason, probability, status, sample_qty, method, seal_no, witness, collected_by, collected_at, retention_until, received_by, received_at, condition, due_on, report_ref, verdict, severity, reported_by, reported_at, remarks, escalated_at, cancel_reason |
| purchase.lab_result | Lab result | QC | lab_sample_id, item_check_param_id, parameter, observed, result |
| purchase.quality_claim | Quality claim | C4 | claim_no, vendor_party_id, goods_receipt_id, grn_line_id, lab_sample_id, supplier_bill_id, kind, qty, amount, description, status, resolution, resolution_note, settled_on |
| purchase.bill_dispute | Bill dispute | C4 | supplier_bill_id, variance_type, variance_amount, status, resolution, credit_note_no, credit_note_amount, resolved_by, resolved_on |
| purchase.dispute_note | Dispute correspondence | C4 | bill_dispute_id, noted_on, channel, note |
| purchase.stock_count | Daily stock count | X1 | count_date, location_id, status, recount, submitted_by, submitted_at, declaration, verified_by, committed_at, late, escalated_at |
| purchase.stock_count_line | Daily stock count line | X1 | stock_count_id, item_id, opening_qty, receipts_qty, issues_qty, closing_qty, counted, implied_usage, flags, remark, posted_qty |
| purchase.stock_adjustment | Stock correction after commit | X1 | stock_count_line_id, item_id, from_qty, to_qty, reason, requested_by, status, decided_by, decided_at |
| purchase.vendor_score | Vendor score | C4 | vendor_party_id, period, deliveries, otd_pct, rejection_pct, short_supply_pct, invoice_accuracy_pct, coa_pct, checklist_pass_pct, lab_score_pct, composite, flagged |
| purchase.vendor_review | Vendor performance review | C4 | vendor_party_id, opened_on, reason, status, outcome, corrective_action, closed_on, closed_by |
| purchase.debit_note | Debit note | C4 | debit_no, debit_date, vendor_party_id, reason_kind, supplier_bill_id, quality_claim_id, goods_receipt_id, vendor_credit_note_no, vendor_credit_note_date, reverse_gst, taxable_value, tax_total, total_value, note, journal_entry_id, posted_by, posted_at, status |
| purchase.debit_note_line | Debit note line | C4 | debit_note_id, line_no, item_id, po_line_id, qty, rate, taxable_value, tax_code_id, cgst, sgst, igst, return_stock, location_id, stock_ledger_id |
| purchase.landed_cost | Landed cost | C4 | lc_no, lc_date, charge_kind, charge_party_id, vendor_bill_no, vendor_bill_date, basis, amount, tax_code_id, tax_amount, tds_tax_code_id, tds_base, tds_rate, tds_amount, total_value, to_stock, to_expense, journal_entry_id, status |
| purchase.landed_cost_allocation | Landed cost share | C4 | landed_cost_id, goods_receipt_id, grn_line_id, item_id, basis_value, amount, to_stock, to_expense, stock_ledger_id |
| purchase.job_work_challan | Job work challan | JOB | challan_no, challan_date, job_worker_party_id, purchase_order_id, from_location_id, job_location_id, process, vehicle_no, eway_bill_no, return_due, status |
| purchase.job_work_line | Job work challan line | JOB | job_work_challan_id, line_no, item_id, qty_sent, value, output_item_id, qty_per_output, qty_consumed, qty_returned, qty_scrap |
| purchase.freight_payment | Freight paid on arrival | C4 | freight_no, goods_receipt_id, purchase_order_id, transporter_party_id, transporter_name, transporter_pan, lr_no, lr_date, vehicle_no, from_place, amount, gst_mode, gst_rate, gst_amount, tds_mode, tds_amount, paid_amount, mode, bank_account_id, reference, receipt_document_ref, paid_by, paid_at, landed_cost_id, journal_entry_id, note, status |

### Platform: sign-in, rights, settings, save path, jobs (23)

| Table | What it holds | Module | Columns kept |
| --- | --- | --- | --- |
| cfg.settings | Settings | CORE | key, value, module, locked_by_digitrans, next_value, next_effective_from |
| cfg.files | Files map | CORE | schema, fiscal_year, spreadsheet_id |
| cfg.module | Module catalogue | CORE | code, name, kind, owner_dept, mandatory, depends_on |
| cfg.module_switch | Module switches | CORE | module_code, is_on, changed_by, changed_at, reason |
| cfg.profile_module | Profile defaults | CORE | profile_code, module_code |
| mdm.company_profile | Business profile | CORE | profile_code, is_primary, active_from |
| cfg.session | Sessions | C12 | token_hash, user_id, started_at, last_seen_at, ended_at, ended_reason, method, signed_in_as |
| cfg.tx_log | Transaction log | CORE | name, user_id, plan, status, started_at, finished_at |
| cfg.job_state | Job state | CORE | job, position, last_run_at, last_result |
| cfg.archive_policy | Archive policy | CORE | module_code, auto, after_days, last_run_at, last_moved |
| cfg.import_batch | Import log | CORE | kind, file_name, rows_total, rows_ok, rows_failed, status, errors, imported_by, imported_at |
| cfg.ui_action | Icon vocabulary | CORE | action, icon, module, caption_en, caption_hi, caption_ml |
| cfg.ui_text | Interface text | CORE | key, en, hi, ml |
| mdm.user | User | C12 | login, display_name, user_kind, auth_method, secret_hash, secret_salt, pin_hash, pin_salt, password_hash, password_salt, must_change_secret, mfa_enabled, totp_secret, ui_language, default_branch_id, session_timeout_minutes, home_layout, last_login_at, failed_attempts, locked_until, access_expires_on, is_protected, status |
| mdm.role | Role | C12 | code, name, department_code, authority_level, is_system, kind, module_code, reports_to_role_code, description, status, switched_by, switched_at, switch_reason |
| mdm.user_role | User role | C12 | user_id, role_id, valid_from, valid_to |
| mdm.permission | Permission | C12 | code, module, action, description |
| mdm.role_permission | Role permission | C12 | role_id, permission_id |
| mdm.user_permission | User permission override | C12 | user_id, permission_id, effect, reason, granted_by, valid_to |
| mdm.user_module | Module hidden for a person | C12 | user_id, module_code, effect, reason, granted_by, valid_to |
| mdm.number_series | Number series | CORE | document_type, fiscal_year_id, pattern, next_number |
| mdm.transaction_type | Transaction type | CORE | code, name, kind, category, department_code, source_table, limit_unit, self_authorise, response_hours, budget_check, approval_fields, module |
| mdm.authority_rule | Authority rule | CORE | transaction_type_id, authority_level, role_code, limit_value, valid_from, valid_to, approved_by |

### Workflow: approvals, notices, checklists, edit log (7)

| Table | What it holds | Module | Columns kept |
| --- | --- | --- | --- |
| wf.approval_request | Approval request | CORE | transaction_type_id, source_table, source_id, document_hash, value, unit, department_code, raised_by, authority_rule_id, status, owner_self_action, submitted_at, closed_at, reminded_at, reminder_count, escalated_at |
| wf.approval_step | Approval step | CORE | approval_request_id, sequence, part, role_code, assignee_user_id, on_behalf_of_user_id, decision, comment, decided_at, due_at, escalated_to_step_id |
| wf.notification | Notification | CORE | recipient_kind, recipient_id, address, channel, template, body, link, delivery_status, sent_at, read_at |
| wf.check_record | Check record | CORE | item_checklist_id, kind, ref_table, ref_id, ref_no, party_id, item_id, done_by, done_at, result, note |
| wf.check_record_line | Check record line | CORE | check_record_id, item_check_param_id, parameter, observed, result, evidence_ref |
| wf.audit_log | Edit log | CORE | seq, logged_at, user_id, job_name, session_ref, schema_table, record_id, action, before, after, reason, tx_ref, prev_hash, row_hash |
| wf.audit_heartbeat | Edit-log heartbeat | CORE | checked_at, last_seq, rows_since_last, chain_valid, writer_enabled |

### Company and masters purchase reads (23)

| Table | What it holds | Module | Columns kept |
| --- | --- | --- | --- |
| mdm.company | Company | CORE | legal_name, trade_name, constitution, pan, pan_last4, registration_no, commenced_on, country_code, address_line1, address_line2, city, district, state_code, region, pin_code, fy_start_month, base_currency, logo_drive_file, inventory_method, lock_frequency, valuation_scope, e_invoicing_applicable, quotes_required_above, rate_tolerance_pct, rate_tolerance_amount, vendor_rating_threshold, sign_in_secret, default_session_timeout_minutes |
| mdm.branch | Branch | CORE | name, branch_type, gstin, country_code, address_line1, address_line2, city, district, state_code, region, pin_code, phone, email, opened_on, closed_on |
| mdm.department | Department | CORE | code, name, transaction_schema, head_user_id, head_approval, head_approval_above, head_approval_stock_items, allowed_category_ids, non_catalogue_allowed |
| mdm.location | Stock location | X1 | name, location_type, parent_id, holds_stock, allow_negative, job_worker_party_id |
| mdm.country | Country | CORE | code, name, dial_code, phone_min_digits, phone_max_digits, trunk_prefix, is_active |
| mdm.gst_state | GST state | C2 | code, name, is_union_territory |
| mdm.business_category | Business category | CORE | group_name, name, sort_order, is_active |
| mdm.party | Party | CORE | name, legal_name, party_type, pan, pan_last4, pan_hash, gst_registration, gstin, business_category_id, msme_category, udyam_no, primary_phone, primary_email, verification, verified_by, verified_on, is_vendor, merged_into_party_id, status |
| mdm.party_address | Party address | CORE | party_id, address_kind, label, country_code, address_line1, address_line2, city, district, state_code, region, pin_code, gstin, is_default |
| mdm.party_contact | Party contact | CORE | party_id, name, designation, purpose, is_primary |
| mdm.party_contact_point | Phone or email | CORE | party_id, party_contact_id, channel, label, country_code, value, e164, has_whatsapp, is_primary |
| mdm.party_document | Party document | CORE | party_id, doc_kind, doc_no, file_ref, file_name, mime_type, size_kb, uploaded_by, uploaded_at, status, waiver_reason, decided_by, decided_at, decision_note |
| mdm.vendor | Vendor role | C4 | party_id, vendor_category, since, status, status_reason, status_changed_by, status_changed_on, reviewed_by, activated_by, temporary_po_id, payment_term_id, payable_ledger_id, tds_section, tds_tax_code_id, tds_lower_rate, tds_lower_cert_no, tds_lower_valid_to |
| mdm.vendor_document | Vendor document | C4 | vendor_party_id, doc_kind, doc_no, valid_from, valid_to, file_ref, verified_by, verified_on |
| mdm.vendor_item | Vendor item | C4 | vendor_party_id, item_id, preference, lead_time_days, min_order_qty |
| mdm.item | Item | CORE | code, name, description, kind, item_type, item_category_id, base_uom, purchase_uom, packaging_form, supply_nature, principal_item_id, is_purchased, is_stocked, tracking, reorder_level, reorder_qty, lead_time_days, preferred_vendor_party_id, barcode, hsn_sac, tax_code_id, tax_follows_hsn, tax_status, tax_verified_by, tax_verified_on, valuation_method, inventory_ledger_id, expense_ledger_id, inspection_required, inspection_plan, qty_tolerance_pct, catalogue_status, safety_stock, is_critical, coa_required, stock_count_method, lab_testable, sampling_rate_pct, lab_sample_qty, last_purchase_rate, purchase_rate, status |
| mdm.item_category | Item category | CORE | name, parent_id, default_tax_code_id, sampling_rate_pct, purchase_class, default_ledger_id, itc_blocked, status |
| mdm.item_checklist | Checklist version | CORE | name, kind, scope, item_id, item_category_id, party_id, required, version_no, effective_from, status, note |
| mdm.item_check_param | Checklist parameter | CORE | item_checklist_id, seq, parameter, method, unit, value_kind, min_value, max_value, target, criticality, sample_size, evidence |
| mdm.uom | Unit of measure | CORE | code, name, decimals, gst_uqc |
| mdm.hsn_sac | HSN / SAC code | C2 | code, kind, description, tax_code_id, rate_status, rate_verified_by, rate_verified_on, next_tax_code_id, next_effective_from, rate_note |
| mdm.tax_code | Tax code | C2 | name, kind, gst_rate, cess_rate, section, rate, payee_kind, threshold_single, threshold_annual, threshold_mode, output_ledger_id, input_ledger_id, valid_from, valid_to |
| mdm.payment_term | Payment term | CORE | name, days, basis, early_payment_discount_pct, msme_capped |

### Books purchase writes to (outputs) (12)

| Table | What it holds | Module | Columns kept |
| --- | --- | --- | --- |
| mdm.fiscal_year | Financial year | C1 | name, start_date, end_date, status |
| mdm.ledger | Ledger | C1 | code, name, ledger_group_id, ledger_type, cost_centre_required, allow_manual_posting |
| mdm.ledger_group | Ledger group | C1 | name, parent_id, nature, sort_order |
| mdm.bank_account | Bank and cash account | C5 | ledger_id, account_kind, bank_name, branch_name, account_no, account_no_last4, ifsc, upi_id, is_default_receipt, bank_party_id |
| mdm.cost_centre | Cost centre | C1 | name, parent_id, department_code |
| fin.journal_entry | Journal entry | C1 | voucher_type, voucher_no, posting_date, document_date, fiscal_year_id, source_table, source_id, narration, reverses_entry_id, is_reversed, approval_id, posted_by, posted_at |
| fin.journal_line | Journal line | C1 | journal_entry_id, line_no, ledger_id, debit, credit, party_id, cost_centre_id, line_narration |
| fin.journal_tax_line | Journal tax line | C2 | journal_line_id, tax_code_id, component, direction, taxable_value, rate, tax_amount, place_of_supply, party_gstin, hsn_sac, reverse_charge, itc_eligibility |
| fin.open_item | Open item | C1 | party_id, side, kind, journal_line_id, document_no, document_date, due_date, amount, balance, status, msme_deadline |
| fin.allocation | Allocation | C5 | from_open_item_id, to_open_item_id, amount, allocated_on, discount_amount |
| fin.payment | Payment | C5 | payment_no, payment_date, party_id, bank_account_id, mode, instrument_no, amount, paid_by, journal_entry_id, status |
| fin.period_lock | Period lock | C1 | fiscal_year_id, period, module, locked_on, locked_by |

## Tables left out (63)
These stay in the full DigiTrans system and come back when their module is added:

- **mdm:** decision_right, reason_code, designation, position, work_site, employee, customer, item_uom_conversion, price_list, price_list_item, scheme, work_rule, shift, holiday_calendar, leave_type, group_entity, salary_component, statutory_rate, onboarding_item, message_template
- **sales:** sales_order, so_line, delivery, delivery_line, invoice, invoice_line, credit_note, credit_note_line, return_disposition
- **fin:** receipt, refund_voucher
- **wf:** delegation, alert_rule, task
- **hr:** position_history, document, nominee, asset_issue, profile_change, roster, attendance_request, attendance, leave_request, leave_ledger, salary_structure, overtime_record, employee_account, recovery_instalment, facility_subscription, tax_declaration, payroll_run, payslip, requisition, candidate, candidate_stage_log, external_interviewer, interview, offer, onboarding_task, candidate_message, separation, exit_clearance, statutory_filing

## Code that changes as a result
- **Sign-in:** sign-in by employee ID is dropped (`mdm.employee`). Mobile number, email and login stay.
- **Departments:** the head is `head_user_id` only; `head_position_id` goes with the org chart.
- **Approvals:** steps go to users by level or role, as now; steps by position (`approval_step.position_id`) go with HR.
- **Items:** the item form loses the selling price in the Standard price list, the floor price, the sales unit and the income and cost-of-sales ledgers.
- **Parties:** vendor role only. Customer credit and price-list fields go with `mdm.customer`.
- **Shared helpers:** `Sales.gs` holds helpers purchase calls (`dtRaiseApprovalFor_`, `dtGst_`, `dtTaxCode_`, `dtParty_`, `dtBranchState_`, `dtDefaultLoc_`, `dtNum_`, `dtAddDays_`, `LEVELS_`). They move unchanged to a shared file, without the sales actions.
- **Checklists** (`Checks.gs`) and **registers** (`Registers.gs`) keep their purchase scopes and registers 10.01–10.28 only. The sales scopes and registers 11.x and 12.02 go.

## Growing back into the full system
The extract's dictionary is generated by the same `tools/dictionary` scripts from the same `spec_tables.py`, filtered to this list. Adding a module back means switching its tables on in that filter. Tables come back whole; dropped columns come back on the tables above. Existing names never change, so data in the purchase sheets carries straight over.
