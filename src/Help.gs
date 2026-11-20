/**
 * Drop 8.0.1: the Help guide.
 *
 * HELP_TOPICS: one topic per piece of work. A topic is shown to a person when they have one of its tiles (`tiles`), or to
 * everyone (`all`), or to every employee (`emp`). `pub` topics are also shown on the sign-in screen, before signing in.
 * `pages` are the screens the topic explains, so Help opens at the right topic from any screen.
 * Each topic: sum (what it is), steps [[title, text]], ifs [[situation, what to do]], tips, kw (extra search words), rel.
 *
 * HELP_FLOWS: the workflow as flowcharts. Nodes are [id, kind, col, row, label, topic]; kinds: start, step, decision,
 * auto (the system does it), end, link (opens another flowchart: topic is 'flow:<id>'). Edges are [from, to, label, via]
 * where via 'l' or 'r' routes the line round the side (for loops back up).
 *
 * The content is in plain English. It describes behaviour that settings can change ("if your company uses ...").
 */
var HELP_VERSION = '2026-11-16';

var HELP_GROUPS = [
  { g: 'start', t: 'Getting started', icon: 'school' },
  { g: 'mywork', t: 'My work', icon: 'person' },
  { g: 'sales', t: 'Sales', icon: 'sell' },
  { g: 'purchase', t: 'Purchase', icon: 'shopping_bag' },
  { g: 'stores', t: 'Stores', icon: 'warehouse' },
  { g: 'quality', t: 'Quality', icon: 'verified' },
  { g: 'accounts', t: 'Accounts', icon: 'account_balance' },
  { g: 'masters', t: 'Masters', icon: 'database' },
  { g: 'hr', t: 'People & HR', icon: 'badge' },
  { g: 'reports', t: 'Reports', icon: 'summarize' },
  { g: 'admin', t: 'Admin', icon: 'admin_panel_settings' }
];

