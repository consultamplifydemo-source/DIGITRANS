# Help audit

Controls drawn only under a condition, by Help topic (pages from `HELP_TOPICS[].pages`). Kinds: right 160, module 0, setting 221, record 98, other 265.

## start (Getting started) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `home:x.next` Next | other | `HELP.step < n - 1` | allowed: a button of Help itself (Guide me, the terms, the flowcharts), explained in the topic Using Help |
| `home:x.terms_here` Terms used here | other | `x` | allowed: a button of Help itself (Guide me, the terms, the flowcharts), explained in the topic Using Help |
| `home:x.open_flow` Open this flowchart | other | `t` | allowed: a button of Help itself (Guide me, the terms, the flowcharts), explained in the topic Using Help |

## signin (Signing in: PIN and password) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `signin:signin.password` Password | other | `S.pwMode` | allowed: the step Or use your password names it |
| `signin:x.next` Next | other | `HELP.step < n - 1` | allowed: a button of Help itself (Guide me, the terms, the flowcharts), explained in the topic Using Help |
| `signin:x.terms_here` Terms used here | other | `x` | allowed: a button of Help itself (Guide me, the terms, the flowcharts), explained in the topic Using Help |
| `signin:x.open_flow` Open this flowchart | other | `t` | allowed: a button of Help itself (Guide me, the terms, the flowcharts), explained in the topic Using Help |

## notices (Notices) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `notices:action.mark_read` Mark all as read | other | `rows.some(function (n) { return n.unread; })` | allowed: shown while some notices are unread (the step Clear the list) |
| `notices:action.open` Open | other | `opener` | allowed: shown on notices about a record |
| `notices:action.go_list` Go to the list | other | `page` | allowed: shown on notices about a list |

## my_profile (My profile) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `myProfile:action.nominees` Nominees | record | `!locked` | allowed: shown until the profile is sent to HR (the step Add nominees) |
| `myProfile:signin.new_pin` New PIN (6 digits) | other | `kind === 'pin'` | allowed: the step Change your PIN or password names it |
| `myProfile:action.retrieve` Retrieve | other | `canOpen` | allowed: shown on documents you may open |
| `myProfile:field.access` Who can see it | other | `showAccess` | allowed: shown on documents HR shares with you |
| `myProfile:action.return_asset` Returned | other | `canReturn && on` | entry |

## request (Ask to buy) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `requestForm:field.non_catalogue` Not in the list (describe it) | setting | `d.nonCatalogue` | entry |
| `requestForm:field.pick_item` Pick the item | setting | `!l.item_id && d.canBuy && r.open` | entry |
| `requestForm:action.confirm_service` Confirm service done | setting | `l.confirmOn && (r.byMe // d.canReceive)` | entry |
| `requestForm:action.acknowledge` Acknowledge | record | `r.status === 'approved'` | entry |
| `requestForm:action.add_quote` Add a quote | setting | `open && d.canBuy && q.status === 'received'` | entry |
| `requestForm:action.rfq` rfq | setting | `d.canRfq && !(r.rfqs // []).some(function (x) { return ['draft', 'issued', 'evaluation'].indexOf(x.status) >= 0; })` | entry |
| `requestForm:x.why` Why is it needed? | setting | `c.canGo // c.canAsk` | entry |
| `requestForm:x.go_ahead` Go ahead | setting | `c.canGo` | entry |
| `requestForm:x.ask_allow` Ask for it to be allowed | setting | `c.canAsk` | entry |

## approve (Approvals: Waiting for you) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `approvals:ap.bulk` Approve the ticked | other | `bulk` | entry |
| `approvals:action.open` Open | other | `(a.waiver // a.expiry)` | allowed: opens the party for document waivers and expiry exceptions |
| `approvals:ap.tick` Approve with the others ticked | other | `bulk && !a.recommend` | entry |
| `approvals:qb.turn_down` Turn down | record | `needs ac' + i + '` | allowed: grey until a comment is typed: the step Add a comment says to say why when you turn down |
| `approvals:action.send_back` Send back | record | `needs ac' + i + '` | allowed: grey until a comment is typed: the step Add a comment says to say why when you send back |

## my_attendance (Attendance: check in and out) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `attendance:x.leaving_now` Leaving now | other | `pm.window === 'mid_day' && !pm.out` | entry |
| `attendance:x.back_now` Back now | other | `pm.window === 'mid_day' && pm.out && !pm.back` | entry |
| `attendance:action.withdraw` Withdraw | other | `mine && (q.status === 'pending' // (q.status === 'approved' && q.from > S.att.today))` | entry |
| `attendance:x.photo` Photo | setting | `r.inPhoto` | entry |
| `attendance:x.void_out` Void the check-out | setting | `d.canVoid && !r.voided && r.out` | entry |
| `attendance:x.void` Void | setting | `d.canVoid && !r.voided` | entry |

## my_leave (Leave: ask for days off) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `leave:x.withdraw` Withdraw | other | `canWithdraw` | entry |
| `leave:x.cancel_leave` Cancel this leave | other | `canCancel` | entry |
| `leave:field.employee` Employee | other | `forEmp === true` | allowed: asked when HR asks leave for someone (Team attendance › Leave) |

## my_pay (My pay: payslips, loans and tax) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `myPay:x.ask_loan` Ask for a loan or advance | setting | `d.salary` | entry |
| `myPay:action.skip` Skip | other | `hrView && can.skip && i.status === 'scheduled'` | allowed: HR's view of a person's loan; explained under Payroll (A loan needs paying out) |
| `myPay:action.pay_out` Pay out | other | `hrView && can.pay && a.status === 'sanctioned'` | allowed: HR's view of a person's loan; explained under Payroll (A loan needs paying out) |
| `myPay:action.waive` Waive | other | `hrView && can.waive && a.status === 'running'` | allowed: HR's view of a person's loan; explained under Payroll (A loan needs paying out) |
| `myPay:x.withdraw` Withdraw | other | `!hrView && !decide && a.status === 'pending'` | allowed: shown on your own request while it waits |

## payroll (Payroll: run, check, release, post and pay) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `payroll:x.recalculate` Calculate again | setting | `c.calc` | entry |
| `payroll:x.approve` Approve payroll | setting | `c.approve` | entry |
| `payroll:x.authorise` Release payslips | setting | `c.authorise` | entry |
| `payroll:x.post` Post to accounts | setting | `c.post` | entry |
| `payroll:x.bank_file` Bank file | setting | `'paid'].indexOf(r.status) >= 0 && (c.pay // c.dues)` | entry |
| `payroll:x.mark_paid` Record salary paid | setting | `c.pay` | entry |
| `payroll:x.checks` Points to check | setting | `c.cancel` | entry |
| `payroll:x.pay_dues` Pay dues | setting | `!x.paid && c.dues` | entry |
| `payroll:action.verify` Verify | record | `t.status === 'submitted'` | allowed: shown on tax declarations waiting to be checked |

## overtime (Overtime) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `overtime:x.record_ot` Record overtime | right | `d.can.record` | entry |
| `overtime:msg.none` Nothing yet | record | `!o.paid && o.status !== 'rejected'` | allowed: a note on overtime not yet paid |

## recruitment (Recruitment: from a vacancy to the first day) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `recruitment:x.new_requisition` Ask to hire | right | `d.can.raise` | entry |
| `recruitment:x.resend` Change and send again | record | `r.status === 'returned' && r.mine` | entry |
| `recruitment:action.close` Close | record | `(r.status === 'pending' // r.status === 'approved') && (r.mine // d.can.candidates)` | allowed: shown at the stage where it applies (the steps name each stage) |
| `recruitment:x.new_candidate` Add candidate | right | `d.can.add` | entry |
| `recCand:x.next_stage` Next stage | other | `manual && c.status === 'active'` | allowed: shown at the stage where it applies (the steps name each stage) |
| `recCand:x.back_stage` Back a stage | other | `at > 0 && at <= REC_STAGES.indexOf('offer_discussion')` | allowed: shown at the stage where it applies (the steps name each stage) |
| `recCand:x.no_show` Did not come | record | `c.status === 'active'` | allowed: shown at the stage where it applies (the steps name each stage) |
| `recCand:x.hold` Put on hold | record | `c.status === 'active'` | allowed: shown at the stage where it applies (the steps name each stage) |
| `recCand:action.resume` Resume | record | `c.status === 'on_hold'` | allowed: shown at the stage where it applies (the steps name each stage) |
| `recCand:action.upload` Upload | setting | `c.cv` | allowed: offered once a CV is asked for |
| `recCand:x.scorecard` Scorecard | right | `c.can.score` | entry |
| `recCand:rec.score_for` Enter an outside scorecard | setting | `(c.outsideFor // []).length` | entry |
| `recCand:x.make_offer` Make an offer | right | `c.can.offer` | entry |
| `recCand:x.join` Joined: make the employee | right | `c.can.join` | entry |
| `recCand:action.answer` Record the answer | other | `o.letter` | allowed: shown at the stage where it applies (the steps name each stage) |
| `recCand:action.approve` Approve | other | `S.rec && S.rec.can.offerApprove && o.status === 'pending_approval'` | entry |
| `recCand:action.withdraw` Withdraw | other | `'accepted'].indexOf(o.status) >= 0 && c.status !== 'joined' && c.can.edit !== false && c.access === 'hr'` | allowed: shown at the stage where it applies (the steps name each stage) |
| `recCand:field.status` Status | other | `hr` | allowed: shown to HR only (the step Move through the stages) |
| `recCand:x.outside` Outside interviewer | other | `outside` | entry |
| `recCand:action.open_whatsapp` Open WhatsApp | setting | `d.link` | allowed: offered once a message is ready to send |

## recruitment_outside (Outside interviewers) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `recExt:action.link` Link | record | `x.status === 'active'` | allowed: offered while the outside interviewer is active (the step Send the link) |

## recruitment_setup (Recruitment set-up and the hiring report) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `recTemplates:action.new` new | right | `d.can.onboarding` | rights entry |

## pay_setup (Salary set-up: components and statutory rates) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `paySetup:field.in_wages` counts as wages (PF, gratuity) | right | `d.can.components` | rights entry |
| `paySetup:field.from` From | right | `d.can.rates` | rights entry |

