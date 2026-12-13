# Finance app (finance): extract from dd-3.08

For review. Source: the DigiTrans dictionary dd-3.08 (364 tables). Every table and column name is exactly as in dd-3.08. Nothing is renamed and nothing new is added. Written by `tools/apps/draw_extract.py` from `source/tables.txt` and `source/app.json`.

**In the extract:** 137 tables and 2677 columns. **Columns dropped from kept tables:** 111. **Tables left out:** 227.

Modules: CORE, C1, C2, C5, C6, C10, C12, X2, X7, X10, LIC, MKP, LOAN, FUND.

## How the tables were chosen
1. **Books:** the `fin` schema of the kept modules: the chart of accounts, vouchers and expense bills, journals with tax lines, open items, allocations, receipts, payments, refund vouchers, bank reconciliation and cheques, GST returns and 2B lines, TDS challans, deposits, returns and certificates, input credit held back (rule 37), fixed assets, budgets, loans, investments, consolidation, audit, period locks, last year's figures.
2. **Direct bill:** `sales.invoice(_line)` and `sales.credit_note(_line)` (module C3, kept only through `keep_columns` and `keep_perms`): a bill without an order, receipts against it and credit notes with no goods. Orders, deliveries, quotations, leads, stock and stock references are left out, so are `sales_order_id`, `delivery_ids`, `so_line_id`, `ic_note_id` and the stock columns.
3. **Parties and items:** parties with customer and vendor roles (credit limit, payment terms, TDS), credit groups (X10), price lists the direct bill reads, items with units, categories and tax for bill lines (`sales_uom` and `floor_price` kept for the direct bill). Vendors keep their party, category, since, status, reason and payment term; no vendor lifecycle, portal or items.
4. **Platform:** CORE and C12 (company, branch, users, roles, rights, settings, approvals, edit log, notices, checks).
5. **Licences, reporting and three industry modules:** LIC, C10 (reporting tables), MKP (marketplace settlements), LOAN (loans given: policies and collection notes) and FUND (funds and donations).
6. **Left out:** EXIM (depends on C3 and C4), expense claims (need `mdm.employee`), stock tables and the closing-stock check, gratuity and leave provisions (HR), group trading (`fin.ic_note`, `fin.ic_settlement`) and transfer invoices.
7. **Named by the kept code:** tables the files that stay read or write. Task 3 settles which code files stay and may add tables to `source/tables.txt`; run the script again.
8. **The one departure from the strict subset, `grant` (role rights added):** in dd-3.04 only sales and purchase roles give a party its customer or vendor role, and only sales roles add an insurance policy on a loan given; this app has neither department, so its Accounts staff could not add a customer or a vendor. `grant` gives `mdm.customer.create/edit` to ACC_MGR, ACCOUNTANT, FIN_CONTROLLER, AR_EXEC, `mdm.vendor.create/edit` to ACC_MGR, ACCOUNTANT, FIN_CONTROLLER, TREASURY_EXEC and `ops.policy.create` to ACC_MGR, LOAN_OFFICER. No right, role or name is new; only those role cells say Y, and setupAll's role sync keeps them.

## How columns were dropped from kept tables
A column is dropped when it points to a table that is not in the app, or when it belongs to a module the app does not have. Columns marked * are required in dd-3.08 and become optional by being absent.

