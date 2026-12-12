# DigiTrans purchase and stores: functional gaps (read-only audit, 12 Dec 2026)
Format: gap | evidence | effect on a user | size.  "V" = verified in code now; "D" = from CLAUDE.md Status as open/deferred (not re-proved in code).

## 1. Masters and units
1. PO line keeps its own conversion factor; a draft PO re-saved re-reads the factor from the master (V) | Purchase.gs:apiPoSave_ (~l.739 dtLineUnit_, ~l.787 tx.insert po_line factor from c.un.factor, old lines soft-deleted and re-inserted) | change a pack size in the item master and every draft PO silently changes base qty; no warning | small
2. GRN lines and bill lines have no unit or factor of their own (V) | Receiving.gs:apiGrnCreate_ l.290 grn_line insert has no uom/factor; Receiving.gs l.437 and Purchase.gs:~1106/1134 re-read pl.factor from the PO line | receipt cannot be in a different unit from the order; a mid-life master change mis-values old receipts/bills | medium
3. Excel import takes only two extra units (unit2, unit3) (V) | Import.gs l.36, 150, 385 | items with bag/carton/pallet chains cannot be loaded in one pass | small
4. No unit chaining (carton=12 packet, packet=10 piece) (V: only flat mdm.item_uom_conversion to base; dtItemConvs_/dtUomFactor_ Masters.gs) | user must compute the flat factor by hand | medium
5. No unit or pack size per supplier (V) | Sourcing.gs vendor_item columns are only preference, lead_time_days, min_order_qty (l.389, 421); no vendor uom/pack/price | supplier sells 25 kg bag, another 50 kg: same item cannot carry both | medium
6. Reorder quantity not rounded to a pack/MOQ (V) | Purchase.gs l.399, StockAlerts.gs l.130, StockCount.gs l.234 use dtCapToMax_ only; Production.gs l.220 only ceils whole units | suggestions like 37 pieces when the vendor sells cartons of 12 | small
7. Item master min_order_qty / vendor_item.min_order_qty never enforced (V: only stored/listed, Sourcing.gs l.328, 406; grep finds no check in Purchase.gs:apiPoSave_) | buyer can order below MOQ with no warning | small
8. Unit list lacks CASE and PKT/CTN (V) | Seed.gs l.1540 list has BOX, PAC, SET, BTL, BAG, MTR..., no CASE/PKT/CTN | users invent codes; GST UQC mapping inconsistent | small
9. Item names such as "5Ltr x 15 Nos" are not parsed into unit + pack on import (V: nothing in Import.gs) | big trading catalogues must be hand-cleaned | medium
10. No alternate or substitute item (V: grep alternate_item/substitute finds nothing) | when an item is short, no approved alternate to quote or issue | medium
11. No approved-vendor price list per item (V: price only as items.purchase_rate / last_purchase_rate, Masters.gs, Purchase.gs l.149; po.lastRates is one vendor at a time) | no standing vendor price book other than rate contracts | medium

## 2. Requests (indents)
12. No budget-by-cost-centre check on non-request orders (D, Drop 11.1 "Not in"; V partly: dtBudRun_ called from apiRequestSave_, apiPoSubmit_) | direct POs/amendments partly covered (19.86) but expense claims, freight, payroll counted not checked | small
13. No approver delegation when away (V: grep delegat finds only Copy.gs/Exit.gs; Leave.gs does not reroute approvals; only dtApprovalReminders_ Setup.gs l.381 escalates by time) | requests/POs wait for an absent approver until escalation | medium
14. Requests are not auto-converted to POs from reorder (V: stock.auto_indent hidden/off, Admin.gs l.386; Production mrp.make only for production) | store must press Check reorder levels; no auto draft PO | medium
15. Purchase requests not archived yet (D, Drop 24.3 note: "purchase requests are not archived yet") | request list grows unbounded | small

## 3. Sourcing and orders
16. No blanket / scheduled-delivery orders (V: grep blanket/schedule_line/call_off none; only rate contracts with ceiling, Sourcing.gs) | cannot place one yearly order with dated call-offs | large
17. No backorder concept; shortfall just stays "left" on the line (V: grep backorder none; Purchase.gs dtToReceive_) | no separate backorder list/reschedule per vendor except po.promise | medium
18. No vendor price history or comparison across vendors/time per item (V: no register in Registers.gs list 10.01-10.29/13.xx; only last rate) | buyer cannot see price trend or cheapest historical vendor | medium
19. No purchase price variance (PPV) report vs standard/last rate (V: grep ppv/price_variance only in bill-match code DebitNotes/Purchase; register 10.05 is bill differences vs order only) | no view of rate creep against last purchase | small
20. Direct bill to a group company reaches the buyer with no PO (D, Drop 22 Known) | buyer can only turn it down | small
21. RFQ award of a foreign-currency quote as a rate contract refused (D, Drop 19.12) | import vendors cannot get a contract from RFQ | small
22. Rate contract / PO does not round to vendor pack or MOQ (V as 6/7) | | small
23. No PO reminders/expediting dashboard by vendor beyond late list + WhatsApp chase + followup log (V partly: po.followup Sourcing.gs l.34, Purchase.gs:dtPoLate_, 19.64; no automatic e-mail reminder to vendor before due date: grep finds no nightly job sending vendor reminders except vendor_portal job) | buyers chase by hand | medium
24. TDS payment codes and deposit codes not entered (D, "still to write" 10.6, 19.8x) | challan data incomplete | small
25. No Incoterm/import PO terms beyond currency and bill of entry (V: grep incoterm none) | import POs lack freight terms fields | small

