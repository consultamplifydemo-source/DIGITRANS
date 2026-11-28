# Drop 17.11 — e-invoices for transfer invoices (short design)

Status: draft for approval, 28 Nov 2026.

## Why
Goods sent to a branch with another GSTIN are a taxable supply. Since Drop 17.7 they get a tax invoice (`purchase.transfer_invoice`, series TI). A company above the e-invoice limit must register that invoice on the e-invoice portal like any B2B bill, and today the e-invoice screen lists only sales bills and credit notes. Without an IRN, the receiving branch's input credit and the sender's GSTR-1 entry are open to challenge.

## What it does
- **Listed with the bills:** GST returns › E-invoice and e-way bill lists the month's issued transfer invoices of the sending GSTIN beside the sales bills and credit notes, marked *Transfer*. They need an e-invoice whenever the company has `gst.einvoice` = yes, because the receiver is always registered.
- **The JSON:** the same `dtEinvOne_` builds it:
  - document type INV, supply type B2B, the TI number and date;
  - seller: the sending branch;
  - buyer: the receiving branch, with its GSTIN, address and PIN, and the legal name of the company (it is the same company);
  - items from the invoice's lines: HSN, quantity, unit, value, rate, IGST or CGST + SGST;
  - totals as on the invoice.

  Missing pieces are named in the same way as for bills, for example the receiving branch's PIN.
- **Bringing the IRN back:** entering it by hand (`einv.save`) or reading the portal's answer file (`einv.bring`) works for transfer invoices too, matched by document type and number.
- **On paper:** the transfer screen and the printed delivery challan show the IRN, the acknowledgement and the QR text when there is one.
- **A cancelled transfer whose invoice has an IRN:** the screen says to cancel the IRN on the portal within 24 hours. Nothing is sent from here, as for bills.

## Not changing
- The e-way bill for transfers stays as it is on the transfer (Drop 9.1).
- GSTR-1 already reports transfer invoices under B2B.
- No API to the portal: files in, files out, as for bills.

## Approaches
- **Picked:** add the transfer invoice as a third document kind in `dtEinvDocs_` and `dtEinvOne_`, so the e-invoice screen, the file, the bring-back and the checks all stay in one place.
- **Rejected:** a separate e-invoice button on the transfer screen. That would be a second place to file, and Accounts files e-invoices by month from GST returns.

## Dictionary
dd-1.78:
- `purchase.transfer_invoice` gains `irn`, `ack_no`, `ack_date` and `signed_qr`, as on `sales.invoice`.
- A caption for *Transfer*.

## Tests
- A new `tests/sim/drop1711.js`:
  - a transfer to a branch with another GSTIN, with e-invoicing on, appears in the list;
  - its JSON fields: the buyer is the receiving branch, B2B, IGST between states, and the items and totals match the invoice;
  - a missing receiving-branch PIN is named;
  - the IRN is saved by hand and by the answer file;
  - the IRN shows on the transfer;
  - with e-invoicing off, it is listed but not needed.
- `drop105` (e-invoice) and `drop177` (transfer invoices) keep passing.
- A phone check in Malayalam of the list.
- Help topic *gst_returns* gains a what-if in three languages.
