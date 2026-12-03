# Drop 22: products and parts (design)

Agreed in chat on 3 Dec 2026 with Amplify Consulting.

## Why

Amplify wants to sell DigiTrans as separate products as well as the whole system: a purchase system, a sales system, an
accounts package. A client who buys one product must see nothing of the others: no tiles, no Help topics, no buttons, no
reports. Switching a client from one product to another, or adding a part, must be one click by DigiTrans, and a client who
buys more later carries on with the records they already have. What a product produces (documents, registers, lists) must come
out as PDF, Excel and an on-screen (HTML) report.

## Goals

1. **Parts.** The system is cut into named parts a client can have or not. A part is a set of data tables; a screen, a right,
   a report and a Help topic belong to the parts of the tables they touch.
2. **Products.** A product is a saved set of parts, picked with one click. Four to start: Purchase desk, Sales, Accounts, Full
   system. Any single part can still be ticked on or off for a client between products.
3. **Hidden means hidden for people, not for the books.** The tables of a hidden part are still written by the parts that
   are on: a sales bill still writes its journal entries and moves stock; nightly jobs, GST rates and backups still run.
4. **A direct sales bill** for Accounts: a bill typed with customer, lines and GST, with no order and no delivery.
5. **Outputs.** Every register and list a product shows can be had as Excel (.xlsx), PDF and the on-screen report with print.
6. **No slower.** No extra sheet read or cache trip per call. Fewer tiles means Home asks for less.

## Non-goals

- Licensing, prices, trials or expiry of a product. Switching is a decision DigiTrans takes by hand.
- Taking data out of hidden parts, or cutting their tables from the files. The tables stay; only screens go.
- Changing module switches, rights, roles or the dictionary's module of any table or right.
- A separate copy of the code per product. One product (rule 1 of CLAUDE.md).
- HR-only or payroll-only products for now (the mechanism allows them; they are not set up as products in this drop).

## Anti-goals (a failure even if it works)

- A hidden part's screen, button, banner, Help topic, register or notice reachable by a client user, from Home, Help, a notice
  link, a search, a document's "open" link or a direct `api()` call from the page.
- Any save in a visible part that writes differently because a part is hidden (blank amounts, skipped journals, skipped stock).
- A client user, including the client's Super admin, able to change their own product or parts.
- A slower call.

## Constraints

- CLAUDE.md rules hold: one write path (`Tx.run`), the dictionary is the schema, captions in English, Hindi and Malayalam from
  the dictionary (`wb.py`), Help topics for every screen (`help.js`, `helpaudit.js`, `helpfull.js`, `helpflow.js` guards),
  icon-first screens with at most six main actions, free-account quotas.
- Module switches stay what they are. They cannot be used for products: a switched-off module's columns keep their old value
  on every save (`Rules.check`, Core.gs), so switching Accounting (C1) off would write journals with blank amounts. That is why
  C1, C2 and C12 are mandatory.
- Every call already fetches `cfg.settings` and `cfg.module_switch` at its start (`DT_WARM_BASE_`, Drop 19.93). Whatever
  stores the parts must come from those, so no extra trip is made.

## Approaches considered

1. **Use the module switches** (switch off what the product lacks). Rejected: the blanking above, and Purchase desk cuts inside
   the Purchase module (C4): orders and receipts are both C4.
2. **Split the modules** (C4 into Purchase desk, Receiving, Supplier bills; move each right). Rejected: about 400 rights and
   every client's roles and switches would move; Accounting still could not be hidden.
3. **A screen layer over the modules (chosen).** Parts are defined by tables; a person's rights on tables of hidden parts
   count as not held, everywhere `user.can` is asked. Modules, rights, roles and data are untouched; switching back is one
   click. Chosen by Amplify on 3 Dec 2026.

## Decided

### Who switches

- Only the DigiTrans account (`DT_SUPER`) changes a client's product or parts, on the Modules page, in a new card at its top:
  the four products as large buttons (the current one marked), and below them the parts with a switch each. One Update with a
  reason, logged in the edit log as `modules` (as module switches are today).
- The client's Super admin (`CLIENT_SUPER`) sees the same card read-only: which product and which parts they have.
- The DigiTrans account itself is never limited by parts (it supports the client and must reach everything).
- Per company: each group company has its own product.

### Parts

