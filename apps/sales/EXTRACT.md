# Sales app (sales): extract from dd-3.12

For review. Source: the DigiTrans dictionary dd-3.12 (372 tables). Every table and column name is exactly as in dd-3.12. Nothing is renamed and nothing new is added. Written by `tools/apps/draw_extract.py` from `source/tables.txt` and `source/app.json`.

**In the extract:** 129 tables and 2553 columns. **Columns dropped from kept tables:** 92. **Tables left out:** 243.

Modules: CORE, C1, C2, C3, C5, C9, C12, X1, X4, X6, X10, POS, ECM, DMS, COM, SUB, LOY, FRN, PRP.

## How the tables were chosen
1. **Sales:** the whole `sales` schema (orders, quotations, leads, deliveries, packages, bills, credit notes, returns, agreements, counter sale, targets, commission).
2. **Parties and items:** parties with customer roles and credit groups, price lists, schemes, kinds of business, items with units, categories and tax. Vendors are kept only as commission agents: `mdm.vendor` keeps its party, category, since, status, reason and payment term; the purchase schema (orders, bills, receiving, quality, vendor lifecycle) is left out.
3. **Stock on hand:** `purchase.stock_ledger`, `stock_balance`, `stock_lot`, `inventory_adjustment` and its line (the stock list, Add stock, deliveries and returns). Counts, transfers, pick lists, recalls and storage readings stay in Purchase & Stores.
4. **Industry modules:** LOY, DMS, ECM, FRN and PRP (members and points, beats and schemes, online orders, franchises, properties and leases); POS, COM and SUB sit in the `sales` schema.
5. **Platform:** CORE and C12 (company, branch, users, roles, rights, settings, approvals, edit log, notices, checks).
6. **Books:** what the kept code posts to: journals with tax lines, open items, allocations, receipts, refund vouchers, TDS kept back by customers, payments and vouchers for commission, period locks, bank and cash accounts.
7. **Named by the kept code:** tables the files that stay read or write. Task 3 settles which code files stay and may add tables to `source/tables.txt`; run the script again.

## How columns were dropped from kept tables
A column is dropped when it points to a table that is not in the app, or when it belongs to a module the app does not have. Columns marked * are required in dd-3.12 and become optional by being absent.

