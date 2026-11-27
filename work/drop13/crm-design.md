# Drop 13.1: customer quotations (C3) and leads (CRM, C9)

Started 26 Nov 2026 on "start the CRM and quotations build". These are the choices made; Amplify Consulting can change any of them.

## Why
CRM (C9) is on by default in all 50 business profiles and has no screens; orders name a quotation that cannot be made.

## Approaches looked at
1. Separate contacts, accounts, opportunities (as large CRMs do): rejected, too many records for a small staff.
2. A lead is a party marked prospect: rejected, a party needs an address, a legal form and documents before it can be saved.
3. **Chosen:** one record, the lead, from the first enquiry to won or lost. It becomes a customer only when it buys. A quotation is for a lead or a customer.

## Leads (module C9)
- Name, contact, phone (international form) or e-mail, state, source, what they want, worth, owner. Stages: new, contacted, qualified, quoted, won, lost (reason needed).
- Same phone or e-mail as an open lead or a party: shown first, saved only on a yes.
- Follow-ups: planned (kind, day, what) and done (what happened). Recording one that is done moves a new lead to contacted. One pop-up records the outcome and plans the next.
- Who sees what: own leads, unowned ones and those they entered. `sales.lead.view_all` (Sales manager, owner, GM) sees and gives out all.
- Stages move by themselves: quotation sent = quoted; order made = won.
- A lead becomes a customer by adding the party (form filled from the lead) or picking an existing one.
- Customer history: leads, quotations, orders, bills, dues, follow-ups in one screen; each part only for those with its right.
- Report for a period: leads by source and by person, won %, worth won, why lost.

## Quotations (module C3, works without C9)
- Priced by the order's engine (price list, discount, tax included, MRP, GST by place of supply). In rupees. A lead needs a state.
- A discount above the user's limit, or below the lowest price, is approved before the quotation can be sent (same type `sales_discount`, same tiers). Changing it voids the approval.
- Valid until a day (`quote.valid_days` 15). Sent by e-mail with the PDF, WhatsApp or print. Expired nightly.
- Revise: a new revision, same number; the old one is kept as revised.
- Make the order: a draft order with the same lines and amounts. If the quotation was approved and the order gives no lower price and no smaller quantity, the discount is not approved again. A credit check still runs. Cancelling the order opens the quotation again.
- Lost with a reason.

## Not in 13.1
Quotations in another currency; optional or alternative items; a lead form on a website; leads from Excel; campaigns (X4); calls made or logged by themselves; e-mail replies read back; order won in parts.