A part is a list of tables. Default: a table belongs to the part of its module (the `module` column of `dd_table`), through a
module→part map; a short list of table overrides splits Purchase and Stores. Tables of CORE (company, users, parties, items,
categories, GST rates, approvals, notices, settings, edit log) belong to no part and are always visible.

Parts to start (names as shown to people; the builder fixes the exact table lists, and a guard test fails on any table with
rights that has no part and is not CORE):

| Part | What it holds |
| --- | --- |
| Purchase desk | requests, quotes, RFQs, rate contracts, purchase orders (dispatch, follow-ups, amendments), vendors and vendor lifecycle, vendor scores |
| Receiving and quality | gate, goods received, inspection, checklists for receiving, lab, quality claims, return notes, bill disputes' receiving side |
| Supplier bills and payments | supplier bills, debit notes, landed cost, freight, payment queue, paying vendors, MSME, job work |
| Stores | stock movements, locations, put away, transfers, adjustments, batches, counts, pick lists, labels, storage (module X1 less what Sales needs) |
| Stock on hand | the stock list, opening stock, and Add stock: goods in with quantity and cost through the existing stock adjustment (an "in" reason, its approval limit as today), so a Sales client can put back stock bought elsewhere (decided by Amplify, 3 Dec 2026) |
| Sales | leads, quotations, orders, delivery, bills, collecting, cheques returned, refunds, credit notes, customer statements, credit limits (C3, C9, X10, deliveries) |
| Accounts | C1, C2, C5, C6, C10, X2, X7: chart of accounts, vouchers, expense bills, books, statements, bank, GST and TDS returns, final statements, fixed assets, budgets, period end, audit |
| People | C7, C8 and the HR modules |
| Work | X5, X8, C11 (tasks, messages, announcements, documents) |
| Operations | production, service, the industry modules (each still also behind its own module switch) |

### Products

| Product | Parts |
| --- | --- |
| Purchase desk | Purchase desk |
| Sales | Sales, Stock on hand |
| Accounts | Accounts (plus the direct sales bill, which is in Accounts) |
| Full system | all |

Every product also has CORE: Home, approvals, parties, items, categories, GST rates, users, company, settings, departments,
document numbers, edit log, Help, notices.

Consequences, agreed in chat:
- **Purchase desk ends at the approved order.** Nothing receives against it, so the order stays approved. Late-order marks,
  the Late chip, Ask the vendor on WhatsApp for lateness and Order again's receiving parts are hidden in this product.
- **Sales includes bills and money in.** Delivery moves stock and the bill writes journals, unseen.
- **Accounts** enters purchases through Expense bills (already there) and sales through the new direct sales bill.

### How hiding works

- `Auth.context` (Core.gs) builds `user.can`; beside the module test it treats a right as not held when its table (the right's
  code is `schema.table.verb`) is in a hidden part, unless the user is the DigiTrans account. Every place that asks `user.can`
  then follows: tiles (`dtMyTiles_`), Help (`help.guide`, `help.topic` use the tiles), actions (`api()` checks `p` with
  `user.can`), buttons the server sends `can*` flags for, registers (`dtRegAllowed_`), the Home banners (each is asked only
  when its tile or right is there).
- Rights whose table is CORE stay. Tiles whose test is not a right (`test:`) must be checked one by one; the builder lists
  them and gives each a part.
- Saves, postings, jobs and notices do not ask `user.can` about the tables they write, so they are untouched. The builder
  must check this: any `user.can` used inside a save to decide what to write (not who may save) is a finding.
- Where the parts are kept: one hidden setting per company in `cfg.settings` (`product.code` and `product.parts_off`, a comma
  list), already fetched by every call. No new table.
