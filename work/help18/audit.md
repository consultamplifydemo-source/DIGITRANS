# Help audit

Controls drawn only under a condition, by Help topic (pages from `HELP_TOPICS[].pages`). Kinds: right 110, module 0, setting 130, record 64, other 178.

## notices (Notices)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `notices:action.mark_read` Mark all as read | other | `rows.some(function (n) { return n.unread; })` | — |

## my_profile (My profile)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `myProfile:action.nominees` Nominees | record | `!locked` | — |
| `myProfile:signin.new_pin` New PIN (6 digits) | other | `kind === 'pin'` | — |
| `myProfile:action.return_asset` Returned | other | `canReturn && on` | — |

## request (Ask to buy)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `requestForm:field.non_catalogue` Not in the list (describe it) | setting | `d.nonCatalogue` | — |
| `requestForm:field.pick_item` Pick the item | setting | `!l.item_id && d.canBuy && r.open` | — |
| `requestForm:action.confirm_service` Confirm service done | setting | `l.confirmOn && (r.byMe // d.canReceive)` | — |
| `requestForm:action.acknowledge` Acknowledge | record | `r.status === 'approved'` | — |
| `requestForm:action.add_quote` Add a quote | setting | `open && d.canBuy && q.status === 'received'` | — |
| `requestForm:action.rfq` rfq | setting | `d.canRfq && !(r.rfqs // []).some(function (x) { return ['draft', 'issued', 'evaluation'].indexOf(x.status) >= 0; })` | — |

## approve (Approvals: Waiting for you)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `approvals:action.open` Open | other | `(a.waiver // a.expiry)` | — |

## my_attendance (Attendance: check in and out)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `attendance:x.leaving_now` Leaving now | other | `pm.window === 'mid_day' && !pm.out` | — |
| `attendance:x.back_now` Back now | other | `pm.window === 'mid_day' && pm.out && !pm.back` | — |
| `attendance:action.withdraw` Withdraw | other | `mine && (q.status === 'pending' // (q.status === 'approved' && q.from > S.att.today))` | — |
| `attendance:x.photo` Photo | setting | `r.inPhoto` | — |
| `attendance:x.void_out` Void the check-out | setting | `d.canVoid && !r.voided && r.out` | — |
| `attendance:x.void` Void | setting | `d.canVoid && !r.voided` | — |

## my_leave (Leave: ask for days off)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `leave:x.withdraw` Withdraw | other | `canWithdraw` | — |
| `leave:x.cancel_leave` Cancel this leave | other | `canCancel` | — |
| `leave:field.employee` Employee | other | `forEmp === true` | — |
| `leave:x.document` Supporting document | other | `q.document` | — |
| `leave:x.notice_choice` Notice-period leave | setting | `q.noticeLeave && d.canAsk` | — |
| `leave:x.apply` Ask for leave | setting | `d.canAsk` | — |
| `leave:field.days` days | right | `d.can` | — |
| `leave:x.types` Leave types | right | `d.can` | — |

## my_pay (My pay: payslips, loans and tax)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `myPay:x.ask_loan` Ask for a loan or advance | setting | `d.salary` | — |

## payroll (Payroll: run, check, release, post and pay)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `payroll:x.recalculate` Calculate again | setting | `c.calc` | — |
| `payroll:x.approve` Approve payroll | setting | `c.approve` | — |
| `payroll:x.authorise` Release payslips | setting | `c.authorise` | — |
| `payroll:x.post` Post to accounts | setting | `c.post` | — |
| `payroll:x.bank_file` Bank file | setting | `'paid'].indexOf(r.status) >= 0 && (c.pay // c.dues)` | — |
| `payroll:x.mark_paid` Record salary paid | setting | `c.pay` | — |
| `payroll:x.checks` Points to check | setting | `c.cancel` | — |
| `payroll:x.pay_dues` Pay dues | setting | `!x.paid && c.dues` | — |
| `payroll:action.skip` Skip | other | `hrView && can.skip && i.status === 'scheduled'` | — |
| `payroll:action.pay_out` Pay out | other | `hrView && can.pay && a.status === 'sanctioned'` | — |
| `payroll:action.waive` Waive | other | `hrView && can.waive && a.status === 'running'` | — |
| `payroll:x.withdraw` Withdraw | other | `!hrView && !decide && a.status === 'pending'` | — |
| `payroll:action.verify` Verify | record | `t.status === 'submitted'` | — |

## overtime (Overtime)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `overtime:x.record_ot` Record overtime | right | `d.can.record` | — |
| `overtime:msg.none` Nothing yet | record | `!o.paid && o.status !== 'rejected'` | — |

## recruitment (Recruitment: from a vacancy to the first day)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `recruitment:x.new_requisition` Ask to hire | right | `d.can.raise` | — |
| `recruitment:action.close` Close | record | `(r.status === 'pending' // r.status === 'approved') && (r.mine // d.can.candidates)` | — |
| `recruitment:x.new_candidate` Add candidate | right | `d.can.add` | — |
| `recCand:x.next_stage` Next stage | other | `manual && c.status === 'active'` | — |
| `recCand:x.back_stage` Back a stage | other | `at > 0 && at <= REC_STAGES.indexOf('offer_discussion')` | — |
| `recCand:x.no_show` Did not come | record | `c.status === 'active'` | — |
| `recCand:x.hold` Put on hold | record | `c.status === 'active'` | — |
| `recCand:action.resume` Resume | record | `c.status === 'on_hold'` | — |
| `recCand:action.upload` Upload | setting | `c.cv` | — |
| `recCand:x.scorecard` Scorecard | right | `c.can.score` | — |
| `recCand:x.make_offer` Make an offer | right | `c.can.offer` | — |
| `recCand:x.join` Joined: make the employee | right | `c.can.join` | — |
| `recCand:action.answer` Record the answer | other | `o.letter` | — |
| `recCand:action.approve` Approve | other | `S.rec && S.rec.can.offerApprove && o.status === 'pending_approval'` | — |
| `recCand:action.withdraw` Withdraw | other | `'accepted'].indexOf(o.status) >= 0 && c.status !== 'joined' && c.can.edit !== false && c.access === 'hr'` | — |
| `recCand:field.status` Status | other | `hr` | — |
| `recCand:action.open_whatsapp` Open WhatsApp | setting | `d.link` | — |

