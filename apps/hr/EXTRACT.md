# HR app (hr): extract from dd-3.04

For review. Source: the DigiTrans dictionary dd-3.04 (362 tables). Every table and column name is exactly as in dd-3.04. Nothing is renamed and nothing new is added. Written by `tools/apps/draw_extract.py` from `source/tables.txt` and `source/app.json`.

**In the extract:** 102 tables and 2105 columns. **Columns dropped from kept tables:** 25. **Tables left out:** 260.

Modules: CORE, C1, C2, C5, C7, C8, C12, PRF, TRN, WFP, FBK.

## How the tables were chosen
1. **HR modules:** every table of C7 (people, attendance, leave, recruitment, exits), C8 (payroll, statutory), PRF (reviews and awards), TRN (training), WFP (workforce plan) and FBK (feedback and surveys).
2. **People (CORE):** employees, designations, positions, work sites, departments, branches, the company, its profile and group entities, number series, reason codes, countries and GST states (employee addresses and professional tax by state).
3. **Platform:** CORE and C12 (users, roles, rights, per-person modules and rights, sessions, settings, approvals with steps and delegations, notices, alert rules, the edit log and its heartbeat, imports, archive, files, the cfg tabs).
4. **Employee documents:** `hr.document` (module C11, kept only through `keep_columns` and the rights `hr.document.view/create/edit` through `keep_perms`; call 7). C11's own documents and records (`wf.record_doc`, `wf.record_version`) are left out.
5. **Expense claims and staff provisions (C1):** `fin.expense_claim(_line)` (call 2: every claim names an employee and is repaid with salary or by bank) and `fin.provision_run` (call 4: gratuity and leave encashment). The provisions' rights in dd-3.04 are `fin.stock_nrv.view/create/post`, kept through `keep_perms`; the table `fin.stock_nrv` is not kept.
6. **Books underneath (C1, C2, C5; call 1):** only what payroll, claims, provisions and transfers post to or read: journal entries and lines, ledger groups and ledgers, fiscal years, period locks (checked before a posting) and bank accounts (wages, the bank file, pay dues). No tax lines, open items, cost centres, vouchers, receipts, payments, GST or TDS returns, budgets, assets, loans or investments: the other C1, C2 and C5 tables are in `exclude`.
7. **Left out:** parties and items (call 9), announcements and messages (X8), tasks (X5), stock, sales, purchase and every operations table. Columns pointing to them are dropped (below): `party_id` on employees, journal lines, bank accounts and group entities, `cost_centre_id` on positions and journal lines, `asset_id` on journal lines, `voucher_id` on awards (call 5: awards are paid with salary only).
8. **Rights with no table kept, through `extra_perms`:** `cfg.import.run` (Excel import), `hr.statutory.export` (statutory returns), `mdm.group.view` (group companies). They are every right the kept code checks that no kept table carries (`hr.js` checks each right the code names is in the dictionary).
9. **No `grant`:** every right and role cell is as in dd-3.04 (call 3).
   **Captions kept through `text_keep`:** the groups `acc`, `fa`, `ic` and `pe` are dropped, but the captions the kept screens name stay: the Bank and cash accounts card on Salary set-up (`acc.*`, call 11; no bank file layout and no Printed on bills box here), the staff provisions on Payroll › Staff provisions (`pe.*`, `fa.post`, `fa.else_posts`; call 4) and Company in this DigiTrans on the group entity form (`ic.company_here`).
10. **Named by the kept code:** tables the files that stay (Task 3) read or write; `calls.js` checks that every table the kept code names is in this dictionary, or that its use is guarded by `Store.leftOut` or `Config.has`.

## How columns were dropped from kept tables
A column is dropped when it points to a table that is not in the app, or when it belongs to a module the app does not have. Columns marked * are required in dd-3.04 and become optional by being absent.