## team_attendance (Team attendance) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `teamAttendance:x.document` Supporting document | other | `q.document` | allowed: shown when the request carries a document |
| `teamAttendance:x.notice_choice` Notice-period leave | setting | `q.noticeLeave && d.canAsk` | allowed: asked for leave during notice (the step Notice-period leave) |
| `teamAttendance:x.cancel_leave` Cancel this leave | other | `cancel && q.status === 'approved'` | entry |
| `teamAttendance:x.apply` Ask for leave | setting | `d.canAsk` | allowed: the step Leave names it |

## att_setup (Shifts, work rules, holidays and leave types) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `attSetup:field.grace` grace | right | `d.can.rule` | rights entry |
| `attSetup:action.edit` edit | right | `d.can.rule` | rights entry |
| `attSetup:action.new` new | right | `d.can.shift` | rights entry |
| `attSetup:action.previous` Previous | right | `d.can.shift` | rights entry |
| `attSetup:field.days` days | right | `d.can` | rights entry |
| `attSetup:x.holidays` Holidays | right | `d.can` | rights entry |
| `attSetup:field.status` Status | other | `id` | allowed: asked when changing a saved row |

## pos (Counter sale) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `pos:x.setup` Set up the counter | setting | `d.canSetup` | entry |
| `pos:x.number` Serial number | other | `it.serial` | allowed: asked only for items kept by serial number |
| `pos:x.on_credit` On credit: this customer pays later | other | `S.ps.d.credit` | entry |
| `pos:x.given` Cash given | other | `m === 'cash'` | allowed: asked for cash, to work out the change (the step Take the money) |

## commission (Commission) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `commission:x.agent` agent | right | `d.can.plan` | rights entry |
| `commissionRun:cm.agent_bills` Make the agents' bills | setting | `c.edit` | entry |
| `commissionRun:x.pay` Record the payment | setting | `c.pay` | entry |
| `commissionRun:x.again` Work out again | setting | `c.edit` | entry |

## leads (Leads and follow-ups) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `leads:x.owner` Looked after by | setting | `d.all` | entry |
| `leadView:x.won_value` Worth won | other | `l.partyId` | allowed: shown once a lead is won |
| `leadView:x.record` Record a contact | other | `l.open && d.can.act` | entry |
| `leadView:x.offer` Make a quotation | other | `l.open && d.can.quote` | entry |
| `leadView:x.make_customer` Make a customer | other | `l.canEdit && !l.partyId` | entry |
| `leadView:msg.none` Nothing yet | setting | `a.status === 'planned' && (a.mine // d.all)` | allowed: a note on a planned follow-up with nothing written yet |
| `leadView:x.lost` Mark as lost | other | `l.open && l.partyId` | entry |
| `leadView:x.reopen` Open again | other | `l.stage === 'lost'` | entry |
| `leadView:x.give` Give to | setting | `d.all && l.open` | entry |
| `leadView:x.new_customer` Add as a new customer | right | `d.can.party` | entry |
| `leadView:x.late` Late | other | `list` | allowed: a mark on follow-ups past their day |
| `leadForm:field.state` State | other | `india` | allowed: asked for addresses in India (the step Add a lead names it) |
| `leadForm:x.owner` Looked after by | setting | `!f.id && d.all` | entry |
| `leadForm:action.open` Open | record | `x.id` | entry |
| `custView:x.record` Record a contact | right | `d.can.act` | entry |
| `custView:x.new` Add a lead | right | `d.can.create` | entry |
| `custView:x.offer` Make a quotation | right | `d.can.quote` | entry |
| `custView:x.late` Late | other | `list` | allowed: a mark on follow-ups past their day |

## quotes (Quotations) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `quoteView:x.order` Make the order | other | `q.leadOpen` | entry |
| `quoteForm:field.unit` Unit | other | `c.it.units && c.it.units.length > 1` | allowed: asked only for items with more than one unit |
| `quoteForm:field.description` Description | other | `S.page === 'directBill'` | allowed: drawn on a bill without an order only, never on a quotation |
| `quoteForm:x.line_note` Note under this item (printed) | other | `S.page === 'quoteForm'` | allowed: the step Add the items names it |
| `quoteForm:x.rate` Rupees for one | other | `cur` | entry |

## order (Customer orders) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `orders:ic.make_order` Make the sales order | other | `o.order` | entry |
| `orders:tg.set` Set the targets | setting | `d.canSet` | entry |
| `orderForm:so.again` Order again | record | `'credit_hold'].indexOf(o.status) >= 0` | entry |
| `orderForm:dms.apply` Apply the schemes | setting | `d.canConfirm` | entry |
| `orderForm:x.from` From quotation | other | `canRestore` | allowed: a link back to the quotation on orders made from one |
| `orderForm:field.unit` Unit | other | `c.it.units && c.it.units.length > 1` | allowed: asked only for items with more than one unit |
| `orderForm:field.description` Description | other | `S.page === 'directBill'` | allowed: drawn on a bill without an order only, never on an order |
| `orderForm:x.line_note` Note under this item (printed) | other | `S.page === 'quoteForm'` | allowed: drawn on the quotation form only, never on an order |
| `orderForm:x.rate` Rupees for one | other | `cur` | entry |
| `orderForm:field.supplies_as` Supplies us as | other | `role === 'vendor'` | entry |
| `orderForm:field.selling_rate` Selling rate | setting | `d.canPrice` | entry |

## contracts2 (Agreements and project billing) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `contracts2:x.new_ct` New contract | right | `d.can.create` | rights entry |
| `contractView2:x.raise` Raise prices at renewal by % | setting | `c.every` | allowed: shown only for agreements that bill again and again |
| `contractForm2:x.raise` Raise prices at renewal by % | other | `f.every` | allowed: asked only for agreements that bill again and again |
| `contractForm2:x.arrears` Bill at the end of each period | other | `f.every` | allowed: asked only for agreements that bill again and again |
| `projectBill:x.reach` Reached | record | `m.status === 'planned' && d.can.edit` | entry |
| `projectBill:x.order` Make the order | right | `d.can.order` | entry |
| `projectBill:x.hours` Hours | right | `d.can.edit` | entry |
| `projectBill:x.deal` Billing agreement | right | `d.can.edit` | entry |
| `projectBillForm:x.value` Agreed price, before tax | other | `fix` | allowed: asked only for a fixed price |

## tickets (Tickets) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `tickets:x.new_ticket` New ticket | right | `d.can.create` | rights entry |
| `ticketForm:x.who` Who looks after it | record | `!f.id && d.can.assign` | entry |

## service_jobs (Service jobs) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `serviceJobs:x.new_job` New service job | right | `d.can.create` | rights entry |
| `jobView2:x.ok_by` Who agreed to the estimate | other | `to === 'in_work'` | allowed: asked when starting the work (the step Look and estimate names it) |
| `jobView2:x.got_by` Received by | other | `to === 'handed_over'` | allowed: asked when handing over (the step Bill and hand over names it) |
| `jobForm2:x.visit` Visit on | other | `site` | allowed: asked only for work at the customer's place (the step Plan names it) |
| `jobForm2:field.address` Address | other | `site` | allowed: asked only for work at the customer's place |
| `jobWork2:x.free_why` Why is it free | other | `f.parts.some(function (x) { return x.free; }) && d.job.warranty === 'no_warranty'` | entry |

## deliver (Deliver goods) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `deliver:field.document_ref` Document (file or reference) | other | `p.evidence !== 'none' // p.kind === 'document'` | allowed: asked only for checklist points that need a document or photo |
| `deliver:x.share` Share | other | `share` | allowed: the PDF pop-up: Share shows where the phone can share files, Sent before lists earlier sends (topic Send documents) |
| `deliver:x.sent_before` Sent before | setting | `d.whatsapp` | allowed: the PDF pop-up: Share shows where the phone can share files, Sent before lists earlier sends (topic Send documents) |

## bill (Bills (tax invoices)) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `directBill:field.unit` Unit | other | `c.it.units && c.it.units.length > 1` | allowed: asked only for items with more than one unit |
| `directBill:field.description` Description | other | `S.page === 'directBill'` | allowed: the entry A bill without an order says a description may be added |
| `directBill:x.line_note` Note under this item (printed) | other | `S.page === 'quoteForm'` | allowed: drawn on the quotation form only, never on a bill |

## collect (Collect payments) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `collect:field.advance_gst` For a service at GST (blank for goods: no GST on advances) | setting | `s.advance` | entry |
| `collect:field.into` Into | record | `banks.length > 1` | allowed: asked only when there is more than one bank or cash account |
| `collect:x.share` Share | other | `share` | allowed: the PDF pop-up: Share shows where the phone can share files, Sent before lists earlier sends (topic Send documents) |
| `collect:x.sent_before` Sent before | setting | `d.whatsapp` | allowed: the PDF pop-up: Share shows where the phone can share files, Sent before lists earlier sends (topic Send documents) |

## bounces (Cheques returned) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `bounces:action.bounce` Returned unpaid | setting | `d.canBounce` | entry |

## credit_notes (Credit notes and sales returns) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `creditNotes:action.new` new | other | `hasTile('order') // hasTile('bill') // hasTile('collect')` | entry |
| `creditForm:field.bill` Bill | setting | `x.party` | allowed: asked once the customer is picked |
| `creditForm:msg.reduce_gst` Reduce output GST (the customer reverses the input tax) | other | `b.gstOk` | entry |
| `creditView:field.goes_to` Goes to | other | `d.holdMode === 'choose'` | allowed: asked of the store when the company lets returned goods go straight back to stock; otherwise they wait in quarantine (the step Store counts the goods in) |
| `creditView:action.post` Post | right | `d.canPost` | entry |
| `creditView:icn.their_note` Their note | setting | `d.canCancel` | entry |

## buy (Purchase orders) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `poForm:field.track` Purchase track | setting | `(d.tracks // []).length > 1 && !x.quoteId` | entry |
| `poForm:msg.po_job_work` Job work order: the line is the processed item, the rate is the charge per unit | setting | `d.jobOn` | entry |
| `poForm:x.rate` Rupees for one | other | `cur` | entry |
| `poForm:field.service_basis` Charged | other | `it.kind === 'service'` | allowed: asked for service lines only |
| `poForm:msg.rate_differs` Why this rate differs from the contract | other | `differs // l.rate_override_reason` | entry |
| `poForm:field.supplies_as` Supplies us as | other | `role === 'vendor'` | entry |
| `poForm:field.selling_rate` Selling rate | setting | `d.canPrice` | entry |
| `poView:boe.enter` Enter the bill of entry | other | `o.canBoe` | entry |
| `poView:po.pay_advance` Pay an advance | other | `o.canPayAdvance` | entry |
| `poView:action.dispatch` Mark as sent | other | `!o.sentAt` | allowed: the step 'Send it to the vendor' says to tap Mark as sent; the button goes once the order is marked sent |
| `poView:action.vendor_ack` Vendor acknowledged | other | `!o.ackOn` | allowed: the step 'Follow it up' says to record when the vendor acknowledged; the button goes once it is recorded |
| `poView:vp.staff_promise` Date promised by the vendor | other | `o.status !== 'received' && o.lines.some(function (l) { return l.received < l.qty; })` | entry |
| `poView:so.again` Order again | other | `S.po.canCreate && o.status !== 'draft' && !o.currency && o.type !== 'job_work'` | entry |
| `poView:po.ask_cancel` Ask to cancel | setting | `d.cancelNow` | entry |
| `poView:action.short_close` Close short | setting | `d.canShortClose && ['part_received'].indexOf(o.status) >= 0` | entry |