## recruitment_outside (Outside interviewers)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `recExt:action.link` Link | record | `x.status === 'active'` | — |

## recruitment_setup (Recruitment set-up and the hiring report)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `recTemplates:action.new` new | right | `d.can.onboarding` | — |
| `recReport:x.salary` Salary | right | `can.salary` | — |
| `recReport:x.canteen` Canteen and facilities | right | `can.facility` | — |
| `recReport:action.recovery_short` Recovery | record | `can.recover && e.status !== 'exited'` | — |
| `recReport:x.suspend` Suspend | record | `can.suspend && e.status === 'active'` | — |
| `recReport:x.reinstate` End suspension | record | `can.suspend && e.status === 'suspended'` | — |
| `recReport:x.next` Next | other | `HELP.step < n - 1` | — |
| `recReport:x.terms_here` Terms used here | other | `x` | — |
| `recReport:x.open_flow` Open this flowchart | other | `t` | — |

## pay_setup (Salary set-up: components and statutory rates)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `paySetup:field.in_wages` counts as wages (PF, gratuity) | right | `d.can.components` | — |
| `paySetup:field.from` From | right | `d.can.rates` | — |

## att_setup (Shifts, work rules, holidays and leave types)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `attSetup:field.grace` grace | right | `d.can.rule` | — |
| `attSetup:action.edit` edit | right | `d.can.rule` | — |
| `attSetup:action.new` new | right | `d.can.shift` | — |
| `attSetup:action.previous` Previous | right | `d.can.shift` | — |
| `attSetup:field.status` Status | other | `id` | — |

## pos (Counter sale)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `pos:x.setup` Set up the counter | setting | `d.canSetup` | — |
| `pos:x.number` Serial number | other | `it.serial` | — |
| `pos:x.given` Cash given | other | `m === 'cash'` | — |

## commission (Commission)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `commission:action.new` new | right | `d.can.plan` | — |
| `commissionRun:x.pay` Record the payment | setting | `c.edit` | — |
| `commissionRun:x.again` Work out again | setting | `c.edit` | — |

## leads (Leads and follow-ups)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `leads:x.late` Late | other | `list` | — |
| `leads:x.owner` Looked after by | setting | `d.all` | — |
| `leadView:x.won_value` Worth won | other | `l.partyId` | — |
| `leadView:x.record` Record a contact | other | `l.open && d.can.act` | — |
| `leadView:x.offer` Make a quotation | other | `l.open && d.can.quote` | — |
| `leadView:x.make_customer` Make a customer | other | `l.canEdit && !l.partyId` | — |
| `leadView:msg.none` Nothing yet | setting | `a.status === 'planned' && (a.mine // d.all)` | — |
| `leadView:x.lost` Mark as lost | other | `l.open && l.partyId` | — |
| `leadView:x.reopen` Open again | other | `l.stage === 'lost'` | — |
| `leadView:x.give` Give to | setting | `d.all && l.open` | — |
| `leadView:x.new_customer` Add as a new customer | right | `d.can.party` | — |
| `leadForm:field.state` State | other | `india` | — |
| `leadForm:x.owner` Looked after by | setting | `!f.id && d.all` | — |
| `leadForm:action.open` Open | record | `x.id` | — |
| `custView:x.record` Record a contact | right | `d.can.act` | — |
| `custView:x.new` Add a lead | right | `d.can.create` | — |
| `custView:x.offer` Make a quotation | right | `d.can.quote` | — |

## quotes (Quotations)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `quoteView:x.order` Make the order | other | `q.leadOpen` | — |

## order (Customer orders)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `orders:ic.make_order` Make the sales order | other | `o.order` | — |
| `orders:x.from` From quotation | other | `o && o.quote` | — |
| `orderForm:field.customer` Customer | record | `'credit_hold'].indexOf(o.status) >= 0` | — |
| `orderForm:action.send` send | setting | `d.canConfirm` | — |
| `orderForm:field.unit` Unit | other | `c.it.units && c.it.units.length > 1` | — |
| `orderForm:x.line_note` Note under this item (printed) | other | `S.page === 'quoteForm'` | — |

## contracts2 (Agreements and project billing)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `contracts2:x.new_ct` New contract | right | `d.can.create` | — |
| `contractView2:x.raise` Raise prices at renewal by % | setting | `c.every` | — |
| `contractForm2:x.raise` Raise prices at renewal by % | other | `f.every` | — |
| `contractForm2:x.arrears` Bill at the end of each period | other | `f.every` | — |
| `projectBill:x.reach` Reached | record | `m.status === 'planned' && d.can.edit` | — |
| `projectBill:x.order` Make the order | right | `d.can.order` | — |
| `projectBill:x.hours` Hours | right | `d.can.edit` | — |
| `projectBill:x.deal` Billing agreement | right | `d.can.edit` | — |
| `projectBillForm:x.value` Agreed price, before tax | other | `fix` | — |

## tickets (Tickets)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `tickets:x.new_ticket` New ticket | right | `d.can.create` | — |
| `ticketForm:x.who` Who looks after it | record | `!f.id && d.can.assign` | — |

## service_jobs (Service jobs)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `serviceJobs:x.new_job` New service job | right | `d.can.create` | — |
| `jobView2:x.ok_by` Who agreed to the estimate | other | `to === 'in_work'` | — |
| `jobView2:x.got_by` Received by | other | `to === 'handed_over'` | — |
| `jobForm2:x.visit` Visit on | other | `site` | — |
| `jobForm2:field.address` Address | other | `site` | — |
| `jobWork2:x.free_why` Why is it free | other | `f.parts.some(function (x) { return x.free; }) && d.job.warranty === 'no_warranty'` | — |