## 4. Receiving and quality
26. Receiving has no unit switch (receive in cartons when ordered in kg) (V: grn_line has no uom, Receiving.gs l.290; qty entered against PO line unit) | storekeeper converts by hand | medium
27. Challan count only stored; no challan-vs-counted difference check or flag (V: Receiving.gs l.292 saves challan_qty, grep shows no comparison/notice) | short deliveries against challan are not highlighted/claimed automatically | small
28. Lab sample quantity is text and not taken out of stock (V: item.lab_sample_qty is free text, Receiving.gs l.513 sample_qty; no Stock.move in Receiving.gs) | stock overstated by every sample | small
29. No GRN cancel or reverse (V: no grn.cancel / reverse action; actions only grn.pending, grn.create Purchase.gs l.32-33; correction only via return note/debit note) | wrong receipt (wrong item/qty) cannot be undone cleanly | medium
30. No receiving of goods with no PO beyond gate hold (V: Receiving.gs:gate.log holds arrival "without a valid open order"; release is to an order or turn away; no direct GRN) | emergency walk-in goods need an order made first | medium
31. No replacement-tracking of rejected goods other than "rejected stays due on the order" and dispute resolution "replacement" label (V: Receiving.gs l.728 resolution value only; no replacement expected-date or follow-up) | rejection replacement not chased or aged | small
32. Over-receipt tolerance is per item only (V: Receiving.gs l.262) no per-vendor/per-PO; qty_tolerance_pct is an item field | small
33. No advance shipping notice from vendor beyond portal dispatch notice (V: VendorPortal.gs dispatch exists, no ASN lines/batches) | no batch/expiry pre-advice | small
34. No gate pass / outward returnable (V: grep gate_pass none; job work challan only) | returnable tools/material not tracked | medium

## 5. Stores
35. No reservation by batch (D, Drop 9.2) ; landed cost shared over every batch held rather than the batch received (D, 9.2, partly fixed by 19.84 dtHeldOf_) | small
36. No second independent count of every line (D, 9.4); no stock held for a pick list while picked / wave picking (D, 9.5) | medium
37. No charts by store or branch on stores dashboard (D, 9.6) | small
38. A stored line of value 0 moves stock with no journal (D, Drop 23 known) | small
39. Consignment/vendor-owned stock not handled (V: grep consignment only Freight.gs word) | medium
40. Item-wise stock valuation is average cost only; no FIFO/standard cost option (V: Stock._move in Ledger.gs uses average; no costing method setting found) | some auditors want FIFO | large
41. No min-max/ABC-driven auto reorder levels (V: ABC computed Counts.gs but reorder_level entered by hand) | small

## 6. Bills and payments
42. Debit/credit notes exist; but no vendor credit-note ingestion (vendor's own credit note as document) (V: DebitNotes.gs is our debit note; vendor portal inbox vinv is invoices only) | small
43. Bank file only generic/ per-bank layout set by hand (D, 19.70) ; no direct bank integration | medium
44. No payment run scheduling/approval batches by due date with cash forecast (V: payments.queue/open, 19.66 soon list; no cash-forecast view of payables vs bank) | medium
45. Rate difference accepted goes to price differences, simplification partly fixed 19.84 (D) | small
46. TDS lower-deduction handled; no 194Q auto threshold alert in bill screen beyond tds.preview (V: Tds.gs) | small
47. Input credit month follows accounting date (D, Drop 23 known) | small
48. 0% GST code valid from 1 Apr 2026, GST-free typed line on older bill finds no rate (D, Drop 23) | small
49. Reverse charge only via HSN flag or tick; no RCM self-invoice/payment voucher document (V: 19.81 supplier_bill.reverse_charge, no separate self invoice) | medium

## 7. Vendors
50. Vendor GST number status not checked automatically (D, 19.8x "Not done": portal needs captcha/GSP) | wrong/cancelled GSTIN accepted until Accounts looks | medium
51. Vendor match for registered vendors uses main phone and GSTIN only (D, Drop 23) | small
52. Vendor portal: no catalogue/price upload, no PO change request by vendor (V: VendorPortal.gs actions only rfq, quote, po, ack, promise, invoice, dispatch, statement) | medium
53. No vendor onboarding questionnaire/audit scoring beyond documents + monthly score (V: Scoring.gs, Sourcing.gs VENDOR_STEPS_) | small
54. No vendor-wise outstanding advance ageing register (V: Registers 11.03 advances exists; no ageing) | small

## 8. Reports
55. No monthly purchase trend / item-wise purchase analysis by vendor (V: registers 10.09 category spend, 10.10 vendor spend only; no item-wise or month-wise comparison) | medium
56. No open-PO value commitment by month/vendor (V: bud commitments dtBudCommitted_ only for budgets) | small
57. No on-time delivery by PO line report separate from vendor score (V: score KPIs Scoring.gs only monthly) | small
58. No GRN-to-bill ageing by vendor beyond 10.04 pending match (V) | small
59. Savings tracking (quoted vs awarded vs last price) absent (V: rfq.award logs reason only, Sourcing.gs) | small
60. Excel export per register only; no scheduled e-mail of purchase reports to management (V: only stores daily e-mail dtStoresMail_) | small