| Table | Column dropped | Why |
| --- | --- | --- |
| mdm.company | budget_tolerance_pct | module X7 |
| mdm.company | overspend_approver | module X7 |
| mdm.company | quotes_required_above | module C4 |
| mdm.company | rate_tolerance_pct | module C4 |
| mdm.company | rate_tolerance_amount | module C4 |
| mdm.company | vendor_rating_threshold | module X9 |
| mdm.department | head_position_id | points to mdm.position (not in the app) |
| mdm.user | employee_id | points to mdm.employee (not in the app) |
| mdm.designation | salary_band_min | module C8 |
| mdm.designation | salary_band_max | module C8 |
| mdm.customer | salesperson_employee_id | points to mdm.employee (not in the app) |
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
| mdm.item | warranty_months | module WAR |
| mdm.item_category | sampling_rate_pct | module QC |
| mdm.location | job_worker_party_id | module JOB |
| mdm.location | owner_party_id | module WMS |
| sales.sales_order | salesperson_employee_id | points to mdm.employee (not in the app) |
| sales.sales_order | ic_po_id | points to purchase.purchase_order (not in the app) |
| sales.sales_order | currency_code | module EXIM |
| sales.sales_order | fx_rate | module EXIM |
| sales.sales_order | fx_total | module EXIM |
| sales.so_line | work_order_id | points to ops.work_order (not in the app) |
| sales.so_line | fx_amount | module EXIM |
| sales.quotation | currency_code | module EXIM |
| sales.quotation | fx_rate | module EXIM |
| sales.quotation | fx_total | module EXIM |
| sales.quotation_line | fx_amount | module EXIM |
| sales.delivery | proof_of_delivery_document_id | points to hr.document (not in the app) |
| sales.invoice | currency_code | module EXIM |
| sales.invoice | fx_rate | module EXIM |
| sales.invoice | fx_total | module EXIM |
| sales.invoice_line | fx_amount | module EXIM |
| purchase.stock_ledger | owner_party_id | module WMS |
| purchase.stock_lot | mfg_date | module EXP |
| purchase.stock_lot | expiry_date | module EXP |
| purchase.stock_lot | vendor_party_id | module X9 |
| purchase.stock_lot | goods_receipt_id | points to purchase.goods_receipt (not in the app) |
| purchase.stock_lot | retest_date | module EXP |
| purchase.stock_lot | expiry_warned_on | module EXP |
| sales.package | pick_list_id * | points to purchase.pick_list (not in the app) |
| sales.package_line | pick_list_line_id * | points to purchase.pick_list_line (not in the app) |
| purchase.inventory_adjustment | physical_count_id | points to purchase.physical_count (not in the app) |
| sales.credit_note | ic_note_id | points to fin.ic_note (not in the app) |
| sales.return_disposition | debit_note_id | points to purchase.debit_note (not in the app) |
| fin.journal_line | employee_id | points to mdm.employee (not in the app) |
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
| fin.receipt | ic_note_id | points to fin.ic_note (not in the app) |
| fin.receipt | currency_code | module EXIM |
| fin.receipt | fx_amount | module EXIM |
| fin.receipt | fx_rate | module EXIM |
| fin.receipt | bank_charges | module EXIM |
| fin.payment | purchase_order_id | points to purchase.purchase_order (not in the app) |
| fin.payment | currency_code | module EXIM |
| fin.payment | fx_amount | module EXIM |
| fin.payment | fx_rate | module EXIM |
| fin.payment | bank_charges | module EXIM |
| fin.allocation | fx_amount | module EXIM |
| fin.voucher | recurring_voucher_id | points to fin.recurring_voucher (not in the app) |
| wf.approval_request | decision_right_ids | points to mdm.decision_right (not in the app) |
| wf.approval_step | position_id | points to mdm.position (not in the app) |

## Tables in the extract