## collect (Collect payments)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `collect:field.advance_gst` For a service at GST (blank for goods: no GST on advances) | setting | `s.advance` | — |
| `collect:field.into` Into | record | `banks.length > 1` | — |

## bounces (Cheques returned)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `bounces:action.bounce` Returned unpaid | setting | `d.canBounce` | — |

## credit_notes (Credit notes and sales returns)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `creditNotes:action.new` new | other | `hasTile('order') // hasTile('bill') // hasTile('collect')` | — |
| `creditForm:field.bill` Bill | setting | `x.party` | — |
| `creditForm:msg.reduce_gst` Reduce output GST (the customer reverses the input tax) | other | `b.gstOk` | — |
| `creditView:field.goes_to` Goes to | other | `d.holdMode === 'choose'` | — |
| `creditView:action.post` Post | right | `d.canPost` | — |
| `creditView:msg.saved` Saved | setting | `d.canCancel` | — |

## buy (Purchase orders)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `poForm:field.track` Purchase track | setting | `(d.tracks // []).length > 1 && !x.quoteId` | — |
| `poForm:field.emergency_consequence` What happens if this is not bought now | other | `'emergency'].indexOf(tr) >= 0` | — |
| `poForm:field.oral_by` Approved orally by | other | `tr === 'emergency'` | — |
| `poForm:msg.po_job_work` Job work order: the line is the processed item, the rate is the charge per unit | setting | `d.jobOn` | — |
| `poView:action.dispatch` Mark as sent | other | `!o.sentAt` | — |
| `poView:action.vendor_ack` Vendor acknowledged | other | `!o.ackOn` | — |
| `poView:action.short_close` Close short | other | `'approved'].indexOf(o.status) >= 0 && !o.lines.some(function (l) { return l.received; })` | — |

## serials (Serial numbers)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `serials:x.enter` Enter numbers | right | `d.canSave` | — |
| `serialView:x.rename` Correct the number | setting | `d.canRename` | — |

## production (Production)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `production:x.new_wo` New work order | right | `d.can.wo` | — |
| `production:x.new_bom` New bill of material | right | `d.can.bom` | — |
| `bomView:x.new_ver` New version | right | `b.canApprove` | — |
| `bomView:action.cancel` cancel | other | `b.canDrop` | — |
| `woView:field.batch` Batch number | other | `w.batch` | — |
| `woView:field.expiry` Expiry | other | `w.expiry` | — |
| `woView:x.backflush` Take the material by the bill, for what is not given yet | other | `need` | — |

## mrp (Material planning)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `mrp:x.need` Needed | other | `ok` | — |
| `mrp:field.qty` Quantity | other | `ok` | — |

## rfq (Requests for quotation (RFQ))

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `rfqView:action.award` Award | other | `open` | — |

## contracts (Rate contracts)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `contractForm:action.activate` Activate | other | `edit` | — |
| `contractForm:field.rate_before_gst` Rate before GST | other | `edit` | — |

## vendors (Vendors: approval and status)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `vendorView:field.document` Document | right | `d.canEdit` | — |
| `vendorView:action.item` item | right | `d.canEdit` | — |
| `vendorView:msg.none` Nothing yet | right | `d.canEdit` | — |
| `vendorView:field.document_ref` Document (file or reference) | other | `p.evidence !== 'none'` | — |
| `vendorView:msg.gate_first` Log the arrival at the gate first | record | `o.gates.length` | — |

## debit_notes (Debit notes)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `debitNotes:msg.none` Nothing yet | other | `true` | — |
| `debitForm:msg.claims_open` Open claims: raise them from Quality claims | setting | `x.partyId` | — |
| `debitForm:msg.goods_back` The goods go back to the vendor from stock | setting | `d.stockOn && l.stocked && x.kind !== 'rate_difference'` | — |
| `debitView:action.post` Post | right | `d.canPost` | — |
| `debitView:action.cancel` cancel | setting | `d.canCancel` | — |

## jobwork (Job work)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `jobwork:action.send_material` Send material | other | `hasTile('jobwork')` | — |
| `jobForm:field.job_order` Job work order | record | `orders.length` | — |

## scores (Vendor scores)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `scores:action.compute_scores` Work out scores | setting | `d.canCompute` | — |

## issue (Give from store)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `issue:field.unit` Unit | other | `!l.batch && l.units && l.units.length > 1` | — |

## returns (Return notes)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `returnView:opt.collected` Collected | record | `r.status === 'issued'` | — |

## stock (Stock)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `stock:action.restore` restore | other | `canRestore` | — |

## stock_alerts (Stock alerts)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `stockAlerts:field.max_stock` Most to keep | setting | `d.canAsk && x.level !== 'over'` | — |
| `stockAlerts:action.ask_to_buy` Ask to buy | setting | `d.canAsk` | — |
| `stockAlerts:sc.reason` Why place them here? | other | `sc.canPlace` | — |

## locations (Locations)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `locations:action.add_inside` Add inside | setting | `d.canCreate && l.kind !== 'bin' && !l.system && l.status !== 'inactive'` | — |
| `locations:msg.none` Nothing yet | right | `d.canEdit` | — |
| `locations:action.add_place` Add a place | setting | `d.canCreate` | — |
| `locations:field.branch` Branch | record | `d.branches.length > 1` | — |

## counts (Stock counts)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `counts:x.which` Which items | other | `x.kind === 'cycle_count'` | — |
| `counts:field.category` Category | other | `x.kind === 'cycle_count' && x.by === 'category'` | — |
| `counts:x.class` Class | other | `x.kind === 'cycle_count' && x.by === 'class'` | — |
| `counts:x.today` Count today's items | setting | `d.canStart && d.today.length` | — |
| `counts:x.abc_now` Work out ABC now | setting | `d.canAbc` | — |
| `countView:pc.check` Check the count | setting | `c.adjustment` | — |
| `countView:x.ask_recount` Ask to count again | other | `rev` | — |