- Screens that link across parts (a purchase order's "Receive goods", a bill's journal entry, a party's ledger) hide the link
  when its right is not held, as they already do for people without the right.
- Notices: a notice about a record of a hidden part is not listed.

### The direct sales bill

- A new screen under Bills, for people with the sales bill right, shown in every product that has Accounts or Sales.
- Customer, date, place of supply (from the customer), lines: item (goods or service), description, quantity, unit, rate,
  discount; GST from `Tax.forItem` on the bill's date; prices before tax or with tax included (`dtLineTax_`); round-off; bill
  number from the invoice series; export with LUT or IGST as on order bills.
- Saved through the same posting as an order bill (journal Dr customer / Cr sales + GST lines, open item due by the payment
  term, TCS where it applies), with `sales_order_id` and `delivery_ids` empty and no stock movement.
- It counts in GSTR-1, e-invoice, customer statements, ageing, receipts and credit notes exactly as an order bill.
- PDF as a tax invoice (the existing kind).

### Outputs

- **Excel:** an Export button on every register and on every list that already downloads CSV, making a real .xlsx in the
  browser with the SheetJS library the import screen already loads (`withXlsx`). Column kinds (money, date, number) become
  Excel numbers and dates; Hindi and Malayalam text kept. The CSV downloads are replaced by it.
- **PDF:** the same button offers PDF; the server builds it from the register's rows with the document engine's converter
  (`dtPdfBlob_` style: company letterhead, title, period, filters, table, totals), under the register's own right.
- **On-screen report:** the register screens as they are, with Print.
- Registers for each product follow from the rights. Purchase desk keeps 10.01, 10.02, 10.07–10.10, 10.14–10.16 and the audit
  trail; registers about receiving, bills or stock disappear with their parts.

## Checks the work must pass (five passes, as asked)

1. **Reachability:** for each product, a crawler signs in as every role, opens every tile, record and button
   (`buttoncrawl.js` style) and fails on anything from a hidden part: tiles, Help topics, How do I…, notices, registers,
   links.
2. **Direct calls:** every action in every `*_ACTIONS` map is called by a client user of each product; actions of hidden
   parts are refused, actions of visible parts still work.
3. **Books unchanged:** the same scenario (order to cash, purchase desk to approval) run with Full system and with the product
   writes identical journals, stock and open items; the integrity check is clean.
4. **Switching:** Purchase desk → Full and back, Sales → Accounts, a single part off and on: records carry on, nothing lost,
   the edit log records each change; a client user cannot switch.
5. **Speed and outputs:** the cost meter shows no extra cache trip or read per call; every register of each product exports
   to .xlsx and PDF whose figures equal the screen's.

## Calls made after the builder check (Claude's, for Amplify to check)

1. **A table may belong to several parts**; it is visible when any of them is on. The guard test checks every table with
   rights is in at least one part or CORE.
2. **The Accounts product includes money in and out:** Collect, cheques returned, refunds, credit notes (rate difference and
   discount; goods-back notes need a delivery, so none on a direct bill), Pay vendors (against expense bills' payables),
   customer and vendor statements and ageing.
3. **The direct sales bill never moves stock** and is offered only while Stores and Stock on hand are both off (the Accounts
   product). With stock kept, sales go through orders and deliveries as today.
4. **Direct bill checks:** the customer's credit limit (own and shared) and hold are checked and a bill over them is refused
   with the reason (no approval step); the MRP check applies; there is no list-price discount check (the rate is typed).
5. **Parts hide sections inside CORE screens too** (follows "the visibility of all other modules should be blocked"): the item
   form's stock, quality, storage, batches, checklists, Supplied by and Used to make; the party form's credit, TDS and bank
   sections when their parts are off; Settings groups, Approval limits types and Department rules of hidden parts; LUT stays
   (Sales and Accounts both use it). A column of a hidden part is never changed by a save from a screen: the server keeps its
   old value, as it does for a switched-off module, but only for saves coming from a page (`api()`), never for internal saves.
   The builder keeps a column→part map beside the table map, with its own guard.
6. **Parts apply only to the person signed in.** Finding approvers, notice recipients and "not the raiser" lists uses roles as
   today, so routing never changes with the product.
7. **Requests in Purchase desk go straight to Purchase.** While Stores is off, a request for a stock item skips the store step
   (`buy.pending` takes it at once). This is the one place a save differs by part; it differs only in who acts next, never in
   the books.
8. **Jobs:** jobs that keep the books, stock, tax rates, archives and backups always run. Jobs and notices that only tell
   people (stock alerts, reorder notices, the stores e-mail, payment reminders, MSME reminders, vendor portal reminders) are
   not run or written for a part that is off, which also saves the daily e-mail allowance.

## Left to the builder

- The exact table lists of each part, the module→part map and the overrides, with the guard test.
- Captions and icons for parts and products (three languages), Help topic for products on the Modules page, and a what-if in
  each affected topic.
- Where the Export button sits on each screen; which lists beyond the registers get Excel (at least those with CSV today).
- The direct bill's form layout (reuse the order form's lines as the quotation form does).
