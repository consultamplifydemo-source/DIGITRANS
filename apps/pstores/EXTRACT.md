# Purchase & Stores app (pstores): extract from dd-3.04

For review. Source: the DigiTrans dictionary dd-3.04 (362 tables). Every table and column name is exactly as in dd-3.04. Nothing is renamed and nothing new is added. Written by `tools/apps/draw_extract.py` from `source/tables.txt` and `source/app.json`.

**In the extract:** 150 tables and 3165 columns. **Columns dropped from kept tables:** 54. **Tables left out:** 212.

Modules: CORE, C1, C2, C4, C5, C12, X1, X9, JOB, SER, EXP, WMS, QC.

## How the tables were chosen
1. **Purchase:** the whole `purchase` schema except tables of modules left out (`purchase.bill_of_entry`, module EXIM, which depends on C3).
2. **Stores:** the stock, batch, serial, expiry, quality and client-stock tables of X1, SER, EXP, QC, JOB and WMS, and `sales.package` with its line (packing after picking).
3. **Platform:** CORE and C12 (company, branch, users, roles, rights, settings, approvals, edit log, parties, items, places, tax).
4. **Books:** what the kept code posts to: journals with tax lines, open items, allocations, payments, vendor refunds, vouchers, period locks, ITC reversal, GST 2B lines, TDS challans, deposits, returns and certificates.
5. **Named by the kept code:** tables the files that obviously stay (Purchase, Sourcing, Receiving, Payables, Stores, Batches and the rest) read or write. Task 3 settles which code files stay and may add tables to `source/tables.txt`; run the script again.

## How columns were dropped from kept tables
A column is dropped when it points to a table that is not in the app, or when it belongs to a module the app does not have. Columns marked * are required in dd-3.04 and become optional by being absent.

| Table | Column dropped | Why |
| --- | --- | --- |
| mdm.company | credit_grace_days * | module X10 |
| mdm.company | pos_cash_tolerance | module POS |
| mdm.company | budget_tolerance_pct | module X7 |
| mdm.company | overspend_approver | module X7 |
| mdm.department | head_position_id | points to mdm.position (not in the app) |
| mdm.user | employee_id | points to mdm.employee (not in the app) |
| mdm.designation | salary_band_min | module C8 |
| mdm.designation | salary_band_max | module C8 |
| mdm.item | photo_document_id | points to hr.document (not in the app) |
| mdm.item | sales_uom | module C3 |
| mdm.item | floor_price | module C3 |
| mdm.item | warranty_months | module WAR |
| purchase.supplier_quote | currency_code | module EXIM |
| purchase.supplier_quote | fx_rate | module EXIM |
| purchase.supplier_quote_line | fx_price | module EXIM |
| purchase.purchase_order | currency_code | module EXIM |
| purchase.purchase_order | fx_rate | module EXIM |
| purchase.purchase_order | fx_total | module EXIM |
| purchase.po_line | fx_price | module EXIM |
| purchase.po_line | fx_net | module EXIM |
| purchase.supplier_bill | currency_code | module EXIM |
| purchase.supplier_bill | fx_rate | module EXIM |
| purchase.supplier_bill | fx_total | module EXIM |
| purchase.ic_bill | invoice_id * | points to sales.invoice (not in the app) |
| purchase.quick_purchase | asset_id | points to mdm.asset (not in the app) |
| purchase.quick_purchase | payslip_id | points to hr.payslip (not in the app) |
| purchase.quick_purchase_line | asset_issue_id | points to hr.asset_issue (not in the app) |
| purchase.bill_line | fx_price | module EXIM |
| purchase.pick_list | sales_order_id | points to sales.sales_order (not in the app) |
| purchase.pick_list | delivery_id | points to sales.delivery (not in the app) |
| purchase.pick_list_line | so_line_id | points to sales.so_line (not in the app) |
| purchase.debit_note | ic_note_id | points to fin.ic_note (not in the app) |
| fin.journal_line | employee_id | points to mdm.employee (not in the app) |
| fin.journal_line | campaign_id | module X4 |
| fin.journal_line | project_id | module X5 |
| fin.journal_line | asset_id | points to mdm.asset (not in the app) |
| fin.journal_line | loan_id | module LOAN |
| fin.journal_line | currency_code | module EXIM |
| fin.journal_line | fx_amount | module EXIM |
| fin.journal_line | fx_rate | module EXIM |
| fin.open_item | employee_id | points to mdm.employee (not in the app) |
| fin.open_item | currency_code | module EXIM |
| fin.open_item | fx_rate | module EXIM |
| fin.open_item | fx_amount | module EXIM |
| fin.open_item | fx_balance | module EXIM |
| fin.payment | currency_code | module EXIM |
| fin.payment | fx_amount | module EXIM |
| fin.payment | fx_rate | module EXIM |
| fin.payment | bank_charges | module EXIM |
| fin.vendor_refund | ic_note_id | points to fin.ic_note (not in the app) |
| fin.allocation | fx_amount | module EXIM |
| wf.approval_request | decision_right_ids | points to mdm.decision_right (not in the app) |
| wf.approval_step | position_id | points to mdm.position (not in the app) |
| ops.warehouse_bill | sales_order_id | points to sales.sales_order (not in the app) |