var HELP_TOPICS = [
  /* ---------------- getting started ---------------- */
  { id: 'start', g: 'start', all: true, icon: 'school', pages: ['home', 'group', 'soon'], t: 'Getting started',
    kw: 'home tiles banner menu language english hindi malayalam sign out back',
    sum: 'DigiTrans keeps the work of every department on one shared set of records: parties, items, people and documents. Your Home screen shows only the tiles for the work you are allowed to do.',
    steps: [
      ['Sign in', 'Enter your mobile number, employee ID or email, then your 6-digit PIN or your password.'],
      ['Read the banners', 'Banners at the top of Home tell you what needs you: Waiting for you (approvals), Stock alerts, Notices and Complete your profile. Tap a banner to go straight there.'],
      ['Open a tile', 'Each tile opens one piece of work. On a wide screen the same tiles also appear in the menu on the left, grouped by department.'],
      ['Find your way back', 'The arrow at the top left takes you one screen back. The house icon takes you to Home from any screen.'],
      ['Choose your language', 'Tap English, हिंदी or മലയാളം on Home. Your choice is kept for your next sign-in.'],
      ['Get help on any screen', 'Tap the question mark at the top of any screen, or press F1 on a keyboard. Help opens at the topic for that screen.'],
      ['Sign out', 'Tap the sign-out icon at the top right when you finish, especially on a shared phone or computer.']
    ],
    ifs: [
      ['I cannot see a tile that a colleague has', 'Tiles follow your role and the modules your company uses. If you need one for your work, ask your Super admin to check your access.'],
      ['Home looks different from a colleague\'s', 'Home can show the tiles in one list or grouped by department. The switch is at the bottom of Home.'],
      ['The screen says I was signed out', 'A session ends by itself after a period without use. Sign in again. Entries that were not saved are lost, so save as you go.']
    ],
    rel: ['signin', 'screens', 'help'] },

  { id: 'signin', g: 'start', all: true, pub: true, icon: 'login', pages: ['signin', 'change'], t: 'Signing in: PIN and password',
    kw: 'login pin password forgot locked employee id mobile email authenticator code first time one-time reset',
    sum: 'You sign in with something that identifies you and a secret only you know. You can use a 6-digit PIN, a password, or either of the two if you have both.',
    steps: [
      ['Type who you are', 'In the first box, type your mobile number, your employee ID or your email.'],
      ['Enter your PIN', 'Tap the six digits on the keypad, or type them on a keyboard, then tap the tick.'],
      ['Or use your password', 'Tap Use password instead, type your password and tap Sign in.'],
      ['Enter the code if asked', 'Senior roles also enter the 6-digit code from their authenticator app.'],
      ['First sign-in: set your own', 'The first time, you use the one-time PIN or password you were given. You are then asked to set your own 6-digit PIN; employees also set a password. The one-time ones stop working.'],
      ['Change them later', 'Open My profile, then Change PIN or Change password. You need your current PIN or password to do this.']
    ],
    ifs: [
      ['I typed the wrong PIN', 'Try again. After 5 wrong tries the sign-in is locked for 15 minutes, to protect your account.'],
      ['I forgot my PIN and password', 'Ask your Super admin or HR. They issue a new one-time PIN and password, and you set your own at the next sign-in. Nobody can see your PIN or password, not even them.'],
      ['My mobile number is shared with someone', 'Sign in with your employee ID or your email instead.'],
      ['It says my sign-in has ended', 'Sign-in stops when a person leaves or their user is switched off. Speak to HR or your Super admin.'],
      ['My new PIN or password is refused', 'Obvious PINs such as 123456, or one digit six times, are refused. A password needs at least 8 characters with letters and digits, and must not contain your name, login or employee ID.']
    ],
    tips: ['Never tell anyone your PIN or password. No one from your company or from DigiTrans will ever ask for it.'],
    rel: ['users'] },

  { id: 'screens', g: 'start', all: true, icon: 'touch_app', t: 'Working on a screen: saving and grey buttons',
    kw: 'save send grey disabled button draft print error message second person archive version',
    sum: 'Every screen follows the same few rules, so once you know one screen you know them all.',
    steps: [
      ['Fill in the form', 'Required fields are checked when you save. A message appears under any field that needs attention.'],
      ['Watch the action button', 'Save, Send and similar buttons stay grey until you change something they act on. Once the action is done they go grey again, so nothing is saved or sent twice by mistake.'],
      ['Save or send', 'Save keeps a draft you can come back to. Send passes the document to the next person or step.'],
      ['Check the result', 'A short message confirms what happened. The document then shows its new status, such as Waiting for approval or Approved.'],
      ['Print', 'Bills, orders, notes and challans have a Print button that gives a clean page to print or save as PDF.']
    ],
    ifs: [
      ['The button stays grey', 'Change a value in that form first. If nothing needs to change, the action is not needed.'],
      ['It says someone else must do this', 'Some steps need a second person. For example, whoever raised an order cannot receive its goods, and whoever added a party cannot verify it. This keeps the records honest.'],
      ['Two people changed the same record', 'The second save is refused with a message, so no change is lost without notice. Open the record again and repeat your change.'],
      ['A record shows In the archive', 'Older finished records are moved to the archive. Tick Include archived to see them. They can be brought back if needed.']
    ],
    tips: ['Every change is recorded in the Edit log with who made it and when.'],
    rel: ['start', 'archive', 'edit_log'] },

  { id: 'notices', g: 'start', all: true, icon: 'notifications', pages: ['notices'], t: 'Notices',
    kw: 'notification alert unread blinking mark read follow up',
    sum: 'Notices tell you about things that need your attention: a request acknowledged, an order to follow up, a party to verify, stock falling low.',
    steps: [
      ['Open Notices', 'Tap the Notices banner on Home, or the Notices button at the bottom of Home.'],
      ['Read a notice', 'Tap a notice to see its detail and, where there is one, the document it is about.'],
      ['Act on it', 'Some notices let you act straight away, for example mark an order as sent, log a follow-up or confirm that a service was done.'],
      ['Clear the list', 'Tap Mark all as read once you have dealt with them.']
    ],
    ifs: [
      ['A notice is blinking', 'Blinking means an item has reached its critical reorder level and the purchase cannot wait. It keeps blinking until you read it.']
    ],
    rel: ['stock_alerts', 'approve'] },

  { id: 'help', g: 'start', all: true, icon: 'help', t: 'Using Help',
    kw: 'help guide search flowchart workflow f1 question',
    sum: 'Help explains only the work you are allowed to do, step by step, and shows the whole workflow as flowcharts.',
    steps: [
      ['Open Help', 'Tap the question mark on any screen, or press F1. Help opens at the topic for the screen you were on.'],
      ['Search', 'Type a few words, such as credit limit or reject goods. Results show matching topics and flowchart steps.'],
      ['Follow the steps', 'Tap Guide me to go through a topic one step at a time, or read the whole list.'],
      ['Check What if', 'Each topic ends with common situations and what to do in each.'],
      ['See the whole workflow', 'Open Workflow for the flowcharts. Your part is highlighted. Tap any box to see who does it and to open its topic.'],
      ['Go to the screen', 'Tap Open this screen to close Help and start the work.']
    ],
    ifs: [
      ['Will closing Help lose what I typed?', 'No. Help opens over your screen and closes back to it, with everything as you left it.']
    ] },

  /* ---------------- my work ---------------- */
  { id: 'request', g: 'mywork', tiles: ['request'], icon: 'add_task', pages: ['requests', 'requestForm'], t: 'Ask to buy', flow: 'p2p',
    kw: 'request indent requisition need material service urgency withdraw confirm service duplicate',
    sum: 'Anyone who needs material, a tool or a service asks for it here. All purchases start from a request.',
    steps: [
      ['Start a request', 'Tap Ask to buy, then New.'],
      ['Add what you need', 'Pick the item. If it is not listed, choose Not in the list (describe it) and give an estimated rate. Enter the quantity and the date it is needed by.'],
      ['Give the urgency and reason', 'Choose the urgency and say why it is needed. Tick For the production floor when it is for production.'],
      ['Look at the duplicate warning', 'If the same item was asked for recently or is already on order, you are shown it. Send anyway only if you really need more.'],
      ['Send', 'Tap Send. Your department head approves it first if your department\'s rules need that.'],
      ['Follow it', 'You get notices when Purchase acknowledges, defers or orders it. Withdraw a request that is no longer needed.'],
      ['Confirm a service', 'For a service, tap Confirm service done once the work is finished, so the vendor\'s bill can be passed.']
    ],
    ifs: [
      ['The store has it', 'The store gives it to you from stock. Purchase is not involved.'],
      ['It was deferred', 'Purchase has set a later date. The notice tells you the date.'],
      ['It was turned down', 'The notice gives the reason. Send a new request if it is still needed.'],
      ['The item category is not allowed', 'Each department may ask only for certain item categories. Ask your department head.']
    ],
    rel: ['issue', 'buy', 'stock_alerts'] },

  { id: 'approve', g: 'mywork', tiles: ['approve'], icon: 'thumb_up', pages: ['approvals'], t: 'Approvals: Waiting for you', flow: 'approvals',
    kw: 'approve reject send back recommend comment limit authority waiting escalation reminder',
    sum: 'A document that goes beyond someone\'s limit comes to the right person for a decision. Nobody approves their own document.',
    steps: [
      ['Open the list', 'Tap the Waiting for you banner on Home, or the Approve tile.'],
      ['Open a request', 'Each card shows what is asked, the amount and who raised it. Tap Open to see the full document.'],
      ['Decide', 'Approve lets it go ahead. Send back returns it to the person who raised it, for changes. Reject stops it.'],
      ['Add a comment', 'Say why, especially when you send back or reject. The raiser sees your comment.'],
      ['Recommend (General Manager)', 'Where the owner decides last, the General Manager recommends to the owner first.']
    ],
    ifs: [
      ['What comes here?', 'Discounts above a limit, prices below the floor, credit releases, requests and purchase orders above an amount, order amendments, emergency purchases recorded afterwards, stock count corrections, scrap, document waivers for parties, and new positions.'],
      ['The document was changed after I was asked', 'The change cancels the request, and a new one is raised for the changed document.'],
      ['I was away', 'A request that waits too long sends reminders and then moves to the next level.']
    ],
    rel: ['settings', 'buy'] },

  { id: 'buy', g: 'purchase', by: ['purchase.purchase_order.create'], tiles: ['buy'], icon: 'shopping_bag', pages: ['buy', 'poForm', 'poView'], t: 'Purchase orders', flow: 'p2p',
    kw: 'purchase order po vendor to buy list quotes track direct contract rfq spot emergency amend close short follow up acknowledge freight',
    sum: 'Turn approved requests into orders on vendors, get them approved, send them and follow them up.',
    steps: [
      ['See what to buy', 'Tap Purchase orders. The To buy list shows request lines the store could not give.'],
      ['Tick the lines', 'Tick lines from one or more requests and tap Order ticked lines to put them on one order.'],
      ['Choose the vendor and track', 'Pick an active vendor and the purchase track: direct, rate contract, RFQ, spot or emergency.'],
      ['Enter rates and dates', 'Enter the rate before GST, Expected on and the expected freight. The line shows the GST %, the last rate paid and the item master rate.'],
      ['Add quotes if needed', 'Above a set value you need a minimum number of quotes. Choosing a quote that is not the lowest needs a note.'],
      ['Send for approval', 'An order above your limit goes for approval by amount.'],
      ['Send it to the vendor', 'Print the order, then tap Mark as sent and say how it was sent.'],
      ['Follow it up', 'Log a follow-up with what the vendor said, and record when the vendor acknowledged.']
    ],
    ifs: [
      ['Spot purchase', 'Needs a justification and quotes, and goes one level higher for approval.'],
      ['Emergency purchase', 'Name the GM or owner who approved it orally. It goes ahead at once, and they confirm it in writing within the set hours.'],
      ['A rate differs from the contract', 'Give the reason. The contract ceiling is checked.'],
      ['It says GST not yet checked by Accounts', 'Accounts must check the item\'s GST rate before it can be ordered.'],
      ['An approved order must change', 'Amend it. A lower quantity or a later date applies at once; a higher value or a new rate is approved by someone above you, and the order is sent again.'],
      ['The rest will not come', 'Close short to stop waiting for it.'],
      ['The vendor is not in the list', 'Add it from the order with Vendor not in the list? Add it. It can be ordered from once it is verified and approved (a temporary vendor is allowed only on an emergency order).']
    ],
    rel: ['request', 'rfq', 'contracts', 'vendors', 'receive'] },

  { id: 'rfq', g: 'purchase', by: ['purchase.rfq.create'], tiles: ['rfq'], icon: 'contract_edit', pages: ['rfqs', 'rfqView'], t: 'Requests for quotation (RFQ)', flow: 'p2p',
    kw: 'rfq quotation quote invite vendors compare landed cost award lowest letter',
    sum: 'Ask several vendors for prices, compare them by landed cost and award the best.',
    steps: [
      ['Start an RFQ', 'Tap Requests for quotation, then New RFQ for a request.'],
      ['Invite vendors', 'Invite at least the number of vendors your company requires, set Quotes due by, and the terms (delivery, payment, validity).'],
      ['Issue it', 'Tap Issue RFQ and print the letter for each vendor.'],
      ['Enter the quotes', 'As quotes arrive, enter each vendor\'s rate before GST and freight.'],
      ['Compare', 'The comparison ranks the quotes by landed cost (value plus freight).'],
      ['Award', 'Award to a vendor. Choosing one that is not the lowest needs a reason. Then make a purchase order now, or a rate contract with the vendor.']
    ],
    rel: ['buy', 'contracts'] },

  { id: 'contracts', g: 'purchase', by: ['purchase.vendor_contract.create', 'purchase.vendor_contract.activate'], tiles: ['contracts'], icon: 'handshake', pages: ['contracts', 'contractForm'], t: 'Rate contracts', flow: 'p2p',
    kw: 'rate contract agreement ceiling committed quantity price change clause activate expiry',
    sum: 'Agree a rate with a vendor for a period, so orders can be placed at that rate without new quotes.',
    steps: [
      ['Start a contract', 'Tap Rate contracts, then New. Pick the vendor.'],
      ['Add the items', 'Enter the rate before GST, the committed and ceiling quantities, and the dates from and to.'],
      ['Write the terms', 'Add the terms and any price change clause.'],
      ['Save', 'Save it as a draft.'],
      ['Activate', 'Someone else, usually the Purchase head, activates it. Orders on the contract track then take its rate.']
    ],
    ifs: [
      ['Contracts overlap', 'An older contract for the same vendor and item ends when the new one starts.'],
      ['A contract is ending soon', 'It appears under Ending soon, and Purchase is told before it expires.']
    ],
    rel: ['buy', 'rfq'] },

  { id: 'vendors', g: 'purchase', tiles: ['vendors'], icon: 'storefront', pages: ['vendors', 'vendorView'], t: 'Vendors: approval and status', flow: 'party',
    kw: 'vendor supplier approve activate review watch suspend blacklist temporary documents expiry items supply',
    sum: 'A vendor goes through review and approval before orders can be placed with them.',
    steps: [
      ['Open the vendor', 'Tap Vendors and pick the vendor.'],
      ['Review', 'Check the vendor\'s documents and their expiry dates, and the items this vendor may supply.'],
      ['Approve', 'The Purchase head approves the vendor after the review.'],
      ['Activate', 'The GM or owner activates the vendor. This must be someone other than the reviewer. Orders can then be placed.']
    ],
    ifs: [
      ['The vendor is on watch', 'A low monthly score puts a vendor on watch and opens a review. More of their deliveries may be sent to the lab.'],
      ['The vendor must be stopped', 'Suspend or blacklist the vendor. No new orders can be placed.'],
      ['One urgent order from an unknown vendor', 'Use a temporary vendor, allowed for one emergency order only.']
    ],
    rel: ['party', 'verify_parties', 'scores'] },

  { id: 'disputes', g: 'purchase', by: ['purchase.bill_dispute.edit', 'purchase.bill_dispute.resolve'], tiles: ['disputes'], icon: 'gavel', pages: ['disputes', 'disputeView'], t: 'Bill disputes', flow: 'p2p',
    kw: 'dispute bill hold variance mismatch credit note revised bill accept difference vendor',
    sum: 'A supplier bill that does not match the order and the goods received is held, and a dispute is opened.',
    steps: [
      ['Open the dispute', 'Tap Bill disputes. Each shows the kind of difference and the amount.'],
      ['Talk to the vendor', 'Log what the vendor said each time you speak to them.'],
      ['Resolve', 'The Purchase head resolves it: the vendor issues a credit note, the vendor sends a revised bill, or the company accepts the difference.']
    ],
    ifs: [
      ['The difference is in quantity', 'A quantity difference cannot simply be accepted. The bill counts only what was accepted at the gate and inspection.']
    ],
    rel: ['supplier_bill', 'debit_notes'] },

  { id: 'debit_notes', g: 'purchase', by: ['purchase.debit_note.create', 'purchase.debit_note.post'], tiles: ['debit_notes'], icon: 'request_page', pages: ['debitNotes', 'debitForm', 'debitView'], t: 'Debit notes', flow: 'p2p',
    kw: 'debit note vendor return claim reduce payable input gst set off',
    sum: 'Reduce what the company owes a vendor: goods sent back, or a claim for a quality or rate problem.',
    steps: [
      ['Start a note', 'Tap Debit notes, then New. Pick the vendor and what it is for (a return or a quality claim).'],
      ['Enter the lines', 'Enter the quantity and rate, or the difference per unit.'],
      ['Goods back or not', 'Tick The goods go back to the vendor from stock if they are leaving the store.'],
      ['GST', 'Tick Reduce input GST with the value where it applies.'],
      ['Post', 'Someone else in Accounts posts it. It is set against the named bill, then the oldest.']
    ],
    rel: ['claims', 'returns', 'disputes'] },

  { id: 'jobwork', g: 'purchase', by: ['purchase.job_work_challan.create'], tiles: ['jobwork'], icon: 'precision_manufacturing', pages: ['jobwork', 'jobForm', 'jobView'], t: 'Job work', flow: 'stock',
    kw: 'job work job worker challan rule 55 send material process loss take back',
    sum: 'Send material to a job worker for processing and take it back, with a delivery challan.',
    steps: [
      ['Send material', 'Tap Job work, then Send material. Pick the job worker and the job work order, the work to be done, the store and the lines, and what it comes back as.'],
      ['Print the challan', 'Print the delivery challan for job work and send it with the vehicle.'],
      ['Take back', 'When it returns, open it and tap Take back. Record what was used, what came back unused and what was lost in process, with the reason.']
    ],
    ifs: [
      ['Material is out too long', 'You are warned before the return-by date, and it is marked overdue after it. Inputs must come back within one year.']
    ],
    rel: ['buy', 'stock'] },

  { id: 'scores', g: 'purchase', tiles: ['scores'], icon: 'leaderboard', pages: ['scores', 'scoreVendor'], t: 'Vendor scores', flow: 'p2p',
    kw: 'vendor score rating kpi on time rejection review watch corrective action',
    sum: 'Each month every vendor is scored on delivery, quality and billing.',
    steps: [
      ['Open Vendor scores', 'The scores are worked out on the 1st for the previous month. Tap Work out scores to do it at another time.'],
      ['Read a score', 'Each column is the share that went right: on time, rejection, short supply, bills matched, certificates, checks and lab results.'],
      ['Handle a review', 'A vendor below the watch level goes on watch and a review opens. Agree the corrective action and close the review with its outcome.']
    ],
    rel: ['vendors'] },

  /* ---------------- stores ---------------- */
  { id: 'issue', g: 'stores', tiles: ['issue'], icon: 'move_item', pages: ['issue'], t: 'Give from store', flow: 'p2p',
    kw: 'issue store give material request reorder check stock out',
    sum: 'Give people what they asked for from stock. What the store cannot give goes to Purchase.',
    steps: [
      ['Open Give from store', 'Requests waiting for the store are listed, with what is in stock.'],
      ['Enter what you give', 'Enter the quantity given for each line.'],
      ['Give', 'Tap Give. Stock goes out at average cost.'],
      ['The rest goes to Purchase', 'What you could not give appears on Purchase\'s To buy list.']
    ],
    ifs: [
      ['Checking reorder levels', 'Tap Check reorder levels. It makes a draft request for items at or below their reorder level; check it and send it. Nothing is bought until someone sends a request.']
    ],
    rel: ['request', 'stock_alerts', 'stock'] },

  { id: 'gate', g: 'stores', tiles: ['gate'], icon: 'local_shipping', pages: ['gate'], t: 'Gate entries', flow: 'grn',
    kw: 'gate arrival vehicle challan weighbridge held release turn away expected overdue',
    sum: 'Log every delivery that arrives at the gate before it is received.',
    steps: [
      ['Open Gate', 'Tap Gate. Today\'s expected deliveries and overdue ones are listed.'],
      ['Log an arrival', 'Tap Log an arrival. Pick the vendor and the order, and enter the challan number, the vehicle number and, if weighed, the weighbridge slip and net weight.'],
      ['Save', 'Tap Save. The delivery can now be received.']
    ],
    ifs: [
      ['There is no open order', 'Choose No order / not sure. The delivery is held and the Purchase head is told.'],
      ['Held delivery', 'The Purchase head releases it to an order, or turns it away with a reason.']
    ],
    rel: ['receive'] },

  { id: 'receive', g: 'stores', tiles: ['receive'], icon: 'inventory', pages: ['receive'], t: 'Receive goods', flow: 'grn',
    kw: 'grn goods receipt receive challan batch expiry coa certificate checklist accepted rejected',
    sum: 'Count what arrived against the order and take it into stock, or pass it on for inspection.',
    steps: [
      ['Pick the order', 'Tap Receive goods and pick the delivery. If gate entries are used, log the arrival at the gate first.'],
      ['Count it', 'Enter the quantity on the challan and the quantity received.'],
      ['Record the details', 'Enter the batch or lot, the expiry date and the certificate (CoA) reference where needed.'],
      ['Fill the checklist', 'If your company has the receiver do the checks, fill in the item\'s checklist.'],
      ['Save', 'Accepted goods go into stock and wait for the supplier\'s bill. Items needing inspection wait for the inspector.']
    ],
    ifs: [
      ['It says I raised this order', 'The person who raised an order cannot receive it. Someone else must.'],
      ['A check failed', 'A critical failure must be rejected. A major one is rejected or sent to the Purchase head as a deviation. A minor one is accepted and noted.'],
      ['It says Selected for lab sampling', 'Draw and seal a sample for the lab. See Lab samples.'],
      ['Freight paid to the driver', 'Record it under Freight paid.']
    ],
    rel: ['gate', 'inspect', 'lab', 'returns', 'freight'] },

  { id: 'returns', g: 'stores', by: ['purchase.return_note.create', 'purchase.goods_receipt.inspect'], tiles: ['returns'], icon: 'assignment_return', pages: ['returns', 'returnView'], t: 'Return notes', flow: 'grn',
    kw: 'return note rejected goods vendor collect print',
    sum: 'Rejected goods get a return note that goes back to the vendor with them.',
    steps: [
      ['Open the note', 'A note is made when goods are rejected. Tap Return notes and open it.'],
      ['Print', 'Print the return note with the reason and findings.'],
      ['Hand over', 'When the vendor collects the goods, record who received them back.']
    ],
    rel: ['receive', 'claims', 'debit_notes'] },

  { id: 'stock', g: 'stores', tiles: ['stock'], icon: 'warehouse', pages: ['stock'], t: 'Stock', flow: 'stock',
    kw: 'stock balance on hand store quantity value',
    sum: 'See how much of each item is in each store.',
    steps: [
      ['Open Stock', 'Tap Stock. Each line shows an item in one store: the quantity available, anything reserved for orders and, if you may see it, the value.'],
      ['Search', 'Type part of the item name or code to narrow the list.'],
      ['Spot low stock', 'Items at or below their reorder level carry a warning sign and a reorder label.']
    ],
    ifs: [
      ['Stock never goes below zero', 'The system refuses to issue or deliver more than is in stock.']
    ],
    rel: ['stock_alerts', 'count'] },

  { id: 'stock_alerts', g: 'stores', tiles: ['stock_alerts'], icon: 'notification_important', pages: ['stockAlerts'], t: 'Stock alerts', flow: 'stock',
    kw: 'reorder level critical alert blinking shortage ask to buy safety stock',
    sum: 'Items at their reorder level, or at their critical level, are listed here. Nothing is bought automatically.',
    steps: [
      ['Open Stock alerts', 'Tap the Stock alerts banner on Home or the Stock alerts tile. Critical items blink.'],
      ['Check each item', 'See what is in stock, what is already asked for and what is on order.'],
      ['Ask to buy', 'Tick the items to ask for and tap Ask to buy. A request opens with the items filled in; check the quantities and send it.']
    ],
    ifs: [
      ['Reorder level', 'The normal point at which to buy more. A notice goes to the store and Purchase.'],
      ['Critical level', 'The purchase cannot wait. The alert blinks, and Production and the GM are told too.'],
      ['Set the levels', 'Levels are set on each item under Stock, quality and lab. The critical alert is switched on item by item.']
    ],
    rel: ['request', 'item'] },

  { id: 'count', g: 'stores', tiles: ['count'], icon: 'checklist', pages: ['count'], t: 'Day-end stock count', flow: 'stock',
    kw: 'count day end closing stock physical usage verify commit correction late',
    sum: 'Count the stock at the end of each day. The difference becomes the day\'s usage.',
    steps: [
      ['Open the count', 'The count sheet opens at the set time with the opening stock and the day\'s receipts and issues.'],
      ['Enter the closing count', 'Enter what you counted for each item. Usage is worked out.'],
      ['Explain the flags', 'Lines flagged (negative or unusual usage, unchanged for days, not counted) need a remark.'],
      ['Declare and send', 'Tick I counted these myself and they are correct, then send.'],
      ['Verification', 'A second person verifies, or sends it back with what to recheck.'],
      ['Commit', 'Committing posts the difference and locks the day. Commit by the cut-off time, or it is marked late.']
    ],
    ifs: [
      ['A committed count was wrong', 'Use Correct this count. The correction is approved before it posts.']
    ],
    rel: ['stock', 'stock_alerts'] },

  { id: 'freight', g: 'stores', tiles: ['freight'], icon: 'airport_shuttle', pages: ['freight', 'freightForm', 'freightView'], t: 'Freight paid on arrival', flow: 'grn',
    kw: 'freight transporter lr consignment driver cash tds reverse charge',
    sum: 'Record freight paid to the transporter when goods arrive.',
    steps: [
      ['Start', 'Tap Freight paid, then Pay freight, and pick the goods receipt.'],
      ['Enter the details', 'Transporter, LR or consignment number and date, vehicle, and freight before GST.'],
      ['Payment', 'How it was paid, from which account, and the reference.'],
      ['Save', 'The freight is added to the value of goods still in stock; the rest goes to freight inward.']
    ],
    ifs: [
      ['Cash limit', 'Cash to one transporter in a day is limited (Income-tax section 40A(3A)).']
    ],
    rel: ['landed', 'receive'] },

  /* ---------------- quality ---------------- */
  { id: 'inspect', g: 'quality', tiles: ['inspect'], icon: 'fact_check', pages: ['inspect'], t: 'Inspect goods', flow: 'grn',
    kw: 'inspection quality check accept reject deviation checklist critical major minor',
    sum: 'Check received goods against the item\'s checklist before they go into stock.',
    steps: [
      ['Open Inspect', 'Goods waiting for inspection are listed.'],
      ['Fill in the checklist', 'Enter each reading or pass/fail, with a photo or reading reference where required.'],
      ['Decide', 'Enter the accepted and rejected quantities, with the reason for any rejection.'],
      ['Save', 'Accepted goods go into stock. Rejected goods get a return note.']
    ],
    ifs: [
      ['It says I received these goods', 'The receiver cannot inspect the same goods. Someone else must.'],
      ['A major check is out of range', 'Reject it, or tap Ask the Purchase head to accept. The Purchase head accepts the deviation or not.'],
      ['Deviations to decide (Purchase head)', 'Open each and choose Accept the deviation, or reject.']
    ],
    rel: ['receive', 'returns', 'checklists', 'claims'] },

  { id: 'lab', g: 'quality', tiles: ['lab'], icon: 'science', pages: ['lab', 'labNote'], t: 'Lab samples', flow: 'grn',
    kw: 'lab sample seal dispatch note report verdict coded random sampling witness',
    sum: 'Some deliveries are picked at random for a lab test. The lab sees only a coded sample, not the vendor.',
    steps: [
      ['Draw the sample', 'For a selected delivery, draw the sample, seal it and record the seal number and witness.'],
      ['Send it', 'Print the dispatch note and send the sample to the lab.'],
      ['Lab receives it', 'The lab records that it arrived and its condition.'],
      ['Enter the report', 'The lab enters the result for each test, the report number and the verdict.']
    ],
    ifs: [
      ['The sample fails', 'A quality claim opens and Purchase and Accounts are told. Payment for that delivery may be held.'],
      ['The sample is damaged or lost', 'Cancel it. You may sample the next delivery of the item from this vendor instead.'],
      ['Why was this delivery picked?', 'The chance depends on the item, category and vendor: new vendors, vendors on watch, recent failures and high value raise it.']
    ],
    rel: ['claims', 'receive'] },

  { id: 'claims', g: 'quality', by: ['purchase.quality_claim.create'], tiles: ['claims'], icon: 'report', pages: ['claims'], t: 'Quality claims', flow: 'grn',
    kw: 'quality claim vendor recover amount settle debit note',
    sum: 'Claim from the vendor for goods that failed.',
    steps: [
      ['Open or start a claim', 'A failed lab result opens one. You can also tap New.'],
      ['Describe it', 'Say what is wrong, the goods received, quantity and amount to recover.'],
      ['Send to vendor', 'Send it to the vendor and record what was agreed.'],
      ['Settle', 'Settle it, usually with a debit note.']
    ],
    rel: ['debit_notes', 'lab'] },

  { id: 'checks', g: 'quality', tiles: ['checks'], icon: 'playlist_add_check', pages: ['checks', 'checkView'], t: 'Checks', flow: 'grn',
    kw: 'check record checklist inspection audit',
    sum: 'Carry out a checklist on any recent document or event and keep the record.',
    steps: [
      ['Start a check', 'Tap Checks, then Start a check, and pick what you are checking.'],
      ['Answer each point', 'Fill in each point, with a remark or photo where needed.'],
      ['Save', 'The check record is kept and can be printed.']
    ],
    ifs: [['No checklist for it yet', 'Write one under Checklists first.']],
    rel: ['checklists'] },

  { id: 'checklists', g: 'quality', tiles: ['checklists'], icon: 'rule', pages: ['checklistsAll', 'checklistEdit', 'checklists'], t: 'Checklists', flow: 'grn',
    kw: 'checklist parameter range critical major minor evidence version lab',
    sum: 'Write the points to check for an item, category, party or event.',
    steps: [
      ['Start', 'Tap Checklists, then New, and choose what it applies to and when.'],
      ['Add the points', 'For each point: what is checked, how, the range or pass/fail, what happens if it fails (critical, major, minor) and whether a photo or document is needed.'],
      ['Save', 'Save it. To change one in use, save it as a new version from a date.']
    ],
    rel: ['inspect', 'checks'] },

  /* ---------------- accounts ---------------- */
  { id: 'supplier_bill', g: 'accounts', by: ['purchase.supplier_bill.create'], tiles: ['supplier_bill'], icon: 'request_quote', pages: ['pbills', 'pbillForm', 'pbillView'], t: 'Supplier bills', flow: 'p2p',
    kw: 'supplier bill purchase invoice three way match hold tds gstin rate tolerance',
    sum: 'Enter the vendor\'s bill. It is matched against the order and the goods accepted before it can be paid.',
    steps: [
      ['Pick the receipt', 'Tap Supplier bills. Goods received with no bill entered yet are listed.'],
      ['Enter the bill', 'Enter the vendor\'s bill number and date, and each line as on the bill.'],
      ['Save', 'The bill is matched: quantity against accepted, rate against the order, GST rate and the vendor\'s GSTIN.'],
      ['Clean match', 'It posts, with TDS deducted where it applies, and becomes payable.']
    ],
    ifs: [
      ['It shows On hold', 'Something does not match. A dispute opens. The Purchase or Accounts manager may accept a rate difference.'],
      ['The bill number was already used', 'A vendor\'s bill number can be used only once in a year.'],
      ['It says someone else must enter it', 'The buyer who placed the order cannot enter its bill.']
    ],
    rel: ['disputes', 'pay'] },

  { id: 'pay', g: 'accounts', tiles: ['pay'], icon: 'currency_rupee', pages: ['pay'], t: 'Pay vendors', flow: 'p2p',
    kw: 'payment vendor pay bank cash 40a msme due',
    sum: 'Record payments to vendors and set them against their bills.',
    steps: [
      ['Pick the vendor', 'Tap Pay vendors and choose the vendor. Their due bills are shown.'],
      ['Enter the payment', 'Amount, Paid by, From (the account) and the reference.'],
      ['Tick the bills', 'Tick the bills. Without ticks it settles the oldest due first.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['Cash limit', 'Cash to one party is limited to ₹10,000 a day (Income-tax section 40A(3)).'],
      ['Who to pay first', 'Reminders list bills due, with MSME vendors first.']
    ],
    rel: ['supplier_bill', 'queue'] },

  { id: 'queue', g: 'accounts', tiles: ['queue'], icon: 'pending_actions', pages: ['queue'], t: 'Payment queue', flow: 'p2p',
    kw: 'payment queue confirm paid bank reference hold lab',
    sum: 'Where payments are made outside DigiTrans, Accounts confirms each one here.',
    steps: [
      ['Open the queue', 'Bills due now and overdue are listed.'],
      ['Confirm paid', 'After paying in the bank, tap Confirm paid and enter the date, how it was paid and the reference.']
    ],
    ifs: [['A bill is held', 'A bill is held while a sample from that delivery is at the lab. Open claims are shown.']],
    rel: ['pay'] },

  { id: 'landed', g: 'accounts', tiles: ['landed'], icon: 'price_change', pages: ['landed', 'landedForm', 'landedView'], t: 'Freight and charges (landed cost)', flow: 'p2p',
    kw: 'landed cost freight charges share value quantity stock expense',
    sum: 'Add freight and other charges billed separately to the cost of the goods.',
    steps: [
      ['Start', 'Tap Freight and charges, then New. Pick who billed it and their bill number.'],
      ['Pick the receipts', 'Choose the goods receipts it is for and the amount before GST.'],
      ['Share it', 'Share over the goods by value or quantity and tap Work it out.'],
      ['Save', 'Goods still in stock take their share; the rest goes to expense.']
    ],
    rel: ['freight', 'supplier_bill'] },

  { id: 'verify_parties', g: 'accounts', tiles: ['verify_parties'], icon: 'how_to_reg', pages: ['verifyParties'], t: 'Verify parties', flow: 'party',
    kw: 'verify party customer vendor documents gst pan cheque waiver retrieve',
    sum: 'Accounts checks every new party\'s details and documents before it is used.',
    steps: [
      ['Open the list', 'Tap Verify parties. Parties waiting are listed with who added them and any missing documents.'],
      ['Check the documents', 'Open each document with Retrieve and compare it with the details.'],
      ['Verify', 'Tap Verify. A vendor can then be ordered from once Purchase approves it.']
    ],
    ifs: [
      ['A document is missing', 'The party cannot be verified until it is added, or a waiver is approved by top management.'],
      ['I added this party', 'Someone else must verify a party you added.']
    ],
    rel: ['party', 'vendors'] },

  /* ---------------- masters ---------------- */
  { id: 'party', g: 'masters', tiles: ['party'], icon: 'groups', pages: ['parties', 'partyForm'], t: 'Parties (customers and vendors)', flow: 'party',
    kw: 'party customer vendor gst pan address phone email contact credit limit payment days tds msme documents waiver duplicate',
    sum: 'One record for every business you deal with. A party can be a customer, a vendor or both.',
    steps: [
      ['Start', 'Tap Parties, then New. Say whether it is a customer, a vendor or both.'],
      ['Enter the details', 'Name, legal form, GST registration and number, PAN and their business.'],
      ['Address and contacts', 'Choose the country first: it sets the dialling code and address format. Add phones and emails, and a contact person.'],
      ['Attach the documents', 'GST certificate (or no-GST declaration), PAN card and, for vendors, a cancelled cheque. PDF or photo, up to 5 MB each.'],
      ['Save', 'Duplicates are checked by GST number, PAN, phone and email. Then Accounts verifies it.']
    ],
    ifs: [
      ['The party has no PAN or another document', 'Tap No document? Ask for a waiver and say why. The CEO, GM or owner decides in Approvals.'],
      ['A party with the same details exists', 'Use that one, unless it really is a separate business.'],
      ['Credit limit, payment days, TDS', 'These are set by Accounts.'],
      ['I can change only the phones and emails', 'Your access allows saving contacts only.']
    ],
    rel: ['verify_parties', 'vendors', 'imports'] },

  { id: 'item', g: 'masters', by: ['mdm.item.create', 'mdm.item.edit', 'mdm.item.tax.edit'], tiles: ['item'], icon: 'inventory_2', pages: ['items', 'itemForm'], t: 'Items', flow: 'stock',
    kw: 'item product hsn sac gst rate selling price mrp lowest price unit category reorder critical inspect lab checklist',
    sum: 'Every product, material and service the company buys or sells.',
    steps: [
      ['Start', 'Tap Item, then New.'],
      ['Basic details', 'Name, item code, category, unit and HSN/SAC code.'],
      ['Tax', 'Take the GST rate from the HSN code (the usual case). Accounts checks it before the item can be billed or ordered.'],
      ['Prices', 'Selling rate, MRP, the lowest price allowed without approval, and the purchase rate.'],
      ['Stock, quality and lab', 'Reorder level and quantity, the critical reorder level, inspect on arrival, certificate with every delivery, lab sampling and the checklist.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['The critical reorder alert', 'Tick Critical reorder alert on and set the level for items whose purchase cannot wait. The alert blinks.'],
      ['The item has its own GST rate', 'Untick Take the GST rate from the HSN code and give its rate.']
    ],
    rel: ['hsn', 'categories', 'stock_alerts'] },

  { id: 'hsn', g: 'masters', tiles: ['hsn'], icon: 'percent', pages: ['hsn'], t: 'GST rates', flow: 'stock',
    kw: 'hsn sac gst rate notified new rate from date portal',
    sum: 'Accounts keeps one GST rate per HSN/SAC code; items follow their code.',
    steps: [
      ['Open GST rates', 'Codes in use are listed with the rate now and how many items use them.'],
      ['Set or check a rate', 'Enter the rate and save. Check it on the GST portal.'],
      ['A notified change', 'Enter the new rate, the From date and the notification. It applies on that date.']
    ],
    ifs: [['It says Rate ended: set the new rate', 'The rate is no longer valid. Set the new one; items with that code cannot be billed until you do.']],
    rel: ['item'] },

  { id: 'categories', g: 'masters', tiles: ['categories'], icon: 'category', pages: ['categories'], t: 'Item categories',
    kw: 'category purchase class ledger gst credit',
    sum: 'Group items, and set the purchase class and ledger for each group.',
    steps: [
      ['Start', 'Tap Item categories, then New. Give the name and the category it sits under.'],
      ['Purchase class and ledger', 'Pick the purchase class and the usual purchase ledger. Tick No GST credit for things such as food and vehicles.'],
      ['Save', 'Tap Save.']
    ],
    rel: ['item', 'departments'] },

  { id: 'imports', g: 'masters', tiles: ['imports'], icon: 'upload_file', pages: ['imports'], t: 'Import from Excel', flow: 'party',
    kw: 'import excel upload template parties items employees designations opening',
    sum: 'Bring in many parties, items, employees and other masters at once from an Excel file.',
    steps: [
      ['Download the format', 'Choose what to import and tap Download the Excel format.'],
      ['Fill it in', 'One row per record. Keep row 2 (the column keys) as it is.'],
      ['Attach and check', 'Attach the filled file. Every row is checked exactly as a normal save would check it.'],
      ['Correct or import', 'Rows with errors show what to correct. Tap Import the correct rows.']
    ],
    rel: ['party', 'item'] },

  /* ---------------- people & HR ---------------- */
  { id: 'registers', g: 'reports', tiles: ['registers'], icon: 'summarize', pages: ['registers', 'register'], t: 'Registers',
    kw: 'register report print csv excel purchase credit notes tds audit',
    sum: 'Ready-made lists of documents for checking, filing and audit.',
    steps: [
      ['Pick a register', 'Tap Registers and choose one.'],
      ['Filter', 'Set From and To dates and, where offered, the party, department or status, then Find.'],
      ['Print or download', 'Print it, or download it as a CSV file for Excel.']
    ] },

  /* ---------------- admin ---------------- */
  { id: 'company', g: 'admin', tiles: ['company'], icon: 'domain', pages: ['company', 'branches'], t: 'Company',
    kw: 'company pan gst address logo colours lut',
    sum: 'The company\'s legal details, logo and colours.',
    steps: [
      ['Details', 'Enter the legal form, PAN and address.'],
      ['Exports', 'Tick Exports under LUT if export bills carry no IGST.'],
      ['Logo and colours', 'Upload the logo; colours are suggested from it. The screens follow these colours.'],
      ['Save', 'Tap Save.']
    ] },

  { id: 'job_roles', g: 'admin', by: ['mdm.role.switch'], tiles: ['job_roles'], icon: 'badge', pages: ['jobRoles'], t: 'Job roles: switch them on and off',
    kw: 'job role roles designation org chart switch on off rights permissions catalogue department module accountant buyer inspector chef driver technician',
    sum: 'DigiTrans has a catalogue of job roles for every department and module. Switch on the ones your organisation uses; a role that is off gives nobody any rights.',
    steps: [
      ['Open Job roles', 'Tap Job roles on Home (Admin). Roles are grouped by department. The system roles at the top of each group are always on.'],
      ['See what a role does', 'Tap the list icon on a role: every right it gives, module by module, in plain words.'],
      ['Switch roles on or off', 'Tap the switches of the roles you want. Nothing changes until you press Update. Write the reason, then Update.'],
      ['Give the role to people', 'A role that is on can be given on Users (or through a designation on the org chart). A role that is off cannot be given.'],
      ['Its designation', 'Each job role has a designation on the org chart with the same name. It is switched with the role, so positions can be opened for it only while the role is on.']
    ],
    ifs: [
      ['I switch off a role people hold', 'You are asked first, with their names. Once off, the role gives them nothing; they are told. Their assignment is kept, so switching the role on again gives their rights back.'],
      ['The role shows "Its module is off"', 'The role works in a module your company does not have yet. It can be switched on, but it gives nothing in that module until DigiTrans switches the module on.'],
      ['A role has few rights', 'Some job roles belong to modules whose screens come in later drops. They gain those rights automatically when the screens arrive.'],
      ['We already have a designation with that name', 'Yours stays the one in use; the job role\'s own designation is not switched on beside it.']
    ],
    tips: ['Sensitive rights (salaries, personal details, attendance records, users and roles, the edit log, settings) are never given by a job role\'s module; only named roles carry them.'],
    rel: ['users'] },
  { id: 'users', g: 'admin', by: ['mdm.user.create', 'mdm.user.edit'], tiles: ['users'], icon: 'group', pages: ['users', 'access'], t: 'Users and access',
    kw: 'user role access permission allow deny reset pin password disable',
    sum: 'Who can sign in and what each person can do.',
    steps: [
      ['Add a user', 'Tap Users, then New. Enter the name, mobile number or email, language and roles.'],
      ['Hand over the one-time PIN and password', 'They are shown once. Give them to the person directly; they set their own at first sign-in.'],
      ['Adjust one person\'s access', 'Tap Access on the person. Each feature can follow the role, be allowed or be denied, with a reason and an optional end date. Then Update.'],
      ['Reset', 'If someone forgets their PIN, issue a new one-time PIN and password.'],
      ['Switch a user off', 'Set the status to inactive. Their sessions end at once.']
    ],
    ifs: [
      ['I cannot change my own access', 'Nobody changes their own access.'],
      ['I cannot allow a feature', 'You can only allow what you can do yourself.']
    ],
    rel: ['signin'] },

  { id: 'settings', g: 'admin', tiles: ['settings'], icon: 'tune', pages: ['settings'], t: 'Settings and approval limits', flow: 'approvals',
    kw: 'settings options approval limits tiers level role amount future date',
    sum: 'How the company works: the options that switch steps on or off, and who approves up to what amount.',
    steps: [
      ['Open Settings', 'Settings are grouped by area: purchase, indenting, matching, payments, sales, general.'],
      ['Change a setting', 'Change the value. Give a future date to make it start later.'],
      ['Approval limits', 'Under Approval limits, set tiers per kind of approval: up to what amount each level or role approves. Add a tier as needed.'],
      ['Save', 'Tap Save.']
    ],
    rel: ['approve', 'departments'] },

  { id: 'departments', g: 'admin', tiles: ['departments'], icon: 'corporate_fare', pages: ['departments'], t: 'Departments',
    kw: 'department head approval categories non catalogue',
    sum: 'For each department: its head and the rules for its requests.',
    steps: [
      ['Department head', 'Pick the head.'],
      ['Head approval', 'Always, above an amount, or never; optionally for stock items too.'],
      ['What it may ask for', 'Tick the item categories, and whether items not in the catalogue may be asked for.'],
      ['Save', 'Tap Save.']
    ],
    rel: ['request', 'settings'] },

  { id: 'numbers', g: 'admin', tiles: ['numbers'], icon: 'pin', pages: ['numbers'], t: 'Document numbers',
    kw: 'number series format prefix financial year',
    sum: 'The format of each document number, such as SO/{FY}/####.',
    steps: [
      ['Pick a document', 'Each document type shows its format and the next number.'],
      ['Change the format', 'Use {FY}, {YYYY}, {MM} and # for digits. Next one will be shows the result.'],
      ['Save', 'Tap Save.']
    ] },

  { id: 'archive', g: 'admin', by: ['cfg.archive_policy.edit'], tiles: ['archive'], icon: 'inventory_2', pages: ['archive'], t: 'Archive',
    kw: 'archive old records bring back restore',
    sum: 'Move old finished records out of the way to keep the system fast. They stay searchable.',
    steps: [
      ['Set a policy', 'Per area, how many days after finishing a record moves, and whether it happens every night.'],
      ['Archive now', 'Tap Archive now to move them at once.'],
      ['Bring one back', 'Open an archived record and tap Bring back.']
    ] },

  { id: 'switches', g: 'admin', tiles: ['switches'], icon: 'toggle_on', pages: ['modules'], t: 'Modules',
    kw: 'modules switch on off',
    sum: 'Which parts of DigiTrans your company uses. Modules are switched on by DigiTrans after a study of your workflow.',
    steps: [['See your modules', 'Tap Modules. Each shows whether it is on.']] },

  { id: 'edit_log', g: 'admin', tiles: ['edit_log'], icon: 'history', pages: ['editlog'], t: 'Edit log',
    kw: 'audit edit log history who changed',
    sum: 'Every change: who, when, what.',
    steps: [['Search', 'Tap Edit log and search by record, person or date.']] },

];

/* ---------------- flowcharts ---------------- */
var HELP_FLOWS = [
  { id: 'overview', t: 'Purchase at a glance', icon: 'hub',
    sum: 'How purchase, stores, quality and accounts hand work to each other. Tap a box with an arrow to open its detailed flowchart.',
    nodes: [
      ['co', 'start', 2, 0, 'Company set up: users, settings, limits', 'company'],
      ['ms', 'step', 2, 1, 'Masters: vendors, items, GST rates', 'party'],
      ['pv', 'link', 0, 2, 'Vendors: onboarding and verification', 'flow:party'],
      ['st', 'link', 1, 3, 'Stores: stock, alerts, counts', 'flow:stock'],
      ['p2p', 'link', 3, 3, 'Buy: request to pay', 'flow:p2p'],
      ['grn', 'link', 2, 4, 'Receiving and quality', 'flow:grn'],
      ['ap', 'link', 0, 4, 'Approvals', 'flow:approvals'],
      ['pay', 'step', 3, 5, 'Accounts: payables', 'pay'],
      ['end', 'end', 2, 6, 'Books, GST and registers', 'registers']
    ],
    edges: [['co', 'ms'], ['ms', 'pv'], ['ms', 'st'], ['ms', 'p2p'], ['st', 'p2p', 'shortage'], ['p2p', 'grn', 'goods'],
      ['grn', 'st', 'stock in'], ['grn', 'pay', 'bill'], ['pay', 'end']] },
  { id: 'p2p', t: 'Buy: request to pay', icon: 'shopping_bag',
    sum: 'From someone needing something to the vendor being paid.',
    nodes: [
      ['a', 'start', 2, 0, 'Someone needs material or a service', 'request'],
      ['b', 'step', 2, 1, 'Ask to buy', 'request'],
      ['c', 'decision', 2, 2, 'Head approval needed?', 'departments'],
      ['c2', 'step', 3, 2, 'Department head approves', 'approve'],
      ['c3', 'end', 4, 2, 'Turned down', ''],
      ['d', 'decision', 2, 3, 'In the store?', 'issue'],
      ['d2', 'step', 1, 3, 'Give from store', 'issue'],
      ['d3', 'end', 0, 3, 'Issued', ''],
      ['e', 'step', 2, 4, 'Purchase acknowledges or defers', 'buy'],
      ['f', 'decision', 2, 5, 'Which purchase track?', 'buy'],
      ['f1', 'step', 0, 5, 'Rate contract rate', 'contracts'],
      ['f2', 'step', 1, 6, 'RFQ: invite and compare quotes', 'rfq'],
      ['f3', 'step', 3, 6, 'Spot: quotes and justification', 'buy'],
      ['f4', 'step', 4, 5, 'Emergency: oral approval, recorded later', 'buy'],
      ['g', 'step', 2, 7, 'Make the purchase order', 'buy'],
      ['h', 'decision', 2, 8, 'Above your limit?', 'buy'],
      ['h2', 'step', 3, 8, 'Approval by amount (GM, Owner)', 'approve'],
      ['i', 'step', 2, 9, 'Send to vendor; follow up', 'buy'],
      ['j', 'link', 2, 10, 'Goods arrive: receiving and quality', 'flow:grn'],
      ['k', 'step', 2, 11, 'Supplier bill: three-way match', 'supplier_bill'],
      ['l', 'decision', 2, 12, 'Matches?', 'supplier_bill'],
      ['l2', 'step', 3, 12, 'On hold: bill dispute', 'disputes'],
      ['l3', 'step', 4, 12, 'Credit note, revised bill or accept', 'debit_notes'],
      ['m', 'step', 2, 13, 'Pay the vendor (TDS deducted)', 'pay'],
      ['m2', 'step', 1, 13, 'or confirm in the payment queue', 'queue'],
      ['n', 'end', 2, 14, 'Paid', '']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'Yes'], ['c', 'd', 'No'], ['c2', 'd', 'Approved'], ['c2', 'c3', 'Rejected'], ['d', 'd2', 'Yes'], ['d2', 'd3'], ['d', 'e', 'No'], ['d2', 'e', 'rest', 'dash'],
      ['e', 'f'], ['f', 'f1', 'contract'], ['f', 'f2', 'RFQ'], ['f', 'f3', 'spot'], ['f', 'f4', 'emergency'], ['f', 'g', 'direct'], ['f1', 'g'], ['f2', 'g'], ['f3', 'g'], ['f4', 'g'],
      ['g', 'h'], ['h', 'h2', 'Yes'], ['h', 'i', 'No'], ['h2', 'i', 'Approved'], ['h2', 'g', 'Sent back', 'r'], ['i', 'j'], ['j', 'k'], ['k', 'l'], ['l', 'm', 'Yes'], ['l', 'l2', 'No'], ['l2', 'l3'], ['l3', 'm', 'settled', 'r'],
      ['m', 'm2', '', 'dash'], ['m', 'n']] },

  { id: 'grn', t: 'Receiving and quality', icon: 'inventory',
    sum: 'From the vehicle at the gate to the goods in stock, with inspection, deviations, rejections and lab samples.',
    nodes: [
      ['a', 'start', 2, 0, 'Vehicle at the gate', 'gate'],
      ['b', 'decision', 2, 1, 'Valid open order?', 'gate'],
      ['b2', 'step', 3, 1, 'Held: Purchase head decides', 'gate'],
      ['b3', 'end', 4, 1, 'Turned away', ''],
      ['c', 'step', 2, 2, 'Receive: count, batch, expiry', 'receive'],
      ['c2', 'step', 1, 2, 'Freight paid to transporter', 'freight'],
      ['d', 'decision', 2, 3, 'Inspect on arrival?', 'inspect'],
      ['e', 'step', 3, 3, 'Inspect with the checklist', 'inspect'],
      ['f', 'decision', 3, 4, 'Result?', 'inspect'],
      ['f2', 'step', 3, 5, 'Major: Purchase head decides deviation', 'inspect'],
      ['g', 'step', 4, 5, 'Rejected: return note', 'returns'],
      ['g2', 'step', 4, 6, 'Quality claim / debit note', 'claims'],
      ['h', 'auto', 2, 6, 'Accepted goods into stock; bill pending', ''],
      ['i', 'decision', 1, 7, 'Selected for lab?', 'lab'],
      ['k', 'end', 0, 7, 'No sample', ''],
      ['i2', 'step', 1, 8, 'Seal and send the sample', 'lab'],
      ['i3', 'decision', 1, 9, 'Lab result?', 'lab'],
      ['i4', 'step', 0, 9, 'Quality claim; payment held', 'claims'],
      ['j', 'link', 2, 9, 'Supplier bill and payment', 'flow:p2p']
    ],
    edges: [['a', 'b'], ['b', 'c', 'Yes'], ['b', 'b2', 'No'], ['b2', 'c', 'Released'], ['b2', 'b3', 'Turned away'], ['c', 'c2', '', 'dash'], ['c', 'd'], ['d', 'e', 'Yes'], ['d', 'h', 'No'],
      ['e', 'f'], ['f', 'h', 'Pass / minor'], ['f', 'f2', 'Major'], ['f', 'g', 'Critical'], ['f2', 'h', 'Accepted'], ['f2', 'g', 'Refused'], ['g', 'g2'],
      ['h', 'i'], ['i', 'i2', 'Yes'], ['i', 'k', 'No'], ['i2', 'i3'], ['i3', 'j', 'Pass'], ['i3', 'i4', 'Fail'], ['h', 'j', 'bill']] },
  { id: 'party', t: 'Parties: onboarding and verification', icon: 'groups',
    sum: 'A new customer or vendor, from entry to ready for business.',
    nodes: [
      ['a', 'start', 1, 0, 'New customer or vendor', 'party'],
      ['b', 'step', 1, 1, 'Enter the party; duplicates checked', 'party'],
      ['c', 'decision', 1, 2, 'All documents?', 'party'],
      ['c2', 'step', 2, 2, 'Ask for a waiver', 'party'],
      ['c3', 'step', 2, 3, 'CEO, GM or Owner decides', 'approve'],
      ['c4', 'step', 3, 3, 'Add the document', 'party'],
      ['d', 'step', 1, 4, 'Accounts verifies (not the one who added it)', 'verify_parties'],
      ['e', 'decision', 1, 5, 'Customer or vendor?', ''],
      ['f', 'step', 0, 6, 'Accounts sets the credit limit', 'party'],
      ['f2', 'end', 0, 7, 'Ready to sell to', ''],
      ['g', 'step', 2, 6, 'Vendor review, approval, activation', 'vendors'],
      ['g2', 'end', 2, 7, 'Ready to buy from', '']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'd', 'Yes'], ['c', 'c2', 'No'], ['c2', 'c3'], ['c3', 'd', 'Waived'], ['c3', 'c4', 'Refused'], ['c4', 'd', '', 'r'], ['d', 'e'], ['e', 'f', 'customer'], ['e', 'g', 'vendor'], ['f', 'f2'], ['g', 'g2']] },

  { id: 'stock', t: 'Stores: stock, alerts and counts', icon: 'warehouse',
    sum: 'How stock is watched. Alerts only inform: nothing is bought until someone asks to buy.',
    nodes: [
      ['a', 'auto', 1, 0, 'Stock moves: deliver, issue, receive, job work', 'stock'],
      ['b', 'decision', 1, 1, 'Usable stock at reorder level?', 'item'],
      ['b2', 'end', 0, 1, 'No alert', ''],
      ['c', 'auto', 1, 2, 'Notice to Stores and Purchase', 'stock_alerts'],
      ['d', 'decision', 1, 3, 'At critical level (if on)?', 'item'],
      ['d2', 'auto', 2, 3, 'Blinking alert; Production and GM told', 'stock_alerts'],
      ['e', 'step', 1, 4, 'Stock alerts: tick and Ask to buy', 'stock_alerts'],
      ['f', 'link', 1, 5, 'Request to pay', 'flow:p2p'],
      ['g', 'step', 3, 0, 'Day-end count', 'count'],
      ['g2', 'decision', 3, 1, 'Flagged lines?', 'count'],
      ['g3', 'step', 4, 1, 'Add a remark', 'count'],
      ['g4', 'step', 3, 2, 'Second person verifies', 'count'],
      ['g5', 'step', 3, 3, 'Commit: difference posted, day locked', 'count'],
      ['g6', 'step', 4, 4, 'Correction with approval', 'count'],
      ['j', 'step', 3, 5, 'Job work: send and take back', 'jobwork']
    ],
    edges: [['a', 'b'], ['b', 'b2', 'No'], ['b', 'c', 'Yes'], ['c', 'd'], ['d', 'd2', 'Yes'], ['d', 'e', 'No'], ['d2', 'e'], ['e', 'f'],
      ['g', 'g2'], ['g2', 'g3', 'Yes'], ['g2', 'g4', 'No'], ['g3', 'g4'], ['g4', 'g', 'Sent back', 'l'], ['g4', 'g5', 'Verified'], ['g5', 'g6', 'wrong later', 'dash']] },

  { id: 'approvals', t: 'Approvals', icon: 'thumb_up',
    sum: 'One approval path for every kind of document. Nobody approves their own.',
    nodes: [
      ['a', 'start', 1, 0, 'A document goes beyond a limit', 'settings'],
      ['b', 'auto', 1, 1, 'Sent to people of the right level (never the raiser)', 'settings'],
      ['c', 'step', 1, 2, 'Waiting for you: open and decide', 'approve'],
      ['c2', 'auto', 2, 2, 'Reminders, then the next level', ''],
      ['d', 'decision', 1, 3, 'Decision', 'approve'],
      ['e', 'decision', 1, 4, 'Another tier above?', 'settings'],
      ['e2', 'step', 2, 4, 'GM recommends; Owner decides', 'approve'],
      ['f', 'end', 1, 5, 'Document goes ahead', ''],
      ['g', 'step', 0, 3, 'Raiser changes and sends again', ''],
      ['h', 'end', 2, 3, 'Stopped', ''],
      ['i', 'auto', 0, 1, 'Changing the document cancels the request', '']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'no answer', 'dash'], ['c', 'd'], ['d', 'e', 'Approve'], ['d', 'g', 'Send back'], ['d', 'h', 'Reject'], ['g', 'b', '', 'l'], ['e', 'e2', 'Yes'], ['e', 'f', 'No'], ['e2', 'f'], ['i', 'b', '', 'dash']] }
];