| Table | What it holds | Module | Columns kept |
| --- | --- | --- | --- |
| mdm.company | Company | CORE | 35 |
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
| mdm.user_widget | Dashboard widget arranged for a person | C12 | 16 |
| cfg.dashboard_widget | Dashboard widget defaults | C12 | 16 |
| mdm.designation | Designation | CORE | 23 |
| mdm.party | Party | CORE | 31 |
| mdm.party_address | Party address | CORE | 22 |
| mdm.party_contact | Party contact | CORE | 14 |
| mdm.party_contact_point | Phone or email | CORE | 18 |
| mdm.customer | Customer role | C3 | 25 |
| mdm.vendor | Vendor role | C4 | 21 |
| mdm.party_document | Party document | CORE | 33 |
| mdm.credit_group | Shared credit limit | X10 | 13 |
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
| mdm.cost_centre | Cost centre | C1 | 15 |
| mdm.bank_account | Bank and cash account | C5 | 27 |
| mdm.price_list | Price list | C3 | 14 |
| mdm.price_list_item | Price list rate | C3 | 16 |
| mdm.scheme | Scheme | DMS | 21 |
| sales.sales_order | Sales order | C3 | 30 |
| sales.so_line | Sales order line | C3 | 29 |
| sales.lead | Lead | C9 | 30 |
| sales.crm_activity | Follow-up | C9 | 20 |
| sales.quotation | Quotation | C3 | 31 |
| sales.quotation_line | Quotation line | C3 | 25 |
| sales.delivery | Delivery | X1 | 25 |
| sales.delivery_line | Delivery line | X1 | 16 |
| sales.invoice | Invoice | C3 | 33 |
| sales.invoice_line | Invoice line | C3 | 29 |
| purchase.stock_ledger | Stock movement | X1 | 25 |
| purchase.stock_balance | Stock balance | X1 | 17 |
| purchase.stock_lot | Lot or serial | X1 | 18 |
| sales.package | Package | X1 | 19 |
| sales.package_line | Package line | X1 | 14 |
| purchase.inventory_adjustment | Stock adjustment | X1 | 24 |
| purchase.inventory_adjustment_line | Stock adjustment line | X1 | 24 |
| sales.credit_note | Credit note | C3 | 32 |
| sales.credit_note_line | Credit note line | C3 | 30 |
| sales.return_disposition | Returned goods decision | X1 | 29 |
| fin.journal_entry | Journal entry | C1 | 23 |
| fin.journal_line | Journal line | C1 | 19 |
| fin.journal_tax_line | Journal tax line | C2 | 23 |
| fin.open_item | Open item | C1 | 21 |
| fin.receipt | Receipt | C5 | 33 |
| fin.payment | Payment | C5 | 24 |
| fin.allocation | Allocation | C5 | 15 |
| fin.period_lock | Period lock | C1 | 15 |
| fin.voucher | Voucher | C1 | 35 |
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
| fin.refund_voucher | Refund voucher | C5 | 24 |
| cfg.import_batch | Import log | CORE | 18 |
| sales.contract | Contract | X6 | 35 |
| sales.contract_line | Contract line | SUB | 15 |
| sales.contract_bill | Contract period billed | SUB | 13 |
| sales.pos_session | Counter | POS | 18 |
| sales.sales_target | Sales target | C3 | 13 |
| sales.pos_bill | Counter sale | POS | 15 |
| sales.commission_plan | Commission plan | COM | 18 |
| sales.commission_run | Commission of a month | COM | 20 |
| sales.commission_line | Commission of a person | COM | 20 |
| wf.outgoing_document | Document sent | CORE | 20 |
| fin.tds_credit | TDS in our tax statement | C2 | 21 |
| ops.member_plan | Membership plan | LOY | 18 |
| ops.member | Member | LOY | 16 |
| ops.points_ledger | Loyalty points | LOY | 18 |
| ops.beat | Beat | DMS | 14 |
| ops.beat_visit | Beat visit | DMS | 19 |
| ops.franchise | Franchisee | FRN | 17 |
| ops.franchise_report | Franchise sales report | FRN | 17 |
| ops.online_order | Online order | ECM | 28 |
| ops.property | Property | PRP | 15 |
| ops.listing | Listing | PRP | 18 |
| ops.lease | Lease | PRP | 20 |
| ops.lease_bill | Rent bill | PRP | 13 |
| ops.maintenance | Maintenance request | PRP | 17 |

## Added: app captions, key group `app.`
The one exception to "nothing new is added": app captions, key group `app.` (21 rows in `source/captions.json`, English, Hindi and Malayalam), which `subset.py` adds to `ui_text`. It refuses any other key and any key the full dictionary already has.

| Key | English |
| --- | --- |
| app.agent | Agent |
| app.agent_note | An agent brings customers and earns commission on their orders. Accounts books and pays it in the Finance app. |
| app.cm_agents_note | They earn on the orders of the customers they brought (Agent on the customer). Their commission is listed on the month and downloaded for Accounts to book and pay. |
| app.cm_agents_total | Agents (booked and paid by Accounts) |
| app.cm_agents_download | Download the agents' commission |
| app.cm_base | Sales counted |
| app.cm_own_rate | Of it at own rates |
| app.no_auto_buy | Alerts only: nothing is bought by itself. Tell Purchase what is needed. |
| app.cm_total | Total |
| app.reports | Reports |
| app.reports_sales | Sales |
| app.reports_money | Customers and money |
| app.reports_checks | Checks |
| app.gstr1_4a | 4A B2B (registered) |
| app.gstr1_5 | 5 B2C large |
| app.gstr1_6a | 6A Exports |
| app.gstr1_7 | 7 B2C (others) |
| app.gstr1_8 | 8 Nil rated and exempt |
| app.lead_by_stage | By stage |
| app.lead_by_source | By how they came |
| app.gstr1_9b | 9B Credit notes |

