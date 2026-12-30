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
      ['Read the banners', 'Banners at the top of Home tell you what needs you: Waiting for you (approvals) and Notices. Tap a banner to go straight there.'],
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
      ['Print', 'Bills, notes, vouchers and receipts have a Print button that gives a clean page to print or save as PDF.']
    ],
    ifs: [
      ['The button stays grey', 'Change a value in that form first. If nothing needs to change, the action is not needed.'],
      ['It says someone else must do this', 'Some steps need a second person. For example, whoever entered a voucher cannot post it, and whoever added a party cannot verify it. This keeps the records honest.'],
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
      ['Who changed this record, and when', 'On a record screen (a bill, a note, a voucher, a party, an item, a loan, an investment, a budget and the other records), the clock button in the header opens its History: one line for each thing done to it and to its lines, newest first, with who did it and when. For example: Asha Nair raised it, Ravi Kumar changed a line: Quantity from 10 to 12, Ravi Kumar approved it: within budget. Anyone who can open the record sees its history; values kept hidden (bank account numbers, private details) stay hidden. Changes made by the system show as System. A record with a long past may end with Earlier history is in the edit log: whoever keeps the Edit log can find the rest there.'],
      ['Find: best matches first, and a typo forgiven', 'Find boxes and the item box on bill and other line forms answer as you type. Type any words in any order; dots, commas and hyphens do not matter (abtec finds A.B. Tec), and one letter wrong, missing or swapped in a longer word is forgiven (stell finds steel). The best matches come first and the part that matched is marked. In the item box, the items you picked last come first; ↓ and ↑ move, Enter picks, Esc closes, and the scan button reads a barcode. Archived records are left out until you tick Include archived; you cannot put an archived item on a new document.'],
      ['A list shows at once, then changes a little', 'To save you waiting, a list such as Parties or Items first shows the copy kept on this computer or phone from your last visit, and checks with DigiTrans straight away and again every 5 minutes while you are using it. So you may see the list appear at once and then its figures fill in, or a row change. Amounts due and stock on hand are always taken from DigiTrans, never from the kept copy, and nothing you save is ever built from it. Saving anything clears the kept copies, and so does signing out or changing company. On a shared computer, always sign out.']
    ],
    tips: ['Every change is recorded in the Edit log with who made it and when.'],
    rel: ['start', 'archive', 'edit_log'] },

  { id: 'notices', g: 'start', all: true, icon: 'notifications', pages: ['notices'], t: 'Notices',
    kw: 'notification alert unread blinking mark read follow up',
    sum: 'Notices tell you about things that need your attention: a party to verify, a licence to renew, a voucher to post, a cheque date reached.',
    steps: [
      ['Open Notices', 'Tap the Notices banner on Home, or the Notices button at the bottom of Home.'],
      ['Read a notice', 'Tap a notice to see its detail and, where there is one, the document it is about.'],
      ['Act on it', 'A notice about a document opens it, so you can act at once: verify the party, post the voucher, enter the cheque.'],
      ['Clear the list', 'Tap Mark all as read once you have dealt with them.']
    ],
    ifs: [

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
      ['Add a comment', 'Say why, especially when you send back or reject. The raiser sees your comment.']
    ],
    ifs: [
      ['What comes here?', 'Vouchers and expense bills above the poster\'s limit, document waivers for parties, and carrying on with a party whose document has expired. Spending over a budget is decided under Budgets › Over budget.'],
      ['The document was changed after I was asked', 'The change cancels the request, and a new one is raised for the changed document.'],
      ['I was away', 'A request that waits too long sends reminders and then moves to the next level.'],
      ['Approving several at once', 'When more than one request waits, each has a tick box: tick the ones you are happy with and tap Approve the ticked. They are approved one after another, each with the same checks as its own Approve button and with any comment you typed under it. If one cannot be approved, the rest stop and the reason is shown. Rejecting and sending back are still done one at a time.', ['approvals:ap.bulk', 'approvals:ap.tick']],
      ['Which request has waited longest', 'Requests waiting for you come the oldest first, each marked with how long it has waited (Since today, Waiting 1 day, Waiting 3 days). Overdue in red means its reminder time has passed: it may go up to the next person soon, so decide it first.', []],
      ['What each status means: Approval request', 'Draft: being prepared; nothing is posted or sent yet. Sent for approval: waiting for the first person who decides. Being checked: moved on to the next level. Approved: approved; it can go ahead. Turned down: turned down, with the reason. Came back: sent back to the raiser to change. Withdrawn: taken back by the person who raised it. No longer counts: the document changed after it was sent, so the request no longer counts.']
    ],
    rel: ['settings'] },

  { id: 'bill', g: 'sales', by: ['sales.invoice.create', 'sales.invoice.direct'], tiles: ['bill'], icon: 'receipt_long', pages: ['bills', 'billView', 'directBill'], t: 'Bills (tax invoices)', flow: 'r2r',
    kw: 'invoice tax invoice gst cgst sgst igst export lut place of supply print round off due',
    sum: 'Make the tax invoice for goods or services sold. GST is worked out by the place of supply.',
    steps: [
      ['Open Bill', 'Tap Bill, then New bill without an order. Pick the customer and the date.'],
      ['Make the bill', 'Add the items with their quantity and price (or a discount, or the agreed amount), tap Make the bill and confirm. The customer\'s credit limit and the MRP are checked first. The bill gets its number and its GST (CGST and SGST within the state, IGST outside it), rounded to the rupee; it is posted and in GSTR-1.'],
      ['Print it', 'Open the bill and tap Print for the tax invoice, with the amount in words.'],
      ['Note the due date', 'The due date follows the customer\'s payment terms. It appears under Collect.']
    ],
    ifs: [
      ['The customer is abroad', 'The place of supply is 96 (foreign country). IGST is charged, or none if the company exports under LUT (set on the Company page).'],
      ['The bill is wrong', 'A bill is not changed once made. Raise a credit note for the difference, or a sales return.'],
      ['A QR code to pay by UPI', 'When the bank account printed on bills has a UPI id (Chart of accounts › Bank and cash accounts), a bill with money still due shows Scan to pay by UPI: a QR code for what is due, to that UPI id, with the bill number in the note. The customer scans it with any UPI app. The QR is on the bill screen and its print; it goes once the bill is paid. The payment is still recorded under Collect.', []],
      ['Reminding a customer to pay', 'A bill with money still due shows Remind on WhatsApp when the customer has a mobile number. It opens WhatsApp with a message naming the bill, its date, what is due and by when, and the UPI link to pay when the bill has one. Check it and send it from WhatsApp.', []],
      ['Which bills are overdue', 'On Bills, tap Overdue: only bills with something still due after their due date stay, the most late first, each with how many days late it is and the total due at the top. Open a bill to remind the customer on WhatsApp or to see what was paid.', []],
      ['What each status means: Bill', 'Draft: being prepared; nothing is posted or sent yet. Issued: given to the customer and posted. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['collect', 'credit_notes'] },

  { id: 'collect', g: 'accounts', tiles: ['collect'], icon: 'payments', pages: ['collect', 'voucher'], t: 'Collect payments', flow: 'r2r',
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
      ['Settings that change this', 'Settings › receivables › "Day for the overdue-customers reminder (0 Sunday … 6 Saturday)": on that day each week, the Accounts manager and the Sales manager are told which customers have bills overdue.']
    ],
    rel: ['bill', 'bounces', 'refunds'] },

  { id: 'bounces', g: 'accounts', tiles: ['bounces'], icon: 'money_off', pages: ['bounces'], t: 'Cheques returned', flow: 'r2r',
    kw: 'cheque bounce returned unpaid dishonour bank charges demand notice credit hold',
    sum: 'Record a customer\'s cheque that the bank returned unpaid. The bills it paid open again.',
    steps: [
      ['Open Cheques returned', 'Cheques received are listed. Pick the one that came back.'],
      ['Enter what the bank says', 'Enter the date and the reason on the bank\'s return memo.'],
      ['Enter the charges', 'Enter the bank\'s charges, and tick Charge the customer if the customer is to bear them.'],
      ['Save', 'The receipt is reversed, the bills it paid are open again, and the date for the demand notice (30 days) is set.']
    ],
    ifs: [
      ['The same customer\'s cheques keep coming back', 'After the number of returns your company has set, the customer goes on credit hold. New bills to them are then refused until Accounts sets the party\'s credit back to open.'],
      ['The customer pays again', 'Record the new payment under Collect.'],
      ['"Returned unpaid" is missing', 'Only people allowed to record bounced cheques see it, usually Accounts. Tell them what the bank says.', ['bounces:action.bounce']]
    ],
    rel: ['collect'] },

  { id: 'refunds', g: 'accounts', tiles: ['refunds'], icon: 'currency_exchange', pages: ['refunds', 'refundView'], t: 'Refunds of advances', flow: 'r2r',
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

  { id: 'credit_notes', g: 'sales', by: ['sales.credit_note.create', 'sales.credit_note.post', 'sales.credit_note.receive'], tiles: ['credit_notes'], icon: 'receipt_long', pages: ['creditNotes', 'creditForm', 'creditView'], t: 'Credit notes and sales returns', flow: 'r2r',
    kw: 'credit note sales return goods back rate difference discount count in gst reduce 30 november',
    sum: 'Reduce what a customer owes: goods sent back, a rate difference or a discount after the bill.',
    steps: [
      ['Start a note', 'Tap Credit notes and returns, then New. Pick the customer and the bill.'],
      ['Give the reason', 'Goods returned, a rate difference or a discount.'],
      ['Enter the lines', 'The quantity coming back, or Less per unit for a price cut.'],
      ['Decide on GST', 'Tick Reduce output GST when the customer reverses their input tax.'],
      ['Goods sent back', 'The note reduces what the customer owes and, when ticked, the GST. No goods are taken into stock here.'],
      ['Post', 'Someone other than the person who raised it posts the note. The customer\'s balance goes down.']
    ],
    ifs: [
      ['It says the GST time limit has passed', 'GST can be reduced only until 30 November after the end of the bill\'s financial year. After that, the note reduces the value only.', ['creditForm:msg.reduce_gst']],
      ['A button is missing', 'New shows to people who make bills or collect payments. Post shows on a draft to someone other than the person who raised it, for people allowed to post credit notes (usually Accounts). Cancel shows on a draft to people who change or post credit notes; a posted note is reversed by a journal, not cancelled. Ask your manager.', ['*right', 'creditNotes:action.new', 'creditView:action.post', 'creditView:action.cancel']],
      ['What each status means: Credit note', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['bill'] },

  /* ---------------- purchase ---------------- */
  { id: 'pay', g: 'accounts', tiles: ['pay'], icon: 'currency_rupee', pages: ['pay', 'banks'], t: 'Pay vendors', flow: 'r2r',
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
      ['What each status means: Payment to a vendor', 'Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back. Came back: the bank gave it back; the bills it paid are open again.'],
      ['Our own bank account is not set up yet', 'Tap Bank and cash accounts at the top of Pay vendors or the Payment queue. Add a bank account with its bank, branch, account number (typed twice), IFSC and UPI id; for an overdraft or cash credit account enter the sanctioned limit. Open an account to change it or to set its Bank file layout. The button shows only to people who keep the bank accounts, and it is there even when the Chart of accounts is not. Tick Printed on bills for the account customers pay into. In Bank file layout, Add a column for each column of the bank\'s sample file, or tap Use the standard layout to go back to the usual one.', ['banks:x.add_bank', 'banks:bf.title', 'banks:bf.standard']]
    ],
    rel: ['queue'] },

  { id: 'queue', g: 'accounts', tiles: ['queue'], icon: 'pending_actions', pages: ['queue'], t: 'Payment queue', flow: 'r2r',
    kw: 'payment queue confirm paid bank reference hold lab',
    sum: 'Where payments are made outside DigiTrans, Accounts confirms each one here.',
    steps: [
      ['Open the queue', 'Bills due now and overdue are listed.'],
      ['Confirm paid', 'After paying in the bank, tap Confirm paid and enter the date, how it was paid and the reference.']
    ],
    ifs: [
      ['Paying many vendors at once through the bank', 'Tick the bills, tap Bank file and upload the file in your bank\'s bulk payment page. Each vendor is one row, paid to its main bank account, with the bills as narration. A vendor with no bank account, or not yet verified, is listed apart: pay it another way. When the bank has paid, confirm each bill with the bank\'s reference. The tick boxes show to Accounts.', ['queue:pq.tick']],
      ['The bank wants the file in its own layout', 'Set it once on Chart of accounts › Bank and cash accounts › the bank account › Bank file layout, from the bank\'s sample bulk payment file: the columns in order, their headings, the separator, the date format and fixed text such as a product code. With more than one bank account, pick under From the account that pays: the file follows that account\'s layout. NEFT or RTGS can be a column (RTGS from ₹2,00,000).', ['queue:field.from']]
    ],
    rel: ['pay'] },

  { id: 'coa', g: 'accounts', tiles: ['coa'], icon: 'account_tree', pages: ['coa'], t: 'Chart of accounts', by: ['mdm.ledger.edit'],
    kw: 'chart of accounts ledger group schedule iii balance sheet line code',
    sum: 'The groups and ledgers the books are kept in, each on a line of Schedule III for the balance sheet and the profit and loss account.',
    steps: [
      ['Open the chart', 'Tap Chart of accounts. Groups and ledgers show as a tree, each ledger with its balance and its Schedule III line.'],
      ['Add a group', 'Tap Add a group, give it a name and pick the group it sits under. It takes that group\'s kind (asset, liability, equity, income or expense).'],
      ['Add a ledger', 'Tap Add a ledger: code, name and group. Leave the Schedule III line as its group\'s, or pick its own (share capital, say).'],
      ['Change one', 'Tap a group or a ledger to rename it, move it or change its line. A ledger with postings cannot move to another kind of group.']
    ],
    ifs: [
      ['A ledger shows a lock', 'Documents post to it by themselves (customers, vendors, stock, GST). It can be renamed, but no voucher posts to it.'],
      ['It says not on a Schedule III line yet', 'Pick a line for the ledger or its group, so the balance sheet puts it in the right place.'],
      ['A ledger is no longer used', 'Bring its balance to nil, then set it to Stopped. Ledgers the documents use cannot be stopped.'],
      ['Adding a bank account, and overdraft or cash credit limits', 'Bank and cash accounts are listed on the Chart of accounts. Add a bank account makes the account and its ledger; the account number is typed twice and kept hidden. For an overdraft or cash credit account, enter the sanctioned limit: the list shows what is still available. When a payment would take an account beyond its limit (or below nil when it has none), the save shows a warning, or is refused, as set in Settings › payments. Only people who look after bank accounts see Add a bank account.', ['coa:x.add_bank']],
      ['Bank file layout', 'Open a bank account and tap Bank file layout to set the columns of the bank\'s bulk payment file, as in its sample file. A line shows how the file will look. Use the standard layout goes back to the plain file. Only people who change bank accounts see it.', ['coa:bf.title', 'coa:bf.standard']]
    ],
    rel: ['opening', 'vouchers'] },

  { id: 'opening', g: 'accounts', tiles: ['opening'], icon: 'start', pages: ['opening'], t: 'Opening balances', by: ['fin.voucher.post'],
    kw: 'opening balance trial balance cut-over migration old books',
    sum: 'The balance of every ledger on the day DigiTrans takes over the books.',
    steps: [
      ['Pick the cut-over date', 'The day DigiTrans takes over; everything before it stays in the old books. The first posting sets it and then it stays.'],
      ['Enter the balances', 'For each ledger, its debit or credit balance on that day, from the old trial balance.'],
      ['Customers and vendors', 'These come from the opening dues (Import from Excel) and show here without boxes.'],
      ['Post', 'Tap Post the opening balances. The difference must come to nil; until it does, what is left sits in the Opening balances ledger.']
    ],
    ifs: [
      ['A figure was wrong', 'Correct it and post again: only the change is posted, as a new opening voucher.'],
      ['"Post the opening balances" is missing', 'Only the Accounts Manager posts the opening balances. Anyone in Accounts can enter them and save.', ['*right', 'opening:x.post_opening']]
    ],
    rel: ['coa', 'imports'] },

  { id: 'vouchers', g: 'accounts', tiles: ['vouchers'], icon: 'receipt', pages: ['vouchers', 'voucherForm', 'voucherView'], t: 'Vouchers', by: ['fin.voucher.create', 'fin.voucher.post'],
    kw: 'voucher journal contra payment receipt bank cash narration attachment post approve reverse',
    sum: 'Entries made by hand: journals, contras between cash and bank, and payments or receipts to and from ledgers.',
    steps: [
      ['Start', 'Tap Vouchers, then New voucher, and pick Journal, Payment, Receipt or Contra.'],
      ['Fill it in', 'The date, the ledgers and amounts (a journal needs debits and credits that agree) and a narration saying why. Attach the bill or proof.'],
      ['Save', 'It is saved as a draft with its number, and you can still change it.'],
      ['Post', 'Someone else in Accounts opens it and taps Post. Above their limit it waits in Approvals and is posted when approved.']
    ],
    ifs: [
      ['A ledger is not in the list', 'Vouchers do not post to the customers, vendors, stock or GST ledgers: those come from their documents.'],
      ['A posted voucher was wrong', 'Open it and tap Reverse: a new draft journal with the sides swapped, posted like any other.'],
      ['A draft is not needed', 'Tap Cancel and say why.'],
      ['A button is missing', 'Edit and Cancel show on a draft to the person who made it. Post shows to someone else allowed to post, usually the Accounts Manager or the owner. Reverse and Repeat every month show on a posted journal, contra, payment or receipt. New voucher and New expense bill show only to people who enter vouchers: the owner or GM, who only post, do not see them.', ['*right', 'voucherView:x.post', 'voucherView:x.repeat', 'voucherView:action.reverse', 'voucherView:action.cancel', 'vouchers:x.new_bill']],
      ['It says it is over the budget', 'If your company keeps budgets, posting a voucher that goes over its budget shows a note. When the company only warns, tap Go ahead and say why. When it stops spending, tap Ask for it to be allowed: the owner or GM decides.', ['voucherView:x.why', 'voucherView:x.go_ahead', 'voucherView:x.ask_allow']],
      ['New expense bill', 'On Expense bills, New expense bill opens the form for a bill of rent, repairs or services: vendor, its bill number and date, lines with ledger, amount and GST, TDS. It is posted by someone else.'],
      ['What each status means: Voucher', 'Draft: being prepared; nothing is posted or sent yet. Waiting for approval: waiting for someone to approve it (in Approvals). Posted: entered in the books by someone other than who raised it. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['expense_bills', 'coa', 'approve'] },

  { id: 'expense_bills', g: 'accounts', tiles: ['expense_bills'], icon: 'request_page', pages: ['expenseBills'], t: 'Expense bills', by: ['fin.voucher.create', 'fin.voucher.post'],
    kw: 'expense bill rent electricity power fees telephone repairs vendor gst input credit blocked reverse charge tds',
    sum: 'A vendor\'s bill: rent, power, fees, repairs, things bought and the like.',
    steps: [
      ['Start', 'Tap Expense bills, then New expense bill, and pick the vendor.'],
      ['The bill', 'Its number and date as printed. The same number from the same vendor is refused within the year.'],
      ['The lines', 'For each line: the expense ledger, the amount before GST, the GST rate and whether input credit is allowed. Blocked credit (food, a car, gifts and the like) goes into the cost.'],
      ['Reverse charge and TDS', 'Tick reverse charge when we pay the GST (a goods transport agency, say). TDS follows the vendor\'s code.'],
      ['Save and post', 'Attach the bill and save. Someone else in Accounts posts it; the vendor is then owed it, due by the payment term, and Pay vendors settles it.']
    ],
    ifs: [
      ['New expense bill is missing', 'It shows only to people who enter vouchers (Accounts). The owner and the GM post bills that others entered.', ['expenseBills:x.new_bill']]
    ],
    rel: ['vouchers', 'pay'] },

  { id: 'books', g: 'accounts', tiles: ['books'], icon: 'menu_book', pages: ['books'], t: 'Books of account', by: ['fin.journal_entry.view'],
    kw: 'ledger account day book cash book bank book journal entries running balance opening closing',
    sum: 'Every posting, read as a ledger, a day book, a cash book or a bank book.',
    steps: [
      ['Pick the book', 'Tap Books of account, then Ledger, Day book, Cash book or Bank book.'],
      ['Pick the account and dates', 'For a ledger, pick the account; for a cash or bank book, the cash box or bank. The dates start at the beginning of the year.'],
      ['Show', 'Tap Show. A ledger starts with the opening balance, then each entry with the balance after it, and ends with the closing balance.'],
      ['Open the document', 'Tap an entry to open the bill, receipt or voucher behind it. When it has no screen of its own, its debit and credit lines are shown.'],
      ['Print', 'Tap Print for a paper copy.']
    ],
    ifs: [
      ['A figure looks wrong', 'Open the entry to see the document. A posted document is changed by a reversing voucher or a note, never by editing the books.']
    ],
    tips: ['Dr means a debit balance and Cr a credit balance.'],
    rel: ['vouchers', 'coa', 'statements'] },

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
      ['A micro or small vendor is marked MSME', 'Their bill is older than 45 days. Pay it: the law requires it, and an amount still unpaid at the year end is not allowed as an expense that year.'],
      ['The party has no e-mail', 'Add one on the party\'s card, or send the statement by WhatsApp or on paper.', ['statements:x.email']],
      ['What each status means: Bill or receipt still open', 'Open: nothing set against it yet. Part paid: partly paid or used. Paid: paid or used in full. Written off: the rest written off.'],
      ['Micro and small suppliers paid late (MSME)', 'A supplier marked micro or small on its party must be paid within 45 days of the bill, or the days agreed if fewer (15 when nothing is agreed). The tab MSME late payments lists every such bill paid or still owed after that day, with the interest the law gives them: three times the RBI bank rate, compounded monthly (the bank rate is a setting on Settings › payments: keep it as RBI announces it). Book the interest (a draft journal) puts what is new on a journal for Accounts to post; the interest is not deductible for income tax. Income tax at the year end (43B(h)) shows what is past its day now and what must be paid by when to stay deductible this year. MSME-1 for the half-year (file) gives the list for the half-yearly MSME-1 return on the MCA portal (by 31 October and 30 April); add the reason for each delay before filing. Medium enterprises are left out.', ['statements:ms.book']],
      ['Matching a vendor\'s own statement', 'On a vendor\'s statement (To pay), Match the vendor\'s statement takes the CSV file the vendor sent, with the columns date, document, debit and credit (their debit is a bill to us, their credit what we paid). Each line is matched with ours by its amount and document number (a payment also by its bank reference): the screen shows what agrees, what is only on their statement, what is only in our books, and both balances and how far apart they are.']
    ],
    rel: ['collect', 'pay', 'party'] },

  { id: 'petty_cash', g: 'accounts', tiles: ['petty_cash'], icon: 'savings', pages: ['pettyCash'], t: 'Petty cash', by: ['fin.voucher.create', 'mdm.bank_account.edit'],
    kw: 'petty cash float imprest custodian small expenses top up cash box',
    sum: 'A cash box kept by one person for small expenses, topped up to a fixed amount.',
    steps: [
      ['Set it up', 'Accounts taps Set up on the cash account, picks who keeps it and the float, the amount it is filled to.'],
      ['Pay from it', 'The person who keeps it taps Pay from petty cash: what it was spent on, the amount, a note and a photo of the bill.'],
      ['Posting', 'Each payment is a draft payment voucher. Someone else in Accounts posts it.'],
      ['Top up', 'Accounts taps Top up: a draft contra from the bank for what was spent since the last top-up, which is posted as usual.']
    ],
    ifs: [
      ['The box has less than the screen shows', 'A payment has not been entered, or one is still a draft. Check the list under the account.'],
      ['A button is missing', 'Pay from petty cash shows to the person who keeps the box and to Accounts. Top up shows to Accounts once something has been spent. Set up shows to people who look after bank and cash accounts.', ['pettyCash:x.pay', 'pettyCash:x.top_up', 'pettyCash:x.set_up']]
    ],
    rel: ['vouchers', 'books'] },

  { id: 'send_docs', g: 'mywork', tiles: ['send_docs'], icon: 'forward_to_inbox', pages: ['sendDocs'], t: 'Send documents as PDF', by: ['wf.outgoing_document.create'],
    kw: 'pdf send email e-mail share whatsapp print invoice bill receipt statement credit note refund voucher payment advice letterhead',
    sum: 'Bills, notes, receipts and statements for a customer or vendor as a PDF on the company letterhead: download it, share it, or e-mail it from DigiTrans.',
    steps: [
      ['Open the document', 'On a bill, credit note, receipt, refund voucher, statement or payment, tap PDF and send. Or open Send documents and pick it from the list.'],
      ['Look at it', 'Tap Download, or Open to print. On a phone, Share sends the file to WhatsApp or any app.'],
      ['E-mail it', 'The party\'s main e-mail is ticked. Tick others or type more, add a message if you like, and tap Send. A copy is kept in Drive.'],
      ['Given another way', 'If you gave it by WhatsApp, by hand or by post, tap that button so it is recorded.'],
      ['See what went out', 'Sent before lists when, how, to whom and by whom.']
    ],
    ifs: [
      ['It says Not final', 'A draft or a cancelled document can be downloaded, marked Not final, but not sent.'],
      ['There is no e-mail address', 'Type one, or add it to the party under Parties so it is offered next time.'],
      ['Settings that change this', 'Settings › documents › "Tax invoice PDF: original only, or original, duplicate and triplicate": with three copies, the PDF of a bill has one page for each, marked Original for recipient, Duplicate for transporter and Triplicate for supplier. "Print the bank for receipts on tax invoices" prints the bank account to pay into on bills, and "Terms printed on tax invoices; none = no terms" adds the terms at the foot.']
    ],
    tips: ['Everything sent from here is listed under Sent before, with who sent it.', 'Footer, bank details, invoice copies and standard terms are under Settings, Documents.'],
    rel: ['bill'] },

  { id: 'records', g: 'mywork', tiles: ['licences'], icon: 'folder_open', pages: ['licences', 'licenceView', 'licenceForm'], t: 'Licences', by: ['wf.record_doc.create', 'mdm.licence.create'],
    kw: 'document record policy procedure version file licence permit renew expiry certificate',
    sum: 'The company\'s licences and registrations, with their last days and renewal reminders.',
    steps: [
      ['Licences', 'Under Licences, add each with its last day, who looks after it and how many days before to be reminded.'],
      ['Renew', 'When it is renewed, tap Renewed with the new last day and the paper.']
    ],
    ifs: [
      ['A licence is no longer needed', 'Tap Record something, pick Closed and say why. It leaves the list of licences to renew.'],
      ['A licence turns red', 'It is to be renewed, or has lapsed.'],
      ['A button is missing', 'Add a licence, Renewed, Record something and Edit show only to people who keep the company\'s licences. Ask your manager.', ['*right', 'licences:x.new_lic']],
      ['Record something on a licence', 'On a licence, Record something notes what happened: applied for renewal, inspected, a notice received, renewed with the new number and date, with files.']
    ],
    tips: ['Attach the renewed paper with Renewed, so the licence keeps every version of it.'],
    rel: [] },

  { id: 'settlements', g: 'accounts', tiles: ['settlements'], icon: 'account_balance_wallet', pages: ['settlements'], t: 'Marketplace payouts', by: ['ops.mkp_settlement.create'],
    kw: 'marketplace amazon flipkart meesho settlement payout commission fees tcs tds reconciliation order reference',
    sum: 'A marketplace\'s settlement file matched to our bills; the payout posted as a receipt and the fees and TCS as a payment voucher.',
    steps: [
      ['Bring in the file', 'Tap Bring in a settlement: the marketplace, the customer our bills to it are made to, the bank it was paid into, the day and the payout reference, then pick the settlement file (CSV).'],
      ['Check the match', 'Each order reference is matched to our bill by the bill number. Lines with no bill, settled before, or whose sale less fees, TCS and TDS is not the payout are shown in red.'],
      ['Post', 'Tap Post the matched orders: a receipt of the sale less TDS (TDS kept back) settles those bills, and a draft payment voucher takes the fees and TCS out of the bank, for Accounts to post. The bank then shows the payout.']
    ],
    ifs: [
      ['Lines were left out', 'Post them from a later file once their bills are made; a line is never settled twice.', ['settlements:mkp.post']],
      ['Where the fees and TCS go', 'Fees to Marketplace commission and fees (5345), TCS to TCS collected by marketplaces (1496), to claim in the GST return.'],
      ['Bring in a settlement is missing', 'Settlements are posted by the Accounts Manager and the Accountant.', ['*right', 'settlements:mkp.new']]
    ],
    tips: ['Make the bill number the reference the marketplace shows for the order, so the file matches by itself.'],
    rel: ['collect', 'vouchers'] },

  { id: 'collections', g: 'accounts', tiles: ['collections'], icon: 'request_page', pages: ['collections', 'loanCollect'], t: 'Collections and policies', by: ['ops.collection_note.create', 'fin.borrowing_txn.create'],
    kw: 'loan given recovery collection overdue days past due dpd bucket promise to pay follow up insurance policy renewal premium commission',
    sum: 'Loans given, by how late they are, with calls, promises and collections; and a register of insurance policies with renewal reminders.',
    steps: [
      ['See what is late', 'Loans to collect shows every active loan given by days past due (not due, 1–30, 31–60, 61–90, over 90), the latest first, with what is overdue.'],
      ['Follow up', 'Open a loan and tap Note a call or promise. A promise needs the day and the amount; a new promise replaces an open one.'],
      ['Record money collected', 'Tap Money collected with the principal and interest: a draft loan entry that Accounts posts, as any loan entry. A promise is kept when that much is posted by its day; otherwise the night marks it broken.'],
      ['Keep the policies', 'Under Policies, tap Add a policy: policyholder, insurer and number, kind, premium, sum insured, our commission and the renewal day. Renew makes next year\'s policy; you are told before the renewal day.']
    ],
    ifs: [
      ['Money collected is missing', 'It shows to Accounts, and not while another entry of the loan waits to be posted.', ['loanCollect:lend.collect', 'loanCollect:lend.add_note', '*right']],
      ['Where the loans come from', 'Loans given are made under Loans (given) and approved there; this screen follows them up.'],
      ['When renewals are told', 'The days ahead are in Settings › payments; each renewal day is told once to the people who keep the policies.', ['collections:lend.new_policy']],
      ['What each status means: Insurance policy', 'Active: in force. Renewed: renewed; a new term runs. Lapsed: not renewed in time.']
    ],
    tips: ['Note every call: the latest note shows beside the loan for whoever calls next.'],
    rel: ['borrowings'] },

  { id: 'funds', g: 'accounts', tiles: ['funds'], icon: 'volunteer_activism', pages: ['funds', 'donationReceipt'], t: 'Donations and funds', by: ['ops.donation.create', 'ops.fund.create'],
    kw: 'ngo trust society non profit donation donor 80g receipt fund grant csr restricted corpus form 10bd cost centre',
    sum: 'Funds and grants, donations received with their 80G receipt, what each fund has spent, and the data for Form 10BD.',
    steps: [
      ['Set up the funds', 'Under Funds, tap Add a fund: general (income), for a purpose or a grant (held for it), who gave it, a budget and dates. Each fund gets its own cost centre.'],
      ['Record a donation', 'Tap Record a donation: the donor (a customer), the fund, the amount, how it was given and its reference, where it went, the kind for Form 10BD, and the donor\'s PAN and address. It is posted at once and its receipt opens to print.'],
      ['Spend from a fund', 'Tag the expense lines of vouchers and expense bills with the fund\'s cost centre: the fund shows what is received, spent and left, and how much of the budget is used.'],
      ['Form 10BD', 'Under Form 10BD, give the financial year and download the year\'s donations to upload on the income tax portal.']
    ],
    ifs: [
      ['No 80G on a receipt', 'Cash above ₹2,000 is not deductible under section 80G; the receipt says so. Our 80G registration number is set in Settings › payments.'],
      ['Where the money goes in the books', 'A general fund\'s gifts are income (Donations received); a fund for a purpose and a grant are held as Restricted funds and grants received until spent.'],
      ['A button is missing', 'Funds are set up by the Accounts Manager and the GM; donations are recorded by Accounts and the cashier.', ['*right', 'funds:fund.new', 'funds:fund.donate', 'funds:fund.fy']]
    ],
    tips: ['Ask for the donor\'s PAN: Form 10BD rows without an ID are listed apart.'],
    rel: ['vouchers', 'budgets'] },

  { id: 'finals', g: 'accounts', tiles: ['finals'], icon: 'balance', pages: ['finals', 'priorYear'], t: 'Final statements', by: ['fin.statement.view'],
    kw: 'trial balance profit and loss balance sheet cash flow schedule iii notes ageing msme previous year comparatives excel print',
    sum: 'The trial balance, profit and loss account, balance sheet, cash flow and notes, for any period of the year.',
    steps: [
      ['Pick the period', 'Tap Final statements. The dates start at the beginning of the year and end today; change them and tap Show. The balance sheet is as on the end date.'],
      ['Read the statements', 'Tabs show the balance sheet, profit and loss, cash flow, trial balance and notes, in the Schedule III form. Each line has a note number; the note lists its ledgers.'],
      ['Last year beside it', 'Accounts taps Last year\'s figures once and enters the closing trial balance of the year before DigiTrans. The statements then show it in a second column.'],
      ['Print or Excel', 'Tap Print (or save it as PDF from the print window), or Excel for a spreadsheet of the tab on screen.']
    ],
    ifs: [
      ['The balance sheet does not balance', 'A difference is shown in red. Check the trial balance and the opening balances; every document posts both sides.'],
      ['A ledger is listed with no Schedule III line', 'It is shown on the nearest line of its kind. Put it, or its group, on a line in the Chart of accounts.'],
      ['The profit appears under other equity', 'The profit of the year so far stays there until the year is closed.'],
      ['"Last year\'s figures" cannot be changed', 'Only people in Accounts who look after the ledgers can enter or change last year\'s figures. Others see them beside this year.', ['*right', 'finals:x.prior', 'priorYear:x.save_prior']]
    ],
    rel: ['coa', 'opening', 'books'] },

  { id: 'bank_recon', g: 'accounts', tiles: ['bank_recon'], icon: 'account_balance', pages: ['bankRecon', 'brcImport'], t: 'Bank reconciliation', by: ['fin.bank_match.create', 'fin.bank_recon.finish'],
    kw: 'bank statement import excel csv match reconcile reconciliation brs charges interest not presented not credited difference finish',
    sum: 'Bring in the bank\'s statement, match it with the books, enter what is missing and finish the reconciliation.',
    steps: [
      ['Bring in a statement', 'Download the statement from the bank as Excel or CSV. Tap Bank reconciliation, pick the account, Bring in a statement, and pick the file. The columns are found by themselves; check them under Which column is what, then bring the lines in.'],
      ['What matches by itself', 'A line with the same amount and the same cheque or reference number, or the same amount on nearly the same day, is matched when there is only one possibility.'],
      ['Match the rest', 'Under To match, tap a suggestion, or tick lines on both sides that come to the same amount and tap Match.'],
      ['Enter what is missing', 'Tap Enter in the books for charges, interest, a transfer, a customer\'s money or a vendor\'s payment. A voucher is posted by someone else and then matches by itself.'],
      ['The statement', 'Reconciliation statement explains the difference between the books and the bank on any date. Print it.'],
      ['Finish', 'When every line of the statement is in the books, the Accounts Manager taps Finish the reconciliation. The matches up to that date then stay as they are.']
    ],
    ifs: [
      ['The file says a balance does not follow', 'A row was changed or is missing. Download the statement again; bring it in anyway only when the bank itself printed it so.'],
      ['A line clears something from before we started', 'Match it with the earlier entry, or if that is inside the opening balance, tap Enter in the books, then It was before we started.'],
      ['Something was matched wrongly', 'Under Matched, tap Take the match off. After finishing, the Accounts Manager reopens it first, with a reason.'],
      ['A button is missing', 'Bring in a statement, Match automatically, Enter in the books and Take the match off show to people in Accounts who reconcile the bank. Finish the reconciliation and Reopen show only to the person allowed to finish it, usually the Accounts Manager, not the Accountant.', ['*right', 'bankRecon:x.import', 'bankRecon:x.auto', 'bankRecon:x.enter', 'bankRecon:x.unmatch', 'bankRecon:x.finish', 'bankRecon:x.reopen']]
    ],
    rel: ['cheques', 'books', 'vouchers'] },

  { id: 'cheques', g: 'accounts', tiles: ['cheques'], icon: 'payments', pages: ['cheques'], t: 'Cheque register', by: ['fin.pdc.create', 'fin.pdc.edit'],
    kw: 'cheque register post-dated pdc cleared not cleared stale out of date deposit given back',
    sum: 'Cheques we gave and got, when the bank passed them, and post-dated cheques.',
    steps: [
      ['See where a cheque is', 'Tap Cheque register, then Cheques we gave or Cheques we got. Cleared shows the day the bank passed it; one older than 3 months is marked.'],
      ['Keep a post-dated cheque', 'Tap Add a post-dated cheque: who, its number and date, the amount and the account. Nothing goes into the books yet.'],
      ['When its date comes', 'You get a notice. Tap Deposited for one we got (a receipt is recorded), or enter the payment for one we gave.'],
      ['Given back or cancelled', 'Tap Given back or Cancel the cheque and say why.']
    ],
    ifs: [
      ['A cheque came back unpaid', 'Record it under Cheques returned.'],
      ['A button is missing', 'Add a post-dated cheque shows to people who keep cheques, such as the cashier and Accounts. When its date comes, Enter the payment shows to people who record receipts (cheques received) or payments (cheques we gave).', ['*right', 'cheques:x.new', 'cheques:x.hand_over']],
      ['Cheque date reached: enter the payment', 'When a post-dated cheque\'s date comes, it shows Cheque date reached: enter the payment: tap it to record the receipt or payment with the cheque\'s details filled in.'],
      ['What each status means: Post-dated cheque', 'Held: kept until its date. Deposited: a cheque received, entered as a receipt on its date. Paid: a cheque given, entered as a payment on its date. Came back: given back to the party. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['bank_recon', 'bounces', 'collect'] },

  { id: 'gst_returns', g: 'accounts', tiles: ['gst_returns'], icon: 'assignment', pages: ['gstReturns'], t: 'GST returns', by: ['fin.gst_return.post', 'fin.gst2b_line.edit'],
    kw: 'gst gstr-1 gstr-3b gstr-2b input credit itc set off challan json portal e-invoice irn e-way bill hsn reverse charge blocked',
    sum: 'GSTR-1 and GSTR-3B for a month, input credit against GSTR-2B, the set-off, challans, and the files for the portals.',
    steps: [
      ['Pick the month', 'Tap GST returns and pick the month (and our GSTIN when there is more than one).'],
      ['GSTR-1', 'Check the tables and any warnings, then tap File for the portal. Try the file in the portal\'s offline tool, file there, and tap Mark filed with the acknowledgement number.'],
      ['Input credit', 'Download GSTR-2B from the portal as a JSON file and bring it in. Bills with the same supplier, number and amounts match by themselves; match the rest by hand. Credit is taken only for matched bills.'],
      ['GSTR-3B', 'Shows the tax, the credit and how it is set off: IGST credit first, then CGST and SGST. What is left is paid in cash.'],
      ['Challans', 'Pay on the portal, then record the challan with each amount under its own head.'],
      ['Set off and file', 'The Accounts Manager taps Post the set-off, files on the portal and taps Mark filed.'],
      ['E-invoice and e-way bill', 'Tick the bills, make the file, upload it on the portal, and bring back its answer. The number and QR are printed on the bill.']
    ],
    ifs: [
      ['A filed return had a wrong GSTIN', 'Open Corrections in a month not filed yet, pick the document and enter the right one. A wrong value or tax needs a credit note instead.'],
      ['You file every quarter', 'Set the first month under Settings, Payments. The two first months then show the IFF file and PMT-06; the set-off is in the last.'],
      ['A bill is not in GSTR-2B', 'Its credit is held back. Ask the supplier to file it; it matches when a later GSTR-2B has it.'],
      ['The books differ from the return', 'Find a hand entry on a GST ledger, or a document dated in another month.'],
      ['Something changed after the set-off', 'Before filing, undo the set-off and post it again. After filing, correct it in a later month.'],
      ['The portal refuses the file', 'Note the line it names, correct the party, HSN or number, and make the file again.'],
      ['A bill is still unpaid 180 days after its date', 'Each night the input GST on the unpaid part is held back (rule 37) and shows in GSTR-3B; it comes back as the bill is paid. The interest on it is worked out on the GSTR-3B set-off: check it, tap Use this, or type the figure your CA gives in Interest.', ['gstReturns:x.use_this']],
      ['A button is missing', 'Bring in GSTR-2B, Match again, Match with our bill and Take the match off show to people who match the input credit. Post the set-off, Mark filed and Correct a document show only to the person allowed to post returns, usually the Accounts Manager; a quarterly filer posts the set-off in the quarter\'s last month. The e-invoice buttons (IRN, e-way bill number, the portal files) show to people who prepare e-invoices. The portal files need the branch\'s GSTIN.', ['*right', 'gstReturns:x.json', 'gstReturns:x.filed', 'gstReturns:x.bring_2b', 'gstReturns:x.match_2b', 'gstReturns:x.link', 'gstReturns:x.unmatch', 'gstReturns:x.post_setoff', 'gstReturns:x.am_new', 'gstReturns:x.transfer', 'gstReturns:x.irn', 'gstReturns:x.eway_no', 'gstReturns:x.einv_file', 'gstReturns:x.eway_file']],
      ['Settings that change this', 'Settings › payments: "GST: quarterly returns (QRMP) from this month, the first of a quarter, as 2027-01; none = monthly" files returns by quarter with IFF; "GST: bills to unregistered buyers of other states above this are listed one by one (₹)" sets the large B2C limit; "GST: e-invoices are needed (turnover above ₹5 crore)" opens the e-invoice files.']
    ],
    tips: ['Have your CA check the first month before filing.'],
    rel: ['bank_recon', 'expense_bills', 'finals'] },

  { id: 'tds_returns', g: 'accounts', tiles: ['tds_returns'], icon: 'content_cut', pages: ['tdsReturns'], t: 'TDS and TCS', by: ['fin.tds_challan.create', 'fin.tds_return.create'],
    kw: 'tds tcs challan deposit bsr interest form 140 form 143 certificate 26as tax statement kept back customer scrap declaration payment code',
    sum: 'Deposit TDS and TCS, make the quarterly return data, and follow the TDS customers keep back from us.',
    steps: [
      ['To deposit', 'Tap TDS and TCS. Each section shows what is due and by when, late ones first with the interest suggested.'],
      ['Record a challan', 'Pay on the tax portal, then tap Record a challan: the BSR code, the challan number, the date and the bank.'],
      ['Quarterly return', 'Pick the year and quarter. Put right what is missing (PAN, payment code, deposit), download the data, file it on the portal and tap Mark filed.'],
      ['Certificates', 'Download the certificate from the tax portal, give it to the party and enter its number under Certificate given.'],
      ['Kept back from us', 'On Collect enter the TDS the customer kept back. Bring in our tax statement here to see that they really deposited it.'],
      ['TCS set-up', 'Pick the goods on which TCS is collected, and the customers who gave a declaration.']
    ],
    ifs: [
      ['A challan was recorded wrongly', 'The Accounts Manager cancels it with a reason, as long as the quarter is not filed.'],
      ['A customer kept TDS back but it is not in the statement', 'Ask them for the challan and the certificate; they may have used a wrong PAN.'],
      ['The payment code is missing', 'Take it from the official list and enter it under Sections and payment codes.'],
      ['A button is missing', 'Record a challan, Match and Take the match off show to people in Accounts who look after TDS. Cancel this challan shows only to the Accounts Manager, not the Accountant. Certificate given shows to people who issue certificates. The TCS set-up (items and customers) is changed only by those allowed to keep it.', ['*right', 'tdsReturns:x.record', 'tdsReturns:x.cancel', 'tdsReturns:x.give', 'tdsReturns:x.match', 'tdsReturns:x.unmatch', 'tdsReturns:field.item', 'tdsReturns:field.customer']],
      ['Return data (Excel) and Statement for the party', 'Return data (Excel) gives the quarter\'s deductions in the layout of the return, to fill in the return utility. Statement for the party lists what was deducted from one party, to send them with the certificate.']
    ],
    tips: ['Deposit TDS by the 7th of the next month (30 April for March) to keep clear of interest.'],
    rel: ['expense_bills', 'collect'] },

  { id: 'fixed_assets', g: 'accounts', tiles: ['fixed_assets'], icon: 'precision_manufacturing', pages: ['fixedAssets'], t: 'Fixed assets', by: ['mdm.asset.create', 'mdm.asset.post'],
    kw: 'fixed assets machine building furniture computer vehicle capitalise cwip depreciation schedule ii useful life residual sold scrapped tag income tax block physical verification',
    sum: 'Keep the list of machines, buildings, furniture and other assets, their depreciation, and their sale or scrapping.',
    steps: [
      ['What we already had', 'Set the cut-over date in Opening balances first. Then add each old asset with its cost and the depreciation up to that date, or bring them from Excel. Their totals go into Opening balances.'],
      ['To capitalise', 'Capital goods billed (an expense bill or voucher to the capital goods ledger), and building work in progress, wait here. Tick the bill, freight and installation that make one asset and tap Make an asset.'],
      ['Post', 'Someone else in Accounts checks it and taps Post. Nothing counts until then.'],
      ['Depreciation', 'Pick the day, usually a month end, tap Work it out, look at it and save the run. Someone else posts it.'],
      ['Sell, scrap or write off', 'Open the asset. For a sale make the bill first, then pick it. The profit or loss is worked out and shown before you save.'],
      ['Asset schedule and income tax', 'See the cost and depreciation of each class for the year, compared with the ledgers, and the income-tax blocks beside them.'],
      ['Asset checks', 'Print the tags, start a check, scan each tag and say its condition. Close it: what was not scanned is recorded as not found.']
    ],
    ifs: [
      ['A run was posted wrongly', 'The Accounts Manager cancels the last run with a reason; a reversing entry is made. Then work it out again.'],
      ['A part was added to a machine', 'Tick its bill under To capitalise and tap Add to an asset.'],
      ['The useful life changed', 'Open the asset, tap Change life or method. It counts from the day you give; what is already posted stays.'],
      ['The register and the ledgers differ', 'An old asset is missing here or in Opening balances, or a voucher was made to the ledger directly.'],
      ['A button is missing', 'Add an asset we already had, Add a class, Save the run and Start a check show to people in Accounts allowed to keep assets. Post shows on a depreciation run to someone other than the person who saved it; Cancel this run on a draft, or on the latest posted run for the person who posts. Found and Scan a tag show to the people doing an open asset check.', ['*right', 'fixedAssets:x.add_opening', 'fixedAssets:x.save_run', 'fixedAssets:x.post', 'fixedAssets:x.cancel_run', 'fixedAssets:x.scan_found', 'fixedAssets:x.found', 'fixedAssets:x.new_check', 'fixedAssets:x.add_class', 'fixedAssets:x.add', 'fixedAssets:x.post_all']],
      ['Move', 'Move records an asset going to another branch, place, department or person, kept in its history. A branch with another GSTIN is refused: that is a supply and needs a bill.'],
      ['What each status means: Asset check', 'Open: assets are being ticked off. Closed: finished; what was not found is listed. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['What each status means: Depreciation run', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['What each status means: Fixed asset', 'Draft: entered; not capitalised yet. In use: capitalised; depreciated each run. Disposed of: sold or scrapped. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['In an asset check, Scan a tag opens the scanner: Use the camera, Take a photo of the code, or type the tag and tap Find.'],
    rel: ['opening', 'vouchers', 'finals'] },

  { id: 'period_end', g: 'accounts', tiles: ['period_end'], icon: 'event_available', pages: ['periodEnd'], t: 'Month and year end', by: ['fin.period_lock.edit', 'mdm.fiscal_year.close'],
    kw: 'month end year end lock period close year reopen accrual provision prepaid recurring reverse retained earnings carry forward',
    sum: 'Finish each month and close the year: lock what is done, spread prepaid expenses, move the profit to reserves.',
    steps: [
      ['Before you lock', 'Tap Month and year end and Before you lock on a month. It shows what is still to do; tap a line to open that screen.'],
      ['Lock', 'The Accounts Manager locks everything, or only sales or bank. Nothing dated in that month can then be posted there.'],
      ['Accruals', 'In a journal, fill Reverse by itself on. On that day it reverses itself.'],
      ['Recurring and prepaid', 'On a posted voucher tap Repeat every month, or here spread a prepaid expense over its months. Each one comes as a draft.'],
      ['Year end', 'When the year is over and the list is done, the Accounts Manager locks the year. Then someone in management closes it.']
    ],
    ifs: [
      ['The app has become slow after some years', 'On Year end, set aside a closed year that ended more than a year ago. Nothing is deleted and old reports still open; Bring the old years back undoes it.'],
      ['An entry was forgotten in a locked month', 'The Accounts Manager opens the month again with a reason, and locks it after.'],
      ['The auditor wants a change after closing', 'Management opens the year again with a reason; make the entry, lock and close again.'],
      ['A recurring voucher was not made', 'The reason is shown beside it and sent to Accounts. Put it right and tap Start again.'],
      ['A button is missing', 'Lock and Open again show to the Accounts Manager and the owner. Close the year, Open the year again and Bring the old years back show to the owner or GM; the person who locked the year does not close it. Spread a prepaid expense and Stop show to people who keep recurring vouchers; Post shows on a draft made by someone else. Open the new year shows to people allowed to set up years.', ['*right', 'periodEnd:x.unlock', 'periodEnd:x.lock', 'periodEnd:x.spread', 'periodEnd:x.stop', 'periodEnd:x.new_year', 'periodEnd:x.close_go', 'periodEnd:x.unlock_year', 'periodEnd:x.reopen', 'periodEnd:x.aside_back']],
      ['Take the lock off and Set years aside', 'A year that was locked can be opened again with Take the lock off (a reason) by the people who lock years, usually the Accounts Manager and the owner. Once years are closed and more than a year old, Set this year and those before it aside makes the books lighter: the old files stay as they were.'],
      ['What each status means: Recurring voucher', 'Active: a draft is made on its day each month. Stopped: stopped; nothing more happens by itself. Finished: its last month is done.']
    ],
    tips: ['The new year and its files are made by themselves. Work goes on from 1 April while last year is still being finished.'],
    rel: ['vouchers', 'finals', 'fixed_assets'] },

  { id: 'audit_room', g: 'accounts', tiles: ['audit_room'], icon: 'policy', pages: ['auditRoom'], t: 'Audit', by: ['fin.audit_engagement.invite', 'fin.audit_reply.create'],
    kw: 'audit auditor statutory query scrutiny audit trail edit log balance confirmation letter form 26 3cd caro audit pack',
    sum: 'Give the outside auditor access, answer queries, look for unusual entries, confirm balances and make the audit pack.',
    steps: [
      ['Give access', 'The owner or the General Manager taps Give an auditor access: name, firm, sign-in and the last day. Give the PIN yourself. The access ends by itself.'],
      ['Queries', 'The auditor raises a query, on an entry or a ledger. Accounts opens it, writes the answer and attaches the papers. The auditor closes it.'],
      ['Scrutiny', 'Tap a line to see the entries found: late, on a Sunday, round, in cash above the limit, without papers, twice. Tap the question mark to raise a query.'],
      ['Audit trail', 'Pick dates, a person or a kind of change. Check the whole edit log shows that nothing in it was changed.'],
      ['Balance confirmations', 'Pick the date, tick the parties, Prepare letters, then print or e-mail them. Record each reply; a difference needs its reason.'],
      ['Audit data and pack', 'Audit data has the figures for the tax audit report and CARO; write the company note beside each. Audit pack makes one Excel file of the year.']
    ],
    ifs: [
      ['The audit takes longer', 'Change the end date, or give the access again after it ended.'],
      ['The auditor must see one more screen', 'Show it to them: their access is fixed, so that it stays read-only.'],
      ['A party has no e-mail', 'Print its letter, or add the e-mail under Parties first.'],
      ['A button is missing', 'Raise a query shows to the auditor and to Accounts. Close the query shows to the person who raised it and to the auditor. On balance confirmations, Their balance and Record the reply show to Accounts once a confirmation has been sent.', ['*right', 'auditRoom:x.ask', 'auditRoom:x.close', 'auditRoom:x.their', 'auditRoom:x.reply']],
      ['Tick all and Send by e-mail', 'On Balance confirmations, Tick all ticks every party shown and Send by e-mail sends each its balance to confirm; parties without an e-mail get a letter to print.'],
      ['What each status means: Balance confirmation', 'To send: not sent yet. Sent: sent; waiting for the party\'s answer. Agreed: the party agrees with our balance. Differs: the party\'s balance is different: look into it.'],
      ['Settings that change this', 'Settings › audit › "Audit: round amounts are multiples of": entries in exact multiples of this amount are listed under Scrutiny as round amounts; "Audit: papers expected on vouchers from": vouchers of this amount or more with no paper attached are listed under Scrutiny.']
    ],
    tips: ['The limits of the scrutiny are under Settings, Audit.'],
    rel: ['finals', 'books', 'period_end'] },

  { id: 'budgets', g: 'accounts', tiles: ['budgets'], icon: 'savings', pages: ['budgets', 'budgetView', 'budgetForm'], t: 'Budgets', by: ['fin.budget.create', 'fin.budget.approve'],
    kw: 'budget actual variance cost centre committed awaiting approval over budget allow revise forecast capital',
    sum: 'Plan the year for the company or a cost centre, compare it with what was spent, and stop or warn before spending goes over.',
    steps: [
      ['Cost centres', 'Add a cost centre for each part of the business you follow, and tick The department\'s spending goes here on a department\'s own one. Vouchers and expense bills name the cost centre on each line.'],
      ['New budget', 'Pick the year and who it is for. Start empty, from last year\'s actual figures or from last year\'s budget.'],
      ['Fill it', 'Add ledgers and type the amount for the year; it is spread over twelve months. Month by month changes single months. Or fill it from Excel.'],
      ['Send for approval', 'The owner or the General Manager approves it or sends it back. Whoever prepared it cannot approve it.'],
      ['Budget and actual', 'Pick the month. See the budget, the actual, what waits for approval, what is left in the year and what the year may come to. Tap a ledger for its months.'],
      ['Over budget', 'When a voucher or an expense bill goes over, you are told. If it is refused, ask for it to be allowed; it is decided here.']
    ],
    ifs: [
      ['The plan changes', 'Open the approved budget and tap Revise. The revision takes its place when approved.'],
      ['It was allowed', 'Open the voucher or expense bill and post it again.'],
      ['A department head wants to see', 'They see the cost centres of their own department.'],
      ['A button is missing', 'New budget, Send for approval and Cancel show to people who prepare budgets. Add a cost centre shows to people who keep cost centres. Revise shows to the approver, the owner or GM.', ['*right', 'budgets:x.new', 'budgets:x.add_cc', 'budgetView:x.send', 'budgetView:x.revise', 'budgetView:action.cancel']],
      ['Moving budget from one ledger to another', 'On an approved budget, Move between ledgers takes an amount from one ledger, from a month you pick, month by month as far as each month holds, and gives the same months to another ledger of the same kind (expenses to expenses, income to income). Say why. The owner or General Manager approves it on the budget; until then nothing changes. The year\'s total stays the same, and every move stays listed on the budget and in the edit log. For bigger changes, Revise the budget instead.', ['budgetView:x.move']],
      ['What each status means: Budget', 'Draft: being prepared; nothing is posted or sent yet. Waiting for approval: waiting for someone to approve it (in Approvals). Approved: approved; spending is checked against it. Replaced: a revised budget took its place. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Off, warn or refuse, the year or up to the month, and the tolerance are under Settings, Budget.'],
    rel: ['finals', 'vouchers'] },

  { id: 'borrowings', g: 'accounts', tiles: ['borrowings'], icon: 'real_estate_agent', pages: ['borrowings', 'borView', 'borForm'], t: 'Loans', by: ['fin.borrowing.create', 'fin.borrowing.approve', 'fin.borrowing_txn.post'],
    kw: 'loan borrowing bank term vehicle director emi instalment interest principal prepayment rate drawdown overdue tds',
    sum: 'Loans taken and loans given: what is owed, the instalments, the interest and the entries behind them.',
    steps: [
      ['Add a loan', 'Enter the lender, the amount, the interest and how it is paid back. Show the instalments compares them with the lender\'s letter. Attach the letter.'],
      ['Approval', 'The owner or the General Manager opens the loan and approves it. Its ledger is made by itself.'],
      ['Loan received', 'Enter the day, the amount and any charges kept back. Someone else in Accounts posts it; the instalments then appear.'],
      ['Pay an instalment', 'The next instalment is filled in. Change the principal and interest to what the lender took, give the bank reference and save. Someone else posts it.'],
      ['Interest', 'At the month end pick the day under Interest and tap Book this interest. Someone else posts it. What was not booked is booked when an instalment is paid.'],
      ['Early payment, new rate, closing', 'Pay back early or enter a new rate: choose what stays the same, the instalment or their number. When nothing is owed, close the loan.']
    ],
    ifs: [
      ['The loan is older than DigiTrans', 'Tick We had this loan before DigiTrans. Nothing is posted: enter the same amount under Opening balances.'],
      ['A wrong entry was posted', 'Open the loan and tap Undo the last entry; give the reason.'],
      ['We gave the loan', 'Tap Given at the top. It works the same way round the other side: enter the TDS the borrower kept back; Write off what will not come back.'],
      ['The lender is a director or another person', 'Add them as a vendor with the PAN and pick the TDS on interest.'],
      ['A button is missing', 'The entry buttons (Loan received or given out, Instalment received, Interest, Write off) show on an approved loan to people in Accounts who make entries. Post shows to someone other than the person who made the entry. Undo the last entry shows only for the latest posted entry.', ['*right', 'borView:x.give', 'borView:x.get_in', 'borView:x.write_off', 'borView:x.interest', 'borView:x.entries', 'borView:action.post', 'borView:x.undo', 'borrowings:x.post_all', 'borrowings:x.int_make']],
      ['Post all', 'Post all posts every interest entry worked out for the month in one go; each loan\'s entry is still raised and posted by different people.'],
      ['What each status means: Loan', 'Draft: being prepared; nothing is posted or sent yet. Approved: approved; no money drawn yet. Active: money drawn; instalments and interest running. Closed: repaid in full. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['What each status means: Loan entry', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['Reminders of instalments', 'Each night, instalments falling due within the days set (7 to start with), and any that are late, are reminded to Accounts once.'],
      ['Settings that change this', 'Settings › payments › "Loans: no cash from this amount (Income-tax Act 2025, sections 185 and 188)": a loan taken or repaid at or above it must go through the bank.']
    ],
    tips: ['Overdraft and cash credit are bank accounts; their interest comes from the bank statement.', 'Loans of ₹20,000 or more are not taken or paid back in cash.'],
    rel: ['finals', 'period_end', 'tds_returns'] },

  { id: 'investments', g: 'accounts', tiles: ['investments'], icon: 'trending_up', pages: ['investments', 'ivView', 'ivForm'], t: 'Investments', by: ['fin.investment.create', 'fin.investment.approve', 'fin.investment_txn.post'],
    kw: 'investment fixed deposit fd mutual fund shares bond dividend interest maturity gain market value provision units',
    sum: 'Fixed deposits, mutual funds, shares and bonds: what they cost, what they are worth, their income and the gains on sale.',
    steps: [
      ['Add an investment', 'Pick the kind and enter the bank, fund or company. A deposit needs its interest, how it is paid and the day it matures. Attach the receipt.'],
      ['Approval', 'The owner or the General Manager opens it and approves it.'],
      ['Buy', 'Enter the day, the units and the amount with the bank reference. Someone else in Accounts posts it.'],
      ['Income', 'At the month end tap Interest and Book this interest. When money comes, tap Interest received or Dividend received, with the TDS kept back.'],
      ['Market price', 'Enter the price of one unit at the month or year end. A fall on one to be sold within a year is booked by itself.'],
      ['Sell or redeem', 'Enter the units or the principal, the interest and TDS with it. Gains lists every sale for the income-tax working.']
    ],
    ifs: [
      ['We had it before DigiTrans', 'Tick We had this before DigiTrans. Nothing is posted: enter the same cost under Opening balances.'],
      ['The deposit was broken early', 'Redeem it with the interest the bank paid. What was booked too much is taken back by itself.'],
      ['TDS was kept without any payment', 'Enter Interest received with the same amount as interest and as TDS.'],
      ['A button is missing', 'Buy and the other entries show on an approved investment to people in Accounts who make entries. Post shows to someone other than the person who made the entry. Undo the last entry shows only for the latest posted entry.', ['*right', 'ivView:x.buy', 'ivView:x.entries', 'ivView:action.post', 'ivView:x.undo', 'investments:x.post_all', 'investments:x.int_make']],
      ['What each status means: Investment', 'Draft: being prepared; nothing is posted or sent yet. Approved: approved; not bought yet. Active: held; income and interest running. Closed: sold or matured in full. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['What each status means: Investment entry', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['TDS kept back is matched with the tax statement under TDS and TCS.'],
    rel: ['borrowings', 'finals', 'period_end'] },

  { id: 'consol', g: 'accounts', tiles: ['consol'], icon: 'hub', pages: ['consol'], t: 'Consolidated accounts', by: ['fin.consol_entity.create', 'fin.consol_entity.approve'],
    kw: 'consolidated group accounts subsidiary associate joint venture goodwill minority interest elimination balance sheet',
    sum: 'One balance sheet, profit and loss and cash flow for this company and the group companies kept here.',
    steps: [
      ['Link the companies', 'On Group companies, link each company kept here and the party it trades as, in both companies.'],
      ['Set-up', 'Add each company: how it is taken in, our share, from when, what the shares cost, and its capital and reserves on that day.'],
      ['Approval', 'The owner or the General Manager approves it. Until then it is not taken in.'],
      ['Read the statements', 'Pick the dates. What was sold, owed and lent within the group is taken out.'],
      ['Worksheet', 'Each line by company, what was adjusted, and the group. Taken out and adjusted lists every entry.'],
      ['Adjustments', 'For dividends within the group, goodwill impaired or other policies, add an adjustment by line. Someone else approves it.']
    ],
    ifs: [
      ['Group balances do not agree', 'The difference is shown and stays in other current assets or liabilities. Agree it with the other company\'s Accounts and enter what is missing on either side.'],
      ['A company is not in DigiTrans', 'It is not in these accounts. Add its figures outside, or keep it here as a company.'],
      ['Our share changes', 'Change the company under Set-up and have it approved again. Ask the auditor how to show the change.'],
      ['A button is missing', 'Add a company and Add an adjustment show to the Accounts Manager. A draft adjustment is changed by them and approved by the owner or GM, who see the approve button.', ['*right', 'consol:x.add', 'consol:x.new_adj', 'consol:action.edit', 'consol:action.cancel', 'consol:icon.check_circle:csApprove']],
      ['What each status means: Consolidation adjustment', 'Draft: being prepared; nothing is posted or sent yet. Approved: approved; it can go ahead. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['What each status means: Company in the consolidated accounts', 'Draft: being prepared; nothing is posted or sent yet. Approved: included in the consolidated accounts. Stopped: left out from now on.']
    ],
    tips: ['Nothing is posted: the statements are worked out each time.'],
    rel: ['finals'] },

  { id: 'mis', g: 'reports', tiles: ['mis'], icon: 'query_stats', pages: ['mis'], t: 'Management reports', by: ['rpt.monthly_fact.view'],
    kw: 'report dashboard mis trend month sales purchases profit margin stock receivable customer item compare',
    sum: 'The figures of each month beside last month and last year, split by customer, item, ledger and more.',
    steps: [
      ['This month', 'Each card is one figure: this month, last month, the same month last year and twelve months. Tap a card to look closer.'],
      ['Look closer', 'Pick what to show, what to split it by and the months. Print it or take it to Excel.'],
      ['Keep a view', 'Keep this view saves it under a name. Others may see it, if you tick it.']
    ],
    ifs: [['Months are missing', 'Tap Work them out, once.'], ['Something was changed today', 'Tap Work this month out again; else it is done at night.']],
    tips: ['You see only the figures whose records you may see.'],
    rel: ['finals', 'registers'] },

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
    sum: 'Everything waiting for you to check, under a heading for each kind: parties, item tax rates, GST rates of HSN/SAC codes. You see only the headings you may check; every check is recorded against you.',
    steps: [
      ['Open the list', 'Tap Verify. Under Parties, the parties waiting are listed with who added them and any missing documents; the other headings list items, codes, bank details and declarations waiting, each with Open and, where it can be done there, its check button.'],
      ['Check the documents', 'Open each document with Retrieve and compare it with the details. Under each, The file shows what was read from it; tick each check: the name, the right document, the number, the GST portal, the bank details. What the file showed already is ticked: still look.'],
      ['Verify', 'Tap Verify once every check is ticked. The party is then ready for business.']
    ],
    ifs: [
      ['A document is missing', 'The party cannot be verified until it is added, or a waiver is approved by top management.'],
      ['I added or changed this party', 'Someone else must verify it. That covers a party you added, and one whose name, legal form, GST number, PAN, address, bank account or documents you changed since it was last verified; changing only a phone or e-mail does not count. The other people who verify are told. If you changed it, you can still tap Send back.'],
      ['Something does not match', 'Tap Send back and say what needs correcting. The person who added the party is told, and while it is sent back they can correct everything on it, even if their role cannot otherwise change a party. If they have left, those who keep the parties are told instead. Once it is corrected and saved, or the right document is uploaded, it comes back to you.'],
      ['"Retrieve" is missing', 'Opening a party\'s file needs the right to see party documents. Ask whoever looks after users (your Super admin).', ['verifyParties:action.retrieve']],
      ['Tax checked', 'Under Item tax rates and GST rates, Tax checked marks an item\'s or a code\'s GST as checked by Accounts; until then it cannot be billed. Whoever added the item, or changed its HSN/SAC code or GST rate, cannot check it: someone else does.'],
      ['Checking the GST number on the portal', 'Beside Checked on the GST portal, Look it up on the GST portal (GSTIN copied) opens the portal\'s search with the GST number copied: paste it, type the captcha, and tick only when the registration shows Active. The portal asks for a captcha, so DigiTrans cannot look it up by itself.']
    ],
    rel: ['party'] },

  /* ---------------- masters ---------------- */
  { id: 'party', g: 'masters', tiles: ['party'], icon: 'groups', pages: ['parties', 'partyForm', 'creditGroups', 'kinds'], t: 'Parties (customers and vendors)', flow: 'party',
    kw: 'party trade name legal name customer vendor gst pan address phone email contact credit limit payment days tds msme documents waiver duplicate',
    sum: 'One record for every business you deal with. A party can be a customer, a vendor or both.',
    steps: [
      ['Start', 'Tap Parties, then New. Say whether it is a customer, a vendor or both.'],
      ['Enter the details', 'Trade name (as they are known) and legal name (as on their GST or PAN; printed on documents), legal form, GST registration and number, PAN and their business.'],
      ['Address and contacts', 'Choose the country first: it sets the dialling code and address format. Add the party\'s own phones and emails. Under Contact people, add each person you deal with there: name, designation, what they deal with (sales, purchase, accounts, dispatch) and their mobile and email; star the main one. Documents sent by e-mail go first to the person who deals with them.'],
      ['Attach the documents', 'GST certificate (or no-GST declaration), PAN card and, for vendors, a cancelled cheque. PDF or photo, up to 5 MB each.'],
      ['Save', 'The GST number is checked: a party with the same GST number is a duplicate. Then Accounts verifies it.']
    ],
    ifs: [
      ['The party has no PAN or another document', 'Tap No document? Ask for a waiver and say why. The CEO, GM or owner decides in Approvals.', ['partyForm:msg.docs_missing']],
      ['A party with the same details exists', 'The same GST number means the same party: use that one. A party that shares only its PAN, phone or e-mail with another but has a GST number of its own is saved as a separate party: one business registered in several states (each registration its own party, so a bill goes to the right one) or a proprietor with several businesses. For a company, LLP, partnership or the like you are warned, so check it is not the same one; a proprietor is not warned. Without a GST number on either party, a shared PAN, phone or e-mail is still a duplicate: use that one, unless it really is a separate business.'],
      ['Credit limit, payment days, TDS', 'These are set by Accounts.', ['partyForm:pt.add']],
      ['Group companies or branches should share one limit', 'Accounts makes one under Parties › Shared credit limits and adds the customers. Each bill is checked against what all of them owe together, and against the customer’s own limit when it has one.', ['parties:cg.title', 'partyForm:field.credit_group', 'creditGroups:cg.new', 'creditGroups:field.credit_limit']],
      ['I can change only the phones and emails', 'Your access allows saving contacts only.'],
      ['A document has expired', 'Mark a document that runs out with This document expires and its Valid until date. The party is e-mailed before and on that date. Once it has expired, new bills to them are stopped or only warned, as Settings says; what is already billed carries on. Upload the renewed document to start again, or tap Ask to carry on: a manager allowed by Settings decides in Approvals.', ['partyForm:dx.expires_on', 'partyForm:dx.ask']],
      ['Bank account, and the checks at entry', 'Add the party\'s bank account under Bank accounts, typing the number twice. The GST number, the PAN against the legal form, and the numbers on the GST certificate, PAN card and cheque are checked as you save. Files are read to see that they show the same; a difference is a warning. If Accounts sends the party back, the reason shows at the top: correct it and save.', ['partyForm:pv.account_again']],
      ['It says a party with the same name already exists', 'A new customer or vendor whose trade or legal name matches a party already there (ignoring capitals, spaces and punctuation) is not saved at once: open that party instead (and add the customer or vendor role there), or say it is a different business and a separate party is made. Two parties with the same name are easy to mix up on bills and payments, so add the town to the name if they really differ.', []],
      ['Taking the list to Excel', 'Download for Excel (CSV) saves the parties you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.', []],
      ['WhatsApp and Add a payment term', 'Tick WhatsApp on a mobile that has it: messages and reminders open WhatsApp on that number. Accounts can add a missing payment term with Add a payment term beside Payment days (any number of days from the bill date or month end).'],
      ['What each status means: Customer', 'Prospect: not bought yet. Active: can be billed. Inactive: no new bills; can be archived.'],
      ['What each status means: Party', 'Active: in use. Inactive: no longer in use; kept for the records. Merged: a duplicate set aside; it no longer shows in lists.'],
      ['Settings that change this', 'Settings › general: "Levels that may let business with a party carry on although a document has expired (people with the right to decide it)" decides who may grant Ask to carry on; "Read the text of uploaded party documents (GST, PAN, cheque) to check them against what was entered: Google Drive reads photos and PDFs inside this account" makes the file chips (number matches, differs, not found); "Days before a document expires to remind the party and the staff (0 = only on the day)" sets when those reminders go.'],
      ['A file says Not read yet or Could not be read', 'The app reads a GST certificate, PAN card or cheque by itself after it is saved; if that did not finish, the file shows Not read yet, and a poor scan shows Could not be read. Tap Read the files again under the documents to read them now. A file that still cannot be read is checked by eye: open it with Retrieve.', ['partyForm:pv.read_again']],
      ['Their kind of business is not in the list', 'The kinds of business are a starting list that comes with DigiTrans, not a government one, so add yours. On the party form tap Add a kind of business under the field, type the name and, if you like, a group (blank puts it under Our own); it is added and picked at once. Parties › Kinds of business lists them all with how many parties have each: add, rename, move to another group, or stop using one (parties that have it keep it). A name already in the list is refused. In an Excel import, a kind not in the list is added by itself when the person importing may add kinds, and the check says which. The Super admin and the Sales manager may add kinds; others through Users › Access.', ['parties:kd.title', 'kinds:kd.rename']]
    ],
    rel: ['verify_parties', 'imports'] },

  { id: 'item', g: 'masters', by: ['mdm.item.create', 'mdm.item.edit', 'mdm.item.tax.edit'], tiles: ['item'], icon: 'inventory_2', pages: ['items', 'itemForm'], t: 'Items', flow: 'setup',
    kw: 'item product service hsn sac gst rate selling price mrp lowest price unit bag box drum conversion sell in category barcode item type',
    sum: 'Every product, material and service the company buys or sells.',
    steps: [
      ['Start', 'Tap Item, then New.'],
      ['Basic details', 'Name, item code, category, unit and HSN/SAC code.'],
      ['Other units', 'Sold in a bag, box or drum? Tap Add a unit, pick it and say how many of the unit it holds (1 BAG = 50 KGS). Then choose Sell in.'],
      ['Tax', 'Take the GST rate from the HSN code (the usual case). Accounts checks it and taps Approve before the item can be billed.'],
      ['Prices', 'Selling rate, MRP and the lowest price allowed.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['The item has its own GST rate', 'Untick Take the GST rate from the HSN code and give its rate.', ['itemForm:field.tax_follows_hsn']],
      ['Billing in bags, pricing in kg', 'A bill line can be in bags; the screen shows how many kg it is. Rates, the MRP and the lowest price on the item are per unit (kg).'],
      ['The bag now holds a different amount', 'Change the number on the item. Bills already made keep the amount they were made with.'],
      ['Some boxes are missing or greyed', 'Tax boxes are for Accounts and price boxes for people who set prices; others see them greyed. Save shows only to people who keep the items or check their tax; someone who only keeps the price list changes prices with Change prices.', ['itemForm:field.rate']],
      ['The item has more than one barcode', 'Enter the main Barcode, and any more under Other barcodes, separated by commas: a box, a pack, the maker\'s new code. Typing or scanning any of them in an item box finds the item. A barcode can belong to one item only: the save says which item already has it.', []],
      ['Changing many prices at once', 'On Items, Change prices raises or lowers the selling rate of every active item in a category (or every category) by a percentage, rounded to ₹1, ₹5, ₹10 or to the paisa. See the new prices first: an item whose new rate would fall below its lowest price, or whose rate with GST would pass its MRP, is left as it is and listed with the reason. Then Change these prices. Only people who keep the price list see the button; the change is in the edit log. See the new prices stays grey until a percentage is typed.', ['items:rp.apply', 'items:rp.preview']],
      ['It says there is already an item with this name', 'A new item whose name matches one already in the list (ignoring capitals, spaces and punctuation) is not saved at once: the app shows the item there so you can use it instead. If it really is a different item, say so and it is added. Two items with the same name are hard to tell apart on bills, so give it a clearer name if you can.', []],
      ['Adding an item like one already there', 'Open the item that is most like the new one and tap Copy as a new item. The form fills with its category, units, HSN code and GST, and prices (when you keep prices). Give it its own name (and barcode) and save: it is a new item, and the one you copied from is not changed. Accounts checks the tax of the new item as usual. The button shows for people who keep the items.', ['itemForm:it.copy']],
      ['Taking the list to Excel', 'Download for Excel (CSV) saves the items, with their GST and rate you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.', []],
      ['Raw material, goods for resale or finished goods', 'Pick the Item type on the item: raw material, component, packing, semi-finished, finished goods, goods for resale and more (services have none). Items has an Item type list to show one kind only, and the Items template in Import from Excel has an Item type column (blank = goods for resale).'],
      ['Lowest price without approval', 'A new item asks for it, and so does an item opened by someone who keeps the lowest price (the Super admin, the Accounts Manager, the Accountant and the Finance Controller). It is the least price staff may sell the item at on their own, before GST. It cannot be above the rate. A bill made in this app is not held for it: it is kept for when the item is sold where prices are approved.', ['itemForm:app.floor_price']]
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
      ['The new rate applies from today or a day already past', 'Enter it as the New rate with that day and Save: it becomes the current rate at once and every item following the code takes it. Bills made before keep the rate they had; correct one with a credit note if it was wrong. A date to come keeps it as the next rate until that day.', []],
      ['Marking a code as reverse charge', 'Tick Reverse charge: the buyer pays the GST on this code for a code notified so (for example raw cashew nuts, HSN 0801, from an agriculturist). On an expense bill for such goods, tick GST under reverse charge (we pay it).']
    ],
    rel: ['item'] },

  { id: 'categories', g: 'masters', tiles: ['categories'], icon: 'category', pages: ['categories'], t: 'Item categories',
    kw: 'category purchase class ledger gst credit details attributes fssai ins halal drug schedule grade storage defaults',
    sum: 'Group items, and set the purchase class and ledger for each group.',
    steps: [
      ['Start', 'Tap Item categories, then New. Give the name and the category it sits under.'],
      ['Purchase class and ledger', 'Pick the purchase class and the usual purchase ledger. Tick No GST credit for things such as food and vehicles.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['Nothing can be changed', 'Only people who keep the items add or change categories. Others see them read-only.', ['*right', 'categories:field.name']]
    ],
    rel: ['item', 'departments'] },

  { id: 'imports', g: 'masters', tiles: ['imports'], icon: 'upload_file', pages: ['imports'], t: 'Import from Excel', flow: 'party',
    kw: 'import excel upload template parties items employees designations opening',
    sum: 'Bring in many parties, items, opening dues and other masters at once from an Excel file.',
    steps: [
      ['Download the format', 'Choose what to import and tap Download the Excel format.'],
      ['Fill it in', 'One row per record. Keep row 2 (the column keys) as it is.'],
      ['Attach and check', 'Attach the filled file. Every row is checked exactly as a normal save would check it.'],
      ['Correct or import', 'Rows with errors show what to correct. Tap Import the correct rows.']
    ],
    ifs: [
      ['What each format carries', 'Each format has a column for the fields of its screen: parties with their country, GST number and PAN, MSME, mobile, e-mail, address and bank account (customers also the segment, price list, payment terms and credit limits; vendors Accounts\' payment terms and TDS with a lower-deduction certificate); items with their units, HSN/SAC, GST, prices and barcodes; categories with their purchase class and ledger; branches; opening dues; fixed assets with their cost and depreciation up to the cut-over date. The Choices sheet lists what each column accepts, and the note under each caption says how to fill it.'],
      ['A party outside India', 'Fill Country (a code such as AE, or the name) and State or region outside India, with the postal code; State and PIN code are needed only in India. Give the mobile with its country code.'],
      ['Dates, phone numbers and codes in the file', 'The How to fill sheet gives each column\'s type: number, whole number, date, yes or no, or text with the most characters it takes. The rows to fill are text cells, so a PIN code, phone or account number keeps its leading zero; type dates as dd-mm-yyyy. A date Excel has turned into a date is read correctly whatever it shows. A value that does not fit its column is reported on its row and nothing of that row is saved.']
    ],
    rel: ['party', 'item'] },

  /* ---------------- people & HR ---------------- */
  { id: 'registers', g: 'reports', tiles: ['registers'], icon: 'summarize', pages: ['registers', 'register'], t: 'Reports',
    kw: 'register registers report reports print csv excel day book journal voucher receipts payments cash bank gst gstr-1 gstr-3b output input itc blocked rule 37 gstr-2b tds credit notes audit ageing dues overdue msme fixed asset depreciation written-down budget actual reconciliation statement expense bills',
    sum: 'Ready-made reports for checking, filing and audit, in groups: Books, Tax, Money and dues, Assets and budgets, Banking, Bills and Checks.',
    steps: [
      ['Pick a report', 'Tap Reports and choose one under its group: Books, Tax, Money and dues, Assets and budgets, Banking, Bills or Checks.'],
      ['Filter', 'Set the dates (From and To, or As on) and, where offered, the customer, vendor, party, cash or bank account, kind, status, class, place, year, cost centre or ledger, then Find.'],
      ['Print or download', 'Print it, or tap Download and choose Excel, PDF or CSV.']
    ],
    ifs: [
      ['Excel or PDF', 'Download opens a small menu. Excel saves the rows shown as a spreadsheet: amounts are numbers and dates are dates, so you can add them up, and the totals come as the last rows. PDF makes the report on the company letterhead with the same filters and the totals, from the server, so it takes a moment (up to 2,000 rows; Excel has them all). Both follow the dates and filters you last chose with Find. CSV is a plain text file of the same rows and totals, for other programs; Excel opens it too, but it keeps no number or date formats.', []],
      ['The books: 15.01 to 15.03', 'Under Books: 15.01 Day book lists every journal of the period with its type, the document behind it, the narration and its debits and credits; each journal balances, so the debit and credit totals are the same. 15.02 Voucher register lists vouchers and expense bills with the party, amount, status, who raised and who posted each, with totals by status (drafts, waiting for approval, posted and cancelled are never added together). 15.03 Receipts and payments is read from the books: every entry on a cash or bank account (receipts, vendor payments and refunds, refund vouchers, vouchers, loans, investments, donations, GST and TDS challans, cheques returned and the rest), by account, with the net and a total for each account, so the net of each account is the movement of its ledger less transfers between your own accounts, which are left out; a reversal shows as its own entry, and TDS a customer kept back is not money received. 15.01 and 15.02 show to people who may see journals and vouchers; 15.03 to those who may see receipts or payments, each seeing only the kinds they may see (receipts, payments, refund vouchers, vouchers; other entries only with the right to see journals).', []],
      ['GST by bill: 15.04 and 15.05', 'Under Tax, 15.04 Output GST by bill lists each bill, and each credit note that reduces GST (as minus), with its GSTR-1 table: 4A B2B to registered customers, 5 B2C large, 6A exports, 7 the other bills to unregistered customers, 8 nil rated and exempt lines, 9B credit notes; the totals come per table and in all. 15.05 Input GST by bill lists each posted expense bill with the vendor\'s GSTIN and the credit for GSTR-3B: eligible IGST, CGST and SGST, as 4(A)(5) all other or 4(A)(3) reverse charge; blocked credit (lines marked blocked, section 17(5)), shown as Blocked or Partly blocked; what the 180-day rule (rule 37) holds back for a bill still unpaid; and whether GSTR-2B of the bill\'s month matched it (Not checked until GSTR-2B for that month is brought in on GST returns). Check both against the portal before filing.', []],
      ['Dues, assets, budgets, banks and expense bills: 15.06 to 15.10', '15.06 Receivables and payables by age (Money and dues) shows, as on a date, what each customer owes and what you owe each vendor, by how many days past the due date: not yet due, 1–30, 31–60, 61–90, 91–180 and over 180 days, with money received or paid not yet set against a bill as On account; on a past date each bill is worked out from what was set against it up to then. It is the same ageing as Statements and ageing. Bills of micro and small suppliers more than 45 days old are marked MSME. The totals come per side, never both together; people who may see receipts see what customers owe, people who may see payments see what is owed to vendors. 15.07 Fixed asset register (Assets and budgets, with fixed assets switched on) lists each asset with its class, place and the day it was put to use, its cost, depreciation to date and written-down value as on a date, by the same rules as the asset schedule; at the year end the totals per class are the schedule\'s closing figures. 15.08 Budget and actual (with budgets switched on) gives, for a year and the company or a cost centre, each ledger\'s approved budget from April to the month of the date, the actual, what is left and the share used; it is the same as the Budget and actual screen. 15.09 Bank reconciliation status (Banking) gives each bank account as on a date: the book balance, the statement balance, cheques not yet presented, money not yet credited, statement lines not in the books, what is left from before the first statement, the difference and the last reconciliation finished; an account with no statement shows its book balance only. 15.10 Expense bills by vendor and ledger (Bills) lists posted expense bills with taxable value, GST, TDS, total owed to the vendor, paid and due, with totals per vendor and per ledger.', []]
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
      ['Telling our systems apart in the browser (Browser tab)', 'Name on the browser tab names this system on the tab and in bookmarks (blank: the company\'s name). Upload an icon, or Make it from the logo, puts a small square picture on the tab; Remove the icon gives the tab back to Google\'s icon. Pages opened after saving show them. The icon is kept in Drive so that anyone with its link can see it, as a browser needs to show it. Make it from the logo shows once there is a logo; Remove the icon once there is an icon.', ['company:tab.from_logo', 'company:tab.remove']]
    ] },

  { id: 'job_roles', g: 'admin', by: ['mdm.role.switch'], tiles: ['job_roles'], icon: 'badge', pages: ['jobRoles'], t: 'Job roles: switch them on and off',
    kw: 'job role roles switch on off rights permissions catalogue department module accountant cashier tax',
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
      ['A role has few rights', 'Some job roles belong to modules whose screens come in later drops. They gain those rights automatically when the screens arrive.']
    ],
    tips: ['Sensitive rights (users and roles, the edit log, settings) are never given by a job role\'s module; only named roles carry them.'],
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
      ['A button is missing', 'New and edit show only to people who look after users, usually your Super admin. People in other group companies shows to people who give access, once there is more than one company. On Access, Update under Dashboards stays grey until you write why.', ['*right', 'users:action.new', 'users:co.others', 'access:action.update']],
      ['Finding a person, and who has not signed in', 'Type a name, a sign-in or a role in the search box on Users: only the people it matches stay. Under each person you see when they last signed in, or Not signed in yet: give those people their one-time PIN again if they have lost it.', []],
      ['No edit, PIN or Access button on a person', 'You look after only people whose every role is below your own level: the owner, the General Manager, the Super admin and anyone else at your level or above are changed by the Super admin (an owner looks after everyone but the Super admin). So you cannot give them a new one-time PIN, switch them off or change their access. The same rule decides the roles you can tick when you add or edit someone: a role at your level or above is not offered. Dashboards shows in place of Access to people who set dashboards but do not give access.', ['users:dash.card_title']]
    ],
    rel: ['signin'] },

  { id: 'settings', g: 'admin', tiles: ['settings'], icon: 'tune', pages: ['settings'], t: 'Settings and approval limits', flow: 'approvals',
    kw: 'settings options approval limits tiers level role amount future date',
    sum: 'How the company works: the options that switch steps on or off, and who approves up to what amount.',
    steps: [
      ['Open Settings', 'Settings are grouped by area: documents, TDS, customer payments, payments, sales, budget, audit, general.'],
      ['Change a setting', 'Change the value. Give a future date to make it start later.'],
      ['Approval limits', 'Under Approval limits, set tiers per kind of approval: up to what amount each level or role approves. Add a tier as needed.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['Finding a setting', 'Type a word in the search box at the top of Settings: only the settings whose wording has it stay on screen, and typing a group\'s name (payments, TDS, budget) shows that whole group. Values you have already changed stay as they are while you search. Under general, "Keep nightly backups for (days)" sets how long the nightly copies are kept, and "Send morning reminders (bills to pay, overdue customers)" turns the morning reminders on or off.', []],
      ['Who changed a setting', 'A setting someone here has changed shows who changed it last and when. Tick Only the ones changed here to see just those: the rest still have the values DigiTrans set up. The edit log has every change with the value before and after.', ['settings:settings.only_changed']]
    ],
    rel: ['approve', 'departments'] },

  { id: 'departments', g: 'admin', tiles: ['departments'], icon: 'corporate_fare', pages: ['departments'], t: 'Departments',
    kw: 'department head approval categories non catalogue',
    sum: 'For each department: its head.',
    steps: [
      ['Department head', 'Pick the head.'],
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
      ['Move to archive and Bring back on a record', 'A party, item or document that is finished shows Move to archive on its own screen (a party or item must be set inactive first, with no dues). An archived record opens read-only with Bring back.'],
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
    kw: 'group company subsidiary holding related party branch switch company add company another company sister concern inter-company link trade',
    sum: 'Related companies (for the related-party register), the company\'s own branches, and group companies kept in this DigiTrans.',
    steps: [
      ['Group companies', 'Add each related company with its relation, share held and the party it trades as.'],
      ['Branches', 'Add each branch with its address and GST number.'],
      ['Keep a group company here', 'The Super admin taps Add as a company here on a group company (or Add a group company here). It is set up like the company you are in: chart of accounts, settings, number formats from 1 and rules. Its books, people and documents stay apart.'],
      ['Switch company', 'Someone with a role in more than one company sees the switch button at the top of Home. Tap it and pick the company: everything you see and save is then that company\'s. The next sign-in opens the company you last worked in.'],
      ['People in both', 'On Users, People in other group companies lists the others. Tap Give roles here: the same person, with the same sign-in, gets roles in this company too. Their roles in each company are separate.'],
      ['Linking them for consolidated accounts', 'For consolidated accounts, link each group company kept here on both sides: edit the group company and pick it as the Company in this DigiTrans, with the party it trades as.']
    ],
    ifs: [
      ['Someone should not see the other company', 'Give them no role there. A person sees only the companies where they hold a role.'],
      ['The GST rates or kinds of business', 'These are kept for the whole group, so a change shows in every company.'],
      ['A button is missing', 'Add a group company here and the company link show to people who keep the group companies. Add as a company here shows to the two Super admins only. Work in this company shows only for companies where you have a role.', ['*right', 'groups:co.add_as', 'groups:co.add', 'groups:co.go', 'groups:app.company_here', 'branches:field.name']]
    ] }
  ,{ id: 'dashboards', g: 'mywork', tiles: ['dash_sales', 'dash_accounts', 'dash_mgmt'], icon: 'dashboard', pages: ['group', 'dash', 'dashPeople', 'dashFor'], t: 'Dashboards', flow: 'mywork',
    kw: 'dashboard dashboards kpi cards widgets figures at a glance arrange hide show move up down padlock lock locked defaults sales accounts management people',
    by: ['mdm.user_widget.create'],
    sum: 'Your department at a glance: cards with the figures and short lists that matter to your work, each opening its own screen. Arrange them as you like.',
    steps: [
      ['Open your department', 'Tap your department on Home: Sales, Accounts or Management. It opens on its dashboard; there are no separate dashboard tiles. The department\'s tasks are below the cards, under Work in, for example Work in Sales. Each card shows a figure, a short list or a chart, worked out by the same screens you already use, so the two always agree.'],
      ['Tap a card to open its screen', 'Tap a card\'s name (Open the screen): the screen behind it opens, already filtered, for example Bills overdue opens Bills at Overdue. On a list card, {n} more opens the rest.'],
      ['Arrange', 'Tap Arrange. Switch a card off to hide it, and move cards with Move up and Move down. Then tap Save. Your choice is kept for you alone; tap Cancel to leave without saving.'],
      ['Back to my defaults', 'In Arrange, tap Back to my defaults: your own choices on this dashboard are cleared, and the cards your role starts with come back in their usual order. Cards locked for you stay as they were set.']
    ],
    ifs: [
      ['A card is missing', 'A card shows only when you may open the screen behind it and its module is on. A department where no card is yours opens on its tasks alone. Ask whoever looks after users (your Super admin) if you need it.'],
      ['A padlock on a card', 'The Super admin or the General Manager set this card for you and locked it. They had to say why, the change is in the edit log and you were told by a notice. You cannot show or hide a locked card, but you can still move it.'],
      ['A card says Could not be worked out', 'Its screen could not answer just now, or what it needs is not set up yet. The other cards still show. Open the screen to see why, or look again later. Not worked out in time means the dashboard had too much to work out at once: open it again later.'],
      ['How the starting cards are chosen', 'Each card starts on for the roles and departments whose work it belongs to, so a new person sees what their job needs. DigiTrans can change which roles a card starts on for in this company, under Modules › Dashboard defaults.'],
      ['Setting someone else\'s cards', 'The Super admin sets a person\'s cards on Users › Access › Dashboards; the General Manager taps People\'s dashboards on a dashboard and picks a person below his level. For each card pick From role, Show or Hide, tick Lock to stop them changing it, write why and tap Update. The person is told. Nobody sets their own cards, and the DigiTrans account is not listed. A card a Super admin locked can be changed only by a Super admin.', ['group:dash.people', 'dashFor:action.update']],
      ['"Open the screen" or "more" is missing', 'A card whose screen you cannot open shows only its figures. A list card shows {n} more only when there is more than it lists.', ['group:dash.open', 'group:dash.more']]
    ],
    tips: ['Your arrangement is kept for each dashboard on its own: hiding a card on the Sales dashboard leaves the Management dashboard as it was.'],
    rel: ['users', 'switches'] },
];

/* ---------------- flowcharts ---------------- */
var HELP_FLOWS = [
  { id: 'overview', t: 'The whole business at a glance', icon: 'hub',
    sum: 'How the departments hand work to each other. Tap a box with an arrow to open its detailed flowchart.',
    nodes: [
      ['co', 'start', 2, 0, 'Company set up: users, settings, limits', 'company'],
      ['ms', 'step', 1, 1, 'Masters: parties, items, GST rates', 'party'],
      ['pv', 'link', 0, 2, 'Parties: onboarding and verification', 'flow:party'],
      ['ap', 'link', 0, 4, 'Approvals across all departments', 'flow:approvals'],
      ['bl', 'step', 1, 3, 'Bills to customers', 'bill'],
      ['eb', 'step', 3, 3, 'Bills from vendors: expense bills', 'expense_bills'],
      ['ar', 'step', 1, 5, 'Accounts: receivables', 'collect'],
      ['pay', 'step', 3, 5, 'Accounts: payables', 'pay'],
      ['end', 'end', 2, 6, 'Books, GST and registers', 'registers'],
      ['set', 'link', 0, 0, 'Setting up the company', 'flow:setup'],
      ['mw', 'link', 4, 1, 'Everyday work', 'flow:mywork'],
      ['r2r', 'link', 2, 7, 'Accounts: from entries to statements', 'flow:r2r'],
      ['in2', 'link', 4, 7, 'Industry modules: goods, trade and money', 'flow:industry2']
    ],
    edges: [['co', 'ms'], ['ms', 'pv'], ['ms', 'bl'], ['bl', 'ar'], ['ms', 'eb'], ['eb', 'pay'], ['eb', 'ap', '', 'dash'], ['ar', 'end'], ['pay', 'end'], ['set', 'co'], ['co', 'mw', '', 'dash'], ['end', 'r2r'], ['in2', 'r2r']] },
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
      ['g2', 'end', 2, 8, 'Ready to buy from', '']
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
      ['f', 'step', 0, 4, 'Chart of accounts and bank accounts', 'coa'],
      ['g', 'step', 2, 4, 'GST rates of the HSN/SAC codes', 'hsn'],
      ['h', 'step', 1, 5, 'Item categories', 'categories'],
      ['h2', 'step', 2, 5, 'Items: units, tax and selling prices', 'item'],
      ['i', 'step', 1, 6, 'Parties, items and opening dues from Excel', 'imports'],
      ['j', 'step', 0, 7, 'Opening balances on the cut-over date', 'opening'],
      ['k', 'decision', 2, 7, 'More than one company or branch?', 'group_entities'],
      ['k2', 'step', 3, 7, 'Group companies and branches', 'group_entities'],
      ['l', 'end', 1, 8, 'Ready to work', ''],
      ['m1', 'auto', 0, 9, 'Every change kept in the edit log', 'edit_log'],
      ['m2', 'auto', 1, 9, 'Finished records moved to the archive', 'archive'],
      ['m3', 'step', 2, 9, 'Copy this system (DigiTrans)', 'copy_system'],
      ['m4', 'step', 3, 9, 'Reset to blank (DigiTrans)', 'reset_system']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['b', 'd'], ['c', 'd', 'roles', 'r'], ['d', 'd2'], ['d', 'e'], ['e', 'f'], ['e', 'g'], ['f', 'h'], ['g', 'h'], ['h', 'h2'], ['h', 'i'], ['i', 'j'], ['i', 'k'], ['k', 'k2', 'Yes'], ['k', 'l', 'No'], ['k2', 'l'], ['j', 'l'], ['l', 'm1', '', 'dash'], ['l', 'm2', '', 'dash'], ['l', 'm3', '', 'dash'], ['l', 'm4', '', 'dash']] }
  ,{ id: 'r2r', t: 'Accounts: from entries to statements', icon: 'account_balance',
    sum: 'Bills, receipts and payments post themselves; Accounts adds the rest, reconciles, files the returns and closes the month and the year.',
    nodes: [
      ['a', 'start', 1, 0, 'Bills, receipts and payments post by themselves', ''],
      ['p1', 'step', 4, 1, 'Credit notes on bills', 'credit_notes'],
      ['p2', 'step', 4, 2, 'Cheques that came back', 'bounces'],
      ['p3', 'step', 4, 3, 'Advances paid back', 'refunds'],
      ['p4', 'step', 4, 4, 'Payment queue: vendor bills paid in the bank', 'queue'],
      ['b', 'step', 0, 1, 'Vouchers: journal, contra, payment, receipt', 'vouchers'],
      ['c', 'step', 1, 1, 'Expense bills: rent, repairs, services', 'expense_bills'],
      ['d', 'step', 3, 1, 'Petty cash', 'petty_cash'],
      ['e', 'step', 0, 2, 'Bank statement in, matched, reconciled', 'bank_recon'],
      ['e2', 'step', 1, 2, 'Post-dated cheques', 'cheques'],
      ['f', 'step', 2, 2, 'Books of account', 'books'],
      ['f2', 'step', 3, 2, 'Party statements and ageing', 'statements'],
      ['g', 'step', 0, 3, 'GST returns, set-off, e-invoice', 'gst_returns'],
      ['g2', 'step', 1, 3, 'TDS and TCS: challans, returns, certificates', 'tds_returns'],
      ['g3', 'step', 2, 3, 'Fixed assets and depreciation', 'fixed_assets'],
      ['h', 'step', 3, 3, 'Loans taken and given', 'borrowings'],
      ['h2', 'step', 3, 4, 'Investments', 'investments'],
      ['i', 'step', 0, 4, 'Budgets against actuals', 'budgets'],
      ['j', 'decision', 1, 5, 'Month or year over?', 'period_end'],
      ['j2', 'step', 1, 6, 'Month and year end: checks, provisions, lock, close', 'period_end'],
      ['k', 'step', 1, 7, 'Final statements', 'finals'],
      ['k2', 'step', 0, 8, 'Audit: queries, confirmations, pack', 'audit_room'],
      ['k4', 'step', 3, 8, 'Consolidated accounts', 'consol'],
      ['l', 'end', 1, 9, 'Management reports', 'mis']
    ],
    edges: [['a', 'b'], ['a', 'c'], ['a', 'd'], ['a', 'p1', '', 'dash'], ['a', 'p2', '', 'dash'], ['a', 'p3', '', 'dash'], ['a', 'p4', '', 'dash'], ['b', 'e'], ['c', 'e2'], ['e', 'f'], ['e2', 'f'], ['f', 'f2'], ['f', 'g'], ['f', 'g2'], ['f', 'g3'], ['f', 'h'], ['h', 'h2'], ['g', 'i'], ['i', 'j'], ['g2', 'j'], ['g3', 'j'], ['j', 'j2', 'Yes'], ['j', 'b', 'No', 'l'], ['j2', 'k'], ['k', 'k2'], ['k', 'l']] }
  ,{ id: 'mywork', t: 'Everyday work', icon: 'work',
    sum: 'What everyone does besides their department\'s screens: signing in, sending documents and keeping the company\'s licences.',
    nodes: [
      ['a', 'start', 1, 0, 'Your day', ''],
      ['s', 'step', 0, 1, 'Sign in with your PIN or password', 'signin'],
      ['e', 'step', 3, 1, 'Documents sent as PDF', 'send_docs'],
      ['h', 'step', 2, 2, 'Licences, with renewal reminders', 'records'],
      ['j', 'step', 2, 0, 'Your dashboard: your department at a glance', 'dashboards']
    ],
    edges: [['a', 'j'], ['a', 's'], ['a', 'e'], ['a', 'h']] }
  ,{ id: 'industry2', t: 'Industry modules: goods, trade and money', icon: 'local_shipping',
    sum: 'More modules DigiTrans switches on for a kind of business: each ends in the usual receipts, vouchers or loan entries.',
    nodes: [
      ['a', 'start', 2, 0, 'Modules switched on for your business', 'switches'],
      ['g5', 'step', 4, 1, 'Marketplace payouts matched', 'settlements'],
      ['g7', 'step', 1, 2, 'Loans given: collections and policies', 'collections'],
      ['g8', 'step', 2, 2, 'Donations and funds, 80G', 'funds'],
      ['d', 'link', 2, 4, 'Accounts: from entries to statements', 'flow:r2r']
    ],
    edges: [['a', 'g5'], ['a', 'g7'], ['a', 'g8'], ['g5', 'd'], ['g7', 'd'], ['g8', 'd']] }
];

/**
 * Drop 18.1: How do I… — questions as staff would ask them, each opening a topic at a step or what-if (`step`: its English title).
 * Translations by id in HELPHOWTO_TR_HI_ / _ML_ ({q, kw}); an untranslated question shows in English (en).
 */
var HELP_HOWTO = [
  { id: 'h_bill', topic: 'bill', step: 'Open Bill', q: 'How do I make a bill?', kw: 'bill invoice tax invoice' },
  { id: 'h_wrong_bill', topic: 'bill', step: 'The bill is wrong', q: 'A bill was made wrongly', kw: 'wrong bill mistake correct invoice' },
  { id: 'h_return_in', topic: 'credit_notes', step: 'Start a note', q: 'A customer sent goods back', kw: 'return customer goods back credit note' },
  { id: 'h_collect', topic: 'collect', step: 'Open Collect', q: 'A customer paid us: how do I record it?', kw: 'collect receipt payment received customer' },
  { id: 'h_bounce', topic: 'bounces', step: 'Open Cheques returned', q: 'A customer\'s cheque bounced', kw: 'cheque bounce returned unpaid' },
  { id: 'h_pay_vendor', topic: 'pay', step: 'Pick the vendor', q: 'How do I record a payment to a vendor?', kw: 'pay vendor supplier payment' },
  { id: 'h_expense', topic: 'expense_bills', step: 'Start', q: 'How do I enter a bill for rent, phone or other expenses?', kw: 'expense bill rent electricity phone' },
  { id: 'h_entry_wrong', topic: 'vouchers', step: 'A posted voucher was wrong', q: 'A posted entry was wrong', kw: 'wrong entry mistake reverse voucher' },
  { id: 'h_statement', topic: 'statements', step: 'Statement', q: 'How do I send a customer their statement?', kw: 'statement account ledger customer send' },
  { id: 'h_petty', topic: 'petty_cash', step: 'Pay from it', q: 'How do I pay a small expense in cash?', kw: 'petty cash small expense' },
  { id: 'h_bank_match', topic: 'bank_recon', step: 'Bring in a statement', q: 'How do I match the bank statement with our books?', kw: 'bank reconciliation statement match' },
  { id: 'h_pdc', topic: 'cheques', step: 'Keep a post-dated cheque', q: 'Someone gave us a cheque with a later date', kw: 'post dated cheque pdc later date' },
  { id: 'h_gst_return', topic: 'gst_returns', step: 'Pick the month', q: 'How do I prepare the GST returns?', kw: 'gst return gstr-1 gstr-3b filing' },
  { id: 'h_pl_bs', topic: 'finals', step: 'Pick the period', q: 'How do I see the profit and loss and the balance sheet?', kw: 'profit loss balance sheet final accounts' },
  { id: 'h_forgot_pin', topic: 'signin', step: 'I forgot my PIN and password', q: 'I forgot my PIN', kw: 'forgot pin password sign in' },
  { id: 'h_pin_refused', topic: 'signin', step: 'I typed the wrong PIN', q: 'My PIN is not accepted', kw: 'wrong pin locked sign in' },
  { id: 'h_approve', topic: 'approve', step: 'Open the list', q: 'Where do I approve requests?', kw: 'approve approval request decide' },
  { id: 'h_new_party', topic: 'party', step: 'Start', q: 'How do I add a new customer or vendor?', kw: 'new customer vendor supplier party add' },
  { id: 'h_new_item', topic: 'item', step: 'Start', q: 'How do I add a new item?', kw: 'new item product material add' },
  { id: 'h_gst_rate', topic: 'hsn', step: 'Set or check a rate', q: 'How do I set the GST rate of an item?', kw: 'gst rate hsn sac tax' },
  { id: 'h_import', topic: 'imports', step: 'Download the format', q: 'How do I bring masters in from Excel?', kw: 'import excel upload masters' },
  { id: 'h_new_user', topic: 'users', step: 'Add a user', q: 'How do I give someone a sign-in?', kw: 'user sign in access new login' },
  { id: 'h_reset_user', topic: 'users', step: 'Reset', q: 'Someone forgot their PIN: how do I reset it?', kw: 'reset pin forgot user' },
  { id: 'h_logo', topic: 'company', step: 'Logo and colours', q: 'How do I put our logo on documents?', kw: 'logo colours brand company' },
  { id: 'h_numbers', topic: 'numbers', step: 'Pick a document', q: 'How do I change how bill numbers look?', kw: 'number format series bill number' },
  { id: 'h_send_pdf', topic: 'send_docs', step: 'Open the document', q: 'How do I send a bill or receipt as a PDF?', kw: 'pdf send email whatsapp document' },
  { id: 'h_switch_co', topic: 'group_entities', step: 'Switch company', q: 'How do I work in another group company?', kw: 'switch company group other' },
  { id: 'h_bank_file', topic: 'queue', step: 'Paying many vendors at once through the bank', q: 'How do I pay many vendors at once through the bank?', kw: 'bank file bulk payment neft upload vendors' },
  { id: 'h_add_bank', topic: 'coa', step: 'Adding a bank account, and overdraft or cash credit limits', q: 'How do I add a new bank account?', kw: 'bank account add overdraft cash credit limit ifsc' },
  { id: 'h_bud_move', topic: 'budgets', step: 'Moving budget from one ledger to another', q: 'How do I move budget from one expense to another?', kw: 'budget move transfer reallocate ledger shift' },
  { id: 'h_reprice', topic: 'item', step: 'Changing many prices at once', q: 'How do I raise all prices by a few per cent?', kw: 'price increase decrease percent all items category bulk rate change' },
  { id: 'h_bill_upi', topic: 'bill', step: 'A QR code to pay by UPI', q: 'How do I put a UPI QR code on my bills?', kw: 'upi qr code pay scan bill gpay phonepe paytm' },
  { id: 'h_bill_remind', topic: 'bill', step: 'Reminding a customer to pay', q: 'How do I remind a customer to pay a bill?', kw: 'remind payment whatsapp due customer pay reminder' },
  { id: 'h_pay_back', topic: 'pay', step: 'A payment came back unpaid', q: 'Our payment to a vendor came back from the bank', kw: 'payment returned bounced cheque failed transfer vendor bank' },
  { id: 'h_vendor_refund', topic: 'pay', step: 'The vendor pays money back', q: 'A vendor paid us money back', kw: 'refund vendor money back advance return' },
  { id: 'h_dash_hide', topic: 'dashboards', step: 'Arrange', q: 'How do I hide something on my dashboard?', kw: 'dashboard hide card widget arrange remove show move order' }
];

/** Drop 18.1: topics whose every conditional control is explained (checked by tests/sim/helpaudit.js); a group per drop. */
var HELP_AUDIT_DONE = ['dashboards', 'funds', 'collections', 'settlements', 'bill', 'credit_notes',   'collect', 'bounces', 'refunds', 'pay', 'queue', 'coa', 'opening', 'vouchers', 'expense_bills', 'books', 'statements', 'petty_cash', 'finals',
  'bank_recon', 'cheques', 'gst_returns', 'tds_returns', 'fixed_assets', 'period_end', 'audit_room', 'budgets', 'borrowings', 'investments', 'consol',
'verify_parties',   'start', 'signin', 'screens', 'notices', 'help', 'approve', 'send_docs', 'records', 'party', 'item', 'hsn',
  'categories', 'imports', 'mis', 'registers', 'copy_system', 'reset_system', 'company', 'job_roles', 'users', 'settings', 'departments',
  'numbers', 'archive', 'switches', 'edit_log', 'group_entities'];

