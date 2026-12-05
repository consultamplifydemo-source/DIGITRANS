// The screenshots of the purchase manual: who, which screen, what to do first, and which buttons to mark (text, what the legend says).
module.exports = d => {
  const no = (table, id, f) => (Store.get(table, id) || {})[f];
  const po = k => d.P[k] && no('purchase.purchase_order', d.P[k].id, 'po_no');
  const rq = k => d.R[k] && no('purchase.purchase_request', d.R[k].id, 'pr_no');
  const addItem = async (h, name, fnName) => h.eval(([n, f]) => { const it = (S.rq || S.po || {}).items.filter(i => i.name === n)[0]; if (it) window[f](it.id); }, [name, fnName]);
  return [
    // ---------- getting around
    { id: 'signin', who: null, anchor: 'tour-signing-in', title: 'The sign-in screen',
      act: async h => { await h.fill('#login', 'priya@demo.in'); },
      hl: [['', 'Type your mobile number, e-mail or employee ID here, then press Enter.', '#login'], ['Use password', 'Tap this to sign in with a password instead of the 6-digit PIN.'], ['Help', 'Help works even before you sign in.']] },
    { id: 'home', who: 'pexec', anchor: 'tour-home-and-the-side-menu', title: 'Home: the tiles you are allowed to use',
      hl: [['Ask to buy', 'Ask to buy: anyone can ask for something to be bought.'], ['Purchase orders', 'Purchase orders: Purchase\'s main screen.'], ['Requests for quotation', 'Requests for quotation (RFQs).'], ['Supplier bills', 'Supplier bills (Accounts).'], ['Notices', 'Notices: what the app has told you.'], ['Help', 'Help: opens the guide for any screen.']] },
    { id: 'help', who: 'pexec', anchor: 'tour-help-on-every-screen', title: 'Help opens over the screen you are on',
      go: 'buy', act: async h => { await h.eval(() => { if (typeof helpOpen === 'function') helpOpen(); else document.querySelector('button[aria-label="Help"]').click(); }); await h.wait(1200); },
      hl: [['Guide me', 'Guide me walks you through the screen one step at a time.'], ['What if', 'What if… answers the questions people ask most.'], ['Workflow', 'Workflow shows the flowchart, with your part marked.']] },

    // ---------- chapter 1
    { id: 'req-list', who: 'prod', go: 'requests', anchor: 's-1-2', title: 'Ask to buy: your requests and where each one stands',
      hl: [['New', 'New: start a request.'], ['Open', 'Open shows requests still being worked on; All shows every one.'], ['Waiting for approval', 'The status of each request, in plain words.'], ['Part done', 'Part done: some was given or bought, the rest is still coming.']] },
    { id: 'req-form', who: 'prod', go: 'requests', anchor: 's-1-1', title: 'A new request with two items',
      act: async h => { await h.eval(() => openRequest()); await h.wait(1200); await addItem(h, 'Packing boxes', 'addReqLine'); await addItem(h, 'Safety gloves', 'addReqLine'); await h.fill('#rq_reason', 'Dispatch of the December orders'); await h.fill('#rl_q0', 400); await h.fill('#rl_q1', 50); },
      hl: [['For the production floor', 'Tick this when the goods are for the production floor.'], ['Needed by', 'The day you need it by.'], ['Why', 'Why you need it, in a few words.'], ['Urgent', 'Urgency: routine, urgent or critical.'], ['', 'Pick each item from the list; the stock in hand shows beside it.', '#rq_add'], ['Send', 'Send gives it to Purchase (or to your head, when your department needs approval). Save keeps it as a draft.']] },
    { id: 'req-view', who: 'prod', go: 'requests', anchor: 's-1-2', title: 'A request that was partly given from store',
      act: async h => { await h.tap(rq('gloves'), 1400); }, hl: [['Part done', 'Part done: the store gave 40 of 60.'], ['Ask again', 'Ask again makes a new draft with the same lines.']] },
    { id: 'issue', who: 'store', go: 'issue', anchor: 's-1-4', title: 'Give from store',
      hl: [['Check reorder levels', 'Check reorder levels makes a draft request for items below their level.'], ['Give', 'Give: hands over what the store has against a request.']] },

    // ---------- chapter 2, 4
    { id: 'buy', who: 'pexec', go: 'buy', anchor: 'ch-4', title: 'Purchase orders: the figures at the top and the To buy list',
      hl: [['Open orders, still to come', 'Open orders still to come, with their value.'], ['Late orders', 'Late orders: goods not here by the promised day.'], ['Waiting for approval', 'Orders waiting for someone to approve.'], ['Supplier bills on hold', 'Bills on hold because they do not match.'], ['Make purchase order', 'Make purchase order starts a new order.'], ['To buy', 'The To buy list: tick lines from one or more requests to put them on one order.']] },
    { id: 'buy-req', who: 'pexec', go: 'buy', anchor: 's-2-1', title: 'A request on the To buy list, as Purchase sees it',
      act: async h => { await h.eval(id => openRequest(id), d.R.resin.id); await h.wait(1400); },
      hl: [['Acknowledge', 'Acknowledge: tell the asker Purchase is on it.'], ['Defer', 'Defer to a later date, with a note.'], ['Reject', 'Turn it down, with a reason the asker sees.'], ['Add a quote', 'Add a quote typed in from a vendor’s letter, call or e-mail.'], ['RFQ/2026', 'The RFQ sent for this request.'], ['Make purchase order', 'Make purchase order from this request.']] },
    { id: 'po-form', who: 'pexec', go: 'buy', anchor: 's-4-1', title: 'A new purchase order',
      act: async h => { await h.tap('Make purchase order', 1600); },
      hl: [['Vendor', 'Pick the vendor. Its rating shows beside the name.'], ['Expected', 'The day the goods should arrive.'], ['Purchase track', 'The way you are buying: direct, contract rate, RFQ, spot or emergency.'], ['Item', 'Add each item. GST comes from the item, never typed.'], ['Send', 'Send it for approval. Save keeps a draft.']] },
    { id: 'po-view', who: 'pexec', go: 'buy', anchor: 's-4-3', title: 'An approved order: send it and follow it up',
      act: async h => { await h.tap(po('resin'), 1500); },
      hl: [['Mark as sent', 'Mark as sent once the order has gone to the vendor.'], ['Vendor acknowledged', 'Vendor acknowledged: the vendor confirmed it.'], ['Log a follow-up', 'Log a follow-up after each call or message.'], ['Date promised by the vendor', 'Date promised by the vendor.'], ['Amend', 'Amend: change quantity, date or rate.'], ['PDF and send', 'Print it, or make a PDF and send it.']] },
    { id: 'po-late', who: 'pexec', go: 'buy', anchor: 's-4-5', title: 'A late order, part received',
      act: async h => { await h.tap(po('gloves'), 1500); },
      hl: [['Receive goods', 'The receipts made against this order.'], ['TP-0912', 'The supplier bill for it, and where it stands.'], ['Log a follow-up', 'Log a follow-up when you chase the rest.'], ['Order again', 'Order again makes a new draft with the same lines.']] },
    { id: 'approvals', who: 'owner', go: 'approvals', anchor: 's-4-2', title: 'Approvals: what is waiting for you',
      hl: [['Approve', 'Approve.'], ['Send back', 'Send back for a change, with a comment.'], ['Reject', 'Reject, with a comment.'], ['Approve with the others ticked', 'Tick several and approve them together with Approve the ticked.']] },

    // ---------- chapter 3
    { id: 'rfq-list', who: 'pexec', go: 'rfqs', anchor: 's-3-2', title: 'Requests for quotation',
      hl: [['New', 'New RFQ.'], ['RFQ/', 'Each RFQ: vendors invited, quotes in, reply-by date and stage.']] },
    { id: 'rfq-view', who: 'pexec', go: 'rfqs', anchor: 's-3-2', title: 'One RFQ with the quotes that came in',
      act: async h => { await h.tap('RFQ/', 1500); },
      hl: [['Compare and choose', 'Compare and choose opens the evaluation sheet.'], ['Landed', 'Landed cost decides the rank: value plus freight.'], ['Secondary score', 'The secondary score (delivery, payment terms, vendor rating) is shown beside it.'], ['Print', 'Print the RFQ letter for each vendor.']] },
    { id: 'rfq-eval', who: 'pexec', go: 'rfqs', anchor: 's-3-3', title: 'The evaluation sheet',
      act: async h => { await h.tap('RFQ/', 1500); await h.tap('Compare and choose', 1500); },
      hl: [['Weightage of the parameters', 'The weights of the secondary score; try others and see the scores move.'], ['Use these weights', 'Use these weights saves them for this RFQ.'], ['Landed', 'Landed cost and its rank.'], ['Award', 'Award to a vendor. Choosing anyone but the lowest asks for a reason.']] },
    { id: 'contracts', who: 'pexec', go: 'contracts', anchor: 's-3-4', title: 'Rate contracts',
      act: async h => { await h.tap('RC/', 1400); },
      hl: [['Active', 'Active: orders for these items take this rate.'], ['Safety gloves', 'The items, their rates and the quantity limits.']] },

    // ---------- chapter 5, 6
    { id: 'vendors', who: 'head', go: 'vendors', anchor: 's-5-3', title: 'Vendors, by where they stand',
      hl: [['Applied', 'Filter by stage: applied, under review, approved, active, watch, suspended, temporary, blacklisted.'], ['New vendor', 'New vendor.'], ['Link for new vendors to register', 'A link new vendors can register themselves with.'], ['star', 'The vendor\'s latest monthly rating.']] },
    { id: 'vendor-view', who: 'head', go: 'vendors', anchor: 's-5-1', title: 'One vendor: status, documents, items and portal link',
      act: async h => { await h.tap('Kerala Polymers', 1500); },
      hl: [['Watch', 'Where the vendor stands (here: on watch after a low score).'], ['Make a portal link', 'Make a portal link for the vendor.'], ['Documents', 'Documents, with their numbers and the dates they expire.'], ['Items this vendor may supply', 'The items this vendor may supply.']] },
    { id: 'scores', who: 'head', go: 'scores', anchor: 's-5-6', title: 'Vendor scores',
      hl: [['Work out scores', 'Work out scores for last month now (it is also done on the 1st).'], ['Close the review', 'Close a review once the vendor has been talked to.']] },

    // ---------- chapter 7
    { id: 'gate', who: 'store', go: 'gate', anchor: 's-7-1', title: 'Deliveries at the gate', phone: true,
      hl: [['Scan the order number', 'Scan the order number from the vendor\'s challan.'], [po('resin') || 'PO/', 'Orders expected today.'], ['Save', 'Save the arrival: vehicle, challan number, weight.']] },
    { id: 'receive', who: 'store', go: 'receive', anchor: 's-7-2', title: 'Receive goods with the checklist', phone: true, maxH: 2200,
      hl: [['GE/2026', 'The gate entry this delivery came with.'], ['Moisture', 'A number to measure: the grade shows as you type.'], ['Pass', 'Pass or fail for yes/no points.'], ['Save', 'Save the receipt.', 'button', 1]] },

    // ---------- chapter 9
    { id: 'pbills', who: 'acct', go: 'pbills', anchor: 's-9-1', title: 'Supplier bills',
      hl: [['Overdue', 'Overdue shows only bills past their due date.'], ['On hold', 'On hold: the bill did not match the order or the receipt.'], ['Posted', 'Posted: in the books, payable on its due date.']] },
    { id: 'pbill-held', who: 'acct', go: 'pbills', anchor: 's-9-2', title: 'A bill on hold, with the difference shown',
      act: async h => { await h.tap('TP-0912', 1500); },
      hl: [['On hold', 'Why it is on hold: the bill does not match the order or the receipt.'], ['Bill disputes', 'The dispute opened for it; the Purchase head settles it.'], ['Safety gloves', 'The lines, with the rate billed against the rate ordered.']] },
    { id: 'disputes', who: 'head', go: 'disputes', anchor: 's-9-3', title: 'Bill disputes',
      act: async h => { await h.tap('TP-0912', 1400); },
      hl: [['What the vendor said', 'Note what the vendor said, each time you talk, and how.'], ['Credit note', 'How it ends: credit note, revised bill, or accept the difference.'], ['Resolve', 'Resolve closes the dispute.']] },

    // ---------- chapter 11
    { id: 'pay', who: 'acct', go: 'pay', anchor: 's-11-2', title: 'Pay vendors',
      hl: [['Periyar Steels', 'Pick the vendor: what is due shows beside it.'], ['Bank transfer', 'How it is paid.'], ['Save', 'Save the payment; it settles the ticked bills, then the oldest.']] },
    { id: 'queue', who: 'acct', go: 'queue', anchor: 's-11-3', title: 'The payment queue',
      hl: [['Bank file', 'Bank file: one line per vendor for your bank\'s upload.'], ['Confirm paid', 'Confirm paid, with the bank\'s reference.']] },

    // ---------- chapter 10, 12, 14
    { id: 'debit', who: 'acct', go: 'debitNotes', anchor: 's-10-1', title: 'Debit notes', hl: [['New', 'New debit note.'], ['Draft', 'Draft, posted or cancelled.']] },
    { id: 'freight', who: 'store', go: 'freight', anchor: 's-10-2', title: 'Freight paid on arrival', hl: [['Pay freight', 'Pay freight for a delivery that just came.']] },
    { id: 'landed', who: 'acct', go: 'landed', anchor: 's-10-3', title: 'Freight and charges billed separately', hl: [['New', 'New: a transporter\'s or agent\'s bill to share over the goods.']] },
    { id: 'registers', who: 'head', go: 'registers', anchor: 'ch-12', title: 'Registers', maxH: 1300,
      hl: [['10.01 Purchase order register', 'Tap a register to open it.'], ['10.04 Pending bill match', 'Goods received but not billed, and bills on hold.']] },
    { id: 'settings', who: 'sup', go: 'settings', anchor: 'ch-14', title: 'Settings', maxH: 1300,
      hl: [['Save', 'Save after changing a setting; a future date applies it from that day.']] }
  ].concat(require('./steps2.js')(d)).concat(require('./steps3.js')(d));
};
