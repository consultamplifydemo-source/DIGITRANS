# Drop 9.3: Storage conditions (detail design)

Status: built and tested on 21 Nov 2026 (not yet pushed). Stage 9.3 of `wms-design.md`: item storage conditions with the list of parameters a company
uses, attributes set per category (decided 20 Nov 2026: not fixed item columns), the storage check when goods are placed, and
the environment log.

## 1. Storage conditions on the item
One column each on `mdm.item` (module X1), all optional:

| Column | What it says | Checked when goods are placed |
|---|---|---|
| `store_temp_min_c`, `store_temp_max_c` | Keep between these temperatures (°C) | Yes: the place's range must lie inside it |
| `store_rh_min_pct`, `store_rh_max_pct` | Keep between these humidities (%) | Yes, the same way |
| `storage_class_needed` | The kind of place it needs (dry ambient, cool room, refrigerated, frozen…) | Yes: the place (or the place it is in) must be of that class |
| `hazard_class` | none, flammable, corrosive, toxic, oxidiser, compressed gas, explosive | Yes: hazardous goods only go into a flammable or hazardous place (flammable goods into either) |
| `odour` | none, gives off odour, takes up odour, both | Yes: one that gives off odour and one that takes it up are not kept in the same area |
| `allergens` | Allergens it contains (list: gluten, crustacean, mollusc, egg, fish, peanut, tree nut, soy, milk, sesame, mustard, celery, lupin, sulphite) | Through "keep away from" |
| `keep_away_from` | Kinds of goods it must not share an area with: a hazard class, goods that give off odour, any allergen, or a named allergen | Yes, both ways |
| `light_sensitive`, `cold_chain`, `pest_sensitive`, `stack_limit`, `storage_note` | Recorded and shown on the item | No: a place has nothing to check them against |

- **The parameter list.** `storage.params` (setting, a list) names the parameters the company uses: temperature, humidity, class,
  hazard, odour, allergens, keep_away, light, cold_chain, pests, stacking. Only those show on the item form and are checked.
  All are on to start; nothing is checked for an item until someone fills its conditions in.
- **Category default.** `mdm.item_category.storage_defaults` (jsonb) holds the same fields. A new item takes them from its
  category (or the nearest parent with any) for every field left blank. Changing the category default does not touch
  existing items.

## 2. Attributes set per category
- `mdm.attribute_def`: per category — code, label, kind (text, number, yes/no, choice, date), choices, unit, required,
  order, status. A category's items get its attributes and those of every category above it.
- `mdm.item_attribute`: item, attribute, value (text; numbers and dates stored as their text). Blank values are not kept.
- **Ready-made sets** to add to a category with one press (then edited freely):
  - Food ingredients: INS / E number, CAS number, FSSAI food category, FSSAI approval, Codex reference, ADI, maximum permitted
    level, halal, kosher, vegan, organic, MSDS reference.
  - Medicines: drug schedule, drug licence number, MSDS reference.
  - Chemicals: CAS number, UN number, purity %, MSDS reference.
  - Hardware: grade, standard (IS / ISO), finish.
- A required attribute must be filled in when the item is saved. Attributes are shown on the item form under its category.
- Rights: `mdm.item_category.edit` sets attributes; `mdm.item.edit` fills them.

## 3. The storage check
- **Where it runs:** put-away into bins, moving stock (to the receiving place, at dispatch) and goods found on a stock
  adjustment. Receiving is not checked: goods arrive where the order says, and are checked when they are put away or moved.
  The Storage check list (below) also finds goods that got into the wrong place some other way.
- **The rules** (only the parameters switched on):
  1. Temperature: the place's range (its own, else the nearest place it is in that has one) must lie inside the item's range.
     A place with no range at all counts as a problem for an item that has one.
  2. Humidity: the same.
  3. Class: an item that needs a class goes only into a place of that class. Quarantine and rejection places are exempt.
  4. Hazard: hazardous goods go only into a flammable or hazardous place (flammable goods also into a flammable place).
  5. Odour, keep away from: checked against the other goods in the same **area**: the nearest place up the tree that is not
     a bin or a rack (for a bin in Rack 3 in Area A, all of Area A).
- **Mode** `storage.check`: `off`, `advise` (start), `block`.
  - Advise: the screen lists the problems and asks "Place anyway?". The person confirms and may give a reason.
  - Block: refused, except for holders of `mdm.location.storage_override` (store manager, owner, GM), who must give a reason.
  - Every placement done despite a problem is kept in `purchase.storage_exception` (item, place, batch, problems, mode,
    reason, document) and logged.
- **Storage check list** (Locations › Storage check): every item held in every usable place, checked by the same rules today.
  Goods still waiting to be put away (in a place with bins inside it) are left to the Put away list.

## 4. Environment log
- `purchase.environment_reading`: place, when, temperature, humidity, source (typed, logger file), out of range, problem,
  batches held, note.
- **Readings** are taken for places with a temperature or humidity range (own or inherited). Out of range = outside the
  place's range.
  - One reading typed on the phone (`env.save`), or a logger's CSV file (time, temperature, humidity) read in the browser
    and sent as rows (`env.import`, at most 2,000 at a time; readings already there for that place and time are skipped).
- **Out of range:** the store manager and the people who release batches are told, once per save.
  - With `storage.hold_on_breach` = yes, available batches held in that place (and the places inside it) go on hold
    ("Storage breach: 31 °C in Cool room on 21 Nov 14:00") when the reading is outside the item's own range, or the
    place's range when the item has none. Items not kept by batch are named in the notice.
  - Holds are released the usual way (Batches, `purchase.stock_lot.release`).
- Tile **Storage readings** (X1) for the store, when some place has a range. The page shows the places with their range,
  the last reading and the readings of the chosen place (out of range marked, not by colour only).
- Rights: `purchase.environment_reading.create` / `.view` from the dictionary (store roles, QC).

## 5. Settings and upgrade (seed step 32)
- `storage.params` (all), `storage.check` (advise), `storage.hold_on_breach` (no): Settings page, group stock.
- Dictionary dd-1.24: the item columns, `storage_defaults`, the three new tables, right `mdm.location.storage_override`,
  edit-log action `storage`.

## 6. Not in 9.3
- Readings fetched from a logger automatically (only typed or uploaded).
- Checking light, cold chain, pests or stacking against the place.
- Capacity on put-away (9.5).