| Table | Column dropped | Why |
| --- | --- | --- |
| mdm.company | inventory_method * | module X1 |
| mdm.company | valuation_scope * | module X1 |
| mdm.company | pos_cash_tolerance | module POS |
| mdm.company | quotes_required_above | module C4 |
| mdm.company | rate_tolerance_pct | module C4 |
| mdm.company | rate_tolerance_amount | module C4 |
| mdm.company | vendor_rating_threshold | module X9 |
| mdm.department | head_position_id | points to mdm.position (not in the app) |
| mdm.user | employee_id | points to mdm.employee (not in the app) |
| mdm.designation | salary_band_min | module C8 |
| mdm.designation | salary_band_max | module C8 |
| mdm.customer | salesperson_employee_id | points to mdm.employee (not in the app) |
| mdm.customer | agent_party_id | module COM |
| mdm.customer | source | module C9 |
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
| mdm.item | is_stocked * | module X1 |
| mdm.item | tracking * | module X1 |
| mdm.item | shelf_life_days | module EXP |
| mdm.item | retest_interval_days | module EXP |
| mdm.item | pick_rule | module X1 |
| mdm.item | reorder_level | module X1 |
| mdm.item | reorder_qty | module X1 |
| mdm.item | max_stock | module X1 |
| mdm.item | lead_time_days | module C4 |
| mdm.item | preferred_vendor_party_id | module X9 |
| mdm.item | inspection_required * | module QC |
| mdm.item | inspection_plan | module QC |
| mdm.item | stock_count_method | module X1 |
| mdm.item | lab_testable | module QC |
| mdm.item | sampling_rate_pct | module QC |
| mdm.item | lab_sample_qty | module QC |
| mdm.item | last_purchase_rate | module C4 |
| mdm.item | purchase_rate | module C4 |
| mdm.item | warranty_months | module WAR |
| mdm.item | store_temp_min_c | module X1 |
| mdm.item | store_temp_max_c | module X1 |
| mdm.item | store_rh_min_pct | module X1 |
| mdm.item | store_rh_max_pct | module X1 |
| mdm.item | storage_class_needed | module X1 |
| mdm.item | hazard_class | module X1 |
| mdm.item | odour | module X1 |
| mdm.item | allergens | module X1 |
| mdm.item | keep_away_from | module X1 |
| mdm.item | light_sensitive | module X1 |
| mdm.item | cold_chain | module X1 |
| mdm.item | pest_sensitive | module X1 |
| mdm.item | stack_limit | module X1 |
| mdm.item | storage_note | module X1 |
| mdm.item | abc_class | module X1 |
| mdm.item | abc_value | module X1 |
| mdm.item | last_counted_on | module X1 |
| mdm.item_category | sampling_rate_pct | module QC |
| mdm.item_category | storage_defaults | module X1 |
| sales.invoice | sales_order_id | points to sales.sales_order (not in the app) |
| sales.invoice | delivery_ids | points to sales.delivery (not in the app) |
| sales.invoice | currency_code | module EXIM |
| sales.invoice | fx_rate | module EXIM |
| sales.invoice | fx_total | module EXIM |
| sales.invoice_line | so_line_id | points to sales.so_line (not in the app) |
| sales.invoice_line | delivery_line_id | points to sales.delivery_line (not in the app) |
| sales.invoice_line | campaign_id | module X4 |
| sales.invoice_line | fx_amount | module EXIM |
| sales.credit_note | received_by | module X1 |
| sales.credit_note | received_at | module X1 |
| sales.credit_note | ic_note_id | points to fin.ic_note (not in the app) |
| sales.credit_note_line | qty_received | module X1 |
| sales.credit_note_line | condition | module X1 |
| sales.credit_note_line | location_id | points to mdm.location (not in the app) |
| sales.credit_note_line | lot_id | points to purchase.stock_lot (not in the app) |
| sales.credit_note_line | stock_ledger_id | points to purchase.stock_ledger (not in the app) |
| sales.credit_note_line | disposition_status | module X1 |
| sales.credit_note_line | qty_decided | module X1 |
| fin.journal_line | employee_id | points to mdm.employee (not in the app) |
| fin.journal_line | campaign_id | module X4 |
| fin.journal_line | project_id | module X5 |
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
| fin.vendor_refund | ic_note_id | points to fin.ic_note (not in the app) |
| fin.allocation | fx_amount | module EXIM |
| wf.approval_request | decision_right_ids | points to mdm.decision_right (not in the app) |
| wf.approval_step | position_id | points to mdm.position (not in the app) |
| wf.check_record | item_checklist_id * | points to mdm.item_checklist (not in the app) |
| wf.check_record_line | item_check_param_id * | points to mdm.item_check_param (not in the app) |
| mdm.asset | custodian_employee_id | points to mdm.employee (not in the app) |