## Tables in the extract

| Table | What it holds | Module | Columns kept |
| --- | --- | --- | --- |
| mdm.company | Company | CORE | 37 |
| mdm.company_profile | Business profile | CORE | 12 |
| mdm.department | Department | CORE | 17 |
| mdm.branch | Branch | CORE | 24 |
| mdm.fiscal_year | Financial year | C1 | 20 |
| mdm.number_series | Number series | CORE | 14 |
| mdm.transaction_type | Transaction type | CORE | 20 |
| mdm.authority_rule | Authority rule | CORE | 16 |
| mdm.reason_code | Reason code | CORE | 13 |
| mdm.user | User | C12 | 31 |
| mdm.role | Role | C12 | 21 |
| mdm.permission | Permission | C12 | 12 |
| mdm.role_permission | Role permission | C12 | 10 |
| mdm.user_role | User role | C12 | 14 |
| mdm.user_permission | User permission override | C12 | 14 |
| mdm.user_module | Module hidden for a person | C12 | 14 |
| mdm.designation | Designation | CORE | 23 |
| mdm.party | Party | CORE | 30 |
| mdm.party_address | Party address | CORE | 22 |
| mdm.party_contact | Party contact | CORE | 14 |
| mdm.party_contact_point | Phone or email | CORE | 18 |
| mdm.vendor | Vendor role | C4 | 30 |
| mdm.vendor_item | Vendor item | C4 | 14 |
| mdm.party_document | Party document | CORE | 33 |
| mdm.party_doc_exception | Expired documents: carry on | CORE | 17 |
| mdm.party_bank_account | Party bank account | CORE | 19 |
| mdm.party_verification | Party verification record | CORE | 13 |
| mdm.vendor_document | Vendor document (not used since Drop 17.2: folded into party documents) | C4 | 17 |
| mdm.payment_term | Payment term | CORE | 14 |
| mdm.item | Item | CORE | 77 |
| mdm.item_category | Item category | CORE | 18 |
| mdm.attribute_def | Category attribute | CORE | 18 |
| mdm.item_attribute | Item attribute | CORE | 12 |
| mdm.item_checklist | Checklist version | CORE | 20 |
| mdm.item_check_param | Checklist parameter | CORE | 24 |
| mdm.uom | Unit of measure | CORE | 12 |
| mdm.item_uom_conversion | Unit conversion | CORE | 12 |
| mdm.location | Stock location | X1 | 27 |
| mdm.tax_code | Tax code | C2 | 25 |
| mdm.country | Country | CORE | 15 |
| mdm.business_category | Business category | CORE | 13 |
| mdm.gst_state | GST state | C2 | 11 |
| mdm.hsn_sac | HSN / SAC code | C2 | 19 |
| mdm.ledger_group | Ledger group | C1 | 14 |
| mdm.ledger | Ledger | C1 | 18 |
| mdm.cost_centre | Cost centre | C1 | 15 |
| mdm.bank_account | Bank and cash account | C5 | 27 |
| purchase.stock_ledger | Stock movement | X1 | 26 |
| purchase.stock_balance | Stock balance | X1 | 17 |
| purchase.stock_lot | Lot or serial | X1 | 24 |
| purchase.purchase_request | Purchase request | C4 | 25 |
| purchase.purchase_request_line | Purchase request line | C4 | 24 |
| purchase.supplier_quote | Supplier quote | C4 | 27 |
| purchase.supplier_quote_line | Supplier quote line | C4 | 16 |
| purchase.purchase_order | Purchase order | C4 | 42 |
| purchase.po_line | Purchase order line | C4 | 31 |
| purchase.po_followup | Purchase order follow-up | C4 | 14 |
| purchase.po_amendment | Purchase order amendment | C4 | 18 |
| purchase.vendor_contract | Rate contract | C4 | 19 |
| purchase.rate_contract_line | Rate contract line | C4 | 16 |
| purchase.rfq | Request for quotation | C4 | 22 |
| purchase.goods_receipt | Goods received note | C4 | 24 |
| purchase.grn_line | Goods received line | C4 | 33 |
| purchase.supplier_bill | Supplier bill | C4 | 34 |
| purchase.ic_bill | Bill from a group company | C4 | 26 |
| purchase.po_promise | Delivery date promised by the vendor | C4 | 16 |
| purchase.dispatch_notice | Dispatch notice from a vendor | C4 | 21 |
| purchase.quick_purchase | Spot or emergency purchase | C4 | 62 |
| purchase.quick_purchase_line | Spot or emergency purchase line | C4 | 27 |
| purchase.vendor_invoice | Invoice uploaded by a vendor | C4 | 26 |
| purchase.bill_line | Supplier bill line | C4 | 23 |
| purchase.gate_entry | Gate entry | C4 | 25 |
| purchase.grn_check | Receiving check result | QC | 17 |
| purchase.return_note | Return note | C4 | 17 |
| purchase.return_note_line | Return note line | C4 | 16 |
| purchase.lab_sample | Lab sample | QC | 38 |
| purchase.lab_result | Lab result | QC | 16 |
| purchase.quality_claim | Quality claim | C4 | 24 |
| purchase.bill_dispute | Bill dispute | C4 | 19 |
| purchase.dispute_note | Dispute correspondence | C4 | 14 |
| purchase.stock_count | Daily stock count | X1 | 21 |
| purchase.stock_count_line | Daily stock count line | X1 | 21 |
| purchase.stock_adjustment | Stock correction after commit | X1 | 19 |
| purchase.stock_transfer | Stock transfer | X1 | 30 |
| purchase.stock_transfer_line | Stock transfer line | X1 | 24 |
| purchase.transfer_invoice | Branch transfer invoice | C2 | 32 |
| purchase.batch_recall | Batch recall | X1 | 21 |
| purchase.storage_exception | Storage exception | X1 | 19 |
| purchase.environment_reading | Storage reading | X1 | 19 |
| purchase.physical_count | Stock count | X1 | 27 |
| purchase.physical_count_line | Stock count line | X1 | 31 |
| purchase.pick_list | Pick list | X1 | 22 |
| purchase.pick_list_line | Pick list line | X1 | 28 |
| purchase.inventory_adjustment | Stock adjustment | X1 | 25 |
| purchase.inventory_adjustment_line | Stock adjustment line | X1 | 24 |
| purchase.vendor_score | Vendor score | C4 | 21 |
| purchase.vendor_review | Vendor performance review | C4 | 17 |
| purchase.debit_note | Debit note | C4 | 30 |
| purchase.debit_note_line | Debit note line | C4 | 26 |
| purchase.landed_cost | Landed cost | C4 | 30 |
| purchase.landed_cost_allocation | Landed cost share | C4 | 23 |
| purchase.job_work_challan | Job work challan | JOB | 21 |
| purchase.job_work_line | Job work challan line | JOB | 20 |
| fin.journal_entry | Journal entry | C1 | 23 |
| fin.journal_line | Journal line | C1 | 18 |
| fin.journal_tax_line | Journal tax line | C2 | 23 |
| fin.open_item | Open item | C1 | 21 |
| fin.itc_reversal | Input GST held back | C2 | 26 |
| fin.payment | Payment | C5 | 25 |
| fin.vendor_refund | Refund from a vendor | C5 | 22 |
| fin.allocation | Allocation | C5 | 15 |
| fin.period_lock | Period lock | C1 | 15 |
| fin.voucher | Voucher | C1 | 36 |
| fin.voucher_line | Voucher line | C1 | 23 |
| wf.approval_request | Approval request | CORE | 27 |
| wf.approval_step | Approval step | CORE | 21 |
| wf.delegation | Delegation | CORE | 16 |
| wf.audit_log | Edit log | CORE | 23 |
| wf.audit_heartbeat | Edit-log heartbeat | CORE | 13 |
| wf.notification | Notification | CORE | 19 |
| wf.alert_rule | Alert rule | CORE | 16 |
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
| purchase.freight_payment | Freight paid on arrival | C4 | 37 |
| cfg.import_batch | Import log | CORE | 18 |
| wf.outgoing_document | Document sent | CORE | 20 |
| fin.recurring_voucher | Recurring voucher | C1 | 22 |
| fin.stock_nrv | Closing stock check | C1 | 17 |
| fin.stock_nrv_line | Closing stock line | C1 | 16 |
| fin.tds_challan | TDS or TCS challan | C2 | 22 |
| fin.tds_deposit | TDS deposited | C2 | 12 |
| fin.tds_return | TDS or TCS return | C2 | 14 |
| fin.tds_certificate | TDS certificate given | C2 | 15 |
| fin.gst_return | GST return | C2 | 20 |
| fin.gst2b_line | GSTR-2B line | C2 | 29 |
| ops.client_stock_item | Client stock item | WMS | 18 |
| ops.warehouse_move | Warehouse movement | WMS | 21 |
| ops.warehouse_bill | Warehouse bill | WMS | 13 |

