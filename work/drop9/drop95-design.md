# Drop 9.5: Picking, packing, labels and scanning (detail design)

Status: built and tested, 21 Nov 2026; not yet pushed. Stage 9.5 of `wms-design.md`: pick lists for store issues and customer deliveries,
packing on a delivery, printable QR labels, scanning with the phone camera (or a hand-held scanner), the capacity check
on placing goods and a better put-away suggestion. The direct Give from store and Deliver screens stay as they are; pick
lists are an extra step a company may use or require.

## 1. Pick lists
`purchase.pick_list` (number `PCK/{FY}/####`, document type `pick_list`):
- **Kind:** `issue` (from a purchase request the store gives material against) or `delivery` (from a confirmed sales
  order). One list per source at a time: what is already on an open list is not offered again.
- **Made by** a holder of `purchase.pick_list.create` (store manager, storekeeper). The quantities asked (default: all
  the store can give or send now) are planned over the store and every usable place inside it: batches earliest due
  first (FEFO / FIFO by the item's pick rule, the customer's least shelf life left for a delivery), then the places in
  code order. One line per place and batch, in walking order (place code). What cannot be planned is reported short at
  once.
- **Picking** (`purchase.pick_list.edit`: storekeeper, store assistant): each line is confirmed with the quantity
  picked (0 = nothing there). The picker may take the goods from another place or batch: another place of the same batch
  needs nothing; another batch needs a reason when it is not the one due first (and is refused under
  `batch.fefo_strict` without `purchase.stock_lot.override`), as on the direct screens. *Take from another place* adds a
  line for what is still short. Lines are saved as the picker goes.
- **Scanning** (setting `pick.scan`: `none` to start, `place`, `place_batch`): with `place`, a picked line must have its
  place's label scanned (or its code typed); with `place_batch`, the batch label too for a batch item. Scanning a label
  of another place or batch moves the line there (the rules above apply).
- **Done picking:** every line decided → status `picked`; the short quantities are told to the store manager and to the
  person who asked (the requester, or the person who made the order).
- **Posting:** the issue or delivery is made from the list on the usual screen (Give from store, Deliver), with the
  right to give or to deliver: the goods go out exactly from the places and batches picked (`Stock.move` with `picks`),
  at their cost, with the pick reasons kept on the stock ledger. The list becomes `posted` and keeps the issue's
  request or the delivery.
- **Status:** `open` → `picked` → `posted`; `cancelled` (with a reason) from open or picked.
- Setting `pick.required` (`no` to start, `issues`, `deliveries`, `both`): the direct screens refuse goods out of a
  store with places inside it unless they come from a pick list.
- The stock is not held for a list: if someone else took it meanwhile, posting says so and the picker corrects the line.

## 2. Packing (deliveries)
`sales.package` (pick list, delivery when posted, number 1…n, kind box / carton / bag / drum / pallet / crate / other,
gross and net weight in kg, length, width, height in cm, note) and `sales.package_line` (package, pick line, item,
batch, quantity in the stock unit).
- After picking, the packer (storekeeper, store manager) makes packages and puts the picked goods in them; no more than
  was picked of a line goes in.
- Setting `pack.required` (`no` to start): a delivery from a pick list needs every picked quantity packed.
- **Packing list** printed from the pick list or the delivery: per package, its kind, weight, size and contents
  (item, batch, expiry, quantity), and the totals.

## 3. Labels
Printable QR labels (`labels.*`, right `mdm.location.label`: store manager, storekeeper, store assistant, owner, GM):
- **Place:** path, code, storage class. Code `DT:L:<id>`.
- **Batch:** item, batch number, made on, expiry, quantity (optional). Code `DT:B:<id>`.
- **Item:** name, code, barcode, unit. Code `DT:I:<id>`.
- **Package:** pick list / delivery number, n of N, customer, weight. Code `DT:P:<id>`.
- Sizes: 50 × 25 mm, 100 × 50 mm (label printers) and an A4 sheet of 24 (3 × 8). The QR codes are drawn in the
  browser (qrcode-generator 1.4.4 from cdnjs); the code is also printed in letters, so a label can be typed when it
  cannot be scanned. Labels print in English. The Labels page prints any of them; the pick list prints its packages'.

## 4. Scanning
One scanner used on every stores screen: the phone camera (the browser's barcode reader where it has one, else jsQR
1.4.0 from jsDelivr reading the camera picture) or a hand-held scanner, which types the code and Enter into the box.
`scan.resolve` turns what was read into a place, batch, item or package: our QR codes, a place code, a batch number,
an item code or its barcode (a batch number held by several items lists them).
- **Pick list:** scan the place, then the batch (see §1).
- **Put away:** scan the bin a line goes into.
- **Stock count:** scan a place to go to its lines; scan a batch or item to go to its line.
- **Receive goods:** scan an item's barcode to go to its line.

## 5. Capacity check
A place with a capacity (`mdm.location.capacity`, `capacity_uom`: weight, volume, pallet positions…) holds at most that
much, counting the places inside it. Placing goods (put-away, Move stock inside the branch, goods found) works out the
fill after the save in the place's unit (`mdm.item_uom_conversion`) for the place and every place up with a capacity;
goods with no conversion to that unit are not counted. Setting `capacity.check` (`off`, `advise` to start, `block`) runs
in the same pop-up as the storage check: block needs `mdm.location.storage_override` and a reason; the exception is kept
(`purchase.storage_exception`, mode capacity) and the store manager told.

## 6. Put-away suggestion
The suggested bins, best first: the bins holding a batch of the item that is waiting, then those holding the item, then
empty bins, then other bins. Bins the storage check finds wrong for the item, or without room for it, are not suggested.
The person putting away may still pick or scan any bin (the checks then ask as usual).

## 7. Rights, tiles, settings (seed step 34)
- Rights: `purchase.pick_list.create` (store manager, storekeeper), `.edit` (store manager, storekeeper, store
  assistant), `.view`; `sales.package.create/edit` (store manager, storekeeper); `mdm.location.label`.
- Tiles **Pick lists** (X1) and **Labels** (X1). Pages: picks (lists, start), the pick list (pick, pack, print), labels.
- Settings (group stock): `pick.required` no, `pick.scan` none, `pack.required` no, `capacity.check` advise.
- Dictionary dd-1.26: `purchase.pick_list(_line)`, `sales.package(_line)`, document type and number series PCK,
  edit-log actions `pick`, `pack`.

## 8. Not in 9.5
- Stock held for a pick list while it is picked (posting checks again).
- Wave picking (several orders on one walk) and picking routes beyond the place code order.
- Serial numbers, label designs per company, printing straight to a label printer (the browser's print is used).
- Scanning on gate entry and on the day-end count.