## serials (Serial numbers) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `serials:x.enter` Enter numbers | right | `d.canSave` | rights entry |
| `serialView:x.rename` Correct the number | setting | `d.canRename` | entry |

## production (Production) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `production:x.new_wo` New work order | right | `d.can.wo` | rights entry |
| `production:x.new_bom` New bill of material | right | `d.can.bom` | rights entry |
| `bomView:x.new_ver` New version | right | `b.canApprove` | rights entry |
| `bomView:action.cancel` cancel | other | `b.canDrop` | entry |
| `woView:field.batch` Batch number | other | `w.batch` | allowed: asked only when the item made is kept by batch |
| `woView:field.expiry` Expiry | other | `w.expiry` | allowed: asked only when the item made is kept with an expiry date |
| `woView:x.backflush` Take the material by the bill, for what is not given yet | other | `need` | allowed: offered only while material is still to be given for the output |

## mrp (Material planning) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `mrp:x.need` Needed | other | `ok` | allowed: the plan's own lines, shown for each item planning lists |
| `mrp:field.qty` Quantity | other | `ok` | allowed: the plan's own lines, shown for each item planning lists |

## rfq (Requests for quotation (RFQ)) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `rfqView:ev.title` Compare and choose | record | `x.quotes.length` | entry |
| `rfqView:action.award` Award | other | `open` | allowed: the step 'Award' is done while the RFQ is open; an awarded or closed RFQ has nothing to award |
| `rfqEval:ev.save_weights` Use these weights | setting | `d.canWeights` | entry |

## contracts (Rate contracts) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `contractForm:action.activate` Activate | other | `edit` | entry |
| `contractForm:field.rate_before_gst` Rate before GST | other | `edit` | entry |

## vendors (Vendors: approval and status) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `vendors:vp.new_vendor` New vendor | setting | `d.canNew` | entry |
| `vendors:vp.register_link` Link for new vendors to register | setting | `d.canLink` | entry |
| `vendorView:field.document` Document | right | `d.canEdit` | rights entry |
| `vendorView:field.reason` Why | right | `d.canEdit` | rights entry |
| `vendorView:vp.new_link` Make a new link (the old one stops) | right | `pt.can` | rights entry |
| `vendorView:msg.none` Nothing yet | right | `d.canEdit` | rights entry |

## debit_notes (Debit notes) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `debitNotes:msg.none` Nothing yet | other | `true` | allowed: a note on an empty list |
| `debitForm:msg.claims_open` Open claims: raise them from Quality claims | setting | `x.partyId` | allowed: a note shown when the vendor has open quality claims |
| `debitForm:msg.goods_back` The goods go back to the vendor from stock | setting | `d.stockOn && l.stocked && x.kind !== 'rate_difference'` | allowed: a note on lines of stocked goods going back (the step Goods back or not names it) |
| `debitForm:dn.serials` Serial numbers going back | other | `l.serial` | entry |
| `debitView:action.post` Post | right | `d.canPost` | entry |
| `debitView:icn.their_note` Their note | setting | `d.canCancel` | entry |

## jobwork (Job work) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `jobwork:action.send_material` Send material | other | `hasTile('jobwork')` | allowed: shown to everyone who has the Job work tile (the step Send material) |
| `jobForm:field.job_order` Job work order | record | `orders.length` | allowed: asked once the vendor has job work orders |

## scores (Vendor scores) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `scores:action.compute_scores` Work out scores | setting | `d.canCompute` | entry |

## issue (Give from store) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `issue:field.unit` Unit | other | `l.units && l.units.length > 1` | entry |

## receive (Receive goods) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `receive:msg.gate_first` Log the arrival at the gate first | record | `o.gates.length` | allowed: a note shown when the order's arrival was logged at the gate (Gate entries topic) |
| `receive:field.challan_qty` On the challan | other | `o.type !== 'service'` | allowed: asked for goods, not for services |
| `receive:field.mfg_date` Made on | other | `l.expiry` | allowed: asked only for items kept with an expiry date |
| `receive:field.expiry` Expiry | other | `l.expiry` | allowed: asked only for items kept with an expiry date |
| `receive:field.coa_ref` CoA reference | other | `l.coa` | allowed: asked only for items that need a certificate of analysis |
| `receive:field.document_ref` Document (file or reference) | other | `p.evidence !== 'none'` | allowed: asked only for checklist points that need a document or photo |

## returns (Return notes) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `returnView:opt.collected` Collected | record | `r.status === 'issued'` | allowed: shown while the return note is issued, until the vendor collects the goods |

## stock_alerts (Stock alerts) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `stockAlerts:alert.critical` Critical: buy now | setting | `d.canAsk && x.level !== 'over'` | entry |
| `stockAlerts:action.ask_to_buy` Ask to buy | setting | `d.canAsk` | entry |

## locations (Locations) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `locations:action.add_inside` Add inside | setting | `d.canCreate && l.kind !== 'bin' && !l.system && l.status !== 'inactive'` | entry |
| `locations:msg.none` Nothing yet | right | `d.canEdit` | rights entry |
| `locations:action.add_place` Add a place | setting | `d.canCreate` | entry |
| `locations:field.branch` Branch | record | `d.branches.length > 1` | allowed: asked only when the company has more than one branch |

## counts (Stock counts) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `counts:x.which` Which items | other | `x.kind === 'cycle_count'` | allowed: the cycle count's own choices, shown once Cycle count is picked |
| `counts:field.category_name` Category | other | `x.kind === 'cycle_count' && x.by === 'category'` | allowed: the cycle count's own choices, shown once By category is picked |
| `counts:x.class` Class | other | `x.kind === 'cycle_count' && x.by === 'class'` | allowed: the cycle count's own choices, shown once By class is picked |
| `counts:x.today` Count today's items | setting | `d.canStart && d.today.length` | entry |
| `counts:x.abc_now` Work out ABC now | setting | `d.canAbc` | entry |
| `countView:pc.check` Check the count | setting | `c.adjustment` | allowed: shown once the count's differences wait as an adjustment |
| `countView:field.reason` Why | other | `a.canCancel` | allowed: the reason asked with Cancel |
| `countView:field.mfg_date` Made on | other | `it.expiry` | allowed: asked only for items kept with an expiry date, for goods found |
| `countView:x.ask_recount` Ask to count again | other | `rev` | entry |

## picks (Pick lists) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `pickView:x.why_batch` Why another batch? | other | `pkLotOff(l)` | allowed: asked only when a batch other than the planned one is taken |
| `pickView:x.give` Give what was picked | other | `k.kind === 'issue'` | allowed: shown on pick lists for issues; a delivery's list is sent from Deliver |
| `pickView:field.qty` Quantity | record | `d.rows.length` | allowed: one box per line of the list |
| `pickView:x.remove` Take this package off | other | `edit && P.pk.length > 1` | allowed: shown only when there is more than one package |

## labels (Labels) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `labels:x.lb_qty` Print the quantity held | other | `L.kind === 'batch'` | allowed: offered only on batch labels |

## putaway (Put away) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `putaway:sc.reason` Why place them here? | other | `sc.canPlace` | allowed: asked only when the storage check lets the goods be placed anyway |

## transfers (Move stock) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `transfers:field.batch` Batch or lot | setting | `r && r.batch` | allowed: asked only for items kept by batch |
| `transfers:field.vehicle` Vehicle number | other | `x.kind === 'to_branch'` | allowed: asked only for goods going to another branch |

## adjustments (Stock adjustments) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `adjustments:field.unit_cost` Cost of one (blank: the average) | other | `l.dir === 'in'` | allowed: asked only for goods found (stock coming in) |
| `adjustments:field.mfg_date` Made on | other | `it.expiry` | allowed: asked only for items kept with an expiry date, for goods found |
| `adjustments:sc.reason` Why place them here? | other | `sc.canPlace` | allowed: asked only when the storage check lets the goods be placed anyway |

## add_stock (Add stock) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `addStock:field.mfg_date` Made on | other | `it.expiry` | allowed: asked only for items kept with an expiry date |
| `addStock:sc.reason` Why place them here? | other | `sc.canPlace` | allowed: asked only when the storage check lets the goods be placed anyway |

## batches (Batches) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `batchView:bt.contacted` Told | setting | `c.recallEdit` | entry |
| `batchView:bt.close_recall` Close the recall | setting | `rc.status === 'open' && c.recallEdit` | entry |

## count (Day-end stock count) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `count:action.open_sheet` Open today's sheet | setting | `d.canCount` | entry |
| `count:field.remark` Remark | other | `edit // l.remark` | allowed: asked on flagged lines while the sheet is open |
| `count:field.correct` Correct this count | setting | `c.status === 'committed' && d.canCount && l.counted` | entry |

## dispose (Returned goods: what to do with them) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `dispose:action.approve` approve | record | `d.canApprove && !a.mine` | entry |
| `dispose:action.decide` Decide | right | `d.canDecide` | rights entry |
| `dispose:field.store` Store | other | `r.action === 'restock'` | allowed: asked only when the goods go back to stock |
| `dispose:field.new_value` Lower value per unit | other | `r.action === 'return_to_vendor'` | allowed: asked only when the goods go back to the vendor |

## inspect (Inspect goods) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `inspect:field.reason` Why | setting | `d.canDeviation` | entry |
| `inspect:field.document_ref` Document (file or reference) | other | `p.evidence !== 'none'` | allowed: asked only for checklist points that need a document or photo |