## picks (Pick lists)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `pickView:x.give` Give what was picked | other | `k.kind === 'issue'` | — |
| `pickView:x.remove` Take this package off | other | `edit && P.pk.length > 1` | — |

## labels (Labels)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `labels:x.lb_qty` Print the quantity held | other | `L.kind === 'batch'` | — |

## transfers (Move stock)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `transfers:field.batch` Batch or lot | setting | `r && r.batch` | — |
| `transfers:field.vehicle` Vehicle number | other | `x.kind === 'to_branch'` | — |

## adjustments (Stock adjustments)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `adjustments:field.reason` Why | other | `a.canCancel` | — |

## batches (Batches)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `batchView:bt.contacted` Told | setting | `c.recallEdit` | — |
| `batchView:bt.close_recall` Close the recall | setting | `rc.status === 'open' && c.recallEdit` | — |
| `batchView:action.retrieve` Retrieve | other | `canOpen` | — |
| `batchView:field.access` Who can see it | other | `showAccess` | — |
| `batchView:msg.saved` Saved | record | `needs bt_reason` | — |

## count (Day-end stock count)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `count:action.open_sheet` Open today's sheet | setting | `d.canCount` | — |
| `count:field.remark` Remark | other | `edit // l.remark` | — |
| `count:field.correct` Correct this count | setting | `c.status === 'committed' && d.canCount && l.counted` | — |

## dispose (Returned goods: what to do with them)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `dispose:action.approve` approve | record | `d.canApprove && !a.mine` | — |
| `dispose:action.decide` Decide | right | `d.canDecide` | — |
| `dispose:field.store` Store | other | `r.action === 'restock'` | — |
| `dispose:field.new_value` Lower value per unit | other | `r.action === 'return_to_vendor'` | — |

## inspect (Inspect goods)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `inspect:field.reason` Why | setting | `d.canDeviation` | — |

## lab (Lab samples)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `lab:field.condition` Condition on arrival | record | `s.status === 'dispatched'` | — |
| `lab:field.reference` Report number | record | `s.status === 'at_lab'` | — |
| `lab:field.verdict` Verdict | other | `p.kind === 'number' // !p.kind` | — |
| `lab:field.dispatch_note` Dispatch note | record | `s.status !== 'to_collect'` | — |
| `lab:action.skip_sample` Skip this sample | setting | `d.canOverride && s.status === 'to_collect'` | — |
| `lab:field.sample_lost` Damaged or lost | setting | `d.canOverride // d.canReport` | — |
| `lab:action.force_sample` Send to the lab | other | `'skipped'].indexOf(s.decision) >= 0 && s.status === 'none'` | — |

## claims (Quality claims)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `claims:action.send_vendor` Send to vendor | record | `c.status === 'open'` | — |
| `claims:msg.claim_not_billed` Not billed yet: the debit note can be made once the bill is entered | setting | `hasTile('debit_notes') && c.amount` | — |

## checklists (Checklists)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `checklistsAll:action.imports` imports | other | `hasTile('imports')` | — |
| `checklistEdit:field.category` Category | other | `x.scope === 'item'` | — |
| `checklistEdit:field.party` Party | other | `x.scope === 'party'` | — |
| `checklistEdit:action.retire` Retire | record | `x.id` | — |

## supplier_bill (Supplier bills)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `pbillForm:field.as_billed` As on the bill | other | `o.currency` | — |
| `pbillView:action.release` Accept the difference | other | `b.dispute` | — |
| `pbillView:field.reason` Why | other | `b.canCancel` | — |

## pay (Pay vendors)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `pay:field.from` From | record | `banks.length > 1` | — |

## queue (Payment queue)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `queue:field.bank` Bank | record | `d.banks.filter(function (b) { return b.kind !== 'cash'; }).length > 1` | — |

## opening (Opening balances)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `opening:x.post_opening` Post the opening balances | right | `d.canPost` | — |

## vouchers (Vouchers)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `voucherForm:field.amount` Amount | other | `f.kind === 'contra'` | — |
| `voucherForm:field.as_vendor` As the vendor | other | `lk.tdsOn` | — |
| `voucherForm:x.reverse_on` Reverse by itself on | other | `f.kind === 'journal'` | — |
| `voucherView:x.post` Post | right | `d.canEdit` | — |
| `voucherView:x.repeat` Repeat every month | setting | `d.canRepeat` | — |
| `voucherView:action.reverse` Reverse | setting | `d.canReverse` | — |
| `voucherView:action.cancel` cancel | setting | `d.canCancel` | — |

## expense_bills (Expense bills)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `expenseBills:field.cost_centre` Cost centre | other | `led.costCentre // lk.costCentres.length` | — |

## statements (Statements and ageing)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `statements:x.email` Send by e-mail | setting | `r.canEmail` | — |

## petty_cash (Petty cash)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `pettyCash:x.pay` Pay from petty cash | setting | `a.mine // d.canTopUp` | — |
| `pettyCash:x.top_up` Top up | setting | `d.canTopUp && a.float && a.spent > 0` | — |
| `pettyCash:x.set_up` Set up | setting | `d.canSetUp` | — |

## tasks (Tasks and projects)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `tasks:x.new_project` New project | right | `d.can.create` | — |
| `tasks:x.new` New task | right | `d.can.create` | — |
| `taskView:x.private` Only you see this | other | `t.record` | — |
| `taskForm:x.project` Project | record | `pj.length` | — |
| `projectView:x.new` New task | record | `x.status === 'active' && d.can.create` | — |
| `projectView:x.billing` Billing | setting | `x.canBill` | — |
| `projectView:x.close_project` Project finished | right | `x.canEdit` | — |