## Tables in the extract

| Table | What it holds | Module | Columns kept |
| --- | --- | --- | --- |
| mdm.company | Company | CORE | 34 |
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
| mdm.party | Party | CORE | 30 |
| mdm.party_address | Party address | CORE | 22 |
| mdm.party_contact | Party contact | CORE | 14 |
| mdm.party_contact_point | Phone or email | CORE | 18 |
| mdm.customer | Customer role | C3 | 23 |
| mdm.vendor | Vendor role | C4 | 21 |
| mdm.party_document | Party document | CORE | 33 |
| mdm.credit_group | Shared credit limit | X10 | 13 |
| mdm.party_doc_exception | Expired documents: carry on | CORE | 17 |
| mdm.party_bank_account | Party bank account | CORE | 19 |
| mdm.party_verification | Party verification record | CORE | 13 |
| mdm.payment_term | Payment term | CORE | 14 |
| mdm.item | Item | CORE | 43 |
| mdm.item_category | Item category | CORE | 16 |
| mdm.uom | Unit of measure | CORE | 12 |
| mdm.item_uom_conversion | Unit conversion | CORE | 12 |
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
| sales.invoice | Invoice | C3 | 31 |
| sales.invoice_line | Invoice line | C3 | 26 |
| sales.credit_note | Credit note | C3 | 30 |
| sales.credit_note_line | Credit note line | C3 | 23 |
| fin.journal_entry | Journal entry | C1 | 23 |
| fin.journal_line | Journal line | C1 | 20 |
| fin.journal_tax_line | Journal tax line | C2 | 23 |
| fin.open_item | Open item | C1 | 21 |
| fin.itc_reversal | Input GST held back | C2 | 26 |
| fin.receipt | Receipt | C5 | 33 |
| fin.payment | Payment | C5 | 24 |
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
| wf.check_record | Check record | CORE | 20 |
| wf.check_record_line | Check record line | CORE | 16 |
| fin.refund_voucher | Refund voucher | C5 | 24 |
| cfg.import_batch | Import log | CORE | 18 |
| fin.budget | Budget | X7 | 20 |
| fin.budget_line | Budget of a ledger | X7 | 25 |
| fin.budget_exception | Spending over a budget | X7 | 20 |
| fin.budget_transfer | Budget moved between ledgers | X7 | 21 |
| fin.borrowing | Loan taken | C1 | 41 |
| fin.borrowing_due | Loan instalment | C1 | 20 |
| fin.borrowing_txn | Loan entry | C1 | 35 |
| fin.investment | Investment | C1 | 37 |
| fin.investment_txn | Investment entry | C1 | 36 |
| fin.consol_entity | Company in the consolidated accounts | C1 | 21 |
| fin.consol_adjustment | Consolidation adjustment | C1 | 18 |
| fin.gst_amendment | GSTR-1 correction | C2 | 22 |
| mdm.licence | Licence | LIC | 22 |
| mdm.licence_event | Licence event | LIC | 13 |
| wf.outgoing_document | Document sent | CORE | 20 |
| rpt.monthly_fact | Monthly figure | C10 | 16 |
| rpt.saved_view | Saved report | C10 | 15 |
| fin.audit_engagement | Auditor's access | C1 | 17 |
| fin.audit_query | Audit query | C1 | 21 |
| fin.audit_reply | Answer to an audit query | C1 | 14 |
| fin.balance_confirmation | Balance confirmation | C1 | 19 |
| fin.audit_note | Audit note | C1 | 14 |
| fin.recurring_voucher | Recurring voucher | C1 | 22 |
| mdm.it_block | Income-tax block | X2 | 12 |
| mdm.asset_class | Asset class | X2 | 17 |
| mdm.asset | Fixed asset | X2 | 35 |
| fin.asset_txn | Fixed asset entry | X2 | 26 |
| fin.asset_source | Capitalised from | X2 | 14 |
| fin.depreciation_run | Depreciation run | X2 | 17 |
| fin.depreciation_line | Depreciation of an asset | X2 | 14 |
| fin.it_block_year | Income-tax block opening value | X2 | 12 |
| fin.asset_check | Asset check | X2 | 16 |
| fin.asset_check_line | Asset checked | X2 | 17 |
| fin.tds_challan | TDS or TCS challan | C2 | 22 |
| fin.tds_deposit | TDS deposited | C2 | 12 |
| fin.tds_return | TDS or TCS return | C2 | 14 |
| fin.tds_certificate | TDS certificate given | C2 | 15 |
| fin.tds_credit | TDS in our tax statement | C2 | 21 |
| fin.gst_return | GST return | C2 | 20 |
| fin.gst_challan | GST challan | C2 | 22 |
| fin.gst2b_line | GSTR-2B line | C2 | 29 |
| fin.bank_statement | Bank statement | C5 | 17 |
| fin.bank_line | Bank statement line | C5 | 21 |
| fin.bank_match | Bank match | C5 | 15 |
| fin.bank_recon | Bank reconciliation | C5 | 20 |
| fin.pdc | Post-dated cheque | C5 | 23 |
| fin.prior_balance | Last year's balance | C1 | 14 |
| ops.mkp_settlement | Marketplace settlement | MKP | 24 |
| ops.collection_note | Collection note | LOAN | 15 |
| ops.policy | Insurance policy | LOAN | 22 |
| ops.fund | Fund | FUND | 17 |
| ops.donation | Donation | FUND | 22 |