## lab (Lab samples) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `lab:field.condition` Condition on arrival | record | `s.status === 'dispatched'` | allowed: the lab's steps: asked when the sample arrives |
| `lab:field.report_no` Report number | record | `s.status === 'at_lab'` | allowed: the lab's steps: asked when the report is entered |
| `lab:field.verdict` Verdict | other | `p.kind === 'number' // !p.kind` | allowed: the lab's steps: one per test |
| `lab:field.dispatch_note` Dispatch note | setting | `s.status !== 'to_collect' && (d.canCollect // d.canReport)` | allowed: the lab's steps: shown once the sample has been collected |
| `lab:action.skip_sample` Skip this sample | setting | `d.canOverride && s.status === 'to_collect'` | entry |
| `lab:field.sample_lost` Damaged or lost | setting | `d.canOverride // d.canReport` | entry |
| `lab:action.force_sample` Send to the lab | other | `'skipped'].indexOf(s.decision) >= 0 && s.status === 'none'` | entry |

## claims (Quality claims) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `claims:action.send_vendor` Send to vendor | record | `c.status === 'open'` | allowed: shown while the claim is open |
| `claims:msg.claim_not_billed` Not billed yet: the debit note can be made once the bill is entered | setting | `hasTile('debit_notes') && c.amount` | allowed: a note for people who make debit notes, shown until the goods are billed |

## checklists (Checklists) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `checklistsAll:action.imports` imports | other | `hasTile('imports')` | entry |
| `checklistEdit:field.category_name` Category | other | `x.scope === 'item'` | allowed: shown once a category is picked as the scope |
| `checklistEdit:field.party` Party | other | `x.scope === 'party'` | allowed: shown once a party is picked as the scope |
| `checklistEdit:action.retire` Retire | record | `x.id` | allowed: offered on a saved checklist only |

## supplier_bill (Supplier bills) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `pbills:vp.make_bill` Make the supplier bill | setting | `x.orderId` | entry |
| `pbillForm:field.as_billed` As on the bill | other | `o.currency` | entry |
| `pbillView:action.release` Accept the difference | other | `b.dispute` | entry |
| `pbillView:field.amount` Amount | other | `b.canCancel` | allowed: part of the pop-up of a held bill's difference |

## pay (Pay vendors) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `pay:field.from` From | record | `banks.length > 1` | allowed: asked only when there is more than one bank or cash account |
| `pay:vm.record_refund` Record a refund | setting | `d.canAct` | entry |
| `pay:action.bounce` Returned unpaid | setting | `d.canAct` | entry |
| `pay:field.into` Into | record | `banks.length > 1` | entry |
| `pay:x.share` Share | other | `share` | allowed: the PDF pop-up: Share shows where the phone can share files, Sent before lists earlier sends (topic Send documents) |
| `pay:x.sent_before` Sent before | setting | `d.whatsapp` | allowed: the PDF pop-up: Share shows where the phone can share files, Sent before lists earlier sends (topic Send documents) |

## queue (Payment queue) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `queue:field.from` From | record | `d.banks.filter(function (b) { return b.kind !== 'cash'; }).length > 1` | entry |
| `queue:pq.tick` Pay through the bank file | setting | `d.canPay && !r.held` | entry |
| `queue:field.bank` Bank | record | `d.banks.filter(function (b) { return b.kind !== 'cash'; }).length > 1` | allowed: asked only when there is more than one bank account |

## coa (Chart of accounts) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `coa:x.add_bank` Add a bank account | setting | `d.canBank` | entry |
| `coa:bf.title` Bank file layout | other | `id && b.kind !== 'cash' && b.layout` | entry |
| `coa:bf.standard` Use the standard layout | setting | `s.custom` | entry |

## opening (Opening balances) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `opening:x.post_opening` Post the opening balances | right | `d.canPost` | entry |

## vouchers (Vouchers) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `vouchers:x.new_bill` New expense bill | other | `(S.me.may // {})['fin.voucher.create']` | entry |
| `voucherForm:field.amount` Amount | other | `f.kind === 'contra'` | allowed: asked for a contra (money moved between cash and bank) |
| `voucherForm:field.as_vendor` As the vendor | other | `lk.tdsOn` | allowed: asked when TDS is kept on an expense bill |
| `voucherForm:x.reverse_on` Reverse by itself on | other | `f.kind === 'journal'` | allowed: offered on journals only |
| `voucherForm:field.itc` Input credit | other | `bill` | allowed: asked on expense bills, per line with GST |
| `voucherForm:field.cost_centre` Cost centre | other | `led.costCentre // lk.costCentres.length` | allowed: asked once the company keeps cost centres, or the ledger needs one |
| `voucherView:x.post` Post | right | `d.canEdit` | entry |
| `voucherView:x.repeat` Repeat every month | setting | `d.canRepeat` | entry |
| `voucherView:action.reverse` Reverse | setting | `d.canReverse` | entry |
| `voucherView:action.cancel` cancel | setting | `d.canCancel` | entry |
| `voucherView:x.why` Why is it needed? | setting | `c.canGo // c.canAsk` | entry |
| `voucherView:x.go_ahead` Go ahead | setting | `c.canGo` | entry |
| `voucherView:x.ask_allow` Ask for it to be allowed | setting | `c.canAsk` | entry |

## expense_bills (Expense bills) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `expenseBills:x.new_bill` New expense bill | other | `(S.me.may // {})['fin.voucher.create']` | entry |

## statements (Statements and ageing) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `statements:x.email` Send by e-mail | setting | `r.canEmail` | entry |
| `statements:ms.book` Book the interest (a draft journal) | setting | `d.canBook && d.totalInterest > 0` | entry |

## petty_cash (Petty cash) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `pettyCash:x.pay` Pay from petty cash | setting | `a.mine // d.canTopUp` | entry |
| `pettyCash:x.top_up` Top up | setting | `d.canTopUp && a.float && a.spent > 0` | entry |
| `pettyCash:x.set_up` Set up | setting | `d.canSetUp` | entry |

## tasks (Tasks and projects) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `tasks:x.new_project` New project | right | `d.can.create` | entry |
| `tasks:x.new` New task | right | `d.can.create` | entry |
| `taskView:x.private` Only you see this | other | `t.record` | entry |
| `taskForm:x.project` Project | record | `pj.length` | allowed: asked once there are projects |
| `projectView:x.new` New task | record | `x.status === 'active' && d.can.create` | entry |
| `projectView:x.billing` Billing | setting | `x.canBill` | entry |
| `projectView:x.close_project` Project finished | right | `x.canEdit` | entry |

## messages (Messages) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `talkView:x.members` People | other | `t.record` | entry |
| `talkView:x.older` Show older messages | other | `t.more` | allowed: offered when there are older messages |
| `talkView:x.take_back` Take back | other | `m.canTakeBack` | entry |
| `talkView:x.make_task` Make a task | other | `!m.gone && m.text && wkHas('tasks')` | entry |
| `talkView:x.group_name` Name of the group | other | `t.kind === 'group'` | allowed: asked for groups only (the step Make a group) |
| `talkView:x.leave` Leave the group | other | `t.kind === 'group'` | allowed: offered in groups only |

## announcements (Announcements) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `announcements:x.new` New announcement | right | `d.can` | entry |
| `annView:x.confirm` I have read and understood | other | `a.canConfirm` | allowed: shown on announcements that ask everyone to confirm |
| `annView:x.withdraw` Withdraw | other | `a.canWithdraw` | entry |

## send_docs (Send documents as PDF) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `sendDocs:x.share` Share | other | `share` | allowed: the PDF pop-up: Share shows where the phone can share files, Sent before lists earlier sends (topic Send documents) |
| `sendDocs:x.sent_before` Sent before | setting | `d.whatsapp` | allowed: the PDF pop-up: Share shows where the phone can share files, Sent before lists earlier sends (topic Send documents) |

## records (Documents and licences) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `records:x.new` Add a document | right | `d.can.create` | entry |
| `recordView:x.new_ver` New version | right | `x.canEdit` | entry |
| `recordView:x.back` Bring back | setting | `x.canArchive` | entry |
| `licences:x.new_lic` Add a licence | right | `d.can.create` | entry |
| `licenceView:x.until` Until | other | `k` | allowed: asked with a renewal (the step Renew) |

## reviews (Performance reviews) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `reviews:x.new_cycle` New review cycle | right | `d.can.create` | entry |
| `reviews:x.edit_cycle` Change the cycle | record | `c.status === 'draft' && d.can.create` | entry |
| `reviews:x.open_cycle` Open: make the reviews | record | `c.status === 'draft' && d.can.open` | entry |
| `reviews:x.close_cycle` Close the cycle | record | `c.status === 'open' && d.can.open` | entry |
| `reviews:x.nominate` Put someone forward | right | `d.can.nominate` | entry |
| `reviews:x.new_campaign` New campaign | right | `d.can.campaigns` | entry |
| `reviews:x.pick` Winner | record | `c.status === 'open' && d.can.approve && a.status === 'nominated'` | entry |
| `reviews:x.edit_campaign` Change the campaign | record | `c.status === 'draft' && d.can.campaigns` | entry |
| `reviews:x.nominate_for` Put someone forward for this | record | `c.status === 'open' && d.can.nominate` | entry |
| `reviews:x.pick_go` Choose the winners | record | `c.status === 'open' && d.can.approve && noms.length` | entry |
| `reviews:x.close_campaign` Close the campaign | record | `(c.status === 'open' // c.status === 'decided') && d.can.campaigns` | entry |
| `reviews:x.certificate` Certificate | record | `a.status !== 'nominated'` | entry |
| `reviews:x.pay_how` Pay it | other | `(c ? c.prize === 'cash' : true)` | entry |
| `reviewView:x.actual` Actual | other | `edit` | allowed: Asked only of the person the review waits for, at their own stage (steps 2 and 3 say what to fill) |
| `reviewView:x.comment` Comment | other | `edit` | allowed: Asked only of the person the review waits for, at their own stage (steps 2 and 3 say what to fill) |
| `reviewView:x.strengths` Strengths | other | `a === 'manager'` | allowed: Asked only of the person the review waits for, at their own stage (steps 2 and 3 say what to fill) |
| `reviewView:x.save_draft` Save for later | other | `a !== 'hr'` | entry |
| `reviewView:x.back` Send back to the reviewer | setting | `r.canBack` | entry |

## training (Training) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `training:x.new_session` Plan a session | right | `d.can.manage` | entry |

## workforce (Workforce plan) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `workforce:field.department` Department | record | `d.depts.length > 1` | allowed: Shown only to people who plan more than one department (HR and management), to pick which |
| `workforce:field.note` Note | other | `edit` | allowed: The plan note, asked only while the plan can be changed (step 4) |