## Added: app captions, key group `app.`
The one exception to "nothing new is added": app captions, key group `app.` (34 rows in `source/captions.json`, English, Hindi and Malayalam), which `subset.py` adds to `ui_text`. It refuses any other key and any key the full dictionary already has.

| Key | English |
| --- | --- |
| app.reports | Reports |
| app.reports_purchase | Purchase |
| app.reports_stores | Stores |
| app.reports_checks | Checks |
| app.not_checked | Not checked |
| app.cs_record_bill | Record this month's bill |
| app.award_early | Award opens the day after the reply-by date. Before that only someone at level L1 or L2 may award. |
| app.name_on_bills | Name on bills |
| app.cin_reg | CIN / LLPIN / firm registration |
| app.cin | CIN / LLPIN |
| app.district | District |
| app.idle_minutes | Sign out after (minutes idle) |
| app.contrast_white | White text on the main colour, contrast |
| app.contrast_dark | Dark text on the main colour, contrast |
| app.contrast_hard | hard to read; pick a darker or lighter colour |
| app.min | Min |
| app.max | Max |
| app.mod_readonly | These stay read-only until the module is switched back on: |
| app.reset_pin | New one-time PIN |
| app.reset_pin_q | Give this user a new one-time PIN? |
| app.pin_for | One-time PIN for |
| app.pin_private | Give it to them privately. |
| app.pin_change | They must change it at first sign-in. |
| app.no_logo_colours | No strong colours found in the logo |
| app.png_jpg | Use a PNG or JPG picture |
| app.auto | auto |
| app.give_own | You can only give what you can do yourself |
| app.soon | This screen arrives in the next code drop. |
| app.features | features |
| app.mod_platform | Platform |
| app.mod_system | Systems |
| app.mod_profile | Industry modules |
| app.needs | Needs |
| app.wait_verify | Waiting for Accounts to verify (GST, PAN) |