## Added: app captions, key group `app.`
The one exception to "nothing new is added": app captions, key group `app.` (56 rows in `source/captions.json`, English, Hindi and Malayalam), which `subset.py` adds to `ui_text`. It refuses any other key and any key the full dictionary already has.

| Key | English |
| --- | --- |
| app.company_here | Company in this DigiTrans |
| app.tax_checked | Tax checked by Accounts |
| app.tax_waiting | Tax waiting for Accounts to check |
| app.tax_until | Can't be billed or used on a voucher until checked |
| app.mrp | MRP (₹) |
| app.floor_price | Lowest price without approval (₹) |
| app.price_list | Price list |
| app.hint_floor | Lowest price without approval: the least price staff may sell at on their own. A bill made here is not held for it. |
| app.reports | Reports |
| app.reports_books | Books |
| app.reports_tax | Tax |
| app.reports_money | Money and dues |
| app.reports_assets | Assets and budgets |
| app.reports_banking | Banking |
| app.reports_bills | Bills |
| app.reports_checks | Checks |
| app.gstr1_4a | 4A B2B (registered) |
| app.gstr1_5 | 5 B2C large |
| app.gstr1_6a | 6A Exports |
| app.gstr1_7 | 7 B2C (others) |
| app.gstr1_8 | 8 Nil rated and exempt |
| app.gstr1_9b | 9B Credit notes |
| app.not_checked | Not checked |
| app.itc_part | Partly blocked |
| app.cash_bank | Cash or bank account |
| app.awaiting_approval | Awaiting approval |
| app.receivable | To receive |
| app.payable | To pay |
| app.side | To receive or to pay |
| app.income | Income |
| app.expense | Expenses |
| app.capital | Fixed assets |
| app.auto | auto |
| app.cin | CIN / LLPIN |
| app.cin_reg | CIN / LLPIN / firm registration |
| app.contrast_dark | Dark text on the main colour, contrast |
| app.contrast_hard | hard to read; pick a darker or lighter colour |
| app.contrast_white | White text on the main colour, contrast |
| app.district | District |
| app.features | features |
| app.give_own | You can only give what you can do yourself |
| app.idle_minutes | Sign out after (minutes idle) |
| app.mod_platform | Platform |
| app.mod_profile | Industry modules |
| app.mod_readonly | These stay read-only until the module is switched back on: |
| app.mod_system | Systems |
| app.name_on_bills | Name on bills |
| app.needs | Needs |
| app.no_logo_colours | No strong colours found in the logo |
| app.pin_change | They must change it at first sign-in. |
| app.pin_for | One-time PIN for |
| app.pin_private | Give it to them privately. |
| app.png_jpg | Use a PNG or JPG picture |
| app.reset_pin | New one-time PIN |
| app.reset_pin_q | Give this user a new one-time PIN? |
| app.soon | This screen arrives in the next code drop. |