## feedback (Feedback and surveys) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `feedback:x.new_survey` New survey | right | `d.can.survey` | entry |
| `feedback:x.answer` Your answer | other | `inbox && f.status !== 'closed'` | allowed: The answer box under feedback not yet closed, for the people it was sent to (step 3) |
| `surveyView:x.edit_survey` Change the survey | right | `s.canEdit` | entry |
| `surveyView:x.open_survey` Open it: tell everyone | setting | `s.canOpen` | entry |
| `surveyView:x.close_survey` Close the survey | setting | `s.canClose` | entry |

## rentals (Rentals) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `rentals:x.new_item` Set up an item for rent | right | `d.can.items` | rights entry |
| `rentals:x.new` New rental | right | `d.can.items` | rights entry |
| `rentalView:action.open` Open | other | `b.orderId` | allowed: Opens the order a bill was made as; shown only beside a bill |
| `rentalView:x.edit` Change the rental | right | `r.can.edit` | rights entry |
| `rentalView:x.hand_over` Hand it over | right | `r.can.out` | rights entry |
| `rentalView:x.bill` Bill up to today | right | `r.can.bill` | rights entry |
| `rentalView:x.take_back` Take it back | right | `r.can.back` | rights entry |
| `rentalView:x.cancel` Cancel the rental | right | `r.can.cancel` | rights entry |

## deployments (Staff at client sites) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `deployments:x.new_site` Add a client site | right | `d.can.sites` | rights entry |
| `deployments:x.site` Site | right | `d.can.sites` | rights entry |
| `deployments:x.deploy` Deploy someone | right | `d.can.deploy` | rights entry |
| `deployments:x.people` People on sites | right | `d.can.deploy` | rights entry |
| `deployments:ctr.make_bill` Make the order for this month | other | `x.amount > 0` | entry |

## fleet (Fleet and trips) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `fleet:flt.new_vehicle` Add a vehicle | right | `d.can.vehicles` | rights entry |
| `fleet:flt.new_trip` Start a trip | right | `d.can.vehicles` | entry |
| `tripView:flt.add_expense` Add what was paid | setting | `c.expense && r.status !== 'cancelled'` | entry |
| `tripView:flt.end` Trip done | setting | `c.trips && r.status === 'open'` | entry |
| `tripView:flt.bill` Bill the freight | setting | `c.bill && r.status === 'done' && r.freight > 0` | entry |
| `tripView:flt.cancel` Cancel the trip | setting | `c.trips && r.status === 'open' && !x.expenses.length` | entry |
| `tripView:flt.odo_end` Odometer at the end | other | `r.odoStart !== ''` | entry |

## client_stock (Client stock) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `clientStock:cs.new_item` Add a client's goods | right | `d.can.items` | rights entry |
| `clientStock:cs.goods_in` Goods in | right | `d.can.items` | entry |
| `clientStock:cs.cancel` Cancel this movement | record | `d.can.cancel && m.status === 'posted'` | entry |
| `clientStock:cs.make_bill` Make the order for this month | other | `x.amount > 0` | entry |

## kitchen (Kitchen orders) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `kitchen:kot.new_recipe` Add a recipe | right | `d.can.cook` | entry |
| `kitchen:kot.new_table` Add a table | right | `d.can.recipes` | entry |
| `kotTable:kot.cancel_dish` Cancel this dish | setting | `c.order && l.status === 'new'` | entry |
| `kotTable:kot.add_dishes` Order dishes | setting | `c.order` | entry |
| `kotTable:kot.bill` Bill the table | setting | `c.bill && x.allServed` | entry |

## bookings (Bookings) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `bookings:res.new_unit` Add a room, table or hall | right | `d.can.units` | entry |
| `bookings:res.show_all` Show finished and cancelled too | right | `d.can.units` | rights entry |
| `bookings:res.book` Book | other | `c` | entry |
| `bookings:res.new` New booking | other | `d.can.book && d.units.some(function (u) { return u.status === 'active'; }) && t !== 'units'` | entry |
| `bookings:bk.pick` Pick to decline together | record | `L.length > 1` | entry |
| `bookings:bk.make` Make a customer | setting | `!x.match` | entry |
| `bookings:bk.decline_ticked` Decline the ticked | record | `L.length > 1` | entry |
| `bookingView:res.check_in` Check in | other | `b.status === 'booked' && b.from <= today` | entry |
| `bookingView:res.check_out` Check out and bill | record | `b.status === 'checked_in'` | entry |
| `bookingView:res.edit` Change the booking | record | `b.status === 'booked'` | entry |

## appointments (Appointments) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `appointments:msg.none` Nothing yet | right | `d.can.setup` | rights entry |
| `appointments:apt.new` New appointment | record | `d.can.book && d.providers.length && d.services.length` | entry |
| `appointments:bk.pick` Pick to decline together | record | `L.length > 1` | entry |
| `appointments:bk.make` Make a customer | setting | `!x.match` | entry |
| `appointments:bk.decline_ticked` Decline the ticked | record | `L.length > 1` | entry |
| `apptView:apt.arrived` Arrived | setting | `c.move && a.status === 'booked' && a.on <= today` | entry |
| `apptView:apt.done` Done and bill | setting | `'arrived'].indexOf(a.status) >= 0 && a.on <= today` | entry |
| `apptView:apt.edit` Change the time | setting | `c.move && a.status === 'booked'` | entry |

## patients (Patients) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `patients:pat.start` Start the visit | right | `d.can.visit` | entry |
| `patients:pat.new` Add a patient | right | `d.can.add` | entry |
| `patientView:pat.new_visit` New visit | setting | `c.visit` | entry |
| `patientView:pat.edit` Change the record | setting | `c.add` | entry |

## courses (Courses and students) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `courses:enr.new_course` Add a course | right | `d.can.setup` | rights entry |
| `courses:enr.new_batch` Start a batch | right | `d.can.setup` | entry |
| `enrBatchView:enr.enrol` Enrol a student | setting | `c.enrol && b.status === 'open' && act.length < b.places` | entry |
| `enrBatchView:enr.mark` Mark a class | setting | `c.attend && act.length` | entry |
| `enrBatchView:enr.complete` Completed | setting | `c.finish && s.status === 'active'` | entry |
| `enrBatchView:enr.certificate` Certificate | record | `s.status === 'completed'` | entry |

## events (Events) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `events:evt.new` New event | right | `d.can.create` | entry |
| `eventView:evt.add_cost` Add from a vendor | setting | `c.cost && open` | entry |
| `eventView:evt.bill_now` Make the order | setting | `c.bill && open && !x.orderNo` | entry |
| `eventView:evt.add_stage` Add a billing stage | setting | `c.bill && open` | entry |

## members (Members and points) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `members:loy.new_plan` Add a plan | right | `d.can.plans` | rights entry |
| `members:loy.find` Find a member | right | `d.can.plans` | rights entry |
| `members:loy.join` Make a member | record | `d.can.join && d.plans.some(function (x) { return x.status === 'active'; })` | entry |
| `memberView:loy.apply` Use on an order | record | `m.orders.length` | entry |

## beats (Beats and schemes) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `beats:dms.new_beat` Add a beat | right | `d.can.beats` | rights entry |
| `beats:dms.new_scheme` Add a scheme | right | `d.can.beats` | rights entry |
| `beats:dms.today` Today's beat | right | `d.can.schemes` | rights entry |
| `beats:dms.check_in` Check in | right | `d.can.visit` | rights entry |

## franchise (Franchisees) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `franchise:frn.new` Add a franchisee | right | `d.can.edit` | entry |
| `franchiseView:frn.report` Enter a month's sales | setting | `c.report && f.status === 'active'` | entry |
| `franchiseView:frn.edit` Change the agreement | setting | `c.edit` | entry |
| `franchiseView:frn.bill` Make the order | setting | `c.report && !r.orderNo && r.amount > 0` | entry |
| `franchiseView:field.status` Status | other | `f` | entry |

## online (Online orders) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `online:ecm.delivered` Delivered | setting | `c.ship` | entry |
| `online:ecm.remit` The courier paid these | setting | `c.remit` | entry |
| `online:ecm.import` Bring in orders | setting | `c.add` | entry |
| `online:ecm.ship` Shipped | setting | `c.ship` | entry |

## settlements (Marketplace payouts) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `settlements:mkp.new` Bring in a settlement | right | `d.can.post` | entry |
| `settlements:mkp.post` Post the matched orders | setting | `c.matched` | entry |

## collections (Collections and policies) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `collections:lend.new_policy` Add a policy | right | `d.can.policies` | entry |
| `collections:lend.renew` Renew | right | `d.can.policies` | rights entry |
| `loanCollect:lend.add_note` Note a call or promise | setting | `c.note` | entry |
| `loanCollect:lend.collect` Money collected | setting | `c.collect && !l.draft` | entry |

## properties (Properties and rent) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `properties:prp.new` Add a property | setting | `c.edit` | entry |
| `properties:prp.fix` Something to repair | setting | `c.edit` | entry |
| `properties:prp.new_listing` List a property | setting | `c.list && d.properties.length` | entry |
| `properties:prp.deal` Deal done | setting | `c.list && x.status === 'open'` | entry |
| `properties:prp.fixed` Done | setting | `c.fix` | entry |
| `properties:prp.new_lease` Let a property | setting | `c.lease && d.properties.length` | entry |
| `properties:prp.bill` Bill the rent due | setting | `c.bill && l.toBill` | entry |

## funds (Donations and funds) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `funds:fund.new` Add a fund | setting | `c.funds` | entry |
| `funds:fund.fy` Financial year (e.g. 2026-27) | setting | `c.funds` | entry |
| `funds:fund.donate` Record a donation | setting | `c.donate && d.funds.some(function (f) { return f.status === 'active'; })` | entry |

## farm (Crops and livestock) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `farm:crp.new_plot` Add a plot | setting | `c.plots` | entry |
| `farm:crp.start` Start a cycle | setting | `c.plots` | entry |
| `cycleView:crp.close` End without a harvest | setting | `c.close && run` | entry |
| `cycleView:crp.input` What was used | other | `kind === 'input'` | entry |
| `cycleView:crp.qty` Quantity | other | `'other_cost'].indexOf(kind) < 0` | entry |
| `cycleView:crp.cost` Cost (₹) | other | `'other_cost'].indexOf(kind) >= 0` | entry |

