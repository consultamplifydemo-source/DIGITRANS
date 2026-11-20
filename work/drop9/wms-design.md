# Drop 9: Warehouse and inventory management (design for approval)

Status: proposal, 20 Nov 2026. Nothing built yet.
Source: the CKS Ingredients WMS (`WMS.zip`: 37 files, about 12,000 lines; Apps Script on one workbook), read in full
for its schema, logic and screens, compared with DigiTrans at Drop 8.5.

## 1. What the CKS WMS has, and where it lands in DigiTrans

| CKS WMS feature | DigiTrans today | Plan |
|---|---|---|
| Areas (zone groups) with type, temperature/humidity range, special conditions, capacity; zones (rack/bay) with capacity and occupancy % | `mdm.location` has 15 kinds incl. bin, a parent and `holds_stock`; no screen | **Take over.** Locations screen as a tree (warehouse → area → rack/bin), area conditions and capacity on the location, occupancy worked out |
| Zone types (dry ambient, humidity-controlled, cool room, refrigerated, quarantine, rejection, flavour isolation, colour segregation, flammable) | Location kinds (quarantine, transit, wip…) | **Take over** as a storage class on the location (choice list, extendable) |
| Product storage conditions: temperature, RH, light, odour segregation, hazard class, shelf life, retest interval, cold chain, inert gas, pest sensitivity, stacking limit, proximity restrictions, 5 custom; a master that switches each parameter on or off | Item has none | **Take over.** Storage conditions on the item (one column each, as the dictionary rule needs), a settings list of which ones a company uses, and the category default |
| Compatibility check on placing goods (odour, flammability within an area), blocking or advisory | none | **Take over and widen:** also temperature/RH outside the area's range, proximity restrictions and allergen segregation; mode per company |
| Batch / lot, MFG date, expiry worked out from shelf life, CoA reference | GRN records batch, expiry, CoA; stock is **not** held by batch (`purchase.stock_lot` exists, unused) | **Take over.** Stock by batch (module EXP), expiry from MFG + shelf life when not given |
| Purchase unit vs issue unit with a conversion factor (bag 25 kg, drum 200 kg) | `mdm.item_uom_conversion` exists, unused | **Take over.** Buy in one unit, keep and issue in the base unit |
| Goods receipt with a zone for every line (put-away) | GRN to one location | **Take over.** Put-away to a bin, split across bins, with a suggested bin |
| Factory transfer in | none | **Take over** as transfer between own locations / branches (below) |
| Goods issue with purpose; FIFO by oldest MFG, strict or overridable with a reason; one request drawn from several batches | Issues at average cost, no batch | **Take over**, plus FEFO (earliest expiry first) as the default for items with expiry |
| Quarantine zone excluded from what can be issued; released only by a transfer | Returned goods quarantine (Drop 7) only | **Take over** as a **batch status** (quarantine, released, on hold, rejected, expired) as well as quarantine locations |
| Stock transfer zone to zone | none | **Take over** and add: between stores and branches with **in transit**, dispatch and receipt by different people, differences reported |
| Return to supplier with a reason; return from customer with disposition (dispose = write-off) | Return notes, debit notes (Drop 5.2, 5.3), returns quarantine and disposition (Drop 7) | Already covered; add the **batch** to them |
| Stock adjustment with type, reason, authorisation ref, approval threshold, approve/reject | Day-end count corrections with approval only | **Take over** as a general adjustment (damage, expiry, found, write-off…) with an approval limit by value and quantity |
| Physical count: cycle (by item or zone) or full; freeze movement during a full count; variances become adjustments needing approval | Day-end count (X1 `daily_count` mode) | **Take over** as a periodic / cycle count usable in either stock mode; blind count option |
| Batch ledger with running balance | Stock ledger (item, location, lot) | Covered once stock is held by lot |
| Reorder level, reorder quantity, safety stock, **maximum stock**, early warning at a % of reorder level | Reorder level/qty, safety, critical (Drop 7.2) | Add **maximum stock** (over-stock alert, caps auto requests) and the early-warning % |
| Auto indent, L1/L2 approval, e-mailed to the single supplier | Requests, approvals, POs, RFQs (Drop 5–5.1) | Already covered more fully. Not taken over |
| Daily e-mail report: stock position, today's movements, reorder alerts, expiry alerts, open indents, pending approvals, unzoned items, storage-condition violations; scheduled, recipients by tag | Notices and alerts; no e-mailed report | **Take over** as a scheduled daily stores report (e-mail within the 80/day cap) |
| Dashboard: KPIs, alerts, movement trend, stock value by category, top 10 by value, reorder gauge, indent funnel, expiry timeline | none for stock | **Take over** as a Stores dashboard |
| Mobile app for the store | One page for phone and desktop (Drop 7) | Covered; the stores screens are built phone-first |
| Field-level visibility per user; dashboard elements per user | Rights per feature, access per person (Drop 5.1) | Covered by DigiTrans's own model |
| Food regulatory fields: INS / E-number, CAS, FSSAI category and approval, Codex ref, ADI, MPL, allergens, halal, kosher, vegan, organic, MSDS | none | **Take over in a profile way**: item attributes by category (below), so a food-ingredients client gets them and a hardware shop does not |
| Integration endpoint for an outside order system (OFP) to deduct stock, keyed, idempotent | none | **Later**: an outside-system API with a key and a de-duplication id (fits `ECM` / `MKP`) |