## messages (Messages)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `messages:x.group_name` Name of the group | other | `t.kind === 'group'` | — |
| `messages:x.leave` Leave the group | other | `t.kind === 'group'` | — |
| `talkView:x.members` People | other | `t.record` | — |
| `talkView:x.older` Show older messages | other | `t.more` | — |
| `talkView:x.take_back` Take back | other | `m.canTakeBack` | — |
| `talkView:x.make_task` Make a task | other | `!m.gone && m.text && wkHas('tasks')` | — |
| `talkView:x.work_on` Talk and tasks | other | `r && r[1]` | — |
| `talkView:x.talk` Talk about this | other | `wkHas('messages')` | — |
| `talkView:x.new` New task | other | `d && d.can.create` | — |

## announcements (Announcements)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `announcements:x.new` New announcement | right | `d.can` | — |
| `annView:x.confirm` I have read and understood | other | `a.canConfirm` | — |
| `annView:x.withdraw` Withdraw | other | `a.canWithdraw` | — |

## records (Documents and licences)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `records:x.new` Add a document | right | `d.can.create` | — |
| `recordView:x.new_ver` New version | right | `x.canEdit` | — |
| `recordView:x.back` Bring back | setting | `x.canArchive` | — |
| `licences:x.new_lic` Add a licence | right | `d.can.create` | — |
| `licenceView:x.until` Until | other | `k` | — |
| `licenceView:dx.ask` Ask to carry on | other | `!ex && d.expiryMode !== 'off'` | — |
| `licenceView:dx.label` What the document is | other | `f.kind === 'other'` | — |
| `licenceView:x.share` Share | other | `share` | — |
| `licenceView:x.sent_before` Sent before | setting | `d.whatsapp` | — |

## timesheets (Timesheets)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `timesheets:x.not_billed` Not billed | other | `x.date <= d.today && d.projects.length` | — |
| `timesheets:x.send` Send these hours | record | `r.status === 'draft' // r.status === 'rejected'` | — |
| `timesheets:msg.saved` Saved | record | `r.id` | — |

## exp_claims (Expense claims)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `expClaims:x.new` New claim | setting | `d.isEmployee` | — |
| `expClaimForm:x.remove` Remove | record | `f.lines.length > 1` | — |
| `expClaimView:x.withdraw` Withdraw | right | `c.canEdit` | — |

## finals (Final statements)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `finals:x.prior` Last year's figures | right | `d.prior.canEdit` | — |
| `priorYear:x.save_prior` Save last year's figures | right | `d.canEdit` | — |

## bank_recon (Bank reconciliation)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `bankRecon:x.import` Bring in a statement | right | `d.can.bring` | — |
| `bankRecon:x.auto` Match automatically | setting | `d.can.match && d.openCount` | — |
| `bankRecon:x.bank_side` At the bank, not matched | right | `S.brc.d.can.match` | — |
| `bankRecon:x.waiting_post` Entered, waiting to be posted | other | `can.match && !l.voucher` | — |
| `bankRecon:x.enter` Enter in the books | right | `can.mark` | — |
| `bankRecon:x.unmatch` Take the match off | right | `d.can.mark` | — |
| `bankRecon:x.finish` Finish the reconciliation | setting | `x.canFinish && !x.beyond` | — |
| `bankRecon:x.reopen` Reopen | setting | `d.finished && d.can.finish` | — |
| `brcImport:x.bring_anyway` Bring in anyway | setting | `r.count && !r.problems.length && !r.needOpening` | — |

## cheques (Cheque register)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `cheques:x.new` Add a post-dated cheque | right | `d.can.add` | — |
| `cheques:x.hand_over` Cheque date reached: enter the payment | setting | `x.due && (x.direction === 'issued' ? d.can.payment : d.can.receipt)` | — |
| `cheques:x.give_back` Given back | other | `x.direction === 'received'` | — |

## gst_returns (GST returns)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `gstReturns:x.gstin` Our GSTIN | record | `d.gstins.length > 1` | — |
| `gstReturns:x.json` File for the portal | setting | `d.gstin` | — |
| `gstReturns:x.filed` Mark filed | setting | `d.can.post && d.gstin && !(d.ret && d.ret.r1Arn)` | — |
| `gstReturns:x.match_2b` Match again | right | `can.match` | — |
| `gstReturns:x.link` Match with our bill | other | `can.match && l.available` | — |
| `gstReturns:x.unmatch` Take the match off | other | `can.match && !l.fixed` | — |
| `gstReturns:field.document` Document | record | `list.length` | — |
| `gstReturns:x.igst_to_cgst` IGST credit used for CGST | other | `d.so.range.to > d.so.range.from` | — |
| `gstReturns:x.post_setoff` Post the set-off | setting | `!done && d.can.post && !(d.q && d.q.on && d.q.close !== d.period)` | — |
| `gstReturns:x.transfer` Transfer | setting | `x.can && ((d.need && !d.irn) // (d.eway && !d.ewayNo))` | — |
| `gstReturns:x.irn` E-invoice number (IRN) | setting | `x.can && d.need && !d.irn` | — |
| `gstReturns:x.eway_no` E-way bill number | setting | `x.can && d.eway && !d.ewayNo` | — |
| `gstReturns:x.einv_file` File for the e-invoice portal | record | `need.length` | — |
| `gstReturns:x.eway_file` File for the e-way bill portal | other | `docs.some(function (p) { return p[0].eway && !p[0].ewayNo; })` | — |