/* ---------------- the action ---------------- */
/** Who holds what, by the roles' own rights (not one person's overrides). `rolesWith(codes)` gives the role names. */
function dtHelpWho_(user) {
  var permById = {}; Store.all('mdm.permission').forEach(function (p) { permById[p.id] = p; });
  var byRole = {};
  Store.all('mdm.role_permission').forEach(function (rp) { var p = permById[rp.permission_id]; if (p && user.modules[p.module] !== false) (byRole[rp.role_id] = byRole[rp.role_id] || {})[p.code] = true; });
  var roles = Store.all('mdm.role').filter(function (r) { return ['DT_SUPER', 'CLIENT_SUPER'].indexOf(r.code) < 0 && (!r.status || r.status === 'active'); });
  var rolesWith = function (codes) { return roles.filter(function (r) { var have = byRole[r.id] || {}; return codes.some(function (c) { return have[c]; }); }).map(function (r) { return r.name; }); };
  var tiles = {};
  TILES.forEach(function (t) { tiles[t.a] = t.emp ? ['Every employee'] : t.test ? ['Line managers'].concat(rolesWith(['hr.attendance.view'])) : rolesWith(t.any || [t.p]); });
  return { tiles: tiles, rolesWith: rolesWith };
}

function dtHelpTopicOut_(t, who, mine) {
  var names = t.all ? ['Everyone'] : t.emp ? ['Every employee'] : [];
  var from = t.by && who.rolesWith ? [who.rolesWith(t.by)] : (t.tiles || []).map(function (a) { return (who.tiles || {})[a] || []; });
  from.forEach(function (list) { list.forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); }); });
  var open = (t.tiles || []).map(function (a) { return mine[a]; }).filter(Boolean)[0] || (t.emp && mine.my_profile) || null;
  return { id: t.id, g: t.g, t: t.t, icon: t.icon, pages: t.pages || [], kw: t.kw || '', sum: t.sum, steps: t.steps || [], ifs: t.ifs || [], tips: t.tips || [],
    rel: t.rel || [], flow: t.flow || '', who: names, open: open ? { page: open.page, a: open.a } : null };
}