## weighing (Collection and weighing) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `weighing:wst.new_point` Add a collection point | setting | `c.points` | entry |
| `weighing:wst.rounds` Rounds out today | setting | `c.points` | entry |
| `weighing:wst.back` Back | setting | `c.round` | entry |
| `weighing:wst.new_round` Send out a round | setting | `c.round && d.routes.length` | entry |
| `weighing:wst.weigh` Weigh a load | setting | `c.weigh && d.points.length` | entry |
| `weighing:wst.round` Round | record | `d.rounds.length` | entry |

## formulas (Formulas and batches) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `formulas:bat.new` Add a formula | setting | `c.edit` | entry |
| `formulaView:bat.edit` Change the draft | setting | `c.edit && f.status === 'draft'` | entry |
| `formulaView:bat.new_version` Make a new version | setting | `c.edit && f.status === 'active'` | entry |
| `formulaView:bat.make` Make a batch | setting | `c.make && f.status === 'active'` | entry |
| `batchRecord:bat.done` Done | setting | `s.check` | entry |
| `batchRecord:bat.open_wo` Open the work order | setting | `r.woId` | entry |

## timesheets (Timesheets) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `timesheets:x.not_billed` Not billed | other | `x.date <= d.today && d.projects.length` | allowed: a mark on hours of projects not yet billed |
| `timesheets:x.send` Send these hours | record | `r.status === 'draft' // r.status === 'rejected'` | entry |
| `timesheets:msg.saved` Saved | record | `r.id` | allowed: a note on a saved draft |

## quick_buy (Spot or emergency buy) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `quickForm:field.buyer_user_id` Bought by | other | `!spot` | entry |
| `quickForm:qb.remove` Remove the line | record | `f.lines.length > 1` | entry |
| `quickForm:qb.is_asset` It is equipment kept for years (an asset) | other | `spot && !it` | entry |
| `quickForm:qb.asset_other` Not in the register: say which | other | `other` | entry |
| `quickView:action.take_back` Take back | setting | `c.takeBack && l.outcome === 'issued' && !l.taken_back && l.item_id && l.stocked` | entry |
| `quickView:qb.withdraw` Withdraw | setting | `c.withdraw` | entry |
| `quickView:qb.unblock` Lift the block | setting | `c.unblock` | entry |
| `quickView:field.item` Item | other | `!l.item_id` | entry |
| `quickView:qb.paid_from` Paid from | other | `co` | entry |
| `quickView:qb.why_pay` Turned down by the approver: why the company pays it | other | `co && q.decision === 'turned_down'` | entry |
| `quickView:qb.repay_salary` Repay with salary | right | `S.qv.can.repaySalary` | rights entry |
| `quickView:qb.no_repay` Do not repay | right | `S.qv.can.noRepay` | entry |
| `quickView:qb.send_back` Send back to correct the bill | right | `S.qv.can.sendBack` | entry |
| `quickView:qb.why_repay` Why it is repaid though turned down | other | `q.decision === 'turned_down'` | entry |
| `quickView:qb.turn_down` Turn down | record | `needs qd_c` | allowed: grey until a comment is typed (the approver says why); the Approvals topic's step Add a comment explains it |

## exp_claims (Expense claims) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `expClaims:x.new` New claim | setting | `d.isEmployee` | entry |
| `expClaimForm:x.remove` Remove | record | `f.lines.length > 1` | allowed: offered when a claim has more than one line |
| `expClaimForm:x.bill` Bill | other | `!own` | allowed: asked for each line except your own vehicle |
| `expClaimView:x.withdraw` Withdraw | right | `c.canEdit` | rights entry |
| `expClaimView:x.again` Claim again | record | `c.mine && c.status !== 'draft'` | entry |

## finals (Final statements) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `finals:x.prior` Last year's figures | right | `d.prior.canEdit` | entry |
| `priorYear:x.save_prior` Save last year's figures | right | `d.canEdit` | entry |

## bank_recon (Bank reconciliation) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `bankRecon:x.import` Bring in a statement | right | `d.can.bring` | entry |
| `bankRecon:x.auto` Match automatically | setting | `d.can.match && d.openCount` | entry |
| `bankRecon:x.waiting_post` Entered, waiting to be posted | other | `can.match && !l.voucher` | allowed: a note on lines entered in the books whose voucher is not yet posted |
| `bankRecon:x.enter` Enter in the books | right | `can.mark` | entry |
| `bankRecon:x.unmatch` Take the match off | right | `d.can.mark` | entry |
| `bankRecon:x.finish` Finish the reconciliation | setting | `x.canFinish && !x.beyond` | entry |
| `bankRecon:x.reopen` Reopen | setting | `d.finished && d.can.finish` | entry |
| `bankRecon:x.done` Matched | right | `S.brc.d.can.match` | rights entry |
| `brcImport:x.bring_anyway` Bring in anyway | setting | `r.count && !r.problems.length && !r.needOpening` | allowed: offered once the file is read without problems; it says Bring in anyway when the screen shows warnings first |

## cheques (Cheque register) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `cheques:x.new` Add a post-dated cheque | right | `d.can.add` | entry |
| `cheques:x.hand_over` Cheque date reached: enter the payment | setting | `x.due && (x.direction === 'issued' ? d.can.payment : d.can.receipt)` | entry |
| `cheques:x.give_back` Given back | other | `x.direction === 'received'` | allowed: offered on cheques we received |

## gst_returns (GST returns) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `gstReturns:x.gstin` Our GSTIN | record | `d.gstins.length > 1` | allowed: asked only when the company has more than one GSTIN |
| `gstReturns:x.json` File for the portal | setting | `d.gstin` | entry |
| `gstReturns:x.filed` Mark filed | setting | `d.can.post && d.gstin && !(d.ret && d.ret.r1Arn)` | entry |
| `gstReturns:x.bring_2b` Bring in GSTR-2B (JSON file) | setting | `can.bring && d.gstin` | entry |
| `gstReturns:x.match_2b` Match again | right | `can.match` | entry |
| `gstReturns:x.link` Match with our bill | other | `can.match && l.available` | entry |
| `gstReturns:x.unmatch` Take the match off | other | `can.match && !l.fixed` | entry |
| `gstReturns:x.igst_to_cgst` IGST credit used for CGST | other | `d.so.range.to > d.so.range.from` | allowed: offered when IGST credit can go to CGST or SGST either way |
| `gstReturns:x.post_setoff` Post the set-off | setting | `!done && d.can.post && !(d.q && d.q.on && d.q.close !== d.period)` | entry |
| `gstReturns:x.am_new` Correct a document | right | `a.can` | entry |
| `gstReturns:msg.none` Nothing yet | setting | `x.canDrop` | allowed: a note on an empty list of corrections |
| `gstReturns:x.transfer` Transfer | setting | `x.can && ((d.need && !d.irn) // (d.eway && !d.ewayNo))` | entry |
| `gstReturns:x.irn` E-invoice number (IRN) | setting | `x.can && d.need && !d.irn` | entry |
| `gstReturns:x.eway_no` E-way bill number | setting | `x.can && d.eway && !d.ewayNo` | entry |
| `gstReturns:x.einv_file` File for the e-invoice portal | record | `need.length` | entry |
| `gstReturns:x.eway_file` File for the e-way bill portal | other | `docs.some(function (p) { return p[0].eway && !p[0].ewayNo; })` | entry |
| `gstReturns:field.document` Document | record | `list.length` | allowed: asked once there are documents to correct |
| `gstReturns:x.use_this` Use this | other | `d.can.post && x.total > 0` | entry |
| `gstReturns:x.am_sb` Shipping bill number | other | `k === 'shipping'` | allowed: asked when correcting an export's shipping bill |

## tds_returns (TDS and TCS) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `tdsReturns:x.record` Record a challan | right | `d.can.challan` | entry |
| `tdsReturns:x.cancel` Cancel this challan | record | `c.status === 'posted' && d.can.cancel` | entry |
| `tdsReturns:x.give` Certificate given | other | `d.can.cert && p.partyId` | entry |
| `tdsReturns:x.filed` Mark filed | other | `!f.filed && !f.open` | allowed: offered on a quarter whose challans are all in (the step Quarterly return) |
| `tdsReturns:x.match` Match | right | `d.can.link` | entry |
| `tdsReturns:x.unmatch` Take the match off | right | `d.can.link` | entry |
| `tdsReturns:ecl.remove` Remove | right | `can` | entry |
| `tdsReturns:field.item` Item | right | `can` | entry |
| `tdsReturns:field.customer` Customer | right | `can` | entry |
| `tdsReturns:x.quarter` Quarter | other | `q` | allowed: asked on the quarterly return |
| `tdsReturns:field.rate` Rate | other | `c.kind === 'tcs'` | allowed: asked for TCS codes |
| `tdsReturns:field.document` Document | record | `list.length` | allowed: asked once there are documents to match |

## fixed_assets (Fixed assets) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `fixedAssets:x.transfer` Move | other | `live` | allowed: offered on assets in use |
| `fixedAssets:x.add_opening` Add an asset we already had | right | `d.can.create` | entry |
| `fixedAssets:field.amount` Amount | right | `d.can.create` | rights entry |
| `fixedAssets:x.save_run` Save the run | right | `d.can.run` | entry |
| `fixedAssets:x.post` Post | record | `d.can.runPost && !r.mine` | entry |
| `fixedAssets:x.cancel_run` Cancel this run | other | `(r.status === 'draft' && (r.mine // d.can.runPost)) // (r.status === 'posted' && i === 0 && d.can.runPost)` | entry |
| `fixedAssets:x.scan_found` Scan a tag | setting | `c.canMark` | entry |
| `fixedAssets:x.found` Found | setting | `c.canMark` | entry |
| `fixedAssets:x.new_check` Start a check | right | `d.can.check` | entry |
| `fixedAssets:x.add_class` Add a class | right | `d.can.cls` | entry |
| `fixedAssets:x.add` Add | right | `d.can.cls` | entry |
| `fixedAssets:x.post_all` Post all | record | `t.mine // d.can.post` | entry |
| `fixedAssets:x.labels` Tags to print | other | `S.fa.d.can.edit && st === 'in_use'` | allowed: offered on assets in use, to people who keep assets (the step Asset checks) |