## tds_returns (TDS and TCS)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `tdsReturns:x.record` Record a challan | right | `d.can.challan` | — |
| `tdsReturns:x.cancel` Cancel this challan | record | `c.status === 'posted' && d.can.cancel` | — |
| `tdsReturns:x.quarter` Quarter | other | `q` | — |
| `tdsReturns:x.give` Certificate given | other | `d.can.cert && p.partyId` | — |
| `tdsReturns:x.filed` Mark filed | other | `!f.filed && !f.open` | — |
| `tdsReturns:field.rate` Rate | other | `c.kind === 'tcs'` | — |
| `tdsReturns:x.match` Match | right | `d.can.link` | — |
| `tdsReturns:x.unmatch` Take the match off | right | `d.can.link` | — |
| `tdsReturns:field.document` Document | record | `list.length` | — |
| `tdsReturns:ecl.remove` Remove | right | `can` | — |
| `tdsReturns:field.item` Item | right | `can` | — |
| `tdsReturns:field.customer` Customer | right | `can` | — |

## fixed_assets (Fixed assets)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `fixedAssets:x.post` Post | record | `d.can.post && !t.mine` | — |
| `fixedAssets:x.post_all` Post all | record | `t.mine // d.can.post` | — |
| `fixedAssets:x.add_opening` Add an asset we already had | right | `d.can.create` | — |
| `fixedAssets:x.labels` Tags to print | other | `S.fa.d.can.edit && st === 'in_use'` | — |
| `fixedAssets:x.transfer` Move | other | `live` | — |
| `fixedAssets:field.amount` Amount | right | `d.can.create` | — |
| `fixedAssets:x.save_run` Save the run | right | `d.can.run` | — |
| `fixedAssets:x.cancel_run` Cancel this run | other | `(r.status === 'draft' && (r.mine // d.can.runPost)) // (r.status === 'posted' && i === 0 && d.can.runPost)` | — |
| `fixedAssets:x.new_check` Start a check | right | `d.can.check` | — |
| `fixedAssets:x.scan_found` Scan a tag | setting | `c.canMark` | — |
| `fixedAssets:x.found` Found | setting | `c.canMark` | — |
| `fixedAssets:x.add_class` Add a class | right | `d.can.cls` | — |
| `fixedAssets:x.add` Add | right | `d.can.cls` | — |

## period_end (Month and year end)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `periodEnd:x.unlock` Open again | record | `d.can.lock && d.status === 'open'` | — |
| `periodEnd:x.lock` Lock | record | `d.can.lock && d.status === 'open'` | — |
| `periodEnd:x.spread` Spread a prepaid expense | setting | `c.recur` | — |
| `periodEnd:x.stop` Stop | setting | `c.recurEdit && x.status !== 'finished'` | — |
| `periodEnd:x.post` Post | record | `s.can.post && !s.draft.mine` | — |
| `periodEnd:field.date` Date | record | `s.draft.mine // s.can.post` | — |
| `periodEnd:action.save` save | right | `s.can.save` | — |
| `periodEnd:x.grat_save` Bring the provision up to date | other | `g.can.save && Math.abs(g.change) >= 0.5` | — |
| `periodEnd:x.new_year` Open the new year | setting | `x.canNew` | — |
| `periodEnd:x.close_go` Close the year | other | `x.can.close && !y.mineLock` | — |
| `periodEnd:x.unlock_year` Take the lock off | right | `x.can.lock` | — |
| `periodEnd:x.reopen` Open the year again | record | `y.status === 'closed' && x.can.close` | — |
| `periodEnd:x.aside_back` Bring the old years back | other | `y.fy === x.aside && x.can.close` | — |

## audit_room (Audit)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `auditRoom:x.ask` Raise a query | right | `d.can.ask` | — |
| `auditRoom:x.open_entry` Open the entry | other | `q.entryId` | — |
| `auditRoom:x.close` Close the query | other | `q.canClose` | — |
| `auditRoom:fs.total` Total | setting | `x.canExport` | — |
| `auditRoom:x.their` Their balance | setting | `c.confEdit` | — |
| `auditRoom:x.reply` Record the reply | setting | `c.confEdit && r.id && r.status !== 'to_send'` | — |
| `auditRoom:action.save` save | setting | `c.note // c.remark` | — |
| `auditRoom:x.why` Why is it needed? | setting | `c.canGo // c.canAsk` | — |
| `auditRoom:x.go_ahead` Go ahead | setting | `c.canGo` | — |
| `auditRoom:x.ask_allow` Ask for it to be allowed | setting | `c.canAsk` | — |

## budgets (Budgets)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `budgets:x.new` New budget | right | `d.can.edit` | — |
| `budgetView:x.send` Send for approval | right | `b.canEdit` | — |
| `budgetView:x.revise` Revise | right | `b.canDecide` | — |
| `budgetView:field.reason` Why | right | `b.canEdit` | — |
| `budgetForm:x.add_cc` Add a cost centre | right | `c.canEdit` | — |

## borrowings (Loans)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `borrowings:x.post_all` Post all | other | `d.can.post && d.waiting.some(function (t) { return t.kind === 'interest' && t.canPost; })` | — |
| `borrowings:x.new` Add a loan | right | `d.can.create` | — |
| `borrowings:x.int_make` Book this interest | setting | `x.can.entry && x.total` | — |
| `borView:x.give` Loan given out | right | `b.canEdit` | — |
| `borView:x.get_in` Instalment received | other | `act && b.can.entry && !wait && b.owed > 0` | — |
| `borView:x.write_off` Write off | other | `gv` | — |
| `borView:x.interest` Interest | other | `b.accrued > 0.005` | — |
| `borView:x.entries` Entries | record | `(b.status === 'draft' // b.status === 'approved') && (b.can.create // b.can.approve)` | — |
| `borView:action.post` Post | other | `t.canDrop` | — |
| `borView:x.undo` Undo the last entry | other | `b.canUndo` | — |
| `borView:x.principal` Principal | other | `money2` | — |
| `borView:x.charges` Charges | other | `money2` | — |
| `borView:x.tds_kept` TDS kept back | other | `kind === 'repayment' && gv` | — |
| `borView:x.rate` Interest % a year | other | `kind === 'rate_change'` | — |
| `borView:x.keep` What stays the same | other | `(kind === 'rate_change' // kind === 'prepayment') && b.method === 'emi'` | — |
| `borForm:x.tds` TDS on interest | setting | `d.tdsOn` | — |
| `borForm:x.emi` Instalment (blank = worked out) | other | `f.method === 'emi'` | — |

