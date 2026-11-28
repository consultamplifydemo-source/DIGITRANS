# Drop 19.11 — a secondary score for RFQ and request quotes (short design)

Status: draft for approval, 29 Nov 2026.

## Why
Quotes are ranked only by landed cost (price after discount + freight, before GST). Delivery time, payment terms and the vendor's
record are entered or kept but play no part, so choosing a faster or more reliable vendor rests on a free-text reason alone. Amplify
wants these weighed as a **secondary** score: landed cost stays the deciding rank; the secondary score is shown beside it to inform
the choice and the reason, never to re-order or block anything.

## What it does
- **Secondary score, 0–100, per quote**, from three parts, each 0–100 within the quotes being compared:
  - **Delivery** — fewer days is better: the fastest quote 100, the slowest 0, the rest in between (one quote, or all the same: 100).
    A quote without delivery days gets no delivery part.
  - **Payment terms** — more days of credit is better, scaled the same way (the term's days; blank = the vendor's own term).
  - **Vendor record** — the vendor's latest monthly composite score (`purchase.vendor_score.composite`, Drop 5.2), as it is.
    A vendor with no score yet gets no record part and is marked *New vendor*.
  - The score is the weighted average of the parts it has, weights from settings: `rfq.weight_delivery` 40, `rfq.weight_payment` 20,
    `rfq.weight_vendor` 40 (Settings › purchase). All weights 0 = the score is not shown.
- **Where it shows**, always after landed cost and labelled *Secondary score*:
  - the RFQ comparison table (a column with the score and its three parts on tap), still sorted by landed cost, the lowest still marked;
  - the quotes on a purchase request (the non-RFQ comparison);
  - the award pop-up: beside each choice; when the chosen quote is not the lowest landed cost, the reason box shows the scores of the
    chosen and the lowest quote, so the reason can refer to them;
  - the purchase order made from a quote (Approvals and the order view): the chosen quote's landed cost against the lowest, and both
    secondary scores, so the approver sees why.
- **Not changing:** the ranking, the lowest mark, the reason required when not the lowest, the approval levels. Nothing is decided by
  the secondary score.

## Approaches
- **Picked:** worked out when a quote list is read (no new columns): it always reflects the latest vendor score and the quotes present.
  The award stores the two scores in the edit log line so the record shows what was seen.
- **Rejected:** a combined score that ranks quotes. Amplify asked that price stay the primary basis.

## Dictionary
dd-1.87: captions for the column, parts and notes; the three settings through `DROP14_`. No new tables.

## Tests
- `drop1911.js`, figures by hand: three quotes with 7, 14 and 21 days, 30/45/60-day terms, vendor scores 90 / 60 / none; the score of each
  with the default weights; a change of weights; all 0 hides it; the ranking and the lowest mark unchanged; the award records the scores.
- A phone check of the RFQ comparison and the award pop-up in Malayalam.
- Help topic rfq (and buy): a what-if explaining the secondary score, in three languages.

## Builder's calls
- Payment terms count as better when longer (more credit to the buyer); a quote's term with no days counts as 0.
- Scaling is within the quotes compared, so the same quote can score differently against other quotes; the parts are shown so this is
  visible.