## period_end (Month and year end) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `periodEnd:x.unlock` Open again | record | `d.can.lock && d.status === 'open'` | entry |
| `periodEnd:x.lock` Lock | record | `d.can.lock && d.status === 'open'` | entry |
| `periodEnd:x.spread` Spread a prepaid expense | setting | `c.recur` | entry |
| `periodEnd:x.stop` Stop | setting | `c.recurEdit && x.status !== 'finished'` | entry |
| `periodEnd:x.post` Post | record | `s.can.post && !s.draft.mine` | entry |
| `periodEnd:field.date` Date | record | `s.draft.mine // s.can.post` | allowed: asked on a draft that can be changed |
| `periodEnd:x.new_year` Open the new year | right | `s.can.save` | entry |
| `periodEnd:x.close_go` Close the year | other | `x.can.close && !y.mineLock` | entry |
| `periodEnd:x.unlock_year` Take the lock off | right | `x.can.lock` | entry |
| `periodEnd:x.reopen` Open the year again | record | `y.status === 'closed' && x.can.close` | entry |
| `periodEnd:x.aside_back` Bring the old years back | other | `y.fy === x.aside && x.can.close` | entry |
| `periodEnd:x.grat_save` Bring the provision up to date | other | `g.can.save && Math.abs(g.change) >= 0.5` | allowed: shown when the provision differs from the books (Staff provisions) |

## audit_room (Audit) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `auditRoom:x.open_entry` Open the entry | other | `q.entryId` | allowed: shown on queries about an entry |
| `auditRoom:x.close` Close the query | other | `q.canClose` | entry |
| `auditRoom:x.ask` Raise a query | right | `d.can.ask` | entry |
| `auditRoom:fs.total` Total | setting | `x.canExport` | allowed: a total row on the audit data |
| `auditRoom:x.their` Their balance | setting | `c.confEdit` | entry |
| `auditRoom:x.reply` Record the reply | setting | `c.confEdit && r.id && r.status !== 'to_send'` | entry |
| `auditRoom:x.pack_note` One Excel file for the auditor. | setting | `c.note // c.remark` | allowed: a note on the audit pack |

## budgets (Budgets) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `budgets:x.new` New budget | right | `d.can.edit` | entry |
| `budgets:x.add_cc` Add a cost centre | right | `c.canEdit` | entry |
| `budgetView:x.send` Send for approval | right | `b.canEdit` | entry |
| `budgetView:x.revise` Revise | right | `b.canDecide` | entry |
| `budgetView:x.move` Move between ledgers | other | `b.canMove` | entry |
| `budgetView:action.cancel` cancel | right | `b.canEdit` | entry |

## borrowings (Loans) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `borrowings:x.post_all` Post all | other | `d.can.post && d.waiting.some(function (t) { return t.kind === 'interest' && t.canPost; })` | entry |
| `borrowings:x.new` Add a loan | right | `d.can.create` | rights entry |
| `borrowings:x.int_make` Book this interest | setting | `x.can.entry && x.total` | entry |
| `borView:x.give` Loan given out | right | `b.canEdit` | entry |
| `borView:x.get_in` Instalment received | other | `act && b.can.entry && !wait && b.owed > 0` | entry |
| `borView:x.write_off` Write off | other | `gv` | entry |
| `borView:x.interest` Interest | other | `b.accrued > 0.005` | entry |
| `borView:x.entries` Entries | record | `(b.status === 'draft' // b.status === 'approved') && (b.can.create // b.can.approve)` | entry |
| `borView:action.post` Post | other | `t.canDrop` | entry |
| `borView:x.undo` Undo the last entry | other | `b.canUndo` | entry |
| `borForm:x.tds` TDS on interest | setting | `d.tdsOn` | allowed: asked when TDS is switched on |
| `borForm:x.emi` Instalment (blank = worked out) | other | `f.method === 'emi'` | allowed: asked for EMI loans |
| `borForm:x.principal` Principal | other | `money2` | allowed: asked for that kind of entry |
| `borForm:x.interest` Interest | other | `kind === 'repayment'` | allowed: asked on a repayment |
| `borForm:x.charges` Charges | other | `money2` | allowed: asked for that kind of entry |
| `borForm:x.tds_kept` TDS kept back | other | `kind === 'repayment' && gv` | allowed: asked on a repayment of a loan we gave |
| `borForm:x.rate` Interest % a year | other | `kind === 'rate_change'` | allowed: asked for a change of rate |
| `borForm:x.keep` What stays the same | other | `(kind === 'rate_change' // kind === 'prepayment') && b.method === 'emi'` | allowed: asked for a change of rate or an early payment on an EMI loan |

## investments (Investments) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `investments:x.post_all` Post all | other | `d.can.post && d.waiting.some(function (t) { return t.kind === 'interest' && t.canPost; })` | entry |
| `investments:x.new` Add an investment | right | `d.can.create` | rights entry |
| `investments:x.int_make` Book this interest | setting | `x.canBook && x.total` | entry |
| `ivView:x.buy` Buy | right | `b.canEdit` | entry |
| `ivView:x.entries` Entries | other | `b.canCancel` | entry |
| `ivView:action.post` Post | other | `t.canDrop` | entry |
| `ivView:x.undo` Undo the last entry | other | `b.canUndo` | entry |
| `ivView:x.permanent` The fall is not temporary | other | `k === 'price' && !b.current` | allowed: asked with a market price below cost on a long-term investment |
| `ivForm:x.rate` Interest % a year | other | `earns` | allowed: asked for investments that earn interest |
| `ivForm:x.op_interest` Interest to receive that day | other | `earns` | allowed: asked for investments that earn interest |

## forex (Foreign currency) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `forex:x.receive` Money received | right | `d.can.receive` | entry |
| `forex:x.pay` Money paid | right | `d.can.pay` | entry |
| `forex:x.reval_make` Make the journal | other | `x.can && Math.abs(x.gain) >= 0.01 && !x.missing.length` | entry |

## consol (Consolidated accounts) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `consol:x.add` Add a company | right | `x.can.edit` | entry |
| `consol:x.new_adj` Add an adjustment | right | `x.can.edit` | entry |
| `consol:action.edit` edit | record | `a.status === 'draft' && x.can.adj` | entry |
| `consol:action.cancel` cancel | right | `x.can.adj // x.can.approve` | entry |
| `consol:icon.check_circle:csApprove` check_circle csApprove | right | `a.canApprove` | entry |

## mis (Management reports) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `mis:x.split` Split by | record | `x.splits.length` | allowed: offered on figures that can be split |
| `mis:msg.none` Nothing yet | record | `w.mine` | allowed: a note when nothing is saved yet |

## reset_system (Reset to blank) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `resetSystem:x.drop` Do not reset | other | `t` | allowed: offered once the backup is made, to stop the reset |

## verify_parties (Verify) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `verifyParties:action.retrieve` Retrieve | setting | `d.canRetrieve` | entry |

## party (Parties (customers and vendors)) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `parties:kd.title` Kinds of business | other | `S.me && S.me.kinds` | entry |
| `parties:cg.title` Shared credit limits | other | `S.me && S.me.creditGroups` | entry |
| `partyForm:field.email` Email | other | `isMail` | allowed: asked for e-mail contacts |
| `partyForm:field.whatsapp` WhatsApp | other | `pt.channel === 'mobile'` | allowed: asked for mobile numbers |
| `partyForm:field.roles` This party is | setting | `x.verification !== 'verified' && can.verify && !x.createdByMe` | allowed: shown while the party waits for verification, to people who verify it |
| `partyForm:field.state` State | other | `india` | allowed: asked for addresses in India |
| `partyForm:field.salesperson` Salesperson | record | `d.priceLists.length > 1` | allowed: asked once there is more than one price list |
| `partyForm:field.agent` Agent (who brought the customer) | setting | `d.agents && d.agents.length` | entry |
| `partyForm:field.status` Status | record | `cu.id` | allowed: asked once the customer is saved |
| `partyForm:field.min_shelf_life_pct` Least shelf life left (%) | setting | `d.expOn` | allowed: asked when batches and expiry are switched on |
| `partyForm:field.credit_group` Shared credit limit | setting | `(d.creditGroups // []).length // cu.credit_group_id` | entry |
| `partyForm:pt.add` Add a payment term | right | `can.credit && d.can.term` | entry |
| `partyForm:field.tds` TDS section | other | `india && (partOn('accounts') // partOn('bills'))` | allowed: asked for vendors in India (Credit limit, payment days, TDS) |
| `partyForm:msg.arch_party_active` Set the customer and vendor status to inactive first | right | `can.create` | allowed: the archive banner or button (Archive topic) |
| `partyForm:pv.account_again` Account number again | other | `changed` | entry |
| `partyForm:action.restore` restore | other | `canRestore` | allowed: the archive banner or button (Archive topic) |
| `partyForm:dx.expires_on` Valid until | other | `S.pd && S.pd.can && (S.pd.can.party // S.pd.can.create // S.pd.can.customer // S.pd.can.vendor // S.pd.can.verify)` | entry |
| `partyForm:action.retrieve` Retrieve | setting | `d.canRetrieve && !f.noFile` | allowed: shown on documents with a file, to people who may open party files |
| `partyForm:pv.read_again` Read the files again | other | `d.documents.some(function (f) { return f.read && (f.read.status === 'pending' // f.read.status === 'unreadable'); })` | entry |
| `partyForm:dx.ask` Ask to carry on | other | `!ex && d.expiryMode !== 'off'` | entry |
| `partyForm:dx.label` What the document is | other | `f.kind === 'other'` | allowed: asked for documents of the kind Other |
| `creditGroups:cg.new` New shared limit | right | `d.canEdit` | entry |
| `creditGroups:field.credit_limit` Credit limit | right | `d.canEdit` | entry |
| `creditGroups:field.status` Status | record | `g.id` | allowed: asked when changing a saved limit |
| `kinds:kd.rename` Rename | right | `d.canEdit` | entry |

