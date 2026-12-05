# Drop 17.12 — interest on input GST held back after 180 days (short design)

Status: draft for approval, 28 Nov 2026.

## Why
Since Drop 17.7, input GST on a bill left unpaid 180 days after its date is reversed each night (rule 37). Rule 37 adds that the reversed credit is paid back *with interest under section 50*. Today the app leaves interest out ("ask your CA"), so Accounts must work it out on paper and type it into the interest box at set-off. It is easy to forget, and a wrong figure invites a notice.

## What it does
- **The working:** for every 180-day reversal (`fin.itc_reversal` kind `rule37_reverse`) of the GSTIN posted in the month, interest = the GST reversed × rate × days ÷ 365, rounded to the rupee.
  - **Rate:** setting `gst.rule37_interest_pct`, 18 (section 50(3), credit wrongly availed and used).
  - **Days:** from the day the credit was used, taken as the due date of the GSTR-3B of the bill's month (the 20th of the next month; the 22nd or 24th for a quarterly filer, from `dtGstDue_`), to the day of the reversal. A bill reversed before that due date carries no interest.
- **Credit brought back as the bill is paid:** a `rule37_reclaim` carries no interest either way.
- **Where it shows:** GST returns › GSTR-3B › set-off shows a card, *Interest on credit held back (rule 37)*. It lists each reversal with the bill, the GST, the from and to dates, the days and the interest, plus the total. A button, *Use this*, puts the total in the existing interest box. Accounts can still type another figure, so the CA's word wins. Nothing new is posted: the set-off already posts the interest to `ledger.gst_interest` (5950), and the challan pays it.
- **Settings:** Settings › payments shows `gst.rule37_interest_pct` (18). Setting it to 0 hides the card.

## Not changing
- No interest on other late payments of tax: those come from the portal's own figure, typed as now.
- The reversal itself (Drop 17.7) is unchanged.

## Approaches
- **Picked:** work it out and offer it on the set-off screen, with Accounts confirming it. That keeps the one posting path (set-off) and leaves the legal judgment with a person, since rule 88B narrows interest to credit both *availed and used*, which the app cannot know for certain.
- **Rejected:** posting the interest by itself each night. It would put a figure the CA may dispute straight into the books, and it would duplicate the set-off's interest posting.

## Dictionary
dd-1.79:
- Captions for the card and its column headings.
- The setting is added through `DROP14_` (seed step 55). No new tables.

## Tests
- A new `tests/sim/drop1712.js`, with the figures worked out by hand:
  - a bill reversed 200 days after its date gives the interest for the days from the 3B due date to the reversal;
  - a reversal before the due date gives nil;
  - a reclaim gives no interest;
  - the rate setting is honoured, and 0 hides the card;
  - *Use this* puts the figure in the set-off, and the set-off posts it to 5950.
- `drop177` keeps passing.
- A phone check of the card in Malayalam.
- Help topic *gst_returns*: the 180-day what-if now says the interest is worked out on the set-off. In three languages.

## For the CA to confirm
- The 18 % rate.
- That the credit counts as used on the 3B due date of the bill's month.
- Whether credit never used (rule 88B) should be left out case by case. Accounts can type the figure over.