| Table | Column dropped | Why |
| --- | --- | --- |
| mdm.company | inventory_method * | module X1 |
| mdm.company | valuation_scope * | module X1 |
| mdm.company | credit_grace_days * | module X10 |
| mdm.company | pos_cash_tolerance | module POS |
| mdm.company | budget_tolerance_pct | module X7 |
| mdm.company | overspend_approver | module X7 |
| mdm.company | quotes_required_above | module C4 |
| mdm.company | rate_tolerance_pct | module C4 |
| mdm.company | rate_tolerance_amount | module C4 |
| mdm.company | vendor_rating_threshold | module X9 |
| mdm.position | cost_centre_id | points to mdm.cost_centre (not in the app) |
| mdm.employee | party_id | points to mdm.party (not in the app) |
| mdm.bank_account | bank_party_id | points to mdm.party (not in the app) |
| fin.journal_line | party_id | points to mdm.party (not in the app) |
| fin.journal_line | cost_centre_id | points to mdm.cost_centre (not in the app) |
| fin.journal_line | campaign_id | module X4 |
| fin.journal_line | project_id | module X5 |
| fin.journal_line | asset_id | points to mdm.asset (not in the app) |
| fin.journal_line | loan_id | module LOAN |
| fin.journal_line | currency_code | module EXIM |
| fin.journal_line | fx_amount | module EXIM |
| fin.journal_line | fx_rate | module EXIM |
| wf.approval_request | decision_right_ids | points to mdm.decision_right (not in the app) |
| mdm.group_entity | party_id | points to mdm.party (not in the app) |
| hr.award | voucher_id | points to fin.voucher (not in the app) |

## Tables in the extract

| Table | What it holds | Module | Columns kept |
| --- | --- | --- | --- |
| mdm.company | Company | CORE | 31 |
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
| mdm.designation | Designation | CORE | 25 |
| mdm.position | Position | CORE | 20 |
| mdm.work_site | Work site | CORE | 25 |
| mdm.employee | Employee | CORE | 70 |
| mdm.country | Country | CORE | 15 |
| mdm.gst_state | GST state | C2 | 11 |
| mdm.ledger_group | Ledger group | C1 | 14 |
| mdm.ledger | Ledger | C1 | 18 |
| mdm.bank_account | Bank and cash account | C5 | 26 |
| fin.journal_entry | Journal entry | C1 | 23 |
| fin.journal_line | Journal line | C1 | 17 |
| fin.period_lock | Period lock | C1 | 15 |
| wf.approval_request | Approval request | CORE | 27 |
| wf.approval_step | Approval step | CORE | 22 |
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
| hr.position_history | Employee move | C7 | 20 |
| hr.document | Employee document | C11 | 22 |
| hr.nominee | Nominee | C7 | 18 |
| hr.asset_issue | Asset with an employee | C7 | 24 |
| hr.profile_change | Profile change request | C7 | 18 |
| mdm.work_rule | Work rule | C7 | 33 |
| mdm.shift | Shift | C7 | 17 |
| mdm.holiday_calendar | Holiday | C7 | 16 |
| hr.roster | Roster month | C7 | 12 |
| hr.attendance_request | Attendance request | C7 | 35 |
| hr.attendance | Attendance | C7 | 42 |
| mdm.leave_type | Leave type | C7 | 33 |
| hr.leave_request | Leave request | C7 | 35 |
| hr.leave_ledger | Leave ledger | C7 | 19 |
| cfg.session | Sessions | C12 | 17 |
| cfg.tx_log | Transaction log | CORE | 14 |
| cfg.job_state | Job state | CORE | 12 |
| mdm.group_entity | Group entity | CORE | 23 |
| cfg.import_batch | Import log | CORE | 18 |
| mdm.salary_component | Salary component | C8 | 17 |
| mdm.statutory_rate | Statutory rate | C8 | 21 |
| hr.salary_structure | Salary | C8 | 26 |
| hr.overtime_record | Overtime | C8 | 20 |
| hr.employee_account | Loan or advance | C8 | 28 |
| fin.provision_run | Provision worked out | C1 | 21 |
| fin.expense_claim | Expense claim | C1 | 30 |
| fin.expense_claim_line | Expense claim line | C1 | 21 |
| hr.recovery_instalment | Instalment | C8 | 18 |
| hr.facility_subscription | Canteen or facility | C8 | 18 |
| hr.tax_declaration | Tax declaration | C8 | 21 |
| hr.payroll_run | Payroll run | C8 | 34 |
| hr.payslip | Payslip | C8 | 16 |
| mdm.designation_kra | Key result area of a designation | C7 | 16 |
| hr.review_cycle | Review cycle | PRF | 22 |
| hr.review | Performance review | PRF | 35 |
| hr.review_line | Review line | PRF | 19 |
| hr.training_program | Training programme | TRN | 19 |
| hr.training_session | Training session | TRN | 20 |
| hr.training_attendee | Training attendee | TRN | 18 |
| hr.workforce_plan | Workforce plan | WFP | 18 |
| hr.workforce_plan_line | Workforce plan line | WFP | 16 |
| hr.feedback | Staff feedback | FBK | 20 |
| hr.survey | Staff survey | FBK | 18 |
| hr.survey_answer | Survey answer | FBK | 13 |
| hr.award_campaign | Award campaign | PRF | 21 |
| hr.award | Award | PRF | 24 |
| hr.requisition | Requisition | C7 | 27 |
| hr.candidate | Candidate | C7 | 38 |
| hr.candidate_stage_log | Candidate stage | C7 | 20 |
| hr.external_interviewer | Outside interviewer | C7 | 19 |
| hr.interview | Interview scorecard | C7 | 19 |
| hr.offer | Offer | C7 | 34 |
| mdm.onboarding_item | Onboarding item | C7 | 15 |
| hr.onboarding_task | Onboarding task | C7 | 20 |
| mdm.message_template | Message template | C7 | 14 |
| hr.candidate_message | Message prepared | C7 | 15 |
| hr.separation | Separation | C7 | 45 |
| hr.exit_clearance | Exit clearance | C7 | 21 |
| hr.statutory_filing | Statutory filing | C8 | 16 |