## investments (Investments)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `investments:x.post_all` Post all | other | `d.can.post && d.waiting.some(function (t) { return t.kind === 'interest' && t.canPost; })` | — |
| `investments:x.new` Add an investment | right | `d.can.create` | — |
| `investments:x.int_make` Book this interest | setting | `x.canBook && x.total` | — |
| `ivView:x.buy` Buy | right | `b.canEdit` | — |
| `ivView:x.entries` Entries | other | `b.canCancel` | — |
| `ivView:action.post` Post | other | `t.canDrop` | — |
| `ivView:x.undo` Undo the last entry | other | `b.canUndo` | — |
| `ivView:x.permanent` The fall is not temporary | other | `k === 'price' && !b.current` | — |
| `ivForm:x.rate` Interest % a year | other | `earns` | — |
| `ivForm:x.op_interest` Interest to receive that day | other | `earns` | — |

## forex (Foreign currency)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `forex:x.receive` Money received | right | `d.can.receive` | — |
| `forex:x.pay` Money paid | right | `d.can.pay` | — |
| `forex:x.reval_make` Make the journal | other | `x.can && Math.abs(x.gain) >= 0.01 && !x.missing.length` | — |

## consol (Consolidated accounts)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `consol:x.add` Add a company | right | `x.can.edit` | — |
| `consol:x.new_adj` Add an adjustment | right | `x.can.edit` | — |
| `consol:action.edit` edit | record | `a.status === 'draft' && x.can.adj` | — |
| `consol:field.reason` Why | right | `x.can.adj // x.can.approve` | — |

## mis (Management reports)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `mis:x.split` Split by | record | `x.splits.length` | — |
| `mis:msg.none` Nothing yet | record | `w.mine` | — |

## reset_system (Reset to blank)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `resetSystem:x.drop` Do not reset | other | `t` | — |
| `resetSystem:x.am_new` Correct a document | right | `a.can` | — |
| `resetSystem:msg.none` Nothing yet | setting | `x.canDrop` | — |
| `resetSystem:x.am_sb` Shipping bill number | other | `k === 'shipping'` | — |

## verify_parties (Verify)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `verifyParties:action.retrieve` Retrieve | setting | `d.canRetrieve` | — |
| `verifyParties:pv.account_again` Account number again | other | `changed` | — |
| `verifyParties:action.open` Open | other | `opener` | — |
| `verifyParties:action.go_list` Go to the list | other | `page` | — |
| `verifyParties:msg.fill_first` Fill in first | record | `needs id id2` | — |

## party (Parties (customers and vendors))

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `parties:cg.title` Shared credit limits | other | `S.me && S.me.creditGroups` | — |
| `partyForm:field.email` Email | other | `isMail` | — |
| `partyForm:field.whatsapp` WhatsApp | other | `pt.channel === 'mobile'` | — |
| `partyForm:field.roles` This party is | setting | `x.verification !== 'verified' && can.verify && !x.createdByMe` | — |
| `partyForm:field.state` State | other | `india` | — |
| `partyForm:field.salesperson` Salesperson | record | `d.priceLists.length > 1` | — |
| `partyForm:field.status` Status | record | `cu.id` | — |
| `partyForm:field.min_shelf_life_pct` Least shelf life left (%) | setting | `d.expOn` | — |
| `partyForm:field.credit_group` Shared credit limit | setting | `(d.creditGroups // []).length // cu.credit_group_id` | — |
| `partyForm:pt.add` Add a payment term | right | `can.credit && d.can.term` | — |
| `partyForm:field.tds` TDS section | other | `india` | — |
| `partyForm:msg.arch_party_active` Set the customer and vendor status to inactive first | right | `can.create` | — |
| `creditGroups:cg.new` New shared limit | right | `d.canEdit` | — |
| `creditGroups:field.credit_limit` Credit limit | right | `d.canEdit` | — |
| `creditGroups:field.status` Status | record | `g.id` | — |

## item (Items)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `itemForm:field.tax_follows_hsn` Take the GST rate from the HSN code | setting | `!isNew && d.canTax` | — |
| `itemForm:field.rate` Rate | setting | `d.canPrice` | — |
| `itemForm:field.warranty_months` Warranty (months) | setting | `d.canFloor // isNew` | — |
| `itemForm:field.reorder_level` Reorder when stock falls to | setting | `d.stockOn && i.kind !== 'service'` | — |
| `itemForm:field.shelf_life_days` Shelf life (days) | setting | `d.expOn` | — |
| `itemForm:field.inspect_on_arrival` Inspect on arrival | setting | `d.qcOn && i.kind !== 'service'` | — |
| `itemForm:field.count_method` Day-end count by | setting | `d.stockOn` | — |
| `itemForm:field.lab_testable` Can be sent to the lab | setting | `d.qcOn` | — |
| `itemForm:field.checklist` Checklist | record | `!isNew` | — |
| `itemForm:msg.arch_item_active` Set the item to inactive first | setting | `!i.archived && (isNew // d.canEdit // d.canTax // d.canPrice)` | — |
| `itemForm:field.from_store` Store | record | `d.locations.length > 1` | — |

## hsn (GST rates)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `hsn:msg.none` Nothing yet | right | `d.canEdit` | — |

## categories (Item categories)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `categories:field.name` Name | right | `d.canEdit` | — |
| `categories:sc.attr_title` Details for this category | record | `c.id` | — |
| `categories:co.go` Work in this company | setting | `!x.current && x.canWork` | — |
| `categories:co.add` Add a group company here | setting | `c.canAdd` | — |
| `catDetails:sc.attr_choices` Choices (comma-separated) | other | `x.kind === 'choice'` | — |

