# Drop 17.1 — Documents as PDF files

Decided 26 Nov 2026 (Leejoe: "consider creating pdf output documents for all required external communication like sales orders, RFQs, invoices, etc.").

## Why
Every document that leaves the company (to a customer, a vendor, a job worker, a transporter or another branch) should go out as a proper PDF on the company's letterhead, the same every time, e-mailed from DigiTrans or shared from the phone, with a record of what was sent to whom. Until now only the quotation, payslip, offer, exit letters and tax statement were PDF files; the rest were browser print pages.

## The documents (17)
| Kind | From | To | Title |
| --- | --- | --- | --- |
| quotation | sales.quotation | customer / lead | Quotation |
| sales_order | sales.sales_order | customer | Order confirmation, or Proforma invoice (choice in the pop-up) |
| delivery_challan | sales.delivery | customer | Delivery challan |
| tax_invoice | sales.invoice | customer | Tax invoice / Export invoice / Bill of supply; copy labels |
| credit_note | sales.credit_note | customer | Credit note |
| receipt | fin.receipt | customer | Receipt, or Receipt voucher for a GST advance |
| refund_voucher | fin.refund_voucher | customer | Refund voucher |
| statement | mdm.party (+ from, to, side) | customer / vendor | Statement of account |
| purchase_order | purchase.purchase_order | vendor | Purchase order, with standard terms |
| rfq | purchase.rfq (+ vendor) | each invited vendor | Request for quotation |
| return_note | purchase.return_note | vendor | Return note |
| debit_note | purchase.debit_note | vendor | Debit note |
| payment_advice | fin.payment | vendor | Payment advice (what was paid against which bills, TDS) |
| job_work_challan | purchase.job_work_challan | job worker | Job work challan (rule 55) |
| transfer_challan | purchase.stock_transfer | other branch | Delivery challan for a stock transfer |
| service_job | ops.service_job | customer | Job card with estimate, work done and parts |

## How
- One engine, `src/Documents.gs`. Each kind has a builder that reads the document through the same server answer its screen uses (so the same right applies), and turns it into one common model: title, number, date, from (letterhead), to, ship to, details, lines with columns, tax table, totals, amount in words, notes, bank details, signature, footer.
- One renderer draws the model as A4 HTML in the company's colour with its logo, and Apps Script turns it into a PDF (`getAs('application/pdf')`), as the quotation and payslip already do.
- `pdf.get` gives the file to download, share or print; `pdf.send` e-mails it to addresses picked from the party's e-mails (main first, the contact person too) or typed, with a short message, keeps a copy in Drive (documents › sent › YYYY-MM) and a row in `wf.outgoing_document`; `pdf.mark` records that it was given by WhatsApp, by hand or printed; `pdf.history` lists what went out.
- The quotation's own send and the PO dispatch keep working; their PDF comes from the new engine, and an e-mailed PO is recorded as dispatched.
- E-mail stops when 20 of the day's e-mails are left, as elsewhere.

## Settings (Settings › Documents, seed step 56)
- `pdf.footer` (blank): a line printed at the foot of every document.
- `pdf.show_bank` (yes): the company's bank for receipts on orders, proforma and tax invoices.
- `pdf.invoice_copies` (original): `original` = one page marked Original for recipient; `three` = original, duplicate for transporter and triplicate for supplier in one file (goods).
- `pdf.terms_sales` and `pdf.terms_purchase` (blank): standard terms printed on orders, proforma, invoices and purchase orders.

## Rights
Seeing a PDF needs the right to see the document. Sending or marking needs, in addition, `wf.outgoing_document.create` (everyone but the auditor and plain employees). `wf.outgoing_document.view` shows the history.

## Screens
- A PDF button beside Print on each document's screen opens one pop-up: Download, Share (the phone's share sheet with the file, else download), Open to print, E-mail (addresses ticked, message, Send), Given by WhatsApp / by hand, and what was sent before.
- After a receipt or a vendor payment is recorded, the pop-up opens for its receipt or payment advice.
- New tile **Send documents**: recent documents of every kind the person may see, with search, each opening the pop-up.

## Not in 17.1
Digital signatures (DSC) on PDFs; letterhead designer; documents in Hindi or Malayalam (they stay in English, as the law and the parties expect); WhatsApp sending through an API; e-mail from the company's own domain.