## Tables left out (212)
These stay in the full DigiTrans system. Reading one gives no rows; writing one fails (`left_out`).

- **fin:** asset_check, asset_check_line, asset_source, asset_txn, audit_engagement, audit_note, audit_query, audit_reply, balance_confirmation, bank_line, bank_match, bank_recon, bank_statement, borrowing, borrowing_due, borrowing_txn, budget, budget_exception, budget_line, budget_transfer, consol_adjustment, consol_entity, depreciation_line, depreciation_run, expense_claim, expense_claim_line, gst_amendment, gst_challan, ic_note, ic_settlement, investment, investment_txn, it_block_year, pdc, prior_balance, provision_run, receipt, refund_voucher, tds_credit
- **hr:** asset_issue, attendance, attendance_request, award, award_campaign, candidate, candidate_message, candidate_stage_log, document, employee_account, exit_clearance, external_interviewer, facility_subscription, feedback, interview, leave_ledger, leave_request, nominee, offer, onboarding_task, overtime_record, payroll_run, payslip, position_history, profile_change, recovery_instalment, requisition, review, review_cycle, review_line, roster, salary_structure, separation, statutory_filing, survey, survey_answer, tax_declaration, training_attendee, training_program, training_session, workforce_plan, workforce_plan_line
- **mdm:** asset, asset_class, credit_group, customer, decision_right, designation_kra, employee, exchange_rate, holiday_calendar, it_block, leave_type, licence, licence_event, message_template, onboarding_item, position, price_list, price_list_item, salary_component, scheme, shift, statutory_rate, work_rule, work_site
- **ops:** appointment, appt_service, batch_record, beat, beat_visit, bom, bom_line, bookable_unit, booking, class_attendance, client_site, collection_note, collection_point, collection_round, course, course_batch, crop_cycle, cycle_entry, deployment, deployment_bill, dining_table, donation, enrolment, event, event_bill, event_cost, formula, formula_line, franchise, franchise_report, fund, kitchen_order, kitchen_order_line, lease, lease_bill, listing, maintenance, member, member_plan, milestone, mkp_settlement, online_order, patient, patient_visit, plot, points_ledger, policy, project_deal, project_rate, property, provider, recipe, recipe_line, rental, rental_bill, rental_item, rental_line, service_job, service_part, ticket, ticket_note, timesheet, trip, trip_expense, vehicle, weighing, wo_line, wo_output, work_order
- **purchase:** batch_recall_line, bill_of_entry
- **rpt:** monthly_fact, saved_view
- **sales:** commission_line, commission_plan, commission_run, contract, contract_bill, contract_line, credit_note, credit_note_line, crm_activity, delivery, delivery_line, invoice, invoice_line, lead, package, package_line, pos_bill, pos_session, quotation, quotation_line, return_disposition, sales_order, sales_target, so_line
- **wf:** announcement, announcement_read, conversation, conversation_member, message, project, record_doc, record_version, task, task_note