## imports (Import from Excel)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `imports:action.import_rows` Import the correct rows | other | `res.checked && res.ok` | — |
| `imports:field.rate` Selling rate | setting | `d.canPrice` | — |
| `imports:field.supplies_as` Supplies us as | other | `role === 'vendor'` | — |
| `imports:dx.expires_on` Valid until | other | `S.pd && S.pd.can && (S.pd.can.party // S.pd.can.create // S.pd.can.customer // S.pd.can.vendor // S.pd.can.verify)` | — |
| `imports:action.retrieve` Retrieve | setting | `d.canRetrieve && !f.noFile` | — |

## employees (Employees)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `employees:tr.complete` Complete the joining | other | `!t.joinedId` | — |
| `employees:tr.take_over` Take over leave, loans and gratuity | other | `t.settled` | — |
| `employeeForm:action.move` Move | right | `can.move` | — |
| `employeeForm:action.record_exit` Record exit | right | `can.exit` | — |
| `employeeForm:field.position` Position | record | `isNew` | — |
| `employeeForm:action.verify_bank` Bank details checked | right | `can.bank` | — |
| `employeeForm:field.sign_in` Signing in | record | `e.status !== 'exited' && (isNew ? can.create : can.edit)` | — |
| `employeeForm:action.new_secrets` New one-time PIN and password | record | `can.access && e.status !== 'exited'` | — |
| `employeeForm:action.nominees` Nominees | record | `can.edit && e.status !== 'exited'` | — |
| `employeeForm:action.issue_asset` Issue | record | `can.assets && e.status !== 'exited'` | — |

## org_chart (Org chart, designations and positions)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `orgChart:field.hide_off_jobs` Hide job-role designations that are off | right | `x.canEdit` | — |
| `orgChart:action.edit` edit | right | `x.canEdit` | — |
| `orgChart:action.new_position` New position | right | `d.canEdit` | — |
| `orgChart:field.status` Status | other | `id` | — |
| `orgChart:field.band_min` Salary band from (CTC a year) | setting | `x.canBand` | — |

## work_sites (Work sites)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `workSites:field.people` people | right | `d.canEdit` | — |
| `workSites:field.work_site` Work site | right | `d.canEdit` | — |
| `workSites:field.status` Status | other | `id` | — |

## company (Company)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `company:action.remove_logo` Remove logo | other | `S.me.logo` | — |
| `company:action.logo_colours` Use the logo's colours | other | `S.me.logo` | — |

## users (Users and access)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `users:action.new` new | right | `d.canEdit` | — |
| `users:action.edit` edit | right | `d.canEdit` | — |
| `users:co.others` People in other group companies | setting | `d.canAccess && !u.protected && u.id !== d.me` | — |
| `users:field.status` Status | other | `id` | — |

## numbers (Document numbers)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `numbers:action.save` save | right | `d.canEdit` | — |

## switches (Modules)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `modules:field.always_on` Always on | setting | `d.canSwitch` | — |

## edit_log (Edit log)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `editlog:action.new` new | other | `newAction` | — |

## group_entities (Group companies and branches)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `groups:co.add_as` Add as a company here | other | `S.cod && S.cod.canAdd` | — |
| `groups:msg.none` Nothing yet | right | `d.canEdit` | — |
| `groups:field.legal_name` Legal name | right | `d.canEdit` | — |
| `groups:ic.company_here` Company in this DigiTrans | setting | `d.companies && d.companies.length` | — |
| `branches:field.name` Name | right | `d.canEdit` | — |

## group_balances (Trading with group companies and group balances)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `groupBalances:ic.settle` Record a settlement | setting | `d.canSettle && (g.weOwe > 0.005 // g.theyOwe > 0.005)` | — |

## stores_dash (Stores dashboard and stock reports)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `storesDash:sd.reports` Stock reports | other | `hasTile('registers')` | — |

## group_report (Group report)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `groupReport:gr.open` Open this company | setting | `c.canOpen && !c.current` | — |

## exits (Exits: separation, clearance and the full and final settlement)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `exitDetail:x.accept` Accept | setting | `c.accept` | — |
| `exitDetail:x.approve` Approve and set the last day | setting | `c.decide` | — |
| `exitDetail:x.extend` Extend the notice | setting | `c.extend` | — |
| `exitDetail:x.withdraw` Withdraw the resignation | setting | `c.withdraw` | — |
| `exitDetail:x.revoke` Cancel the separation | setting | `c.revoke` | — |
| `exitDetail:x.calculate` Work out the settlement | setting | `c.settle` | — |
| `exitDetail:x.settlement` Full and final settlement | setting | `s.runId` | — |
| `exitDetail:x.clear` Cleared | record | `r.mine` | — |
| `exitDetail:action.new` new | setting | `c.decide // (S.me && S.me.can && S.me.can.waive)` | — |
| `exitDetail:x.interview` Exit interview | setting | `c.addItem` | — |
| `exitDetail:tr.letter` Transfer letter | setting | `c.transfer` | — |
| `exitDetail:x.relieving` Relieving letter | setting | `c.letters` | — |
| `exitDetail:x.experience` Experience letter | setting | `c.experience` | — |
| `exitDetail:x.shortfall` Notice not served | other | `s.route === 'notice' && s.kind !== 'transfer'` | — |

## my_exit (Resign)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `myExit:x.withdraw` Withdraw the resignation | right | `g.can.withdraw` | — |
| `myExit:x.relieving` Relieving letter | right | `g.can.letters` | — |
| `myExit:x.experience` Experience letter | right | `g.can.experience` | — |

## statutory (Statutory returns and bonus)

| Control | Kind | Condition | Help |
| --- | --- | --- | --- |
| `statutory:x.bonus_calc` Work out the bonus | other | `b.run` | — |

## Pages no topic names


