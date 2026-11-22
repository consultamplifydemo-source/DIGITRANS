# Drop 8.6 — Group companies (design for approval)

Status: approved 21 Nov 2026 (decisions below). 8.6.1 pushed and deployed on 21 Nov 2026 (deployment @28). 8.6.2 pushed and deployed on 22 Nov 2026 (deployment @29). 8.6.3 pushed and deployed on 22 Nov 2026 (deployment @30). 8.6.4 pushed and deployed on 22 Nov 2026 (deployment @31).

## Where we are
- Each install serves one company. `company_id` is already on 145 of the 168 tables. Shared without it: users, roles,
  permissions, departments, units, countries, GST states and HSN/SAC.
- Of the reads, 164 filter by `user.companyId` and the rest do not. `Auth.context` takes the first company.
- The Group companies page (`mdm.group_entity`) records the relation, PAN, share held, the party the entity trades as,
  and a link to its own install (`deployment_url`). The related-party register (12.02) reads it.
- HR refuses "Move to a group company" (Hr.gs: "an exit here and a joining there").

## The decision that shapes everything
**Group companies live in one install, as separate companies in the same files**, told apart by `company_id`.
Then staff moves, trading between them and group reports become reads and writes inside one system, under one lock and
one edit log, instead of messages between separate installs. A group company that keeps its own install stays as today
(a group entity with a link, related-party register only).

Cost: every tab holds every company's rows, so calls read more. For SME groups (2–5 companies) this stays within the
quota rules. A group too big for one install keeps separate installs.

## Four stages (each its own drop, tested and pushed separately)

### 8.6.1 Several companies in one install (foundation)
- **Company in scope per call.** `Store` filters every table that has `company_id` to the company in scope, set by
  `api()` from the session. Code that already filters keeps working, and code that forgot is made safe in one place.
  `Store.acrossCompanies(fn)` lifts the filter for group screens, nightly jobs and reports. Inserts stamp the company in
  scope (already done through `user.companyId`).
- **Who works where.** New table `mdm.user_company` (user, company, default, valid from/to). Roles are already per
  company (`mdm.user_role.company_id`), so a person can be a Sales manager in A and see nothing in B.
- **Switching company.** The header shows the company. People with more than one get a switch (icon + name) and the
  session keeps the company chosen. The home tiles, rights and modules are those of that company.
- **Adding a company.** Super admin › Group companies › "Add as a company here": makes `mdm.company`, its year, number
  series, chart of accounts, settings, branches and locations from the seed (the seed steps run per company). Module
  switches are per company and set by DigiTrans as now. A group entity gets `company_ref_id` → that company.
- **Per company already:** books, GST, number series, settings, module switches, logo and colours. **Shared:** users,
  roles and rights, departments, units, countries, HSN/SAC and the GST rate book.
- **Nightly jobs** run once per company.
- **Integrity check** per company.

### 8.6.2 Staff moves between group companies
- A new kind of move, **Transfer to a group company** (in place of the refusal): the employee exits A with kind
  `transferred` and joins B as a new employment. The records are separate because PF, ESI and PT are per employer.
