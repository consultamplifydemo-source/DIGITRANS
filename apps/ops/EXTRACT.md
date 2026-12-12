# Operations app (ops): extract from dd-3.04

For review. Source: the DigiTrans dictionary dd-3.04 (362 tables). Every table and column name is exactly as in dd-3.04. Nothing is renamed and nothing new is added. Written by `tools/apps/draw_extract.py` from `source/tables.txt` and `source/app.json`.

**In the extract:** 151 tables and 2906 columns. **Columns dropped from kept tables:** 131. **Tables left out:** 211.

Modules: CORE, C1, C2, C3, C5, C12, X1, X3, X5, POS, PRD, BAT, MRP, SVC, WAR, RNT, PRJ, TMS, TKT, FLD, FLT, KOT, RES, APT, PAT, ENR, EVT, WST, CRP, CTR.

## How the tables were chosen
1. **Operations modules (call 1):** every table of PRD, BAT (work orders, bills of material, formulas, batch records), SVC and TKT under X3 (service jobs and parts, tickets and notes), PRJ and TMS (project deals, milestones, rates, timesheets), and the operations industry modules RNT, FLT, KOT, RES, APT, PAT, ENR, EVT, WST, CRP and CTR. MRP, WAR, FLD and X3 have no tables of their own. Not the WMS tables (`ops.client_stock_item`, `warehouse_move`, `warehouse_bill`: Purchase & Stores) nor those of LOY, DMS, FRN, ECM, MKP, LOAN, PRP and FUND (Sales and Finance).
2. **Tasks and projects (X5):** `wf.project`, `wf.task`, `wf.task_note` (`ops.project_deal.project_id` and `ops.timesheet.project_id` are required references to `wf.project`). No messages or announcements (X8, Workflow's).
3. **The order, bill and receipt engine (C3, call 3):** customers, price lists, orders, bills, credit notes. Left out: quotations (`sales.quotation(_line)`), sales targets, leads (C9), commission (COM), agreements (X6, SUB), packages and credit groups (X10).
4. **The customer's own credit limit (call 3):** C3's credit approvals read columns of X10, which is left out with `mdm.credit_group`; they are kept through `keep_columns`: `mdm.customer.credit_limit`, `credit_status`, `mdm.company.credit_grace_days`, `sales.sales_order.credit_check`, with the rights `mdm.customer.credit.edit` (the Accounts Manager sets limits) and `sales.sales_order.credit_release` (credit release in Approvals, call 12) through `keep_perms`. `mdm.customer.credit_group_id` is dropped.
5. **Counter sale (POS, call 5):** `sales.pos_session`, `sales.pos_bill`; a kitchen table is billed through it. Switched off at install with KOT.
6. **Stock on hand (X1, call 4):** `purchase.stock_ledger`, `stock_balance`, `stock_lot` (the stock engine reads it; no batch is made, call 6), `inventory_adjustment` and its line (Add stock), `mdm.location`, deliveries and returned goods decisions (`sales.return_disposition`). The rest of the purchase schema, which the script adds for X1 and C2, is in `exclude`: counts, transfers, transfer invoices, recalls, storage, readings, pick lists.
7. **Suppliers as parties (call 9):** `mdm.vendor` (module C4) keeps only its party, category, since, status, reason and payment term through `keep_columns`, with the rights `mdm.vendor.create/edit` through `keep_perms`: events and weighing points name a seller.
8. **People (CORE, call 10):** employees, designations, positions and work sites. The C7 and C8 columns of employees are dropped (attendance, probation, identity, bank), but `mdm.employee.exit_date` and `exit_kind` are kept through `keep_columns`, with the right `mdm.employee.exit` (module C7) through `keep_perms`, for the direct exit. No `hr` table: `hr.position_history`, which the full employee save writes, is left out with the rest of C7.
9. **Books underneath (C1, C2, C5; call 2):** what the kept code posts to or reads: journals with tax lines, open items, allocations, receipts, refund vouchers, period locks, ledger groups, ledgers, fiscal years, bank accounts, tax codes, HSN/SAC codes, GST states. No cost centres, vouchers (call 8), payments, TDS credits, GST or TDS returns.
10. **Platform:** CORE and C12 (company, branch, users, roles, rights, settings, approvals with steps and delegations, notices, alert rules, checks, outgoing documents, the edit log and its heartbeat, imports, archive, files, the cfg tabs), parties, items, units, categories, kinds of business, countries.
11. **Rights with no table kept, through `extra_perms`:** `cfg.import.run` (Excel import), `mdm.group.view` (group companies), `ops.mrp.plan` (material planning). Task 3 adds the check that every right the kept code names is in this dictionary.
12. **Columns dropped though their table is kept (`drop_columns`, call 6):** `lot_id` on `ops.ticket`, `ops.service_job` and `ops.wo_output` (the serial a ticket, a job or an output names). `tools/apps/draw_extract.py` keeps them because `purchase.stock_lot` is kept, so the app's own `drop_columns.py` takes them out after it; the order is `draw_extract.py`, `drop_columns.py`, `subset.py`.
13. **No `grant` (call 11):** every right and role cell is as in dd-3.04. Job roles are kept with their module, as the cutter keeps them: MAINT_ENG (X2) and AR_EXEC (X10) are left out with their modules.

## How columns were dropped from kept tables
A column is dropped when it points to a table that is not in the app, or when it belongs to a module the app does not have. Columns marked * are required in dd-3.04 and become optional by being absent.

| Table | Column dropped | Why |
| --- | --- | --- |
| mdm.company | budget_tolerance_pct | module X7 |
| mdm.company | overspend_approver | module X7 |
| mdm.company | quotes_required_above | module C4 |
| mdm.company | rate_tolerance_pct | module C4 |
| mdm.company | rate_tolerance_amount | module C4 |
| mdm.company | vendor_rating_threshold | module X9 |
| mdm.designation | salary_band_min | module C8 |
| mdm.designation | salary_band_max | module C8 |
| mdm.position | cost_centre_id | points to mdm.cost_centre (not in the app) |
| mdm.position | work_site_id | module C7 |
| mdm.work_site | latitude | module C7 |
| mdm.work_site | longitude | module C7 |
| mdm.work_site | radius_m | module C7 |
| mdm.employee | work_site_id | module C7 |
| mdm.employee | probation_days | module C7 |
| mdm.employee | probation_end_date | module C7 |
| mdm.employee | confirmation_date | module C7 |
| mdm.employee | fixed_term_end_date | module C7 |
| mdm.employee | notice_period_days | module C7 |
| mdm.employee | service_from | module C7 |
| mdm.employee | date_of_birth | module C7 |
| mdm.employee | gender | module C7 |
| mdm.employee | personal_email | module C7 |
| mdm.employee | pan | module C7 |
| mdm.employee | pan_last4 | module C7 |
| mdm.employee | aadhaar | module C7 |
| mdm.employee | aadhaar_last4 | module C7 |
| mdm.employee | uan | module C8 |
| mdm.employee | esic_no | module C8 |
| mdm.employee | bank_account_no | module C8 |
| mdm.employee | bank_last4 | module C8 |
| mdm.employee | bank_ifsc | module C8 |
| mdm.employee | bank_verified_by | module C8 |
| mdm.employee | bank_verified_on | module C8 |
| mdm.employee | blood_group | module C7 |
| mdm.employee | marital_status | module C7 |
| mdm.employee | emergency_name | module C7 |
| mdm.employee | emergency_relation | module C7 |
| mdm.employee | emergency_phone | module C7 |
| mdm.employee | photo_file_ref | module C7 |
| mdm.employee | profile_submitted_at | module C7 |
| mdm.employee | suspended_from | module C7 |
| mdm.employee | suspended_to | module C7 |
| mdm.employee | suspension_reason | module C7 |
| mdm.employee | work_rule_id | points to mdm.work_rule (not in the app) |
| mdm.employee | shift_id | points to mdm.shift (not in the app) |
| mdm.employee | attendance_mode | module C7 |
| mdm.employee | assigned_site_ids | module C7 |
| mdm.employee | weekly_off | module C7 |
| mdm.employee | wfh_eligible | module C7 |
| mdm.employee | wfh_monthly_cap | module C7 |
| mdm.customer | agent_party_id | module COM |
| mdm.customer | source | module C9 |
| mdm.customer | credit_group_id | points to mdm.credit_group (not in the app) |
| mdm.customer | min_shelf_life_pct | module EXP |
| mdm.vendor | status_changed_by | module C4 |
| mdm.vendor | status_changed_on | module C4 |
| mdm.vendor | reviewed_by | module C4 |
| mdm.vendor | activated_by | module C4 |
| mdm.vendor | temporary_po_id | points to purchase.purchase_order (not in the app) |
| mdm.vendor | portal_token_hash | module C4 |
| mdm.vendor | portal_expires_on | module C4 |
| mdm.vendor | portal_sent_at | module C4 |
| mdm.vendor | portal_last_seen_at | module C4 |
| mdm.item | photo_document_id | points to hr.document (not in the app) |
| mdm.item | purchase_uom | module C4 |
| mdm.item | shelf_life_days | module EXP |
| mdm.item | retest_interval_days | module EXP |
| mdm.item | lead_time_days | module C4 |
| mdm.item | preferred_vendor_party_id | module X9 |
| mdm.item | inspection_required * | module QC |
| mdm.item | inspection_plan | module QC |
| mdm.item | lab_testable | module QC |
| mdm.item | sampling_rate_pct | module QC |
| mdm.item | lab_sample_qty | module QC |
| mdm.item | last_purchase_rate | module C4 |
| mdm.item | purchase_rate | module C4 |
| mdm.item_category | sampling_rate_pct | module QC |
| mdm.location | job_worker_party_id | module JOB |
| mdm.location | owner_party_id | module WMS |
| sales.sales_order | quotation_id | points to sales.quotation (not in the app) |
| sales.sales_order | campaign_id | module X4 |
| sales.sales_order | ic_po_id | points to purchase.purchase_order (not in the app) |
| sales.sales_order | currency_code | module EXIM |
| sales.sales_order | fx_rate | module EXIM |
| sales.sales_order | fx_total | module EXIM |
| sales.sales_order | agent_party_id | module COM |
| sales.so_line | scheme_id | points to mdm.scheme (not in the app) |
| sales.so_line | scheme_discount | module DMS |
| sales.so_line | fx_amount | module EXIM |
| sales.delivery | proof_of_delivery_document_id | points to hr.document (not in the app) |
| sales.invoice | currency_code | module EXIM |
| sales.invoice | fx_rate | module EXIM |
| sales.invoice | fx_total | module EXIM |
| sales.invoice_line | campaign_id | module X4 |
| sales.invoice_line | fx_amount | module EXIM |
| purchase.stock_ledger | owner_party_id | module WMS |
| purchase.stock_lot | mfg_date | module EXP |
| purchase.stock_lot | expiry_date | module EXP |
| purchase.stock_lot | vendor_party_id | module X9 |
| purchase.stock_lot | goods_receipt_id | points to purchase.goods_receipt (not in the app) |
| purchase.stock_lot | retest_date | module EXP |
| purchase.stock_lot | expiry_warned_on | module EXP |
| purchase.inventory_adjustment | physical_count_id | points to purchase.physical_count (not in the app) |
| sales.credit_note | ic_note_id | points to fin.ic_note (not in the app) |
| sales.return_disposition | debit_note_id | points to purchase.debit_note (not in the app) |
| fin.journal_line | cost_centre_id | points to mdm.cost_centre (not in the app) |
| fin.journal_line | campaign_id | module X4 |
| fin.journal_line | asset_id | points to mdm.asset (not in the app) |
| fin.journal_line | loan_id | module LOAN |
| fin.journal_line | currency_code | module EXIM |
| fin.journal_line | fx_amount | module EXIM |
| fin.journal_line | fx_rate | module EXIM |
| fin.open_item | currency_code | module EXIM |
| fin.open_item | fx_rate | module EXIM |
| fin.open_item | fx_amount | module EXIM |
| fin.open_item | fx_balance | module EXIM |
| fin.receipt | tds_credit_id | points to fin.tds_credit (not in the app) |
| fin.receipt | ic_note_id | points to fin.ic_note (not in the app) |
| fin.receipt | currency_code | module EXIM |
| fin.receipt | fx_amount | module EXIM |
| fin.receipt | fx_rate | module EXIM |
| fin.receipt | bank_charges | module EXIM |
| fin.allocation | fx_amount | module EXIM |
| wf.approval_request | decision_right_ids | points to mdm.decision_right (not in the app) |
| ops.trip_expense | voucher_id | points to fin.voucher (not in the app) |
| ops.event_cost | purchase_order_id | points to purchase.purchase_order (not in the app) |
| ops.weighing | purchase_order_id | points to purchase.purchase_order (not in the app) |
| ops.wo_output | lot_id | call 6: SER is left out (serials need the batch engine); the serial is kept as text and the warranty picked by hand |
| ops.ticket | lot_id | call 6: SER is left out (serials need the batch engine); the serial is kept as text and the warranty picked by hand |
| ops.service_job | lot_id | call 6: SER is left out (serials need the batch engine); the serial is kept as text and the warranty picked by hand |

## Tables in the extract

| Table | What it holds | Module | Columns kept |
| --- | --- | --- | --- |
| mdm.company | Company | CORE | 35 |
| mdm.company_profile | Business profile | CORE | 12 |
| mdm.department | Department | CORE | 18 |
| mdm.branch | Branch | CORE | 24 |
| mdm.fiscal_year | Financial year | C1 | 20 |
| mdm.number_series | Number series | CORE | 14 |
| mdm.transaction_type | Transaction type | CORE | 20 |
| mdm.authority_rule | Authority rule | CORE | 16 |
| mdm.reason_code | Reason code | CORE | 13 |
| mdm.user | User | C12 | 32 |
| mdm.role | Role | C12 | 21 |
| mdm.permission | Permission | C12 | 12 |
| mdm.role_permission | Role permission | C12 | 10 |
| mdm.user_role | User role | C12 | 14 |
| mdm.user_permission | User permission override | C12 | 14 |
| mdm.user_module | Module hidden for a person | C12 | 14 |
| mdm.designation | Designation | CORE | 23 |
| mdm.position | Position | CORE | 19 |
| mdm.work_site | Work site | CORE | 22 |
| mdm.employee | Employee | CORE | 33 |
| mdm.party | Party | CORE | 30 |
| mdm.party_address | Party address | CORE | 22 |
| mdm.party_contact | Party contact | CORE | 14 |
| mdm.party_contact_point | Phone or email | CORE | 18 |
| mdm.customer | Customer role | C3 | 23 |
| mdm.vendor | Vendor role | C4 | 21 |
| mdm.party_document | Party document | CORE | 33 |
| mdm.party_doc_exception | Expired documents: carry on | CORE | 17 |
| mdm.party_bank_account | Party bank account | CORE | 19 |
| mdm.party_verification | Party verification record | CORE | 13 |
| mdm.payment_term | Payment term | CORE | 14 |
| mdm.item | Item | CORE | 68 |
| mdm.item_category | Item category | CORE | 17 |
| mdm.attribute_def | Category attribute | CORE | 18 |
| mdm.item_attribute | Item attribute | CORE | 12 |
| mdm.item_checklist | Checklist version | CORE | 20 |
| mdm.item_check_param | Checklist parameter | CORE | 24 |
| mdm.uom | Unit of measure | CORE | 12 |
| mdm.item_uom_conversion | Unit conversion | CORE | 12 |
| mdm.location | Stock location | X1 | 25 |
| mdm.tax_code | Tax code | C2 | 25 |
| mdm.country | Country | CORE | 15 |
| mdm.business_category | Business category | CORE | 13 |
| mdm.gst_state | GST state | C2 | 11 |
| mdm.hsn_sac | HSN / SAC code | C2 | 19 |
| mdm.ledger_group | Ledger group | C1 | 14 |
| mdm.ledger | Ledger | C1 | 18 |
| mdm.bank_account | Bank and cash account | C5 | 27 |
| mdm.price_list | Price list | C3 | 14 |
| mdm.price_list_item | Price list rate | C3 | 16 |
| sales.sales_order | Sales order | C3 | 28 |
| sales.so_line | Sales order line | C3 | 28 |
| sales.delivery | Delivery | X1 | 25 |
| sales.delivery_line | Delivery line | X1 | 16 |
| sales.invoice | Invoice | C3 | 33 |
| sales.invoice_line | Invoice line | C3 | 28 |
| purchase.stock_ledger | Stock movement | X1 | 25 |
| purchase.stock_balance | Stock balance | X1 | 17 |
| purchase.stock_lot | Lot or serial | X1 | 18 |
| purchase.inventory_adjustment | Stock adjustment | X1 | 24 |
| purchase.inventory_adjustment_line | Stock adjustment line | X1 | 24 |
| sales.credit_note | Credit note | C3 | 32 |
| sales.credit_note_line | Credit note line | C3 | 30 |
| sales.return_disposition | Returned goods decision | X1 | 29 |
| fin.journal_entry | Journal entry | C1 | 23 |
| fin.journal_line | Journal line | C1 | 19 |
| fin.journal_tax_line | Journal tax line | C2 | 23 |
| fin.open_item | Open item | C1 | 22 |
| fin.receipt | Receipt | C5 | 32 |
| fin.allocation | Allocation | C5 | 15 |
| fin.period_lock | Period lock | C1 | 15 |
| wf.approval_request | Approval request | CORE | 27 |
| wf.approval_step | Approval step | CORE | 22 |
| wf.delegation | Delegation | CORE | 16 |
| wf.audit_log | Edit log | CORE | 23 |
| wf.audit_heartbeat | Edit-log heartbeat | CORE | 13 |
| wf.notification | Notification | CORE | 19 |
| wf.alert_rule | Alert rule | CORE | 16 |
| wf.project | Project | X5 | 16 |
| wf.task | Task | X5 | 31 |
| wf.task_note | Task note | X5 | 13 |
| cfg.files | Files map | CORE | 11 |
| cfg.archive_policy | Archive policy | CORE | 14 |
| cfg.module | Module catalogue | CORE | 14 |
| cfg.profile_module | Profile defaults | CORE | 10 |
| cfg.module_switch | Module switches | CORE | 14 |
| cfg.settings | Settings | CORE | 15 |
| cfg.ui_action | Icon vocabulary | CORE | 14 |
| cfg.ui_text | Interface text | CORE | 12 |
| cfg.session | Sessions | C12 | 17 |
| cfg.tx_log | Transaction log | CORE | 14 |
| cfg.job_state | Job state | CORE | 12 |
| mdm.group_entity | Group entity | CORE | 24 |
| wf.check_record | Check record | CORE | 21 |
| wf.check_record_line | Check record line | CORE | 17 |
| fin.refund_voucher | Refund voucher | C5 | 24 |
| cfg.import_batch | Import log | CORE | 18 |
| ops.bom | Bill of material | PRD | 19 |
| ops.bom_line | Bill of material line | PRD | 14 |
| ops.work_order | Work order | PRD | 25 |
| ops.wo_line | Work order material | PRD | 18 |
| ops.wo_output | Work order output | PRD | 17 |
| ops.ticket | Ticket | TKT | 32 |
| ops.ticket_note | Ticket note | TKT | 13 |
| ops.service_job | Service job | SVC | 41 |
| ops.service_part | Service part | SVC | 16 |
| ops.project_deal | Project billing agreement | PRJ | 16 |
| ops.milestone | Milestone | PRJ | 17 |
| ops.project_rate | Rate of a person | PRJ | 12 |
| ops.timesheet | Timesheet | TMS | 19 |
| sales.pos_session | Counter | POS | 18 |
| sales.pos_bill | Counter sale | POS | 15 |
| wf.outgoing_document | Document sent | CORE | 20 |
| ops.rental_item | Rental item | RNT | 16 |
| ops.rental | Rental | RNT | 19 |
| ops.rental_line | Rental line | RNT | 18 |
| ops.rental_bill | Rental bill | RNT | 14 |
| ops.client_site | Client site | CTR | 15 |
| ops.deployment | Deployment | CTR | 17 |
| ops.deployment_bill | Deployment bill | CTR | 14 |
| ops.vehicle | Vehicle | FLT | 20 |
| ops.trip | Trip | FLT | 26 |
| ops.trip_expense | Trip expense | FLT | 15 |
| ops.recipe | Recipe | KOT | 13 |
| ops.recipe_line | Recipe line | KOT | 12 |
| ops.dining_table | Dining table | KOT | 13 |
| ops.kitchen_order | Kitchen order | KOT | 15 |
| ops.kitchen_order_line | Kitchen order line | KOT | 15 |
| ops.bookable_unit | Bookable unit | RES | 16 |
| ops.booking | Booking | RES | 40 |
| ops.provider | Provider | APT | 15 |
| ops.appt_service | Appointment service | APT | 13 |
| ops.appointment | Appointment | APT | 37 |
| ops.patient | Patient | PAT | 13 |
| ops.patient_visit | Patient visit | PAT | 16 |
| ops.course | Course | ENR | 15 |
| ops.course_batch | Course batch | ENR | 17 |
| ops.enrolment | Enrolment | ENR | 17 |
| ops.class_attendance | Class attendance | ENR | 12 |
| ops.event | Event | EVT | 19 |
| ops.event_cost | Event cost | EVT | 15 |
| ops.event_bill | Event billing stage | EVT | 15 |
| ops.plot | Plot | CRP | 14 |
| ops.crop_cycle | Crop or livestock cycle | CRP | 21 |
| ops.cycle_entry | Cycle entry | CRP | 17 |
| ops.collection_point | Collection point | WST | 17 |
| ops.collection_round | Collection round | WST | 14 |
| ops.weighing | Weighing ticket | WST | 22 |
| ops.formula | Formula | BAT | 18 |
| ops.formula_line | Formula line | BAT | 12 |
| ops.batch_record | Batch record | BAT | 14 |

## Added: app captions, key group `app.`
The one exception to "nothing new is added": app captions, key group `app.` (0 rows in `source/captions.json`, English, Hindi and Malayalam), which `subset.py` adds to `ui_text`. It refuses any other key and any key the full dictionary already has.

| Key | English |
| --- | --- |

## Tables left out (211)
These stay in the full DigiTrans system. Reading one gives no rows; writing one fails (`left_out`).

- **fin:** asset_check, asset_check_line, asset_source, asset_txn, audit_engagement, audit_note, audit_query, audit_reply, balance_confirmation, bank_line, bank_match, bank_recon, bank_statement, borrowing, borrowing_due, borrowing_txn, budget, budget_exception, budget_line, budget_transfer, consol_adjustment, consol_entity, depreciation_line, depreciation_run, expense_claim, expense_claim_line, gst2b_line, gst_amendment, gst_challan, gst_return, ic_note, ic_settlement, investment, investment_txn, it_block_year, itc_reversal, payment, pdc, prior_balance, provision_run, recurring_voucher, stock_nrv, stock_nrv_line, tds_certificate, tds_challan, tds_credit, tds_deposit, tds_return, vendor_refund, voucher, voucher_line
- **hr:** asset_issue, attendance, attendance_request, award, award_campaign, candidate, candidate_message, candidate_stage_log, document, employee_account, exit_clearance, external_interviewer, facility_subscription, feedback, interview, leave_ledger, leave_request, nominee, offer, onboarding_task, overtime_record, payroll_run, payslip, position_history, profile_change, recovery_instalment, requisition, review, review_cycle, review_line, roster, salary_structure, separation, statutory_filing, survey, survey_answer, tax_declaration, training_attendee, training_program, training_session, workforce_plan, workforce_plan_line
- **mdm:** asset, asset_class, cost_centre, credit_group, decision_right, designation_kra, exchange_rate, holiday_calendar, it_block, leave_type, licence, licence_event, message_template, onboarding_item, salary_component, scheme, shift, statutory_rate, vendor_document, vendor_item, work_rule
- **ops:** beat, beat_visit, client_stock_item, collection_note, donation, franchise, franchise_report, fund, lease, lease_bill, listing, maintenance, member, member_plan, mkp_settlement, online_order, points_ledger, policy, property, warehouse_bill, warehouse_move
- **purchase:** batch_recall, batch_recall_line, bill_dispute, bill_line, bill_of_entry, debit_note, debit_note_line, dispatch_notice, dispute_note, environment_reading, freight_payment, gate_entry, goods_receipt, grn_check, grn_line, ic_bill, job_work_challan, job_work_line, lab_result, lab_sample, landed_cost, landed_cost_allocation, physical_count, physical_count_line, pick_list, pick_list_line, po_amendment, po_followup, po_line, po_promise, purchase_order, purchase_request, purchase_request_line, quality_claim, quick_purchase, quick_purchase_line, rate_contract_line, return_note, return_note_line, rfq, stock_adjustment, stock_count, stock_count_line, stock_transfer, stock_transfer_line, storage_exception, supplier_bill, supplier_quote, supplier_quote_line, transfer_invoice, vendor_contract, vendor_invoice, vendor_review, vendor_score
- **rpt:** monthly_fact, saved_view
- **sales:** commission_line, commission_plan, commission_run, contract, contract_bill, contract_line, crm_activity, lead, package, package_line, quotation, quotation_line, sales_target
- **wf:** announcement, announcement_read, conversation, conversation_member, message, record_doc, record_version