## Added: app captions, key group `app.`
The one exception to "nothing new is added": app captions, key group `app.` (43 rows in `source/captions.json`, English, Hindi and Malayalam), which `subset.py` adds to `ui_text`. It refuses any other key and any key the full dictionary already has.

| Key | English |
| --- | --- |
| app.work_rule | Work rule |
| app.last_day_asked | Last day asked for |
| app.joined | Joined |
| app.outside_interviewer | Outside interviewer |
| app.requisition | Requisition |
| app.scorecards | Scorecards |
| app.messages | Messages |
| app.reports | Reports |
| app.reports_people | People |
| app.reports_time | Time |
| app.reports_checks | Checks |
| app.joiners | Joiners |
| app.leavers | Leavers |
| app.leave_year | Leave year |
| app.leave_type | Kind of leave |
| app.reports_pay | Pay |
| app.reports_hiring | Hiring |
| app.run_kind | Kind of run |
| app.rec_funnel | Reached the stage |
| app.rec_closed | Closed |
| app.name_on_bills | Name on bills |
| app.cin_reg | CIN / LLPIN / firm registration |
| app.cin | CIN / LLPIN |
| app.district | District |
| app.idle_minutes | Sign out after (minutes idle) |
| app.contrast_white | White text on the main colour, contrast |
| app.contrast_dark | Dark text on the main colour, contrast |
| app.contrast_hard | hard to read; pick a darker or lighter colour |
| app.mod_readonly | These stay read-only until the module is switched back on: |
| app.reset_pin | New one-time PIN |
| app.reset_pin_q | Give this user a new one-time PIN? |
| app.pin_for | One-time PIN for |
| app.pin_private | Give it to them privately. |
| app.pin_change | They must change it at first sign-in. |
| app.no_logo_colours | No strong colours found in the logo |
| app.png_jpg | Use a PNG or JPG picture |
| app.soon | This screen arrives in the next code drop. |
| app.features | features |
| app.mod_platform | Platform |
| app.mod_system | Systems |
| app.mod_profile | Industry modules |
| app.needs | Needs |
| app.give_own | You can only give what you can do yourself |

