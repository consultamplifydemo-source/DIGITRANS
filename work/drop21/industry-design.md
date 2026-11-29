# Drop 21: the industry modules — plan

Asked on 29 Nov 2026: build every business-profile module that could be switched on but had no screens (21 of them), so the
system is ready for a client in any line of business. Builder's calls throughout (Amplify asked for all of them, in no order).

## Rules every module follows
- One module code each, off until DigiTrans switches it on; tables, rights and captions in the dictionary; three languages.
- Each ends in the books the app already has: a **draft sales order** (`apiOrderSave_`) for what is billed (so pricing, GST,
  credit checks and approvals stay as they are), **stock moves** (`Stock.move`) for goods, **receipts** and **vouchers** for money.
  No module posts its own journal except where it says so.
- One screen per module with tabs and pop-up forms; one Help topic; one test each in `npm test`.
- Each module is the core loop of that business. What a specialised product would add is listed as *not in it*.

## The modules, in build order
| Drop | Code | Core loop | Not in it |
| --- | --- | --- | --- |
| 21.1 | RNT Rentals | Rental items with rates a day / week / month; a rental (customer, items, from, to, deposit); hand over moves the goods to the customer's site; bill for the period so far (a draft order); return with damage charges | Insurance claims, sub-rentals |
| 21.2 | CTR Staff at client sites | Client sites; deployments (employee → site, from, to, bill rate a day or a month); a month's billing per client from days on site (attendance at the site's work site, or entered) → draft order | Shift-wise billing, wage-only manpower compliance returns |
| 21.3 | FLT Fleet and trips | Vehicles (own or hired; insurance, permit, fitness, PUC expiry with reminders); trips (vehicle, driver, route, odometer, customer, freight); trip expenses (fuel, toll, driver advance) as expense vouchers; freight bill → draft order; km a litre | GPS tracking, tyre management |
| 21.4 | WMS Client stock | Goods a client stores with us, kept apart from our stock: inward and outward by client instruction, balances by client and place; storage (per unit per day) and handling charges billed monthly → draft order | Bonded warehousing, cross-docking |
| 21.5 | KOT Kitchen orders | Recipes (a dish → ingredients); tables; a kitchen order from the counter goes to the kitchen screen (new, cooking, ready, served); billing the table at the counter (POS); ingredients taken out of stock by recipe when sold | Aggregator orders, table reservations (RES) |
| 21.6 | RES Reservations | Bookable units (rooms, tables, halls, vehicles) with a rate; bookings with dates, guests, advance; availability calendar; check-in, check-out, bill at check-out → draft order | Channel managers, rate plans by season |
| 21.7 | APT Appointments | Providers (people) with weekly hours; services with a duration and price; booking a slot; reminders by WhatsApp link; arrived, done, no-show; bill → draft order | Online booking page for customers |
| 21.8 | PAT Patient records | Patients (a party with date of birth, blood group, allergies; sealed); visits from appointments; vitals, notes, diagnosis, prescription (printable); history; only doctors and nurses see them | Lab integration, insurance claims (TPA) |
| 21.9 | ENR Enrolment and fees | Courses; batches (start, days, trainer, places); students; enrolment with a fee plan in instalments → a draft order for each instalment when due; attendance by session; completion certificate | Exams and mark sheets |
| 21.10 | EVT Events | An event (client, date, venue, guests); cost lines by vendor (draft purchase orders) and billing stages to the client (draft orders); a checklist; the event's profit (billed less vendor costs) | Seating plans, ticketing |
| 21.11 | LOY Membership and loyalty | Plans (fee, validity, discount %); members; points earned on posted bills; points used as a discount on a later order; points expiry nightly | Coalition programmes, gift cards |
| 21.12 | DMS Distribution | Beats (customers by day) for salespeople; visits with check-in and the order taken; schemes (buy so many, get so many free, or a % off over a quantity) applied on orders | Secondary sales from retailers, claims from the company |
| 21.13 | FRN Franchise | Franchisees (parties) with an agreement (royalty % on their sales, fixed fee, territory); monthly sales reported → royalty bill (draft order); supplies to them are ordinary sales | Franchisee's own books |
| 21.14 | ECM Online store | Online orders brought in from a CSV (Shopify, WooCommerce or any) or entered → sales orders with channel, prepaid or cash on delivery; the shipping queue (courier, AWB, shipped, delivered, returned); cash-on-delivery remittances matched | Live connectors to the stores |
| 21.15 | MKP Marketplace settlement | A marketplace's settlement file (order, sale, commission, fees, TCS, TDS, payout) matched to our bills by order reference; the fees posted as an expense voucher and the payout as a receipt; what does not match listed | Live connectors |
| 21.16 | LOAN Lending and policies | Loans given to customers on the loans-given engine (Drop 11.3) with collection work: days past due buckets, follow-ups and promises to pay, collection receipts; an insurance policy register (policyholder, insurer, premium, renewal, commission) with renewal reminders | Credit bureau checks, regulatory returns |
| 21.17 | PRP Property and rent | Properties and units (owner, kind, area); listings (sale or rent, price, status); leases (tenant, rent, deposit, yearly increase %, due day) → a rent bill each month (draft order, nightly); maintenance requests; brokerage on a deal | Owners' statements for third parties |
| 21.18 | FUND Donors and funds | Donors; donations as receipts with an 80G receipt (number, PAN, fund); funds and grants with a budget; expenses tagged to a fund (cost centre); a fund statement; the data for Form 10BD | FCRA returns |
| 21.19 | CRP Crops and livestock | Plots; crop cycles (crop, season, area, sowing, harvest); inputs used (stock out) and labour; harvest into stock at cost; livestock batches (count, feed, deaths, yield); cost per cycle | Weather, subsidies |
| 21.20 | WST Collection and weighing | Collection routes and points; collection trips (vehicle, route); weighing tickets (material, gross, tare, net) → buying (a draft purchase order) or service bills (a draft order); material stock by grade | Pollution board returns |
| 21.21 | BAT Formulas | Formulas by percentage with a standard batch size and versions, scaled to any batch size into a work order (Production); a batch record (steps done, by whom, checks) | Potency adjustment |

## Shared pieces
- `src/Industry.gs` holds what several modules share (a module's tile test, a draft order for a customer with lines, a WhatsApp
  link, a nightly hook); each group of modules has its own file (`Rentals.gs`, `Hospitality.gs`, `Health.gs`, `Channels.gs`,
  `Property.gs`, `Lending.gs`, `NonProfit.gs`, `Farm.gs`, `Waste.gs`).
- Rights follow the department of each module (sales D3, purchase and stores D4, operations D5, accounts D2, HR D6) through the
  usual table rules, with job roles that already exist for these lines (KITCHEN_STAFF, DOCTOR, NURSE, TEACHER, FLEET_MGR …).