## item (Items) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `items:rp.apply` Change these prices | record | `ch.length` | entry |
| `items:rp.preview` See the new prices | record | `needs rp_pct` | entry |
| `itemForm:field.tax_follows_hsn` Take the GST rate from the HSN code | setting | `!isNew && d.canTax` | entry |
| `itemForm:field.rate` Rate | setting | `d.canPrice` | entry |
| `itemForm:field.warranty_months` Warranty (months) | setting | `d.canFloor // isNew` | entry |
| `itemForm:field.reorder_level` Reorder when stock falls to | setting | `d.stockOn && partOn('stores') && i.kind !== 'service'` | entry |
| `itemForm:field.shelf_life_days` Shelf life (days) | setting | `d.expOn` | entry |
| `itemForm:field.inspect_on_arrival` Inspect on arrival | setting | `d.qcOn && partOn('receiving') && i.kind !== 'service'` | entry |
| `itemForm:field.count_method` Day-end count by | setting | `d.stockOn && partOn('stores')` | entry |
| `itemForm:field.coa_required` Certificate of Analysis with every delivery | other | `partOn('receiving')` | entry |
| `itemForm:field.lab_testable` Can be sent to the lab | setting | `d.qcOn && partOn('receiving')` | entry |
| `itemForm:field.checklist` Checklist | record | `!isNew` | allowed: shown once the item is saved |
| `itemForm:it.copy` Copy as a new item | setting | `!i.archived && (isNew // d.canEdit // d.canTax)` | entry |
| `itemForm:field.from_store` Store | record | `d.locations.length > 1` | allowed: asked when there is more than one store |
| `itemForm:msg.approved` Approved | other | `canRestore` | allowed: the archive banner or button (Archive topic) |
| `itemForm:vi.move_up` Move up | other | `can && k > 0` | entry |
| `itemForm:vi.none_yet` No vendor is linked to this item yet | right | `can` | entry |
| `itemForm:field.mfg_date` Made on | setting | `d.expOn` | entry |
| `itemForm:field.expiry` Expiry | other | `exp` | allowed: asked for items kept with an expiry date |

## hsn (GST rates) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `hsn:msg.none` Nothing yet | right | `d.canEdit` | allowed: a note on an empty list |

## categories (Item categories) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `categories:field.name` Name | right | `d.canEdit` | entry |
| `categories:sc.attr_title` Details for this category | record | `c.id` | allowed: shown once the category is saved (the step Details for this category) |
| `catDetails:sc.attr_choices` Choices (comma-separated) | other | `x.kind === 'choice'` | allowed: asked for details of the kind Choice |

## imports (Import from Excel) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `imports:action.import_rows` Import the correct rows | other | `res.checked && res.ok` | allowed: the step Correct or import names it |

## employees (Employees) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `employees:tr.complete` Complete the joining | other | `!t.joinedId` | allowed: the step Joining from a group company names it |
| `employees:tr.take_over` Take over leave, loans and gratuity | other | `t.settled` | allowed: the step Joining from a group company names it |
| `employeeForm:action.move` Move | right | `can.move` | entry |
| `employeeForm:action.record_exit` Record exit | right | `can.exit` | entry |
| `employeeForm:field.position` Position | record | `isNew` | allowed: asked when adding an employee |
| `employeeForm:action.verify_bank` Bank details checked | right | `can.bank` | entry |
| `employeeForm:field.sign_in` Signing in | record | `e.status !== 'exited' && (isNew ? can.create : can.edit)` | entry |
| `employeeForm:action.new_secrets` New one-time PIN and password | record | `can.access && e.status !== 'exited'` | entry |
| `employeeForm:lk.link` Link a sign-in that exists | setting | `can.access && !e.access && (e.linkable // []).length` | entry |
| `employeeForm:lk.unlink` Unlink the sign-in | setting | `can.access && e.access && e.status !== 'exited'` | entry |
| `employeeForm:action.nominees` Nominees | record | `can.edit && e.status !== 'exited'` | entry |
| `employeeForm:action.issue_asset` Issue | record | `can.assets && e.status !== 'exited'` | entry |
| `employeeForm:x.salary` Salary | right | `can.salary` | entry |
| `employeeForm:x.canteen` Canteen and facilities | right | `can.facility` | entry |
| `employeeForm:action.recovery_short` Recovery | record | `can.recover && e.status !== 'exited'` | entry |
| `employeeForm:x.suspend` Suspend | record | `can.suspend && e.status === 'active'` | entry |
| `employeeForm:x.reinstate` End suspension | record | `can.suspend && e.status === 'suspended'` | entry |
| `employeeForm:action.retrieve` Retrieve | other | `canOpen` | allowed: shown on documents you may open |
| `employeeForm:field.access` Who can see it | other | `showAccess` | allowed: shown on documents HR shares |
| `employeeForm:action.return_asset` Returned | other | `canReturn && on` | allowed: shown on assets still with the person |
| `employeeForm:x.on_letter` On the experience letter | setting | `d.canLetter` | entry |
| `employeeForm:field.comment` Comment | right | `s.canDecide` | rights entry |

## org_chart (Org chart, designations and positions) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `orgChart:field.hide_off_jobs` Hide job-role designations that are off | right | `x.canEdit` | entry |
| `orgChart:action.edit` edit | right | `x.canEdit` | entry |
| `orgChart:action.new_position` New position | right | `d.canEdit` | entry |
| `orgChart:field.status` Status | other | `id` | allowed: asked when changing a saved row |
| `orgChart:field.band_min` Salary band from (CTC a year) | setting | `x.canBand` | entry |
| `orgChart:oc.put_on_top` Put it at the top of the chart | other | `d.canApprove && others.length && (!id // n.reportsTo)` | entry |
| `jdView:jd.edit` Edit the job description | right | `d.canEdit` | entry |

## work_sites (Work sites) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `workSites:field.people` people | right | `d.canEdit` | entry |
| `workSites:field.work_site` Work site | right | `d.canEdit` | entry |
| `workSites:field.status` Status | other | `id` | allowed: asked when changing a saved site |

## company (Company) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `company:action.remove_logo` Remove logo | other | `S.me.logo` | allowed: shown once a logo is uploaded (the step Logo and colours) |
| `company:action.logo_colours` Use the logo's colours | other | `S.me.logo` | allowed: shown once a logo is uploaded (the step Logo and colours) |
| `company:tab.from_logo` Make it from the logo | other | `S.me.logo` | entry |
| `company:tab.remove` Remove the icon | other | `t.icon` | entry |

## users (Users and access) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `users:action.new` new | right | `d.canEdit` | entry |
| `users:dash.card_title` Dashboards | right | `d.canEdit` | rights entry |
| `users:co.others` People in other group companies | setting | `d.canReset` | entry |
| `users:field.status` Status | other | `id` | allowed: asked when changing a saved user |
| `users:lk.pick_emp` Employee with no sign-in | setting | `(d.noSignIn // []).length` | entry |
| `users:lk.make` Make an employee record | setting | `d.canMakeEmployee` | entry |
| `access:action.update` Update | record | `needs dash_acc_why` | entry |

## settings (Settings and approval limits) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `settings:settings.only_changed` Only the ones changed here | other | `nCh` | entry |

## numbers (Document numbers) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `numbers:msg.saved` Saved | right | `d.canEdit` | allowed: a note after saving |

## switches (Modules) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `modules:field.always_on` Always on | setting | `d.canSwitch` | allowed: shown to DigiTrans, who switch modules on and off |
| `modules:pf.make_main` Make it the main profile | other | `pick !== cur` | entry |
| `modules:pf.add` Add as another profile | other | `pick !== cur && !isOther` | entry |
| `modules:pt.update` Update | record | `needs pt_reason` | entry |

## group_entities (Group companies and branches) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `groups:co.add_as` Add as a company here | other | `S.cod && S.cod.canAdd` | entry |
| `groups:msg.none` Nothing yet | right | `d.canEdit` | rights entry |
| `groups:co.add` Add a group company here | right | `d.canEdit` | entry |
| `groups:ic.company_here` Company in this DigiTrans | setting | `d.companies && d.companies.length` | entry |
| `groups:co.go` Work in this company | setting | `!x.current && x.canWork` | entry |
| `branches:field.name` Name | right | `d.canEdit` | entry |

## group_balances (Trading with group companies and group balances) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `groupBalances:ic.settle` Record a settlement | setting | `d.canSettle && (g.weOwe > 0.005 // g.theyOwe > 0.005)` | entry |

## stores_dash (Stores dashboard and stock reports) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `storesDash:sd.reports` Stock reports | other | `hasTile('registers')` | entry |

## dashboards (Dashboards) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `dash:dash.full` Open the full Stores dashboard | setting | `d.full` | entry |
| `dash:dash.people` People's dashboards | setting | `d.canLock && !ed` | entry |
| `dash:dash.open` Open the screen | other | `w.open` | entry |
| `dash:dash.more` {n} more | other | `w.kind === 'list' && w.open && n > rows.length && rows.length` | entry |
| `dashFor:action.update` Update | record | `needs dash_acc_why` | entry |

## group_report (Group report) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `groupReport:gr.open` Open this company | setting | `c.canOpen && !c.current` | allowed: shown on companies where you also work (the step Each company) |

## exits (Exits: separation, clearance and the full and final settlement) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `exitDetail:x.accept` Accept | setting | `c.accept` | entry |
| `exitDetail:x.approve` Approve and set the last day | setting | `c.decide` | entry |
| `exitDetail:x.extend` Extend the notice | setting | `c.extend` | entry |
| `exitDetail:x.withdraw` Withdraw the resignation | setting | `c.withdraw` | entry |
| `exitDetail:x.revoke` Cancel the separation | setting | `c.revoke` | entry |
| `exitDetail:x.calculate` Work out the settlement | setting | `c.settle` | entry |
| `exitDetail:x.settlement` Full and final settlement | setting | `s.runId` | allowed: a link to the settlement once it is worked out |
| `exitDetail:x.clear` Cleared | record | `r.mine` | allowed: shown on clearance rows of your own department (the step Clearance) |
| `exitDetail:action.new` new | setting | `c.decide // (S.me && S.me.can && S.me.can.waive)` | allowed: adding a clearance row, shown to HR (the step Clearance) |
| `exitDetail:x.interview` Exit interview | setting | `c.addItem` | entry |
| `exitDetail:tr.letter` Transfer letter | setting | `c.transfer` | entry |
| `exitDetail:x.relieving` Relieving letter | setting | `c.letters` | entry |
| `exitDetail:x.experience` Experience letter | setting | `c.experience` | entry |
| `exitDetail:x.shortfall` Notice not served | other | `s.route === 'notice' && s.kind !== 'transfer'` | allowed: shown when notice was not served in full (the step Notice or at once) |

## my_exit (Resign) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `myExit:x.withdraw` Withdraw the resignation | right | `g.can.withdraw` | entry |
| `myExit:x.relieving` Relieving letter | right | `g.can.letters` | entry |
| `myExit:x.experience` Experience letter | right | `g.can.experience` | entry |

## statutory (Statutory returns and bonus) — done

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `statutory:x.bonus_calc` Work out the bonus | other | `b.run` | allowed: offered once a bonus run exists (the step Bonus) |

## Pages no topic names