/** help.guide: the topics this person may see, and every flowchart with their part marked. */
function apiHelp_(p, user) {
  var emp = null;   // employees come with the HR module
  var mine = {}; dtMyTiles_(user, emp).forEach(function (t) { mine[t.a] = t; });
  var who = dtHelpWho_(user), all = !!user.isDigiTrans;
  var seen = {}, topics = HELP_TOPICS.filter(function (t) {
    var ok = all || t.all || (t.emp && !!emp) || (t.tiles || []).some(function (a) { return !!mine[a]; });
    if (ok) seen[t.id] = true; return ok;
  }).map(function (t) { return dtHelpTopicOut_(t, who, mine); });
  topics.forEach(function (t) { t.rel = t.rel.filter(function (r) { return seen[r]; }); });
  var byId = {}; HELP_TOPICS.forEach(function (t) { byId[t.id] = t; });
  var flows = HELP_FLOWS.map(function (f) {
    return { id: f.id, t: f.t, icon: f.icon, sum: f.sum, edges: f.edges,
      nodes: f.nodes.map(function (n) {
        var ref = n[5] || '', t = byId[ref], link = ref.indexOf('flow:') === 0 ? ref.slice(5) : '';
        var whoN = t ? dtHelpTopicOut_(t, who, mine).who : link ? [] : ['The system'];
        if (!t && !link && n[1] !== 'auto') whoN = [];
        return { id: n[0], k: n[1], c: n[2], r: n[3], l: n[4], topic: t && seen[t.id] ? t.id : '', link: link, who: whoN,
          mine: !!(t && seen[t.id] && !t.all) || (n[1] === 'auto' ? false : !!(t && t.all)) };
      }) };
  });
  return { version: HELP_VERSION, groups: HELP_GROUPS, topics: topics, flows: flows };
}

/** help.public: what the sign-in screen may show before anyone signs in. */
function apiHelpPublic_() {
  return { version: HELP_VERSION, groups: HELP_GROUPS.filter(function (g) { return g.g === 'start'; }),
    topics: HELP_TOPICS.filter(function (t) { return t.pub; }).map(function (t) { return dtHelpTopicOut_(t, {}, {}); }), flows: [] };
}

var HELP_ACTIONS = { 'help.guide': { fn: apiHelp_, allowMustChange: true } };
