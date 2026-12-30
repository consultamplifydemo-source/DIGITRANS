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
var HELP_VERSION = '2026-12-30';

var HELP_GROUPS = [
  { g: 'start', t: 'Getting started', icon: 'school' },
  { g: 'mywork', t: 'My work', icon: 'person' },
  { g: 'purchase', t: 'Purchase', icon: 'shopping_bag' },
  { g: 'stores', t: 'Stores', icon: 'warehouse' },
  { g: 'quality', t: 'Quality', icon: 'verified' },
  { g: 'accounts', t: 'Accounts', icon: 'account_balance' },
  { g: 'masters', t: 'Masters', icon: 'database' },
  { g: 'reports', t: 'Reports', icon: 'summarize' },
  { g: 'admin', t: 'Admin', icon: 'admin_panel_settings' }
];

var HELP_TOPICS = [
  /* ---------------- getting started ---------------- */
  { id: 'start', g: 'start', all: true, icon: 'school', pages: ['home', 'soon'], t: 'Getting started',
    kw: 'home tiles departments department page dashboard banner menu language english hindi malayalam sign out back',
    sum: 'DigiTrans Purchase & Stores keeps the buying and the store on one shared set of records: vendors, items, stock and documents. Your Home screen shows only the tiles for the work you are allowed to do.',
    steps: [
      ['Sign in', 'Enter your mobile number, employee ID or email, then your 6-digit PIN or your password.'],
      ['Read the banners', 'Banners at the top of Home tell you what needs you: Waiting for you (approvals), Stock alerts and Notices. Tap a banner to go straight there.'],
      ['Open a department', 'Home shows your departments. Tap one: a department with a dashboard opens on its cards, with its tasks below them under Work in, for example Work in Purchase; a department with a single task opens that task straight away. Each task tile opens one piece of work. On a wide screen the departments and their tasks are in the menu on the left: tap a department\'s name to open its page.'],
      ['Find your way back', 'The arrow at the top left takes you one screen back. The house icon takes you to Home from any screen.'],
      ['Choose your language', 'Tap English, हिंदी or മലയാളം on Home. Your choice is kept for your next sign-in.'],
      ['Get help on any screen', 'Tap the question mark at the top of any screen, or press F1 on a keyboard. Help opens at the topic for that screen.'],
      ['Sign out', 'Tap the sign-out icon at the top right when you finish, especially on a shared phone or computer.']
    ],
    ifs: [
      ['I cannot see a tile that a colleague has', 'Tiles follow your role and the modules your company uses. If you need one for your work, ask your Super admin to check your access.'],
      ['Home looks different from a colleague\'s', 'Home shows the departments your roles work in, so a colleague with other roles sees other departments. Everyone sees departments; there is no switch to show the tiles in one list.'],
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
      ['A record shows In the archive', 'Older finished records are moved to the archive. Tick Include archived to see them. They can be brought back if needed.'],
      ['The same message shows ×2', 'A message that comes again while it is still on screen is not shown twice: it moves to the top with how many times it came. Tap it to close it.', []],
      ['Taking a list to Excel', 'Lists and reports have a Download for Excel (CSV) or Excel button: the rows shown go into a file Excel opens, in Hindi and Malayalam too. Nothing is changed by downloading.'],
      ['A save that was cut off', 'If the connection drops in the middle of a save, DigiTrans finishes it by itself from its own record within about a quarter of an hour. When it cannot, it takes back what the save had added and tells the Accounts manager what to enter again, so nothing half-made is used.'],
      ['Why my text starts with a capital', 'Names, addresses, notes, reasons and other text you type are saved with the first letter in capital: ravi kumar becomes Ravi kumar; the rest stays as you typed it. Codes, document numbers, GST numbers, e-mails, mobiles and links are kept exactly. A word like pH or iPhone, and Hindi or Malayalam, are left as they are. If your company keeps text in capitals (Settings › general, Typed text is saved with: all), everything you type is saved and shown in capitals, RAVI KUMAR, item codes and document numbers too; e-mails, links, bar codes, sign-in names and passwords stay as typed.'],
      ['Finding something quickly', 'The Find box at the top of a list answers as you type. The list is loaded once when the screen opens, and each letter narrows it at once: type any words in any order (a name and a city, a bill number, part of a mobile number with or without spaces). The closest matches appear under the box: tap one to fill it in. On a very long list, a name not among those loaded is still found after a moment. A filter chip loads the list again.'],
      ['A message is covered by a pop-up', 'Messages always show on top of pop-ups and Help, so a warning or an error is never hidden behind a window. Tap it to close it.'],
      ['The button goes grey when I tap it', 'From the moment you tap Save, Send, OK or any button that sends something, it stays grey until DigiTrans answers. A second tap does nothing, so a double tap cannot make two entries. When the answer is a refusal the button comes back, so you can fix what the message says and tap again.'],
      ['I refreshed the page', 'Refreshing the browser, with F5 or the refresh button, opens the same screen and the same record again, with its latest figures, instead of sending you to Home. This holds for this browser tab only, while you are signed in. A form you had not saved starts empty again. If the record was archived or is no longer there, you land on Home. Signing out and in again also starts at Home.'],
      ['Who changed this record, and when', 'On a record screen (an order, a bill, a note, a request, a party, an item, an employee and the other documents), the clock button in the header opens its History: one line for each thing done to it and to its lines, newest first, with who did it and when. For example: Asha Nair raised it, Ravi Kumar changed a line: Quantity from 10 to 12, Ravi Kumar approved it: within budget. Anyone who can open the record sees its history; values kept hidden (sealed quotes, private details) stay hidden. Changes made by the system show as System. A record with a long past may end with Earlier history is in the edit log: whoever keeps the Edit log can find the rest there.'],
      ['Find: best matches first, and a typo forgiven', 'Find boxes and the item box on order, request and other line forms answer as you type. Type any words in any order; dots, commas and hyphens do not matter (abtec finds A.B. Tec), and one letter wrong, missing or swapped in a longer word is forgiven (stell finds steel). The best matches come first and the part that matched is marked. In the item box, the items you picked last come first; ↓ and ↑ move, Enter picks, Esc closes, and the scan button reads a barcode. Archived records are left out until you tick Include archived; you cannot put an archived item on a new document.'],
      ['A list shows at once, then changes a little', 'To save you waiting, a list such as Parties or Items first shows the copy kept on this computer or phone from your last visit, and checks with DigiTrans straight away and again every 5 minutes while you are using it. So you may see the list appear at once and then its figures fill in, or a row change. Amounts due and stock on hand are always taken from DigiTrans, never from the kept copy, and nothing you save is ever built from it. Saving anything clears the kept copies, and so does signing out or changing company. On a shared computer, always sign out.']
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
      ['Search', 'Type a few words, such as reorder level or reject goods. Results show matching topics and flowchart steps.'],
      ['Follow the steps', 'Tap Guide me to go through a topic one step at a time, or read the whole list.'],
      ['Check What if', 'Each topic ends with common situations and what to do in each.'],
      ['See the whole workflow', 'Open Workflow for the flowcharts. Your part is highlighted. Tap any box to see who does it and to open its topic.'],
      ['Go to the screen', 'Tap Open this screen to close Help and start the work.']
    ],
    ifs: [
      ['Will closing Help lose what I typed?', 'No. Help opens over your screen and closes back to it, with everything as you left it.'],
      ['Show all steps, See it in the workflow and Open this flowchart', 'In a topic, Show all steps lists every step at once instead of one by one; See it in the workflow opens the flowchart with this topic marked; in a flowchart, a box with an arrow opens its own flowchart with Open this flowchart.']
    ],
    tips: [
      'Terms explains the business words: what each means and why it exists. A topic often starts with What it means, and words in the text that are underlined open their meaning.',
      'On a computer, tap the arrows at the top of Help to fill the whole screen; it shows more side by side and stays that way until you tap them again.'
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
      ['It comes in bags or boxes', 'Pick the unit next to the quantity (2 BAG). The request keeps it as asked and works it out in the stock unit; the rate follows the unit.'],
      ['The store has it', 'The store gives it to you from stock. Purchase is not involved.'],
      ['It was deferred', 'Purchase has set a later date. The notice tells you the date.'],
      ['It was turned down', 'The notice gives the reason. Send a new request if it is still needed.'],
      ['The item category is not allowed', 'Each department may ask only for certain item categories. Ask your department head.'],
      ['"Not in the list" is missing', 'It shows only when your department may ask for things that are not in the item list. Ask your department head or the Super admin to allow it for your department, or ask the store to add the item to the list first, then pick it here.', ['requestForm:field.non_catalogue']],
      ['Purchase links what you described to an item', 'When you describe something that is not in the list, Purchase picks the matching item (Pick the item) before ordering. You need do nothing; only Purchase sees that button.', ['requestForm:field.pick_item']],
      ['"Confirm service done" is missing', 'It shows on a service line once it has been ordered, and only to the person who asked for it or the store. If the work is not finished yet, wait; if someone else asked, they confirm it.', ['requestForm:action.confirm_service']],
      ['Purchase acknowledges your request', 'Once your request is approved, Purchase taps Acknowledge to say they have it, and you get a notice. Only Purchase sees that button, and only on approved requests.', ['requestForm:action.acknowledge']],
      ['"Add a quote" and "RFQ" are for Purchase', 'Purchase collects vendors\' quotes on the request, or sends a request for quotation (RFQ). Only Purchase sees these buttons, while the request is open.', ['requestForm:action.add_quote', 'requestForm:action.rfq']],
      ['Asking for the same things again', 'On a request you sent, Ask again makes a new draft with the same lines: items, quantities, units, rates and purposes. Change what you need and send it; nothing goes to the store or Purchase until you do.', []],
      ['Making the purchase order from the request', 'People in Purchase see Make purchase order on a request that is approved and not given from store: it opens a new purchase order with the request\'s lines.'],
      ['What each status means: Request to buy', 'Draft: being prepared; nothing is posted or sent yet. Waiting for approval: waiting for someone to approve it (in Approvals). Approved: approved; it can go ahead. Acknowledged: Purchase has taken it up. Deferred: put off to a date. Part done: some given or ordered. Done: all given or ordered. Turned down: turned down, with the reason. Cancelled: stopped before it was finished; whatever it had posted is taken back. Withdrawn: taken back by the person who raised it.'],
      ['What each status means: Vendor quote', 'Received: received. Chosen: chosen for the order. Not chosen: another quote was chosen. Withdrawn: the vendor took it back.']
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
      ['What comes here?', 'Discounts above a limit, prices below the floor, credit releases, requests and purchase orders above an amount, order amendments, requests to cancel a sent purchase order, emergency purchases recorded afterwards, stock count corrections, scrap, document waivers for parties, and new positions.'],
      ['The document was changed after I was asked', 'The change cancels the request, and a new one is raised for the changed document.'],
      ['I was away', 'A request that waits too long sends reminders and then moves to the next level.'],
      ['Approving several at once', 'When more than one request waits, each has a tick box: tick the ones you are happy with and tap Approve the ticked. They are approved one after another, each with the same checks as its own Approve button and with any comment you typed under it. If one cannot be approved, the rest stop and the reason is shown. Rejecting and sending back are still done one at a time.', ['approvals:ap.bulk', 'approvals:ap.tick']],
      ['Which request has waited longest', 'Requests waiting for you come the oldest first, each marked with how long it has waited (Since today, Waiting 1 day, Waiting 3 days). Overdue in red means its reminder time has passed: it may go up to the next person soon, so decide it first.', []],
      ['What each status means: Approval request', 'Draft: being prepared; nothing is posted or sent yet. Sent for approval: waiting for the first person who decides. Being checked: moved on to the next level. Approved: approved; it can go ahead. Turned down: turned down, with the reason. Came back: sent back to the raiser to change. Withdrawn: taken back by the person who raised it. No longer counts: the document changed after it was sent, so the request no longer counts.'],
      ['A request to cancel a purchase order', 'A Cancel a purchase order card comes from someone who sent an order and now wants it cancelled; the reason is shown. Approve cancels the order: its requests are freed and any approval still waiting on it is withdrawn. Turn down, with a comment, leaves the order as it was and tells the asker. There is no Send back on these cards.']
    ],
    rel: ['settings', 'buy'] },

  { id: 'buy', g: 'purchase', by: ['purchase.purchase_order.create'], tiles: ['buy'], icon: 'shopping_bag', pages: ['buy', 'poForm', 'poView'], t: 'Purchase orders', flow: 'p2p',
    kw: 'purchase order po vendor to buy list quotes track direct contract rfq spot emergency amend close short follow up acknowledge freight',
    sum: 'Turn approved requests into orders on vendors, get them approved, send them and follow them up.',
    steps: [
      ['See what to buy', 'Tap Purchase orders. The To buy list shows request lines the store could not give.'],
      ['Tick the lines', 'Tick lines from one or more requests and tap Order ticked lines to put them on one order.'],
      ['Choose the vendor and track', 'Pick an active vendor and the purchase track: direct, rate contract or RFQ. Vendors linked to the items on the order come first (★), and once a vendor is picked its own items come first in the item list.'],
      ['Enter rates and dates', 'Enter the rate before GST, Expected on and the expected freight. The line shows the GST %, the last rate paid and the item master rate.'],
      ['Add quotes if needed', 'Above a set value you need a minimum number of quotes. Choosing a quote that is not the lowest needs a note.'],
      ['Send for approval', 'Sending puts the order in Approvals for someone at the level its amount needs, never you. Only a level named in the settings (usually the owner) is approved as it sends.'],
      ['Send it to the vendor', 'Print the order, then tap Mark as sent and say how it was sent.'],
      ['Follow it up', 'Log a follow-up with what the vendor said, and record when the vendor acknowledged.']
    ],
    ifs: [
      ['Spot purchase', 'Something small bought at once from a shop is no longer a purchase order: use Spot or emergency buy. A purchase order may no longer take the spot track; a spot order made before stays as it is and can be opened.'],
      ['Emergency purchase', 'Something needed now, approved by someone senior, is no longer a purchase order: use Spot or emergency buy. An emergency order made before still shows who approved it orally; that person confirms it in writing in Approvals.'],
      ['A rate differs from the contract', 'Give the reason. The contract ceiling is checked.', ['poForm:msg.rate_differs']],
      ['It says GST not yet checked by Accounts', 'Accounts must check the item\'s GST rate before it can be ordered.'],
      ['An approved order must change', 'Amend it. A lower quantity or a later date applies at once; a higher value or a new rate is approved by someone above you, and the order is sent again.'],
      ['The rest will not come', 'Close short to stop waiting for it. It shows only on an approved order with something still to come.', ['poView:action.short_close']],
      ['The vendor is not in the list', 'Add it from the order with Vendor not in the list? Add it. It can be ordered from once it is verified and approved. A temporary vendor from before must complete its registration first; no new vendor is made temporary.'],
      ['"Purchase track" is missing', 'It shows only when your company uses more than one way of buying, and not on an order made from a quote. Otherwise every order goes the usual way. Spot and emergency buying is not a track: use Spot or emergency buy.', ['poForm:field.track']],
      ['Ordering job work', 'When your company sends goods out for processing (job work), the order form says the line is the processed item you get back. If you never see this, job work is not switched on for your company; ask your manager.', ['poForm:msg.po_job_work']],
      ['Ordering in another currency', 'For an import, pick the currency and give the rupees for one unit of it in Rupees for one. The currency choice shows only when your company buys and sells in other currencies; ask your manager.', ['poForm:x.rate']],
      ['Adding a vendor or an item from the order', 'Tap Vendor not in the list? Add it, or Item not in the list? Add it, and fill the short form. The item\'s purchase rate is a guide and may be left blank. Accounts checks a new vendor and the item\'s GST before it can be ordered.', ['poForm:field.supplies_as']],
      ['What the secondary score means', 'Quotes are ranked by landed cost (price after discount plus freight), and the lowest is marked: that decides. Beside it the Secondary score, 0–100, weighs delivery time (fewest days best), payment terms (most days of credit best) and the vendor\'s monthly score; a new vendor has no record yet. It never changes the order of the list. When you choose a quote that is not the lowest, it is shown with the lowest so your reason can refer to it, and the approver sees both on the order. The weights are under Settings › purchase.', []],
      ['A vendor quotes in another currency', 'When entering the quote, pick its currency: today\'s rate fills in (change it to the rate agreed). Enter the rates as quoted; freight stays in rupees. Quotes are compared in rupees, so a dollar quote and a rupee quote line up; the line shows the rate in the currency. The order made from it is in the same currency at the same rate. Such a quote cannot become a rate contract: contracts are in rupees. The currency shows only when your company buys and sells in other currencies.', []],
      ['What did we pay this vendor last time?', 'Once the vendor is picked, each line shows Last from this vendor: the rate after discount, before GST, on the last approved order to this vendor for that item, with its date and number. Drafts and cancelled orders do not count. Last bought, beside it, is the last rate from any vendor.', []],
      ['Ordering the same again', 'On an order that has been sent, Order again makes a new draft to the same vendor, with the same rates (change them if they have moved) with the same items and quantities. Check the prices and quantities, change what you need and send it as usual: nothing is sent until you do.', ['poView:so.again']],
      ['The number beside a vendor\'s name', 'In the vendor list of a purchase order, 82/100 is the vendor\'s latest monthly rating, from its deliveries, rejections, bills and lab results. A vendor with no rating yet shows none. ★ in front still marks a vendor preferred for the items on the order.', []],
      ['Which orders are late', 'On Purchase orders, tap Late: only approved or part-received orders with goods still to come after the day they were due stay, the most late first, each with how many days late. The day is the line\'s delivery date, or the order\'s expected date when the line has none. Open the order to follow it up with the vendor.', []],
      ['Chasing a late order', 'An order whose goods are late shows Ask the vendor on WhatsApp when the vendor has a mobile number: WhatsApp opens with a message naming the order, how many days late it is and what is still to come. Check it and send it; note what the vendor says as a follow-up on the order.', []],
      ['Only some vendors or items are listed', 'Your company orders only items linked to vendors (Order only items linked to the vendor, under Settings › purchase). The vendor list then shows only vendors linked to every item on the order, and once a vendor is picked the item list shows only its items. If no vendor supplies them all, split the order. A line the vendor is not linked to is marked Not supplied by this vendor, and the order cannot be sent until it goes. Quotes work the same way: only vendors linked to an item of the request are offered, each quoting for its own items. To link an item, open the vendor on Vendors, or the item and its Supplied by card. An item added from the order is linked to the vendor at once if you look after vendors.', []],
      ['Acknowledged and promised through the vendor portal', 'A vendor with a portal link acknowledges an order with their reference (shown by the vendor) and promises a delivery date per line; the order shows Promised beside the line, red when later than the date you ordered, with every earlier promise on tap. The order\'s own date is not changed, and late lists still count from it. The order\'s raiser is told of the acknowledgement and of a later promise.'],
      ['The QR on the printed order', 'An approved purchase order shows a QR in its corner. Print it for the vendor: at the gate it is scanned to pick the order for the arrival.'],
      ['Paying an advance against the order', 'If the vendor wants part of the money before delivery, enter Advance allowed before delivery (%) on the order: it is approved with the order. Once approved, the order shows Advance: paid … of … and Pay an advance (for those who pay vendors): the payment is tied to the order and can never be more than the share allowed. When the order\'s bill is entered, the advance is set against it at once, so only the rest is left to pay; it is not used for the vendor\'s other bills.', ['poView:po.pay_advance']],
      ['Purchase at a glance', 'At the top of Purchase orders, Purchase at a glance (tap to open) shows the spend this month and this year (posted supplier bills before GST), open orders and what is still to come, late orders, orders waiting for approval, supplier bills on hold, and, for those who see payments, what is overdue or due this week to pay; then 12 months of spend, the top vendors and the spend by category this year. Tap a line to go to that list.'],
      ['What vendors see and send on their page', 'On their page a vendor also sees their Statement of account (our bills, what we paid them, what we still owe and which bills are unpaid) and, on an order with goods still due, can tell us goods are on the way: the day sent, when they should arrive, the vehicle, the LR number, the transporter and how much of each line. The person who raised the order is told; the gate and the order show it as On the way.'],
      ['The vendor told us by phone or e-mail', 'What a vendor can do on the portal, Purchase can enter for them on the order. Date promised by the vendor records the day they now promise for each line still to come; Vendor says it is dispatched records the day, vehicle, LR number, transporter and quantities sent. Both say how the vendor told us, show as entered by staff, and work like the vendor\'s own: a later promise tells the order\'s raiser, and the gate shows the goods as on the way.', ['poView:vp.staff_promise']],
      ['Logging a follow-up date', 'Log a follow-up asks what the vendor said, then opens a small box with a date picker for Follow up again on: pick the day or leave it empty. A typed date that is not a real day is refused. On a request, Defer until works the same way.'],
      ['The Expected freight box is missing', 'Expected freight shows only when Freight says Extra on the bill or We pay the transporter. For Included and Vendor pays no freight is expected from you, so the box stays hidden and nothing is kept in it.'],
      ['Sending an order: who approves it', 'Nobody approves their own purchase order. When you send an order it goes to Approvals, to someone at the level its amount needs, never to you, even when the amount is within what you could approve for others. Only people at a level on the setting Purchase orders: levels approved as they send (Settings › purchase; usually just the owner) see it approved as they send it, and the edit log says No approver needed. The same holds for an amendment that raises the order.'],
      ['Cancelling an order already sent', 'A draft never sent is cancelled at once by its maker with Cancel. Once sent (waiting for approval, approved, or sent back to draft), the button is Ask to cancel: say why, and the request goes to Approvals for someone one level above you, never you. The order stays as it is meanwhile and shows Cancel asked. Approved: the order is cancelled, its requests can be ordered again and any approval still waiting is withdrawn. Turned down: it stays as it was, you are told, and it shows Cancel turned down with why. The owner (a level on the setting) cancels at once with a reason. Goods received still stop a cancel: close it short instead.', ['poView:po.ask_cancel']]
    ],
    rel: ['request', 'rfq', 'contracts', 'vendors', 'receive'] },

  { id: 'serials', g: 'stores', tiles: ['serials'], icon: 'barcode', pages: ['serials', 'serialView'], t: 'Serial numbers', by: ['purchase.stock_lot.serial'],
    kw: 'serial number imei piece track find sold where warranty',
    sum: 'Know each piece by its number: where it is, and to whom it went.',
    steps: [
      ['Set the item', 'On the item, Batches: pick By serial number.'],
      ['Register', 'Goods come in without numbers. Serial numbers lists them: tap Enter numbers and scan or type one on each line.'],
      ['Find', 'Find a piece: type part of a number to see where it is and its history.']
    ],
    ifs: [
      ['A piece came back', 'It is in store without its number. Enter the same number again.'],
      ['A number was typed wrong', 'Open it and tap Correct the number.'],
      ['A button is missing', 'Enter numbers and Correct the number show only for people allowed to register serial numbers. Ask whoever looks after users (your Super admin) if you need them.', ['*right', 'serialView:x.rename']]
    ],
    tips: ['Material given inside the company goes out oldest first unless you choose the numbers.'],
    rel: ['batches', 'stock'] },

  { id: 'rfq', g: 'purchase', by: ['purchase.rfq.create'], tiles: ['rfq'], icon: 'contract_edit', pages: ['rfqs', 'rfqView', 'rfqEval'], t: 'Requests for quotation (RFQ)', flow: 'p2p',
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
    ifs: [
      ['What the secondary score means', 'Quotes are ranked by landed cost (price after discount plus freight), and the lowest is marked: that decides. Beside it the Secondary score, 0–100, weighs delivery time (fewest days best), payment terms (most days of credit best) and the vendor\'s monthly score; a new vendor has no record yet. It never changes the order of the list. When you choose a quote that is not the lowest, it is shown with the lowest so your reason can refer to it, and the approver sees both on the order. The weights are under Settings › purchase.', []],
      ['A vendor quotes in another currency', 'When entering the quote, pick its currency: today\'s rate fills in (change it to the rate agreed). Enter the rates as quoted; freight stays in rupees. Quotes are compared in rupees, so a dollar quote and a rupee quote line up; the line shows the rate in the currency. The order made from it is in the same currency at the same rate. Such a quote cannot become a rate contract: contracts are in rupees. The currency shows only when your company buys and sells in other currencies.', []],
      ['Comparing the quotes and choosing one', 'Once quotes are in, tap Compare and choose on the RFQ. Each vendor has a column. Landed cost comes first with its rank: it decides. For one item, its rate, discount and value are shown, the lowest in green. Then each parameter: delivery days, days of credit and the vendor rating, with its score out of 100, its weight and the points it gives; the points add up to the secondary score. Change the weights to see the effect at once, and Use these weights to keep them for this RFQ. Award from the sheet: a quote that is not the lowest landed cost needs a reason, and the weights used are recorded.', ['rfqView:ev.title', 'rfqEval:ev.save_weights']],
      ['Only some vendors can be invited', 'When your company orders only items linked to vendors, the list shows only vendors linked to at least one item of the request, those supplying the most first; 2/3 beside a name means it supplies two of the three items. Inviting any other vendor is refused. Link more vendors on Vendors, or on the item under Supplied by.', []],
      ['All items', 'On Compare and choose with several items, the chips show one item at a time; All items shows the whole comparison again.'],
      ['What each status means: Request for quotation', 'Draft: being prepared; nothing is posted or sent yet. Issued: sent to the vendors; quotes coming in. Evaluation: quotes being compared. Awarded: a vendor chosen; order or contract made. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['Quotes sent through the vendor portal, and sealed quotes', 'Invited vendors with a portal link reply themselves; their quote is marked From the vendor and can be changed until the reply-by date. Quotes are sealed until that date has passed: the RFQ shows Quotes sealed until with who has quoted, and no figures anywhere (comparison, award, registers, the edit log); the award waits for the date. The one who typed a quote in still sees it. With Settings › purchase › quotes sealed set to no, people allowed to see sealed quotes early (the Purchase head, owner, GM) see them as they come and are told of each. The day after the reply-by date the raiser is told how many quotes are in.'],
      ['Award is grey before the reply-by date', 'While quotes are sealed (Settings › purchase › quotes sealed = yes), an RFQ can be awarded before the day after its Quotes due by date only by someone at level L1 or L2 (the owner, the General Manager). Anyone else, even the person who typed every quote in, sees Award greyed with a note and waits for that day; an order cannot be made from one of its quotes before then either. Ask someone at L1 or L2 if it cannot wait.', ['rfqView:action.award']]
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
      ['A contract is ending soon', 'It appears under Ending soon, and Purchase is told before it expires.'],
      ['"Activate" is missing', 'Only a draft can be activated, and not by the person who wrote it. Ask the Purchase head to activate it. An active contract cannot be changed: write a new one.', ['contractForm:action.activate', 'contractForm:field.rate_before_gst']],
      ['What each status means: Rate contract', 'Draft: being prepared; nothing is posted or sent yet. Active: its rates are used on orders. Expired: its last day has passed. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['buy', 'rfq'] },

  { id: 'vendors', g: 'purchase', tiles: ['vendors'], icon: 'storefront', pages: ['vendors', 'vendorView'], t: 'Vendors: approval and status', flow: 'party',
    kw: 'vendor supplier approve activate review watch suspend blacklist temporary documents expiry items supply',
    sum: 'A vendor goes through review and approval before orders can be placed with them.',
    steps: [
      ['Open the vendor', 'Tap Vendors and pick the vendor.'],
      ['Review', 'Check the vendor\'s documents and their expiry dates. Under Items, list the items this vendor may supply, first choice first, with lead days and the minimum order.'],
      ['Approve', 'The Purchase head approves the vendor after the review.'],
      ['Activate', 'The GM or owner activates the vendor. This must be someone other than the reviewer. Orders can then be placed.']
    ],
    ifs: [
      ['The vendor is on watch', 'A low monthly score puts a vendor on watch and opens a review. More of their deliveries may be sent to the lab.'],
      ['The vendor must be stopped', 'Suspend or blacklist the vendor. No new orders can be placed.'],
      ['One urgent order from an unknown vendor', 'Use Spot or emergency buy: the shop is entered with the bill, and a shop used often is put on the list of shops to register. No vendor is made temporary any more; a temporary vendor from before keeps its state until it is made active, suspended or blacklisted.'],
      ['A button is missing', 'Adding a vendor\'s documents and the items they may supply shows only for people allowed to change vendors. Ask whoever looks after users (your Super admin) if you need it. Active shows only once Accounts has verified the party, and never to the person who reviewed the vendor.', ['*right']],
      ['The star beside a vendor', 'The star and number on the Vendors list is the vendor\'s latest monthly rating out of 100 (on-time delivery, rejections, short supply, bills matched and lab results, weighted as set under Settings). It is worked out on the 1st for the month before; a vendor with no deliveries yet has none.', []],
      ['Linking items to vendors', 'The Items card on a vendor says what it may supply; the same links show on each item as Supplied by, where the order of preference can be changed too. When Order only items linked to the vendor is yes (Settings › purchase), purchase orders, quotes and RFQ invitations go only to vendors linked to the items. For many links at once use Import from Excel, Vendor items.', []],
      ['What each status means: Vendor', 'Applied: asked to supply; not checked yet. Under review: being checked by Purchase. Approved: approved by the Purchase head; waiting for the GM or owner. Active: can be ordered from. Watch: a low score: orders allowed, watched. Suspended: stopped for now. Blacklisted: never ordered from again. Temporary: from before, for one emergency order; no new ones are made. Inactive: no longer in use; kept for the records. Blocked: no orders or payments for now.'],
      ['Settings that change this', 'Settings › purchase › "Vendor approval: simple (Accounts verifies) or two levels (Purchase head, then GM)": simple makes a vendor usable once Accounts verifies the party; two levels runs the Applied → Under review → Approved → Active steps.'],
      ['The vendor portal: a link for the vendor', 'On a vendor at approved, active, watch or temporary, Make a portal link gives a link to send at once on WhatsApp (Send on WhatsApp) or by Copy the link; it is shown only once and works for a year (a setting). With it the vendor, without signing in, replies to RFQs, acknowledges orders, promises delivery dates and sends bills. Make a new link (the old one stops) replaces a lost one. The card shows when the vendor last opened it. People with the right to make portal links (Purchase) see the button.'],
      ['New vendors registering themselves', 'Link for new vendors to register, on the Vendors list, makes the company\'s registration link (a new one stops the old). It works while Settings › purchase allows registration, and at most so many an hour (a setting). A registration becomes a vendor at Applied, through the same checks as a party typed in here, and goes through the approval steps as usual; a vendor already with you is only told to contact Purchase. It gets no portal link until it is approved.'],
      ['What vendors see and send on their page', 'On their page a vendor also sees their Statement of account (our bills, what we paid them, what we still owe and which bills are unpaid) and, on an order with goods still due, can tell us goods are on the way: the day sent, when they should arrive, the vehicle, the LR number, the transporter and how much of each line. The person who raised the order is told; the gate and the order show it as On the way.'],
      ['A new vendor: we add it, or they register', 'Both ways work. Purchase tap New vendor on Vendors and fill the party form with Vendor ticked, as for any party. Or send Link for new vendors to register: the vendor fills in their own details, and arrives as applied for review. Either way Accounts verify the party and the vendor goes through review and approval as usual.', ['vendors:vp.new_vendor', 'vendors:vp.register_link']]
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
      ['The difference is in quantity', 'A quantity difference cannot simply be accepted. The bill counts only what was accepted at the gate and inspection.'],
      ['What each status means: Bill dispute', 'Open: in progress. Waiting for vendor: waiting for the vendor\'s answer. Resolved: decided by the Purchase head.']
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
    ifs: [
      ['Making it from a quality claim', 'A quality claim whose goods are billed can become a debit note: tap Debit note on the claim and a draft is made against that supplier bill, with the claim\'s quantity and amount. Someone else posts it. The button stays grey until the goods of the claim are billed.', []],
      ['"Post" is missing', 'Post shows on a draft to someone other than the person who raised it, for people allowed to post debit notes (usually Accounts). Ask them to post it.', ['*right', 'debitView:action.post']],
      ['Sending back items with serial numbers', 'For an item kept by serial number, a line whose goods go back has a box for the serial numbers going back: one number for each piece, separated by commas. Each must be in the store picked. Those pieces leave stock when the note is posted; the others stay. Leave the box empty and the system picks the pieces itself.', ['debitForm:dn.serials']],
      ['What each status means: Debit note', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['Goods going back above the e-way limit', 'When a debit note sends goods back and they are worth more than the e-way limit with GST (₹50,000 unless Settings say otherwise), make the e-way bill on the e-way bill portal first. Before Post, enter the E-way bill number (12 digits) and the Vehicle number; posting without it is refused. Both are kept on the note and shown on it. A note for a rate difference or a discount moves no goods and asks for none.', ['debitView:ew.needed']]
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
      ['Material is out too long', 'You are warned before the return-by date, and it is marked overdue after it. Inputs must come back within one year.'],
      ['Add a line', 'Add a line adds another item to the challan: what goes to the job worker, with its quantity.'],
      ['What each status means: Job work challan', 'Sent: material is with the job worker. Partly back: some came back. Came back: all came back. Overdue: past the time allowed (one year for inputs). Cancelled: stopped before it was finished; whatever it had posted is taken back.']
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
    ifs: [
      ['"Work out scores" is missing', 'Scores are worked out by themselves on the 1st of each month for the month before. The button to work them out now shows only to people who handle vendor reviews, usually the Purchase head.', ['scores:action.compute_scores']],
      ['Settings that change this', 'Settings › scoring: the weights of each part of the score, among them "Weight: bill accuracy" (bills that matched their order and receipt), add up to the vendor\'s monthly score.']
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
      ['Giving in bags or boxes', 'Pick the unit next to the quantity: the box shows the same amount in that unit. Stock goes out in the stock unit. The unit picker shows only for items kept in more than one unit. For an item kept by batch, Choose batches works in the stock unit: 2 bags of 50 kg are 100 kg of batches.', ['issue:field.unit']],
      ['Checking reorder levels', 'Tap Check reorder levels. It makes a draft request for items at or below their reorder level; check it and send it. Nothing is bought until someone sends a request.'],
      ['Earliest due first and Choose serial numbers', 'Earliest due first fills the batches of a line taking the batch that runs out first; Choose serial numbers lists the pieces of an item kept by serial number, to tick the ones given.']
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
      ['Held delivery', 'The Purchase head releases it to an order, or turns it away with a reason.'],
      ['Scanning the order number', 'Tap Scan the order number and scan the QR on our purchase order the vendor brought, or type the order number from their challan: the order is picked for the arrival. An order not yet approved, cancelled or fully received is not offered (Not an order we are waiting for).'],
      ['An order shows On the way', 'When the vendor has sent a dispatch notice from their page, the order under Expected shows On the way with the day sent, the vehicle and the LR number, so the guard knows which vehicle to expect.']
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
      ['A check failed', 'A rejected mandatory point rejects the whole quantity, which goes on the return note. A rejected optional point, or one graded acceptable, is accepted and noted.'],
      ['It says Selected for lab sampling', 'Draw and seal a sample for the lab. See Lab samples.'],
      ['Freight paid to the driver', 'Record it under Freight paid.'],
      ['One person buys and receives', 'Normally the person who raised a purchase order cannot receive its goods, so two people see every delivery. A small firm where one person does both can allow it under Settings › receiving › the person who raised a purchase order may receive its goods. The receipt\'s edit log then says it was received by that person. Entering the supplier\'s bill still needs someone else.', []],
      ['What each status means: Goods received note', 'In inspection: waiting for inspection. Accepted: all accepted into stock. Part rejected: some rejected; a return note was made. Turned down: all rejected.'],
      ['A deviation from before', 'Checklists no longer ask for deviations: a rejected mandatory check rejects the goods. A deviation asked for before that still waits for the Purchase head, who accepts the goods as they are or rejects them.']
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
    ifs: [
      ['Collected', 'When the vendor\'s vehicle takes the rejected goods away, tap Collected on the return note: the note is closed with the day.'],
      ['The vendor collects goods worth more than the e-way limit', 'A return note shows what the goods are worth at the order\'s rate with GST. Above the e-way limit (₹50,000 unless Settings say otherwise), enter the E-way bill number and the Vehicle number before Collected; without them it is refused. Below the limit Collected needs nothing more.']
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
      ['Stock never goes below zero', 'The system refuses to issue or move more than is in stock.'],
      ['Finding an item by its label', 'Tap Scan on the Stock list and photograph the item\'s label or bar code (or a batch label): the item\'s name goes in the search and its stock is listed. A hand-held scanner types the code for you.', []],
      ['Taking the list to Excel', 'Download for Excel (CSV) saves the stock, place by place and batch by batch you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.', []],
      ['Which items need buying again', 'On Stock, tap To reorder: only items whose stock in every place together has fallen to their reorder level stay, each marked Reorder: 15 of 20 (what there is, and the level). An item kept in two stores is low only when both together are low. Ask to buy from Stock alerts, or make a request.', []]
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
      ['Set the levels', 'Levels are set on each item under Stock, quality and lab. The critical alert is switched on item by item.'],
      ['"Ask to buy" is missing', 'Ask to buy and Most to keep show only for people who may ask to buy. Ask whoever looks after users (your Super admin), or tell the store. Most to keep does not show on a line already above it.', ['stockAlerts:action.ask_to_buy', 'stockAlerts:alert.critical']]
    ],
    rel: ['request', 'item'] },

  // Drop 9.1: warehouse locations and moving stock
  { id: 'locations', g: 'stores', tiles: ['locations'], icon: 'shelves', pages: ['locations'], t: 'Locations', flow: 'warehouse',
    by: ['mdm.location.create', 'mdm.location.edit'],
    kw: 'warehouse area rack bin zone shelf store place capacity temperature humidity storage condition quarantine',
    sum: 'Set up the places where goods are kept: warehouse, area, rack and bin. Each can say what it is built for, the temperature and humidity it keeps, and how much it holds.',
    steps: [
      ['Add a warehouse or store', 'Tap Add a place. Give it a name and a short code for labels, and pick its kind.'],
      ['Add the places inside it', 'Tap + on a place to add an area inside it, a rack inside the area, and bins inside the rack.'],
      ['Say what it is built for', 'Pick dry, cool room, refrigerated, quarantine, flammable and so on, and enter the temperature and humidity range it keeps.'],
      ['Enter the capacity', 'Enter how much it holds and in which unit. The list then shows how full it is.'],
      ['See what is kept there', 'Tap the box icon on a place to see the items in it and in the places inside it.']
    ],
    ifs: [
      ['Goods are taken from a store with bins', 'They come from the store itself first, then from its bins in code order. Nobody needs to name the bin to give material.'],
      ['A quarantine or rejection area', 'Goods kept there are never given out or counted as usable stock until they are moved out.'],
      ['A place is no longer used', 'Set it to Inactive. This is refused while stock is in it or in the places inside it.'],
      ['Items in another unit', 'Capacity counts items through their unit conversion; items without one are shown as not counted.'],
      ['"Add a place" is missing', 'Add a place and Add inside show only for people allowed to set up places, usually the store manager. A bin, a place the system made, or a stopped place takes nothing inside it.', ['*right', 'locations:action.add_inside', 'locations:action.add_place']]
    ],
    tips: ['Keep codes short and in order (WH1-A-R01-B1): they decide the order bins are used in and are printed on labels.'],
    rel: ['putaway', 'transfers', 'stock', 'storage_check', 'env_log'] },
  { id: 'storage_check', g: 'stores', tiles: [], icon: 'rule', pages: ['storageCheck'], t: 'Storage check', flow: 'warehouse',
    by: ['purchase.stock_transfer.create', 'mdm.location.storage_override'],
    kw: 'storage check condition temperature humidity refrigerated flammable hazardous odour allergen keep away place anyway refuse',
    sum: 'When goods are put away, moved or found, their storage conditions are checked against the place: temperature, humidity, the kind of place, hazards, and goods in the same area they must be kept away from.',
    steps: [
      ['Give items their conditions', 'On the item, open Storage conditions: the temperature and humidity it needs, the kind of place, its hazard, odour, allergens and what it must be kept away from.'],
      ['Give places their conditions', 'On Locations, say what each area is built for and the range it keeps. Bins and racks take the range of the area they are in.'],
      ['Put away or move', 'If the place does not suit the goods, the screen lists what is wrong. Pick another place, or tap Place anyway and say why.'],
      ['Look over the stores', 'Locations › Storage check lists every item kept where it should not be today, and the goods placed despite the check.']
    ],
    ifs: [
      ['The company refuses such moves', 'Then only the store manager, owner or General Manager may place the goods, and must give a reason.'],
      ['Goods give off odour', 'They are not kept in one area with goods that take up odour, wherever in the area they are.'],
      ['A quarantine or rejection place', 'It need not be of the kind the goods need, but its temperature and humidity still count.'],
      ['Goods arrive at the store', 'Receiving is not checked: the goods are checked when they are put away or moved.']
    ],
    rel: ['locations', 'putaway', 'transfers', 'item'] },
  { id: 'counts', g: 'stores', tiles: ['counts'], icon: 'fact_check', pages: ['counts', 'countView'], t: 'Stock counts', flow: 'warehouse',
    by: ['purchase.physical_count.create', 'purchase.physical_count.edit', 'purchase.physical_count.review'],
    kw: 'stock count stock taking physical count cycle count full count spot check blind freeze recount variance difference abc class annual count year end',
    sum: 'Count the goods in a store and the places inside it. The differences from the book go to a stock adjustment once the count is checked.',
    steps: [
      ['Start a count', 'Pick what to count: a full count (everything in the place), a cycle count (a category, a class or chosen items) or a spot check (a few items). Pick the place and tap Start a count.'],
      ['Blind and frozen', 'In a blind count the people counting do not see the book quantity. While a frozen count is open, goods of the counted items do not move in those places; other places work as usual.'],
      ['Count each line', 'The lines are grouped by place. Type what you count, 0 where there is none, and tap Save the counts as you go.'],
      ['Goods not on the list', 'Tap Add goods found here, pick the item, the place and the quantity (and the batch for an item kept by batch).'],
      ['Send it', 'Tap Send for checking when every line is counted. The freeze ends and the store manager is told.'],
      ['Check it', 'The store manager sees the book, the count and the difference. Lines that differ a lot are marked Check this: tick them and tap Ask to count again, or write a note and tap Close the count.'],
      ['Cycle plan', 'The Cycle plan tab lists the items held in a place with their class (A, B or C), when they were last counted and whether they are due. Count today’s items starts a cycle count of the first ones due.']
    ],
    ifs: [
      ['The item comes in bags and loose', 'Count each unit in its own box: full bags, then the loose kilos or packs. The total in the stock unit shows beside them, and the count keeps how it was counted.'],
      ['There are no differences', 'Closing simply closes the count.'],
      ['There are differences', 'They go to one stock adjustment as counting mistakes. Within the approval limit it posts at once; above it, it waits in Approvals for someone other than the person who closed the count.'],
      ['The adjustment is rejected or withdrawn', 'The count comes back to be checked: ask for a recount or close it again.'],
      ['Goods must move during a full count', 'Send the count first, or count a smaller place (an area or a rack) at a time.'],
      ['How the classes are worked out', 'From the value of goods used this year: the items making up most of it are A (counted most often), the next are B, the rest C. They are worked out on the 1st of each month, or with Work out ABC now.'],
      ['A button is missing', 'Count today\'s items shows when today\'s cycle plan has items and you may start counts. Work out ABC now and Ask to count again show only to the person who checks counts, usually the store manager. Ask your store manager.', ['counts:x.today', 'counts:x.abc_now', 'countView:x.ask_recount']],
      ['A recount by someone else', 'When the reviewer asks for a line to be counted again, the first count and who made it are kept, and shown beside the new count. With Settings › stock › a recount by someone other than the first counter set to yes, the person who counted it first cannot enter the recount: another storekeeper counts it.', []],
      ['Cancel the count', 'Cancel the count stops a count before it is closed (a reason is asked); nothing is posted and the places it froze are free again.', ['countView:pc.cancel']],
      ['What each status means: Stock count', 'Being counted: being counted; movements of the counted items in those places wait (if frozen). Being checked: being checked. Adjustment waiting: the differences wait in Approvals before the count closes. Closed: finished; nothing more is entered on it. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['adjustments', 'locations', 'batches', 'approve'] },
  { id: 'picks', g: 'stores', tiles: ['picks'], icon: 'checklist', pages: ['picks', 'pickView'], t: 'Pick lists', flow: 'warehouse',
    by: ['purchase.pick_list.create', 'purchase.pick_list.edit'],
    kw: 'pick list picking picker pick bin shelf batch fefo short pick scan scanner qr barcode wave',
    sum: 'A list of where to take the goods for a request, place by place. The picker confirms each line, then the goods are given exactly as picked.',
    steps: [
      ['Make a pick list', 'On the Make a pick list tab, each request waiting shows what can be picked now. Change a quantity if you need less and tap Make a pick list.'],
      ['Walk the list', 'The lines are grouped by place in walking order. Each line says the item, the batch and how much to pick. Batches due first come first.'],
      ['Pick each line', 'Type what you took, 0 if nothing was there, and tap Save the picks as you go. Tap the scan button on a line to scan the place and the batch label.'],
      ['Another place or batch', 'Scan the label of the place or batch you took it from, or tap Take from another place for what is still short. Another batch than the one due first needs a reason.'],
      ['Done picking', 'Tap Done picking when every line has a quantity. Lines picked short are told to the store manager and to the person who asked.'],
      ['Give', 'Tap Give what was picked: the material goes out exactly as it was picked.']
    ],
    ifs: [
      ['Someone took the goods meanwhile', 'A pick list does not hold the stock. Giving says what is missing: correct the line from where the goods are now.'],
      ['The company asks for scanning', 'The setting says what must be scanned on each picked line: the place, or the place and the batch. Done picking says which lines still need it.'],
      ['Pick lists are required', 'Then Give from store refuses goods out of a store with bins unless they come from a pick list.'],
      ['A request is not offered again', 'What is already on an open or picked list is not offered again on Make a pick list. Cancel that list to pick it afresh.'],
      ['The list is not needed any more', 'Write why and tap Cancel the pick list. The request can be picked again.'],
      ['Take it', 'In Take from another place, pick the place (and batch) where you found the goods and tap Take it: a picked line is added from there.'],
      ['What each status means: Pick list', 'Open: being picked. Picked: picked; to be given. Posted: given from what was picked. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['labels', 'issue', 'putaway'] },
  { id: 'labels', g: 'stores', tiles: ['labels'], icon: 'qr_code_2', pages: ['labels', 'labelSheet'], t: 'Labels', flow: 'warehouse',
    by: ['mdm.location.label'],
    kw: 'label labels qr code barcode print sticker bin label batch label item label scan scanner camera',
    sum: 'Print QR labels for places, batches and items. The phone camera or a hand-held scanner reads them on the stores screens.',
    steps: [
      ['Pick what to label', 'Choose Places, Batches or Items, search, and tick the ones to print.'],
      ['Pick the size', 'Choose 50 × 25 mm or 100 × 50 mm for a label printer, or an A4 sheet of 24. For batches you may print the quantity held.'],
      ['Print', 'Tap Show the labels, then Print. Each label has a QR code and the code in letters, so it can be typed if it cannot be scanned.'],
      ['Scan', 'On Pick lists, Put away, Stock counts and Receive goods, tap Scan: point the camera at the label, or type the code. A hand-held scanner types it for you.']
    ],
    ifs: [
      ['The camera does not open', 'Allow the camera for this page in the browser, or type the code in the box.'],
      ['The QR codes do not show', 'The labels need the internet to draw the codes. Without it they show the code in letters only.'],
      ['A label is for something else', 'The screen says so and nothing changes.'],
      ['The camera takes a photo instead of a live view', 'On a phone, Use the camera opens the phone\'s own camera: take a photo of the label or bar code, close and straight, and the code is read from the photo. If it cannot be read, the scanner says so: take it again, or type the code. A hand-held scanner still types the code for you.', []]
    ],
    rel: ['picks', 'locations', 'batches', 'counts'] },
  { id: 'env_log', g: 'stores', tiles: ['env_log'], icon: 'thermostat', pages: ['envLog'], t: 'Storage readings', flow: 'warehouse',
    by: ['purchase.environment_reading.create', 'purchase.environment_reading.view'],
    kw: 'temperature humidity reading logger data logger cold room out of range breach hold csv',
    sum: 'Record the temperature and humidity of the places that keep a range, by hand or from a logger file. Readings out of range are marked and the store manager is told.',
    steps: [
      ['Pick the place', 'Tap a place in the list. It shows the range it keeps and its last reading.'],
      ['Record a reading', 'Enter the temperature, the humidity or both, and tap Record a reading.'],
      ['Upload a logger file', 'Tap Upload a logger file and pick the CSV file from the logger: time, temperature, humidity on each line. Readings already there are skipped.'],
      ['Check the list', 'Each reading says In range or Out of range, and what was out.']
    ],
    ifs: [
      ['A reading is out of range', 'The store manager and the people who release batches are told.'],
      ['The company holds goods on a breach', 'Batches in that place whose own range (or that of the place, if they have none) was broken go on hold. Check them and release them in Batches.'],
      ['A place is missing from the list', 'Only places with a temperature or humidity range take readings: set the range on Locations.']
    ],
    rel: ['locations', 'batches', 'storage_check'] },
  { id: 'putaway', g: 'stores', tiles: ['putaway'], icon: 'move_to_inbox', pages: ['putaway'], t: 'Put away', flow: 'warehouse',
    by: ['purchase.stock_transfer.create'],
    kw: 'put away bin shelve place received goods suggested bin',
    sum: 'Goods received into a store that has bins wait here until they are put into their bins.',
    steps: [
      ['Open Put away', 'Each store lists the goods sitting in it that are not yet in a bin.'],
      ['Check the bin', 'A bin is suggested: first one that already holds the item, then an empty one with room. Pick another if needed.'],
      ['Split if needed', 'Tap the split icon to put part of the goods into a second bin.'],
      ['Put away', 'Tap Put away. The stock moves into the bins at once at the same cost.']
    ],
    ifs: [
      ['Not all of it fits', 'Put part away now; the rest stays in the list.'],
      ['No bins inside the store', 'Nothing waits here: the goods stay in the store.']
    ],
    rel: ['locations', 'receive'] },
  { id: 'transfers', g: 'stores', tiles: ['transfers'], icon: 'swap_horiz', pages: ['transfers', 'transferView'], t: 'Move stock', flow: 'warehouse',
    by: ['purchase.stock_transfer.create', 'purchase.stock_transfer.receive'],
    kw: 'transfer move stock branch delivery challan e-way bill in transit short received count in',
    sum: 'Move goods between places of one branch at once, or send them to another branch with a delivery challan; the other branch counts them in.',
    steps: [
      ['Pick the kind', 'Within the branch moves between places of one branch. To another branch sends the goods on the way.'],
      ['Pick from and to', 'Pick where the goods leave from; the items in stock there are listed with their quantities. Then pick where they go.'],
      ['Add the goods', 'Pick each item and enter the quantity. Add a line for each item.'],
      ['Send', 'Internal moves happen at once. Goods to another branch go into goods in transit, and the delivery challan prints from the transfer.'],
      ['Count in at the other branch', 'Someone at the receiving branch (not the sender) opens On the way to you, enters what arrived and taps Count in.']
    ],
    ifs: [
      ['Goods arrive short', 'Enter what arrived and say why it is short. The shortage is written off and the sender is told.'],
      ['The goods are worth more than the e-way bill limit', 'Enter the e-way bill number before sending.'],
      ['The branches have different GSTINs', 'This is a supply between two GSTINs, so it is refused unless your settings allow it. When allowed, a tax invoice with its own number is made with the challan: GST for the sending GSTIN, input credit for the receiving one once it is in GSTR-2B. Goods short on arrival take that credit back.'],
      ['The goods should not go', 'While they are on the way, the sender can call them back with a reason.'],
      ['Call the goods back', 'While goods sent to another branch are still on the way, the sender can tap Call the goods back: they come back from goods in transit to the place they left.'],
      ['What each status means: Stock transfer', 'Draft: being prepared; nothing is posted or sent yet. On the way: on the way to the other branch. Received: received in full. Received short: received with a shortage (written off with a reason). Posted: moved inside the branch. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['locations', 'putaway', 'adjustments'] },
  { id: 'adjustments', g: 'stores', tiles: ['adjustments'], icon: 'edit_note', pages: ['adjustments'], t: 'Stock adjustments', flow: 'warehouse',
    by: ['purchase.inventory_adjustment.create', 'purchase.inventory_adjustment.approve'],
    kw: 'adjustment damaged expired lost theft spillage found write off correction approval',
    sum: 'Record goods that were damaged, expired, lost or found. Above the limit set by the company, an adjustment waits for approval.',
    steps: [
      ['Say what happened', 'Write what happened and, if there is one, the photo or report number.'],
      ['Add each item', 'Pick the item and the place, whether stock is taken out or added, why, and the quantity.'],
      ['Cost of goods found', 'For goods added, enter the cost of one, or leave it blank to use the average.'],
      ['Record it', 'Tap Record the adjustment. Within the limit it posts at once; above it, it waits in Approvals.']
    ],
    ifs: [
      ['Waiting for approval', 'Someone with the right to approve adjustments decides in Approvals; never the person who asked. You can withdraw it until then.'],
      ['Approved', 'The stock moves and the loss or gain is posted to the accounts.'],
      ['Stock changed meanwhile', 'If the stock is no longer there when it is approved, the approval is refused and the adjustment stays waiting.'],
      ['Goods damaged, lost or written off', 'The input GST taken on them is taken back in the same entry (section 17(5)(h)) and shows in GSTR-3B. Spillage, and goods never bought on a bill with GST, take nothing back.'],
      ['What each status means: Stock adjustment', 'Waiting: above the limit: waiting in Approvals. Posted: stock and books changed. Turned down: turned down, with the reason. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['transfers', 'approve', 'stock', 'batches'] },

  { id: 'add_stock', g: 'stores', tiles: ['add_stock'], icon: 'add_box', pages: ['addStock'], t: 'Add stock', flow: 'warehouse',
    by: ['purchase.inventory_adjustment.create'],
    kw: 'add stock found goods not in books on hand count add box opening increase',
    sum: 'Add goods that are here but not in the books. It only ever adds stock; taking stock out belongs to the Stock adjustments screen of a store.',
    steps: [
      ['Pick the item and the place', 'Choose the item and where it is kept. Only stocked items are listed.'],
      ['Say how many and the cost', 'Enter the quantity and the cost of one, or leave the cost blank to use the average. An item kept by batch also asks for the batch number, and its dates.'],
      ['Say why and what happened', 'Pick Found or Other and write what happened.'],
      ['Add this stock', 'Tap Add this stock. Within the company limit it posts at once, with the gain in the accounts; above it, it waits in Approvals.']
    ],
    ifs: [
      ['Take stock out instead', 'This screen cannot take stock out. Damaged, lost or expired goods are written off on Stock adjustments, which is there only when the company has the stores part of the system.'],
      ['Waiting for approval', 'Above the limit the stock does not move until someone with the right to approve adjustments decides in Approvals; never the person who asked.'],
      ['Batch number is asked', 'It appears only for an item kept by batch; the made-on and expiry boxes only when the item has an expiry.'],
      ['Place anyway', 'If the place does not suit the item (too hot, wrong class), a note says so. Place anyway shows only when the company lets such goods be placed; say why.'],
      ['What each status means: Stock adjustment', 'Waiting: above the limit: waiting in Approvals. Posted: stock and books changed. Turned down: turned down, with the reason. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['adjustments', 'stock', 'approve'] },

  { id: 'batches', g: 'stores', tiles: ['batches'], icon: 'batch_prediction', pages: ['batches', 'batchView'], t: 'Batches', flow: 'batches',
    by: ['purchase.stock_lot.view', 'purchase.stock_lot.release', 'purchase.stock_lot.recall'],
    kw: 'batch lot expiry expired shelf life fefo fifo earliest first retest quarantine release hold reject recall trace made on',
    sum: 'Goods of an item kept by batch carry their batch number, made-on and expiry dates. The batch due first goes out first; held, expired and recalled batches are never used.',
    steps: [
      ['Keep an item by batch', 'On the item, set Batches to By batch, or By batch with expiry. Add the shelf life (days) so the expiry is worked out from the made-on date, and Retest every (days) if it must be retested.'],
      ['Receive with the batch', 'When goods arrive, enter the batch number and the made-on or expiry date. The same batch number again adds to that batch.'],
      ['Earliest due goes first', 'Giving material and moving stock take the batch that expires first (or the oldest, for items without expiry). Tap Choose batches to take another; say why.'],
      ['Watch the list', 'Batches lists every batch with stock, its days left and status. Expiring soon, Held and Expired show what needs attention.'],
      ['Release, hold or reject', 'Open a batch to hold it, release it after a test (someone other than the person who held it), record a retest or reject it.'],
      ['Recall', 'If a batch is bad, Recall stops all its stock at once. Then close the recall.']
    ],
    ifs: [
      ['A batch expired', 'Each night batches past their expiry are marked expired and the store is told. Write them off in Stock adjustments by naming the batch, or send them back with a debit note.'],
      ['Retest due', 'Past its retest date a batch goes on hold until the retest is recorded: passed sets the next date, failed rejects it.'],
      ['New batches wait in quarantine', 'If the company set it, a new batch waits in quarantine until someone releases it.'],
      ['Strict order', 'If the company made the order strict, only the store manager may take another batch than the one due first.'],
      ['Recall buttons are missing', 'Told and Close the recall show only to people allowed to run recalls: the store manager, owner or GM. A closed recall cannot be changed.', ['batchView:bt.close_recall']],
      ['What each status means: Batch or serial number', 'Available: can be given out. In quarantine: waiting to be released. On hold: held (retest due or a breach). Turned down: not to be used. Expired: its last day has passed. Recalled: called back. Blocked: kept from use.']
    ],
    rel: ['receive', 'issue', 'adjustments', 'transfers'] },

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
      ['A committed count was wrong', 'Use Correct this count. The correction is approved before it posts.'],
      ['"Open today\'s sheet" is missing', 'It shows only to the people who do the day-end count, from the opening time. Correct this count shows on a committed sheet, for lines that were counted. Ask your store manager.', ['count:action.open_sheet', 'count:field.correct']],
      ['What each status means: Correction to a committed day-end count', 'Waiting: waiting for a decision. Approved: approved; it can go ahead. Turned down: turned down, with the reason.'],
      ['What each status means: Day-end count', 'Open: being counted. Sent for approval: declared; waiting for the second check. Committed: committed; the day is locked.'],
      ['Scanning an item on the day-end sheet', 'On an open sheet, tap Scan and scan the item\'s label or bar code (or type its code): the page goes to that item\'s closing count box. An item not on today\'s sheet is said so (Not in this count).']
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
      ['Cash limit', 'Cash to one transporter in a day is limited (Income-tax section 40A(3A)).'],
      ['Goods still waiting for inspection', 'Their share of the freight is held (Freight on goods awaiting inspection) and moves when they are decided: the accepted part onto the stock value, the rejected part to freight inward.'],
      ['Charges on goods kept by batch', 'For an item kept by batch, a charge for a receipt goes onto the batch that receipt brought in, not onto every batch of the item held. If that batch is used up, its share goes to the expense, as for any goods no longer held.']
    ],
    rel: ['landed', 'receive'] },

  /* ---------------- quality ---------------- */
  { id: 'inspect', g: 'quality', tiles: ['inspect'], icon: 'fact_check', pages: ['inspect'], t: 'Inspect goods', flow: 'grn',
    kw: 'inspection quality check accept reject deviation checklist mandatory optional good acceptable rejected grade',
    sum: 'Check received goods against the item\'s checklist before they go into stock.',
    steps: [
      ['Open Inspect', 'Goods waiting for inspection are listed.'],
      ['Fill in the checklist', 'Enter each reading, pass/fail or grade (good, acceptable, rejected), with a photo or reading reference where required. Each point shows its grade as you go; an optional point may be left blank.'],
      ['Decide', 'Enter the accepted and rejected quantities, with the reason for any rejection.'],
      ['Save', 'Accepted goods go into stock. Rejected goods get a return note.']
    ],
    ifs: [
      ['It says I received these goods', 'The receiver cannot inspect the same goods. Someone else must.'],
      ['A mandatory point is rejected', 'The whole quantity is rejected and goes on the return note, however good the other points are. A rejected optional point, or one graded acceptable, is accepted and noted.'],
      ['Some goods are bad, though every point passed', 'Enter the quantity you reject and why. The rest is accepted.'],
      ['Deviations to decide (Purchase head)', 'Only deliveries checked before mandatory and optional points came in can wait here. Open each and choose Accept the deviation, or reject.', ['inspect:field.reason']]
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
      ['Why was this delivery picked?', 'The chance depends on the item, category and vendor: new vendors, vendors on watch, recent failures and high value raise it.'],
      ['"Skip this sample" is missing', 'Only people allowed to change sampling, such as the quality head, see Skip this sample and Send to the lab. Damaged or lost shows to them and to the lab. Ask your quality head. Dispatch note shows to the store that draws samples and to the lab.', ['lab:action.skip_sample', 'lab:field.sample_lost', 'lab:action.force_sample']],
      ['Sample drawn and sent, Received at the lab', 'The store taps Sample drawn and sent once the sample is sealed and on its way (with the seal number); the lab taps Received at the lab when it arrives, and then enters the results.'],
      ['What each status means: Lab sample', 'Not picked: not picked for the lab. To collect: picked: the store draws and seals it. Sent: on its way to the lab. At the lab: received at the lab. Reported: results entered. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['A report that is late', 'On the day a lab report is due, the lab is reminded. A sample at the lab longer than the escalation days set (10 to start with) is told to the role set (the GM to start with), once.'],
      ['Settings that change the chance of a sample', 'Settings › sampling: "Chance multiplied for vendors on watch", "Chance multiplied after a lab failure" and, for high value deliveries, "…multiplied by" raise the chance that a delivery is sampled; "Never more than this many deliveries of a vendor\'s item unsampled" makes the next one sampled once that many have passed.']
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
    ifs: [
      ['What each status means: Quality claim', 'Open: in progress. Sent: sent to the vendor. Paid: settled by a debit note or replacement. Withdrawn: taken back by the person who raised it.']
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
    kw: 'checklist parameter range evidence version lab mandatory optional good acceptable rejected grade',
    sum: 'Write the points to check for an item, category, party or event.',
    steps: [
      ['Start', 'Tap Checklists, then New, and choose what it applies to and when.'],
      ['Add the points', 'For each point: what is checked, how, the answer (a number, pass/fail or good / acceptable / rejected), whether it is mandatory or optional, and whether a photo or document is needed. For a number give the minimum and maximum, and where it is good inside them.'],
      ['Save', 'Save it. To change one in use, save it as a new version from a date.']
    ],
    ifs: [
      ['How a number is graded', 'Outside the minimum and maximum it is rejected. Inside the good band it is good; between the limits and the good band it is acceptable. Leave Good from and Good up to blank when anything within the limits is good.'],
      ['Many points for one item', 'Add them all to the same checklist (or give them the same checklist name in the Excel file). They are answered together when the goods arrive; one rejected mandatory point rejects the delivery.'],
      ['Setting it up from Excel', 'Each row is one point; the settings (when it is used, applies to, must be filled, applies from) come from the first row of the checklist, and later rows may leave them blank. A different value on a later row is refused. Applies from starts the new version on that day. Target and sample size are optional; a lab checklist is for an item or a category and takes numbers, pass / fail or grades.'],
      ['A button is missing', 'Import from Excel shows only to people who bring masters in from Excel. Ask whoever looks after users (your Super admin), or send them the file.', ['checklistsAll:action.imports']],
      ['Retire', 'Retire stops a checklist that is no longer needed: it is not asked again, and checks already filled stay as they were.']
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
      ['It shows On hold', 'Something does not match. A dispute opens. The Purchase or Accounts manager may accept a rate difference.', ['pbillView:action.release']],
      ['The bill number was already used', 'A vendor\'s bill number can be used only once in a year.'],
      ['It says someone else must enter it', 'The buyer who placed the order cannot enter its bill.'],
      ['The bill is in another currency', 'For an order in another currency, enter the amounts As on the bill, in that currency. The rupees are worked out at the bill day\'s rate; there is no GST on an import bill.', ['pbillForm:field.as_billed']],
      ['Which supplier bills are overdue', 'On Supplier bills, tap Overdue: only bills with something still to pay after their due date stay, with how many days late and the total at the top. Bills of MSME vendors come first and are marked: the law expects them paid within 45 days, and what is paid late cannot be claimed as an expense for the year.', []],
      ['The vendor\'s GSTIN does not match', 'The bill is matched against the GSTIN kept on the vendor. A bill with another GSTIN goes on hold: check the party, or ask the vendor for a correct bill.'],
      ['The receipt is not in the list', 'A bill is entered against goods received. Until the store receives the goods (and inspection accepts them, where it applies), there is nothing to bill: wait for the receipt, then enter the bill.'],
      ['What each status means: Supplier bill', 'On hold: the match failed: a dispute is open. Posted: matched and payable. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['A bill on hold: release it or cancel it', 'A bill that does not match its order and receipt is on hold, with a bill dispute. Someone other than the person who entered it, with the right to release bills, can accept the difference: type why and tap Accept the difference; the bill is posted as it is. More billed than was received is never accepted: ask the vendor for a corrected bill and cancel this one.'],
      ['Bills vendors sent through the vendor portal', 'Bills from vendors (vendor portal) lists the bills vendors uploaded, Waiting for you with their file: Open the bill to check it, then Make the supplier bill (the usual form, filled from it; the match runs as for any bill, and the upload is Taken in the same save) or Turn down with a reason the vendor sees (Declined). Nothing a vendor sends is posted by itself. The same bill number twice in a year is refused.', ['pbills:vp.make_bill']],
      ['A bill where we pay the GST (reverse charge)', 'For some goods and services the buyer pays the GST to the government instead of the vendor (reverse charge): for example raw cashew nuts from a farmer, or road transport by a goods transport agency. When an item\'s HSN/SAC code is marked so in the GST rate book, the box Reverse charge is ticked by itself on the bill; tick or untick it for one bill when needed. The vendor is then owed the value before GST; the GST is taken as input and also shown as owed to the government in the GST return. The bill shows Reverse charge. A debit note on such a bill asks the vendor for no GST, and the GST owed comes back too.'],
      ['A rate difference on goods partly used', 'When a bill\'s rate differs from the order and the difference is accepted (Accept the difference), the share for goods still held in their store goes into their value, so their cost per unit becomes what was really paid; the share for goods already used or sold goes to price differences. Example: 100 racks at ₹300 received, 40 used, billed at ₹310: ₹600 goes onto the 60 racks held, ₹400 to price differences.'],
      ['A bill is still unpaid 180 days after its date', 'Each night the input GST on the unpaid part is held back (rule 37) and shows in GSTR-3B; it comes back as the bill is paid.', []]
    ],
    rel: ['disputes', 'pay'] },

  { id: 'pay', g: 'accounts', tiles: ['pay'], icon: 'currency_rupee', pages: ['pay', 'banks'], t: 'Pay vendors', flow: 'p2p',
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
      ['Who to pay first', 'Reminders list bills due, with MSME vendors first.'],
      ['What has to be paid this week', 'Pay vendors starts with what is overdue (in red) and what falls due in the next 7 days, vendor by vendor, MSME vendors first. Tap a vendor to pick them and tick the bills to pay.', []],
      ['A payment came back unpaid', 'Open Payments made under the form, tap Returned unpaid on the payment and enter the bank\'s reason, the date and its charges. The money goes back into the bank and the bills it paid are open again: pay them again as usual. Only people who pay vendors see the button.', ['pay:action.bounce']],
      ['The vendor pays money back', 'A payment not yet set against bills (an advance) is listed under Money back from vendors. Tap Record a refund and enter the amount, how it came, into which account, its reference and why. Once part of a payment has come back as a refund, that payment cannot be marked returned.', ['pay:vm.record_refund', 'pay:field.into']],
      ['Paying through the payment queue', 'When your company pays through the payment queue (a setting under payments), bills are paid from Payment queue instead: Accounts ticks the bills, can make a bank file, and confirms each payment with the bank\'s reference.'],
      ['What each status means: Payment to a vendor', 'Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back. Came back: the bank gave it back; the bills it paid are open again.'],
      ['Paying an advance against the order', 'If the vendor wants part of the money before delivery, enter Advance allowed before delivery (%) on the order: it is approved with the order. Once approved, the order shows Advance: paid … of … and Pay an advance (for those who pay vendors): the payment is tied to the order and can never be more than the share allowed. When the order\'s bill is entered, the advance is set against it at once, so only the rest is left to pay; it is not used for the vendor\'s other bills.'],
      ['Our own bank account is not set up yet', 'Tap Bank and cash accounts at the top of Pay vendors or the Payment queue. Add a bank account with its bank, branch, account number (typed twice), IFSC and UPI id; for an overdraft or cash credit account enter the sanctioned limit. Open an account to change it or to set its Bank file layout. The button shows only to people who keep the bank accounts. Tick Printed on bills for the account to show on bills. In Bank file layout, Add a column for each column of the bank\'s sample file, or tap Use the standard layout to go back to the usual one.', ['banks:x.add_bank', 'banks:bf.title', 'banks:bf.standard']]
    ],
    rel: ['supplier_bill', 'queue'] },

  { id: 'queue', g: 'accounts', tiles: ['queue'], icon: 'pending_actions', pages: ['queue'], t: 'Payment queue', flow: 'p2p',
    kw: 'payment queue confirm paid bank reference hold lab',
    sum: 'Where payments are made outside DigiTrans, Accounts confirms each one here.',
    steps: [
      ['Open the queue', 'Bills due now and overdue are listed.'],
      ['Confirm paid', 'After paying in the bank, tap Confirm paid and enter the date, how it was paid and the reference.']
    ],
    ifs: [
      ['A bill is held', 'A bill is held while a sample from that delivery is at the lab. Open claims are shown.'],
      ['Paying many vendors at once through the bank', 'Tick the bills, tap Bank file and upload the file in your bank\'s bulk payment page. Each vendor is one row, paid to its main bank account, with the bills as narration. A vendor with no bank account, or not yet verified, is listed apart: pay it another way. When the bank has paid, confirm each bill with the bank\'s reference. The tick boxes show to Accounts, not on bills held for the lab.', ['queue:pq.tick']],
      ['The bank wants the file in its own layout', 'Set it once on Company › Bank and cash accounts › the bank account › Bank file layout, from the bank\'s sample bulk payment file: the columns in order, their headings, the separator, the date format and fixed text such as a product code. With more than one bank account, pick under From the account that pays: the file follows that account\'s layout. NEFT or RTGS can be a column (RTGS from ₹2,00,000).', ['queue:field.from']]
    ],
    rel: ['pay'] },

  { id: 'statements', g: 'accounts', tiles: ['statements'], icon: 'contact_page', pages: ['statements'], t: 'Statements and ageing', by: ['fin.open_item.view'],
    kw: 'statement of account vendor ageing overdue due days msme 45 days email whatsapp',
    sum: 'A party\'s statement of account, and how long money owed has been due.',
    steps: [
      ['Statement', 'Tap Statements and ageing, then Statement. Pick the party (to receive or to pay) and the dates, and tap Show.'],
      ['Read it', 'The opening balance, each bill, receipt, payment and note with the balance after it, the closing balance and the bills still unpaid.'],
      ['Send it', 'Print it, send it by e-mail to the party\'s main address, or open WhatsApp with the balance written in.'],
      ['Ageing', 'Tap Ageing, pick To receive or To pay and the date, and tap Show. Each party\'s unpaid amount is split by days past the due date; money paid in advance shows as On account.']
    ],
    ifs: [
      ['A micro or small vendor is marked MSME', 'Their bill is older than 45 days. Pay it: the law requires it, and an amount still unpaid at the year end is not allowed as an expense that year.'],
      ['The party has no e-mail', 'Add one on the party\'s card, or send the statement by WhatsApp or on paper.', ['statements:x.email']],
      ['What each status means: Bill or receipt still open', 'Open: nothing set against it yet. Part paid: partly paid or used. Paid: paid or used in full. Written off: the rest written off.'],
      ['Micro and small suppliers paid late (MSME)', 'A supplier marked micro or small on its party must be paid within 45 days of the bill, or the days agreed if fewer (15 when nothing is agreed). The tab MSME late payments lists every such bill paid or still owed after that day, with the interest the law gives them: three times the RBI bank rate, compounded monthly (the bank rate is a setting on Settings › payments: keep it as RBI announces it). The interest is not deductible for income tax. Income tax at the year end (43B(h)) shows what is past its day now and what must be paid by when to stay deductible this year. MSME-1 for the half-year (file) gives the list for the half-yearly MSME-1 return on the MCA portal (by 31 October and 30 April); add the reason for each delay before filing. Medium enterprises are left out.', []],
      ['Matching a vendor\'s own statement', 'On a vendor\'s statement (To pay), Match the vendor\'s statement takes the CSV file the vendor sent, with the columns date, document, debit and credit (their debit is a bill to us, their credit what we paid). Each line is matched with ours by its amount and document number (a payment also by its bank reference): the screen shows what agrees, what is only on their statement, what is only in our books, and both balances and how far apart they are.']
    ],
    rel: ['pay', 'party'] },

  { id: 'send_docs', g: 'mywork', tiles: ['send_docs'], icon: 'forward_to_inbox', pages: ['sendDocs'], t: 'Send documents as PDF', by: ['wf.outgoing_document.create'],
    kw: 'pdf send email e-mail share whatsapp print bill purchase order rfq challan statement debit note letterhead',
    sum: 'Every document for a vendor or job worker as a PDF on the company letterhead: download it, share it, or e-mail it from DigiTrans.',
    steps: [
      ['Open the document', 'On a bill, order, purchase order, note, challan or receipt, tap PDF and send. Or open Send documents and pick it from the list.'],
      ['Look at it', 'Tap Download, or Open to print. On a phone, Share sends the file to WhatsApp or any app.'],
      ['E-mail it', 'The party\'s main e-mail is ticked. Tick others or type more, add a message if you like, and tap Send. A copy is kept in Drive.'],
      ['Given another way', 'If you gave it by WhatsApp, by hand or by post, tap that button so it is recorded.'],
      ['See what went out', 'Sent before lists when, how, to whom and by whom.']
    ],
    ifs: [
      ['It says Not final', 'A draft, an order not yet approved or a cancelled document can be downloaded, marked Not final, but not sent.'],
      ['There is no e-mail address', 'Type one, or add it to the party under Parties so it is offered next time.'],
      ['A request for quotation', 'Pick the vendor at the top: each vendor gets a letter of their own.'],
      ['Settings that change this', 'Settings › documents › "Tax invoice PDF: original only, or original, duplicate and triplicate": with three copies, the PDF of a bill has one page for each, marked Original for recipient, Duplicate for transporter and Triplicate for supplier.']
    ],
    tips: ['A purchase order e-mailed here counts as dispatched.', 'Footer, bank details, invoice copies and standard terms are under Settings, Documents.'],
    rel: ['buy'] },

  { id: 'client_stock', g: 'stores', tiles: ['client_stock'], icon: 'warehouse', pages: ['clientStock'], t: 'Client stock', by: ['ops.warehouse_move.create', 'ops.warehouse_bill.create'],
    kw: 'warehousing storage godown client goods third party pallet carton handling rent space inward outward',
    sum: 'Goods clients store with us: kept apart from our own stock, moved in and out on their instructions, and billed each month for the days held and the handling.',
    steps: [
      ['Add the client\'s goods', 'Under Goods and rates, tap Add a client\'s goods: the client, what it is, what it is counted in, the storage rate a unit a day, the handling rates in and out, and the service it is billed as.'],
      ['Goods in and out', 'Under In and out, tap Goods in or Goods out: the goods, the quantity, the day and the place in our warehouse. Goods out need the client\'s instruction number and never more than is held there.'],
      ['See what is held', 'Held now shows every client\'s goods by place.'],
      ['Bill the month', 'Under Monthly bill, pick the client and the month: storage is each day\'s closing quantity × the rate, plus the handling. Once the month is over, tap Record this month\'s bill: the amount and its lines are kept as the month\'s bill, once a client and month. No order is made here: the client is invoiced from the sales system.']
    ],
    ifs: [
      ['Is it in our stock or books?', 'No. Client goods have no value in our books and never show in our stock, stock counts or reports.'],
      ['A movement was entered by mistake', 'Cancel it from In and out with a reason, while its month is not billed and the goods are still there.', ['clientStock:cs.cancel']],
      ['Monthly bill or a button is missing', 'Billing shows to sales managers, the GM and the Accounts Manager; goods in and out to the store; the bill is made once a client and month, after the month ends.', ['*right', 'clientStock:app.cs_record_bill', 'clientStock:cs.goods_in']]
    ],
    tips: ['Use the place for the bay or rack, so Held now tells the store where to pick.'],
    rel: ['stock'] },

  { id: 'quick_buy', g: 'mywork', tiles: ['quick_buy'], icon: 'bolt', pages: ['quickBuy', 'quickForm', 'quickView'], t: 'Spot or emergency buy',
    by: ['purchase.quick_purchase.approve', 'purchase.quick_purchase.store', 'purchase.quick_purchase.account', 'purchase.quick_purchase.review', 'purchase.quick_purchase.unblock'],
    kw: 'spot purchase emergency purchase urgent buy shop cash bill photo repay breakdown tyre local purchase petty quick purchase approve confirm',
    sum: 'Buy something small from a shop at once: a spot purchase is approved before you buy, an emergency is bought first and confirmed after.',
    steps: [
      ['Which one', 'Tap Spot or emergency buy. New spot purchase: a senior approves it before you buy. New emergency purchase: something needed now; you buy it and the senior you name is told at once and confirms it later. Each has a most it may cost, set by the company.'],
      ['Ask', 'Pick the approver: the list holds only people at a higher level than the buyer, the highest first. Say what it is for and why, and for a repair which asset needs it. For each thing pick the item, or Not in the list: say what it is, with the unit; then the quantity and the rate you expect. Add a line for more. Tap Ask for approval (spot) or Tell the approver (emergency).'],
      ['The bill', 'Once a spot purchase is approved, or at once for an emergency, open it and fill The bill: their bill number and date, the shop, its phone and GST number, the rate before GST of each line, the GST on the bill and the bill total. Tap Photograph the bill, then Save the bill. An emergency\'s bill is due within the hours the company set (24 to start with).'],
      ['The store records it', 'The store opens Quick purchases to record and, for each thing, says how it went: issued to a person (it comes back) or used up, with who holds it and any serial numbers. Tap Record in the store. Nothing goes into stock. Someone other than the buyer records it.'],
      ['Accounts', 'Accounts open Quick purchase bills, check the bill and tap Record the bill. Paid by the buyer: it is owed to them until Repay by bank. Above an amount the company pays the shop directly from the account picked.'],
      ['The review', 'Every emergency is reviewed within the days set by the Purchase head (else by the people who approve quick purchases; the approver only when nobody else is left; one bought with no approver: the Purchase head, else Accounts; never the buyer). The reviewer opens it under Reviews for me, writes what happened and what would prevent a repeat, may give an action to someone, and taps Save the review.']
    ],
    ifs: [
      ['Spot or emergency: which to use', 'Spot when there is time to ask: it waits for the approver\'s Approve before you buy. Emergency when it cannot wait (a breakdown, a safety need): buy now, enter the bill, and the approver confirms it or turns it down after. Either one above the most it may cost is refused: ask Purchase to buy it on a purchase order.'],
      ['Fuel, EV charging or travel', 'These are not quick purchases: they are paid back through an expense claim. The form refuses them.'],
      ['The item is kept in the store', 'If an emergency asks for an item the store keeps, say why it was not taken from the store (not where it was needed, the store could not be reached) and add a note.'],
      ['Entering for someone else', 'For an emergency you may enter it for another person who bought it (Bought by): they are the buyer and are repaid; you are shown as Entered by.', ['quickForm:field.buyer_user_id']],
      ['Equipment kept for years', 'On a spot purchase of something not in the list, tick It is equipment kept for years (an asset) when it will be used for years: ticking it refuses the spot purchase, since an asset is bought on a purchase order (ask Purchase), or as an emergency if it cannot wait. With more than one line, Remove the line takes one out.', ['quickForm:qb.is_asset', 'quickForm:qb.remove']],
      ['If you are the owner or a senior manager', 'People at level L1 or L2 (the owner, the managing director, the General Manager) need no approver: the form has no Approver box and Save it approves the purchase as it is saved. A spot purchase may be bought at once; an emergency is confirmed already. Everything after stays the same: the bill and its photo, the store, Accounts and repaying. The Purchase head (else Accounts) reviews each such emergency after the bill, as a check on the books; a late bill is marked late but blocks nobody. The levels are set in Settings › purchase (Spot and emergency purchases: levels that need no approver).'],
      ['The shop has a GST number', 'When you type the shop\'s GST number you are asked whether the bill is a tax invoice: only a tax invoice gives input GST. For a thing not in the list pick its GST rate (0 % and the rates in force); an item from the list takes its own GST rate.'],
      ['Who pays the shop', 'Paid by: I paid (repay me), or The company pays the shop. Above the amount shown the company always pays the shop. A turned-down emergency the company still pays needs Accounts to give the reason.', ['quickView:qb.paid_from', 'quickView:qb.why_pay']],
      ['Turn down or Confirm', 'The approver sees it under To approve and in Approvals. A spot purchase: Approve or Turn down, with a comment. An emergency: Confirm or Turn down; it was already bought, so a turned-down emergency is still recorded, and Accounts decide whether it is repaid. The approver has no Send back; a wrong bill is sent back by the store or Accounts (below).'],
      ['The bill was late', 'An emergency bill entered after the hours set is marked Bill late, the approver and their manager are told, and the buyer is blocked until the review: no new spot or emergency purchase. An L1 or L2 senior may Lift the block (unblock) before the review, with a reason.', ['quickView:qb.unblock']],
      ['No bill 20 hours on', 'Every 15 minutes the app reminds the buyer and the approver of an emergency with no bill after 20 hours. Each night it tells the reviewer of reviews past their day (Review overdue) and puts shops used more than the set number of times on Shops to register.'],
      ['Withdraw', 'While it waits, the buyer (or whoever entered it) can tap Withdraw with a reason.', ['quickView:qb.withdraw']],
      ['Take back', 'When recording, the store may pick the Item a line not in the list really is, or keep it as written on the bill. A thing issued to a person can be taken back into a store when it is returned: open the purchase and tap Take back beside the line, then pick the store.', ['quickView:action.take_back', 'quickView:field.item']],
      ['Shops to register', 'A shop used more than 3 times in 90 days (both are settings) shows on Shops to register for Purchase. Tap Make it a vendor: the party form opens filled with its name, GST number and phone; add the rest and save it.'],
      ['Repay by bank', 'Accounts pick Repay by bank (the account, the date and the bank reference). A turned-down purchase is repaid only with a reason: Why it is repaid though turned down.', ['quickView:qb.why_repay']],
      ['Do not repay', 'A turned-down emergency the buyer paid for: Accounts may tap Do not repay and give the reason. Nothing is owed to the buyer any more, the entry is taken back from the expense and the input GST, and the buyer is told. Goods issued to a person are then not taken back into stock. Once reviewed it is closed.', ['quickView:qb.no_repay']],
      ['The bill is wrong', 'The store (before recording it) or Accounts (before recording the bill, even after the store has) may tap Send back to correct the bill and say what is wrong. It goes back to the buyer, who opens it, finds the bill filled in as before, corrects it and saves it again; the time of the first bill still counts for lateness. If the store had recorded it, that entry is undone and the store records it again. Nobody sends back their own purchase.', ['quickView:qb.send_back']],
      ['Which tabs you see', 'Mine for your own; To approve when you are named approver; Reviews for me when an emergency waits for your review; Quick purchases to record for the store; Quick purchase bills for Accounts; All quick purchases and Shops to register for Purchase, the owner and the General Manager.'],
      ['"New spot purchase" is missing', 'You are blocked: an emergency bill of yours was late and waits for its review. The page says which one.', ['*right']],
      ['The register', 'Register 10.29 Quick purchases lists every one with its status, dated by the bill date, else the day it was entered.'],
      ['Settings that change this', 'Under Settings › purchase: Spot purchase: most it may cost; Emergency purchase: most it may cost; Accounts pays the shop directly above; how many one person may raise in the period, and the period; hours to enter the bill; days until it is reviewed; when a shop is flagged to become a vendor and the days counted; what they may be for and what is refused.'],
      ['What each status means: Spot or emergency purchase', 'Asked: waiting for the approver (spot) or for the bill (emergency). Approved: a spot purchase approved; buy it and enter the bill. Bought: the bill is in; waiting for the store. In the store record: the store has recorded it; waiting for Accounts. Accounts done: in the books; to be repaid if the buyer paid. Closed: done. Turned down: a spot purchase the approver turned down. Withdrawn: taken back by whoever raised it. Cancelled: stopped.']
    ],
    tips: ['Photograph the bill at the shop: the photo goes with it and nobody has to ask for it later.', 'A shop you use often should become a vendor: then Purchase can order from it the usual way.'],
    rel: ['approve', 'buy', 'registers'] },

  { id: 'copy_system', g: 'admin', tiles: ['copy_system'], icon: 'folder_copy', pages: ['copySystem'], t: 'Copy this system', by: ['cfg.module_switch.switch'],
    kw: 'copy clone new client training test system duplicate blank background jobs stopped trigger disabled',
    sum: 'Make another system for a new client, or one to train or test on. Only DigiTrans can.',
    steps: [
      ['Pick what to copy', 'Our set-up without records or people, a blank system, or everything.'],
      ['Give it a code', 'The code names its folder and files. Make the copy, and wait until every file is done.'],
      ['Start it', 'Follow the steps shown: open its script, run startCopy, deploy it, sign in and complete the Company page.']
    ],
    ifs: [['It stopped in the middle', 'Remove the new folder in Drive and start again.'], ['The sealed values are missing', 'They are never copied. Enter them in the copy if they are needed.'], ['Home says background jobs have stopped', 'Google sometimes disables a background job without telling anyone. Only the DigiTrans account sees the warning: which jobs stopped and when each last ran. Open the script, then Triggers, delete the ones marked Disabled and run setupAll: it makes them again. The warning goes once they have run. It appears after 2 hours without the 15-minute job, 4 hours without the hourly one and 30 hours without the nightly one.']],
    tips: ['A copy never changes this system.'],
    rel: ['switches'] },

  { id: 'reset_system', g: 'admin', tiles: ['reset_system'], icon: 'restart_alt', pages: ['resetSystem'], t: 'Reset to blank', by: ['cfg.module_switch.switch'],
    kw: 'reset blank clear delete go live start again',
    sum: 'Clear a system that was tried out, before it goes live. Only DigiTrans can, and only after it is switched on by hand.',
    steps: [
      ['Switch it on', 'In the script, Project Settings, add the script property ALLOW_RESET with the value yes.'],
      ['Make the backup', 'Pick what to clear. Every file is copied to the backup folder first.'],
      ['Clear now', 'After ten minutes, type the words shown and your PIN. It is switched off again by itself.']
    ],
    ifs: [['You changed your mind', 'Tap Do not reset. Nothing is cleared until Clear now.'], ['It was a mistake', 'The files in Before reset, in the backup folder, are the system as it was.']],
    tips: ['Files in the documents folder are not removed.'],
    rel: ['copy_system'] },

  { id: 'landed', g: 'accounts', tiles: ['landed'], icon: 'price_change', pages: ['landed', 'landedForm', 'landedView'], t: 'Freight and charges (landed cost)', flow: 'p2p',
    kw: 'landed cost freight charges share value quantity stock expense',
    sum: 'Add freight and other charges billed separately to the cost of the goods.',
    steps: [
      ['Start', 'Tap Freight and charges, then New. Pick who billed it and their bill number.'],
      ['Pick the receipts', 'Choose the goods receipts it is for and the amount before GST.'],
      ['Share it', 'Share over the goods by value or quantity and tap Work it out.'],
      ['Save', 'Goods still in stock take their share; the rest goes to expense.']
    ],
    ifs: [
      ['Goods still waiting for inspection', 'They can be picked. Their share is held and moves when they are decided: the accepted part onto the stock value, the rejected part to freight inward.'],
      ['Charges on goods kept by batch', 'For an item kept by batch, a charge for a receipt goes onto the batch that receipt brought in, not onto every batch of the item held. If that batch is used up, its share goes to the expense, as for any goods no longer held.']
    ],
    rel: ['freight', 'supplier_bill'] },

  { id: 'verify_parties', g: 'accounts', tiles: ['verify_parties'], icon: 'how_to_reg', pages: ['verifyParties'], t: 'Verify', flow: 'party',
    kw: 'verify check party vendor documents gst pan cheque waiver retrieve item tax hsn rate bank declaration',
    sum: 'Everything waiting for you to check, under a heading for each kind: parties, item tax rates, GST rates of HSN/SAC codes, employee bank details, tax declarations. You see only the headings you may check; every check is recorded against you.',
    steps: [
      ['Open the list', 'Tap Verify. Under Parties, the parties waiting are listed with who added them and any missing documents; the other headings list items, codes, bank details and declarations waiting, each with Open and, where it can be done there, its check button.'],
      ['Check the documents', 'Open each document with Retrieve and compare it with the details. Under each, The file shows what was read from it; tick each check: the name, the right document, the number, the GST portal, the bank details. What the file showed already is ticked: still look.'],
      ['Verify', 'Tap Verify once every check is ticked. A vendor can then be ordered from once Purchase approves it.']
    ],
    ifs: [
      ['A document is missing', 'The party cannot be verified until it is added, or a waiver is approved by top management.'],
      ['I added or changed this party', 'Someone else must verify it. That covers a party you added, and one whose name, legal form, GST number, PAN, address, bank account or documents you changed since it was last verified; changing only a phone or e-mail does not count. The other people who verify are told. If you changed it, you can still tap Send back.'],
      ['Something does not match', 'Tap Send back and say what needs correcting. The person who added the party is told, and while it is sent back they can correct everything on it, even if their role cannot otherwise change a party. If they have left, those who keep the parties are told instead. Once it is corrected and saved, or the right document is uploaded, it comes back to you.'],
      ['"Retrieve" is missing', 'Opening a party\'s file needs the right to see party documents. Ask whoever looks after users (your Super admin).', ['verifyParties:action.retrieve']],
      ['Tax checked', 'Under Item tax rates and GST rates, Tax checked marks an item\'s or a code\'s GST as checked by Accounts; until then it cannot be used on orders. Whoever added the item, or changed its HSN/SAC code or GST rate, cannot check it: someone else does.'],
      ['Checking the GST number on the portal', 'Beside Checked on the GST portal, Look it up on the GST portal (GSTIN copied) opens the portal\'s search with the GST number copied: paste it, type the captcha, and tick only when the registration shows Active. The portal asks for a captcha, so DigiTrans cannot look it up by itself.']
    ],
    rel: ['party', 'vendors'] },

  /* ---------------- masters ---------------- */
  { id: 'party', g: 'masters', tiles: ['party'], icon: 'groups', pages: ['parties', 'partyForm', 'kinds'], t: 'Parties (vendors)', flow: 'party',
    kw: 'party trade name legal name vendor gst pan address phone email contact payment days tds msme documents waiver duplicate',
    sum: 'One record for every business you deal with. Here every party is a vendor.',
    steps: [
      ['Start', 'Tap Parties, then New. Tick Vendor.'],
      ['Enter the details', 'Trade name (as they are known) and legal name (as on their GST or PAN; printed on documents), legal form, GST registration and number, PAN and their business.'],
      ['Address and contacts', 'Choose the country first: it sets the dialling code and address format. Add the party\'s own phones and emails. Under Contact people, add each person you deal with there: name, designation, what they deal with (sales, purchase, accounts, dispatch) and their mobile and email; star the main one. Documents sent by e-mail go first to the person who deals with them.'],
      ['Attach the documents', 'GST certificate (or no-GST declaration), PAN card and, for vendors, a cancelled cheque. PDF or photo, up to 5 MB each.'],
      ['Save', 'The GST number is checked: a party with the same GST number is a duplicate. Then Accounts verifies it.']
    ],
    ifs: [
      ['The party has no PAN or another document', 'Tap No document? Ask for a waiver and say why. The CEO, GM or owner decides in Approvals.', ['partyForm:msg.docs_missing']],
      ['A party with the same details exists', 'The same GST number means the same party: use that one. A party that shares only its PAN, phone or e-mail with another but has a GST number of its own is saved as a separate party: one business registered in several states (each registration its own vendor, so an order goes to the right one) or a proprietor with several businesses. For a company, LLP, partnership or the like you are warned, so check it is not the same one; a proprietor is not warned. Without a GST number on either party, a shared PAN, phone or e-mail is still a duplicate: use that one, unless it really is a separate business.'],
      ['Payment days, TDS', 'These are set by Accounts.', ['partyForm:pt.add']],
      ['I can change only the phones and emails', 'Your access allows saving contacts only.'],
      ['A document has expired', 'Mark a document that runs out with This document expires and its Valid until date. The party is e-mailed before and on that date. Once it has expired, new purchase orders, RFQs and rate contracts with them are stopped or only warned, as Settings says; what is already agreed carries on. Upload the renewed document to start again, or tap Ask to carry on: a manager allowed by Settings decides in Approvals.', ['partyForm:dx.expires_on', 'partyForm:dx.ask']],
      ['Bank account, and the checks at entry', 'Add the party\'s bank account under Bank accounts, typing the number twice. The GST number, the PAN against the legal form, and the numbers on the GST certificate, PAN card and cheque are checked as you save. Files are read to see that they show the same; a difference is a warning. If Accounts sends the party back, the reason shows at the top: correct it and save.', ['partyForm:pv.account_again']],
      ['It says a party with the same name already exists', 'A new vendor whose trade or legal name matches a party already there (ignoring capitals, spaces and punctuation) is not saved at once: open that party instead, or say it is a different business and a separate party is made. Two parties with the same name are easy to mix up on orders and payments, so add the town to the name if they really differ.', []],
      ['Taking the list to Excel', 'Download for Excel (CSV) saves the parties you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.', []],
      ['WhatsApp and Add a payment term', 'Tick WhatsApp on a mobile that has it: messages and reminders open WhatsApp on that number. Accounts can add a missing payment term with Add a payment term beside Payment days (any number of days from the bill date or month end).'],
      ['What each status means: Party', 'Active: in use. Inactive: no longer in use; kept for the records. Merged: a duplicate set aside; it no longer shows in lists.'],
      ['Settings that change this', 'Settings › general: "Levels that may let business with a party carry on although a document has expired (people with the right to decide it)" decides who may grant Ask to carry on; "Read the text of uploaded party documents (GST, PAN, cheque) to check them against what was entered: Google Drive reads photos and PDFs inside this account" makes the file chips (number matches, differs, not found).'],
      ['A file says Not read yet or Could not be read', 'The app reads a GST certificate, PAN card or cheque by itself after it is saved; if that did not finish, the file shows Not read yet, and a poor scan shows Could not be read. Tap Read the files again under the documents to read them now. A file that still cannot be read is checked by eye: open it with Retrieve.', ['partyForm:pv.read_again']],
      ['Their kind of business is not in the list', 'The kinds of business are a starting list that comes with DigiTrans, not a government one, so add yours. On the party form (or the pop-up that adds a party from an order) tap Add a kind of business under the field, type the name and, if you like, a group (blank puts it under Our own); it is added and picked at once. Parties › Kinds of business lists them all with how many parties have each: add, rename, move to another group, or stop using one (parties that have it keep it). A name already in the list is refused. In an Excel import, a kind not in the list is added by itself when the person importing may add kinds, and the check says which. The Super admin and the Sales manager may add kinds; others through Users › Access.', ['parties:kd.title', 'kinds:kd.rename']]
    ],
    rel: ['verify_parties', 'vendors', 'imports'] },

  { id: 'item', g: 'masters', by: ['mdm.item.create', 'mdm.item.edit', 'mdm.item.tax.edit'], tiles: ['item'], icon: 'inventory_2', pages: ['items', 'itemForm'], t: 'Items', flow: 'stock',
    kw: 'item product hsn sac gst rate purchase rate unit bag box drum conversion buy in category reorder critical inspect lab checklist storage temperature humidity allergen hazard details attributes',
    sum: 'Every product, material and service the company buys or keeps in stock.',
    steps: [
      ['Start', 'Tap Item, then New.'],
      ['Basic details', 'Name, item code, category, stock unit and HSN/SAC code.'],
      ['Other units', 'Bought in a bag, box or drum? Tap Add a unit, pick it and say how many of the stock unit it holds (1 BAG = 50 KGS). Then choose Buy in.'],
      ['Storage conditions', 'Open Storage conditions to say how the goods are kept: the temperature and humidity range, the kind of place, hazard, odour, allergens and what to keep them away from. Putting them in the wrong place is then checked.'],
      ['Details for its category', 'If its category has details (such as the FSSAI category or halal), they show under the category. Those marked * must be filled in.'],
      ['Tax', 'Take the GST rate from the HSN code (the usual case). Accounts checks it before the item can be billed or ordered.'],
      ['Purchase rate', 'The usual rate before GST, a guide for buyers.'],
      ['Stock, quality and lab', 'Reorder level and quantity, the critical reorder level, inspect on arrival, certificate with every delivery, lab sampling and the checklist.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['The critical reorder alert', 'Tick Critical reorder alert on and set the level for items whose purchase cannot wait. The alert blinks.'],
      ['The item has its own GST rate', 'Untick Take the GST rate from the HSN code and give its rate.', ['itemForm:field.tax_follows_hsn']],
      ['Ordering in bags, keeping stock in kg', 'Orders, receipts and bills can be in bags; stock is always kept in kg. The screen shows how many kg each line is. The purchase rate on the item is per stock unit.'],
      ['The bag now holds a different amount', 'Change the number on the item. Orders already made keep the amount they were made with.'],
      ['Some boxes are missing or greyed', 'Tax boxes are for Accounts, and people who do not keep the items see the rest greyed. Stock, quality, lab and expiry boxes show only when your company uses those parts of DigiTrans, and not for services. Save shows only to people who keep the items or check their tax.', ['itemForm:field.reorder_level', 'itemForm:field.shelf_life_days', 'itemForm:field.inspect_on_arrival', 'itemForm:field.count_method', 'itemForm:field.lab_testable', 'itemForm:field.mfg_date']],
      ['The item has more than one barcode', 'Enter the main Barcode, and any more under Other barcodes, separated by commas: a box, a pack, the maker\'s new code. Scanning any of them finds the item at the store. A barcode can belong to one item only: the save says which item already has it.', []],
      ['It says there is already an item with this name', 'A new item whose name matches one already in the list (ignoring capitals, spaces and punctuation) is not saved at once: the app shows the item there so you can use it instead. If it really is a different item, say so and it is added. Two items with the same name are hard to tell apart on orders, so give it a clearer name if you can.', []],
      ['Adding an item like one already there', 'Open the item that is most like the new one and tap Copy as a new item. The form fills with its category, units, HSN code and GST, purchase rate, stock and quality settings. Give it its own name (and barcode) and save: it is a new item, and the one you copied from is not changed. Accounts checks the tax of the new item as usual. The button shows for people who keep the items.', ['itemForm:it.copy']],
      ['Where the purchase rate is used', 'The purchase rate on the item is a guide: purchase order lines show it as Item master, beside the last rate bought and the last rate from that vendor. The rate on the order is what is ordered, and an approved order keeps the item\'s Last bought rate up to date.', []],
      ['Taking the list to Excel', 'Download for Excel (CSV) saves the items, with their GST, rate and stock you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.', []],
      ['Supplied by', 'The vendors linked to the item, first choice first, with their lead days and minimum order. People who look after vendors add a vendor from the list, move one up with the arrow or remove one, then tap Keep these vendors. When none is linked yet it says so. When your company orders only linked items, purchase orders for this item go only to these vendors.', ['itemForm:vi.move_up', 'itemForm:vi.none_yet']],
      ['New batch', 'For an item kept by batch, New batch adds a batch to its opening stock: batch number, made on, expiry and quantity.'],
      ['Raw material, goods for resale or finished goods', 'Pick the Item type on the item: raw material, component, packing material, semi-finished, finished goods, goods for resale and more (services have none). Items and Stock have an Item type list to show one kind only, and the Items template in Import from Excel has an Item type column (blank = goods for resale).']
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
    ifs: [
      ['It says Rate ended: set the new rate', 'The rate is no longer valid. Set the new one; items with that code cannot be billed until you do.'],
      ['The new rate applies from today or a day already past', 'Enter it as the New rate with that day and Save: it becomes the current rate at once and every item following the code takes it. Bills made before keep the rate they had; correct one with a credit note if it was wrong. A date to come keeps it as the next rate until that day.', []],
      ['Marking a code as reverse charge', 'Tick Reverse charge: the buyer pays the GST on this code for a code notified so (for example raw cashew nuts, HSN 0801, from an agriculturist). Every supplier bill of items with this code is then reverse charge by itself; whoever enters a bill can still untick it for one bill (a registered vendor charging GST under the forward charge).']
    ],
    rel: ['item'] },

  { id: 'categories', g: 'masters', tiles: ['categories'], icon: 'category', pages: ['categories', 'catDetails'], t: 'Item categories',
    kw: 'category purchase class ledger gst credit details attributes fssai ins halal drug schedule grade storage defaults',
    sum: 'Group items, and set the purchase class and ledger for each group. A category can also carry its own details (such as the FSSAI category or the drug schedule) and the storage conditions its new items start with.',
    steps: [
      ['Start', 'Tap Item categories, then New. Give the name and the category it sits under.'],
      ['Purchase class and ledger', 'Pick the purchase class and the usual purchase ledger. Tick No GST credit for things such as food and vehicles.'],
      ['Save', 'Tap Save.'],
      ['Details for this category', 'Edit the category and tap Details for this category. Add a detail (its name, kind, unit, and whether it must be filled in), or add a ready-made set: food ingredients, medicines, chemicals or hardware.'],
      ['Storage conditions to start with', 'On the same screen, enter the storage conditions new items of this category start with. Items already made are not changed.']
    ],
    ifs: [
      ['A category under another', 'It carries the details of the category above it as well as its own.'],
      ['A detail is no longer needed', 'Take it off. Items stop showing it; what was already filled in is kept.'],
      ['Nothing can be changed', 'Only people who keep the items add or change categories. Others see them read-only.', ['*right', 'categories:field.name']]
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
    ifs: [
      ['Which vendor supplies which item', 'Choose Vendor items (who supplies what): one row a vendor and an item, by their names (or the item code), with the preference, lead days and minimum order if you have them. A link already there is updated, not doubled. It needs the right to change vendors.', []],
      ['What each format carries', 'Each format has a column for every field of its screen: vendors with their country, a second address line, contact people and bank account (and Accounts\' payment terms and TDS with a lower-deduction certificate); items with every stock, quality, lab and storage field; locations with code, branch, ranges and capacity. The Choices sheet lists what each column accepts, and the note under each caption says how to fill it.'],
      ['Opening stock of an item kept by batch', 'Give one row a batch: the same item, place and cost on each row, with the batch, the day it was made and (if not worked out from the shelf life) the day it expires. The rows of one item open together, as on the item screen.'],
      ['A party outside India', 'Fill Country (a code such as AE, or the name) and State or region outside India, with the postal code; State and PIN code are needed only in India. Give the mobile with its country code.'],
      ['Dates, phone numbers and codes in the file', 'The How to fill sheet gives each column\'s type: number, whole number, date, yes or no, or text with the most characters it takes. The rows to fill are text cells, so a PIN code, phone or account number keeps its leading zero; type dates as dd-mm-yyyy. A date Excel has turned into a date is read correctly whatever it shows. A value that does not fit its column is reported on its row and nothing of that row is saved.'],
      ['Purchase orders still open when starting', 'At go-live, the template Purchase orders still open brings the orders the old books had approved and not yet received in full: one row a line, rows with the same Order number make one order (later rows may leave the vendor and date blank). Already received is what came before go-live: it is in opening stock and its bill in opening dues, so only the rest is due. The orders are opened as approved, dated as in the old books, without asking for approval again; the old number is kept in the order\'s note. An order already received in full, or opened before, is refused.']
    ],
    rel: ['party', 'item'] },

  /* ---------------- people & HR ---------------- */
  { id: 'registers', g: 'reports', tiles: ['registers'], icon: 'summarize', pages: ['registers', 'register'], t: 'Reports',
    kw: 'register report reports print csv excel purchase stores checks input gst itc gstr-3b gstr-2b tds audit',
    sum: 'Ready-made reports for checking, filing and audit, in three groups: Purchase, Stores and Checks.',
    steps: [
      ['Pick a report', 'Tap Reports and choose one under Purchase, Stores or Checks.'],
      ['Filter', 'Set From and To dates and, where offered, the party, department or status, then Find.'],
      ['Print or download', 'Print it, or tap Download and choose Excel, PDF or CSV.']
    ],
    ifs: [
      ['Excel or PDF', 'Download opens a small menu. Excel saves the rows shown as a spreadsheet: amounts and quantities are numbers and dates are dates, so you can add them up, and the totals come as the last row. PDF makes the report on the company letterhead with the same filters and the totals, from the server, so it takes a moment (up to 2,000 rows; Excel has them all). Both follow the dates and filters you last chose with Find. CSV is a plain text file of the same rows and the totals row, for other programs; Excel opens it too, but it keeps no number or date formats.', []],
      ['10.30 Input GST by bill, for the accountant', 'Under Purchase, 10.30 lists each posted supplier bill, debit note (as minus), freight and charges with its input GST: date, vendor, GSTIN, place of supply, taxable value, IGST, CGST, SGST, cess, the credit you may take (ITC eligible) and the credit blocked by the item category (ITC blocked). The totals of ITC eligible go in GSTR-3B 4(A)(5); credit on documents under reverse charge has its own column and total, ITC eligible, reverse charge, for 4(A)(3); blocked credit goes in 4(B)(1). Matched with GSTR-2B says Not checked while GSTR-2B for the document\'s own month has not been brought in, which is done in the Accounts app. Only people who may see supplier bills see it; download it as Excel for the accountant.', []]
    ] },

  /* ---------------- admin ---------------- */
  { id: 'company', g: 'admin', tiles: ['company'], icon: 'domain', pages: ['company'], t: 'Company',
    kw: 'company pan gst address logo colours lut',
    sum: 'The company\'s legal details, logo and colours.',
    steps: [
      ['Details', 'Enter the legal form, PAN and address.'],
      ['Logo and colours', 'Upload the logo; colours are suggested from it. The screens follow these colours.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['Remove logo, Use the logo\'s colours and Standard colours', 'Remove logo takes the logo off every screen and document. Use the logo\'s colours picks the corporate colours from the logo; Standard colours goes back to DigiTrans\'s own.'],
      ['Telling our systems apart in the browser (Browser tab)', 'Name on the browser tab names this system on the tab and in bookmarks (blank: the company\'s name). Upload an icon, or Make it from the logo, puts a small square picture on the tab; Remove the icon gives the tab back to Google\'s icon. Pages opened after saving show them. The icon is kept in Drive so that anyone with its link can see it, as a browser needs to show it. Make it from the logo shows once there is a logo; Remove the icon once there is an icon.', ['company:tab.from_logo', 'company:tab.remove']],
      ['Adding a bank account, and overdraft or cash credit limits', 'Bank and cash accounts are listed on the Company page. Add a bank account makes the account and its ledger; the account number is typed twice and kept hidden. For an overdraft or cash credit account, enter the sanctioned limit: the list shows what is still available. When a payment would take an account beyond its limit (or below nil when it has none), the save shows a warning, or is refused, as set in Settings › payments. Only people who look after bank accounts see Add a bank account.', ['company:x.add_bank']],
      ['Bank file layout', 'Open a bank account and tap Bank file layout to set the columns of the bank\'s bulk payment file, as in its sample file. A line shows how the file will look. Use the standard layout goes back to the plain file. Only people who change bank accounts see it.', ['company:bf.title', 'company:bf.standard']]
    ] },

  { id: 'job_roles', g: 'admin', by: ['mdm.role.switch'], tiles: ['job_roles'], icon: 'badge', pages: ['jobRoles'], t: 'Job roles: switch them on and off',
    kw: 'job role roles designation switch on off rights permissions catalogue department module accountant buyer inspector chef driver technician',
    sum: 'DigiTrans has a catalogue of job roles for every department and module. Switch on the ones your organisation uses; a role that is off gives nobody any rights.',
    steps: [
      ['Open Job roles', 'Tap Job roles on Home (Admin). Roles are grouped by department. The system roles at the top of each group are always on. Tap Only roles that are on to hide the others.'],
      ['See what a role does', 'Tap the list icon on a role: every right it gives, module by module, in plain words.'],
      ['Switch roles on or off', 'Tap the switches of the roles you want. Nothing changes until you press Update. Write the reason, then Update.'],
      ['Give the role to people', 'A role that is on can be given on Users. A role that is off cannot be given.'],
      ['Its designation', 'Each job role keeps a designation of the same name, switched on and off with the role. No screen here shows it: it is kept for the HR records of the company.']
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
      ['I cannot allow a feature', 'You can only allow what you can do yourself.'],
      ['A button is missing', 'New and edit show only to people who look after users, usually your Super admin. People in other group companies shows to people who give access, once there is more than one company. Dashboards shows in place of Access to people who set dashboards but do not give access (the General Manager): it opens that person\'s dashboard cards.', ['*right', 'users:action.new', 'users:co.others', 'access:action.update', 'users:dash.card_title']],
      ['Finding a person, and who has not signed in', 'Type a name, a sign-in or a role in the search box on Users: only the people it matches stay. Under each person you see when they last signed in, or Not signed in yet: give those people their one-time PIN again if they have lost it.', []]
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
    ifs: [
      ['Finding a setting', 'Type a word in the search box at the top of Settings: only the settings whose wording has it stay on screen, and typing a group\'s name (receiving, payments, stock) shows that whole group. Values you have already changed stay as they are while you search.', []],
      ['Who changed a setting', 'A setting someone here has changed shows who changed it last and when. Tick Only the ones changed here to see just those: the rest still have the values DigiTrans set up. The edit log has every change with the value before and after.', ['settings:settings.only_changed']]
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
    ],
    ifs: [
      ['Move to archive and Bring back on a record', 'A party, item or document that is finished shows Move to archive on its own screen (a party or item must be set inactive first, with no dues, open orders or stock). An archived record opens read-only with Bring back.'],
      ['Backups', 'Each night a dated backup copy of every file is made in the backup folder DigiTrans set up, and kept for the number of days set (14 to start with). A backup is for DigiTrans to restore from; it is not opened from the screens.']
    ] },

  { id: 'switches', g: 'admin', tiles: ['switches'], icon: 'toggle_on', pages: ['modules'], t: 'Modules',
    kw: 'modules switch on off',
    sum: 'Which parts of DigiTrans your company uses. Modules are switched on by DigiTrans after a study of your workflow.',
    steps: [['See your modules', 'Tap Modules. Each shows whether it is on.']],
    ifs: [
      ['Changing the business profile', 'The Business profile card names your kind of business (for example Wholesale trading or Process manufacturing). Only DigiTrans changes it: pick the profile, write why, then Change the profile; the change is kept in the edit log. The profile switches no module by itself. Use this profile\'s modules marks below the modules that profile usually has (to turn on or off); check them and press Update, or Cancel to leave them.', ['modules:pf.make_main']],
      ['A business of more than one kind', 'A company may have other profiles beside its main one, for example a manufacturer with a trading unit and a shop. Only DigiTrans adds them: pick the profile, write why, then Add as another profile; Make it the main profile swaps it with the main one, and the cross beside another profile removes it. The profiles of the company (main and others) are listed on the card, and Use these profiles\' modules marks the modules any of them usually has. A profile is for the whole company: its branches share it; a group company keeps its own.', ['modules:pf.add']]
    ] },

  { id: 'edit_log', g: 'admin', tiles: ['edit_log'], icon: 'history', pages: ['editlog'], t: 'Edit log',
    kw: 'audit edit log history who changed',
    sum: 'Every change: who, when, what.',
    steps: [['Search', 'Tap Edit log and search by record, person or date.']],
    ifs: [
      ['Finding the changes to one document', 'Type a document number, a name or a few words in the search box: the entries whose record, action, reason or person hold every word are listed, newest first. The search looks through the latest 5,000 entries; with nothing typed, the latest 200 are shown.', []],
      ['Taking the edit log to Excel', 'Search for what you want (a document number, a person, a setting), then tap Download for Excel (CSV): the entries shown, newest first, up to 200, are saved with who, when, what was done and the values before and after. Useful for the auditor or to check a change at leisure.', []]
    ] },

  { id: 'group_entities', g: 'admin', tiles: ['group_entities'], icon: 'account_tree', pages: ['groups', 'branches'], t: 'Group companies and branches',
    kw: 'group company subsidiary holding related party branch switch company add company another company sister concern link',
    sum: 'Related companies (for the related-party register), the company\'s own branches, and group companies kept in this DigiTrans.',
    steps: [
      ['Group companies', 'Add each related company with its relation, share held and the party it trades as.'],
      ['Branches', 'Add each branch with its address and GST number.'],
      ['Keep a group company here', 'The Super admin taps Add as a company here on a group company (or Add a group company here). It is set up like the company you are in: its ledgers, payment terms, item categories, approval limits, settings and number formats from 1. Its books, stock and documents stay apart, and each person\'s roles there are separate.'],
      ['Switch company', 'Someone with a role in more than one company sees the switch button at the top of Home. Tap it and pick the company: everything you see and save is then that company\'s. The next sign-in opens the company you last worked in.'],
      ['People in both', 'On Users, People in other group companies lists the others. Tap Give roles here: the same person, with the same sign-in, gets roles in this company too. Their roles in each company are separate.'],
      ['Link it to its party', 'Edit the group company and pick the party it trades as (a vendor): purchases, debit notes and payments with it then show in the related-party register 12.02. When it is kept here, pick it as the Company in this DigiTrans. Buying from it is an ordinary purchase from that vendor; each company enters its own side.']
    ],
    ifs: [
      ['Someone should not see the other company', 'Give them no role there. A person sees only the companies where they hold a role.'],
      ['The GST rates or kinds of business', 'These are kept for the whole group, so a change shows in every company.'],
      ['A button is missing', 'Add a group company here and the company link show to people who keep the group companies. Add as a company here shows to the two Super admins only. Work in this company shows only for companies where you have a role.', ['*right', 'groups:co.add_as', 'groups:co.add', 'groups:ic.company_here', 'groups:co.go', 'branches:field.name']]
    ] }
  ,{ id: 'dashboards', g: 'mywork', tiles: ['dash_purchase', 'stores_dash', 'dash_accounts'], icon: 'dashboard', pages: ['group', 'dash', 'dashPeople', 'dashFor'], t: 'Dashboards', flow: 'mywork',
    kw: 'dashboard dashboards kpi cards widgets figures at a glance arrange hide show move up down padlock lock locked defaults purchase stores accounts',
    by: ['mdm.user_widget.create'],
    sum: 'Your department at a glance: cards with the figures and short lists that matter to your work, each opening its own screen. Arrange them as you like.',
    steps: [
      ['Open your department', 'Tap your department on Home: Purchase, Stores or Accounts. It opens on its dashboard; there are no separate dashboard tiles. The department\'s tasks are below the cards, under Work in, for example Work in Purchase. Each card shows a figure, a short list or a chart, worked out by the same screens you already use, so the two always agree.'],
      ['Tap a card to open its screen', 'Tap a card\'s name (Open the screen): the screen behind it opens, already filtered, for example Late purchase orders opens Purchase orders at Late. On a list card, {n} more opens the rest.'],
      ['Arrange', 'Tap Arrange. Switch a card off to hide it, and move cards with Move up and Move down. Then tap Save. Your choice is kept for you alone; tap Cancel to leave without saving.'],
      ['Back to my defaults', 'In Arrange, tap Back to my defaults: your own choices on this dashboard are cleared, and the cards your role starts with come back in their usual order. Cards locked for you stay as they were set.']
    ],
    ifs: [
      ['A card is missing', 'A card shows only when you may open the screen behind it and its module is on. A department where no card is yours opens on its tasks alone. Ask whoever looks after users (your Super admin) if you need it.'],
      ['A padlock on a card', 'The Super admin or the General Manager set this card for you and locked it. They had to say why, the change is in the edit log and you were told by a notice. You cannot show or hide a locked card, but you can still move it.'],
      ['A card says Could not be worked out', 'Its screen could not answer just now, or what it needs is not set up yet. The other cards still show. Open the screen to see why, or look again later. Not worked out in time means the dashboard had too much to work out at once: open it again later.'],
      ['How the starting cards are chosen', 'Each card starts on for the roles and departments whose work it belongs to, so a new person sees what their job needs. DigiTrans can change which roles a card starts on for in this company, under Modules › Dashboard defaults.'],
      ['Setting someone else\'s cards', 'The Super admin sets a person\'s cards on Users › Access › Dashboards; the General Manager taps People\'s dashboards on a dashboard and picks a person below his level. For each card pick From role, Show or Hide, tick Lock to stop them changing it, write why and tap Update. The person is told. Nobody sets their own cards, and the DigiTrans account is not listed. A card a Super admin locked can be changed only by a Super admin.', ['group:dash.people', 'dashFor:action.update']],
      ['Open the full Stores dashboard', 'On the Stores dashboard, Open the full Stores dashboard shows the stock charts and the stock reports (see Stores dashboard and stock reports). It shows to people who may see stock values.', ['group:dash.full']],
      ['"Open the screen" or "more" is missing', 'A card whose screen you cannot open shows only its figures. A list card shows {n} more only when there is more than it lists.', ['group:dash.open', 'group:dash.more']]
    ],
    tips: ['Your arrangement is kept for each dashboard on its own: hiding a card on the Purchase dashboard leaves the Stores dashboard as it was.'],
    rel: ['stores_dash', 'users', 'switches'] }
  ,{ id: 'stores_dash', g: 'stores', tiles: ['stores_dash'], icon: 'dashboard', pages: ['storesDash'], t: 'Stores dashboard and stock reports',
    kw: 'dashboard stores kpi stock value valuation ageing expiry slow moving non moving dead stock abc xyz movement history batch wise bin wise place wise near expiry over stock daily report email',
    by: ['purchase.stock_balance.report'],
    sum: 'The stores at a glance, the stock reports, and a stores report by e-mail each morning.',
    steps: [
      ['The dashboard', 'Open it from the Stores department: Open the full Stores dashboard, or tap the Stock value card. Stock value, items in stock, what is short, what expires soon or has expired, batches on hold, over-stock, open pick lists and counts, and storage problems today. Tap a figure to open its report.'],
      ['Charts', 'Goods in and out over the last 30 days, stock value by category, the top 10 items by value and what expires in the next 12 weeks.'],
      ['Stock reports', 'Under Registers, 13.01 to 13.10: valuation on a date, ageing by receipt and by expiry, slow- and non-moving stock, ABC and XYZ, item movement history, batch-wise and place-wise stock, near expiry and over-stock. Each can be filtered by date, item, place or category, printed or downloaded as CSV.'],
      ['E-mail each morning', 'Under Settings, Stock: switch on E-mail the stores report each morning and pick who gets it. They get the figures, the movements of the day before, what is short and what expires soon. Tap Todays e-mail report on the dashboard to see it.']
    ],
    ifs: [
      ['Nobody gets the e-mail', 'It goes to the people who hold the roles named in Settings (store manager and owner at first) and sign in with an e-mail address; a sign-in by mobile gets none. At most 80 e-mails go out a day.'],
      ['ABC and XYZ', 'A: the few items that make most of the usage value; C: the many that make little. X: used steadily every month; Z: used now and then. AX items need the closest watch.'],
      ['"Stock reports" is missing', 'The stock reports open only for people who may see the registers. Ask whoever looks after users (your Super admin).', ['storesDash:sd.reports']]
    ] },
];

/* ---------------- flowcharts ---------------- */
var HELP_FLOWS = [
  { id: 'overview', t: 'The whole business at a glance', icon: 'hub',
    sum: 'How the departments hand work to each other. Tap a box with an arrow to open its detailed flowchart.',
    nodes: [
      ['co', 'start', 2, 0, 'Company set up: users, settings, limits', 'company'],
      ['ms', 'step', 1, 1, 'Masters: parties, items, GST rates', 'party'],
      ['pv', 'link', 0, 2, 'Parties: onboarding and verification', 'flow:party'],
      ['st', 'link', 2, 3, 'Stores: stock, alerts, counts', 'flow:stock'],
      ['p2p', 'link', 3, 3, 'Buy: request to pay', 'flow:p2p'],
      ['grn', 'link', 2, 4, 'Receiving and quality', 'flow:grn'],
      ['ap', 'link', 0, 4, 'Approvals across all departments', 'flow:approvals'],
      ['pay', 'step', 3, 5, 'Accounts: payables', 'pay'],
      ['end', 'end', 2, 6, 'Books, GST and registers', 'registers'],
      ['set', 'link', 0, 0, 'Setting up the company', 'flow:setup'],
      ['mw', 'link', 4, 1, 'Everyday work', 'flow:mywork'],
      ['ctl', 'link', 4, 4, 'Stores control and checks', 'flow:control']
    ],
    edges: [['co', 'ms'], ['ms', 'pv'], ['ms', 'st'], ['ms', 'p2p'], ['st', 'p2p', 'shortage'], ['p2p', 'grn', 'goods'],
      ['grn', 'st', 'stock in'], ['grn', 'pay', 'bill'], ['pay', 'end'], ['set', 'co'], ['co', 'mw', '', 'dash'], ['st', 'ctl', '', 'dash']] },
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
      ['g', 'step', 2, 7, 'Make the purchase order', 'buy'],
      ['g1', 'decision', 2, 8, 'Vendor linked to every item? (if your company requires it)', 'buy'],
      ['g1b', 'step', 1, 8, 'Link the items on Vendors, or pick another vendor', 'vendors'],
      ['h', 'decision', 2, 9, 'Above your limit?', 'buy'],
      ['h2', 'step', 3, 9, 'Approval by amount (GM, Owner)', 'approve'],
      ['i', 'step', 2, 10, 'Send to vendor; follow up', 'buy'],
      ['j', 'link', 2, 11, 'Goods arrive: receiving and quality', 'flow:grn'],
      ['k', 'step', 2, 12, 'Supplier bill: three-way match', 'supplier_bill'],
      ['l', 'decision', 2, 13, 'Matches?', 'supplier_bill'],
      ['l2', 'step', 3, 13, 'On hold: bill dispute', 'disputes'],
      ['l3', 'step', 4, 13, 'Credit note, revised bill or accept', 'debit_notes'],
      ['m', 'step', 2, 14, 'Pay the vendor (TDS deducted)', 'pay'],
      ['m2', 'step', 1, 14, 'or confirm in the payment queue', 'queue'],
      ['m3', 'decision', 2, 15, 'Bank returned it?', 'pay'],
      ['m4', 'step', 3, 15, 'Mark it Returned unpaid: the bills are open again', 'pay'],
      ['n', 'end', 2, 16, 'Paid', ''],
      ['q', 'decision', 3, 4, 'Small, from a shop, needed soon?', 'quick_buy'],
      ['q1', 'step', 4, 4, 'Spot: approved, then bought', 'quick_buy'],
      ['q2', 'step', 3, 5, 'Emergency: bought now, confirmed after', 'quick_buy'],
      ['q3', 'end', 4, 5, 'Bill, store record, repaid', ''],
      ['k2', 'step', 3, 11, 'Freight and charges on goods', 'landed'],
      ['m5', 'step', 3, 14, 'Party statements and ageing', 'statements']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'Yes'], ['c', 'd', 'No'], ['c2', 'd', 'Approved'], ['c2', 'c3', 'Rejected'], ['d', 'd2', 'Yes'], ['d2', 'd3'], ['d', 'e', 'No'], ['d2', 'e', 'rest', 'dash'],
      ['e', 'f'], ['f', 'f1', 'contract'], ['f', 'f2', 'RFQ'], ['f', 'g', 'direct'], ['f1', 'g'], ['f2', 'g'],
      ['g', 'g1'], ['g1', 'h', 'Yes'], ['g1', 'g1b', 'No'], ['g1b', 'g', 'linked', 'r'], ['h', 'h2', 'Yes'], ['h', 'i', 'No'], ['h2', 'i', 'Approved'], ['h2', 'g', 'Sent back', 'r'], ['i', 'j'], ['j', 'k'], ['k', 'l'], ['l', 'm', 'Yes'], ['l', 'l2', 'No'], ['l2', 'l3'], ['l3', 'm', 'settled', 'r'],
      ['m', 'm2', '', 'dash'], ['m', 'm3'], ['m3', 'n', 'No'], ['m3', 'm4', 'Yes'], ['m4', 'm', 'pay again', 'r'],
      ['a', 'q', '', 'dash'], ['q', 'q1', 'spot'], ['q', 'q2', 'emergency'], ['q1', 'q3'], ['q2', 'q3'], ['j', 'k2', '', 'dash'], ['m', 'm5', '', 'dash']] },

  { id: 'grn', t: 'Receiving and quality', icon: 'inventory',
    sum: 'From the vehicle at the gate to the goods in stock, with inspection, rejections and lab samples.',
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
      ['e', 'f'], ['f', 'h', 'Good / acceptable'], ['f', 'g', 'Mandatory rejected'], ['g', 'g2'],
      ['h', 'i'], ['i', 'i2', 'Yes'], ['i', 'k', 'No'], ['i2', 'i3'], ['i3', 'j', 'Pass'], ['i3', 'i4', 'Fail'], ['h', 'j', 'bill']] },
  { id: 'party', t: 'Parties: onboarding and verification', icon: 'groups',
    sum: 'A new vendor, from entry to ready for business.',
    nodes: [
      ['a', 'start', 1, 0, 'New vendor', 'party'],
      ['b', 'step', 1, 1, 'Enter the party; duplicates checked', 'party'],
      ['c', 'decision', 1, 2, 'All documents?', 'party'],
      ['c2', 'step', 2, 2, 'Ask for a waiver', 'party'],
      ['c3', 'step', 2, 3, 'CEO, GM or Owner decides', 'approve'],
      ['c4', 'step', 3, 3, 'Add the document', 'party'],
      ['d', 'step', 1, 4, 'Accounts verifies (not the one who added it)', 'verify_parties'],
      ['g', 'step', 2, 6, 'Vendor review, approval, activation', 'vendors'],
      ['g3', 'step', 2, 7, 'Link the items it may supply', 'vendors'],
      ['g2', 'end', 2, 8, 'Ready to buy from', '']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'd', 'Yes'], ['c', 'c2', 'No'], ['c2', 'c3'], ['c3', 'd', 'Waived'], ['c3', 'c4', 'Refused'], ['c4', 'd', '', 'r'], ['d', 'g'], ['g', 'g3'], ['g3', 'g2']] },

  { id: 'stock', t: 'Stores: stock, alerts and counts', icon: 'warehouse',
    sum: 'How stock is watched. Alerts only inform: nothing is bought until someone asks to buy.',
    nodes: [
      ['a', 'auto', 1, 0, 'Stock moves: issue, receive, job work', 'stock'],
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
      ['j', 'step', 3, 5, 'Job work: send and take back', 'jobwork'],
      ['sr', 'step', 2, 0, 'Serial numbers registered', 'serials']
    ],
    edges: [['a', 'b'], ['b', 'b2', 'No'], ['b', 'c', 'Yes'], ['c', 'd'], ['d', 'd2', 'Yes'], ['d', 'e', 'No'], ['d2', 'e'], ['e', 'f'],
      ['g', 'g2'], ['g2', 'g3', 'Yes'], ['g2', 'g4', 'No'], ['g3', 'g4'], ['g4', 'g', 'Sent back', 'l'], ['g4', 'g5', 'Verified'], ['g5', 'g6', 'wrong later', 'dash'], ['a', 'sr', '', 'dash']] },

  { id: 'warehouse', t: 'Warehouse: places and moving stock', icon: 'shelves',
    sum: 'How goods find their place and move between places and branches.',
    nodes: [
      ['a', 'start', 1, 0, 'Set up warehouse, areas, racks and bins', 'locations'],
      ['b', 'step', 1, 1, 'Goods received into the store', 'receive'],
      ['c', 'decision', 1, 2, 'Bins inside the store?', 'locations'],
      ['c2', 'end', 0, 2, 'Goods stay in the store', ''],
      ['d', 'step', 1, 3, 'Put away into suggested bins', 'putaway'],
      ['e', 'auto', 1, 4, 'Issues take from the store and its bins', 'stock'],
      ['f', 'step', 3, 0, 'Move stock', 'transfers'],
      ['f2', 'decision', 3, 1, 'To another branch?', 'transfers'],
      ['f3', 'auto', 4, 1, 'Moved at once', 'transfers'],
      ['f4', 'step', 3, 2, 'Send with delivery challan', 'transfers'],
      ['f5', 'step', 3, 3, 'Other branch counts in', 'transfers'],
      ['f6', 'auto', 4, 3, 'Shortage written off', 'transfers'],
      ['g', 'step', 3, 4, 'Stock adjustment', 'adjustments'],
      ['g2', 'decision', 3, 5, 'Above the limit?', 'adjustments'],
      ['g3', 'step', 4, 5, 'Approved in Approvals', 'approve'],
      ['g4', 'auto', 3, 6, 'Stock and accounts posted', 'adjustments'],
      ['g5', 'step', 4, 4, 'Add stock: goods found, only added', 'add_stock'],
      ['p', 'step', 1, 5, 'Pick list: walk the bins, scan the labels', 'picks'],
      ['p2', 'step', 1, 6, 'Pack the goods for an order', 'picks'],
      ['p3', 'auto', 1, 7, 'Given or sent exactly as picked', 'picks'],
      ['cs', 'step', 2, 0, 'Client stock: storage billed by unit days', 'client_stock']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'No'], ['c', 'd', 'Yes'], ['d', 'e'], ['e', 'p', 'or', 'dash'], ['p', 'p2'], ['p2', 'p3'], ['f', 'f2'], ['f2', 'f3', 'No'], ['f2', 'f4', 'Yes'], ['f4', 'f5'], ['f5', 'f6', 'short', 'dash'],
      ['g', 'g2'], ['g5', 'g2'], ['g2', 'g3', 'Yes'], ['g2', 'g4', 'No'], ['g3', 'g4'], ['a', 'cs', '', 'dash']] },

  { id: 'batches', t: 'Batches: from receipt to recall', icon: 'batch_prediction',
    sum: 'How a batch is made, used earliest due first, watched for expiry and retest, and recalled.',
    nodes: [
      ['a', 'start', 1, 0, 'Item kept by batch', 'item'],
      ['b', 'step', 1, 1, 'Receive with batch and dates', 'receive'],
      ['c', 'decision', 1, 2, 'Quarantine new batches?', 'batches'],
      ['c2', 'step', 2, 2, 'Released after a test', 'batches'],
      ['d', 'auto', 1, 3, 'Earliest due goes out first', 'issue'],
      ['f', 'auto', 1, 4, 'Nightly: expired, retest due, expiring soon', 'batches'],
      ['g', 'step', 1, 5, 'Write off or send back', 'adjustments'],
      ['h', 'step', 3, 0, 'Bad batch found', 'batches'],
      ['h2', 'step', 3, 1, 'Recall: stock stops', 'batches'],
      ['h4', 'end', 3, 3, 'Close the recall', 'batches']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'Yes'], ['c', 'd', 'No'], ['c2', 'd'], ['d', 'f'], ['f', 'g'], ['h', 'h2'], ['h2', 'h4']] },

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
  ,{ id: 'setup', t: 'Setting up the company', icon: 'settings',
    sum: 'From switching modules on to the first day of work, then what keeps running in the background.',
    nodes: [
      ['a', 'start', 1, 0, 'DigiTrans switches on the modules bought', 'switches'],
      ['b', 'step', 1, 1, 'Company details, logo and colours', 'company'],
      ['c', 'step', 0, 2, 'Job roles you use switched on', 'job_roles'],
      ['d', 'step', 2, 2, 'Users, their roles and access', 'users'],
      ['e', 'step', 1, 3, 'Document number formats', 'numbers'],
      ['g', 'step', 2, 4, 'GST rates of the HSN/SAC codes', 'hsn'],
      ['h', 'step', 1, 5, 'Item categories', 'categories'],
      ['i', 'step', 1, 6, 'Parties, items, employees and opening dues from Excel', 'imports'],
      ['k', 'decision', 2, 7, 'More than one company or branch?', 'group_entities'],
      ['k2', 'step', 3, 7, 'Group companies and branches', 'group_entities'],
      ['l', 'end', 1, 8, 'Ready to work', ''],
      ['m1', 'auto', 0, 9, 'Every change kept in the edit log', 'edit_log'],
      ['m2', 'auto', 1, 9, 'Finished records moved to the archive', 'archive'],
      ['m3', 'step', 2, 9, 'Copy this system (DigiTrans)', 'copy_system'],
      ['m4', 'step', 3, 9, 'Reset to blank (DigiTrans)', 'reset_system'],
      ['si', 'step', 3, 2, 'First sign-in: set own PIN and password', 'signin']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['b', 'd'], ['c', 'd', 'roles', 'r'], ['d', 'e'], ['e', 'g'], ['g', 'h'], ['h', 'i'], ['i', 'k'], ['k', 'k2', 'Yes'], ['k', 'l', 'No'], ['k2', 'l'], ['l', 'm1', '', 'dash'], ['l', 'm2', '', 'dash'], ['l', 'm3', '', 'dash'], ['l', 'm4', '', 'dash'], ['d', 'si']] }
  ,{ id: 'control', t: 'Stores control and checks', icon: 'fact_check',
    sum: 'Keeping stock right: labels, storage conditions, checklists, counts and the reports that watch them.',
    nodes: [
      ['a', 'start', 1, 0, 'Goods in the warehouse', ''],
      ['b', 'step', 0, 1, 'Labels printed; scan to find', 'labels'],
      ['c', 'auto', 2, 1, 'Storage conditions checked at every placing', 'storage_check'],
      ['d', 'step', 3, 1, 'Storage readings from loggers', 'env_log'],
      ['e', 'decision', 3, 2, 'Out of range?', 'env_log'],
      ['e2', 'auto', 3, 3, 'Store manager told; batches held if set', 'env_log'],
      ['f', 'step', 0, 2, 'Checklists for any event', 'checklists'],
      ['f2', 'step', 0, 3, 'Checks filled; records kept', 'checks'],
      ['g', 'step', 1, 4, 'Stock counts: count, review, close', 'counts'],
      ['h', 'decision', 1, 5, 'Difference?', 'counts'],
      ['h2', 'step', 2, 5, 'Adjustment posted (approval above a limit)', 'adjustments'],
      ['i', 'step', 1, 6, 'Stores dashboard and stock reports', 'stores_dash'],
      ['j', 'auto', 0, 6, 'Vendor scores each month', 'scores'],
      ['k', 'end', 1, 7, 'Stock you can trust', '']
    ],
    edges: [['a', 'b'], ['a', 'c'], ['a', 'd'], ['d', 'e'], ['e', 'e2', 'Yes'], ['a', 'f'], ['f', 'f2'], ['b', 'g'], ['f2', 'g'], ['c', 'g'], ['g', 'h'], ['h', 'h2', 'Yes'], ['h', 'i', 'No'], ['h2', 'i'], ['j', 'i', '', 'dash'], ['i', 'k']] }
  ,{ id: 'mywork', t: 'Everyday work', icon: 'work',
    sum: 'What everyone does besides their department\'s screens: tasks, messages, hours, claims, documents and feedback.',
    nodes: [
      ['a', 'start', 1, 0, 'Your day', ''],
      ['e', 'step', 3, 1, 'Documents sent as PDF', 'send_docs'],
      ['r', 'step', 0, 1, 'Ask to buy', 'request'],
      ['ap', 'step', 1, 1, 'Approvals: Waiting for you', 'approve'],
      ['q', 'step', 2, 1, 'Spot or emergency buy', 'quick_buy'],
      ['nt', 'step', 4, 1, 'Notices', 'notices'],
      ['j', 'step', 3, 0, 'Your dashboard: your department at a glance', 'dashboards']
    ],
    edges: [['a', 'e'], ['a', 'r'], ['a', 'ap'], ['a', 'q'], ['a', 'nt'], ['a', 'j']] }
];

/**
 * Drop 18.1: How do I… — questions as staff would ask them, each opening a topic at a step or what-if (`step`: its English title).
 * Translations by id in HELPHOWTO_TR_HI_ / _ML_ ({q, kw}); an untranslated question shows in English (en).
 */
var HELP_HOWTO = [
  { id: 'h_not_in_list', topic: 'request', step: '"Not in the list" is missing', q: 'I need something that isn\'t in the item list', kw: 'not listed missing new item describe free text non catalogue' },
  { id: 'h_ask_buy', topic: 'request', step: 'Add what you need', q: 'How do I ask for material or a tool?', kw: 'request indent need ask buy' },
  { id: 'h_req_status', topic: 'request', step: 'Follow it', q: 'Has my request been ordered?', kw: 'status where ordered acknowledged deferred notice' },
  { id: 'h_req_cancel', topic: 'request', step: 'Follow it', q: 'I don\'t need what I asked for any more', kw: 'cancel withdraw no longer needed' },
  { id: 'h_service', topic: 'request', step: '"Confirm service done" is missing', q: 'How do I confirm a repair or service was done?', kw: 'service repair confirm done finished' },
  { id: 'h_give', topic: 'issue', step: 'Enter what you give', q: 'How do I give material to someone who asked?', kw: 'give issue store hand over' },
  { id: 'h_not_enough', topic: 'issue', step: 'The rest goes to Purchase', q: 'The store doesn\'t have enough to give', kw: 'short not enough stock rest purchase' },
  { id: 'h_low_stock', topic: 'issue', step: 'Checking reorder levels', q: 'Something is running low in the store', kw: 'low reorder level running out' },
  { id: 'h_make_po', topic: 'buy', step: 'Tick the lines', q: 'How do I make a purchase order?', kw: 'purchase order po buy order vendor' },
  { id: 'h_urgent', topic: 'quick_buy', step: 'Which one', q: 'I need to buy something urgently', kw: 'urgent emergency breakdown now' },
  { id: 'h_new_vendor', topic: 'buy', step: 'The vendor is not in the list', q: 'The vendor I want isn\'t in the list', kw: 'new vendor supplier missing add' },
  { id: 'h_quotes', topic: 'rfq', step: 'Invite vendors', q: 'How do I get quotes from several vendors?', kw: 'quotes compare rfq several vendors cheapest' },
  { id: 'h_stop_vendor', topic: 'vendors', step: 'The vendor must be stopped', q: 'How do I stop ordering from a vendor?', kw: 'stop block suspend blacklist vendor' },
  { id: 'h_receive', topic: 'receive', step: 'Pick the order', q: 'How do I receive goods that have arrived?', kw: 'receive goods arrived delivery grn' },
  { id: 'h_inspect', topic: 'inspect', step: 'Decide', q: 'A delivery is bad: how do I reject it?', kw: 'reject bad quality inspect return' },
  { id: 'h_move', topic: 'transfers', step: 'Pick the kind', q: 'How do I move stock to another store or branch?', kw: 'move transfer branch store' },
  { id: 'h_damaged', topic: 'adjustments', step: 'Say what happened', q: 'Goods are damaged or missing in the store', kw: 'damaged lost missing write off adjust' },
  { id: 'h_count', topic: 'counts', step: 'Start a count', q: 'The stock on paper is different from the shelf', kw: 'count difference physical shelf' },
  { id: 'h_expiry', topic: 'batches', step: 'A batch expired', q: 'Some goods have expired', kw: 'expired expiry batch old' },
  { id: 'h_place', topic: 'locations', step: 'Add the places inside it', q: 'How do I add a rack or a bin?', kw: 'rack bin shelf place location add' },
  { id: 'h_label', topic: 'labels', step: 'Pick what to label', q: 'How do I print labels with a QR code?', kw: 'label print qr sticker' },
  { id: 'h_reorder', topic: 'stock_alerts', step: 'Set the levels', q: 'How do I set when an item should be reordered?', kw: 'reorder level minimum set' },
  { id: 'h_pay_vendor', topic: 'pay', step: 'Pick the vendor', q: 'How do I record a payment to a vendor?', kw: 'pay vendor supplier payment' },
  { id: 'h_supp_bill', topic: 'supplier_bill', step: 'Pick the receipt', q: 'How do I enter a supplier\'s bill?', kw: 'supplier bill vendor invoice purchase bill' },
  { id: 'h_bill_hold', topic: 'supplier_bill', step: 'It shows On hold', q: 'Why is a supplier bill on hold?', kw: 'on hold mismatch rate quantity' },
  { id: 'h_goods_back', topic: 'debit_notes', step: 'Start a note', q: 'We sent goods back to a vendor', kw: 'debit note return vendor goods back' },
  { id: 'h_quick', topic: 'quick_buy', step: 'Which one', q: 'I need to buy something small from a shop now', kw: 'spot emergency shop small quick buy' },
  { id: 'h_quick_bill', topic: 'quick_buy', step: 'The bill', q: 'How do I enter the bill of what I bought at a shop?', kw: 'bill photo shop quick purchase' },
  { id: 'h_quick_repay', topic: 'quick_buy', step: 'Accounts', q: 'When am I paid back for what I bought at a shop?', kw: 'repay paid back shop quick purchase' },
  { id: 'h_dash_hide', topic: 'dashboards', step: 'Arrange', q: 'How do I hide something on my dashboard?', kw: 'dashboard hide card widget arrange remove show move order' },
  { id: 'h_forgot_pin', topic: 'signin', step: 'I forgot my PIN and password', q: 'I forgot my PIN', kw: 'forgot pin password sign in' },
  { id: 'h_pin_refused', topic: 'signin', step: 'I typed the wrong PIN', q: 'My PIN is not accepted', kw: 'wrong pin locked sign in' },
  { id: 'h_approve', topic: 'approve', step: 'Open the list', q: 'Where do I approve requests?', kw: 'approve approval request decide' },
  { id: 'h_new_party', topic: 'party', step: 'Start', q: 'How do I add a new vendor?', kw: 'new vendor supplier party add' },
  { id: 'h_new_item', topic: 'item', step: 'Start', q: 'How do I add a new item?', kw: 'new item product material add' },
  { id: 'h_gst_rate', topic: 'hsn', step: 'Set or check a rate', q: 'How do I set the GST rate of an item?', kw: 'gst rate hsn sac tax' },
  { id: 'h_import', topic: 'imports', step: 'Download the format', q: 'How do I bring masters in from Excel?', kw: 'import excel upload masters' },
  { id: 'h_new_user', topic: 'users', step: 'Add a user', q: 'How do I give someone a sign-in?', kw: 'user sign in access new login' },
  { id: 'h_reset_user', topic: 'users', step: 'Reset', q: 'Someone forgot their PIN: how do I reset it?', kw: 'reset pin forgot user' },
  { id: 'h_logo', topic: 'company', step: 'Logo and colours', q: 'How do I put our logo on documents?', kw: 'logo colours brand company' },
  { id: 'h_numbers', topic: 'numbers', step: 'Pick a document', q: 'How do I change how bill numbers look?', kw: 'number format series bill number' },
  { id: 'h_send_pdf', topic: 'send_docs', step: 'Open the document', q: 'How do I send a bill or order as a PDF?', kw: 'pdf send email whatsapp document' },
  { id: 'h_switch_co', topic: 'group_entities', step: 'Switch company', q: 'How do I work in another group company?', kw: 'switch company group other' },
  { id: 'h_bank_file', topic: 'queue', step: 'Paying many vendors at once through the bank', q: 'How do I pay many vendors at once through the bank?', kw: 'bank file bulk payment neft upload vendors' },
  { id: 'h_secondary', topic: 'rfq', step: 'What the secondary score means', q: 'What is the secondary score on quotes?', kw: 'secondary score quotes delivery payment terms vendor record compare' },
  { id: 'h_rfq_compare', topic: 'rfq', step: 'Comparing the quotes and choosing one', q: 'How do I compare the quotes for an RFQ and choose one?', kw: 'compare quotes rfq choose award weight weightage parameter score evaluation' },
  { id: 'h_pay_back', topic: 'pay', step: 'A payment came back unpaid', q: 'Our payment to a vendor came back from the bank', kw: 'payment returned bounced cheque failed transfer vendor bank' },
  { id: 'h_vendor_refund', topic: 'pay', step: 'The vendor pays money back', q: 'A vendor paid us money back', kw: 'refund vendor money back advance return' }
];

/** Drop 18.1: topics whose every conditional control is explained (checked by tests/sim/helpaudit.js); a group per drop. */
var HELP_AUDIT_DONE = ['dashboards', 'quick_buy', 'add_stock', 'client_stock', 'request', 'issue', 'buy', 'rfq', 'contracts', 'vendors',
  'gate', 'receive', 'returns', 'inspect', 'lab', 'claims', 'checks', 'checklists', 'stock', 'stock_alerts', 'locations', 'putaway', 'transfers',
  'adjustments', 'batches', 'counts', 'count', 'picks', 'labels', 'freight', 'storage_check', 'env_log', 'stores_dash', 'serials', 'supplier_bill', 'pay', 'queue', 'statements',   'landed', 'verify_parties', 'disputes', 'debit_notes', 'jobwork', 'scores',
  'start', 'signin', 'screens', 'notices', 'help', 'approve', 'send_docs', 'party', 'item', 'hsn',
  'categories', 'imports', 'registers', 'copy_system', 'reset_system', 'company', 'job_roles', 'users', 'settings', 'departments',
  'numbers', 'archive', 'switches', 'edit_log', 'group_entities'];

