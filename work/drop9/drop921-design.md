# Drop 9.2.1: Buying and selling in other units (detail design)

Status: built and tested on 21 Nov 2026 (not yet pushed). This is the small stage after 9.2 in `wms-design.md` ("Purchase unit vs issue unit with a conversion factor (bag 25 kg, drum 200 kg)": take over).

## The rule
- **Stock is kept in the item's base unit, always.** That covers:
  - stock balances, the stock ledger and batches;
  - issues, requests to buy, transfers, put-away and adjustments;
  - day-end counts, reorder levels and the most to keep.
- **Orders, receipts and bills can be in a bigger unit**, such as a bag of 25 kg or a drum of 200 litres.
  - A document line keeps its unit and its **factor** (how many base units one of its units holds) from the day it was made.
  - Everything that follows the line uses the line's own unit: receiving, inspection, the supplier bill, debit notes; deliveries, the sales bill and credit notes.
- **The quantity is converted only where goods enter or leave stock:** qty × factor in base units, at the line's rate ÷ factor per base unit. The value never changes.
- A line with no factor (anything made before 9.2.1) counts as factor 1, which is exactly how it works today.

## Item
- **Units** card on the item form. A list of other units, each with how many base units it holds, e.g. 1 BAG = 25 KGS (`mdm.item_uom_conversion`, factor > 0).
- **Buy in** (`purchase_uom`) and **Sell in** (`sales_uom`): the base unit or one of the units on the list.
  - Buy in is now saved by the item form; until now only Sell in was.
- A unit used as Buy in or Sell in cannot be taken off the list.
- Changing a factor later does not touch open documents, because each line kept its own factor.
- A counted unit (decimals 0, like NOS or BAG) takes whole numbers on a document line.

## Purchase
- **Order lines:**
  - Each line picks its unit: Buy in by default, or the base unit or any listed unit.
  - The factor is stored on `po_line.factor`. The rate is per that unit.
  - The screen shows the base quantity next to it ("= 250 kg").
- **Rates from elsewhere are per base unit, and the order line multiplies them by the factor:**
  - the last purchase rate;
  - the item's purchase rate;
  - rate contracts;
  - quotes (they are made against a request, which is in base units).
  - The contract-rate check and the ceiling compare in base units. An approved order sets `last_purchase_rate` = net rate ÷ factor.
- **From a request:**
  - The request is in base units. The order line's qty × factor is taken off "still to buy", and `ordered_qty` on the request goes up by qty × factor.
  - A line from a request (or a quote) starts in the base unit. Switching it to bags converts the quantity and the rate.
  - The order never takes more than is still to buy, so a part bag stays in kg.
- **Receiving, inspection, bills and debit notes:**
  - These work in the order's unit, as today.
  - Stock goes in or out at qty × factor and cost net rate ÷ factor. The journal value is qty × rate, unchanged.
  - A batch receives the base quantity.
- **Landed cost and freight shared by quantity** count base units, so bags and kilograms mix correctly.

## Sales
- **Order lines:**
  - Each line picks its unit: Sell in by default, or another listed unit.
  - The factor is stored on `so_line.factor`.
  - The price is the price list's rate for that unit when there is one; otherwise the base-unit rate × factor.
  - MRP and the lowest price are per base unit and are checked per base unit.
- **Stock checks and deliveries:**
  - The reservation and the stock check use qty × factor.
  - A delivery moves qty × factor; its cost of goods is at the base cost.
- **Bills:** the invoice line copies the unit and factor (`invoice_line.factor`). It prints that unit and its GST unit code.
- **Credit notes:** goods coming back go into stock at qty × factor.

## Upgrade (seed step 31)
- Items whose Buy in or Sell in is not the base unit and has no conversion get a conversion with factor 1, so nothing they do changes.
- The setup log lists them, so someone can put the true factor.

## Not in 9.2.1
- Requests and issues in another unit: they stay in the base unit.
- Several barcodes per unit.
- Counting stock in bags.
