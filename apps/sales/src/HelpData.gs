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
  { g: 'sales', t: 'Sales', icon: 'sell' },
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
    sum: 'DigiTrans keeps the work of every department on one shared set of records: parties, items, people and documents. Your Home screen shows only the tiles for the work you are allowed to do.',
    steps: [
      ['Sign in', 'Enter your mobile number, employee ID or email, then your 6-digit PIN or your password.'],
      ['Read the banners', 'Banners at the top of Home tell you what needs you: Waiting for you (approvals), Stock alerts and Notices. Tap a banner to go straight there.'],
      ['Open a department', 'Home shows your departments. Tap one: a department with a dashboard opens on its cards, with its tasks below them under Work in, for example Work in Sales; a department with a single task opens that task straight away. Each task tile opens one piece of work. On a wide screen the departments and their tasks are in the menu on the left: tap a department\'s name to open its page.'],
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
      ['Find: best matches first, and a typo forgiven', 'Find boxes and the item box on order, request and other line forms answer as you type. Type any words in any order; dots, commas and hyphens do not matter (abtec finds A.B. Tec), and one letter wrong, missing or swapped in a longer word is forgiven (stell finds steel). The best matches come first and the part that matched is marked. In the item box, the items you picked last come first; ↓ and ↑ move, Enter picks, Esc closes, and the scan button reads a barcode. Archived records are left out until you tick Include archived; you cannot put an archived item on a new document.']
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
    rel: ['approve'] },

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
      ['Will closing Help lose what I typed?', 'No. Help opens over your screen and closes back to it, with everything as you left it.'],
      ['Show all steps, See it in the workflow and Open this flowchart', 'In a topic, Show all steps lists every step at once instead of one by one; See it in the workflow opens the flowchart with this topic marked; in a flowchart, a box with an arrow opens its own flowchart with Open this flowchart.']
    ],
    tips: [
      'Terms explains the business words: what each means and why it exists. A topic often starts with What it means, and words in the text that are underlined open their meaning.',
      'On a computer, tap the arrows at the top of Help to fill the whole screen; it shows more side by side and stays that way until you tap them again.'
    ] },

  /* ---------------- my work ---------------- */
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
      ['What comes here?', 'Discounts above a limit, prices below the floor, credit releases, stock added above the set value, scrap of returned goods above the set value, document waivers and expired documents of parties, and commission months.'],
      ['The document was changed after I was asked', 'The change cancels the request, and a new one is raised for the changed document.'],
      ['I was away', 'A request that waits too long sends reminders and then moves to the next level.'],
      ['Approving several at once', 'When more than one request waits, each has a tick box: tick the ones you are happy with and tap Approve the ticked. They are approved one after another, each with the same checks as its own Approve button and with any comment you typed under it. If one cannot be approved, the rest stop and the reason is shown. Rejecting and sending back are still done one at a time.', ['approvals:ap.bulk', 'approvals:ap.tick']],
      ['Which request has waited longest', 'Requests waiting for you come the oldest first, each marked with how long it has waited (Since today, Waiting 1 day, Waiting 3 days). Overdue in red means its reminder time has passed: it may go up to the next person soon, so decide it first.', []],
      ['What each status means: Approval request', 'Draft: being prepared; nothing is posted or sent yet. Sent for approval: waiting for the first person who decides. Being checked: moved on to the next level. Approved: approved; it can go ahead. Turned down: turned down, with the reason. Came back: sent back to the raiser to change. Withdrawn: taken back by the person who raised it. No longer counts: the document changed after it was sent, so the request no longer counts.']
    ],
    rel: ['settings', 'order'] },

  { id: 'pos', g: 'sales', tiles: ['pos'], icon: 'point_of_sale', pages: ['pos', 'posSessions', 'posReceipt'], t: 'Counter sale', by: ['sales.pos_bill.create'],
    kw: 'pos counter shop retail sale cash upi card bill cashier drawer close',
    sum: 'Sell over the counter: scan, take the money, print the bill, and count the cash at the end.',
    steps: [
      ['Set up once', 'The manager picks the customer for sales without a name and the store the goods come from.'],
      ['Open', 'Enter the cash in the drawer and tap Open the counter.'],
      ['Sell', 'Scan or type the item, set the quantity and a discount if any, and tap Pay.'],
      ['Take the money', 'Pick cash, UPI or card. For cash the change is worked out. Tap Finish the sale and print.'],
      ['Close', 'Tap Close, count the cash and enter it. If it is short or over, say why.']
    ],
    ifs: [
      ['The customer wants a GST bill', 'Open Customer and second way of paying, and pick the customer with the GST number.'],
      ['Paid in two ways', 'Enter the second way and its amount there.'],
      ['Goods come back', 'Make a credit note from the bill, as for any bill.'],
      ['The discount is refused', 'It is above your limit. Ask the manager to make the sale.'],
      ['"Set up the counter" is missing', 'Only the manager who looks after the counter sets it up. Ask your manager.', ['*right', 'pos:x.setup']],
      ['A small receipt for the counter printer', 'After the sale tap Print the receipt: a narrow receipt for a thermal printer, with the tax, the total, the cash given and the change. The paper width (58 or 80 mm) is set by the manager in Settings › sales. Print the bill still gives the full A4 invoice.', []],
      ['A regular customer pays later', 'Under Customer and second way of paying, pick the customer, tick On credit and enter what is paid now (0 for nothing). The rest stays due on the bill by the customer\'s payment terms and is collected as any bill. Only a named customer with a credit limit, within it; not the walk-in customer. On credit shows only when the manager has switched it on in Settings › sales. At closing, credit sales are listed apart: they are not in the drawer.', ['pos:x.on_credit']],
      ['A customer steps aside before paying', 'Tap the pause button beside Pay: the sale is parked and the screen is free for the next customer. Parked sales show as chips above the items with their total and time; tap one to bring it back (a sale on screen is parked in its place). At most five are kept, on this phone or computer only, and they are dropped when the counter closes. Nothing is billed or taken from stock until the sale is finished.', []]
    ],
    tips: ['Prices are with tax. A sale takes a few seconds to save: tap Finish once.'],
    rel: ['bill', 'stock', 'credit_notes'] },

  { id: 'commission', g: 'sales', tiles: ['commission'], icon: 'percent', pages: ['commission', 'commissionRun'], t: 'Commission', by: ['sales.commission_run.create', 'sales.commission_run.approve'],
    kw: 'commission incentive sales person percent slab target payout',
    sum: 'What each salesperson earns on what was billed or collected, month by month.',
    steps: [
      ['Make a plan', 'Plans, New: the people, on what was billed or collected, and the rates from each amount.'],
      ['Work out the month', 'When the month is over, pick it and tap Work out. Credit notes are taken off.'],
      ['Check', 'Change a line with a reason if needed. Work out again keeps your changes.'],
      ['Approve and pay', 'Someone else approves it and it is booked. Accounts records the payment.']
    ],
    ifs: [
      ['I want to see mine', 'Commission shows this month so far and the months approved.'],
      ['A person changed plans', 'End the old plan on a day and start the new one the day after.'],
      ['A button is missing', 'New shows only for people who set commission plans. Work out again and Cancel show while the month is not approved, to people who work it out. Approve shows to someone else. Record the payment shows to Accounts once it is approved. Ask your manager.', ['*right', 'commissionRun:x.pay', 'commissionRun:x.again']],
      ['A different rate for some items', 'Under Rates by item or category, give an item or a category its own rate. Those lines earn that rate (an item\'s own rate wins over its category\'s); everything else goes through the rates above. A plan can have item rates only.'],
      ['What each status means: Commission of a month', 'Draft: being prepared; nothing is posted or sent yet. Approved: approved; it can go ahead. Paid: paid. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['Agents\' commission', 'An agent earns on the orders of the customers they brought. On the month, the agents\' lines are listed with their total, and Download the agents\' commission saves them (name, sales counted, commission, the part at own rates, changes, total) as a file for Accounts, who book and pay them. Approving books the staff\'s part only, and Record the payment covers the staff only.', ['commissionRun:app.cm_agents_total']]
    ],
    tips: ['A sale belongs to the person who made the order.'],
    rel: ['order', 'bill', 'collect'] },

  { id: 'leads', g: 'sales', tiles: ['leads'], icon: 'person_search', pages: ['leads', 'leadView', 'leadForm', 'custPick', 'custView'], t: 'Leads and follow-ups', by: ['sales.lead.create', 'sales.lead.view_all'],
    kw: 'crm lead enquiry prospect follow-up call visit customer history pipeline won lost',
    sum: 'Every enquiry from the first call to won or lost, and who must be called next.',
    steps: [
      ['Add a lead', 'Enter the name, a phone number or e-mail, how they came and what they want. Pick the state, as a quotation needs it. Plan the first follow-up.'],
      ['Follow up', 'Follow-ups shows what is due. Tap Done, write what happened and plan the next one.'],
      ['Move it on', 'Open the lead. Suitable means they can buy. It becomes Quoted when you send a quotation and Won when you make the order.'],
      ['Make a customer', 'When they buy, tap Make a customer: add them as new, or pick the customer they already are.'],
      ['Look at the results', 'Report shows how many came, won and lost, from where, by whom and why.']
    ],
    ifs: [
      ['The same phone is already here', 'The lead or party is shown. Open it, or tap Save anyway.', ['leadForm:action.open']],
      ['They did not buy', 'Tap Mark as lost and say why. Open again brings it back.', ['leadView:x.lost', 'leadView:x.reopen']],
      ['I cannot see a lead', 'You see your own, those you entered and those nobody has. The Sales manager sees all and gives them out.', ['leads:x.owner', 'leadView:x.give', 'leadForm:x.owner']],
      ['An old customer calls', 'Open Customer history, pick the customer and record the contact, or add a lead.'],
      ['A button is missing on a lead', 'Record a contact and Make a quotation show while the lead is open, for people allowed to follow up and to quote. Make a customer shows until the lead is a customer, and Add as a new customer needs the right to add customers; otherwise pick the customer they already are. Ask whoever looks after users (your Super admin).', ['*right', 'leadView:x.record', 'leadView:x.offer', 'leadView:x.make_customer', 'leadView:x.new_customer', 'custView:x.record', 'custView:x.new', 'custView:x.offer']],
      ['A list of leads from an exhibition or a website', 'The Sales manager brings them in from Excel: Import from Excel, Leads, download the format, fill one row a lead (name, a phone or an e-mail, how they came) and attach it. Check first: rows with a mistake, or a phone or e-mail already on a lead or party, are shown and not saved. A first follow-up date plans a call; Looked after by gives the lead to that person.', []],
      ['Is the customer buying more or less', 'The customer card shows what they bought before tax, less credit notes: a bar for each of the last 12 months, this financial year so far, and the same months of last year with the change in %. It shows for people who can see bills.', []],
      ['Giving a lead to someone else', 'Give to hands the lead to another salesperson; they are told and see it under their leads. Only people who see every lead can give one to someone else.'],
      ['What each status means: Follow-up', 'Planned: planned, not started yet. Done: finished. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Not touched lists leads with nothing planned and no contact for some days.'],
    rel: ['quotes', 'order', 'party'] },

  { id: 'quotes', g: 'sales', tiles: ['quotes'], icon: 'request_quote', pages: ['quotes', 'quoteView', 'quoteForm'], t: 'Quotations', by: ['sales.quotation.create'],
    kw: 'quotation quote estimate proposal price offer revision valid terms',
    sum: 'Give a price in writing to a lead or a customer, and turn it into an order when they accept.',
    steps: [
      ['Start', 'Tap New, or Make a quotation on a lead or customer. Pick who it is for and until when it is valid.'],
      ['Add the items', 'As on an order: quantity, discount, price or amount. GST is worked out. A note can be printed under an item.'],
      ['Ready to send', 'Tap Ready to send. A discount above your limit goes for approval first.'],
      ['Send it', 'Send by e-mail with the PDF, by WhatsApp, or print it and tap Mark as given.'],
      ['Make the order', 'When they accept, tap Make the order. The order opens with the same prices: check it and tap Send.']
    ],
    ifs: [
      ['They ask for a better price', 'Tap Make a revision. It keeps the number with R1, R2 and so on; the old one is kept.'],
      ['Its last day has passed', 'It expires by itself. Make a revision.'],
      ['It is for a lead', 'Make the lead a customer first, then Make the order.', ['quoteView:x.order']],
      ['The discount was approved already', 'The order does not ask again while the price is not lower and the quantity not smaller.'],
      ['The order is cancelled', 'The quotation is open again.'],
      ['Offering an item as an option', 'Tick Optional on a line: it is priced and printed, marked "Optional: not in the total", and the total leaves it out. When the customer accepts, Make the order asks which optional items they took; only those go on the order. At least one line must be firm.', []],
      ['Which quotations are about to run out', 'On Quotations, tap Ending soon: approved or sent quotations whose last valid day is within a week stay, the soonest first, each marked Ends today, Ends tomorrow or Ends in 3 days. Call the customer before it runs out, or make a new version with a later date.', []],
      ['What each status means: Quotation', 'Draft: being prepared; nothing is posted or sent yet. Waiting for approval: waiting for someone to approve it (in Approvals). Approved: approved; it can go ahead. Sent: sent to the customer. Ordered: an order was made from it. Lost: the customer did not buy. Expired: past its valid date. Revised: a revision (-R1, -R2) took its place. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['The days of validity and the printed terms are under Settings, Sales.'],
    rel: ['leads', 'order', 'approve'] },

  { id: 'order', g: 'sales', by: ['sales.sales_order.create'], tiles: ['order'], icon: 'add_shopping_cart', pages: ['orders', 'orderForm'], t: 'Customer orders', flow: 'o2c',
    kw: 'sales order customer price discount credit limit hold reservation mrp tax inclusive gst',
    sum: 'Record what the customer wants and at what price, then confirm it. Confirmation checks the discount, then the customer\'s credit, then reserves the stock.',
    steps: [
      ['Start an order', 'Tap Order, then New.'],
      ['Pick the customer', 'Choose the customer. For a new one, use Customer not in the list? Add it.'],
      ['Add the items', 'Pick each item and enter the quantity, or use + and −. The price comes from the customer\'s price list or the standard list.'],
      ['Set the price', 'For each line, enter a discount %, a unit price or the line amount. Tick Include taxes in the final amount when the agreed price includes GST: the tax is worked out backwards and the total stays exactly as agreed.'],
      ['Check the totals', 'Tax and the total with tax update as you go. A warning shows if a discount is beyond your limit.'],
      ['Save or send', 'Save keeps a draft. Send confirms the order.']
    ],
    ifs: [
      ['The discount is above my limit, or the price is below the floor', 'The order goes to an approver of the right level and shows Waiting for approval. If it is sent back, change it and send again.'],
      ['The customer is over the credit limit or has overdue bills', 'The order goes On credit hold and Accounts is asked to release it.'],
      ['The item is not in the list', 'An item is listed for sale only after Accounts checks its GST rate and a selling rate is set.'],
      ['The rate is refused against MRP', 'The rate plus GST may not be more than the item\'s MRP. Correct the price.'],
      ['The order must be cancelled', 'Cancel asks why; the reason is kept with the order.'],
      ['Adding a customer or an item from the order', 'Tap Customer not in the list? Add it, or Item not in the list? Add it, and fill the short form. The Selling rate box shows only for people allowed to set prices; leave it for them. Accounts checks a new item\'s GST before it can be sold.', ['orderForm:field.selling_rate']],
      ['What did this customer pay last time?', 'Once the customer is picked, each line shows Last to this customer: the price per unit before tax, after discount, of the last bill to this customer for that item, with the bill date and number. A cancelled bill does not count. It is shown to help, not applied: the price on the order still comes from the price list.', []],
      ['Sales targets', 'The sales manager taps Set the targets on Orders and enters each person\'s target for this month or the next ones; 0 takes one off, and a month that is over keeps its targets. Each person then sees My sales this month on Orders: what they billed before tax, less credit notes, against their target. A sale counts for the person who made the order.', ['orders:tg.set']],
      ['Ordering the same again', 'On an order that has been sent, Order again makes a new draft for the same customer, at today\'s prices (discounts are not carried) with the same items and quantities. Check the prices and quantities, change what you need and send it as usual: nothing is sent until you do.', ['orderForm:so.again']],
      ['Promising a day, and which orders are late', 'Fill Deliver by on the order with the day you promised the customer: it is kept on every line and shown on the order. On Orders, tap Late: only confirmed or part-delivered orders with goods still to send after that day stay, the most late first, each with how many days late. An order without a Deliver by date is never late.', []],
      ['How much credit the customer has left', 'Once you pick the customer, the order shows their credit: the limit, what they owe and have on order, and what is left (and a shared limit when they have one), with any bills overdue. When this order goes over what is left, it says so: the order will wait for Accounts to release it. Nothing shows for a cash customer.', []],
      ['Apply the schemes', 'With beats and schemes on, a saved draft order (prices before tax) can take the schemes in force: tap Apply the schemes; see Beats and schemes.', ['orderForm:dms.apply']],
      ['From quotation', 'An order made from a quotation shows From quotation: it opens the quotation, with its prices and what was agreed.'],
      ['What each status means: Customer order', 'Draft: being prepared; nothing is posted or sent yet. Waiting for approval: waiting for someone to approve it (in Approvals). Confirmed: confirmed; stock reserved. Credit hold: held for credit: waiting for a credit release. Part delivered: some sent; the rest still to go. Delivered: all sent. Billed: billed in full. Closed: closed short; nothing more will be sent. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['deliver', 'bill', 'approve', 'party'] },

  { id: 'contracts2', g: 'sales', tiles: ['contracts2'], icon: 'handshake', pages: ['contracts2', 'contractView2', 'contractForm2'], t: 'Agreements and project billing', by: ['sales.contract.create', 'sales.contract.approve'],
    kw: 'contract agreement subscription recurring amc rental renew billing milestone project hourly',
    sum: 'Agreements with customers and vendors, the bills that come again and again.',
    steps: [
      ['Make an agreement', 'Tap New agreement: what for, with whom, from and until, and attach the signed paper.'],
      ['Recurring bill', 'For a customer, pick how often to bill and enter the items and prices before tax.'],
      ['Approval', 'Someone else approves it. Then it runs.'],
      ['The bills', 'On the day, a draft order is made by itself and the person who looks after it is told: confirm, deliver and bill it as any order.'],
      ['Renew or end', 'Before the end you are reminded. Tap Renew, with higher prices if agreed, or End the agreement.']
    ],
    ifs: [
      ['It ends inside a period', 'The last bill is for the days until the end.'],
      ['The order was not made', 'The managers are told why. Put it right and tap Make the order now.'],
      ['A price above or below the list', 'The order asks for approval as any order does.'],
      ['A button is missing', 'New agreement shows only for people allowed to make agreements, and Make the order to people who may make orders. Ask your manager.', ['*right']],
      ['New contract', 'New contract starts an agreement: the customer, what is billed and how often, the start and end, the price and any yearly increase. It is approved by someone else before it bills.'],
      ['What each status means: Agreement', 'Draft: being prepared; nothing is posted or sent yet. Active: bills on its days. Ended: past its end; no more bills. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Bills a month at the top counts quarterly and yearly bills by the month.'],
    rel: ['order', 'bill'] },

  { id: 'deliver', g: 'stores', tiles: ['deliver'], icon: 'local_shipping', pages: ['deliver'], t: 'Deliver goods', flow: 'o2c',
    kw: 'dispatch delivery vehicle stock out challan partial checklist',
    sum: 'Send confirmed orders to the customer from stock.',
    steps: [
      ['Open Deliver', 'Tap Deliver. Confirmed orders waiting to go are listed.'],
      ['Check what can go', 'Each line shows the quantity due and how much is in stock.'],
      ['Enter quantities and the vehicle', 'Enter the quantity going now and the vehicle number.'],
      ['Fill in the dispatch checklist', 'If your company has a dispatch checklist, fill it in. A required one must be done before sending.'],
      ['Send', 'Tap Send. The stock goes out and the delivery waits to be billed.']
    ],
    ifs: [
      ['Not enough stock', 'Send what is there. The rest stays due on the order; tell Purchase if more is needed.'],
      ['An order is missing from the list', 'Orders appear only once they are confirmed: approved where needed and cleared for credit.'],
      ['Did the goods reach the customer?', 'Deliveries sent are listed under Sent, to confirm delivered. When the goods reach the customer, tap Delivered, enter who received them and the day, and attach a photo of the challan they signed. The delivery is then shown as delivered for a week here, and the photo can be opened again by sales. A delivery cannot be confirmed before the day it was sent, or twice.', []],
      ['Telling the customer the goods are on the way', 'Beside each delivery under Sent, to confirm delivered, the chat button opens WhatsApp with a message to the customer: the challan number, the order and the vehicle. It shows when the customer has a mobile number. Check it and send it from WhatsApp.', []],
      ['What each status means: Delivery', 'Picked: picked; not sent yet. Sent: sent; to be confirmed delivered. Delivered: received by the customer. Came back: came back.']
    ],
    rel: ['order', 'bill', 'stock'] },

  { id: 'bill', g: 'sales', by: ['sales.invoice.create', 'sales.invoice.direct'], tiles: ['bill'], icon: 'receipt_long', pages: ['bills', 'billView', 'directBill'], t: 'Bills (tax invoices)', flow: 'o2c',
    kw: 'invoice tax invoice gst cgst sgst igst export lut place of supply print round off due',
    sum: 'Make the tax invoice for goods delivered. GST is worked out by the place of supply.',
    steps: [
      ['Open Bill', 'Tap Bill. Deliveries not yet billed are listed.'],
      ['Make the bill', 'Tap a delivery and confirm Make the bill now? The bill gets its number and its GST (CGST and SGST within the state, IGST outside it), rounded to the rupee.'],
      ['Print it', 'Open the bill and tap Print for the tax invoice, with the amount in words.'],
      ['Note the due date', 'The due date follows the customer\'s payment terms. It appears under Collect.']
    ],
    ifs: [
      ['The customer is abroad', 'The place of supply is 96 (foreign country). IGST is charged, or none if the company exports under LUT (set on the Company page).'],
      ['The bill is wrong', 'A bill is not changed once made. Raise a credit note for the difference, or a sales return.'],
      ['A QR code to pay by UPI', 'When the bank account printed on bills has a UPI id (Company › Bank and cash accounts), a bill with money still due shows Scan to pay by UPI: a QR code for what is due, to that UPI id, with the bill number in the note. The customer scans it with any UPI app. The QR is on the bill screen and its print; it goes once the bill is paid. The payment is still recorded under Collect.', []],
      ['Reminding a customer to pay', 'A bill with money still due shows Remind on WhatsApp when the customer has a mobile number. It opens WhatsApp with a message naming the bill, its date, what is due and by when, and the UPI link to pay when the bill has one. Check it and send it from WhatsApp.', []],
      ['Which bills are overdue', 'On Bills, tap Overdue: only bills with something still due after their due date stay, the most late first, each with how many days late it is and the total due at the top. Open a bill to remind the customer on WhatsApp or to see what was paid.', []],
      ['A bill without an order', 'When the company keeps no stock in DigiTrans (Accounts only), Bills shows New bill without an order. Pick the customer and the date, add the items with their quantity and price (or a discount, or the agreed amount), a description if needed, and tap Make the bill. GST, the bill number, the due date and the books follow as for any bill, and it is in GSTR-1; no stock moves. The customer\'s credit limit and the MRP are checked first: a bill over them is refused with the reason. While the company keeps stock, sales are billed from their orders and this button is not there. The Accounts Manager and the Accountant see it only while purchase is not available to the company (the Purchase desk is off, or purchase is switched off); people who make bills from orders see it whenever no stock is kept.'],
      ['What each status means: Bill', 'Draft: being prepared; nothing is posted or sent yet. Issued: given to the customer and posted. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['collect', 'credit_notes'] },

  { id: 'collect', g: 'accounts', tiles: ['collect'], icon: 'payments', pages: ['collect', 'voucher'], t: 'Collect payments', flow: 'o2c',
    kw: 'receipt payment received customer cash cheque bank upi advance 269st on account allocation receipt voucher',
    sum: 'Record money received from customers and set it against their bills.',
    steps: [
      ['Open Collect', 'Tap Collect and choose the customer. Their open bills and due dates are shown.'],
      ['Enter the amount', 'Enter the amount, how it was paid (Paid by), the account it went into and, for anything but cash, the reference number.'],
      ['Tick the bills it pays', 'Tick the bills. Without ticks the money settles the oldest dues first; anything extra stays on the customer\'s account.'],
      ['Save', 'Tap Save. The customer\'s balance changes at once.']
    ],
    ifs: [
      ['Cash above the limit', 'Cash from one customer is limited to ₹1,99,999 a day (Income-tax section 269ST). Take the rest by bank.'],
      ['An advance before the bill', 'Tick Advance before the bill. For a service, give the GST rate and a receipt voucher is made. Advances for goods carry no GST.', ['collect:field.advance_gst']],
      ['The cheque came back unpaid', 'Record it under Cheques returned.'],
      ['The advance is to be paid back', 'Use Refunds.'],
      ['How much came in today', 'Once something has been received today, Collect shows Received today with the total; open it to see it by way paid (cash, UPI, bank transfer, cheque), what you took yourself and how many receipts. A bounced cheque does not count. Count the cash in the drawer against the cash line at the end of the day.', []],
      ['What each status means: Receipt', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered and set against bills. Returned unpaid: the cheque or transfer came back; the bills are open again.'],
      ['Settings that change this', 'Settings › receivables › "Day for the overdue-customers reminder (0 Sunday … 6 Saturday)": on that day each week, the Accounts manager and the Sales manager are told which customers have bills overdue. Settings › general › "Send morning reminders (overdue customers)" switches the reminder off.']
    ],
    rel: ['bill', 'bounces', 'refunds'] },

  { id: 'bounces', g: 'accounts', tiles: ['bounces'], icon: 'money_off', pages: ['bounces'], t: 'Cheques returned', flow: 'o2c',
    kw: 'cheque bounce returned unpaid dishonour bank charges demand notice credit hold',
    sum: 'Record a customer\'s cheque that the bank returned unpaid. The bills it paid open again.',
    steps: [
      ['Open Cheques returned', 'Cheques received are listed. Pick the one that came back.'],
      ['Enter what the bank says', 'Enter the date and the reason on the bank\'s return memo.'],
      ['Enter the charges', 'Enter the bank\'s charges, and tick Charge the customer if the customer is to bear them.'],
      ['Save', 'The receipt is reversed, the bills it paid are open again, and the date for the demand notice (30 days) is set.']
    ],
    ifs: [
      ['The same customer\'s cheques keep coming back', 'After the number of returns your company has set, the customer goes on credit hold. New orders then need a credit release.'],
      ['The customer pays again', 'Record the new payment under Collect.'],
      ['"Returned unpaid" is missing', 'Only people allowed to record bounced cheques see it, usually Accounts. Tell them what the bank says.', ['bounces:action.bounce']]
    ],
    rel: ['collect'] },

  { id: 'refunds', g: 'accounts', tiles: ['refunds'], icon: 'currency_exchange', pages: ['refunds', 'refundView'], t: 'Refunds of advances', flow: 'o2c',
    kw: 'refund advance pay back customer refund voucher gst',
    sum: 'Pay back money a customer paid in advance that will not be used against bills.',
    steps: [
      ['Open Refunds', 'Advances not yet set against bills are listed.'],
      ['Pick the advance', 'Choose the advance and enter the amount paid back.'],
      ['Enter the payment', 'How it was paid, from which account, the reference, and why.'],
      ['Save and print', 'Save, then print the refund voucher. GST paid on a service advance is taken back for the amount refunded.']
    ],
    ifs: [

    ],
    rel: ['collect'] },

  { id: 'credit_notes', g: 'sales', by: ['sales.credit_note.create', 'sales.credit_note.post', 'sales.credit_note.receive'], tiles: ['credit_notes'], icon: 'receipt_long', pages: ['creditNotes', 'creditForm', 'creditView'], t: 'Credit notes and sales returns', flow: 'o2c',
    kw: 'credit note sales return goods back rate difference discount count in gst reduce 30 november',
    sum: 'Reduce what a customer owes: goods sent back, a rate difference or a discount after the bill.',
    steps: [
      ['Start a note', 'Tap Credit notes and returns, then New. Pick the customer and the bill.'],
      ['Give the reason', 'Goods returned, a rate difference or a discount.'],
      ['Enter the lines', 'The quantity coming back, or Less per unit for a price cut.'],
      ['Decide on GST', 'Tick Reduce output GST when the customer reverses their input tax.'],
      ['Store counts the goods in', 'Returned goods are counted in by the store when they arrive, and held in quarantine until someone decides what to do with them.'],
      ['Post', 'Someone other than the person who raised it posts the note. The customer\'s balance goes down.']
    ],
    ifs: [
      ['It says the GST time limit has passed', 'GST can be reduced only until 30 November after the end of the bill\'s financial year. After that, the note reduces the value only.', ['creditForm:msg.reduce_gst']],
      ['A button is missing', 'New shows to people who take orders, make bills or collect payments. Post shows on a draft to someone other than the person who raised it, once returned goods are counted in, for people allowed to post credit notes (usually Accounts). Cancel shows on a draft until its goods are in quarantine. Ask your manager.', ['*right', 'creditNotes:action.new', 'creditView:action.post', 'creditView:action.cancel']],
      ['What each status means: Credit note', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['dispose', 'bill'] },

  /* ---------------- purchase ---------------- */
  { id: 'stock', g: 'stores', tiles: ['stock'], icon: 'warehouse', pages: ['stock', 'stockAlerts'], t: 'Stock', flow: 'o2c',
    kw: 'stock balance on hand store quantity value',
    sum: 'See how much of each item is in each store.',
    steps: [
      ['Open Stock', 'Tap Stock. Each line shows an item in one store: the quantity available, anything reserved for orders and, if you may see it, the value.'],
      ['Search', 'Type part of the item name or code to narrow the list.'],
      ['Spot low stock', 'Items at or below their reorder level carry a warning sign and a reorder label.']
    ],
    ifs: [
      ['Stock never goes below zero', 'The system refuses to issue or deliver more than is in stock.'],
      ['Finding an item by its label', 'Tap Scan on the Stock list and photograph the item\'s bar code: the code goes in the search and the item\'s stock is listed. A hand-held scanner types the code for you.', []],
      ['Taking the list to Excel', 'Download for Excel (CSV) saves the stock, place by place, you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.', []],
      ['Which items need buying again', 'On Stock, tap To reorder: only items whose stock in every place together has fallen to their reorder level stay, each marked Reorder: 15 of 20 (what there is, and the level). An item kept in two stores is low only when both together are low. This app sets no reorder levels: the item form and the Excel template have none, so on its own To reorder lists nothing and Stock alerts on Home (Critical: buy now) stays empty. Tell Purchase what is needed when stock runs low.', ['stockAlerts:alert.critical']]
    ],
    rel: [] },

  { id: 'add_stock', g: 'stores', tiles: ['add_stock'], icon: 'add_box', pages: ['addStock'], t: 'Add stock', flow: 'setup',
    by: ['purchase.inventory_adjustment.create'],
    kw: 'add stock found goods not in books on hand count add box opening increase',
    sum: 'Add goods that are here but not in the books. It only ever adds stock; stock is taken out in the Purchase & Stores app.',
    steps: [
      ['Pick the item and the place', 'Choose the item and where it is kept. Only stocked items are listed.'],
      ['Say how many and the cost', 'Enter the quantity and the cost of one, or leave the cost blank to use the average.'],
      ['Say why and what happened', 'Pick Found or Other and write what happened.'],
      ['Add this stock', 'Tap Add this stock. Within the company limit it posts at once, with the gain in the accounts; above it, it waits in Approvals.']
    ],
    ifs: [
      ['Take stock out instead', 'This screen cannot take stock out. Damaged, lost or expired goods are written off by the store in the Purchase & Stores app.'],
      ['Waiting for approval', 'Above the limit the stock does not move until someone with the right to approve adjustments decides in Approvals; never the person who asked.'],
      ['What each status means: Stock adjustment', 'Waiting: above the limit: waiting in Approvals. Posted: stock and books changed. Turned down: turned down, with the reason. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['stock', 'approve'] },

  { id: 'dispose', g: 'stores', tiles: ['dispose'], icon: 'recycling', pages: ['dispose'], t: 'Returned goods: what to do with them', flow: 'o2c',
    kw: 'returned goods quarantine restock rework scrap seconds return to vendor dispose',
    sum: 'Goods returned by customers wait in quarantine until someone decides what happens to them.',
    steps: [
      ['Open Returned goods', 'Goods held in quarantine are listed with how long they have waited.'],
      ['Check them', 'Fill in the check and add a photo or reference if needed.'],
      ['Decide', 'Restock, rework, sell as seconds at a lower value, or scrap. Split the quantity if parts go different ways.']
    ],
    ifs: [
      ['Scrap above the set value', 'Scrap above the amount set by the company needs approval by a second person.'],
      ['A button is missing', 'Decide shows only to people allowed to decide what happens to returned goods. Approve, for scrap above the set value, shows to a second person, never the one who decided. Ask your store manager.', ['*right', 'dispose:action.approve']],
      ['What each status means: Decision on returned goods', 'Done: carried out. Waiting for approval: scrap above the limit: waiting for a second person. Turned down: turned down, with the reason.'],
      ['Settings that change this', 'Settings › returns › "Goods customers send back: straight to the store, always to quarantine, or the authorised person chooses": decides whether counted-in returns go back to stock at once or wait in quarantine for a decision here. "Scrapping returned goods above this value needs a second person (₹)": scrap above it waits for someone else to approve.']
    ],
    rel: ['credit_notes'] },

  { id: 'checks', g: 'quality', tiles: ['checks'], icon: 'playlist_add_check', pages: ['checks', 'checkView'], t: 'Checks', flow: 'mywork',
    kw: 'check record checklist dispatch audit',
    sum: 'Carry out a checklist on any recent document or event and keep the record.',
    steps: [
      ['Start a check', 'Tap Checks, then Start a check, and pick what you are checking.'],
      ['Answer each point', 'Fill in each point, with a remark or photo where needed.'],
      ['Save', 'The check record is kept and can be printed.']
    ],
    ifs: [['No checklist for it yet', 'Write one under Checklists first.']],
    rel: ['checklists'] },

  { id: 'checklists', g: 'quality', tiles: ['checklists'], icon: 'rule', pages: ['checklistsAll', 'checklistEdit'], t: 'Checklists', flow: 'setup',
    kw: 'checklist parameter range evidence version lab mandatory optional good acceptable rejected grade',
    sum: 'Write the points to check for an item, category, party or event.',
    steps: [
      ['Start', 'Tap Checklists, then New, and choose what it applies to and when.'],
      ['Add the points', 'For each point: what is checked, how, the answer (a number, pass/fail or good / acceptable / rejected), whether it is mandatory or optional, and whether a photo or document is needed. For a number give the minimum and maximum, and where it is good inside them.'],
      ['Save', 'Save it. To change one in use, save it as a new version from a date.']
    ],
    ifs: [
      ['How a number is graded', 'Outside the minimum and maximum it is rejected. Inside the good band it is good; between the limits and the good band it is acceptable. Leave Good from and Good up to blank when anything within the limits is good.'],
      ['Many points for one item', 'Add them all to the same checklist (or give them the same checklist name in the Excel file). They are answered together when the check is done; a rejected mandatory point fails the check.'],
      ['Setting it up from Excel', 'Each row is one point; the settings (when it is used, applies to, must be filled, applies from) come from the first row of the checklist, and later rows may leave them blank. A different value on a later row is refused. Applies from starts the new version on that day. Target and sample size are optional; a lab checklist is for an item or a category and takes numbers, pass / fail or grades.'],
      ['A button is missing', 'Import from Excel shows only to people who bring masters in from Excel. Ask whoever looks after users (your Super admin), or send them the file.', ['checklistsAll:action.imports']],
      ['Retire', 'Retire stops a checklist that is no longer needed: it is not asked again, and checks already filled stay as they were.']
    ],
    rel: ['checks'] },

  /* ---------------- accounts ---------------- */
  { id: 'statements', g: 'accounts', tiles: ['statements'], icon: 'contact_page', pages: ['statements'], t: 'Statements and ageing', by: ['fin.open_item.view'],
    kw: 'statement of account customer vendor ageing overdue due days msme 45 days email whatsapp',
    sum: 'A party\'s statement of account, and how long money owed has been due.',
    steps: [
      ['Statement', 'Tap Statements and ageing, then Statement. Pick the party (to receive or to pay) and the dates, and tap Show.'],
      ['Read it', 'The opening balance, each bill, receipt, payment and note with the balance after it, the closing balance and the bills still unpaid.'],
      ['Send it', 'Print it, send it by e-mail to the party\'s main address, or open WhatsApp with the balance written in.'],
      ['Ageing', 'Tap Ageing, pick To receive or To pay and the date, and tap Show. Each party\'s unpaid amount is split by days past the due date; money paid in advance shows as On account.']
    ],
    ifs: [
      ['The party has no e-mail', 'Add one on the party\'s card, or send the statement by WhatsApp or on paper.', ['statements:x.email']],
      ['What each status means: Bill or receipt still open', 'Open: nothing set against it yet. Part paid: partly paid or used. Paid: paid or used in full. Written off: the rest written off.']
    ],
    rel: ['collect', 'party'] },

  { id: 'send_docs', g: 'mywork', tiles: ['send_docs'], icon: 'forward_to_inbox', pages: ['sendDocs'], t: 'Send documents as PDF', by: ['wf.outgoing_document.create'],
    kw: 'pdf send email e-mail share whatsapp print invoice bill order quotation challan receipt statement credit note proforma letterhead',
    sum: 'Every document for a customer as a PDF on the company letterhead: download it, share it, or e-mail it from DigiTrans.',
    steps: [
      ['Open the document', 'On a bill, order, quotation, note, challan or receipt, tap PDF and send. Or open Send documents and pick it from the list.'],
      ['Look at it', 'Tap Download, or Open to print. On a phone, Share sends the file to WhatsApp or any app.'],
      ['E-mail it', 'The party\'s main e-mail is ticked. Tick others or type more, add a message if you like, and tap Send. A copy is kept in Drive.'],
      ['Given another way', 'If you gave it by WhatsApp, by hand or by post, tap that button so it is recorded.'],
      ['See what went out', 'Sent before lists when, how, to whom and by whom.']
    ],
    ifs: [
      ['It says Not final', 'A draft, an order not yet approved or a cancelled document can be downloaded, marked Not final, but not sent.'],
      ['There is no e-mail address', 'Type one, or add it to the party under Parties so it is offered next time.'],
      ['An order confirmation or a proforma?', 'On a customer order, pick Order confirmation or Proforma invoice at the top of the pop-up.'],
      ['Settings that change this', 'Settings › documents › "Tax invoice PDF: original only, or original, duplicate and triplicate": with three copies, the PDF of a bill has one page for each, marked Original for recipient, Duplicate for transporter and Triplicate for supplier.']
    ],
    tips: ['A quotation e-mailed here counts as sent.', 'Footer, bank details, invoice copies and standard terms are under Settings, Documents.'],
    rel: ['bill', 'quotes'] },

  { id: 'members', g: 'sales', tiles: ['members'], icon: 'loyalty', pages: ['members', 'memberView'], t: 'Members and points', by: ['ops.member.create', 'ops.points_ledger.create'],
    kw: 'membership loyalty points reward card member discount plan gold silver redeem earn lapse club',
    sum: 'Membership plans with a fee, a discount and points; points earned on bills and used as a discount on a later order.',
    steps: [
      ['Set up a plan', 'Under Plans, tap Add a plan: the fee (0 if free), how many days it lasts, the discount on orders, points for each ₹100 billed, what a point is worth and how long points last.'],
      ['Make a member', 'Tap Make a member: the customer, the plan and the start. A fee is billed as a draft order.'],
      ['Earn points', 'Every bill issued to the member while the membership lasts earns points, once. They come in each night, or at once with Bring points up to date.'],
      ['Use them', 'On the member, tap Use on an order, pick a draft order and the points: each line loses the plan\'s discount and the points\' value. Then confirm and bill the order as usual.']
    ],
    ifs: [
      ['Points lapsed', 'Points last the plan\'s days from the bill they were earned on; the oldest are used first, and what is left of an earning lapses when its days run out.'],
      ['Use on an order is missing', 'It shows while the membership is active and the member has a draft order (prices before tax) that has not used points yet.', ['memberView:loy.apply', '*right']],
      ['The order asks for approval', 'The member discount counts like any discount: above your limit the order goes for approval when confirmed.'],
      ['Make a member is missing', 'It shows to sales and the counter once there is an active plan.', ['members:loy.join']],
      ['What each status means: Member', 'Active: earning and using points. Expired: its last day has passed. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['A membership past its last day ends by itself; make them a member again to start a new year.'],
    rel: ['order', 'pos'] },

  { id: 'beats', g: 'sales', tiles: ['beats'], icon: 'route', pages: ['beats'], t: 'Beats and schemes', by: ['ops.beat_visit.create', 'mdm.scheme.create'],
    kw: 'beat route salesman distributor retailer visit check in scheme free goods buy get free percent off trade promotion',
    sum: 'The customers each salesperson visits on each day, check-in at every one, and schemes put on orders.',
    steps: [
      ['Make the beats', 'Under Beats, tap Add a beat: a name, the salesperson, the weekday and the customers in the order they are visited.'],
      ['Visit the beat', 'Today lists your beat. Take any order under Orders first, then tap Check in at the customer and say what came of it: an order taken (it is linked), no order, or shop closed. The phone\'s place is kept when it allows.'],
      ['Set up schemes', 'Under Schemes, tap Add a scheme: buy so many and get some free, or a % off from a quantity, for one item and dates.'],
      ['Put them on an order', 'Open a saved draft order and tap Apply the schemes: each line takes its best scheme; free pieces go on the line at no charge.']
    ],
    ifs: [
      ['Apply the schemes is missing', 'It shows on a saved draft order with prices before tax that has no schemes yet.', ['*right']],
      ['The order then asks for approval', 'A scheme counts as a discount; above your limit the order goes for approval when confirmed, as any discount.'],
      ['Check in as ordered is refused', 'Make the order for that customer today first; it is linked to the visit.'],
      ['Beats tab is missing', 'Beats are made by sales managers and the GM; salespeople see only today\'s beat and the schemes.']
    ],
    tips: ['Put the customers in walking order: Today lists them as numbered.'],
    rel: ['order', 'leads'] },

  { id: 'franchise', g: 'sales', tiles: ['franchise'], icon: 'storefront', pages: ['franchise', 'franchiseView'], t: 'Franchisees', by: ['ops.franchise.create', 'ops.franchise_report.create'],
    kw: 'franchise franchisee royalty fee territory outlet brand monthly sales report agreement',
    sum: 'Franchisees with their agreement, the sales they report each month and the royalty billed on it.',
    steps: [
      ['Add a franchisee', 'Tap Add a franchisee: the customer, the territory, the royalty % of their sales and any fixed monthly fee, from when, and the service the royalty is billed as.'],
      ['Enter the month\'s sales', 'Open the franchisee once a month is over and tap Enter a month\'s sales: the month and their sales before GST. The royalty and fee are worked out.'],
      ['Bill it', 'Tap Make the order beside the month: a draft order to the franchisee, to confirm and bill as usual.']
    ],
    ifs: [
      ['The sales figure was wrong', 'Enter the month again before it is billed: the figure is replaced. A billed month stays as billed.', ['franchiseView:frn.bill']],
      ['Goods we supply to them', 'Sell them as to any customer under Orders; only the royalty is billed here.'],
      ['A button is missing', 'Agreements are kept by sales managers and the GM; months are entered and billed by them and Accounts.', ['*right', 'franchiseView:frn.report', 'franchise:frn.new', 'franchiseView:frn.edit', 'franchiseView:field.status']],
      ['Change the agreement', 'Change the agreement changes the royalty %, the fixed fee or the dates; months already billed stay as they were.']
    ],
    tips: ['Ask franchisees for their month\'s sales in the first week, so the royalty is billed on time.'],
    rel: ['order'] },

  { id: 'online', g: 'sales', tiles: ['online'], icon: 'shopping_cart_checkout', pages: ['online'], t: 'Online orders', by: ['ops.online_order.create', 'ops.online_order.edit'],
    kw: 'online store ecommerce shopify woocommerce website csv courier awb waybill shipped delivered returned cod cash on delivery remittance',
    sum: 'Orders from an online store brought in from its file, shipped with a courier, and the courier\'s cash on delivery matched.',
    steps: [
      ['Bring in the orders', 'Tap Bring in orders: the store\'s name, the customer its buyers are billed to, and the orders file (CSV). Each order number becomes a draft sales order with GST included; one brought in before is skipped.'],
      ['Ship them', 'Under To ship, tap Shipped with the courier and the waybill number; deliver and bill the order as usual.'],
      ['Follow them', 'Under On the way, tap Delivered, or Came back with a reason.'],
      ['Cash on delivery', 'Under Cash on delivery, tick the orders the courier has paid for and tap The courier paid these: one receipt, set off against the bills.']
    ],
    ifs: [
      ['An order was left out', 'The message names it and why: an item not found (match the item\'s code, barcode or name), or a quantity or price missing.'],
      ['Which columns the file needs', 'order, date, buyer, phone, address, item (code or name), qty, price with GST and pay (prepaid or COD); Shopify\'s own column names are read too.'],
      ['A button is missing', 'Bringing in and shipping show to sales and the store; recording the courier\'s money to people who take receipts.', ['*right', 'online:ecm.import', 'online:ecm.ship', 'online:ecm.remit', 'online:ecm.delivered']],
      ['Cancel the order', 'An online order not yet shipped can be dropped with Cancel the order; a reason is asked.'],
      ['What each status means: Online order', 'Ordered: to ship. On the way: with the courier. Delivered: with the buyer; cash on delivery to come from the courier. Came back: came back from the buyer. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Make one customer for each store\'s buyers, so the courier\'s money is set off on that account.'],
    rel: ['order', 'deliver', 'collect'] },

  { id: 'properties', g: 'sales', tiles: ['properties'], icon: 'apartment', pages: ['properties'], t: 'Properties and rent', by: ['ops.lease.create', 'ops.listing.create'],
    kw: 'property real estate flat house shop office land lease rent tenant deposit increase listing sale brokerage maintenance repair',
    sum: 'Properties, ours or an owner\'s; leases billed each month; listings and the brokerage on a deal; repairs.',
    steps: [
      ['Add the properties', 'Under Properties, tap Add a property: its name, kind, area and the owner when it is not ours.'],
      ['Let a property', 'Under Leases, tap Let a property: the tenant, from and until, the rent a month, the yearly increase, the deposit, the day it is billed and the service it is billed as.'],
      ['Rent each month', 'Each night the rent due by that day is made into a draft order, each month once; Bill the rent due does it at once. The rent rises by the increase at each full year from the start.'],
      ['Listings and deals', 'Under Listings, tap List a property for sale or rent; when it is taken, tap Deal done with who took it, the value and our brokerage, which is billed as a draft order.'],
      ['Repairs', 'Tap the spanner on a property to note something to repair; tap Done with what it cost.']
    ],
    ifs: [
      ['The first month', 'It is billed from the day the lease starts, then every month on its day.'],
      ['A property is let already', 'One active lease a property: end the old lease first.'],
      ['A button is missing', 'Properties and leases are kept by sales managers and the GM; listings and repairs by sales too; rent is billed by them and Accounts.', ['*right', 'properties:prp.new_lease', 'properties:prp.bill', 'properties:prp.deal', 'properties:prp.new_listing', 'properties:prp.fixed', 'properties:prp.new', 'properties:prp.fix']],
      ['What each status means: Property listing', 'Open: looking for a buyer or tenant. Deal done: a deal was made; brokerage billed. Withdrawn: the owner took it off the market.'],
      ['What each status means: Property', 'Active: let or listed. Sold: sold. Inactive: no longer in use; kept for the records.']
    ],
    tips: ['Take the deposit under Collect as an advance from the tenant.'],
    rel: ['order', 'collect'] },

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

  { id: 'verify_parties', g: 'accounts', tiles: ['verify_parties'], icon: 'how_to_reg', pages: ['verifyParties'], t: 'Verify', flow: 'party',
    kw: 'verify check party customer vendor documents gst pan cheque waiver retrieve item tax hsn rate bank declaration',
    sum: 'Everything waiting for you to check, under a heading for each kind: parties, item tax rates and GST rates of HSN/SAC codes. You see only the headings you may check; every check is recorded against you.',
    steps: [
      ['Open the list', 'Tap Verify. Under Parties, the parties waiting are listed with who added them and any missing documents; the other headings list items and codes waiting, each with Open and its Tax checked button.'],
      ['Check the documents', 'Open each document with Retrieve and compare it with the details. Under each, The file shows what was read from it; tick each check: the name, the right document, the number, the GST portal, the bank details. What the file showed already is ticked: still look.'],
      ['Verify', 'Tap Verify once every check is ticked. The party is then ready for business.']
    ],
    ifs: [
      ['A document is missing', 'The party cannot be verified until it is added, or a waiver is approved by top management.'],
      ['I added or changed this party', 'Someone else must verify it. That covers a party you added, and one whose name, legal form, GST number, PAN, address, bank account or documents you changed since it was last verified; changing only a phone or e-mail does not count. The other people who verify are told. If you changed it, you can still tap Send back.'],
      ['Something does not match', 'Tap Send back and say what needs correcting. The person who added the party is told, and while it is sent back they can correct everything on it, even if their role cannot otherwise change a party. If they have left, those who keep the parties are told instead. Once it is corrected and saved, or the right document is uploaded, it comes back to you.'],
      ['"Retrieve" is missing', 'Opening a party\'s file needs the right to see party documents. Ask whoever looks after users (your Super admin).', ['verifyParties:action.retrieve']],
      ['Tax checked', 'Under Item tax rates and GST rates, Tax checked marks an item\'s or a code\'s GST as checked by Accounts; until then it cannot be used on orders. Whoever added the item, or changed its HSN/SAC code or GST rate, cannot check it: someone else does.'],
      ['Checking the GST number on the portal', 'Beside Checked on the GST portal, Look it up on the GST portal (GSTIN copied) opens the portal\'s search with the GST number copied: paste it, type the captcha, and tick only when the registration shows Active. The portal asks for a captcha, so DigiTrans cannot look it up by itself.']
    ],
    rel: ['party'] },

  /* ---------------- masters ---------------- */
  { id: 'party', g: 'masters', tiles: ['party'], icon: 'groups', pages: ['parties', 'partyForm', 'creditGroups', 'kinds'], t: 'Parties (customers and vendors)', flow: 'party',
    kw: 'party trade name legal name customer vendor gst pan address phone email contact credit limit payment days tds msme documents waiver duplicate',
    sum: 'One record for every business you deal with. A party can be a customer, an agent who brings customers, or both.',
    steps: [
      ['Start', 'Tap Parties, then New. Say whether it is a customer, an agent or both.'],
      ['Enter the details', 'Trade name (as they are known) and legal name (as on their GST or PAN; printed on documents), legal form, GST registration and number, PAN and their business.'],
      ['Address and contacts', 'Choose the country first: it sets the dialling code and address format. Add the party\'s own phones and emails. Under Contact people, add each person you deal with there: name, designation, what they deal with (sales, purchase, accounts, dispatch) and their mobile and email; star the main one. Documents sent by e-mail go first to the person who deals with them.'],
      ['Attach the documents', 'GST certificate (or no-GST declaration), PAN card and, for vendors, a cancelled cheque. PDF or photo, up to 5 MB each.'],
      ['Save', 'The GST number is checked: a party with the same GST number is a duplicate. Then Accounts verifies it.']
    ],
    ifs: [
      ['The party has no PAN or another document', 'Tap No document? Ask for a waiver and say why. The CEO, GM or owner decides in Approvals.', ['partyForm:msg.docs_missing']],
      ['A party with the same details exists', 'The same GST number means the same party: use that one. A party that shares only its PAN, phone or e-mail with another but has a GST number of its own is saved as a separate party: one business registered in several states (each registration its own vendor, so an order goes to the right one) or a proprietor with several businesses. For a company, LLP, partnership or the like you are warned, so check it is not the same one; a proprietor is not warned. Without a GST number on either party, a shared PAN, phone or e-mail is still a duplicate: use that one, unless it really is a separate business.'],
      ['Credit limit and payment days', 'These are set by Accounts.', ['partyForm:pt.add']],
      ['Group companies or branches should share one limit', 'Accounts makes one under Parties › Shared credit limits and adds the customers. Each order is checked against what all of them owe and have on order together, and against the customer’s own limit when it has one.', ['parties:cg.title', 'partyForm:field.credit_group', 'creditGroups:cg.new', 'creditGroups:field.credit_limit']],
      ['I can change only the phones and emails', 'Your access allows saving contacts only.'],
      ['A document has expired', 'Mark a document that runs out with This document expires and its Valid until date. The party is e-mailed before and on that date. Once it has expired, new orders and quotations with them are stopped or only warned, as Settings says; what is already agreed carries on. Upload the renewed document to start again, or tap Ask to carry on: a manager allowed by Settings decides in Approvals.', ['partyForm:dx.expires_on', 'partyForm:dx.ask']],
      ['Bank account, and the checks at entry', 'Add the party\'s bank account under Bank accounts, typing the number twice. The GST number, the PAN against the legal form, and the numbers on the GST certificate, PAN card and cheque are checked as you save. Files are read to see that they show the same; a difference is a warning. If Accounts sends the party back, the reason shows at the top: correct it and save.', ['partyForm:pv.account_again']],
      ['It says a party with the same name already exists', 'A new customer or vendor whose trade or legal name matches a party already there (ignoring capitals, spaces and punctuation) is not saved at once: open that party instead (and add the customer or vendor role there), or say it is a different business and a separate party is made. Two parties with the same name are easy to mix up on orders and payments, so add the town to the name if they really differ.', []],
      ['Taking the list to Excel', 'Download for Excel (CSV) saves the parties you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.', []],
      ['Agent on a customer', 'When an outside agent brought the customer, pick it as Agent (who brought the customer). It is shown when commission is switched on; the agent must be set up as a vendor. New orders of the customer carry the agent, and its commission plan pays on them.', ['partyForm:field.agent']],
      ['WhatsApp and Add a payment term', 'Tick WhatsApp on a mobile that has it: messages and reminders open WhatsApp on that number. Accounts can add a missing payment term with Add a payment term beside Payment days (any number of days from the bill date or month end).'],
      ['What each status means: Customer', 'Prospect: not bought yet. Active: can be sold to. Inactive: no new orders; can be archived.'],
      ['What each status means: Party', 'Active: in use. Inactive: no longer in use; kept for the records. Merged: a duplicate set aside; it no longer shows in lists.'],
      ['Settings that change this', 'Settings › general: "Levels that may let business with a party carry on although a document has expired (people with the right to decide it)" decides who may grant Ask to carry on; "When a party\'s document has expired: block = no new orders or quotations with them until it is renewed (business already agreed carries on); warn = a warning only; off = nothing" decides what an expired document stops; "Days before a document expires to remind the party and the staff (0 = only on the day)" sets the reminder; "Read the text of uploaded party documents (GST, PAN, cheque) to check them against what was entered: Google Drive reads photos and PDFs inside this account" makes the file chips (number matches, differs, not found).'],
      ['A file says Not read yet or Could not be read', 'The app reads a GST certificate, PAN card or cheque by itself after it is saved; if that did not finish, the file shows Not read yet, and a poor scan shows Could not be read. Tap Read the files again under the documents to read them now. A file that still cannot be read is checked by eye: open it with Retrieve.', ['partyForm:pv.read_again']],
      ['Their kind of business is not in the list', 'The kinds of business are a starting list that comes with DigiTrans, not a government one, so add yours. On the party form (or the pop-up that adds a party from an order) tap Add a kind of business under the field, type the name and, if you like, a group (blank puts it under Our own); it is added and picked at once. Parties › Kinds of business lists them all with how many parties have each: add, rename, move to another group, or stop using one (parties that have it keep it). A name already in the list is refused. In an Excel import, a kind not in the list is added by itself when the person importing may add kinds, and the check says which. The Super admin and the Sales manager may add kinds; others through Users › Access.', ['parties:kd.title', 'kinds:kd.rename']]
    ],
    rel: ['verify_parties', 'imports'] },

  { id: 'item', g: 'masters', by: ['mdm.item.create', 'mdm.item.edit', 'mdm.item.tax.edit'], tiles: ['item'], icon: 'inventory_2', pages: ['items', 'itemForm'], t: 'Items', flow: 'setup',
    kw: 'item product service hsn sac gst rate mrp price barcode unit conversion sell in category',
    sum: 'Every product and service the company sells, with its units, tax and selling prices.',
    steps: [
      ['Start', 'Tap Item, then New.'],
      ['Basic details', 'Name, item code, category, stock unit and HSN/SAC code.'],
      ['Other units', 'Sold in a bag, box or drum? Tap Add a unit, pick it and say how many of the stock unit it holds (1 BAG = 50 KGS). Then choose Sell in.'],
      ['Details for its category', 'If its category has details (such as the FSSAI category or halal), they show under the category. Those marked * must be filled in.'],
      ['Tax', 'Take the GST rate from the HSN code (the usual case). Accounts checks it and taps Approve before the item can be billed or ordered.'],
      ['Prices', 'Selling rate, MRP and the lowest price allowed without approval.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['The item has its own GST rate', 'Untick Take the GST rate from the HSN code and give its rate.', ['itemForm:field.tax_follows_hsn']],
      ['Selling in bags, keeping stock in kg', 'Orders, bills and deliveries can be in bags; stock stays in kg. The screen shows how many kg each line is. Rates, the MRP and the lowest price on the item are per stock unit.'],
      ['The bag now holds a different amount', 'Change the number on the item. Orders already made keep the amount they were made with.'],
      ['Some boxes are missing or greyed', 'Tax boxes are for Accounts and price boxes for people who set prices; others see them greyed. Reorder levels, quality and storage are kept in the Purchase & Stores app. Save shows only to people who keep the items or check their tax; someone who only keeps the price list changes prices with Change prices.', ['itemForm:field.rate']],
      ['The item has more than one barcode', 'Enter the main Barcode, and any more under Other barcodes, separated by commas: a box, a pack, the maker\'s new code. Scanning any of them finds the item, at the store and at the counter. A barcode can belong to one item only: the save says which item already has it.', []],
      ['Changing many prices at once', 'On Items, Change prices raises or lowers the selling rate of every active item in a category (or every category) by a percentage, rounded to ₹1, ₹5, ₹10 or to the paisa. See the new prices first: an item whose new rate would fall below its lowest price, or whose rate with GST would pass its MRP, is left as it is and listed with the reason. Then Change these prices. Only people who keep the price list see the button; the change is in the edit log. See the new prices stays grey until a percentage is typed.', ['items:rp.apply', 'items:rp.preview']],
      ['It says there is already an item with this name', 'A new item whose name matches one already in the list (ignoring capitals, spaces and punctuation) is not saved at once: the app shows the item there so you can use it instead. If it really is a different item, say so and it is added. Two items with the same name are hard to tell apart on orders, so give it a clearer name if you can.', []],
      ['Adding an item like one already there', 'Open the item that is most like the new one and tap Copy as a new item. The form fills with its category, units, HSN code and GST and prices (when you keep prices). Give it its own name (and barcode) and save: it is a new item, and the one you copied from is not changed. Accounts checks the tax of the new item as usual. The button shows for people who keep the items.', ['itemForm:it.copy']],
      ['Taking the list to Excel', 'Download for Excel (CSV) saves the items, with their GST, rate and stock you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.', []],
      ['Raw material, goods for resale or finished goods', 'Pick the Item type on the item: raw material, component, packing, semi-finished, finished goods, goods for resale and more (services have none). Items and Stock have an Item type list to show one kind only, and the Items template in Import from Excel has an Item type column (blank = goods for resale).']
    ],
    rel: ['hsn', 'categories'] },

  { id: 'hsn', g: 'masters', tiles: ['hsn'], icon: 'percent', pages: ['hsn'], t: 'GST rates', flow: 'setup',
    kw: 'hsn sac gst rate notified new rate from date portal',
    sum: 'Accounts keeps one GST rate per HSN/SAC code; items follow their code.',
    steps: [
      ['Open GST rates', 'Codes in use are listed with the rate now and how many items use them.'],
      ['Set or check a rate', 'Enter the rate and save. Check it on the GST portal.'],
      ['A notified change', 'Enter the new rate, the From date and the notification. It applies on that date.']
    ],
    ifs: [
      ['It says Rate ended: set the new rate', 'The rate is no longer valid. Set the new one; items with that code cannot be billed until you do.'],
      ['The new rate applies from today or a day already past', 'Enter it as the New rate with that day and Save: it becomes the current rate at once and every item following the code takes it. Bills made before keep the rate they had; correct one with a credit note if it was wrong. A date to come keeps it as the next rate until that day.', []]
    ],
    rel: ['item'] },

  { id: 'categories', g: 'masters', tiles: ['categories'], icon: 'category', pages: ['categories', 'catDetails'], t: 'Item categories',
    kw: 'category purchase class ledger gst credit details attributes fssai ins halal drug schedule grade storage defaults',
    sum: 'Group items, and set the purchase class and ledger for each group. A category can also carry its own details (such as the FSSAI category or the drug schedule).',
    steps: [
      ['Start', 'Tap Item categories, then New. Give the name and the category it sits under.'],
      ['Purchase class and ledger', 'Pick the purchase class and the usual purchase ledger. Tick No GST credit for things such as food and vehicles.'],
      ['Save', 'Tap Save.'],
      ['Details for this category', 'Edit the category and tap Details for this category. Add a detail (its name, kind, unit, and whether it must be filled in), or add a ready-made set: food ingredients, medicines, chemicals or hardware.']
    ],
    ifs: [
      ['A category under another', 'It carries the details of the category above it as well as its own.'],
      ['A detail is no longer needed', 'Take it off. Items stop showing it; what was already filled in is kept.'],
      ['Nothing can be changed', 'Only people who keep the items add or change categories. Others see them read-only.', ['*right', 'categories:field.name']]
    ],
    rel: ['item', 'departments'] },

  { id: 'imports', g: 'masters', tiles: ['imports'], icon: 'upload_file', pages: ['imports'], t: 'Import from Excel', flow: 'party',
    kw: 'import excel upload template parties items employees designations opening',
    sum: 'Bring in many parties, items, leads and other masters at once from an Excel file.',
    steps: [
      ['Download the format', 'Choose what to import and tap Download the Excel format.'],
      ['Fill it in', 'One row per record. Keep row 2 (the column keys) as it is.'],
      ['Attach and check', 'Attach the filled file. Every row is checked exactly as a normal save would check it.'],
      ['Correct or import', 'Rows with errors show what to correct. Tap Import the correct rows.']
    ],
    ifs: [
      ['What each format carries', 'Each format has a column for every field of its screen: parties with their country, a second address line, contact people, bank account, agent and price list (and Accounts\' payment terms and credit limit); items with their units, tax and selling prices. The Choices sheet lists what each column accepts, and the note under each caption says how to fill it.'],
      ['A party outside India', 'Fill Country (a code such as AE, or the name) and State or region outside India, with the postal code; State and PIN code are needed only in India. Give the mobile with its country code.'],
      ['Dates, phone numbers and codes in the file', 'The How to fill sheet gives each column\'s type: number, whole number, date, yes or no, or text with the most characters it takes. The rows to fill are text cells, so a PIN code, phone or account number keeps its leading zero; type dates as dd-mm-yyyy. A date Excel has turned into a date is read correctly whatever it shows. A value that does not fit its column is reported on its row and nothing of that row is saved.']
    ],
    rel: ['party', 'item'] },

  /* ---------------- people & HR ---------------- */
  { id: 'registers', g: 'reports', tiles: ['registers'], icon: 'summarize', pages: ['registers', 'register'], t: 'Reports',
    kw: 'register registers report reports print csv excel sales orders bills receipts customer item gst gstr-1 output tcs tds credit notes audit dues ageing quotations conversion leads deliveries pending counter nil exempt',
    sum: 'Ready-made reports for checking, filing and audit, in three groups: Sales, Customers and money, and Checks.',
    steps: [
      ['Pick a report', 'Tap Reports and choose one under Sales, Customers and money or Checks.'],
      ['Filter', 'Set From and To dates and, where offered, the customer, status or way paid, then Find.'],
      ['Print or download', 'Print it, or tap Download and choose Excel, PDF or CSV.']
    ],
    ifs: [
      ['Excel or PDF', 'Download opens a small menu. Excel saves the rows shown as a spreadsheet: amounts and quantities are numbers and dates are dates, so you can add them up, and the totals come as the last rows. PDF makes the report on the company letterhead with the same filters and the totals, from the server, so it takes a moment (up to 2,000 rows; Excel has them all). Both follow the dates and filters you last chose with Find. CSV is a plain text file of the same rows and totals, for other programs; Excel opens it too, but it keeps no number or date formats.', []],
      ['The sales reports 14.01 to 14.05', 'Under Sales: 14.01 Order register (each order with its salesperson, the person who made it, its value, tax, status and how much has been delivered; cancelled orders and drafts show only when that status is picked), 14.02 Sales register (each bill with its taxable value, tax, round off, total and what is still due), 14.03 Receipts (money received, how it was paid, the reference, TDS the customer kept back and the bills it was set against), 14.04 Sales by customer and 14.05 Sales by item (billed less credit notes, before tax, with the tax, the number of bills and the share of the total; a quantity goes back only for goods returned or short supplied). Each shows only to people who may see the documents it lists: orders, bills or receipts.', []],
      ['14.11 Output GST by bill, for the accountant', 'Under Sales, 14.11 lists each bill, and each credit note that reduces GST (as minus), with its output GST: date, customer, GSTIN, place of supply, the GSTR-1 table it goes in, taxable value, IGST, CGST, SGST, cess, and TCS while TCS is kept. 4A B2B is bills to registered customers; 5 B2C large, inter-state bills above ₹1,00,000 to unregistered customers; 6A exports, under LUT or with IGST; 7 the other bills to unregistered customers, less their credit notes; 8 nil rated and exempt lines, taxable value only, in rows of their own (an export keeps them in 6A); 9B credit notes on the other bills. The totals come per table and in all. Only people who may see bills see it; download it as Excel for the accountant, who files the returns from the Accounts app.', []],
      ['Dues, quotations and leads: 14.06 to 14.08', '14.06 Customer dues by age shows what each customer still owes on the day picked in As on: not yet due, then 1–30, 31–60, 61–90, 91–180 and over 180 days past the due date, money received not yet set against a bill as On account, and the total; an earlier day shows the dues as they stood then. 14.07 Quotations and conversion lists the quotations with their value (optional items are not in it, as on the quotation), status and whether each was ordered, with the conversion of each salesperson, for example 1 of 3 · 33.3 %; a revised quotation counts once, by its revision, and cancelled ones are left out. 14.08 Leads by stage and source counts the leads that came in, those won and their expected value, by stage and by how they came; you see only the leads you may open. Each shows only to people who may see dues, quotations or leads.', []],
      ['Deliveries pending and counter sales: 14.09 and 14.10', '14.09 Deliveries pending lists the lines of confirmed orders with goods still to send: ordered, delivered, still to send, the promised date and the days since it passed, the latest first; the store and sales see it. 14.10 Counter sales by day gives the counter bills of each day by the way paid (cash, card, UPI and the part on credit), the number of bills, and the cash short (minus) or over counted when the counter closed. Someone who does not set up the counter sees only their own counter sessions.', []]
    ] },

  /* ---------------- admin ---------------- */
  { id: 'company', g: 'admin', tiles: ['company'], icon: 'domain', pages: ['company'], t: 'Company',
    kw: 'company pan gst address logo colours lut',
    sum: 'The company\'s legal details, logo and colours.',
    steps: [
      ['Details', 'Enter the legal form, PAN and address.'],
      ['Exports', 'Tick Exports under LUT if export bills carry no IGST.'],
      ['Logo and colours', 'Upload the logo; colours are suggested from it. The screens follow these colours.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['Remove logo, Use the logo\'s colours and Standard colours', 'Remove logo takes the logo off every screen and document. Use the logo\'s colours picks the corporate colours from the logo; Standard colours goes back to DigiTrans\'s own.'],
      ['Exports under a Letter of Undertaking', 'Settings › sales › "Exports under a Letter of Undertaking (no IGST)", with the LUT on the Company page: export bills carry no IGST; otherwise IGST is charged and claimed back.'],
      ['Telling our systems apart in the browser (Browser tab)', 'Name on the browser tab names this system on the tab and in bookmarks (blank: the company\'s name). Upload an icon, or Make it from the logo, puts a small square picture on the tab; Remove the icon gives the tab back to Google\'s icon. Pages opened after saving show them. The icon is kept in Drive so that anyone with its link can see it, as a browser needs to show it. Make it from the logo shows once there is a logo; Remove the icon once there is an icon.', ['company:tab.from_logo', 'company:tab.remove']],
      ['Bank and cash accounts', 'The Bank and cash accounts card lists each account with its balance. Add a bank account (or tap one to change it) shows to people who keep bank accounts: the bank, branch, account number typed twice, IFSC and UPI id. Tick Printed on bills for the account customers pay into; its UPI id makes the QR code on bills. Settings › payments › "Bank and cash: a payment that takes an account beyond its overdraft or cash credit limit (or below nil when it has none)": a warning, a refusal or nothing.', ['company:x.add_bank']]
    ] },

  { id: 'job_roles', g: 'admin', by: ['mdm.role.switch'], tiles: ['job_roles'], icon: 'badge', pages: ['jobRoles'], t: 'Job roles: switch them on and off',
    kw: 'job role roles designation switch on off rights permissions catalogue department module salesperson cashier accountant',
    sum: 'DigiTrans has a catalogue of job roles for every department and module. Switch on the ones your organisation uses; a role that is off gives nobody any rights.',
    steps: [
      ['Open Job roles', 'Tap Job roles on Home (Admin). Roles are grouped by department. The system roles at the top of each group are always on.'],
      ['See what a role does', 'Tap the list icon on a role: every right it gives, module by module, in plain words.'],
      ['Switch roles on or off', 'Tap the switches of the roles you want; Only roles that are on hides the others. Nothing changes until you press Update. Write the reason, then Update.'],
      ['Give the role to people', 'A role that is on can be given on Users. A role that is off cannot be given.']
    ],
    ifs: [
      ['I switch off a role people hold', 'You are asked first, with their names. Once off, the role gives them nothing; they are told. Their assignment is kept, so switching the role on again gives their rights back.'],
      ['The role shows "Its module is off"', 'The role works in a module your company does not have yet. It can be switched on, but it gives nothing in that module until DigiTrans switches the module on.'],
      ['A role has few rights', 'Some job roles belong to modules whose screens come in later drops. They gain those rights automatically when the screens arrive.'],
      ['We already have a designation with that name', 'Yours stays the one in use; the job role\'s own designation is not switched on beside it.']
    ],
    tips: ['Sensitive rights (salaries, personal details, attendance records, users and roles, the edit log, settings) are never given by a job role\'s module; only named roles carry them.'],
    rel: ['users'] },
  { id: 'dashboards', g: 'mywork', tiles: ['dash_sales', 'stores_dash', 'dash_accounts'], icon: 'dashboard', pages: ['group', 'dash', 'dashPeople', 'dashFor'], t: 'Dashboards', flow: 'mywork',
    kw: 'dashboard dashboards kpi cards widgets figures at a glance arrange hide show move up down padlock lock locked defaults sales stores accounts people',
    by: ['mdm.user_widget.create'],
    sum: 'Your department at a glance: cards with the figures and short lists that matter to your work, each opening its own screen. Arrange them as you like.',
    steps: [
      ['Open your department', 'Tap your department on Home: Sales, Stores or Accounts. It opens on its dashboard; there are no separate dashboard tiles. The department\'s tasks are below the cards, under Work in, for example Work in Sales. Each card shows a figure, a short list or a chart, worked out by the same screens you already use, so the two always agree.'],
      ['Tap a card to open its screen', 'Tap a card\'s name (Open the screen): the screen behind it opens, already filtered, for example Late orders opens Orders at Late. On a list card, {n} more opens the rest.'],
      ['Arrange', 'Tap Arrange. Switch a card off to hide it, and move cards with Move up and Move down. Then tap Save. Your choice is kept for you alone; tap Cancel to leave without saving.'],
      ['Back to my defaults', 'In Arrange, tap Back to my defaults: your own choices on this dashboard are cleared, and the cards your role starts with come back in their usual order. Cards locked for you stay as they were set.']
    ],
    ifs: [
      ['A card is missing', 'A card shows only when you may open the screen behind it and its module is on. A department where no card is yours opens on its tasks alone. Ask whoever looks after users (your Super admin) if you need it.'],
      ['A padlock on a card', 'The Super admin set this card for you and locked it. They had to say why, the change is in the edit log and you were told by a notice. You cannot show or hide a locked card, but you can still move it.'],
      ['A card says Could not be worked out', 'Its screen could not answer just now, or what it needs is not set up yet. The other cards still show. Open the screen to see why, or look again later. Not worked out in time means the dashboard had too much to work out at once: open it again later.'],
      ['How the starting cards are chosen', 'Each card starts on for the roles and departments whose work it belongs to, so a new person sees what their job needs. DigiTrans can change which roles a card starts on for in this company, under Modules › Dashboard defaults.'],
      ['Setting someone else\'s cards', 'The Super admin sets a person\'s cards on Users › Access › Dashboards, or taps People\'s dashboards on a dashboard and picks the person. For each card pick From role, Show or Hide, tick Lock to stop them changing it, write why and tap Update. The person is told. Nobody sets their own cards, and the DigiTrans account is not listed. A card a Super admin locked can be changed only by a Super admin.', ['group:dash.people', 'dashFor:action.update']],
      ['"Open the screen" or "more" is missing', 'A card whose screen you cannot open shows only its figures. A list card shows {n} more only when there is more than it lists.', ['group:dash.open', 'group:dash.more']]
    ],
    tips: ['Your arrangement is kept for each dashboard on its own: hiding a card on the Sales dashboard leaves the Stores dashboard as it was.'],
    rel: ['users', 'switches'] },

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
      ['A button is missing', 'New and edit show only to people who look after users, usually your Super admin. People in other group companies shows to people who give access, once there is more than one company. On Access, Update under Dashboards stays grey until you write why.', ['*right', 'users:action.new', 'users:co.others', 'access:action.update']],
      ['Finding a person, and who has not signed in', 'Type a name, a sign-in or a role in the search box on Users: only the people it matches stay. Under each person you see when they last signed in, or Not signed in yet: give those people their one-time PIN again if they have lost it.', []],
      ['No edit, PIN or Access button on a person', 'You look after only people whose every role is below your own level: the owner, the General Manager, the Super admin and anyone else at your level or above are changed by the Super admin (an owner looks after everyone but the Super admin). So you cannot give them a new one-time PIN, switch them off or change their access. The same rule decides the roles you can tick when you add or edit someone: a role at your level or above is not offered. Dashboards shows in place of Access to people who set dashboards but do not give access.', ['users:dash.card_title']]
    ],
    rel: ['signin'] },

  { id: 'settings', g: 'admin', tiles: ['settings'], icon: 'tune', pages: ['settings'], t: 'Settings and approval limits', flow: 'approvals',
    kw: 'settings options approval limits tiers level role amount future date',
    sum: 'How the company works: the options that switch steps on or off, and who approves up to what amount.',
    steps: [
      ['Open Settings', 'Settings are grouped by area: documents, sales, customer payments, payments, TCS, stock, returned goods, general.'],
      ['Change a setting', 'Change the value. Give a future date to make it start later.'],
      ['Approval limits', 'Under Approval limits, set tiers per kind of approval: up to what amount each level or role approves. Add a tier as needed.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['Finding a setting', 'Type a word in the search box at the top of Settings: only the settings whose wording has it stay on screen, and typing a group\'s name (sales, payments, stock) shows that whole group. Values you have already changed stay as they are while you search.', []],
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
    rel: ['settings'] },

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
      ['Backups', 'Each night a dated backup copy of every file is made in the backup folder DigiTrans set up, and kept for the number of days in Settings › general › "Keep nightly backups for (days)" (14 to start with). A backup is for DigiTrans to restore from; it is not opened from the screens.']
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
    kw: 'group company subsidiary holding related party branch switch company add company another company sister concern inter-company link trade',
    sum: 'Related companies (for the related-party register), the company\'s own branches, and group companies kept in this DigiTrans.',
    steps: [
      ['Group companies', 'Add each related company with its relation, share held and the party it trades as.'],
      ['Branches', 'Add each branch with its address and GST number.'],
      ['Keep a group company here', 'The Super admin taps Add as a company here on a group company (or Add a group company here). It is set up like the company you are in: settings, number formats from 1 and rules. Its books, stock, people and documents stay apart.'],
      ['Switch company', 'Someone with a role in more than one company sees the switch button at the top of Home. Tap it and pick the company: everything you see and save is then that company\'s. The next sign-in opens the company you last worked in.'],
      ['People in both', 'On Users, People in other group companies lists the others. Tap Give roles here: the same person, with the same sign-in, gets roles in this company too. Their roles in each company are separate.']
    ],
    ifs: [
      ['Someone should not see the other company', 'Give them no role there. A person sees only the companies where they hold a role.'],
      ['The GST rates or kinds of business', 'These are kept for the whole group, so a change shows in every company.'],
      ['A button is missing', 'Add a group company here shows to people who keep the group companies. Add as a company here shows to the two Super admins only. Work in this company shows only for companies where you have a role.', ['*right', 'groups:co.add_as', 'groups:co.add', 'groups:co.go', 'branches:field.name']]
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
      ['o2c', 'link', 1, 3, 'Sell: order to cash', 'flow:o2c'],
      ['ap', 'link', 0, 4, 'Approvals across all departments', 'flow:approvals'],
      ['ar', 'step', 1, 5, 'Accounts: receivables', 'collect'],
      ['end', 'end', 2, 6, 'Books, GST and registers', 'registers'],
      ['set', 'link', 0, 0, 'Setting up the company', 'flow:setup'],
      ['mw', 'link', 4, 1, 'Everyday work', 'flow:mywork'],
      ['l2o', 'link', 0, 3, 'From enquiry to order', 'flow:lead2order'],
      ['in1', 'link', 0, 7, 'Industry modules: services and bookings', 'flow:industry1'],
      ['in2', 'link', 4, 7, 'Industry modules: goods, trade and money', 'flow:industry2']
    ],
    edges: [['co', 'ms'], ['ms', 'pv'], ['ms', 'o2c'], ['o2c', 'ar', 'bill'], ['ar', 'end'], ['set', 'co'], ['co', 'mw', '', 'dash'], ['l2o', 'o2c', 'order']] },
  { id: 'o2c', t: 'Sell: order to cash', icon: 'sell',
    sum: 'From the customer\'s order to the money in the bank, with every branch on the way.',
    nodes: [
      ['a', 'start', 1, 0, 'Customer asks for goods', 'order'],
      ['b', 'step', 1, 1, 'Enter the order', 'order'],
      ['c', 'decision', 1, 2, 'Discount within your limit?', 'order'],
      ['c2', 'step', 2, 2, 'Approver of the right level decides', 'approve'],
      ['d', 'decision', 1, 3, 'Customer within credit?', 'order'],
      ['d2', 'step', 2, 3, 'Accounts releases the credit hold', 'approve'],
      ['d3', 'end', 3, 3, 'Stays on hold', ''],
      ['e', 'auto', 1, 4, 'Stock reserved for the order', ''],
      ['s', 'step', 0, 4, 'Stock on hand', 'stock'],
      ['f', 'step', 1, 5, 'Deliver from stock', 'deliver'],
      ['g', 'step', 1, 6, 'Make the bill', 'bill'],
      ['h', 'step', 1, 7, 'Collect payment', 'collect'],
      ['h2', 'step', 2, 7, 'Advance not used: refund', 'refunds'],
      ['i', 'decision', 1, 8, 'Cheque returned?', 'bounces'],
      ['i2', 'step', 0, 8, 'Record the returned cheque', 'bounces'],
      ['j', 'decision', 1, 9, 'Goods back or price cut?', 'credit_notes'],
      ['j2', 'step', 2, 9, 'Credit note; store counts goods in', 'credit_notes'],
      ['j3', 'step', 2, 10, 'Returned goods: restock, rework, scrap…', 'dispose'],
      ['k', 'end', 1, 10, 'Paid and closed', '']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'd', 'Yes'], ['c', 'c2', 'No'], ['c2', 'd', 'Approved'], ['c2', 'b', 'Sent back', 'r'], ['d', 'e', 'Yes'], ['d', 'd2', 'No'], ['d2', 'e', 'Released'], ['d2', 'd3', 'Refused'],
      ['e', 'f'], ['s', 'f', '', 'dash'], ['f', 'g'], ['g', 'h'], ['h', 'h2', '', 'dash'], ['h', 'i'], ['i', 'i2', 'Yes'], ['i2', 'h', 'collect again', 'l'], ['i', 'j', 'No'], ['j', 'j2', 'Yes'], ['j2', 'j3'], ['j', 'k', 'No']] },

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
      ['f2', 'end', 0, 7, 'Ready to sell to', '']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'd', 'Yes'], ['c', 'c2', 'No'], ['c2', 'c3'], ['c3', 'd', 'Waived'], ['c3', 'c4', 'Refused'], ['c4', 'd', '', 'r'], ['d', 'e'], ['e', 'f', 'customer'], ['f', 'f2']] },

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
      ['d2', 'step', 0, 3, 'Departments and their heads', 'departments'],
      ['g', 'step', 2, 4, 'GST rates of the HSN/SAC codes', 'hsn'],
      ['h', 'step', 1, 5, 'Item categories', 'categories'],
      ['h2', 'step', 2, 5, 'Items: units, tax and selling prices', 'item'],
      ['h3', 'step', 0, 5, 'Checklists for checks and dispatch', 'checklists'],
      ['i', 'step', 1, 6, 'Parties, items and opening dues from Excel', 'imports'],
      ['i2', 'step', 2, 6, 'Opening and found stock', 'add_stock'],
      ['k', 'decision', 2, 7, 'More than one company or branch?', 'group_entities'],
      ['k2', 'step', 3, 7, 'Group companies and branches', 'group_entities'],
      ['l', 'end', 1, 8, 'Ready to work', ''],
      ['m1', 'auto', 0, 9, 'Every change kept in the edit log', 'edit_log'],
      ['m2', 'auto', 1, 9, 'Finished records moved to the archive', 'archive'],
      ['m3', 'step', 2, 9, 'Copy this system (DigiTrans)', 'copy_system'],
      ['m4', 'step', 3, 9, 'Reset to blank (DigiTrans)', 'reset_system']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['b', 'd'], ['c', 'd', 'roles', 'r'], ['d', 'd2'], ['d', 'e'], ['e', 'g'], ['g', 'h'], ['h', 'h2'], ['h', 'h3'], ['h', 'i'], ['i', 'i2'], ['i', 'k'], ['k', 'k2', 'Yes'], ['k', 'l', 'No'], ['k2', 'l'], ['l', 'm1', '', 'dash'], ['l', 'm2', '', 'dash'], ['l', 'm3', '', 'dash'], ['l', 'm4', '', 'dash']] }
  ,{ id: 'lead2order', t: 'From enquiry to order', icon: 'person_search',
    sum: 'An enquiry becomes a lead, a quotation and an order; counter sales and agreements are billed too, and sellers earn commission.',
    nodes: [
      ['a', 'start', 1, 0, 'An enquiry comes in', 'leads'],
      ['b', 'step', 1, 1, 'Lead: follow-ups and contacts', 'leads'],
      ['c', 'decision', 1, 2, 'Interested?', 'leads'],
      ['c2', 'end', 0, 2, 'Lost, with the reason', 'leads'],
      ['d', 'step', 1, 3, 'Quotation: prices, options, discount approval', 'quotes'],
      ['e', 'decision', 1, 4, 'Accepted?', 'quotes'],
      ['e2', 'step', 2, 4, 'Revise and send again', 'quotes'],
      ['f', 'link', 1, 5, 'Sell: order to cash', 'flow:o2c'],
      ['g', 'step', 0, 5, 'Counter sale, paid at once', 'pos'],
      ['h', 'step', 2, 6, 'Agreements and recurring bills', 'contracts2'],
      ['i', 'auto', 1, 6, 'Documents sent as PDF', 'send_docs'],
      ['j', 'step', 1, 7, 'Commission: work out, approve, pay', 'commission'],
      ['k', 'end', 1, 8, 'Sold and rewarded', '']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'No'], ['c', 'd', 'Yes'], ['d', 'e'], ['e', 'e2', 'No'], ['e2', 'd', 'again', 'r'], ['e', 'f', 'Yes'], ['g', 'i'], ['f', 'i'], ['h', 'i'], ['i', 'j'], ['j', 'k']] }
  ,{ id: 'mywork', t: 'Everyday work', icon: 'work',
    sum: 'What everyone does besides their department\'s screens: signing in, checks, statements and documents.',
    nodes: [
      ['a', 'start', 1, 0, 'Your day', ''],
      ['s', 'step', 0, 1, 'Sign in with your PIN or password', 'signin'],
      ['k', 'step', 1, 1, 'Checks on documents and events', 'checks'],
      ['st', 'step', 2, 1, 'Statements and ageing', 'statements'],
      ['e', 'step', 3, 1, 'Documents sent as PDF', 'send_docs'],
      ['j', 'step', 2, 0, 'Your dashboard: your department at a glance', 'dashboards']
    ],
    edges: [['a', 'j'], ['a', 's'], ['a', 'k'], ['a', 'st'], ['a', 'e']] }
  ,{ id: 'industry1', t: 'Industry modules: services and bookings', icon: 'storefront',
    sum: 'Modules DigiTrans switches on for a kind of business. Each keeps its own records and bills through the usual sales, receipts and books.',
    nodes: [
      ['a', 'start', 2, 0, 'Modules switched on for your business', 'switches'],
      ['r8', 'step', 2, 2, 'Members and points', 'members'],
      ['r9', 'step', 3, 2, 'Leases: rent billed on its day', 'properties'],
      ['r10', 'step', 4, 2, 'Franchisees: royalty on reported sales', 'franchise'],
      ['b', 'link', 2, 3, 'Sell: order to cash', 'flow:o2c']
    ],
    edges: [['r8', 'b', 'bill'], ['r9', 'b', 'bill'], ['r10', 'b', 'bill']] }
  ,{ id: 'industry2', t: 'Industry modules: goods, trade and money', icon: 'local_shipping',
    sum: 'More modules DigiTrans switches on for a kind of business: each ends in the usual orders, stock or receipts.',
    nodes: [
      ['a', 'start', 2, 0, 'Modules switched on for your business', 'switches'],
      ['g4', 'step', 3, 1, 'Online orders: shipping, cash on delivery', 'online'],
      ['g6', 'step', 0, 2, 'Beats: visits and schemes', 'beats'],
      ['b', 'link', 1, 3, 'Sell: order to cash', 'flow:o2c']
    ],
    edges: [['a', 'g4'], ['g6', 'b', 'bill'], ['g4', 'b', 'bill']] }
];

/**
 * Drop 18.1: How do I… — questions as staff would ask them, each opening a topic at a step or what-if (`step`: its English title).
 * Translations by id in HELPHOWTO_TR_HI_ / _ML_ ({q, kw}); an untranslated question shows in English (en).
 */
var HELP_HOWTO = [
  { id: 'h_returned', topic: 'dispose', step: 'Open Returned goods', q: 'A customer returned goods: what do we do with them?', kw: 'returned goods customer restock scrap' },
  { id: 'h_new_order', topic: 'order', step: 'Start an order', q: 'How do I take a customer\'s order?', kw: 'order customer new sale' },
  { id: 'h_order_wait', topic: 'order', step: 'The discount is above my limit, or the price is below the floor', q: 'My order is waiting for approval', kw: 'approval waiting discount stuck' },
  { id: 'h_credit_hold', topic: 'order', step: 'The customer is over the credit limit or has overdue bills', q: 'Why is my order on credit hold?', kw: 'credit hold limit overdue' },
  { id: 'h_quote', topic: 'quotes', step: 'Start', q: 'How do I send a quotation?', kw: 'quotation quote price offer send' },
  { id: 'h_better_price', topic: 'quotes', step: 'They ask for a better price', q: 'The customer wants a better price on a quotation', kw: 'better price revision revise' },
  { id: 'h_lead', topic: 'leads', step: 'Add a lead', q: 'Someone asked about our products: where do I note it?', kw: 'enquiry lead prospect inquiry' },
  { id: 'h_deliver', topic: 'deliver', step: 'Open Deliver', q: 'How do I send goods to a customer?', kw: 'deliver dispatch send goods vehicle' },
  { id: 'h_bill', topic: 'bill', step: 'Open Bill', q: 'How do I make a bill for goods sent?', kw: 'bill invoice tax invoice' },
  { id: 'h_wrong_bill', topic: 'bill', step: 'The bill is wrong', q: 'A bill was made wrongly', kw: 'wrong bill mistake correct invoice' },
  { id: 'h_return_in', topic: 'credit_notes', step: 'Start a note', q: 'A customer sent goods back', kw: 'return customer goods back credit note' },
  { id: 'h_counter', topic: 'pos', step: 'Sell', q: 'How do I sell at the counter?', kw: 'counter shop cash sale pos' },
  { id: 'h_collect', topic: 'collect', step: 'Open Collect', q: 'A customer paid us: how do I record it?', kw: 'collect receipt payment received customer' },
  { id: 'h_bounce', topic: 'bounces', step: 'Open Cheques returned', q: 'A customer\'s cheque bounced', kw: 'cheque bounce returned unpaid' },
  { id: 'h_statement', topic: 'statements', step: 'Statement', q: 'How do I send a customer their statement?', kw: 'statement account ledger customer send' },
  { id: 'h_forgot_pin', topic: 'signin', step: 'I forgot my PIN and password', q: 'I forgot my PIN', kw: 'forgot pin password sign in' },
  { id: 'h_pin_refused', topic: 'signin', step: 'I typed the wrong PIN', q: 'My PIN is not accepted', kw: 'wrong pin locked sign in' },
  { id: 'h_approve', topic: 'approve', step: 'Open the list', q: 'Where do I approve requests?', kw: 'approve approval request decide' },
  { id: 'h_new_party', topic: 'party', step: 'Start', q: 'How do I add a new customer or agent?', kw: 'new customer agent party add' },
  { id: 'h_new_item', topic: 'item', step: 'Start', q: 'How do I add a new item?', kw: 'new item product material add' },
  { id: 'h_gst_rate', topic: 'hsn', step: 'Set or check a rate', q: 'How do I set the GST rate of an item?', kw: 'gst rate hsn sac tax' },
  { id: 'h_import', topic: 'imports', step: 'Download the format', q: 'How do I bring masters in from Excel?', kw: 'import excel upload masters' },
  { id: 'h_dash_hide', topic: 'dashboards', step: 'Arrange', q: 'How do I hide something on my dashboard?', kw: 'dashboard hide card widget arrange remove show move order' },
  { id: 'h_new_user', topic: 'users', step: 'Add a user', q: 'How do I give someone a sign-in?', kw: 'user sign in access new login' },
  { id: 'h_reset_user', topic: 'users', step: 'Reset', q: 'Someone forgot their PIN: how do I reset it?', kw: 'reset pin forgot user' },
  { id: 'h_logo', topic: 'company', step: 'Logo and colours', q: 'How do I put our logo on documents?', kw: 'logo colours brand company' },
  { id: 'h_numbers', topic: 'numbers', step: 'Pick a document', q: 'How do I change how bill numbers look?', kw: 'number format series bill number' },
  { id: 'h_send_pdf', topic: 'send_docs', step: 'Open the document', q: 'How do I send a bill or order as a PDF?', kw: 'pdf send email whatsapp document' },
  { id: 'h_switch_co', topic: 'group_entities', step: 'Switch company', q: 'How do I work in another group company?', kw: 'switch company group other' },
  { id: 'h_receipt', topic: 'pos', step: 'A small receipt for the counter printer', q: 'How do I print a small receipt at the counter?', kw: 'receipt thermal printer slip counter' },
  { id: 'h_leads_excel', topic: 'leads', step: 'A list of leads from an exhibition or a website', q: 'How do I bring in a list of leads from Excel?', kw: 'leads excel import list exhibition' },
  { id: 'h_quote_optional', topic: 'quotes', step: 'Offering an item as an option', q: 'How do I offer an item as an option in a quotation?', kw: 'optional item quotation extra add-on' },
  { id: 'h_counter_credit', topic: 'pos', step: 'A regular customer pays later', q: 'A regular customer will pay later: how do I sell at the counter?', kw: 'credit counter pay later udhaar regular customer' },
  { id: 'h_pos_park', topic: 'pos', step: 'A customer steps aside before paying', q: 'How do I keep a sale aside and serve the next customer?', kw: 'park hold pause aside next customer counter' },
  { id: 'h_pod', topic: 'deliver', step: 'Did the goods reach the customer?', q: 'How do I record that the customer received the goods?', kw: 'delivered received proof pod signed challan photo' },
  { id: 'h_targets', topic: 'order', step: 'Sales targets', q: 'How do I set monthly sales targets?', kw: 'target sales month salesperson goal achievement' },
  { id: 'h_reprice', topic: 'item', step: 'Changing many prices at once', q: 'How do I raise all prices by a few per cent?', kw: 'price increase decrease percent all items category bulk rate change' },
  { id: 'h_bill_upi', topic: 'bill', step: 'A QR code to pay by UPI', q: 'How do I put a UPI QR code on my bills?', kw: 'upi qr code pay scan bill gpay phonepe paytm' },
  { id: 'h_order_again', topic: 'order', step: 'Ordering the same again', q: 'How do I repeat an earlier order?', kw: 'repeat order again copy same reorder previous' },
  { id: 'h_bill_remind', topic: 'bill', step: 'Reminding a customer to pay', q: 'How do I remind a customer to pay a bill?', kw: 'remind payment whatsapp due customer pay reminder' }
];

/** Drop 18.1: topics whose every conditional control is explained (checked by tests/sim/helpaudit.js); a group per drop. */
var HELP_AUDIT_DONE = ['dashboards', 'add_stock', 'properties', 'online', 'franchise', 'beats', 'members', 'checks', 'checklists', 'stock', 'dispose',   'pos', 'commission', 'leads', 'quotes', 'order', 'contracts2', 'bill', 'credit_notes', 'deliver',
  'collect', 'bounces', 'refunds', 'statements', 'verify_parties',   'start', 'signin', 'screens', 'notices', 'help', 'approve', 'send_docs', 'party', 'item', 'hsn',
  'categories', 'imports', 'registers', 'copy_system', 'reset_system', 'company', 'job_roles', 'users', 'settings', 'departments',
  'numbers', 'archive', 'switches', 'edit_log', 'group_entities'];