## Tables left out (227)
These stay in the full DigiTrans system. Reading one gives no rows; writing one fails (`left_out`).

- **fin:** expense_claim, expense_claim_line, ic_note, ic_settlement, provision_run, stock_nrv, stock_nrv_line
- **hr:** asset_issue, attendance, attendance_request, award, award_campaign, candidate, candidate_message, candidate_stage_log, document, employee_account, exit_clearance, external_interviewer, facility_subscription, feedback, interview, leave_ledger, leave_request, nominee, offer, onboarding_task, overtime_record, payroll_run, payslip, position_history, profile_change, recovery_instalment, requisition, review, review_cycle, review_line, roster, salary_structure, separation, statutory_filing, survey, survey_answer, tax_declaration, training_attendee, training_program, training_session, workforce_plan, workforce_plan_line
- **mdm:** attribute_def, decision_right, designation_kra, employee, exchange_rate, holiday_calendar, item_attribute, item_check_param, item_checklist, leave_type, location, message_template, onboarding_item, position, salary_component, scheme, shift, statutory_rate, vendor_document, vendor_item, work_rule, work_site
- **ops:** appointment, appt_service, batch_record, beat, beat_visit, bom, bom_line, bookable_unit, booking, class_attendance, client_site, client_stock_item, collection_point, collection_round, course, course_batch, crop_cycle, cycle_entry, deployment, deployment_bill, dining_table, enrolment, event, event_bill, event_cost, formula, formula_line, franchise, franchise_report, kitchen_order, kitchen_order_line, lease, lease_bill, listing, maintenance, member, member_plan, milestone, online_order, patient, patient_visit, plot, points_ledger, project_deal, project_rate, property, provider, recipe, recipe_line, rental, rental_bill, rental_item, rental_line, service_job, service_part, ticket, ticket_note, timesheet, trip, trip_expense, vehicle, warehouse_bill, warehouse_move, weighing, wo_line, wo_output, work_order
- **purchase:** batch_recall, batch_recall_line, bill_dispute, bill_line, bill_of_entry, debit_note, debit_note_line, dispatch_notice, dispute_note, environment_reading, freight_payment, gate_entry, goods_receipt, grn_check, grn_line, ic_bill, inventory_adjustment, inventory_adjustment_line, job_work_challan, job_work_line, lab_result, lab_sample, landed_cost, landed_cost_allocation, physical_count, physical_count_line, pick_list, pick_list_line, po_amendment, po_followup, po_line, po_promise, purchase_order, purchase_request, purchase_request_line, quality_claim, quick_purchase, quick_purchase_line, rate_contract_line, return_note, return_note_line, rfq, stock_adjustment, stock_balance, stock_count, stock_count_line, stock_ledger, stock_lot, stock_transfer, stock_transfer_line, storage_exception, supplier_bill, supplier_quote, supplier_quote_line, transfer_invoice, vendor_contract, vendor_invoice, vendor_review, vendor_score
- **sales:** commission_line, commission_plan, commission_run, contract, contract_bill, contract_line, crm_activity, delivery, delivery_line, lead, package, package_line, pos_bill, pos_session, quotation, quotation_line, return_disposition, sales_order, sales_target, so_line
- **wf:** announcement, announcement_read, conversation, conversation_member, message, project, record_doc, record_version, task, task_note