## Tables left out (243)
These stay in the full DigiTrans system. Reading one gives no rows; writing one fails (`left_out`).

- **fin:** asset_check, asset_check_line, asset_source, asset_txn, audit_engagement, audit_note, audit_query, audit_reply, balance_confirmation, bank_line, bank_match, bank_recon, bank_statement, borrowing, borrowing_due, borrowing_txn, budget, budget_exception, budget_line, budget_transfer, consol_adjustment, consol_entity, depreciation_line, depreciation_run, expense_claim, expense_claim_line, gst2b_line, gst_amendment, gst_challan, gst_return, ic_note, ic_settlement, investment, investment_txn, it_block_year, itc_reversal, pdc, prior_balance, provision_run, recurring_voucher, stock_nrv, stock_nrv_line, tds_certificate, tds_challan, tds_deposit, tds_return, vendor_refund
- **hr:** asset_issue, attendance, attendance_request, award, award_campaign, candidate, candidate_message, candidate_stage_log, document, employee_account, exit_clearance, external_interviewer, facility_subscription, feedback, interview, leave_ledger, leave_request, nominee, offer, onboarding_task, overtime_record, payroll_run, payslip, position_history, profile_change, recovery_instalment, requisition, review, review_cycle, review_line, roster, salary_structure, separation, statutory_filing, survey, survey_answer, tax_declaration, training_attendee, training_program, training_session, workforce_plan, workforce_plan_line
- **mdm:** asset, asset_class, decision_right, designation_kra, employee, exchange_rate, holiday_calendar, it_block, leave_type, licence, licence_event, message_template, onboarding_item, position, salary_component, shift, statutory_rate, vendor_document, vendor_item, work_rule, work_site
- **ops:** appointment, appt_service, batch_record, bom, bom_line, bookable_unit, booking, class_attendance, client_site, client_stock_item, collection_note, collection_point, collection_round, course, course_batch, crop_cycle, cycle_entry, deployment, deployment_bill, dining_table, donation, enrolment, event, event_bill, event_cost, formula, formula_line, fund, kitchen_order, kitchen_order_line, milestone, mkp_settlement, patient, patient_visit, plot, policy, project_deal, project_rate, provider, recipe, recipe_line, rental, rental_bill, rental_item, rental_line, service_job, service_part, ticket, ticket_note, timesheet, trip, trip_expense, vehicle, warehouse_bill, warehouse_move, weighing, wo_line, wo_output, work_order
- **purchase:** batch_recall, batch_recall_line, bill_dispute, bill_line, bill_of_entry, debit_note, debit_note_line, dispatch_notice, dispute_note, environment_reading, freight_payment, gate_entry, goods_receipt, grn_check, grn_line, ic_bill, job_work_challan, job_work_line, lab_result, lab_sample, landed_cost, landed_cost_allocation, physical_count, physical_count_line, pick_list, pick_list_line, po_amendment, po_followup, po_line, po_promise, purchase_order, purchase_request, purchase_request_line, quality_claim, quick_purchase, quick_purchase_line, rate_contract_line, return_note, return_note_line, rfq, stock_adjustment, stock_count, stock_count_line, stock_transfer, stock_transfer_line, storage_exception, supplier_bill, supplier_quote, supplier_quote_line, transfer_invoice, vendor_contract, vendor_invoice, vendor_review, vendor_score
- **rnd:** parameter, project, spec_line, stability_point, stability_study, test_result, trial, trial_line
- **rpt:** monthly_fact, saved_view
- **wf:** announcement, announcement_read, conversation, conversation_member, message, project, record_doc, record_version, task, task_note