## Tables left out (260)
These stay in the full DigiTrans system. Reading one gives no rows; writing one fails (`left_out`).

- **fin:** allocation, asset_check, asset_check_line, asset_source, asset_txn, audit_engagement, audit_note, audit_query, audit_reply, balance_confirmation, bank_line, bank_match, bank_recon, bank_statement, borrowing, borrowing_due, borrowing_txn, budget, budget_exception, budget_line, budget_transfer, consol_adjustment, consol_entity, depreciation_line, depreciation_run, gst2b_line, gst_amendment, gst_challan, gst_return, ic_note, ic_settlement, investment, investment_txn, it_block_year, itc_reversal, journal_tax_line, open_item, payment, pdc, prior_balance, receipt, recurring_voucher, refund_voucher, stock_nrv, stock_nrv_line, tds_certificate, tds_challan, tds_credit, tds_deposit, tds_return, vendor_refund, voucher, voucher_line
- **mdm:** asset, asset_class, attribute_def, business_category, cost_centre, credit_group, customer, decision_right, exchange_rate, hsn_sac, it_block, item, item_attribute, item_category, item_check_param, item_checklist, item_uom_conversion, licence, licence_event, location, party, party_address, party_bank_account, party_contact, party_contact_point, party_doc_exception, party_document, party_verification, payment_term, price_list, price_list_item, scheme, tax_code, uom, vendor, vendor_document, vendor_item
- **ops:** appointment, appt_service, batch_record, beat, beat_visit, bom, bom_line, bookable_unit, booking, class_attendance, client_site, client_stock_item, collection_note, collection_point, collection_round, course, course_batch, crop_cycle, cycle_entry, deployment, deployment_bill, dining_table, donation, enrolment, event, event_bill, event_cost, formula, formula_line, franchise, franchise_report, fund, kitchen_order, kitchen_order_line, lease, lease_bill, listing, maintenance, member, member_plan, milestone, mkp_settlement, online_order, patient, patient_visit, plot, points_ledger, policy, project_deal, project_rate, property, provider, recipe, recipe_line, rental, rental_bill, rental_item, rental_line, service_job, service_part, ticket, ticket_note, timesheet, trip, trip_expense, vehicle, warehouse_bill, warehouse_move, weighing, wo_line, wo_output, work_order
- **purchase:** batch_recall, batch_recall_line, bill_dispute, bill_line, bill_of_entry, debit_note, debit_note_line, dispatch_notice, dispute_note, environment_reading, freight_payment, gate_entry, goods_receipt, grn_check, grn_line, ic_bill, inventory_adjustment, inventory_adjustment_line, job_work_challan, job_work_line, lab_result, lab_sample, landed_cost, landed_cost_allocation, physical_count, physical_count_line, pick_list, pick_list_line, po_amendment, po_followup, po_line, po_promise, purchase_order, purchase_request, purchase_request_line, quality_claim, quick_purchase, quick_purchase_line, rate_contract_line, return_note, return_note_line, rfq, stock_adjustment, stock_balance, stock_count, stock_count_line, stock_ledger, stock_lot, stock_transfer, stock_transfer_line, storage_exception, supplier_bill, supplier_quote, supplier_quote_line, transfer_invoice, vendor_contract, vendor_invoice, vendor_review, vendor_score
- **rpt:** monthly_fact, saved_view
- **sales:** commission_line, commission_plan, commission_run, contract, contract_bill, contract_line, credit_note, credit_note_line, crm_activity, delivery, delivery_line, invoice, invoice_line, lead, package, package_line, pos_bill, pos_session, quotation, quotation_line, return_disposition, sales_order, sales_target, so_line
- **wf:** announcement, announcement_read, check_record, check_record_line, conversation, conversation_member, message, outgoing_document, project, record_doc, record_version, task, task_note
