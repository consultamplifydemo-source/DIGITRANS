# Drop 24: fixes from use (9 Dec 2026)

Amplify listed ten problems found while using the system on 9 Dec 2026. All ten go into one drop. The owner's own purchase orders, and cancellations of them, go through as sent (decided on 9 Dec 2026, as in Drop 23.2).

## Why
Duplicate entries, self-approval and self-cancellation weaken the controls the product sells. Buttons that do nothing confuse staff with little training. Messages hidden behind windows, and a refresh that throws the work away, make the app feel broken.

## The ten changes

1. **Dates only in date boxes.** Every question that asks for a date uses a date picker. Today two use a plain browser prompt: the purchase order's Log a follow-up ("Follow up again on") and deferring a request ("Defer until"). Both become small pop-ups with a date box. The server keeps checking dates (a wrong value is refused on its field).

2. **No double taps.** Any button greys out from the tap until the server answers. Today only save buttons grey out, and only through the change gate. This is done once, in `call()` (the button that started the call, found from the event), so every screen gets it. A button whose save succeeded stays grey, as the change gate does today. Busy calls that are not started by a button are not affected.

3. **Nobody approves their own purchase order.** When an order is sent, the person sending it no longer approves it through their own limit. It always goes to Approvals, to someone at the level the amount needs and never the raiser (`dtRaiseApprovalFor_` already skips the raiser). Exception: a sender at a level on the new setting `purchase.self_approve_levels` (default `L1`, the owner; `none` = nobody) is approved as sent, and the edit log says No approver needed. The same rule applies to an amendment that raises an order's value.

4. **Buttons only where they can act.** The crawler `tests/sim/buttoncrawl.js` (Drop 17.8) taps every live button as one person. It is run as every seeded role over the test data sets that cover each document's stages (`CRAWL_AS`, `CRAWL_TILES`). Every button the server refuses (no right, wrong stage, module or part off, an option not chosen) is hidden on that screen under the same condition the server uses. What remains, and why, is listed in `work/drop24/crawl.md`. Help is updated where a button now hides.

5. **Messages on top.** Messages (`#toasts`) sit above every window: pop-ups (z-index 50), Help (60) and the busy cover. They stay until tapped, as now.

6. **Refresh keeps the screen.** The page notes the current screen and its record in the browser tab's session storage (`dt_where`: page name and the argument it was opened with). After a refresh, once signed in, it opens that screen again with fresh data, instead of Home. Pop-ups and text typed but not saved are lost. A screen that cannot be opened again (no longer allowed, or the record is gone) falls back to Home. Signing out clears it.

7. **Cancelling a sent purchase order needs someone senior.** A draft that was never sent can still be cancelled by its maker. Once sent (awaiting approval or approved), Cancel becomes Ask to cancel: a reason is required, and the request goes to Approvals (type `po_cancel`), to someone senior to the asker, never the asker. On approval the order is cancelled as today (requests released, approvals withdrawn). Turned down: it stays as it was, and the asker is told. A sender at a level on `purchase.self_approve_levels` cancels at once with the reason. Goods received still stop a cancel, as today.

8. **Freight amount only when we pay it.** On the purchase order form, the freight amount box shows only for Extra on the bill and We pay the transporter. For Included and Vendor pays, it is hidden, and the server ignores a value sent.

9. **Storekeeper.** The storekeeper role loses the view of RFQs and rate contracts (tiles and actions), and gets gate entry (view, create, edit) by default. The dictionary is regenerated and `setupAll` syncs the role.

10. **History on every record.** Each record screen (orders, bills, notes, receipts, payments, requests, quotations, parties, items, employees and the rest of the documents) gets a History button in the header. It opens a list, newest first: one line per action in plain English, with who and when. For example: "Asha Nair raised it · 7 Dec 2026, 5:46 pm", or "Ravi Kumar approved it: within budget · 7 Dec 2026, 6:02 pm". It covers the record and its own lines. Anyone who can open the record can see its history, without the edit-log right. The DigiTrans account shows as System (Drop 22.2). Values the edit log masks stay masked (sealed fields, sealed quotes, messages). New action `history.get` {table, id}: it checks that the person may open that record (`dtHistoryMay_` per table, using the right the screen's own get uses) and reads `wf.audit_log` by `record_id`.

## Not in Drop 24
- A server-side guard against two identical saves sent within seconds. The button guard covers the screen; the POS sale token stays.
- History on list screens (a list has no single record).

## Calls made by Claude (open to correction)
- `purchase.self_approve_levels` defaults to `L1` only, not `L1,L2` as Drop 23.2's quick-purchase setting does.
- A never-sent draft can still be cancelled by its maker.
- History is shown to anyone who can open the record.