Note: DigiTrans's module code **WMS** already means *client stock warehousing* (storing other people's goods, 3PL).
This drop extends **X1 Inventory management** and **EXP Batch & expiry**, and uses **SER** for serial numbers; WMS (3PL) comes later
on top of it (customer-owned stock already has a location kind and `owner_party_id`).

## 2. What the CKS WMS left out (added here)

1. **FEFO** (earliest expiry first), with FIFO as the choice for items without expiry.
2. **Retest date:** a batch past its retest date goes on hold until QC retests it (module QC). Expired batches are blocked
   automatically each night and listed for disposal.
3. **Batch traceability and recall:** from a batch to its supplier, GRN and CoA, and forward to every issue, job work and
   customer delivery; a recall puts every remaining unit on hold and lists the customers to contact.
4. **Serial numbers** (SER): received, held, issued and delivered one by one; warranty later.
5. **Transfers between stores and branches** with goods in transit, a delivery challan (rule 55) or an e-way bill flag
   above the limit when it crosses state lines (inter-branch with a different GSTIN is a taxable supply: flagged for 8.6).
6. **Put-away suggestion:** the bin that already holds the item and batch, else one whose storage class and conditions
   fit and that has room.
7. **Pick lists** for issues and customer deliveries: bins and batches in FEFO/FIFO order, picked and confirmed on the
   phone, with short picks reported.
8. **Packing and dispatch:** packages with weight and count on a delivery, packing list printed.
9. **Labels and scanning:** printable QR labels for bins and batches (item, batch, expiry, quantity); the phone camera
   scans them on receipt, put-away, pick and count.
10. **Capacity check** on put-away (by weight, volume or pallet positions).
11. **Environment log:** temperature and humidity readings per area (typed or from a logger file), out-of-range alerts,
    and goods whose conditions were breached put on hold if the company chooses.
12. **Stock reports:** valuation on a date, stock ageing (by receipt and by expiry), slow- and non-moving, ABC by value and
    XYZ by usage, item movement history on screen, batch-wise stock, bin-wise stock, near-expiry, over-stock.
13. **Reservation by batch** for a sales order (the customer's shelf-life minimum: no batch with less than N % life left).
14. **Customer minimum remaining shelf life** on the party.

## 3. Stages

Each stage is its own drop: dictionary, seed step, code, screens, Help, tests, then push.

| Stage | Content |
|---|---|
| **9.1 Locations and moving stock** | Locations screen (tree, storage class, conditions, capacity); put-away to bins on GRN; transfers bin to bin, store to store, branch to branch with in transit; general stock adjustments with approval; maximum stock and early warning |
| **9.2 Batches and expiry** (EXP) | Stock by batch; MFG/expiry/retest; batch status; FEFO/FIFO with override and reason; quarantine release; expiry and retest nightly jobs; batch on returns, debit notes, deliveries; traceability and recall; customer shelf-life minimum |
| **9.3 Storage conditions** | Item storage conditions and the parameter list; category attributes (food regulatory fields as one example set); compatibility check (blocking or advisory); environment log |
| **9.4 Counting** | Periodic, cycle and full counts (freeze option, blind count), variances to adjustments with approval; ABC-driven cycle plan |
| **9.5 Picking, packing, labels** | Pick lists for issues and deliveries; packing; QR labels; camera scanning; capacity check; put-away suggestion |
| **9.6 Reports and dashboard** | Stores dashboard; daily e-mailed report; the stock reports in §2.12; registers |
| later | Serial numbers (SER); outside-system API; 3PL (WMS module) |

## 4. Decided (20 Nov 2026)

1. Food regulatory fields: **attributes set per category** (not fixed item columns). Applies in 9.3.
2. Earliest expiry first: **not strict by default**. Picking another batch is allowed with a reason (a setting can make it strict). Applies in 9.2.
3. A full count **freezes only the stores being counted**, not the whole company. Applies in 9.4.
4. Order: 9.1 was approved first, ahead of 8.6.

## 4a. The questions as asked

1. Should the food regulatory fields be fixed columns on the item (as CKS had) or attributes by category? The design above
   proposes attributes by category, so that other trades get their own (pharma: drug licence schedule; hardware: grade).
2. Should FEFO be strict by default (an override needs a reason and a higher right), as CKS's `STRICT` was?
3. Should the full-count freeze stop **all** movement in the company, or only in the locations being counted?
4. Should the 9.x stages go before Drop 8.6 (group companies)? Transfers in 9.1 are what 8.6 would build on for moves
   between group companies.