- **Carried over by choice** (a transfer letter with the terms):
  - continuous service for gratuity (B takes over the liability, and A's provision moves as an inter-company balance);
  - leave balances (carried or encashed in A);
  - the loan balance (moves to B or is recovered in A's settlement);
  - the employee's sign-in and documents (same person, same user).
- Settlement in A skips the gratuity and leave that are carried over. The employee code in B follows B's pattern, and
  the person keeps one user.

### 8.6.3 Trading between group companies
- A party linked to a group company that is in this install is an **inter-company party**.
- A bill from A to B makes a **draft supplier bill in B** (and its goods receipt waits for B's store). A purchase order
  from B to A shows in A as an inter-company order. Each side still approves and posts in its own books.
- **Inter-company balances** screen: A's receivable from B against B's payable to A, with differences listed (goods in
  transit, bills not yet entered).
- Related-party register 12.02 also covers these. Pricing at arm's length is noted, not enforced.

### 8.6.4 Group reports
- A group view for the owner and GM (right `mdm.group.view`): sales, purchases, stock value, receivables and payables,
  headcount and payroll cost, per company and in total, with inter-company sales and balances taken out of the total.
- It reads across companies (`Store.acrossCompanies`) and opens each company's own screens.

## As built: 8.6.1 (dd-1.27)
- **Who works where is the roles.** No `mdm.user_company` table: a person may work in the companies where they hold a current
  role (`mdm.user_role.company_id`); a role with no company counts for all (the DigiTrans account). One fact, one place.
- The session keeps the company in `cfg.session.in_company_id` (not `company_id`, which would put sessions under the
  company filter and stop "end every session" from reaching the other company's).
- Kept for the whole group although they carry company_id: GST rates (`mdm.tax_code`, because the shared HSN rate book
  points to them) and kinds of business. Access-screen overrides and job roles switched off also apply in every company.
- A new company copies its set-up from the company it is added from; later upgrades top up the other companies.
- Nightly steps run per company; recovery, the GST rate book and the backup once; the edit-log chain is one for the group.

## Dictionary changes (dd-1.27 onwards)
- `mdm.user_company` (new). `mdm.group_entity.company_ref_id`. `cfg.session.company_id`.
- Rights: `mdm.company.create` (DigiTrans and Super admin), `mdm.group.view`.
- 8.6.2: separation kind `transferred` with carry-over columns.
- 8.6.3 (as built): `purchase.ic_bill`, `fin.ic_settlement`, `sales.sales_order.ic_po_id`; right names from the tables.

## Decisions (21 Nov 2026)
1. A company added to this install gets its **own Drive folder** for documents (documents › <company code> › …); the
   first company keeps the folders it has.
2. On a transfer, B **takes over continuous service** for gratuity by default (HR may untick it on the transfer letter);
   A's provision moves to B as an inter-company balance.
3. An inter-company bill in B **always waits for B's Accounts** to post it, even when it matches.

## As built: 8.6.2 (dd-1.28)
- **A transfer is a separation** of kind `transfer` in the company the person leaves (A), raised by HR with the company they join (B) and
  what moves: service for gratuity (on by default, decision 2), leave balances, loans and recoveries. No notice to serve; approved as any
  separation. On the last day only A's roles end: the sign-in carries on.
- **B completes the joining** from a form filled from A's record (identity, bank and statutory numbers copied, PAN and bank still checked);
  the new record keeps `previous_employee_id` and `service_from`. The same user now points to B's record and gets B's roles.
- **Money moves when A posts its settlement.** A pays the salary to the last day and only what does not move, and books the gratuity
  earned in A as owed to B and the loans still owed as due from B. B takes over (at the joining, a button, or nightly once A has posted):
  leave days, new loan accounts with instalments, and its half of the books. B's later settlement pays the taken-over gratuity from that
  provision first. Settling the inter-company balance itself is 8.6.3.
- Ledgers 1470 Due from group companies, 2450 Due to group companies, 2460 Gratuity payable (taken over).

## As built: 8.6.3 (dd-1.29)
- **Linking.** Each side links the other on Group companies: the company in this DigiTrans and the party it trades as (a customer
  for what it sells it, a vendor for what it buys from it). One link per company. Without both links nothing crosses.
- **Their order, our sales order.** An approved purchase order of B to A shows on A's Orders under Orders from group companies.
  Make the sales order: A's items with the same barcode, name or code (each company keeps its own items), the quantities in A's
  stock unit, B's rates before tax. The order keeps `ic_po_id` and shows an arm's length note; confirmation, credit and discount
  rules work as for any customer. One sales order per group order.
- **Our bill, their bill.** Posting A's bill writes a bill from a group company (`purchase.ic_bill`) in B's books, against B's
  order when the sales order came from it. It always waits for B's Accounts (decision 3): Post this bill is refused until B's store
  has accepted the goods, then runs the usual three-way match (posted, or on hold for a rate or GST difference). B may turn it down
  with a reason; A is told and corrects it with a credit note. A's bill shows where it stands.
- **Group balances.** Per group company: what each side's open items say is owed, the difference, and what explains it (a bill
  not yet posted on the other side, TDS deducted); the rest was entered on one side only. Staff transfers: the gratuity and
  advances carried, less settlements; each side records its own (paid / received, bank only, no more than owed).
- Not mirrored: payments, receipts, credit and debit notes, returns. Each side enters its own; the screen shows what is one-sided.
  (Credit and debit notes and returns are mirrored from 8.6.5.)

## As built: 8.6.4 (dd-1.30)
- **Group report** (tile for holders of `mdm.group.view`: owner and General Manager, only when this DigiTrans keeps more than one
  company). It shows every company here, whether or not the person works there; Open this company only where they hold a role.
- Per company: sales and purchases (net of credit and debit notes) and payroll cost (posted runs, gross plus employer) for the
  period; stock value, amounts to receive and pay, people and staff-transfer dues as of today. Each with its part with group
  companies (the parties linked on Group companies).
- Group total: the sum, less sales, purchases, receivables and payables within the group, and without the staff-transfer dues.
  A red note when what was sold within the group does not equal what was bought within it (a bill not yet posted on the other side).
- Not taken out: the margin in stock bought from a group company (noted on the screen). Profit, cash and GST by company are not in it.

## As built: 8.6.5 (dd-1.35)
- **Notes cross like bills.** Posting a credit note on a bill that crossed to a group company (`purchase.ic_bill` for that bill) puts a
  note from a group company (`fin.ic_note`, kind `credit_note`) in the buyer's books; posting a debit note on a supplier bill that came
  from a group company puts one (kind `debit_note`) in the seller's books. Lines carry the receiver's items (barcode, name or code), the
  quantity and rate in its stock unit, the GST rate, and whether goods go back. The receiver's Accounts is told.
- **Each side still decides and posts.** The receiver takes it in (Debit notes or Credit notes › From group companies, Take it in): a
  draft debit note against the supplier bill posted from the seller's bill (their note number kept as the vendor's credit note; pick
  the store when goods went back), or a draft credit note against the seller's bill (goods awaited when they come back, counted in by
  the store as usual). Someone else posts it, as for any note; posting closes the mirror on both sides and tells the sender. A note
  made from a group company's note is never sent back. Cancelling the draft puts their note back to waiting; it can be turned down
  with a reason (the sender is told). A credit note on a bill the buyer turned down arrives as not needed.
- Reasons map: a discount becomes a rate difference; quality becomes a quality claim and back.
- **Group balances.** A note posted on one side only explains the difference (a credit note lowers it, a debit note raises it).
  Fixed in the same drop: a bill or TDS on one side only was counted with the wrong sign when seen from the buyer.
- Fixed: a rate-difference debit note no longer uses up the bill quantity that can still be sent back (credit notes already worked so).
- Not mirrored still: payments and receipts (each side enters its own). (Payments are mirrored from 8.6.6.)

## As built: 8.6.6 (dd-1.37)
- **The payer's payment reaches the receiver.** A payment recorded to a vendor that is a group company here puts a payment from a group
  company (`fin.ic_note`, kind `payment`, with the way paid, the reference and the bills it settled, named by the receiver's bill numbers)
  in the receiver's books; its Accounts is told. Only the payer's side sends, so nothing is counted twice.
- **The receiver records it.** Collect › Payments from group companies: Record the receipt (the same amount, date, way and reference, into
  the bank account picked; set against the bills it paid, then the oldest), or Match it to a receipt already entered (same customer and
  amount, not linked to another payment), or Turn down with a reason. A receipt and a payment with the same amount and reference link by
  themselves, whichever was entered first. The receipt keeps the payment it records (`fin.receipt.ic_note_id`); the payer is told.
- **Group balances.** A payment not yet recorded by the receiver explains the difference; one whose amount matches a receipt not yet
  linked is listed to match and counts as recorded.
- Not in 8.6.6: refunds and cheque bounces between group companies are not mirrored; staff-transfer settlements stay as in 8.6.3.
