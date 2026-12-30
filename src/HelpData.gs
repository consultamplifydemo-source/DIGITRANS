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
  { id: 'start', g: 'start', all: true, icon: 'school', pages: ['home', 'soon'], t: 'Getting started',
    kw: 'home tiles departments department page dashboard banner menu language english hindi malayalam sign out back',
    sum: 'DigiTrans keeps the work of every department on one shared set of records: parties, items, people and documents. Your Home screen shows only the tiles for the work you are allowed to do.',
    steps: [
      ['Sign in', 'Enter your mobile number, employee ID or email, then your 6-digit PIN or your password.'],
      ['Read the banners', 'Banners at the top of Home tell you what needs you: Waiting for you (approvals), Stock alerts, Notices and Complete your profile. Tap a banner to go straight there.'],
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
    rel: ['my_profile', 'users'] },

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
  { id: 'my_profile', g: 'mywork', emp: true, icon: 'person', pages: ['myProfile', 'myJob'], t: 'My profile',
    kw: 'profile personal details bank aadhaar pan nominee asset document change pin password emergency contact',
    sum: 'Your own employee record: personal details, identity and bank details, nominees, documents and the company assets with you.',
    steps: [
      ['Open My profile', 'Tap My profile on Home. Until your profile is complete, Home also shows Complete your profile.'],
      ['Fill in your details once', 'Enter your personal details, address, emergency contact, and identity and bank details.'],
      ['Add nominees', 'Add the people who should receive your dues, with their relationship and share. For a nominee who is a minor, add a guardian.'],
      ['Submit my profile', 'Check everything, then tap Submit my profile. After that, changes go through HR.'],
      ['Ask HR to change something', 'Tap Ask HR to change, change only what is wrong, add a note and send. HR checks it and applies it.'],
      ['Change your PIN or password', 'Under Signing in, use Change PIN or Change password.']
    ],
    ifs: [
      ['It says a change is waiting for HR', 'You can send another change once HR has decided the waiting one.'],
      ['My Aadhaar or bank number shows only the last digits', 'Sensitive numbers are stored sealed and shown masked, for your protection.'],
      ['An asset listed is not with me', 'Tell HR. Assets are issued and returned by HR, and the list shows what is recorded against you.', ['myProfile:action.return_asset']],
      ['What is expected of me', 'My job on My profile shows your designation\'s job description and its KRAs with their weights and KPIs: what your reviews will look at. Ask HR if it is missing or out of date.', []]
    ],
    rel: ['signin', 'profile_changes'] },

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
      ['It says it is over the budget', 'If your company keeps budgets, a request that goes over its budget shows a note. When the company only warns, tap Go ahead and say why it is needed. When it stops spending, tap Ask for it to be allowed: the owner or GM decides. If neither button shows, ask your manager.', ['requestForm:x.why', 'requestForm:x.go_ahead', 'requestForm:x.ask_allow']],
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
    rel: ['settings', 'order', 'buy'] },

  { id: 'my_attendance', g: 'mywork', emp: true, icon: 'fingerprint', pages: ['attendance'], t: 'Attendance: check in and out', flow: 'attendance',
    kw: 'attendance check in check out punch selfie photo location gps late early half day shift roster weekly off holiday correction regularisation short permission work from home wfh calendar',
    sum: 'Check in when you start work and check out when you finish, with a photograph and your phone\'s location. Your month, your requests and the holidays are on the same screen.',
    steps: [
      ['Open Attendance', 'Tap Attendance on Home. The top shows today\'s date, the time and your shift for the day (or weekly off, holiday, work from home).'],
      ['Check in', 'Tap Check in. Allow the camera and the location the first time your phone asks.'],
      ['Take your photograph', 'Look at the camera and tap Take photo. Tap Take again if it is not clear.'],
      ['Wait for your location', 'The screen shows how accurate the location is (± metres). When it is found, the Check in button turns on.'],
      ['Confirm', 'Tap Check in. You see the time and whether you were late.'],
      ['Check out', 'At the end of your shift, tap Check out and do the same: photograph, location, confirm.'],
      ['Look at your month', 'The calendar shows each day: P present, HD half day, A absent, WO weekly off, H holiday. A red line under a day means you did not check out. Tap a day to see its times.']
    ],
    ifs: [
      ['It says I am too far from my work site', 'You must be inside your work site\'s circle (usually 150 m). Move closer, or wait a moment for a better location. If you really are at work, ask for a correction.'],
      ['My location is not found', 'Turn on location (GPS) on your phone and allow it for this app. Indoors, step near a window.'],
      ['The camera does not open', 'Allow the camera for this app in your phone\'s settings. You can also pick a photograph you take at that moment.'],
      ['I forgot to check in or check out', 'Tap Ask for a correction, give the date, the times, the reason and what happened. Your line manager (and HR, if your company says so) decides. You may ask a few times a month only.'],
      ['I checked out by mistake', 'Ask HR to void the check-out. Then check out again at the right time.'],
      ['I need to step out for an hour, or leave early', 'Tap Short permission before the day. Once approved, on the day tap Leaving now when you go and Back now when you return. If you are not back in time, the day becomes a half day.', ['attendance:x.leaving_now', 'attendance:x.back_now']],
      ['I need to work from home', 'If your company allows it for you, tap Work from home, choose the dates and say why. On an approved day you check in from home with a photograph, and the day shows as work from home.'],
      ['I am on a night shift', 'Check in before the shift starts. Your check-out next morning closes the same night\'s shift.'],
      ['I was late', 'Late counts after the shift start plus the grace minutes (usually 10). Repeated late marks may be counted in your pay, as your company\'s rule says.'],
      ['"Withdraw" is missing', 'Withdraw shows on your own request while it waits, or once approved for a day still to come. After that, ask your line manager or HR.', ['attendance:action.withdraw']],
      ['Photo and Void', 'HR sees the check-in photograph and can void a wrong record or a wrong check-out, with a reason. Staff do not see these buttons.', ['attendance:x.photo', 'attendance:x.void', 'attendance:x.void_out']],
      ['Mark attendance', 'HR sees Mark attendance to enter a day by hand for someone who could not check in (marked as entered by hand, with the reason).'],
      ['What each status means: Day of attendance', 'Present: checked in for the shift. Half day: worked less than the rule\'s hours for a full day. Absent: no check-in and no leave. On leave: on approved leave. Holiday: a holiday of the calendar. Weekly off: the weekly day off. On duty away: working away on approved duty. Work from home: approved work from home.']
    ],
    tips: ['Your photographs are kept only for the number of days your company sets, and only HR and your line manager can open them.'],
    rel: ['team_attendance', 'my_profile'] },

  { id: 'my_leave', g: 'mywork', emp: true, icon: 'event_busy', pages: ['leave'], t: 'Leave: ask for days off', flow: 'leave',
    kw: 'leave casual sick earned annual maternity comp off compensatory without pay loss of pay half day balance apply holiday sandwich notice period cancel withdraw certificate encash carry forward',
    sum: 'See how much leave you have, ask for leave (whole days or a half day) and follow your requests. Approved leave shows on your attendance.',
    steps: [
      ['Open Leave', 'Tap Leave on Home. The top shows each kind of leave you have: the days available, the days waiting for a decision and the days taken this year.'],
      ['Ask for leave', 'Tap Ask for leave. Pick the kind of leave, then the first and last day. For one day, both dates are the same.'],
      ['Half a day', 'For casual or sick leave you may pick First half or Second half. The half is of your own shift: with a first-half leave you start work at the middle of your shift.'],
      ['Check the days', 'Before you send, the form shows how many days will be taken from your balance, and anything that stops the request (for example, not enough days).'],
      ['Say why and send', 'Write the reason. Attach a document if it is asked for (for example a medical certificate for sick leave of more than two days). Tap Send.'],
      ['Follow it', 'Your line manager decides first, then HR (if your company says so). You get a notice when it is decided. The days stay held while you wait.'],
      ['Change your mind', 'Withdraw a request that is still waiting. Cancel approved leave before it starts; after it starts, ask HR.']
    ],
    ifs: [
      ['Why more days than I asked for?', 'With the sandwich rule, holidays and weekly offs inside your leave count as leave, and so do those between this leave and another one (for example Friday and Monday off makes the weekend leave too). The form tells you when this happens. Earned leave never counts holidays.'],
      ['It says not enough days', 'You cannot take more than you have, less what is waiting. Ask for fewer days, another kind of leave, or leave without pay.'],
      ['When do I get my leave?', 'Casual and sick leave are given at the start of the leave year (from your joining month if you joined during the year), or month by month if your company says so. Earned leave comes from the days you worked last year: one day for every 20 days worked, once you have worked 180 days.'],
      ['What happens at the year end?', 'Earned leave is carried into the next year up to 30 days; above that it is paid (encashed). Casual and sick leave not taken lapse.'],
      ['I worked on a holiday', 'Your company may give a compensatory off day for it. Use it within the days shown, or it lapses.'],
      ['I am on notice', 'During the notice period only notice-period leave can be asked for. HR decides whether those days are unpaid or your notice period is extended by them. Casual and sick leave balances end when the notice starts; earned leave is paid when you leave.'],
      ['I was ill and could not ask before', 'You can ask for leave a few days back (your company sets how many). A day already marked absent becomes leave once approved.'],
      ['"Withdraw" or "Cancel this leave" is missing', 'Withdraw shows while your request waits. Cancel this leave shows on approved leave that has not started. Once it has started, ask HR.', ['leave:x.withdraw', 'leave:x.cancel_leave']]
    ],
    tips: ['Leave you asked for and were refused is carried forward even beyond the 30-day limit, as the Labour Codes say.'],
    rel: ['my_attendance', 'team_attendance'] },

  { id: 'my_pay', g: 'mywork', emp: true, icon: 'receipt_long', pages: ['myPay'], t: 'My pay: payslips, loans and tax', flow: 'payroll',
    kw: 'salary payslip pay slip net pay gross deductions pf esi professional tax tds income tax regime old new declaration loan advance instalment emi download pdf',
    sum: 'See your payslips and salary, ask for a salary advance or a loan, and tell payroll which income-tax regime you choose.',
    steps: [
      ['Open My pay', 'Tap My pay on Home. Your payslips are listed newest first, with the net pay of each month.'],
      ['Read a payslip', 'Tap a month. It shows every earning and every deduction on its own line, the days paid, and the employer\'s contributions apart: those are not taken from your pay.'],
      ['Keep a copy', 'Tap Download PDF on the payslip for a copy you can print or send to a bank.'],
      ['Ask for an advance or a loan', 'Tap Ask for a loan or advance. Pick the kind, the amount, the monthly instalments and what it is for. Your line manager, HR and (if your company says so) the General Manager or owner decide; Accounts pays it out; the instalments come off your salary from the next month.'],
      ['Choose your tax regime', 'Under Tax declaration pick the new regime (the default) or the old one. For the old regime enter your deductions and house rent exemption. HR checks the proofs before payroll uses the amounts.']
    ],
    ifs: [
      ['You got arrears of earlier years', 'In the tax declaration, add the year, its taxable income and the arrears. After HR checks it, payroll gives the relief (Form 39).'],
      ['I cannot see this month\'s payslip', 'Payslips are shown only after HR releases them, once the payroll is checked and approved.'],
      ['Why is professional tax different each month?', 'In Kerala it is charged for each half-year (April–September, October–March) on the half-year\'s pay and spread over its months, so the half-year adds up to the right slab.'],
      ['Why did my tax change?', 'Tax is worked out on your pay for the whole tax year (April to March). A rise, arrears or overtime changes the year\'s tax, which is spread over the months left.'],
      ['Where is my PF going?', 'Your 12 % goes to your provident fund account (UAN on the payslip). The employer adds 12 %: part to your pension and the rest to your provident fund.'],
      ['An instalment was smaller this month', 'Deductions never take more than half of your pay; the rest of an instalment moves to the end.'],
      ['"Ask for a loan or advance" is missing', 'It shows once you have an approved salary. Until then, ask HR.', ['myPay:x.ask_loan']],
      ['Withdraw, Turn down and Waive on loans', 'While your own loan or advance request waits, Withdraw takes it back. People who decide loans see Turn down on a request waiting for them; whoever gives the final approval on loans can Waive what is still to be recovered, with a reason.'],
      ['What each status means: Loan or advance to an employee', 'Waiting: asked; waiting for the stages to decide. Sanctioned, to be paid: approved; to be paid out. Running: paid out; instalments cut from salary. Closed: recovered in full. Turned down: turned down, with the reason. Withdrawn: taken back by the person who raised it. Moved to a group company: moved with the person to a group company.']
    ],
    tips: ['Check your UAN and bank details on My profile: payslips and salary transfers use them.'],
    rel: ['payroll', 'my_profile'] },

  { id: 'payroll', g: 'hr', tiles: ['payroll'], icon: 'payments', pages: ['payroll'], t: 'Payroll: run, check, release, post and pay', flow: 'payroll',
    kw: 'payroll run month calculate approve release payslips post journal accounts bank file salary paid statutory dues challan pf esi pt tds loans advances recovery tax declarations verify arrears',
    by: ['hr.payroll_run.create', 'hr.payroll_run.approve', 'hr.payroll_run.authorise', 'hr.payroll_run.post'],
    sum: 'For payroll, HR and Accounts: calculate a month\'s pay from records, have it approved by someone else, release the payslips, post it to the accounts, pay the salaries and the statutory dues.',
    steps: [
      ['Salaries first', 'Every employee needs an approved salary: open the employee, Payroll card, Salary. One person enters it, another approves it.'],
      ['Calculate', 'Pick the month and tap Calculate. Pay comes from the approved salary, attendance and leave (unpaid days, late marks), approved overtime, loan instalments, canteen days, leave encashed, suspension and arrears.'],
      ['Check', 'Read Points to check: people without an approved salary, a bank account, a UAN or ESI number, days without attendance, a big change from last month. Open any payslip to see how it was worked out. Fix and tap Calculate again.'],
      ['Approve', 'Someone other than the preparer approves (Accounts Manager, General Manager or owner). Nobody approves a payroll with their own pay in it unless they are at the top.'],
      ['Release payslips', 'HR releases the payslips; employees are told and can see them on My pay.'],
      ['Post', 'Accounts posts it: one journal for salaries, employer PF and ESI, the PF, ESI, professional tax and TDS payable, recoveries and each person\'s net pay. Instalments and overtime are marked paid; the month\'s attendance is closed.'],
      ['Pay', 'Download the bank file (people without a bank account are listed apart), make the transfer, then Record salary paid with the bank reference. Salaries are due by the 7th of the next month.'],
      ['Statutory dues', 'Under Statutory dues pay PF, ESI, professional tax and TDS with their challan numbers.']
    ],
    ifs: [
      ['Someone was paid wrongly last month', 'A posted month is never reopened. Correct the salary from the right date (it is paid as arrears next month), or recover an overpayment through a recovery.'],
      ['A salary revision reaches back', 'Enter it with its real start date. Once approved, the next payroll pays the difference for each month already paid, once.'],
      ['Someone is suspended', 'The owner or GM suspends from a date (employee, Payroll card). Payroll pays subsistence allowance: half of pay for the first 90 days, then three quarters (Settings › Payroll).'],
      ['A loan needs paying out', 'Under Loans and advances, Accounts pays out sanctioned requests; the instalments start from the month after.', ['myPay:action.pay_out', 'myPay:action.skip', 'myPay:action.waive']],
      ['Recover a uniform or damage', 'After the show-cause process, HR enters a recovery on Loans and advances (or the employee\'s Payroll card). It is taken in instalments within the deductions limit.'],
      ['The law changed', 'Add the new rate in Salary set-up with the date it applies from. Earlier months keep their old rates.'],
      ['A button is missing', 'Each step shows only to the person allowed to do it, in order: Calculate again and Points to check while the run is not approved, Approve payroll to the approver, Release payslips to the person who releases them, Post to accounts to Accounts, then Bank file and Record salary paid, and Pay dues for PF, ESI, tax and the rest. Ask your manager who holds which step. The Tax declaration tab shows only to those who check declarations (HR); employees give theirs on My pay.', ['payroll:x.recalculate', 'payroll:x.approve', 'payroll:x.authorise', 'payroll:x.post', 'payroll:x.bank_file', 'payroll:x.mark_paid', 'payroll:x.checks', 'payroll:x.pay_dues']],
      ['What each status means: Payroll run', 'Calculated: worked out; can be worked out again. Approved: approved; it can go ahead. Payslips released: payslips released to employees. Posted: in the books; attendance locked. Paid: paid to the bank accounts. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Have your CA check the statutory rates, the components counted as wages and the tax working before the first live payroll.'],
    rel: ['my_pay', 'overtime', 'pay_setup'] },

  { id: 'overtime', g: 'hr', tiles: ['overtime'], icon: 'more_time', pages: ['overtime'], t: 'Overtime', flow: 'payroll',
    kw: 'overtime ot hours extra work countersign quarterly limit cap twice rate attendance',
    sum: 'For line managers and HR: record approved overtime for your team, usually from the extra time attendance shows; HR countersigns long days.',
    steps: [
      ['Pick the month', 'Open Overtime and pick the month.'],
      ['From attendance', 'Days where someone in your team worked half an hour or more beyond their hours are listed. Tap Record overtime on a day and confirm the hours approved.'],
      ['By hand', 'Tap Record overtime, pick the person, the day and the hours.'],
      ['Countersign', 'Above the hours set in the work rule for a day (4 by default), the record waits for HR. HR approves or turns it down with a reason.']
    ],
    ifs: [
      ['It says the quarter\'s limit is passed', 'Each work rule has the most overtime a person may work in a quarter (75 hours in a factory, 50 in an office by default). Records beyond it are refused.'],
      ['How is it paid?', 'At least twice the ordinary rate (basic pay and DA for a day\'s hours), in the month\'s payroll. It counts for ESI and professional tax under the old practice and for income tax, but not for PF.'],
      ['"Record overtime" is missing', 'It shows to line managers for the people under them and to HR for everyone. Tell your line manager about the hours.', ['*right', 'overtime:x.record_ot']],
      ['What each status means: Overtime', 'Waiting: waiting for a decision. Approved: approved; paid with the month\'s salary. Turned down: turned down, with the reason. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['team_attendance', 'payroll'] },

  { id: 'recruitment', g: 'hr', tiles: ['recruitment'], icon: 'person_search', pages: ['recruitment', 'recCand'], t: 'Recruitment: from a vacancy to the first day', flow: 'recruitment',
    kw: 'recruitment hiring requisition vacancy candidate applicant interview scorecard stage pipeline offer letter ctc cost to company take home joining onboarding checklist whatsapp candidate link portal reject hold no show referral agency',
    by: ['hr.requisition.create', 'hr.candidate.create', 'hr.offer.create', 'hr.candidate.join'],
    sum: 'For HR, line managers and approvers: ask to hire for a vacancy, track candidates stage by stage, score interviews, make an offer worked out by the payroll rules, and turn the person who accepts into an employee with an onboarding checklist.',
    steps: [
      ['Ask to hire', 'HR, or the manager the position reports to, taps Ask to hire, picks a position with a vacancy and says how many and why. A salary range (cost to company a year) can be given. Someone other than the person who asked approves it.'],
      ['Add candidates', 'Against an approved requisition, tap Add candidate. If the mobile number applied before, you are shown when and how it ended, and whether the waiting period after a rejection is still running.'],
      ['Move through the stages', 'Application received, screening, phone call, two interviews, reference check, offer discussion. Each move is one stage, forward or back, with how it went. Did not come is noted without moving.'],
      ['Interviews and scorecards', 'Schedule each interview with an employee or an outside interviewer. Each interviewer scores the criteria 1 to 5 and recommends going ahead, waiting or not. The manager who asked for the hire must score before an offer; their No closes the candidacy.'],
      ['Make the offer', 'From offer discussion, enter the monthly salary components. Work out shows take-home, PF, ESI, professional tax, estimated income tax, employer contributions, gratuity and cost to company by the payroll rules. Fit scales the split to a cost to company. Above the requisition\'s range the Owner or GM approves first. The offer letter is made as a PDF.'],
      ['The answer', 'Send the candidate their link: they agree to the use of their details, read the letter and accept with their joining date, or decline. HR can also record the answer. Accepting gives them the onboarding checklist.'],
      ['Joining', 'On the day, tap Joined: make the employee. The employee is made on the requisition\'s position with a one-time sign-in, the offer\'s salary becomes theirs, and the checklist moves to the employee.'],
      ['Onboarding', 'HR, Accounts and the line manager tick their tasks. Payroll lists anyone whose required joining tasks are still open.']
    ],
    ifs: [
      ['The position has no vacancy', 'Its headcount is full, or other requisitions already cover it. Raise the headcount on the position (Organisation) first.'],
      ['The candidate needs a better offer', 'Make the offer again: it becomes the next version and the earlier one is set aside. Withdraw an offer to go back to offer discussion.'],
      ['Nobody answered the offer', 'An offer not answered by its date expires overnight and the candidacy closes. Reopen it (with a reason) to try again.'],
      ['Someone turned down earlier applies again', 'They can be added; the screen shows the earlier application and the waiting period (6 months by default, Settings › Recruitment).'],
      ['What does the candidate see?', 'Only their name, the position, the stage in plain words, their offer letter and answer, their interview preferences and CV. Never notes, scorecards or salary figures other than their own letter.'],
      ['How long are details kept?', 'For candidates not taken, the name, phone, email, CV and notes are removed after 6 months (Settings › Recruitment). A coded form of the phone stays so a repeat application is still noticed.'],
      ['A button is missing', 'Ask to hire shows to HR and to line managers. Add candidate, Make an offer and Joined: make the employee show to HR. Scorecard shows to the interview panel. Approve shows on an offer waiting for approval to the person who approves offers. The stage buttons change with the candidate\'s stage.', ['*right', 'recruitment:x.new_requisition', 'recruitment:x.new_candidate', 'recCand:x.scorecard', 'recCand:x.make_offer', 'recCand:x.join', 'recCand:action.approve']],
      ['Who decides a request to hire', 'Settings › Recruitment › hiring requests are decided by: management alone; the department head, then management; or the department head, HR, then management. A step is skipped when the person who asked is that step (a department head asking, or HR). The department head and line managers may ask for positions of their department. Each step may agree and send it on, send it back with a reason (the person who asked changes it and taps Change and send again) or turn it down. The request shows who agreed so far and with whom it waits.', ['recruitment:x.resend']],
      ['Put on hold, Resume, Candidate withdrew and Copy', 'On a candidate, Put on hold stops the process for now and Resume carries on; Candidate withdrew closes it when the person drops out. Copy copies the candidate\'s own link (to fill details and answer the offer) to send on WhatsApp or e-mail.'],
      ['What each status means: Candidate', 'Active: moving through the interview stages. On hold: held; nothing moves until it is released. Turned down: turned down, with the reason. Offered: an offer was issued. Joined: joined; an employee record was made. Withdrawn: the candidate dropped out. Expired: kept past the retention time and anonymised.'],
      ['What each status means: Offer', 'Waiting for approval: waiting for someone to approve it. Issued: sent to the candidate. Accepted: the candidate accepted. Declined: the candidate said no. Expired: not answered in time. Replaced by a newer version: a newer version of the offer was sent. Withdrawn by us: we took it back. Turned down: turned down, with the reason.'],
      ['What each status means: Joining task', 'Waiting: waiting for a decision. Done: finished. Not applicable: does not apply to this person.'],
      ['A candidate or outside interviewer without the link', 'HR can do for them what the link does. A candidate who agreed on a signed form, in person or by e-mail: tap They agreed: record it beside Agreed to the use of their details and say how. An outside interviewer who sent their scorecard by e-mail or on paper: tap Enter an outside scorecard, pick the interviewer (only those given this candidate), say how it came and enter the scores. The scorecard counts as theirs, and the edit log says HR entered it.', ['recCand:rec.score_for', 'recCand:x.outside']]
    ],
    tips: ['Messages go out as WhatsApp links you send yourself; the record says you opened or copied the message, never that it was delivered.', 'Have your CA check the offer figures for anyone above the ESI limit or with other income.'],
    rel: ['recruitment_outside', 'recruitment_setup', 'payroll'] },

  { id: 'recruitment_outside', g: 'hr', tiles: ['recruitment'], icon: 'badge', pages: ['recExt'], t: 'Outside interviewers', flow: 'recruitment',
    kw: 'outside external interviewer panel expert link invitation confidentiality nda scorecard no password',
    by: ['hr.external_interviewer.create'],
    sum: 'For HR: let someone from outside interview and score candidates through a link that ends on a set day — no account and no password.',
    steps: [
      ['Add them', 'Recruitment › Outside interviewers › New: name, organisation, mobile, the last day of access (at most 30 days ahead by default) and the candidates they may see.'],
      ['Send the link', 'Tap Link and send it yourself. Making a new link stops the old one.'],
      ['What they do', 'They accept the confidentiality terms first, then see only their candidates (name, position, stage, interview time, CV) and fill in their scorecard.'],
      ['Schedule with them', 'On the candidate, Schedule and pick them as the outside interviewer; that also adds the candidate to their list.']
    ],
    ifs: [
      ['The link stopped working', 'Their last day passed, they were suspended, or a newer link was made. Give a new last day and make a new link.'],
      ['Can they see salary?', 'No. They never see salary, HR\'s notes, other people\'s scores or other candidates.'],
      ['Copy the link', 'Copy copies the outside interviewer\'s link, to send it on WhatsApp or e-mail; a new link replaces the old one.'],
      ['What each status means: Outside interviewer', 'Active: their link works. Suspended: stopped for now. Expired: their link has run out.']
    ],
    rel: ['recruitment'] },

  { id: 'recruitment_setup', g: 'hr', tiles: ['recruitment'], icon: 'chat', pages: ['recTemplates', 'recReport'], t: 'Recruitment set-up and the hiring report', flow: 'recruitment',
    kw: 'message template whatsapp offer letter placeholders onboarding checklist items hiring report funnel sources rejection reasons time to hire settings cooling retention',
    by: ['mdm.message_template.edit', 'mdm.onboarding_item.edit'],
    sum: 'For HR: the message wording, the offer letter, the onboarding checklist, the settings, and the hiring report.',
    steps: [
      ['Messages and the letter', 'Recruitment › Messages and letters. Words in {{double braces}} are filled in from the candidate, such as {{CANDIDATE_NAME}} or {{INTERVIEW_DATE}}. A word with nothing to fill is shown to you before sending, never left blank.'],
      ['Onboarding checklist', 'The second tab: the tasks given to each person who accepts, who does each, and which are required. A change never alters a checklist already given.'],
      ['Settings', 'Settings › Recruitment: waiting period after a rejection, how long links and offers stay open, when an offer needs approval, interview criteria, whether gratuity counts in cost to company, how long to keep details, and the name and title signing offer letters.'],
      ['Hiring report', 'How far candidates got at each stage, the average days at each, why candidates were turned down, and which sources gave candidates who reached an interview or joined.']
    ],
    ifs: [
      ['A button is missing', 'Only HR who look after recruitment change the messages, the letter and the joining checklist. Others can read them.', ['*right']],
      ['Settings that change this', 'Settings › recruitment: "An offer needs the Owner or GM\'s approval: above the requisition\'s range; always; or never"; "Cost to company includes gratuity (15 days\' wages a year)" changes the offer\'s CTC; "Signatory\'s designation" is printed under the signatory\'s name on offer letters.']
    ],
    rel: ['recruitment'] },

  { id: 'pay_setup', g: 'hr', tiles: ['pay_setup'], icon: 'tune', pages: ['paySetup'], t: 'Salary set-up: components and statutory rates', flow: 'payroll',
    kw: 'salary components basic da hra allowance wages 50% rule statutory rates pf ceiling esi professional tax slabs income tax slabs notification',
    sum: 'For HR and payroll: the salary components (which count as wages) and the statutory rates with the dates they apply from.',
    steps: [
      ['Components', 'Each component says whether it counts as wages under the Labour Codes (basic pay, DA and most allowances), is in the overtime rate, is cut for unpaid days, and is taxable.'],
      ['Statutory rates', 'PF, pension, insurance and admin rates and the wage ceiling; ESI rates and its limit; professional tax slabs for each state; income-tax slabs for each regime. Each row has the date it applies from.'],
      ['A change by notification', 'Tap New and enter the new rate with its date; give the old row an end date. Months before keep the old rate.']
    ],
    ifs: [
      ['What is the 50% rule?', 'Under the Labour Codes, allowances outside wages (house rent, conveyance and a few others) may be at most half of all pay. Anything above half counts as wages for PF and gratuity. Payroll does this every month.'],
      ['We are not in Kerala', 'Add your state\'s professional tax slabs with its state code and whether income is measured monthly or half-yearly.'],
      ['Nothing can be changed', 'Components and statutory rates are changed only by the people who look after payroll set-up. Others see them read-only.', ['*right']],
      ['What each status means: Salary', 'Waiting: waiting for someone allowed to approve salaries. Approved: used for pay from its date. Turned down: turned down, with the reason.'],
      ['Settings that change how pay is worked out', 'Settings › payroll: "ESI is worked out on: wages as the Labour Codes define them (after the 50% rule, without overtime); or gross pay with overtime (the old practice). Check with your CA"; "Deductions other than tax and statutory contributions may not take more than this percent of wages; loan instalments are trimmed to fit"; "New regime: no tax up to this taxable income (rebate), with marginal relief just above it" and "New regime: largest rebate"; "Old regime: rebate up to this taxable income" and "Old regime: largest rebate"; "Health and education cess on income tax (percent)"; "Largest loan (₹; 0 = no limit)"; "Gratuity after this many years of continuous service (5 under the Code on Social Security)". A change can be dated for later.']
    ],
    tips: ['The seeded rates are those in force on 15 November 2026, including the PF wage ceiling of ₹25,000 from 17 September 2026. Have your CA check them.'],
    rel: ['payroll'] },

  { id: 'team_attendance', g: 'hr', tiles: ['team_attendance'], icon: 'groups', pages: ['teamAttendance'], t: 'Team attendance', flow: 'attendance',
    kw: 'team attendance today board register roster shift plan requests approve correction void mark attendance csv late absent',
    sum: 'For line managers and HR: who is in today, the requests waiting for you, the month\'s register and the shift roster.',
    steps: [
      ['Today', 'See your team for a day: who is in, out, not in yet, late, on weekly off or holiday. Use the arrows or the date to look at another day.'],
      ['Open a person\'s day', 'Tap the calendar icon on a person to see their times, the site, any notes and the photographs.'],
      ['Requests', 'Corrections, short permissions and work from home waiting for you are under Requests. For a correction you can fix the times before approving. Add a comment, then Approve or Turn down (a reason is needed).'],
      ['Ask a correction for a team member', 'Tap the pencil on a person on the Today tab. Your own stage is skipped and it goes to the next person (usually HR).'],
      ['Register', 'The month for everyone: one letter a day and the totals (present days, absent, late marks, hours, overtime). Download it for Excel.'],
      ['Roster', 'Plan the month: type a shift code for each day, WO for weekly off, H for holiday or OD for on duty away. Leave a day blank to keep the usual shift (shown in grey). Approved leave shows in blue over the plan; you do not type it. Save.'],
      ['Leave', 'Leave waiting for you is under the Leave tab, with the days counted and any document. Add a comment, then Approve or Turn down (a reason is needed). Below it: who is on leave in the month and, for HR, everyone\'s balances.'],
      ['Notice-period leave (HR)', 'Pick whether the days are unpaid or extend the person\'s notice period, then Approve.'],
      ['Balances (HR)', 'Tap the history icon on a person: their ledger for the year. Enter an opening balance, give a comp-off, correct a balance (always with a reason) or encash earned leave.']
    ],
    ifs: [
      ['A request goes through several people', 'Your company sets who decides: the line manager, then HR, then (for work from home) the General Manager or owner. Nobody decides their own request, and nobody decides two stages of the same one.'],
      ['Someone checked in with the wrong record (HR)', 'Open the person\'s day and tap Void with a reason. The record stays, marked void, and the person can check in again.'],
      ['Someone could not check in at all (HR)', 'Open the day and tap Mark attendance. Give the times and the reason; the day shows as entered by HR.'],
      ['Nobody is shown', 'You see only the people under you on the org chart. HR sees everyone. Only the tabs that have someone in them show: Today, Leave and Register for people you look after, Roster for people whose roster you set; Requests always.'],
      ['HR staff asked for leave', 'Their leave goes to their line manager and then the General Manager or owner, not to HR (a setting).'],
      ['Cancel someone\'s leave (HR)', 'On the Leave tab tap the cancel icon on the leave and give the reason. The days go back to the balance; days already marked as leave become absent for you to correct.', ['teamAttendance:x.cancel_leave']],
      ['Supporting document on a leave request', 'When a request carries a supporting document (a medical certificate, say), Supporting document opens it before you decide.']
    ],
    rel: ['my_attendance', 'my_leave', 'att_setup', 'org_chart'] },

  { id: 'att_setup', g: 'hr', tiles: ['att_setup'], icon: 'calendar_month', pages: ['attSetup'], t: 'Shifts, work rules, holidays and leave types', flow: 'attendance',
    kw: 'work rule shift holiday calendar grace minutes half day overtime factory shop establishment weekly off short permission cap correction cap work from home cap leave type casual sick earned carry forward encash sandwich',
    sum: 'HR sets up how attendance and leave are counted: work rules for each kind of worker, the shifts, the holiday calendar and the kinds of leave.',
    steps: [
      ['Work rules', 'One rule for each kind of worker (for example office staff and factory workers): hours a day, grace before late, half day below how many hours, overtime after, weekly off, and the monthly limits for corrections, short permissions and work from home.'],
      ['Shifts', 'Each shift has a code used on the roster (for example A, B, C), its start and end times and, for factory rosters, the kind of site it is worked at. A shift that ends after midnight is understood.'],
      ['Holidays', 'Add each holiday with its date and whether it applies to everyone, one branch or one department.'],
      ['Set up each employee', 'On the employee\'s record, under Attendance: the work rule, the usual shift, where check-in is accepted, other sites, the weekly off and whether they may work from home.'],
      ['Settings', 'Under Settings › Attendance: who decides each kind of request, whether days without a record are marked absent each night, and how long photographs are kept.'],
      ['Leave types', 'Each kind of leave has its own rules: a fixed number of days a year (all at once or month by month), earned by days worked, given by HR (comp-off) or no balance; half days; the sandwich rule; the carry-forward limit and what happens above it; what happens during the notice period. Seven are set up to start with.'],
      ['Leave settings', 'Under Settings › Leave: who decides leave, where HR staff\'s leave goes, when the leave year starts, how far back and how far ahead leave can be asked, comp-off for holiday work, and the notice-period rule.']
    ],
    ifs: [
      ['Where check-in is accepted', 'Main work site only; any of the person\'s sites; the site of the kind the day\'s shift needs (roster-linked); anywhere with the location recorded (field staff); or attendance not kept (for example the owner).'],
      ['A holiday is added late', 'Days already marked are not changed. Correct a day through a correction or HR\'s Mark attendance.'],
      ['A button is missing', 'Work rules, shifts and holidays are changed only by HR who look after attendance. Others see them read-only.', ['*right']],
      ['Settings that change this', 'Settings › leave › "The leave year starts in month (1 = January, as the Labour Codes count annual leave by calendar year)": yearly credits, carry-forward and lapse happen when that month begins.']
    ],
    rel: ['team_attendance', 'work_sites', 'employees', 'settings'] },

  /* ---------------- sales ---------------- */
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
      ['Commission for outside agents', 'An agent is a party set up as a vendor, picked as Agent on the customers it brought; their new orders carry it. Put the agent in a plan under Agents: it earns on those orders. When the month is approved the agents\' part is not paid with the staff: each agent\'s commission becomes a draft expense bill (Sales commission, GST 18 % when the agent has a GSTIN, its TDS) for Accounts to post and pay under Pay vendors. When the approver cannot raise vouchers, Accounts taps Make the agents\' bills.', ['commissionRun:cm.agent_bills']],
      ['A different rate for some items', 'Under Rates by item or category, give an item or a category its own rate. Those lines earn that rate (an item\'s own rate wins over its category\'s); everything else goes through the rates above. A plan can have item rates only.'],
      ['What each status means: Commission of a month', 'Draft: being prepared; nothing is posted or sent yet. Approved: approved; it can go ahead. Paid: paid. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['A sale belongs to who made the order, or to the customer\'s salesperson: Settings, Sales.'],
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
      ['A quotation in another currency', 'For a buyer abroad, pick the currency at the top: today\'s rate fills in (change it if agreed). Enter prices or amounts in that currency; they are before tax. The quotation and its PDF show the amounts in the currency and in rupees, and Make the order keeps the same currency, rate and amounts. The currency shows only when your company buys and sells in other currencies.', ['quoteForm:x.rate']],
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
      ['Selling in another currency', 'For an export, pick the currency and give the rupees for one unit of it in Rupees for one. The currency choice shows only when your company buys and sells in other currencies; ask your manager.', ['orderForm:x.rate']],
      ['Adding a customer or an item from the order', 'Tap Customer not in the list? Add it, or Item not in the list? Add it, and fill the short form. The Selling rate box shows only for people allowed to set prices; leave it for them. Accounts checks a new item\'s GST before it can be sold.', ['orderForm:field.supplies_as', 'orderForm:field.selling_rate']],
      ['An order from a group company', 'When a group company sends us its purchase order, it shows under Orders from group companies. Tap Make the sales order: a draft opens with their items and prices. Check it and send it as any order. This shows only when your company has group companies linked.', ['orders:ic.make_order']],
      ['What did this customer pay last time?', 'Once the customer is picked, each line shows Last to this customer: the price per unit before tax, after discount, of the last bill to this customer for that item, with the bill date and number. A cancelled bill does not count. It is shown to help, not applied: the price on the order still comes from the price list.', []],
      ['Sales targets', 'The sales manager taps Set the targets on Orders and enters each person\'s target for this month or the next ones; 0 takes one off, and a month that is over keeps its targets. Each person then sees My sales this month on Orders: what they billed before tax, less credit notes, against their target. Sales count for the person the commission setting names (who made the order, or its salesperson).', ['orders:tg.set']],
      ['Ordering the same again', 'On an order that has been sent, Order again makes a new draft for the same customer, at today\'s prices (discounts are not carried) with the same items and quantities. Check the prices and quantities, change what you need and send it as usual: nothing is sent until you do.', ['orderForm:so.again']],
      ['Promising a day, and which orders are late', 'Fill Deliver by on the order with the day you promised the customer: it is kept on every line and shown on the order. On Orders, tap Late: only confirmed or part-delivered orders with goods still to send after that day stay, the most late first, each with how many days late. An order without a Deliver by date is never late.', []],
      ['How much credit the customer has left', 'Once you pick the customer, the order shows their credit: the limit, what they owe and have on order, and what is left (and a shared limit when they have one), with any bills overdue. When this order goes over what is left, it says so: the order will wait for Accounts to release it. Nothing shows for a cash customer.', []],
      ['Apply the schemes', 'With beats and schemes on, a saved draft order (prices before tax) can take the schemes in force: tap Apply the schemes; see Beats and schemes.', ['orderForm:dms.apply']],
      ['From quotation', 'An order made from a quotation shows From quotation: it opens the quotation, with its prices and what was agreed.'],
      ['What each status means: Customer order', 'Draft: being prepared; nothing is posted or sent yet. Waiting for approval: waiting for someone to approve it (in Approvals). Confirmed: confirmed; stock reserved. Credit hold: held for credit: waiting for a credit release. Part delivered: some sent; the rest still to go. Delivered: all sent. Billed: billed in full. Closed: closed short; nothing more will be sent. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['deliver', 'bill', 'approve', 'party'] },

  { id: 'contracts2', g: 'sales', tiles: ['contracts2'], icon: 'handshake', pages: ['contracts2', 'contractView2', 'contractForm2', 'projectBill', 'projectBillForm'], t: 'Agreements and project billing', by: ['sales.contract.create', 'sales.contract.approve'],
    kw: 'contract agreement subscription recurring amc rental renew billing milestone project hourly',
    sum: 'Agreements with customers and vendors, the bills that come again and again, and the billing of projects.',
    steps: [
      ['Make an agreement', 'Tap New agreement: what for, with whom, from and until, and attach the signed paper.'],
      ['Recurring bill', 'For a customer, pick how often to bill and enter the items and prices before tax.'],
      ['Approval', 'Someone else approves it. Then it runs.'],
      ['The bills', 'On the day, a draft order is made by itself and the person who looks after it is told: confirm, deliver and bill it as any order.'],
      ['Renew or end', 'Before the end you are reminded. Tap Renew, with higher prices if agreed, or End the agreement.'],
      ['Project billing', 'Tasks, Projects, the project, Billing: agree a fixed price in milestones or a rate of an hour. Reached milestones and approved hours become orders.']
    ],
    ifs: [
      ['It ends inside a period', 'The last bill is for the days until the end.'],
      ['The order was not made', 'The managers are told why. Put it right and tap Make the order now.'],
      ['A price above or below the list', 'The order asks for approval as any order does.'],
      ['A button is missing', 'New agreement shows only for people allowed to make agreements. On project billing, Billing agreement, Hours and Reached show to people who look after the project\'s billing, and Make the order to people who may make orders. Ask your manager.', ['*right', 'projectBill:x.reach', 'projectBill:x.order', 'projectBill:x.hours', 'projectBill:x.deal']],
      ['New contract', 'New contract starts an agreement: the customer, what is billed and how often, the start and end, the price and any yearly increase. It is approved by someone else before it bills.'],
      ['What each status means: Agreement', 'Draft: being prepared; nothing is posted or sent yet. Active: bills on its days. Ended: past its end; no more bills. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Bills a month at the top counts quarterly and yearly bills by the month.'],
    rel: ['order', 'bill', 'tasks', 'timesheets'] },

  { id: 'tickets', g: 'sales', tiles: ['tickets'], icon: 'support_agent', pages: ['tickets', 'ticketView', 'ticketForm'], t: 'Tickets', by: ['ops.ticket.create', 'ops.ticket.assign'],
    kw: 'ticket support complaint helpdesk sla customer call answer late',
    sum: 'Every question or complaint of a customer, who looks after it, and by when it must be answered and solved.',
    steps: [
      ['Open a ticket', 'Tap New ticket: the customer or who called, what it is about and how urgent.'],
      ['Give or take it', 'The manager gives it to a person. Or tap Take it.'],
      ['Answer', 'Tap Record the answer and write what the customer was told. The first answer stops the answer clock.'],
      ['Solve', 'Tap Resolved and say how. It closes by itself after some days, or tap Closed.']
    ],
    ifs: [
      ['The customer must do something', 'Tap Waiting for the customer. The clock stops till you tap Go on.'],
      ['It came back', 'Tap Open again with the reason. The time to solve starts again.'],
      ['It needs a repair', 'Tap Make a service job.'],
      ['It is late', 'It turns red and the person and the manager are told once.'],
      ['A button is missing', 'New ticket shows only for people allowed to open tickets. Who looks after it shows when opening a ticket, to the manager who gives tickets out; otherwise tap Take it later. Ask your manager.', ['*right', 'ticketForm:x.who']],
      ['What each status means: Ticket', 'Open: waiting for a reply. In progress: being worked on. Waiting for the customer: the clock stops until the customer answers. Resolved: solved; it can be opened again if the problem returns. Closed: finished; nothing more is entered on it. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['Settings that change this', 'Settings › sales › "Tickets: working days (0 Sunday to 6 Saturday)": the reply and solve times count only these days (and the working hours set beside them).']
    ],
    tips: ['Only working hours count. The hours for each urgency are under Settings, Sales.'],
    rel: ['service_jobs', 'leads', 'party'] },

  { id: 'service_jobs', g: 'sales', tiles: ['service_jobs'], icon: 'home_repair_service', pages: ['serviceJobs', 'jobView2', 'jobForm2', 'jobWork2'], t: 'Service jobs', by: ['ops.service_job.create', 'ops.service_job.edit'],
    kw: 'service repair job card warranty visit field technician estimate parts installation',
    sum: 'A thing to repair, install or look after: what is wrong, the visit, the parts, the warranty and the bill.',
    steps: [
      ['Receive it', 'Tap New service job. With our serial number the item, the customer and the warranty fill in by themselves.'],
      ['Plan', 'Pick who does it and the day promised. For work at the customer\'s, the day and time of the visit.'],
      ['Look and estimate', 'Tap Findings and parts. With an estimate, tap Ask the customer, then Start with who agreed.'],
      ['Finish', 'Enter what was done and tap Done. Free parts leave the stock now.'],
      ['Bill and hand over', 'Tap Make the order: it is delivered and billed as any order. Tap Hand over with who received it.']
    ],
    ifs: [
      ['It is under warranty', 'Parts are free by themselves. Their cost is booked as warranty.'],
      ['It is not under warranty but free', 'Tick Free and say why.', ['jobWork2:x.free_why']],
      ['The customer does not agree', 'Tap Cancel with the reason and hand the thing back.'],
      ['"New service job" is missing', 'It shows only for people allowed to take in service jobs. Ask your manager.', ['*right']],
      ['What each status means: Service job', 'Received: the item is in. Looked at: looked at; the fault is written down. Customer to agree: waiting for the customer to agree the cost. In work: being repaired. Done: repaired; parts leave stock. Handed over: given back to the customer. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Visits lists the visits by day and time.'],
    rel: ['tickets', 'serials', 'order'] },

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
      ['Not enough stock', 'Send what is there. The rest stays due on the order, and the store can ask to buy the shortage.'],
      ['An order is missing from the list', 'Orders appear only once they are confirmed: approved where needed and cleared for credit.'],
      ['Did the goods reach the customer?', 'Deliveries sent are listed under Sent, to confirm delivered. When the goods reach the customer, tap Delivered, enter who received them and the day, and attach a photo of the challan they signed. The delivery is then shown as delivered for a week here, and the photo can be opened again by sales. A delivery cannot be confirmed before the day it was sent, or twice.', []],
      ['Telling the customer the goods are on the way', 'Beside each delivery under Sent, to confirm delivered, the chat button opens WhatsApp with a message to the customer: the challan number, the order and the vehicle. It shows when the customer has a mobile number. Check it and send it from WhatsApp.', []],
      ['Choose batches, Earliest due first and Choose serial numbers', 'For an item kept by batch, Choose batches opens the batches held; Earliest due first fills them taking the batch that runs out first (a reason is asked if you take another). For an item kept by serial number, Choose serial numbers lists the pieces in stock: tick the ones going.'],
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
      ['A QR code to pay by UPI', 'When the bank account printed on bills has a UPI id (Chart of accounts › Bank and cash accounts), a bill with money still due shows Scan to pay by UPI: a QR code for what is due, to that UPI id, with the bill number in the note. The customer scans it with any UPI app. The QR is on the bill screen and its print; it goes once the bill is paid, and bills in another currency have none. The payment is still recorded under Collect.', []],
      ['Reminding a customer to pay', 'A bill with money still due shows Remind on WhatsApp when the customer has a mobile number. It opens WhatsApp with a message naming the bill, its date, what is due and by when, and the UPI link to pay when the bill has one. Check it and send it from WhatsApp. Bills in another currency do not show it.', []],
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
      ['A group company paid us', 'It shows at the bottom under Payments from group companies, with the bills it paid. Open it, pick the bank account and tap Record the receipt. A receipt you recorded with the same amount and reference is linked by itself; if yours has another reference, tap Match beside it instead. Turn it down with a reason if the money did not come.'],
      ['Cash above the limit', 'Cash from one customer is limited to ₹1,99,999 a day (Income-tax section 269ST). Take the rest by bank.'],
      ['An advance before the bill', 'Tick Advance before the bill. For a service, give the GST rate and a receipt voucher is made. Advances for goods carry no GST.', ['collect:field.advance_gst']],
      ['The cheque came back unpaid', 'Record it under Cheques returned.'],
      ['The advance is to be paid back', 'Use Refunds.'],
      ['How much came in today', 'Once something has been received today, Collect shows Received today with the total; open it to see it by way paid (cash, UPI, bank transfer, cheque), what you took yourself and how many receipts. A bounced cheque does not count. Count the cash in the drawer against the cash line at the end of the day.', []],
      ['What each status means: Receipt', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered and set against bills. Returned unpaid: the cheque or transfer came back; the bills are open again.'],
      ['Settings that change this', 'Settings › receivables › "Day for the overdue-customers reminder (0 Sunday … 6 Saturday)": on that day each week, the Accounts manager and the Sales manager are told which customers have bills overdue.']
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
      ['"Returned unpaid" is missing', 'Only people allowed to record bounced cheques see it, usually Accounts. Tell them what the bank says.', ['bounces:action.bounce']],
      ['A group company\'s payment came back', 'When a group company says the payment it made to us came back, our receipt of it is listed first, with their reason, whatever way it was paid. Mark it Returned unpaid: no demand notice is set and it does not count towards a credit hold. When we mark a group company\'s receipt returned first, that company is told to mark its payment returned.']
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
      ['The customer is a group company', 'The refund lands in its books under Pay vendors › Money back from vendors, where its Accounts records it against the payment it made; when it turns it down you are told why.']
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
      ['A debit note from a group company', 'It shows at the top under From group companies. Open it and tap Take it in: our draft credit note is made against our bill, with the goods awaited if they come back. Someone else posts it. Turn it down with a reason if it is wrong.', ['creditView:icn.their_note']],
      ['A button is missing', 'New shows to people who take orders, make bills or collect payments. Post shows on a draft to someone other than the person who raised it, once returned goods are counted in, for people allowed to post credit notes (usually Accounts). Ask your manager.', ['*right', 'creditNotes:action.new', 'creditView:action.post']],
      ['What each status means: Credit note', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['dispose', 'bill', 'group_balances'] },

  /* ---------------- purchase ---------------- */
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
      ['It says it is over the budget', 'If your company keeps budgets, an order that goes over its budget shows a note when you send it. When the company only warns, tap Go ahead and say why. When it stops spending, tap Ask for it to be allowed: the owner or GM decides.'],
      ['Ordering in another currency', 'For an import, pick the currency and give the rupees for one unit of it in Rupees for one. The currency choice shows only when your company buys and sells in other currencies; ask your manager.', ['poForm:x.rate']],
      ['Adding a vendor or an item from the order', 'Tap Vendor not in the list? Add it, or Item not in the list? Add it, and fill the short form. The Selling rate box shows only for people allowed to set prices; leave it for them. Accounts checks a new vendor and the item\'s GST before it can be ordered.', ['poForm:field.supplies_as', 'poForm:field.selling_rate']],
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
      ['An amendment that goes over the budget', 'When an amendment raises an order\'s value and the budget is checked (Settings: budget check warn or block), the new value is checked as sending the order was: the pop-up Over the budget shows the ledger, what is budgeted and used. With warn you may Go ahead with a reason (it is kept as over the budget); with block it is stopped until someone allowed lets it through (Ask for it to be allowed). Lowering an order is never stopped.'],
      ['Purchase at a glance', 'At the top of Purchase orders, Purchase at a glance (tap to open) shows the spend this month and this year (posted supplier bills before GST), open orders and what is still to come, late orders, orders waiting for approval, supplier bills on hold, and, for those who see payments, what is overdue or due this week to pay; then 12 months of spend, the top vendors and the spend by category this year. Tap a line to go to that list.'],
      ['What vendors see and send on their page', 'On their page a vendor also sees their Statement of account (our bills, what we paid them, what we still owe and which bills are unpaid) and, on an order with goods still due, can tell us goods are on the way: the day sent, when they should arrive, the vehicle, the LR number, the transporter and how much of each line. The person who raised the order is told; the gate and the order show it as On the way.'],
      ['Goods imported: the bill of entry', 'When imported goods clear customs, open the import order and tap Enter the bill of entry (Accounts): its number, date, the Port code, the Assessable value, the Basic customs duty, the Social welfare surcharge, any other duty, the IGST and cess paid, and whether it was paid From our bank or By the customs broker (who then bills us). The duty is a cost of the goods: it goes onto the goods from the order still held, the rest to consumption. The IGST and cess are input credit of goods imported (GSTR-3B 4(A)(1)), claimed in the bill of entry\'s month. Receive the goods first.', ['poView:boe.enter']],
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
      ['Deliver', 'On Deliver, choose the numbers that go. A piece without a number cannot be delivered.'],
      ['Find', 'Find a piece: type part of a number to see where it is and its history.']
    ],
    ifs: [
      ['A piece came back', 'It is in store without its number. Enter the same number again.'],
      ['A number was typed wrong', 'Open it and tap Correct the number.'],
      ['A button is missing', 'Enter numbers and Correct the number show only for people allowed to register serial numbers. Ask whoever looks after users (your Super admin) if you need them.', ['*right', 'serialView:x.rename']],
      ['Where the serial numbers are printed', 'The bill lists the serial numbers of each line under the item, on screen, on its PDF and on the counter receipt; the delivery challan prints S/N for each piece. A bill shows only the pieces of its own deliveries: when an order is billed in parts, each bill lists its own.', []]
    ],
    tips: ['Material given inside the company goes out oldest first unless you choose the numbers.'],
    rel: ['deliver', 'batches', 'stock'] },

  { id: 'production', g: 'stores', tiles: ['production'], icon: 'precision_manufacturing', pages: ['production', 'bomView', 'bomForm', 'woView'], t: 'Production', by: ['ops.work_order.create', 'ops.work_order.issue', 'ops.work_order.output'],
    kw: 'production manufacture bom bill of material recipe work order output backflush wip scrap reject',
    sum: 'Say what an item is made of, make a work order, give the material and record what was made.',
    steps: [
      ['Write the bill of material', 'Bills of material, New: pick what is made and enter the materials for a quantity of it, the waste and the cost of work. Someone else approves it.'],
      ['Make a work order', 'New work order: pick the item, the quantity and the days. The material needed is worked out. Tap Release.'],
      ['Give the material', 'The store taps Give material. What is planned is filled in; change it to what is really given.'],
      ['Record the output', 'Enter the good and the rejected quantity. Or tick Take the material by the bill, and it is taken by itself.'],
      ['Finish', 'The order closes when all is made, or when you tick that this is the last output.']
    ],
    ifs: [
      ['Less was used', 'Tap Material back before the last output.'],
      ['Work stops for good', 'Tap Close early. The cost still in the work is booked as a production difference.'],
      ['The recipe changed', 'Open the bill, tap New version and have it approved. Work orders already made keep theirs.'],
      ['A button is missing', 'New work order, New bill of material and New version show only for people allowed to plan production or approve recipes. A draft recipe can be cancelled only by the person who wrote it or an approver. Ask whoever looks after users (your Super admin) if you need them.', ['*right', 'bomView:action.cancel']],
      ['What each status means: Bill of material', 'Draft: being prepared; nothing is posted or sent yet. Active: approved by someone else; work orders use it. Replaced: a newer version is in use. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['What each status means: Work order', 'Planned: planned, not started yet. Released: material can be given. In progress: material given; output being made. Completed: all made. Closed: closed; any difference went to variance. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['The cost of the goods is the material really used and the cost of work in the bill. Rejected pieces make the good ones cost more.'],
    rel: ['mrp', 'stock', 'issue'] },

  { id: 'mrp', g: 'stores', tiles: ['mrp'], icon: 'hub', pages: ['mrp'], t: 'Material planning', by: ['ops.mrp.plan'],
    kw: 'mrp planning shortage requirement buy make explode',
    sum: 'Shows what will be short for the open orders and work orders, what to make or buy, and by when.',
    steps: [
      ['Open it', 'It is worked out fresh each time, also for the materials of the materials.'],
      ['Read a line', 'Needed, In store and Coming explain the quantity; the numbers under it are the orders that need it.'],
      ['Tick and make', 'Tick lines, change a quantity if you like and tap Make these: one draft request to buy, and planned work orders.']
    ],
    ifs: [
      ['A line is red', 'It should have been started already. Begin with these.'],
      ['The days are wrong', 'Set the days it takes on the bill of material, or the lead days of the vendor.']
    ],
    tips: ['Orders without a promised day count as needed today.'],
    rel: ['production', 'request', 'order'] },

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
      ['Linking items to vendors', 'The Items card on a vendor says what it may supply; the same links show on each item as Supplied by, where the order of preference can be changed too. When Order only items linked to the vendor is yes (Settings › purchase), purchase orders, quotes and RFQ invitations go only to vendors linked to the items. For many links at once use Import from Excel, Vendor items. Material planning and the day-end count take the shortest lead days from these links.', []],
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
      ['A credit note from a group company', 'It shows at the top under From group companies. Open it and tap Take it in: our draft debit note is made against the supplier bill it reduces (pick the store when goods went back). Someone else posts it. Turn it down with a reason if it is wrong.', ['debitView:icn.their_note']],
      ['"Post" is missing', 'Post shows on a draft to someone other than the person who raised it, for people allowed to post debit notes (usually Accounts). Ask them to post it.', ['*right', 'debitView:action.post']],
      ['Sending back items with serial numbers', 'For an item kept by serial number, a line whose goods go back has a box for the serial numbers going back: one number for each piece, separated by commas. Each must be in the store picked. Those pieces leave stock when the note is posted; the others stay. Leave the box empty and the system picks the pieces itself.', ['debitForm:dn.serials']],
      ['What each status means: Debit note', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['Goods going back above the e-way limit', 'When a debit note sends goods back and they are worth more than the e-way limit with GST (₹50,000 unless Settings say otherwise), make the e-way bill on the e-way bill portal first. Before Post, enter the E-way bill number (12 digits) and the Vehicle number; posting without it is refused. Both are kept on the note and shown on it. A note for a rate difference or a discount moves no goods and asks for none.']
    ],
    rel: ['claims', 'returns', 'disputes', 'group_balances'] },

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
      ['Stock never goes below zero', 'The system refuses to issue or deliver more than is in stock.'],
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
      ['Goods are taken from a store with bins', 'They come from the store itself first, then from its bins in code order. Nobody needs to name the bin to give material or deliver.'],
      ['A quarantine or rejection area', 'Goods kept there are never given out, delivered or counted as usable stock until they are moved out.'],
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
    by: ['purchase.pick_list.create', 'purchase.pick_list.edit', 'sales.package.create'],
    kw: 'pick list picking picker pick bin shelf batch fefo short pick packing package carton packing list scan scanner qr barcode wave',
    sum: 'A list of where to take the goods for a request or an order, place by place. The picker confirms each line, then the goods are given or sent exactly as picked.',
    steps: [
      ['Make a pick list', 'On the Make a pick list tab, each request or order waiting shows what can be picked now. Change a quantity if you need less and tap Make a pick list.'],
      ['Walk the list', 'The lines are grouped by place in walking order. Each line says the item, the batch and how much to pick. Batches due first come first, and for a customer only batches with enough shelf life left.'],
      ['Pick each line', 'Type what you took, 0 if nothing was there, and tap Save the picks as you go. Tap the scan button on a line to scan the place and the batch label.'],
      ['Another place or batch', 'Scan the label of the place or batch you took it from, or tap Take from another place for what is still short. Another batch than the one due first needs a reason.'],
      ['Done picking', 'Tap Done picking when every line has a quantity. Lines picked short are told to the store manager and to the person who asked.'],
      ['Packing', 'For an order, after picking, put the goods into packages: the kind, the weight, the size and what goes in each. Tap Save the packing, then print the packing list and the package labels.'],
      ['Give or send', 'For a request, tap Give what was picked. For an order, open Deliver: the order shows the picked list; fill the vehicle and tap Send what was picked.']
    ],
    ifs: [
      ['Someone took the goods meanwhile', 'A pick list does not hold the stock. Giving or sending says what is missing: correct the line from where the goods are now.'],
      ['The company asks for scanning', 'The setting says what must be scanned on each picked line: the place, or the place and the batch. Done picking says which lines still need it.'],
      ['Pick lists are required', 'Then Give from store and Deliver refuse goods out of a store with bins unless they come from a pick list.'],
      ['Packing is required', 'Then an order is sent only when everything picked is in a package.'],
      ['The list is not needed any more', 'Write why and tap Cancel the pick list. The request or order can be picked again.'],
      ['Take it', 'In Take from another place, pick the place (and batch) where you found the goods and tap Take it: a picked line is added from there.'],
      ['What each status means: Pick list', 'Open: being picked. Picked: picked; to be given or sent. Posted: given or sent from what was picked. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    rel: ['labels', 'issue', 'deliver', 'putaway'] },
  { id: 'labels', g: 'stores', tiles: ['labels'], icon: 'qr_code_2', pages: ['labels', 'labelSheet'], t: 'Labels', flow: 'warehouse',
    by: ['mdm.location.label'],
    kw: 'label labels qr code barcode print sticker bin label batch label package label scan scanner camera',
    sum: 'Print QR labels for places, batches, items and packages. The phone camera or a hand-held scanner reads them on the stores screens.',
    steps: [
      ['Pick what to label', 'Choose Places, Batches, Items or Packages, search, and tick the ones to print.'],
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
    kw: 'batch lot expiry expired shelf life fefo fifo earliest first retest quarantine release hold reject recall trace customer made on',
    sum: 'Goods of an item kept by batch carry their batch number, made-on and expiry dates. The batch due first goes out first; held, expired and recalled batches are never used.',
    steps: [
      ['Keep an item by batch', 'On the item, set Batches to By batch, or By batch with expiry. Add the shelf life (days) so the expiry is worked out from the made-on date, and Retest every (days) if it must be retested.'],
      ['Receive with the batch', 'When goods arrive, enter the batch number and the made-on or expiry date. The same batch number again adds to that batch.'],
      ['Earliest due goes first', 'Giving material, delivering and moving stock take the batch that expires first (or the oldest, for items without expiry). Tap Choose batches to take another; say why.'],
      ['Watch the list', 'Batches lists every batch with stock, its days left and status. Expiring soon, Held and Expired show what needs attention.'],
      ['Release, hold or reject', 'Open a batch to hold it, release it after a test (someone other than the person who held it), record a retest or reject it.'],
      ['Recall', 'If a batch is bad, Recall stops all its stock at once and lists the customers who got it. Mark each one as told, then close the recall.']
    ],
    ifs: [
      ['A customer needs fresh goods', 'Set Least shelf life left (%) on the customer. Deliveries to them never take a batch with less life left.'],
      ['A batch expired', 'Each night batches past their expiry are marked expired and the store is told. Write them off in Stock adjustments by naming the batch, or send them back with a debit note.'],
      ['Retest due', 'Past its retest date a batch goes on hold until the retest is recorded: passed sets the next date, failed rejects it.'],
      ['New batches wait in quarantine', 'If the company set it, a new batch waits in quarantine until someone releases it.'],
      ['Strict order', 'If the company made the order strict, only the store manager may take another batch than the one due first.'],
      ['Recall buttons are missing', 'Told and Close the recall show only to people allowed to run recalls: the store manager, owner or GM. A closed recall cannot be changed.', ['batchView:bt.contacted', 'batchView:bt.close_recall']],
      ['What each status means: Batch or serial number', 'Available: can be given and sold. In quarantine: waiting to be released. On hold: held (retest due or a breach). Turned down: not to be used. Expired: its last day has passed. Recalled: called back from customers. Blocked: kept from use.']
    ],
    rel: ['receive', 'issue', 'deliver', 'adjustments', 'transfers'] },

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

  { id: 'dispose', g: 'stores', tiles: ['dispose'], icon: 'recycling', pages: ['dispose'], t: 'Returned goods: what to do with them', flow: 'o2c',
    kw: 'returned goods quarantine restock rework scrap seconds return to vendor dispose',
    sum: 'Goods returned by customers wait in quarantine until someone decides what happens to them.',
    steps: [
      ['Open Returned goods', 'Goods held in quarantine are listed with how long they have waited.'],
      ['Check them', 'Fill in the check and add a photo or reference if needed.'],
      ['Decide', 'Restock, rework, return to the vendor (this makes a draft debit note), sell as seconds at a lower value, or scrap. Split the quantity if parts go different ways.']
    ],
    ifs: [
      ['Scrap above the set value', 'Scrap above the amount set by the company needs approval by a second person.'],
      ['A button is missing', 'Decide shows only to people allowed to decide what happens to returned goods. Approve, for scrap above the set value, shows to a second person, never the one who decided. Ask your store manager.', ['*right', 'dispose:action.approve']],
      ['What each status means: Decision on returned goods', 'Done: carried out. Waiting for approval: scrap above the limit: waiting for a second person. Turned down: turned down, with the reason.'],
      ['Settings that change this', 'Settings › returns › "Goods customers send back: straight to the store, always to quarantine, or the authorised person chooses": decides whether counted-in returns go back to stock at once or wait in quarantine for a decision here.']
    ],
    rel: ['credit_notes', 'debit_notes'] },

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
      ['Turn down a bill from a group company', 'A bill a group company sent can be turned down with Turn down and a reason (a wrong price, goods not ordered); the seller is told.'],
      ['What each status means: Bill from a group company', 'Waiting: to be posted by our Accounts. Posted: posted as our supplier bill. Declined: turned down; the seller was told why.'],
      ['What each status means: Supplier bill', 'On hold: the match failed: a dispute is open. Posted: matched and payable. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['A bill on hold: release it or cancel it', 'A bill that does not match its order and receipt is on hold, with a bill dispute. Someone other than the person who entered it, with the right to release bills, can accept the difference: type why and tap Accept the difference; the bill is posted as it is. More billed than was received is never accepted: ask the vendor for a corrected bill and cancel this one.'],
      ['Bills vendors sent through the vendor portal', 'Bills from vendors (vendor portal) lists the bills vendors uploaded, Waiting for you with their file: Open the bill to check it, then Make the supplier bill (the usual form, filled from it; the match runs as for any bill, and the upload is Taken in the same save) or Turn down with a reason the vendor sees (Declined). Nothing a vendor sends is posted by itself. The same bill number twice in a year is refused.', ['pbills:vp.make_bill']],
      ['A bill where we pay the GST (reverse charge)', 'For some goods and services the buyer pays the GST to the government instead of the vendor (reverse charge): for example raw cashew nuts from a farmer, or road transport by a goods transport agency. When an item\'s HSN/SAC code is marked so in the GST rate book, the box Reverse charge is ticked by itself on the bill; tick or untick it for one bill when needed. The vendor is then owed the value before GST; the GST is taken as input and also shown as owed to the government in the GST return. The bill shows Reverse charge. A debit note on such a bill asks the vendor for no GST, and the GST owed comes back too.'],
      ['A rate difference on goods partly used', 'When a bill\'s rate differs from the order and the difference is accepted (Accept the difference), the share for goods still held in their store goes into their value, so their cost per unit becomes what was really paid; the share for goods already used or sold goes to price differences. Example: 100 racks at ₹300 received, 40 used, billed at ₹310: ₹600 goes onto the 60 racks held, ₹400 to price differences.']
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
      ['A group company refunds us, or says our payment came back', 'A refund from a group company waits at the top of Money back from vendors: open it and tap Record the refund (same amount, day, way and reference, into the account you pick), or Turn down with the reason; they are told either way. When a group company says our payment came back, it is marked in red under Payments made: tap Returned unpaid on it.'],
      ['What each status means: Payment to a vendor', 'Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back. Came back: the bank gave it back; the bills it paid are open again.'],
      ['Paying an advance against the order', 'If the vendor wants part of the money before delivery, enter Advance allowed before delivery (%) on the order: it is approved with the order. Once approved, the order shows Advance: paid … of … and Pay an advance (for those who pay vendors): the payment is tied to the order and can never be more than the share allowed. When the order\'s bill is entered, the advance is set against it at once, so only the rest is left to pay; it is not used for the vendor\'s other bills.'],
      ['Our own bank account is not set up yet', 'Tap Bank and cash accounts at the top of Pay vendors or the Payment queue. Add a bank account with its bank, branch, account number (typed twice), IFSC and UPI id; for an overdraft or cash credit account enter the sanctioned limit. Open an account to change it or to set its Bank file layout. The button shows only to people who keep the bank accounts, and it is there even when the Chart of accounts is not. Tick Printed on bills for the account customers pay into. In Bank file layout, Add a column for each column of the bank\'s sample file, or tap Use the standard layout to go back to the usual one.', ['banks:x.add_bank', 'banks:bf.title', 'banks:bf.standard']]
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
      ['Customers, vendors and stock', 'These come from the opening dues (Import from Excel) and the opening stock of each item, and show here without boxes.'],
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
    sum: 'A vendor\'s bill with no purchase order: rent, power, fees, repairs and the like.',
    steps: [
      ['Start', 'Tap Expense bills, then New expense bill, and pick the vendor.'],
      ['The bill', 'Its number and date as printed. The same number from the same vendor is refused within the year.'],
      ['The lines', 'For each line: the expense ledger, the amount before GST, the GST rate and whether input credit is allowed. Blocked credit (food, a car, gifts and the like) goes into the cost.'],
      ['Reverse charge and TDS', 'Tick reverse charge when we pay the GST (a goods transport agency, say). TDS follows the vendor\'s code.'],
      ['Save and post', 'Attach the bill and save. Someone else in Accounts posts it; the vendor is then owed it, due by the payment term, and Pay vendors settles it.']
    ],
    ifs: [
      ['The bill is for goods we ordered', 'Use Supplier bills: those are matched to the order and the goods received.'],
      ['New expense bill is missing', 'It shows only to people who enter vouchers (Accounts). The owner and the GM post bills that others entered.', ['expenseBills:x.new_bill']]
    ],
    rel: ['vouchers', 'supplier_bill', 'pay'] },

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

  { id: 'tasks', g: 'mywork', tiles: ['tasks'], icon: 'checklist', pages: ['tasks', 'taskView', 'taskForm', 'projectView'], t: 'Tasks and projects', by: ['wf.task.create'],
    kw: 'task to-do work project due late checklist repeat reminder assign pass on check',
    sum: 'Give work to yourself or others with a date, follow it, and keep the tasks of a project together.',
    steps: [
      ['Give a task', 'Tap New task. Write what is to be done, pick who does it and by when. Add a checklist, files or people to tell.'],
      ['Do it', 'For me lists your tasks. Open one, tap Start, tick the checklist and tap Done.'],
      ['Check it', 'If you asked to check it, it comes back under Given by me. Tap Accept and close, or Send back with the reason.'],
      ['Keep a project', 'Projects, New project: name it, pick the people, then add its tasks. You see how much is done.'],
      ['From a record', 'On an order, lead, bill, purchase order or party, tap the speech sign at the top to make a task about it.']
    ],
    ifs: [
      ['I cannot go on', 'Tap Waiting for something and say what. The giver is told.'],
      ['It is not for me', 'Tap Pass on, pick the person and say why.'],
      ['It comes every month', 'Pick how it repeats. The next one is made when you finish this one.'],
      ['Who sees my tasks', 'You, the giver, those told, the project, your line manager, the owner and GM. A task you give yourself, outside a project, only you see.', ['taskView:x.private']],
      ['A button is missing', 'New task and New project show to people allowed to give tasks. Billing and Project finished show on a project to its leader and to the people who look after its billing.', ['*right', 'tasks:x.new_project', 'tasks:x.new', 'projectView:x.new', 'projectView:x.billing', 'projectView:x.close_project']],
      ['A task that waits for another', 'In a project, a task can start after other tasks of the same project: tick them under Starts after these are done. Until they are done the task shows Waits for, and Start and Done are not offered. When the last of them is done (or cancelled), the person doing the task is told they can start. A task cannot wait for itself, for a task of another project, or for a task that already waits for it.', []],
      ['Finished, last 30 days and Open again', 'Finished, last 30 days shows the tasks done in the last month as well. A project that was closed can be opened again with Open again, by its owner.'],
      ['What each status means: Task', 'Open: in progress. In progress: being worked on. Waiting: waiting for other tasks to be done first. To be checked: done; waiting to be checked. Done: finished. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Each morning one notice says what is due, late or to be checked.'],
    rel: ['messages', 'approve', 'notices'] },

  { id: 'messages', g: 'mywork', tiles: ['messages'], icon: 'forum', pages: ['messages', 'talkView'], t: 'Messages', by: ['wf.message.create'],
    kw: 'message chat talk group conversation discuss file',
    sum: 'Write to a colleague, to a group, or about an order, bill or other record.',
    steps: [
      ['Write to someone', 'Tap New message and pick the person. Write and tap Send. Files can be added.'],
      ['Make a group', 'Tap New group, name it and tick the people.'],
      ['Talk about a record', 'Open the order, lead, bill or party, tap the speech sign at the top and Talk about this. Use the people sign to tell others.'],
      ['See new ones', 'Home shows how many conversations have something new. An open one looks again every minute; Look again does it now.']
    ],
    ifs: [
      ['I sent it by mistake', 'Tap the back arrow under it within 15 minutes.', ['talkView:x.take_back']],
      ['It is work to be done', 'Tap the task sign under the message: it becomes a task.', ['talkView:x.make_task']],
      ['Who can read it', 'A message to a person or group: only the people in it, here. One about a record: everyone who may see that record.', ['talkView:x.members']],
      ['Show older messages and Leave the group', 'A conversation opens at its latest messages; Show older messages brings the earlier ones. In a group you were added to, Leave the group takes you out (a record\'s own conversation stays open to everyone who may see the record).']
    ],
    tips: ['It is not instant like a phone chat. For something urgent, call.'],
    rel: ['tasks', 'announcements'] },

  { id: 'announcements', g: 'mywork', tiles: ['announcements'], icon: 'campaign', pages: ['announcements', 'annView', 'annForm'], t: 'Announcements', by: ['wf.announcement.create'],
    kw: 'announcement circular notice board policy holiday read understood confirm',
    sum: 'What the company tells everyone, a department, a role or chosen people.',
    steps: [
      ['Read', 'A new one shows on Home. Open it; if asked, tap I have read and understood.'],
      ['Make one', 'The owner, the General Manager and HR tap New announcement, write it, pick who it is for and tap Publish.'],
      ['See who read it', 'Open it: those who have not read it are listed first.']
    ],
    ifs: [
      ['It has a mistake', 'Tap Withdraw and make a new one. A published one is not changed.', ['annView:x.withdraw']],
      ['It is only for some days', 'Enter the last day under Show until.'],
      ['"New announcement" is missing', 'Only the owner, the General Manager and HR make announcements. Ask one of them.', ['*right', 'announcements:x.new']]
    ],
    tips: ['Ask to confirm only what people must really know.'],
    rel: ['messages', 'notices'] },

  { id: 'send_docs', g: 'mywork', tiles: ['send_docs'], icon: 'forward_to_inbox', pages: ['sendDocs'], t: 'Send documents as PDF', by: ['wf.outgoing_document.create'],
    kw: 'pdf send email e-mail share whatsapp print invoice bill order quotation purchase order rfq challan receipt statement debit credit note letterhead',
    sum: 'Every document for a customer, vendor or job worker as a PDF on the company letterhead: download it, share it, or e-mail it from DigiTrans.',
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
      ['An order confirmation or a proforma?', 'On a customer order, pick Order confirmation or Proforma invoice at the top of the pop-up.'],
      ['A request for quotation', 'Pick the vendor at the top: each vendor gets a letter of their own.'],
      ['Settings that change this', 'Settings › documents › "Tax invoice PDF: original only, or original, duplicate and triplicate": with three copies, the PDF of a bill has one page for each, marked Original for recipient, Duplicate for transporter and Triplicate for supplier.']
    ],
    tips: ['A quotation e-mailed here counts as sent, and a purchase order as dispatched.', 'Footer, bank details, invoice copies and standard terms are under Settings, Documents.'],
    rel: ['bill', 'buy', 'quotes'] },

  { id: 'records', g: 'mywork', tiles: ['records', 'licences'], icon: 'folder_open', pages: ['records', 'recordView', 'recordForm', 'licences', 'licenceView', 'licenceForm'], t: 'Documents and licences', by: ['wf.record_doc.create', 'mdm.licence.create'],
    kw: 'document record policy procedure version file licence permit renew expiry certificate',
    sum: 'The company\'s documents with their versions, and its licences with their last days.',
    steps: [
      ['Find a document', 'Type a word of its name, or pick the kind. Open it and tap the file.'],
      ['Add one', 'Tap Add a document: name, kind, who may see it, and the file.'],
      ['New version', 'Tap New version, attach the file and say what changed. The old one is kept for its owner.'],
      ['Licences', 'Under Licences, add each with its last day, who looks after it and how many days before to be reminded.'],
      ['Renew', 'When it is renewed, tap Renewed with the new last day and the paper.']
    ],
    ifs: [
      ['It is no longer used', 'Tap Put away with the reason. It can be brought back.'],
      ['A licence turns red', 'It is to be renewed, or has lapsed.'],
      ['A button is missing', 'Add a document, New version, Add a licence and Bring back show only to people who manage the company\'s documents. Ask your manager.', ['*right', 'records:x.new', 'recordView:x.new_ver', 'recordView:x.back', 'licences:x.new_lic']],
      ['Record something on a licence', 'On a licence, Record something notes what happened: applied for renewal, inspected, a notice received, renewed with the new number and date, with files.']
    ],
    tips: ['Everyone can add documents. Only the owner, GM and HR change those of others.'],
    rel: ['announcements', 'tasks'] },

  { id: 'reviews', g: 'mywork', tiles: ['reviews'], icon: 'military_tech', pages: ['reviews', 'reviewView', 'awardCert'], t: 'Performance reviews', by: ['hr.review_cycle.open', 'hr.review.finalise'],
    kw: 'review appraisal performance rating score kra kpi band increment bonus promotion reward self manager',
    sum: 'Reviews in cycles: you rate yourself, your manager rates you, their manager agrees, HR decides the band and the reward.',
    steps: [
      ['HR opens a cycle', 'Under Review cycles, HR makes a cycle (name, period, departments, due dates) and taps Open: make the reviews. Everyone in it gets a review and is told.'],
      ['Rate yourself', 'Open your review under Waiting for me. For each line tap 1 to 5 (5 is best), fill in what you achieved against each KPI and a comment, then Send it on.'],
      ['The manager rates', 'Your line manager sees your ratings, gives their own, writes strengths and what to improve, and sends it on. The score is worked out as they rate.'],
      ['The second review', 'Their own manager agrees, or changes a rating, and sends it on.'],
      ['HR finalises', 'HR picks the final band, the increment and the reward (increment, bonus, promotion or a letter) and finalises. Payroll is told of an increment or bonus.'],
      ['See your result', 'Open it under My reviews: the score, the band, the reward and the comments. Tap I have seen my review.']
    ],
    ifs: [
      ['How the score is worked out', 'Each line\'s rating times its weight, added up and divided by 100: 0.7 × 4 + 0.3 × 3 = 3.7. The second review\'s rating counts where given. The band comes from the score (Settings › Reviews), and the band suggests an increment.'],
      ['One overall rating or a scorecard', 'Settings › Reviews › method. With one overall rating, or for a designation without KRAs, the review has a single line, Overall. With the scorecard, the lines are the designation\'s KRAs.'],
      ['I cannot see my manager\'s ratings', 'They show once HR has finalised the review.'],
      ['There is no review for me', 'HR opens the cycle for some departments only, and only for people in a position. Ask HR.'],
      ['A button is missing', 'New review cycle, Change the cycle, Open and Close show to HR. Save for later and Send it on show to whoever the review waits for; Finalise to HR; Send back to the second reviewer and HR; I have seen my review to you once it is finished.', ['reviews:x.new_cycle', 'reviews:x.edit_cycle', 'reviews:x.open_cycle', 'reviews:x.close_cycle', 'reviewView:x.save_draft', 'reviewView:x.back']],
      ['HR changed my band', 'HR may change the band worked out, with a reason that is shown to you.'],
      ['Awards and campaigns', 'Under Reviews › Awards, HR makes a campaign (Employee of the Month, an outstanding performance award…): the period, the departments, what the winner gets (cash, a gift, a certificate or recognition), how many winners, when nominations close, and whether everyone is told. Open for nominations asks the managers. Managers put forward people of their own team, HR anyone; the owner or the General Manager ticks the winners and taps Choose the winners, never someone they put forward. A spot or special award is put forward on its own and approved the same way. Each winner can print a certificate.', ['reviews:x.nominate', 'reviews:x.new_campaign', 'reviews:x.edit_campaign', 'reviews:x.nominate_for', 'reviews:x.pick_go', 'reviews:x.close_campaign', 'reviews:x.pick', 'reviews:x.certificate']],
      ['How a cash award is paid', 'Each cash award is paid one of two ways, chosen when it is put forward. With the salary: it goes on the next payslip as Awards and incentives, income tax is worked out on it, and it stays outside PF and ESI wages. By bank: a draft payment voucher waits for Accounts to post, and the amount is counted in the year\'s taxable salary from the next payslip. A gift, a certificate or recognition is only recorded.', ['reviews:x.pay_how']],
      ['Close the cycle, Put someone forward and Turn down', 'HR closes a review cycle with Close the cycle once its reviews are done. On an award campaign, managers tap Put someone forward for this to nominate a person; whoever decides a spot or special award can Turn down a nomination with a reason.'],
      ['What each status means: Award', 'Put in: put forward; waiting for the decision. Approved: won; to be paid. Not chosen: another person won. Turned down: turned down, with the reason. Paid: paid with salary or by bank. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['Settings that change this', 'Settings › reviews: "Reviews: bands, lowest score for each (e.g. 4.5:outstanding,3.5:exceeds,2.5:meets,1.5:below,0:improve)" turns a score into a band; "Reviews: increment % suggested for each band (e.g. outstanding:12,exceeds:9,meets:6,below:3,improve:0)" is the increment suggested to the salary approvers.']
    ],
    tips: ['Fill in the actuals of each KPI: they are what the manager rates.', 'A salary increase from a review is made by HR on Salary set-up, with its usual approval.'],
    rel: ['my_profile', 'org_chart', 'employees'] },

  { id: 'training', g: 'mywork', tiles: ['training'], icon: 'school', pages: ['training', 'trainingSession'], t: 'Training', by: ['hr.training_session.create', 'hr.training_program.create'],
    kw: 'training course session programme induction safety skill calendar attendance certificate due refresher',
    sum: 'The year\'s training calendar, who goes to which session, attendance and results, what each job must have, and everyone\'s history.',
    steps: [
      ['Set up programmes', 'HR (or the training coordinator) adds the programmes under Programmes: title, kind, how it is given, hours, and the designations that must have it, with a refresher after so many months.'],
      ['Plan a session', 'On the Calendar, tap Plan a session: the programme (or a one-off title), the days, time, place, trainer and places.'],
      ['Put people in', 'Open the session and tick people under Put people in it. Managers may put in their own team. Each person is told.'],
      ['Mark attendance', 'After the session, mark each person attended or absent, with a score and passed. Tap The session is done.'],
      ['Rate it', 'People who attended rate the session 1 to 5 under My training.'],
      ['What is due', 'Training due lists who has not had a programme their designation must have, or whose refresher is due.']
    ],
    ifs: [
      ['A button is missing', 'Plan a session, Programmes, Save attendance, The session is done, Change and Cancel the session show to HR and the training coordinator. Put people in it shows to them and to managers, for their own team, while the session is planned. How was it? shows once you attended a finished session.', ['training:x.new_session']],
      ['Someone failed', 'Untick Passed: the programme stays due for them.'],
      ['The session is full', 'Only as many people as its places can be put in. Change the session to add places.'],
      ['New programme and Send my rating', 'HR adds a course with New programme (what it covers, who it is for, how often it is due). After a session, attendees rate it and tap Send my rating.'],
      ['What each status means: Training session', 'Planned: planned, not started yet. Done: held; attendance and scores entered. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Training history shows on each employee\'s page.', 'Reviews and training go together: what to improve in a review is a good reason to nominate someone.'],
    rel: ['reviews', 'employees', 'my_profile'] },

  { id: 'workforce', g: 'hr', tiles: ['workforce'], icon: 'groups_3', pages: ['workforce'], t: 'Workforce plan', by: ['hr.workforce_plan.approve'],
    kw: 'workforce headcount plan forecast attrition vacancy hiring department head manpower budget cost',
    sum: 'For each department head: how the department stands today, and how many people it needs next year, with what it will cost.',
    steps: [
      ['My department', 'See today\'s people, vacant places, who is leaving this year (notice or a fixed term ending), how many left in the last 12 months, attendance, leave and overtime this month, and the hiring asked.'],
      ['Plan for the year', 'Pick the year. For each designation the plan starts from today; change At the end of the year, the month it starts and the cost a month per person, and say why.'],
      ['Read the forecast', 'Hires needed = planned − today + people leaving + those expected to leave at last year\'s rate. The cost for the year adds up as you type.'],
      ['Send for approval', 'Tap Send for approval. The owner or the General Manager approves it or sends it back with a reason.'],
      ['Hire', 'Once approved, ask to hire under Recruitment for the positions you planned.']
    ],
    ifs: [
      ['I cannot see the Workforce plan tile', 'It shows to department heads (for their own department), HR and management, once DigiTrans has switched workforce planning on.'],
      ['The cost is blank', 'The cost a month comes from the middle of the designation\'s salary band, for people who may see salary bands. Type it in otherwise.'],
      ['A button is missing', 'Save the plan and Send for approval show to the department head and HR while the plan is a draft or sent back. Approve and Send back show to the owner and the General Manager while it waits, never to the person who prepared it.', ['*right']],
      ['What each status means: Workforce plan', 'Draft: being prepared; nothing is posted or sent yet. Sent for approval: sent to the owner or GM. Approved: approved; it can go ahead. Came back: sent back to change.']
    ],
    tips: ['A high number left in 12 months is worth asking about: staff feedback and exit interviews say why.'],
    rel: ['recruitment', 'org_chart', 'team_attendance'] },

  { id: 'feedback', g: 'mywork', tiles: ['feedback'], icon: 'forum', pages: ['feedback', 'surveyForm', 'surveyView'], t: 'Feedback and surveys', by: ['hr.survey.create', 'hr.feedback.view'],
    kw: 'feedback suggestion concern complaint praise idea anonymous survey questionnaire staff opinion department head',
    sum: 'Tell your department head, HR or management what you think, with or without your name, and answer staff surveys.',
    steps: [
      ['Give feedback', 'Under Give feedback, pick who it is for (your department head, HR or management) and what it is (a suggestion, a concern, praise or an idea), write it and tap Send.'],
      ['Without your name', 'Tick Send it without my name: nobody can see who sent it, not even in the edit log. You can still read the answer under What I sent.'],
      ['Answer it', 'Department heads, HR and management read what was sent to them under Sent to me, write an answer and send it, or close it.'],
      ['Answer a survey', 'Open surveys you are asked to answer are under Surveys. Answer each question (1 to 5, yes or no, or in words) and send your answers once.'],
      ['Run a survey', 'HR taps New survey: the questions, who answers, the days it is open, whether it is anonymous, and from how many answers the results show. Then Open it: tell everyone.'],
      ['See the results', 'Averages, yes %, and what people wrote, shown once enough people have answered; each department apart only when it has that many.']
    ],
    ifs: [
      ['My department head is not offered', 'Your department has no head on the org chart. Send it to HR or management.'],
      ['The results are hidden', 'They show once the least number of answers set for the survey is in, so that nobody can be picked out.'],
      ['A button is missing', 'New survey, Change the survey, Open it and Close the survey show to HR. Sent to me shows to department heads, HR and management. Give feedback shows to people with an employee record.', ['feedback:x.new_survey', 'surveyView:x.edit_survey', 'surveyView:x.open_survey', 'surveyView:x.close_survey']],
      ['Add a question', 'In a survey, Add a question adds one more: a rating, a choice or words.'],
      ['What each status means: Staff survey', 'Draft: being prepared; nothing is posted or sent yet. Open: people can answer. Closed: no more answers; results stay.']
    ],
    tips: ['In a small department, people may guess who sent something even without a name.', 'Department heads see the results of surveys of their department.'],
    rel: ['workforce', 'reviews', 'announcements'] },

  { id: 'rentals', g: 'sales', tiles: ['rentals'], icon: 'handshake', pages: ['rentals', 'rentalForm', 'rentalView'], t: 'Rentals', by: ['ops.rental.create', 'ops.rental.handover'],
    kw: 'rent rental hire lease equipment scaffolding deposit return damage day week month',
    sum: 'Goods you rent out: a rate a day, a week or a month, handed over to the customer, billed for the days so far, taken back with any damage.',
    steps: [
      ['Set up an item for rent', 'Under Items for rent, pick the goods, the service the rent is billed as (with its SAC and GST), the rates and the deposit for each.'],
      ['Make a rental', 'Tap New rental: the customer, the day it starts and is expected back, the store, and the items with how many and whether by the day, week or month.'],
      ['Hand it over', 'The store taps Hand it over: the goods leave the store for the customer\'s site, and stay in your stock there.'],
      ['Bill', 'Tap Bill up to today: a draft order for the rent since the last bill. A week or month begun counts whole. Confirm and bill it as usual.'],
      ['Take it back', 'When goods come back, enter how many and any damage with what was damaged, and tap Take it back: the days up to then and the damage are billed, and the goods go back to the store.']
    ],
    ifs: [
      ['A button is missing', 'Hand it over and Take it back show to the store; New rental, Bill up to today and changing the rental to sales; Set up an item for rent to the sales manager.', ['*right']],
      ['The deposit', 'The deposit is noted on the rental. Take it under Collect as an advance from the customer, and give it back as a refund.'],
      ['Add an item, Change the rental and Cancel the rental', 'Add an item adds another thing to the rental. While it is a draft, Change the rental changes it and Cancel the rental drops it (a reason is asked).'],
      ['What each status means: Rental', 'Draft: being prepared; nothing is posted or sent yet. Out: with the customer; billed by the day. Came back: back; the final bill is due. Closed: billed in full. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Not back yet in red means the expected day has passed.'],
    rel: ['order', 'bill', 'stock'] },

  { id: 'deployments', g: 'sales', tiles: ['deployments'], icon: 'badge', pages: ['deployments'], t: 'Staff at client sites', by: ['ops.deployment.create', 'ops.deployment_bill.create'],
    kw: 'manpower deployment security housekeeping guard client site bill rate staffing outsourcing',
    sum: 'Your people working at clients\' sites, and each site\'s monthly bill from the days they were there.',
    steps: [
      ['Add a client site', 'Under Client sites, add the client, the site, the service it is billed as and, to count days from attendance, the work site people check in at.'],
      ['Deploy someone', 'Under People on sites, tap Deploy someone: who, which site, as what, from and until, and the bill rate by the day or the month. A person is on one site at a time.'],
      ['Bill the month', 'Under Monthly bill, pick the site and the month: each person\'s days are worked out (attendance at the site\'s work site, half days as half; or the days deployed). Change a day count if needed and tap Make the order for this month.']
    ],
    ifs: [
      ['How the amount is worked out', 'By the day: the rate × days present at the site. By the month: the rate × the share of the month deployed (15 of 30 days = half).'],
      ['A button is missing', 'Adding sites and billing show to sales managers and the GM; deploying also to HR.', ['*right']],
      ['Make the order is missing', 'It shows once the month has an amount and the site has not been billed for it; a billed month shows its order number instead.', ['deployments:ctr.make_bill']]
    ],
    tips: ['Each site is billed once a month; the order is a draft to confirm and bill as usual.'],
    rel: ['order', 'team_attendance', 'employees'] },

  { id: 'fleet', g: 'stores', tiles: ['fleet'], icon: 'local_shipping', pages: ['fleet', 'tripView'], t: 'Fleet and trips', by: ['ops.trip.create', 'ops.trip.bill'],
    kw: 'vehicle lorry truck tempo trip driver fuel diesel toll odometer mileage freight transport insurance permit fitness pollution road tax',
    sum: 'Your vehicles and their papers, each trip with its driver and odometer, what was paid on the way, and the freight billed to the customer.',
    steps: [
      ['Add the vehicles', 'Under Vehicles, tap Add a vehicle: the registration number, our own or hired (and its owner), and the day each paper runs out: insurance, permit, fitness, pollution certificate and road tax.'],
      ['Start a trip', 'Under Trips, tap Start a trip: the vehicle, the driver, from and to, the day and the odometer. For a customer\'s goods add the customer, the freight and the service it is billed as.'],
      ['Record what was paid', 'On the trip, tap Add what was paid: fuel with its litres, toll, driver allowance, loading or a repair, and where it was paid from. Each makes a draft payment voucher for Accounts to post.'],
      ['Finish and bill', 'Tap Trip done with the day and the odometer at the end. Then Bill the freight makes a draft order to the customer, to confirm and bill as usual.']
    ],
    ifs: [
      ['A paper is about to run out', 'Vehicles shows it in amber (red once past), and the people who keep the vehicles are told once, the number of days ahead set in Settings › stock.'],
      ['The odometer is refused', 'A trip starts at or above the reading the vehicle ended its last trip on, and ends above where it started. A hired vehicle may leave it blank.', ['tripView:flt.odo_end']],
      ['Start a trip is missing, or a vehicle is not in the list', 'Add an active vehicle first; a vehicle already on a trip is left out until that trip is done.', ['fleet:flt.new_trip']],
      ['Bill the freight is missing', 'It shows once the trip is done and has freight and a customer, to sales managers, the GM and the store manager. A billed trip shows its order.', ['tripView:flt.bill', '*right']],
      ['Cancel the trip is missing', 'Only a trip under way with nothing paid can be cancelled; once money is paid, finish it.', ['tripView:flt.cancel', 'tripView:flt.end', 'tripView:flt.add_expense']],
      ['Change the trip', 'Before a trip starts, Change the trip changes its vehicle, driver, places or day.'],
      ['What each status means: Trip', 'Open: on the road. Done: finished. Billed: freight billed. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['km a litre is worked out from finished trips and the fuel put in on them.'],
    rel: ['order', 'vouchers', 'deliver'] },

  { id: 'client_stock', g: 'stores', tiles: ['client_stock'], icon: 'warehouse', pages: ['clientStock'], t: 'Client stock', by: ['ops.warehouse_move.create', 'ops.warehouse_bill.create'],
    kw: 'warehousing storage godown client goods third party pallet carton handling rent space inward outward',
    sum: 'Goods clients store with us: kept apart from our own stock, moved in and out on their instructions, and billed each month for the days held and the handling.',
    steps: [
      ['Add the client\'s goods', 'Under Goods and rates, tap Add a client\'s goods: the client, what it is, what it is counted in, the storage rate a unit a day, the handling rates in and out, and the service it is billed as.'],
      ['Goods in and out', 'Under In and out, tap Goods in or Goods out: the goods, the quantity, the day and the place in our warehouse. Goods out need the client\'s instruction number and never more than is held there.'],
      ['See what is held', 'Held now shows every client\'s goods by place.'],
      ['Bill the month', 'Under Monthly bill, pick the client and the month: storage is each day\'s closing quantity × the rate, plus the handling. Once the month is over, tap Make the order for this month.']
    ],
    ifs: [
      ['Is it in our stock or books?', 'No. Client goods have no value in our books and never show in our stock, stock counts or reports.'],
      ['A movement was entered by mistake', 'Cancel it from In and out with a reason, while its month is not billed and the goods are still there.', ['clientStock:cs.cancel']],
      ['Monthly bill or a button is missing', 'Billing shows to sales managers, the GM and the Accounts Manager; goods in and out to the store; the bill is made once a client and month, after the month ends.', ['*right', 'clientStock:cs.make_bill', 'clientStock:cs.goods_in']]
    ],
    tips: ['Use the place for the bay or rack, so Held now tells the store where to pick.'],
    rel: ['stock', 'order'] },

  { id: 'kitchen', g: 'sales', tiles: ['kitchen'], icon: 'restaurant', pages: ['kitchen', 'kotTable'], t: 'Kitchen orders', by: ['ops.kitchen_order.create', 'ops.kitchen_order_line.edit'],
    kw: 'restaurant hotel cafe kot kitchen order ticket table waiter chef dish menu recipe ingredients serve bill table',
    sum: 'Orders taken at the tables go to the kitchen screen; once served, the table is billed at the counter and the ingredients leave the store by recipe.',
    steps: [
      ['Set up tables and recipes', 'Under Tables, tap Add a table. Under Recipes, tap Add a recipe: the dish, how many it makes, and each ingredient with its quantity in its stock unit.'],
      ['Take the order', 'Tap a table, then Order dishes: each dish, how many and a note for the kitchen, and Send to the kitchen. Order again for the same table as often as needed.'],
      ['Cook and serve', 'The Kitchen tab lists every dish waiting, oldest first. Tap Start cooking, Ready, then Served as each moves on.'],
      ['Bill the table', 'With the counter open (Counter sale), tap Bill the table once every dish is served: one counter bill for all its orders, paid by cash, UPI or card. The table is free again.']
    ],
    ifs: [
      ['Bill the table is missing', 'It shows once every dish of the table is served or cancelled, to people who sell at the counter; open the counter first.', ['kotTable:kot.bill', '*right']],
      ['A dish was ordered by mistake', 'On the table, cancel it with a reason while the kitchen has not started it.', ['kotTable:kot.cancel_dish']],
      ['The store did not hold enough', 'The bill is made anyway: what the store held leaves stock, and the store manager is told what ran short, to check the count or the recipe.'],
      ['A dish has no recipe', 'It is billed as usual and nothing leaves the store for it.'],
      ['Start cooking, Add a table or Add a recipe is missing', 'The kitchen steps show to kitchen staff and the floor; tables to sales managers and the GM; recipes to them and the store manager.', ['kitchen:kot.new_table', 'kitchen:kot.new_recipe', 'kotTable:kot.add_dishes']],
      ['Another dish', 'Another dish adds one more line to the table\'s order before it goes to the kitchen.'],
      ['What each status means: Dish on a kitchen order', 'New: sent to the kitchen. Cooking: being made. Ready: ready to serve. Served: at the table. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
    ],
    tips: ['Keep dishes as service items with the restaurant SAC, so their GST follows the restaurant rate.'],
    rel: ['pos', 'stock'] },

  { id: 'bookings', g: 'sales', tiles: ['bookings'], icon: 'hotel', pages: ['bookings', 'bookingView'], t: 'Bookings', by: ['ops.booking.create', 'ops.booking.edit'],
    kw: 'reservation room hotel homestay resort hall banquet table booking check in check out advance stay night guest availability calendar',
    sum: 'Rooms, tables, halls or vehicles booked by date, with an advance; check-in, and check-out that bills the stay.',
    steps: [
      ['Add what can be booked', 'Under Rooms and halls, tap Add a room, table or hall: its name, whether it is charged a night or a day, the rate, how many people it takes and the service it is billed as.'],
      ['Book it', 'Tap New booking, or an empty day on the calendar: what, who pays, the guest, the dates and any advance taken. Something already booked for those days is refused.'],
      ['Check in', 'On the day, open the booking and tap Check in.'],
      ['Check out and bill', 'Tap Check out and bill with the day they left: the nights or days at the agreed rate become a draft order; the advance is set off against the bill.']
    ],
    ifs: [
      ['Nights or days?', 'A room charged a night counts the nights: the check-out day is free for the next guest. A hall charged a day counts every day booked.'],
      ['The guest did not come, or cancelled', 'Open the booking and tap Did not come or Cancel the booking with a reason. An advance taken stays on the customer\'s account to refund or use.', ['bookingView:res.edit']],
      ['Check in is missing', 'It shows from the booking\'s first day, to people who handle bookings; Check out shows once they are staying.', ['bookingView:res.check_in', 'bookingView:res.check_out', '*right']],
      ['New booking or Add a room is missing', 'Booking shows to sales and the counter once something can be booked; adding rooms to sales managers and the GM.', ['bookings:res.new', 'bookings:res.new_unit', 'bookings:res.book']],
      ['Change the booking', 'Before check-in, Change the booking changes the dates, the room or hall, or the guests.'],
      ['Online booking: the link for customers', 'Switch it on in Settings › Sales (Online booking), then on People and services (or Rooms and halls) tap Make the booking link, and Copy the link or Share on WhatsApp: put it on WhatsApp, Google Maps or a visiting card. Customers pick a time or days and give their name and mobile, without signing in. Make a new link (the old one stops) if the link went where it should not. Settings also say how many days ahead, how soon an appointment may start, how many requests one mobile may have waiting and how many an hour.'],
      ['Requests from the booking link: Waiting for confirmation', 'A request goes into the day or the calendar at once as Waiting for confirmation and holds that time: nobody else can take it, online or at the desk. Under Waiting for confirmation, Confirm books it to our customer with that mobile (or e-mail), else to the customer set for online requests (Online requests from someone not yet a customer go to), or pick another; Make a customer adds them first. Decline needs a reason, which the customer sees, and frees the time. After deciding, Tell on WhatsApp sends them the answer; their status link shows it too. Whoever acts first decides: the next person is told it is already decided.', ['bookings:bk.make']],
      ['Nobody has decided: it moves up', 'Those who book are told first. If nobody decides within the minutes set in Settings (30 at first; sooner when the time is near), the request moves up to the next level (moved up to level 2, then 3, up to the owner) and they are told; at the top they are reminded. Everyone it passed can still decide. A request whose time has passed still holds: Its time has passed: decide.'],
      ['Declining several requests together', 'When more than one request waits, each has a tick box. Tick them and tap Decline the ticked, then give one reason (the customers see it): each is declined in turn. One that someone else decided meanwhile stops the rest and says so.', ['bookings:bk.pick', 'bookings:bk.decline_ticked']],
      ['The customer changed or cancelled', 'From their status link a customer may change the time (or the days) or cancel, until it starts. A change waits for confirmation again, even one confirmed before, and shows Changed online; the old time is freed. A cancel frees the time. Whoever confirmed it and those it was put to are told. A customer abroad picks their country for the mobile. One mobile, and one phone or computer, may have only as many requests waiting as Settings allow.']
    ],
    tips: ['The calendar shows booked days light and stays dark; tap one to open it.'],
    rel: ['order', 'collect'] },

  { id: 'appointments', g: 'sales', tiles: ['appointments'], icon: 'event', pages: ['appointments', 'apptView'], t: 'Appointments', by: ['ops.appointment.create', 'ops.appointment.edit'],
    kw: 'appointment slot clinic doctor salon spa parlour consultation booking time schedule reminder whatsapp no show',
    sum: 'People who give services, with their days and hours; appointments booked in free slots, reminded on WhatsApp, and billed once done.',
    steps: [
      ['Set up people and services', 'Under People and services, tap Add a person (the days and hours they work) and Add a service (how many minutes it takes and its price).'],
      ['Book a slot', 'Tap New appointment: the customer, the service, with whom and the day. Only free times are offered, 15 minutes apart; pick one.'],
      ['Remind them', 'On the appointment, Remind on WhatsApp opens a message with the service, day and time.'],
      ['On the day', 'Tap Arrived when they come, and Done and bill when it is over: the service is billed as a draft order.']
    ],
    ifs: [
      ['A time is not offered', 'It is outside the person\'s hours, on a day they do not work, already past today, or runs into another appointment of theirs.'],
      ['They did not come, or cancelled', 'Open the appointment and tap Did not come or Cancel with a reason; the time is free again.', ['apptView:apt.edit']],
      ['Arrived or Done is missing', 'They show from the appointment\'s day, to people who handle appointments; Remind shows while it is booked and has a mobile.', ['apptView:apt.arrived', 'apptView:apt.done', '*right']],
      ['New appointment or Add a person is missing', 'Booking shows once there is a person and a service; setting them up to sales managers and the GM.', ['appointments:apt.new']],
      ['Online booking: the link for customers', 'Switch it on in Settings › Sales (Online booking), then on People and services (or Rooms and halls) tap Make the booking link, and Copy the link or Share on WhatsApp: put it on WhatsApp, Google Maps or a visiting card. Customers pick a time or days and give their name and mobile, without signing in. Make a new link (the old one stops) if the link went where it should not. Settings also say how many days ahead, how soon an appointment may start, how many requests one mobile may have waiting and how many an hour.'],
      ['Requests from the booking link: Waiting for confirmation', 'A request goes into the day or the calendar at once as Waiting for confirmation and holds that time: nobody else can take it, online or at the desk. Under Waiting for confirmation, Confirm books it to our customer with that mobile (or e-mail), else to the customer set for online requests (Online requests from someone not yet a customer go to), or pick another; Make a customer adds them first. Decline needs a reason, which the customer sees, and frees the time. After deciding, Tell on WhatsApp sends them the answer; their status link shows it too. Whoever acts first decides: the next person is told it is already decided.', ['appointments:bk.make']],
      ['Nobody has decided: it moves up', 'Those who book are told first. If nobody decides within the minutes set in Settings (30 at first; sooner when the time is near), the request moves up to the next level (moved up to level 2, then 3, up to the owner) and they are told; at the top they are reminded. Everyone it passed can still decide. A request whose time has passed still holds: Its time has passed: decide.'],
      ['Declining several requests together', 'When more than one request waits, each has a tick box. Tick them and tap Decline the ticked, then give one reason (the customers see it): each is declined in turn. One that someone else decided meanwhile stops the rest and says so.', ['appointments:bk.pick', 'appointments:bk.decline_ticked']],
      ['The customer changed or cancelled', 'From their status link a customer may change the time (or the days) or cancel, until it starts. A change waits for confirmation again, even one confirmed before, and shows Changed online; the old time is freed. A cancel frees the time. Whoever confirmed it and those it was put to are told. A customer abroad picks their country for the mobile. One mobile, and one phone or computer, may have only as many requests waiting as Settings allow.']
    ],
    tips: ['Change the time from the appointment while it is still booked: it keeps its number.'],
    rel: ['order', 'collect'] },

  { id: 'patients', g: 'sales', tiles: ['patients'], icon: 'clinical_notes', pages: ['patients', 'patientView', 'visitForm', 'rxPrint'], t: 'Patients', by: ['ops.patient_visit.create'],
    kw: 'patient clinic hospital doctor nurse visit consultation vitals blood pressure diagnosis prescription medicine allergy history record',
    sum: 'Each patient\'s record and visits: vitals, notes, diagnosis and a printable prescription, kept sealed for doctors and nurses only.',
    steps: [
      ['Add the patient', 'Tap Add a patient and pick them from the customers: sex, date of birth, blood group, allergies and long-term conditions.'],
      ['Start the visit', 'From Today\'s appointments tap Start the visit, or open the patient and tap New visit. A customer who walks in becomes a patient with the visit.'],
      ['Write it up', 'Fill the vitals and what they came with; the doctor adds notes, the diagnosis and each medicine with how to take it and for how many days. Save as you go.'],
      ['Close and print', 'Tap Save and close the visit (a diagnosis is needed), then Print the prescription. History lists every visit, newest first.']
    ],
    ifs: [
      ['Who can see these records?', 'Only people with the Doctor or Nurse job role (and the Super admins). The values are sealed: the sheet and the edit log never hold them in plain text.'],
      ['A closed visit has a mistake', 'A closed visit cannot be changed; start a new visit with the correction.'],
      ['Start the visit is missing for an appointment', 'Today\'s appointments show when appointments are on; one already visited shows Done.', ['patients:pat.start', 'patients:pat.new', '*right']],
      ['The allergy warning', 'An allergy on the record shows in red on the patient, the visit and the prescription.', ['patientView:pat.new_visit', 'patientView:pat.edit']]
    ],
    tips: ['Give the Doctor and Nurse job roles only to the people who treat patients.'],
    rel: ['appointments'] },

  { id: 'courses', g: 'sales', tiles: ['courses'], icon: 'school', pages: ['courses', 'enrBatchView', 'enrCert'], t: 'Courses and students', by: ['ops.enrolment.create', 'ops.class_attendance.create'],
    kw: 'course batch student enrolment admission fee instalment class attendance trainer tuition coaching institute certificate',
    sum: 'Courses and their batches, students enrolled with the fee in monthly parts billed as each falls due, attendance by class, and a certificate at the end.',
    steps: [
      ['Set up the course', 'Under Courses, tap Add a course: its name, the service the fee is billed as, the fee, how many monthly parts and how many classes.'],
      ['Start a batch', 'Under Batches, tap Start a batch: the course, a name, the start, the class days and time, the trainer and the places.'],
      ['Enrol students', 'Open the batch and tap Enrol a student: the student (a customer), the fee if it differs, and when the first part is due. A part due already is billed at once; each later one is billed the night it falls due, as a draft order.'],
      ['Mark the classes', 'Tap Mark a class, pick the day and tick who came. Each student shows how many classes they attended.'],
      ['Finish', 'Tap Completed for a student who finishes (Certificate prints theirs), or Left with a reason: the parts not yet billed are dropped.']
    ],
    ifs: [
      ['Enrol a student is missing', 'It shows while the batch is open and has a place left, to sales and the counter.', ['enrBatchView:enr.enrol', '*right']],
      ['A fee does not divide evenly', 'The parts are equal to the paisa and the last one takes what is left, so they add up to the fee.'],
      ['A class was marked wrong', 'Mark the same day again: it replaces what was marked.', ['enrBatchView:enr.mark']],
      ['Completed, Left or Certificate is missing', 'Completed and Left show for a student still enrolled; Certificate once they have completed.', ['enrBatchView:enr.complete', 'enrBatchView:enr.certificate', 'courses:enr.new_batch']],
      ['What each status means: Course batch', 'Open: running; students can enrol. Done: finished. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['What each status means: Enrolment', 'Active: studying; instalments billed as due. Completed: completed. Left: left the course; no more instalments.']
    ],
    tips: ['People who enrol students are told each night the fee orders made, to confirm and bill them.'],
    rel: ['order', 'collect'] },

  { id: 'events', g: 'sales', tiles: ['events'], icon: 'celebration', pages: ['events', 'eventView'], t: 'Events', by: ['ops.event.create', 'ops.event_cost.create'],
    kw: 'event wedding reception party conference venue guests vendor decoration catering checklist billing stage advance balance profit',
    sum: 'An event for a client with its checklist, what is bought from vendors for it, the stages it is billed in, and its profit.',
    steps: [
      ['Plan the event', 'Tap New event: the client, what it is, the date, venue and guests, and a checklist, one line each.'],
      ['Add what is bought', 'On the event, tap Add from a vendor for each thing: the vendor, what, how many and the rate. Purchase then taps Order from (the vendor) to make one draft purchase order of that vendor\'s lines.'],
      ['Bill the client', 'Tap Add a billing stage (advance, balance…) with the amount and day; tap Make the order on a stage when it is due: a draft order to the client.'],
      ['Follow it through', 'Tick the checklist as things are done (who ticked is kept). The profit shows what is billed less what is bought, before GST. Mark it done after the day.']
    ],
    ifs: [
      ['Order from is missing', 'It shows to people who make purchase orders, for each vendor with lines not yet ordered.', ['eventView:evt.add_cost', '*right']],
      ['Make the order is missing on a stage', 'A stage billed already shows its order number instead.', ['eventView:evt.bill_now', 'eventView:evt.add_stage']],
      ['The event was cancelled', 'Tap Cancel the event with a reason; orders made already stay, to be cancelled in Orders and Purchase orders if needed.'],
      ['New event is missing', 'Events are planned by sales managers, the sales team and the GM; purchase sees them and adds what is bought.', ['events:evt.new']],
      ['Change the event', 'Change the event changes its date, place, price or billing stages while nothing has been billed for them.']
    ],
    tips: ['Keep each vendor\'s lines together so Purchase sends one order to each.'],
    rel: ['order', 'buy'] },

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

  { id: 'settlements', g: 'accounts', tiles: ['settlements'], icon: 'account_balance_wallet', pages: ['settlements'], t: 'Marketplace payouts', by: ['ops.mkp_settlement.create'],
    kw: 'marketplace amazon flipkart meesho settlement payout commission fees tcs tds reconciliation order reference',
    sum: 'A marketplace\'s settlement file matched to our bills; the payout posted as a receipt and the fees and TCS as a payment voucher.',
    steps: [
      ['Bring in the file', 'Tap Bring in a settlement: the marketplace, the customer our bills to it are made to, the bank it was paid into, the day and the payout reference, then pick the settlement file (CSV).'],
      ['Check the match', 'Each order reference is matched to our bill (its order\'s PO number or the bill number). Lines with no bill, settled before, or whose sale less fees, TCS and TDS is not the payout are shown in red.'],
      ['Post', 'Tap Post the matched orders: a receipt of the sale less TDS (TDS kept back) settles those bills, and a draft payment voucher takes the fees and TCS out of the bank, for Accounts to post. The bank then shows the payout.']
    ],
    ifs: [
      ['Lines were left out', 'Post them from a later file once their bills are made; a line is never settled twice.', ['settlements:mkp.post']],
      ['Where the fees and TCS go', 'Fees to Marketplace commission and fees (5345), TCS to TCS collected by marketplaces (1496), to claim in the GST return.'],
      ['Bring in a settlement is missing', 'Settlements are posted by the Accounts Manager and the Accountant.', ['*right', 'settlements:mkp.new']]
    ],
    tips: ['Put the marketplace\'s order number in the order\'s PO number (Online orders does this) so the file matches by itself.'],
    rel: ['collect', 'vouchers', 'online'] },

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

  { id: 'farm', g: 'stores', tiles: ['farm'], icon: 'agriculture', pages: ['farm', 'cycleView'], t: 'Crops and livestock', by: ['ops.crop_cycle.create', 'ops.cycle_entry.create'],
    kw: 'farm agriculture crop paddy season sowing harvest field plot fertiliser seed livestock poultry dairy broiler shed feed mortality yield cost per acre',
    sum: 'Plots and the cycles on them: a crop or a batch of animals, what goes into it, what it yields, and the harvest into stock at its cost.',
    steps: [
      ['Add the plots', 'Under Plots, tap Add a plot: a field, shed, pond or greenhouse, with its area.'],
      ['Start a cycle', 'Under Cycles, tap Start a cycle: a crop or animals, the plot, the name and season, when it was sown or placed (and how many animals), what is harvested and the store.'],
      ['Record what goes in', 'On the cycle, tap Input from stock for seed, fertiliser or feed (taken from the store at its cost), Labour and Other cost for the rest; for animals, Deaths and Yield too.'],
      ['Harvest', 'Tap Harvest into stock with the quantity: it goes into stock at the cycle\'s cost so far, and the cycle ends. The cost an acre and a unit are shown.']
    ],
    ifs: [
      ['How the cost is booked', 'Inputs move from stock to work in progress; at the harvest the stock is valued at the whole cost, taking the inputs out of work in progress and the labour and other costs (paid through payroll or vouchers) into production costs absorbed.'],
      ['A cycle ends without a harvest', 'Tap End without a harvest with a reason; Accounts is told to write off what is left in work in progress.', ['cycleView:crp.close']],
      ['The boxes change with what is recorded', 'An input asks what was used and how much; labour and other costs ask the cost; deaths, yield and the harvest ask the quantity.', ['cycleView:crp.input', 'cycleView:crp.qty', 'cycleView:crp.cost']],
      ['A button is missing', 'Cycles are run by the GM, the production supervisor and the store; entries are added while a cycle runs.', ['*right', 'farm:crp.start', 'farm:crp.new_plot']],
      ['What each status means: Crop or livestock cycle', 'Running: inputs are added to its cost. Harvested: the harvest is in stock. Closed: finished; its cost is settled.']
    ],
    tips: ['One cycle a plot at a time: harvest or end it before starting the next season.'],
    rel: ['stock', 'production'] },

  { id: 'weighing', g: 'stores', tiles: ['weighing'], icon: 'scale', pages: ['weighing'], t: 'Collection and weighing', by: ['ops.weighing.create'],
    kw: 'waste recycling scrap collection route round vehicle weighbridge weighing ticket gross tare net kg material grade pet cardboard',
    sum: 'Collection points on routes, rounds out with a vehicle, and weighing tickets that buy the material or bill for collecting it.',
    steps: [
      ['Add the collection points', 'Under Collection points, tap Add a collection point: its name and route, who it is, and whether we buy the material (a vendor) or bill for collecting it (a customer, with ₹ a kg).'],
      ['Send out a round', 'Under Weighing, tap Send out a round: the route, vehicle and driver. Tap Back when it returns.'],
      ['Weigh each load', 'Tap Weigh a load: the point, the material and grade, gross and tare (the net is worked out), the rate when buying, and the store.'],
      ['What follows', 'A bought load becomes a draft purchase order at that rate: purchase sends it and the store receives the goods as usual. A collected load becomes a draft order for the collection, and the material goes into stock at no cost.']
    ],
    ifs: [
      ['Stock by grade', 'Each grade is an item counted in kg; Stock by grade shows what is held of each.'],
      ['A point is refused', 'A buying point must be a vendor, a billing point a customer with a service and a rate a kg.'],
      ['A button is missing', 'Points are set up by the store manager, sales managers and the GM; rounds and weighing by the store.', ['*right', 'weighing:wst.new_point', 'weighing:wst.weigh', 'weighing:wst.new_round', 'weighing:wst.back', 'weighing:wst.round', 'weighing:wst.rounds']]
    ],
    tips: ['Weigh the empty vehicle once each day and use it as the tare.'],
    rel: ['buy', 'receive', 'order', 'stock'] },

  { id: 'formulas', g: 'stores', tiles: ['formulas'], icon: 'science', pages: ['formulas', 'formulaView', 'batchRecord'], t: 'Formulas and batches', by: ['ops.formula.create', 'ops.batch_record.edit'],
    kw: 'formula recipe percentage batch size scale chemical paint food pharma version batch record step reading ph work order',
    sum: 'A product\'s formula by percentage of a standard batch, with versions; scaled to any batch size into a work order, with a batch record of each step.',
    steps: [
      ['Write the formula', 'Tap Add a formula: the product, the standard batch, each ingredient\'s % (they add up to 100) and the steps of the batch record, with the reading each step needs, if any.'],
      ['Approve it', 'Someone other than who prepared it taps Approve this version: the product\'s bill of material is made from it and the version before is retired. To change it later, Make a new version.'],
      ['Work out any size', 'On the formula, type a batch size to see each ingredient\'s quantity for it.'],
      ['Make a batch', 'Tap Make a batch with its size, the day and the stores: a planned work order (release it and give material under Production) and its batch record.'],
      ['Keep the batch record', 'Under Batch records, tap Done on each step in order, typing the reading where asked; who and when are kept. The record closes with its last step.']
    ],
    ifs: [
      ['Approve is refused', 'The person who prepared a version cannot approve it.', ['formulaView:bat.edit', 'formulas:bat.new']],
      ['Make a batch is missing', 'It shows on an approved version, to people who make work orders. Production must be on.', ['formulaView:bat.make', 'formulaView:bat.new_version', '*right']],
      ['A step will not tick', 'Steps are done in order, and a step with a reading needs it typed first.', ['batchRecord:bat.done', 'batchRecord:bat.open_wo']],
      ['Change the draft and Open the work order', 'A formula that is still a draft can be changed with Change the draft; once approved it is fixed (make a new version). On a batch record, Open the work order opens the work order it was made under.'],
      ['What each status means: Formula', 'Draft: being prepared; nothing is posted or sent yet. Active: approved by someone else; batches use it. Replaced: a newer version is in use.']
    ],
    tips: ['Keep the standard batch to the size you usually make, so the bill of material reads naturally.'],
    rel: ['production', 'mrp'] },

  { id: 'rnd', g: 'quality', tiles: ['rnd_lab'], icon: 'science', pages: ['rnd', 'rndProject', 'rndTrial', 'rndTrialForm'], t: 'R&D lab', by: ['rnd.project.create', 'rnd.trial.create', 'rnd.test_result.create', 'rnd.trial.approve'],
    kw: 'research development r&d lab formulation trial version specification parameter test result grade shelf life stability accelerated study cfu ph carrier cost',
    sum: 'New products worked out in the lab: a project with its specification, trials in versions with their cost, each test graded, shelf-life studies with reminders, and approval by someone else.',
    steps: [
      ['Keep the parameters', 'Under Parameters, tap Add a parameter: What is tested (cell count, pH, moisture…), its Unit, the Kind of result (a number, pass or fail, or text) and the Usual method. A parameter no longer used is marked No longer used, never deleted.'],
      ['Start a project', 'Under Projects, tap New project: the Name of the project, the Kind of product, its Form, What it should achieve, the Target cost for each unit, Started on and the Target date. It starts at the stage Idea.'],
      ['Write the specification', 'On the project, tap Add a check to the specification: pick the Parameter, the Lowest and Highest values, the Target and the Method of testing; tick Must pass for the trial to pass for a mandatory check. A check that already has results is retired with Retire this check, never taken out.'],
      ['Make a trial', 'Tap New trial: the Batch size and Unit of the batch, How it is made, and each ingredient (Add an ingredient) with its quantity, unit and What it does (active, carrier, additive, solvent). The % of the batch and the Cost of the batch and of each unit are worked out as you type, against the target. It is saved as a Draft; the project moves to Trials.'],
      ['Mark it as made', 'When the lab has made it, tap Mark as made with the day it was made: the trial is Made. Change the draft is no longer offered. Add photos or reports keeps lab photos and reports with the trial.'],
      ['Enter the tests', 'In the Tests grid, tap a cell, type the Result and the day Tested on, and Save. Each result is graded Good or Rejected against the limits. Enter again keeps the latest. While results come in the trial is Being tested (testing); once every mandatory check has a first result it is Passed, or Failed if a mandatory check was rejected.'],
      ['Try again with a new version', 'Tap New version and say what changes: a new draft (v2, v3…) is made from it with the same ingredients, to change and make again. The project shows each version with the one it came from.'],
      ['Run a shelf-life study', 'On a trial that is made (best once it passed), tap Start a shelf-life study: where it is Kept at (ambient, 25 °C, 54 °C accelerated…), About the conditions, Started on and Check on days (0, 30, 90, 180). Each check day is To be checked (due); the R&D team gets a reminder the night a check falls due, and Due checks lists them, late ones marked. A check is Done once every check of the specification has a result that day; Skip it with a reason, or Stop the study. The project moves to the stage Shelf-life study.'],
      ['Approve', 'Someone who may approve (the R&D head, the owner or the GM), never the person who made the trial or saved it, taps Approve: the trial is Approved and the project takes it (stage Approved). Reject turns it down and Drop the trial leaves it aside, each with a reason.']
    ],
    ifs: [
      ['I do not see the ingredients or the cost', 'Ingredients, quantities, rates and cost are secret: only people who may see the formula (the R&D head, the scientists, the owner and the GM) see them. A lab technician sees the trial, its method and its tests, and enters results, but never the formula or the cost, on the screen, in the reports or in the history.'],
      ['Approve is missing or refused', 'Approve shows to people who may approve R&D trials, on a trial that Passed or Failed; Reject also on one that is made or being tested. The person who made the trial, or who saved it, cannot approve it. A trial that Failed, or whose shelf-life study had a mandatory check rejected, is approved only with a reason.', ['rndTrial:rnd.approve', 'rndTrial:rnd.reject', '*right']],
      ['New version, Start a shelf-life study and Mark as made are missing', 'Mark as made shows on a draft; Start a shelf-life study on a trial that is made or later (not rejected or dropped); New version on any trial. Each shows only to people who may make trials, and none on a project that was dropped. Drop the trial shows to the person who made or saved it, or an approver, until it is decided. Change the draft shows on a draft to people who see its formula; Stop the study on a running study.', ['rndTrial:rnd.edit_trial', 'rndTrial:rnd.mark_made', 'rndTrial:rnd.study_start', 'rndTrial:rnd.new_version', 'rndTrial:rnd.drop_trial', 'rndTrial:rnd.stop_study', '*right']],
      ['Put on hold, Resume and Drop the project', 'People who may change projects can Put on hold (with a reason) and Resume a project, or Drop the project (with a reason). A dropped project takes no new trials. Change the details changes its name, objective, dates and target cost. Once approved or dropped, its stage no longer changes.', ['rndProject:rnd.edit_project', 'rndProject:rnd.resume', '*right']],
      ['Add a check to the specification and New trial are missing', 'They show to people who may change the specification or make trials, on a project that was not dropped.', ['rndProject:rnd.add_spec', 'rndProject:rnd.new_trial']],
      ['Add photos or reports is missing', 'It shows to people who may change trials and see the formula, on a trial that was not dropped. Files are PDF or pictures of at most 5 MB.', ['rndTrial:rnd.add_files']],
      ['Where a version came from', 'A trial made as a new version shows the trial it came from; tap it to open that one. The versions made from it are listed under it.', ['rndTrial:rnd.from_no']],
      ['The Unit box of an ingredient is missing', 'It shows once the ingredient is picked, with the units that item has (kg, bags…). The % of the batch shows only when the batch and every ingredient are in weight, or all in volume.', ['rndTrialForm:field.unit']],
      ['A cell of the Tests grid will not open for typing', 'Results are entered on a trial that is made or being tested (or later, for shelf-life checks), on a check that is still in use and a check day that was not skipped, by people who may enter test results. The Tests grid shows once the specification has a check. A number check takes a number only.', ['rndTrial:rnd.tests', 'rndTrial:rnd.result', '*right']],
      ['Reports', 'Under Reports: the Trials register, the Test results and the Shelf-life checks, each with its filters, to print or download. A lab technician\'s copies carry no ingredients or cost.'],
      ['What each status means: Project', 'Idea: written down, no trial yet. Trials: trials are being made and tested. Shelf life: a shelf-life study is running. Approved: a trial was approved; the project takes it. On hold: stopped for now, with the reason. Dropped: given up, with the reason.'],
      ['What each status means: Trial', 'Draft: being prepared; it can still be changed. Made: made in the lab, waiting for tests. Testing: results are coming in. Passed: every mandatory check was good. Failed: a mandatory check was rejected. Approved: approved by someone else; the project takes it. Rejected: turned down, with the reason. Dropped: left aside, with the reason.'],
      ['What each status means: Shelf-life study', 'Running: check days are still to come. Done: every check day is done or skipped. Stopped: stopped by hand, with the reason.'],
      ['What each status means: Shelf-life check', 'Due: to be checked on its day; a reminder comes that night. Done: every check of the specification has a result. Skipped: not done, with the reason.']
    ],
    tips: ['Name the change in each new version (more carrier, less water…), so the version chain reads like a lab notebook.', 'Start a shelf-life study as soon as a trial passes: an accelerated study at 54 °C gives a first answer in two weeks.'],
    rel: ['formulas', 'production', 'item'] },

  { id: 'timesheets', g: 'mywork', tiles: ['timesheets'], icon: 'schedule', pages: ['timesheets'], t: 'Timesheets', by: ['ops.timesheet.create'],
    kw: 'timesheet hours project work billable approve week',
    sum: 'Your hours on projects, day by day, and their approval.',
    steps: [
      ['Enter your hours', 'Tap + on the day, pick the project, enter the hours and what you did.'],
      ['Send', 'At the end of the week tap Send these hours.'],
      ['Approve', 'The project lead ticks the hours under To approve and tags them approved, or sends them back with the reason.']
    ],
    ifs: [
      ['My project is not listed', 'Ask its lead to add you under People.'],
      ['They came back', 'Change them and send again.', ['timesheets:x.send']],
      ['Tick all', 'When checking your team\'s hours, Tick all ticks every line shown, to approve them together.'],
      ['What each status means: Timesheet', 'Draft: being prepared; nothing is posted or sent yet. Sent: sent to the manager to approve. Approved: approved; billable hours go to the project bill. Turned down: turned down, with the reason.']
    ],
    tips: ['Hours not for the customer: take the tick off To be billed.'],
    rel: ['tasks', 'contracts2'] },

  { id: 'quick_buy', g: 'mywork', tiles: ['quick_buy'], icon: 'bolt', pages: ['quickBuy', 'quickForm', 'quickView'], t: 'Spot or emergency buy',
    by: ['purchase.quick_purchase.approve', 'purchase.quick_purchase.store', 'purchase.quick_purchase.account', 'purchase.quick_purchase.review', 'purchase.quick_purchase.unblock'],
    kw: 'spot purchase emergency purchase urgent buy shop cash bill photo repay breakdown tyre local purchase petty quick purchase approve confirm',
    sum: 'Buy something small from a shop at once: a spot purchase is approved before you buy, an emergency is bought first and confirmed after.',
    steps: [
      ['Which one', 'Tap Spot or emergency buy. New spot purchase: a senior approves it before you buy. New emergency purchase: something needed now; you buy it and the senior you name is told at once and confirms it later. Each has a most it may cost, set by the company.'],
      ['Ask', 'Pick the approver (your line manager comes first), what it is for and why, and for a repair which asset needs it. For each thing pick the item, or Not in the list: say what it is, with the unit; then the quantity and the rate you expect. Add a line for more. Tap Ask for approval (spot) or Tell the approver (emergency).'],
      ['The bill', 'Once a spot purchase is approved, or at once for an emergency, open it and fill The bill: their bill number and date, the shop, its phone and GST number, the rate before GST of each line, the GST on the bill and the bill total. Tap Photograph the bill, then Save the bill. An emergency\'s bill is due within the hours the company set (24 to start with).'],
      ['The store records it', 'The store opens Quick purchases to record and, for each thing, says how it went: issued to a person (it comes back), an employee asset in their name, or used up, with who holds it and any serial numbers. Tap Record in the store. Nothing goes into stock. Someone other than the buyer records it.'],
      ['Accounts', 'Accounts open Quick purchase bills, check the bill and tap Record the bill. Paid by the buyer: it is owed to them until Repay by bank or Repay with salary (added to the next payroll as Purchases repaid, outside the pay). Above an amount the company pays the shop directly from the account picked.'],
      ['The review', 'Every emergency is reviewed within the days set: the approver\'s line manager (else the Purchase head) opens it under Reviews for me, writes what happened and what would prevent a repeat, may give an action to someone, and taps Save the review.']
    ],
    ifs: [
      ['Spot or emergency: which to use', 'Spot when there is time to ask: it waits for the approver\'s Approve before you buy. Emergency when it cannot wait (a breakdown, a safety need): buy now, enter the bill, and the approver confirms it or turns it down after. Either one above the most it may cost is refused: ask Purchase to buy it on a purchase order.'],
      ['Fuel, EV charging or travel', 'These are not quick purchases: they are paid back through an expense claim. The form refuses them.'],
      ['The item is kept in the store', 'If an emergency asks for an item the store keeps, say why it was not taken from the store (not where it was needed, the store could not be reached) and add a note.'],
      ['Entering for someone else', 'For an emergency you may enter it for another person who bought it (Bought by): they are the buyer and are repaid; you are shown as Entered by.', ['quickForm:field.buyer_user_id']],
      ['Equipment kept for years', 'On a spot purchase of something not in the list, tick It is equipment kept for years (an asset) when it will be used for years: ticking it refuses the spot purchase, since an asset is bought on a purchase order (ask Purchase), or as an emergency if it cannot wait. On an emergency the store may record such a thing as an employee asset in someone\'s name. With more than one line, Remove the line takes one out.', ['quickForm:qb.is_asset', 'quickForm:qb.remove']],
      ['The asset that needs the repair', 'When it is for a Repair, say which asset needs it. With fixed assets in use, pick it from the list (tag and name) or tap the scan button and scan its tag; for something not in the register (a rented machine, the office roof) pick Not in the register: say which and type it. Without fixed assets, type it, e.g. Press 3 motor or the lorry number. The approver and the reviewer see the other repairs of the same asset in the last 90 days, and the page of the asset lists its repairs.', ['quickForm:qb.asset_other']],
      ['If you are the owner or a senior manager', 'People at level L1 or L2 (the owner, the managing director, the General Manager) need no approver: the form has no Approver box and Save it approves the purchase as it is saved. A spot purchase may be bought at once; an emergency is confirmed already. Everything after stays the same: the bill and its photo, the store, Accounts and repaying. The Purchase head (else Accounts) reviews each such emergency after the bill, as a check on the books; a late bill is marked late but blocks nobody. The levels are set in Settings › purchase (Spot and emergency purchases: levels that need no approver).'],
      ['The shop has a GST number', 'When you type the shop\'s GST number you are asked whether the bill is a tax invoice: only a tax invoice gives input GST. For a thing not in the list pick its GST rate (0 % and the rates in force); an item from the list takes its own GST rate.'],
      ['Who pays the shop', 'Paid by: I paid (repay me), or The company pays the shop. Above the amount shown the company always pays the shop. A turned-down emergency the company still pays needs Accounts to give the reason.', ['quickView:qb.paid_from', 'quickView:qb.why_pay']],
      ['Turn down or Confirm', 'The approver sees it under To approve and in Approvals. A spot purchase: Approve or Turn down, with a comment. An emergency: Confirm or Turn down; it was already bought, so a turned-down emergency is still recorded, and Accounts decide whether it is repaid. The approver has no Send back; a wrong bill is sent back by the store or Accounts (below).'],
      ['The bill was late', 'An emergency bill entered after the hours set is marked Bill late, the approver and their manager are told, and the buyer is blocked until the review: no new spot or emergency purchase. An L1 or L2 senior may Lift the block (unblock) before the review, with a reason.', ['quickView:qb.unblock']],
      ['No bill 20 hours on', 'Every 15 minutes the app reminds the buyer and the approver of an emergency with no bill after 20 hours. Each night it tells the reviewer of reviews past their day (Review overdue) and puts shops used more than the set number of times on Shops to register.'],
      ['Withdraw', 'While it waits, the buyer (or whoever entered it) can tap Withdraw with a reason.', ['quickView:qb.withdraw']],
      ['Take back', 'When recording, the store may pick the Item a line not in the list really is, or keep it as written on the bill. A thing issued to a person can be taken back into a store when it is returned: open the purchase and tap Take back beside the line, then pick the store.', ['quickView:action.take_back', 'quickView:field.item']],
      ['Shops to register', 'A shop used more than 3 times in 90 days (both are settings) shows on Shops to register for Purchase. Tap Make it a vendor: the party form opens filled with its name, GST number and phone; add the rest and save it.'],
      ['Repay by bank or salary', 'Accounts pick Repay by bank (the account, the date and the bank reference) or Repay with salary. A turned-down purchase is repaid only with a reason: Why it is repaid though turned down.', ['quickView:qb.why_repay']],
      ['Do not repay', 'A turned-down emergency the buyer paid for: Accounts may tap Do not repay and give the reason. Nothing is owed to the buyer any more, the entry is taken back from the expense and the input GST, and the buyer is told. Goods issued to a person are then not taken back into stock, and an employee asset it made costs the company nothing. Once reviewed it is closed.', ['quickView:qb.no_repay']],
      ['The bill is wrong', 'The store (before recording it) or Accounts (before recording the bill, even after the store has) may tap Send back to correct the bill and say what is wrong. It goes back to the buyer, who opens it, finds the bill filled in as before, corrects it and saves it again; the time of the first bill still counts for lateness. If the store had recorded it, that entry is undone and the store records it again. Nobody sends back their own purchase.', ['quickView:qb.send_back']],
      ['Which tabs you see', 'Mine for your own; To approve when you are named approver; Reviews for me when an emergency waits for your review; Quick purchases to record for the store; Quick purchase bills for Accounts; All quick purchases and Shops to register for Purchase, the owner and the General Manager.'],
      ['"New spot purchase" is missing', 'You are blocked: an emergency bill of yours was late and waits for its review. The page says which one.', ['*right']],
      ['The register', 'Register 10.29 Quick purchases lists every one with its status, dated by the bill date, else the day it was entered.'],
      ['Settings that change this', 'Under Settings › purchase: Spot purchase: most it may cost; Emergency purchase: most it may cost; Accounts pays the shop directly above; how many one person may raise in the period, and the period; hours to enter the bill; days until it is reviewed; when a shop is flagged to become a vendor and the days counted; what they may be for and what is refused.'],
      ['What each status means: Spot or emergency purchase', 'Asked: waiting for the approver (spot) or for the bill (emergency). Approved: a spot purchase approved; buy it and enter the bill. Bought: the bill is in; waiting for the store. In the store record: the store has recorded it; waiting for Accounts. Accounts done: in the books; to be repaid if the buyer paid. Closed: done. Turned down: a spot purchase the approver turned down. Withdrawn: taken back by whoever raised it. Cancelled: stopped.']
    ],
    tips: ['Photograph the bill at the shop: the photo goes with it and nobody has to ask for it later.', 'A shop you use often should become a vendor: then Purchase can order from it the usual way.'],
    rel: ['approve', 'exp_claims', 'buy', 'registers'] },

  { id: 'exp_claims', g: 'mywork', tiles: ['exp_claims'], icon: 'receipt', pages: ['expClaims', 'expClaimForm', 'expClaimView'], t: 'Expense claims', by: ['fin.expense_claim.approve', 'fin.expense_claim.pay'],
    kw: 'expense claim reimbursement travel bus taxi own vehicle scooter km lodging food phone bill repay salary',
    sum: 'Get back money you spent for work: travel, own vehicle by km, lodging, food, phone or things bought.',
    steps: [
      ['Start', 'Tap Expense claims, then New claim, and say what the trip or work was.'],
      ['Each expense', 'For each one: the date, the kind, what it was and the amount. For your own vehicle give the km; the amount is worked out at the rate per km.'],
      ['The bill', 'Photograph the bill or attach the PDF. Above the amount shown on the screen a bill is needed.'],
      ['Send', 'Tap Send the claim. Your line manager checks it, then Accounts, who may allow less on a line and say why.'],
      ['Repaid', 'Accounts repays it by bank, or with your next salary, outside the pay: no tax, PF or ESI on it.']
    ],
    ifs: [
      ['It was sent back', 'Read the note, tap Edit, correct it and send it again. It goes through the checks once more.'],
      ['You spent it long ago', 'Claims are taken only within the days set by Accounts. Ask Accounts.'],
      ['"New claim" is missing', 'Only people with an employee record can claim expenses. Ask HR to add you as an employee.', ['*right', 'expClaims:x.new']],
      ['Claiming the same again', 'Open one of your own claims and tap Claim again: a new claim with the same purpose and lines (kind, words, amount or km) opens, dated today. Change the dates and amounts that differ, attach the bills again and send it. The earlier claim is not changed.', ['expClaimView:x.again']],
      ['Add an expense, Approve, Turn down and Withdraw', 'Add an expense adds another line to your claim. Your line manager, then Accounts, see Approve and Turn down (a reason) on a claim waiting for them. While your claim waits, Withdraw takes it back.'],
      ['What each status means: Expense claim', 'Waiting: waiting for the line manager, then Accounts. Came back: sent back to you to change and send again. Approved: approved; to be repaid. With the next salary: to be repaid with the next salary. Paid: repaid. Turned down: turned down, with the reason. Withdrawn: taken back by the person who raised it.']
    ],
    tips: ['Claim soon after each trip, with the bills: it is checked faster.'],
    rel: ['my_pay', 'petty_cash'] },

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
      ['Goods sent to a branch with another GSTIN need an e-invoice', 'Their tax invoice (TI) is listed on E-invoice and e-way bill beside the bills, marked Transfer: the receiving branch is the buyer. Put it in the file for the portal and bring the answer back as for a bill; the IRN then shows on the transfer. If the transfer is cancelled, cancel the IRN on the portal within 24 hours.'],
      ['A button is missing', 'Bring in GSTR-2B, Match again, Match with our bill and Take the match off show to people who match the input credit. Post the set-off, Mark filed and Correct a document show only to the person allowed to post returns, usually the Accounts Manager; a quarterly filer posts the set-off in the quarter\'s last month. The e-invoice buttons (IRN, e-way bill number, the portal files) show to people who prepare e-invoices. The portal files need the branch\'s GSTIN.', ['*right', 'gstReturns:x.json', 'gstReturns:x.filed', 'gstReturns:x.bring_2b', 'gstReturns:x.match_2b', 'gstReturns:x.link', 'gstReturns:x.unmatch', 'gstReturns:x.post_setoff', 'gstReturns:x.am_new', 'gstReturns:x.transfer', 'gstReturns:x.irn', 'gstReturns:x.eway_no', 'gstReturns:x.einv_file', 'gstReturns:x.eway_file']],
      ['Settings that change this', 'Settings › payments: "GST: quarterly returns (QRMP) from this month, the first of a quarter, as 2027-01; none = monthly" files returns by quarter with IFF; "GST: bills to unregistered buyers of other states above this are listed one by one (₹)" sets the large B2C limit; "GST: e-invoices are needed (turnover above ₹5 crore)" opens the e-invoice files; "GST: take back the input credit on goods lost, stolen, destroyed or written off (section 17(5)(h))" reverses credit on such stock adjustments.'],
      ['Goods imported: the bill of entry', 'When imported goods clear customs, open the import order and tap Enter the bill of entry (Accounts): its number, date, the Port code, the Assessable value, the Basic customs duty, the Social welfare surcharge, any other duty, the IGST and cess paid, and whether it was paid From our bank or By the customs broker (who then bills us). The duty is a cost of the goods: it goes onto the goods from the order still held, the rest to consumption. The IGST and cess are input credit of goods imported (GSTR-3B 4(A)(1)), claimed in the bill of entry\'s month. Receive the goods first.']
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
      ['A button is missing', 'Record a challan, Match and Take the match off show to people in Accounts who look after TDS. Cancel this challan shows only to the Accounts Manager, not the Accountant. Certificate given shows to people who issue certificates. The TCS set-up (items and customers) is changed only by those allowed to keep it.', ['*right', 'tdsReturns:x.record', 'tdsReturns:x.cancel', 'tdsReturns:x.give', 'tdsReturns:x.match', 'tdsReturns:x.unmatch', 'tdsReturns:ecl.remove', 'tdsReturns:field.item', 'tdsReturns:field.customer']],
      ['Return data (Excel) and Statement for the party', 'Return data (Excel) gives the quarter\'s deductions in the layout of the return, to fill in the return utility. Statement for the party lists what was deducted from one party, to send them with the certificate.']
    ],
    tips: ['Salary TDS is paid from Payroll and returned under Statutory returns.'],
    rel: ['expense_bills', 'collect', 'statutory'] },

  { id: 'fixed_assets', g: 'accounts', tiles: ['fixed_assets'], icon: 'precision_manufacturing', pages: ['fixedAssets'], t: 'Fixed assets', by: ['mdm.asset.create', 'mdm.asset.post'],
    kw: 'fixed assets machine building furniture computer vehicle capitalise cwip depreciation schedule ii useful life residual sold scrapped tag income tax block physical verification',
    sum: 'Keep the list of machines, buildings, furniture and other assets, their depreciation, and their sale or scrapping.',
    steps: [
      ['What we already had', 'Set the cut-over date in Opening balances first. Then add each old asset with its cost and the depreciation up to that date, or bring them from Excel. Their totals go into Opening balances.'],
      ['To capitalise', 'Capital goods received or billed, and building work in progress, wait here. Tick the bill, freight and installation that make one asset and tap Make an asset.'],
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
    tips: ['An asset kept by a person shows in their clearance when they leave.'],
    rel: ['opening', 'vouchers', 'finals'] },

  { id: 'period_end', g: 'accounts', tiles: ['period_end'], icon: 'event_available', pages: ['periodEnd'], t: 'Month and year end', by: ['fin.period_lock.edit', 'mdm.fiscal_year.close'],
    kw: 'month end year end lock period close year reopen accrual provision prepaid recurring reverse closing stock net realisable value retained earnings carry forward',
    sum: 'Finish each month and close the year: lock what is done, spread prepaid expenses, check the closing stock, move the profit to reserves.',
    steps: [
      ['Before you lock', 'Tap Month and year end and Before you lock on a month. It shows what is still to do; tap a line to open that screen.'],
      ['Lock', 'The Accounts Manager locks everything, or only sales, purchase, payroll or bank. Nothing dated in that month can then be posted there.'],
      ['Accruals', 'In a journal, fill Reverse by itself on. On that day it reverses itself.'],
      ['Recurring and prepaid', 'On a posted voucher tap Repeat every month, or here spread a prepaid expense over its months. Each one comes as a draft.'],
      ['Closing stock', 'Pick the date. Enter what one unit would fetch for items below their cost; someone else posts the write-down.'],
      ['Year end', 'When the year is over and the list is done, the Accounts Manager locks the year. Then someone in management closes it.']
    ],
    ifs: [
      ['The app has become slow after some years', 'On Year end, set aside a closed year that ended more than a year ago. Nothing is deleted and old reports still open; Bring the old years back undoes it.'],
      ['An entry was forgotten in a locked month', 'The Accounts Manager opens the month again with a reason, and locks it after.'],
      ['The auditor wants a change after closing', 'Management opens the year again with a reason; make the entry, lock and close again.'],
      ['A recurring voucher was not made', 'The reason is shown beside it and sent to Accounts. Put it right and tap Start again.'],
      ['The year carries no gratuity cost', 'Open Staff provisions, pick the last day under Gratuity and tap Bring the provision up to date. Someone else in Accounts posts it; only the change is posted.'],
      ['Earned leave not yet taken is not in the books', 'Open Staff provisions and bring Leave encashment up to date for the last day. It counts earned leave and leave marked encashable, at the day\'s wages (wages ÷ 26, or ÷ 30 on calendar days); someone else in Accounts posts it, and only the change is posted.'],
      ['A button is missing', 'Lock and Open again show to the Accounts Manager and the owner. Close the year, Open the year again and Bring the old years back show to the owner or GM; the person who locked the year does not close it. Spread a prepaid expense and Stop show to people who keep recurring vouchers; Post shows on a draft made by someone else. Open the new year shows to people allowed to set up years.', ['*right', 'periodEnd:x.unlock', 'periodEnd:x.lock', 'periodEnd:x.spread', 'periodEnd:x.stop', 'periodEnd:x.post', 'periodEnd:x.new_year', 'periodEnd:x.close_go', 'periodEnd:x.unlock_year', 'periodEnd:x.reopen', 'periodEnd:x.aside_back']],
      ['All stock, Take the lock off and Set years aside', 'On Closing stock, All stock shows every item and not only those worth less than they cost. A year that was locked can be opened again with Take the lock off (a reason) by the people who lock years, usually the Accounts Manager and the owner. Once years are closed and more than a year old, Set this year and those before it aside makes the books lighter: the old files stay as they were.'],
      ['What each status means: Recurring voucher', 'Active: a draft is made on its day each month. Stopped: stopped; nothing more happens by itself. Finished: its last month is done.'],
      ['What each status means: Closing stock check', 'Draft: being prepared; nothing is posted or sent yet. Posted: entered in the books. Cancelled: stopped before it was finished; whatever it had posted is taken back.']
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
      ['Settings that change this', 'Settings › audit › "Audit: round amounts are multiples of": entries in exact multiples of this amount are listed under Scrutiny as round amounts.']
    ],
    tips: ['The limits of the scrutiny are under Settings, Audit.'],
    rel: ['finals', 'books', 'period_end'] },

  { id: 'budgets', g: 'accounts', tiles: ['budgets'], icon: 'savings', pages: ['budgets', 'budgetView', 'budgetForm'], t: 'Budgets', by: ['fin.budget.create', 'fin.budget.approve'],
    kw: 'budget actual variance cost centre on order committed over budget allow revise forecast capital',
    sum: 'Plan the year for the company or a cost centre, compare it with what was spent, and stop or warn before spending goes over.',
    steps: [
      ['Cost centres', 'Add a cost centre for each part of the business you follow. Tick The department\'s spending goes here: material given, services, claims and salaries of that department go to it by themselves.'],
      ['New budget', 'Pick the year and who it is for. Start empty, from last year\'s actual figures or from last year\'s budget.'],
      ['Fill it', 'Add ledgers and type the amount for the year; it is spread over twelve months. Month by month changes single months. Or fill it from Excel.'],
      ['Send for approval', 'The owner or the General Manager approves it or sends it back. Whoever prepared it cannot approve it.'],
      ['Budget and actual', 'Pick the month. See the budget, the actual, what is on order, what is left in the year and what the year may come to. Tap a ledger for its months.'],
      ['Over budget', 'When a request, an order or a voucher goes over, you are told. If it is refused, ask for it to be allowed; it is decided here.']
    ],
    ifs: [
      ['The plan changes', 'Open the approved budget and tap Revise. The revision takes its place when approved.'],
      ['It was allowed', 'Open the request, order or voucher and send it again.'],
      ['A department head wants to see', 'They see the cost centres of their own department.'],
      ['A button is missing', 'New budget, Send for approval and Cancel show to people who prepare budgets. Add a cost centre shows to people who keep cost centres. Revise shows to the approver, the owner or GM.', ['*right', 'budgets:x.new', 'budgets:x.add_cc', 'budgetView:x.send', 'budgetView:x.revise', 'budgetView:action.cancel']],
      ['Moving budget from one ledger to another', 'On an approved budget, Move between ledgers takes an amount from one ledger, from a month you pick, month by month as far as each month holds, and gives the same months to another ledger of the same kind (expenses to expenses, income to income). Say why. The owner or General Manager approves it on the budget; until then nothing changes. The year\'s total stays the same, and every move stays listed on the budget and in the edit log. For bigger changes, Revise the budget instead.', ['budgetView:x.move']],
      ['What each status means: Budget', 'Draft: being prepared; nothing is posted or sent yet. Waiting for approval: waiting for someone to approve it (in Approvals). Approved: approved; spending is checked against it. Replaced: a revised budget took its place. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['An amendment that goes over the budget', 'When an amendment raises an order\'s value and the budget is checked (Settings: budget check warn or block), the new value is checked as sending the order was: the pop-up Over the budget shows the ledger, what is budgeted and used. With warn you may Go ahead with a reason (it is kept as over the budget); with block it is stopped until someone allowed lets it through (Ask for it to be allowed). Lowering an order is never stopped.']
    ],
    tips: ['Off, warn or refuse, the year or up to the month, and the tolerance are under Settings, Budget.'],
    rel: ['finals', 'vouchers', 'request'] },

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

  { id: 'forex', g: 'accounts', tiles: ['forex'], icon: 'currency_exchange', pages: ['forex'], t: 'Foreign currency', by: ['mdm.exchange_rate.create', 'fin.receipt.create', 'fin.payment.create'],
    kw: 'foreign currency exchange rate dollar euro export import gain loss revaluation fema usd eur',
    sum: 'Orders and bills in another currency, the money received and paid in it, and the exchange differences.',
    steps: [
      ['Rates', 'Enter the rupees for one of each currency, from the bank or the reference rate. The latest one on or before a day is used.'],
      ['Orders', 'In a customer order or a purchase order pick the currency and check the rate. Enter the prices in it.'],
      ['Bills', 'A bill takes the rate of its own day. The printed bill shows both. From abroad there is no GST on the bill: IGST is paid at customs.'],
      ['Money received or paid', 'Tap Money received or Money paid: the amount in the currency, the rupees in the bank, the charges. The exchange difference is booked by itself.'],
      ['Month end', 'Pick the day and tap Make the journal. Someone else posts it, and it goes back by itself the next day.']
    ],
    ifs: [
      ['The money is more than the bills', 'The rest waits on account and the next bill in that currency takes it.'],
      ['Bringing the money in is late', 'The bill is marked. The number of months is under Settings, Payments.'],
      ['A purchase order in a currency changes', 'It is not amended: close it short and make a new one.'],
      ['A button is missing', 'Money received shows to people who record receipts and Money paid to people who record payments. At month end, Make the journal shows to Accounts once every currency has a rate for the day and there is a gain or loss to book.', ['*right', 'forex:x.receive', 'forex:x.pay', 'forex:x.reval_make']],
      ['Dues in a currency from before DigiTrans', 'Bring them in with Import from Excel, Opening dues: give the Currency (e.g. USD) and the amount still due in it. The Rate is the rupees for one unit; left blank, the rate kept for the bill date is used. They then show among the open bills and are settled in the currency like any bill, the difference going to exchange gain or loss.', []],
      ['Goods imported: the bill of entry', 'When imported goods clear customs, open the import order and tap Enter the bill of entry (Accounts): its number, date, the Port code, the Assessable value, the Basic customs duty, the Social welfare surcharge, any other duty, the IGST and cess paid, and whether it was paid From our bank or By the customs broker (who then bills us). The duty is a cost of the goods: it goes onto the goods from the order still held, the rest to consumption. The IGST and cess are input credit of goods imported (GSTR-3B 4(A)(1)), claimed in the bill of entry\'s month. Receive the goods first.']
    ],
    tips: ['Rupee receipts and payments do not touch these bills.'],
    rel: ['order', 'buy', 'finals'] },

  { id: 'consol', g: 'accounts', tiles: ['consol'], icon: 'hub', pages: ['consol'], t: 'Consolidated accounts', by: ['fin.consol_entity.create', 'fin.consol_entity.approve'],
    kw: 'consolidated group accounts subsidiary associate joint venture goodwill minority interest elimination balance sheet',
    sum: 'One balance sheet, profit and loss and cash flow for this company and the group companies kept here.',
    steps: [
      ['Link the companies', 'On Group companies, link each company kept here and the party it trades as, in both companies.'],
      ['Set-up', 'Add each company: how it is taken in, our share, from when, what the shares cost, and its capital and reserves on that day.'],
      ['Approval', 'The owner or the General Manager approves it. Until then it is not taken in.'],
      ['Read the statements', 'Pick the dates. What was sold, owed and lent within the group is taken out, with the profit still in stock.'],
      ['Worksheet', 'Each line by company, what was adjusted, and the group. Taken out and adjusted lists every entry.'],
      ['Adjustments', 'For dividends within the group, goodwill impaired or other policies, add an adjustment by line. Someone else approves it.']
    ],
    ifs: [
      ['Group balances do not agree', 'The difference is shown. Settle it under Group balances; it stays in other current assets or liabilities.'],
      ['A company is not in DigiTrans', 'It is not in these accounts. Add its figures outside, or keep it here as a company.'],
      ['Our share changes', 'Change the company under Set-up and have it approved again. Ask the auditor how to show the change.'],
      ['A button is missing', 'Add a company and Add an adjustment show to the Accounts Manager. A draft adjustment is changed by them and approved by the owner or GM, who see the approve button.', ['*right', 'consol:x.add', 'consol:x.new_adj', 'consol:action.edit', 'consol:action.cancel', 'consol:icon.check_circle:csApprove']],
      ['What each status means: Consolidation adjustment', 'Draft: being prepared; nothing is posted or sent yet. Approved: approved; it can go ahead. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['What each status means: Company in the consolidated accounts', 'Draft: being prepared; nothing is posted or sent yet. Approved: included in the consolidated accounts. Stopped: left out from now on.']
    ],
    tips: ['Nothing is posted: the statements are worked out each time.'],
    rel: ['finals', 'group_balances', 'group_report'] },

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
    rel: ['finals', 'registers', 'stores_dash'] },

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
    kw: 'verify check party customer vendor documents gst pan cheque waiver retrieve item tax hsn rate bank declaration',
    sum: 'Everything waiting for you to check, under a heading for each kind: parties, item tax rates, GST rates of HSN/SAC codes, employee bank details, tax declarations. You see only the headings you may check; every check is recorded against you.',
    steps: [
      ['Open the list', 'Tap Verify. Under Parties, the parties waiting are listed with who added them and any missing documents; the other headings list items, codes, bank details and declarations waiting, each with Open and, where it can be done there, its check button.'],
      ['Check the documents', 'Retrieve opens a document beside the details that were entered: compare the two and tick its checks there, or on the page. The PAN, bank account numbers and IFSC show in full to people who verify parties; others see only the last characters of the PAN and account number. Under each, The file shows what was read from it; tick each check: the name, the right document, the number, the GST portal, the bank details. What the file showed already is ticked: still look.'],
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
      ['A party with the same details exists', 'The same GST number means the same party: use that one. A party that shares only its PAN, phone or e-mail with another but has a GST number of its own is saved as a separate party: one business registered in several states (each registration its own vendor, so an order goes to the right one) or a proprietor with several businesses. For a company, LLP, partnership or the like you are warned, so check it is not the same one; a proprietor is not warned. Without a GST number on either party, a shared PAN, phone or e-mail is still a duplicate: use that one, unless it really is a separate business.'],
      ['Credit limit, payment days, TDS', 'These are set by Accounts.', ['partyForm:pt.add']],
      ['Group companies or branches should share one limit', 'Accounts makes one under Parties › Shared credit limits and adds the customers. Each order is checked against what all of them owe and have on order together, and against the customer’s own limit when it has one.', ['parties:cg.title', 'partyForm:field.credit_group', 'creditGroups:cg.new', 'creditGroups:field.credit_limit']],
      ['I can change only the phones and emails', 'Your access allows saving contacts only.'],
      ['A document has expired', 'Mark a document that runs out with This document expires and its Valid until date. The party is e-mailed before and on that date. Once it has expired, new orders, quotations, purchase orders and RFQs with them are stopped or only warned, as Settings says; what is already agreed carries on. Upload the renewed document to start again, or tap Ask to carry on: a manager allowed by Settings decides in Approvals.', ['partyForm:dx.expires_on', 'partyForm:dx.ask']],
      ['Bank account, and the checks at entry', 'Add the party\'s bank account under Bank accounts, typing the number twice. The GST number, the PAN against the legal form, and the numbers on the GST certificate, PAN card and cheque are checked as you save. Files are read to see that they show the same; a difference is a warning. If Accounts sends the party back, the reason shows at the top: correct it and save.', ['partyForm:pv.account_again']],
      ['It says a party with the same name already exists', 'A new customer or vendor whose trade or legal name matches a party already there (ignoring capitals, spaces and punctuation) is not saved at once: open that party instead (and add the customer or vendor role there), or say it is a different business and a separate party is made. Two parties with the same name are easy to mix up on orders and payments, so add the town to the name if they really differ.', []],
      ['Taking the list to Excel', 'Download for Excel (CSV) saves the parties you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.', []],
      ['Agent on a customer', 'When an outside agent brought the customer, pick it as Agent (who brought the customer). It is shown when commission is switched on; the agent must be set up as a vendor. New orders of the customer carry the agent, and its commission plan pays on them.', ['partyForm:field.agent']],
      ['WhatsApp and Add a payment term', 'Tick WhatsApp on a mobile that has it: messages and reminders open WhatsApp on that number. Accounts can add a missing payment term with Add a payment term beside Payment days (any number of days from the bill date or month end).'],
      ['What each status means: Customer', 'Prospect: not bought yet. Active: can be sold to. Inactive: no new orders; can be archived.'],
      ['What each status means: Party', 'Active: in use. Inactive: no longer in use; kept for the records. Merged: a duplicate set aside; it no longer shows in lists.'],
      ['Settings that change this', 'Settings › general: "Levels that may let business with a party carry on although a document has expired (people with the right to decide it)" decides who may grant Ask to carry on; "Read the text of uploaded party documents (GST, PAN, cheque) to check them against what was entered: Google Drive reads photos and PDFs inside this account" makes the file chips (number matches, differs, not found).'],
      ['A file says Not read yet or Could not be read', 'On a new party each file goes up and is read as you pick it, so you can go on with the form; one that shows another party’s number says so at once, and Save waits for a file still going up. If the reading did not finish, the file shows Not read yet, and a poor scan shows Could not be read. Tap Read the files again under the documents to read them now. A file that still cannot be read is checked by eye: open it with Retrieve.', ['partyForm:pv.read_again']],
      ['Their kind of business is not in the list', 'The kinds of business are a starting list that comes with DigiTrans, not a government one, so add yours. On the party form (or the pop-up that adds a party from an order) tap Add a kind of business under the field, type the name and, if you like, a group (blank puts it under Our own); it is added and picked at once. Parties › Kinds of business lists them all with how many parties have each: add, rename, move to another group, or stop using one (parties that have it keep it). A name already in the list is refused. In an Excel import, a kind not in the list is added by itself when the person importing may add kinds, and the check says which. The Super admin and the Sales manager may add kinds; others through Users › Access.', ['parties:kd.title', 'kinds:kd.rename']]
    ],
    rel: ['verify_parties', 'vendors', 'imports'] },

  { id: 'item', g: 'masters', by: ['mdm.item.create', 'mdm.item.edit', 'mdm.item.tax.edit'], tiles: ['item'], icon: 'inventory_2', pages: ['items', 'itemForm'], t: 'Items', flow: 'stock',
    kw: 'item product hsn sac gst rate selling price mrp lowest price unit bag box drum conversion buy in sell in category reorder critical inspect lab checklist storage temperature humidity allergen hazard details attributes',
    sum: 'Every product, material and service the company buys or sells.',
    steps: [
      ['Start', 'Tap Item, then New.'],
      ['Basic details', 'Name, item code, category, stock unit and HSN/SAC code.'],
      ['Other units', 'Bought or sold in a bag, box or drum? Tap Add a unit, pick it and say how many of the stock unit it holds (1 BAG = 50 KGS). Then choose Buy in and Sell in.'],
      ['Storage conditions', 'Open Storage conditions to say how the goods are kept: the temperature and humidity range, the kind of place, hazard, odour, allergens and what to keep them away from. Putting them in the wrong place is then checked.'],
      ['Details for its category', 'If its category has details (such as the FSSAI category or halal), they show under the category. Those marked * must be filled in.'],
      ['Tax', 'Take the GST rate from the HSN code (the usual case). Accounts checks it before the item can be billed or ordered.'],
      ['Prices', 'Selling rate, MRP, the lowest price allowed without approval, and the purchase rate.'],
      ['Stock, quality and lab', 'Reorder level and quantity, the critical reorder level, inspect on arrival, certificate with every delivery, lab sampling and the checklist.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['The critical reorder alert', 'Tick Critical reorder alert on and set the level for items whose purchase cannot wait. The alert blinks.'],
      ['The item has its own GST rate', 'Untick Take the GST rate from the HSN code and give its rate.', ['itemForm:field.tax_follows_hsn']],
      ['Ordering in bags, keeping stock in kg', 'Orders, receipts, bills and deliveries can be in bags; stock, issues and counts stay in kg. The screen shows how many kg each line is. Rates, the MRP and the lowest price on the item are per stock unit.'],
      ['The bag now holds a different amount', 'Change the number on the item. Orders already made keep the amount they were made with.'],
      ['Some boxes are missing or greyed', 'Tax boxes are for Accounts and price boxes for people who set prices; others see them greyed. Stock, quality, lab and expiry boxes show only when your company uses those parts of DigiTrans, and not for services. Save shows only to people who keep the items or check their tax; someone who only keeps the price list changes prices with Change prices.', ['itemForm:field.rate', 'itemForm:field.warranty_months', 'itemForm:field.reorder_level', 'itemForm:field.shelf_life_days', 'itemForm:field.inspect_on_arrival', 'itemForm:field.count_method', 'itemForm:field.lab_testable', 'itemForm:field.coa_required', 'itemForm:field.mfg_date']],
      ['The item has more than one barcode', 'Enter the main Barcode, and any more under Other barcodes, separated by commas: a box, a pack, the maker\'s new code. Scanning any of them finds the item, at the store and at the counter. A barcode can belong to one item only: the save says which item already has it.', []],
      ['Changing many prices at once', 'On Items, Change prices raises or lowers the selling rate of every active item in a category (or every category) by a percentage, rounded to ₹1, ₹5, ₹10 or to the paisa. See the new prices first: an item whose new rate would fall below its lowest price, or whose rate with GST would pass its MRP, is left as it is and listed with the reason. Then Change these prices. Only people who keep the price list see the button; the change is in the edit log. See the new prices stays grey until a percentage is typed.', ['items:rp.apply', 'items:rp.preview']],
      ['It says there is already an item with this name', 'A new item whose name matches one already in the list (ignoring capitals, spaces and punctuation) is not saved at once: the app shows the item there so you can use it instead. If it really is a different item, say so and it is added. Two items with the same name are hard to tell apart on orders, so give it a clearer name if you can.', []],
      ['Adding an item like one already there', 'Open the item that is most like the new one and tap Copy as a new item. The form fills with its category, units, HSN code and GST, prices (when you keep prices), stock and quality settings. Give it its own name (and barcode) and save: it is a new item, and the one you copied from is not changed. Accounts checks the tax of the new item as usual. The button shows for people who keep the items.', ['itemForm:it.copy']],
      ['Which products use this item', 'With production on, an item that goes into a bill of material shows Used to make: each product, how much of the item it needs for how many made, the waste allowed, and Draft when that bill of material is not approved yet. Tap one to open its bill of material. Check it before you stop buying an item or change it.', []],
      ['Taking the list to Excel', 'Download for Excel (CSV) saves the items, with their GST, rate and stock you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.', []],
      ['Supplied by', 'The vendors linked to the item, first choice first, with their lead days and minimum order. People who look after vendors add a vendor from the list, move one up with the arrow or remove one, then tap Keep these vendors. When none is linked yet it says so. When your company orders only linked items, purchase orders for this item go only to these vendors.', ['itemForm:vi.move_up', 'itemForm:vi.none_yet']],
      ['New batch', 'For an item kept by batch, New batch adds a batch to its opening stock: batch number, made on, expiry and quantity.'],
      ['Raw material, goods for resale or finished goods', 'Pick the Item type on the item: raw material, component, packing, semi-finished, finished goods, goods for resale and more (services have none). Items and Stock have an Item type list to show one kind only, and the Items template in Import from Excel has an Item type column (blank = goods for resale). Goods made in production come into stock as production output, apart from goods received.']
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
      ['What each format carries', 'Each format has a column for every field of its screen: parties with their country, a second address line, contact people, bank account, salesperson, agent and price list (and Accounts\' payment terms, credit limit and TDS with a lower-deduction certificate); items with every stock, quality, lab and storage field; locations with code, branch, ranges and capacity; employees with notice period, blood group, home address and emergency contact. The Choices sheet lists what each column accepts, and the note under each caption says how to fill it.'],
      ['Opening stock of an item kept by batch', 'Give one row a batch: the same item, place and cost on each row, with the batch, the day it was made and (if not worked out from the shelf life) the day it expires. The rows of one item open together, as on the item screen.'],
      ['A party outside India', 'Fill Country (a code such as AE, or the name) and State or region outside India, with the postal code; State and PIN code are needed only in India. Give the mobile with its country code.'],
      ['Dates, phone numbers and codes in the file', 'The How to fill sheet gives each column\'s type: number, whole number, date, yes or no, or text with the most characters it takes. The rows to fill are text cells, so a PIN code, phone or account number keeps its leading zero; type dates as dd-mm-yyyy. A date Excel has turned into a date is read correctly whatever it shows. A value that does not fit its column is reported on its row and nothing of that row is saved.'],
      ['Purchase orders still open when starting', 'At go-live, the template Purchase orders still open brings the orders the old books had approved and not yet received in full: one row a line, rows with the same Order number make one order (later rows may leave the vendor and date blank). Already received is what came before go-live: it is in opening stock and its bill in opening dues, so only the rest is due. The orders are opened as approved, dated as in the old books, without asking for approval again; the old number is kept in the order\'s note. An order already received in full, or opened before, is refused.']
    ],
    rel: ['party', 'item', 'employees'] },

  /* ---------------- people & HR ---------------- */
  { id: 'employees', g: 'hr', by: ['mdm.employee.create', 'mdm.employee.edit'], tiles: ['employees'], icon: 'badge', pages: ['employees', 'employeeForm'], t: 'Employees', flow: 'people',
    kw: 'employee staff join sign-in access one-time pin password bank verify move transfer promotion exit resign asset document nominee',
    sum: 'Each person\'s employee record, from joining to exit.',
    steps: [
      ['Add an employee', 'Tap Employees, then New. Enter the name, employment type, date of joining, position, work site and mobile.'],
      ['Give sign-in access', 'Usually given on save. A one-time PIN and password are shown once: give them to the employee in person.'],
      ['Check bank details', 'Bank details are checked by a second person, then marked Bank details checked.'],
      ['Documents and assets', 'Add documents, and issue assets (with tag or serial) and take them back.'],
      ['Record a move', 'Transfer, promotion or change of position, now or from a date.'],
      ['Record exit', 'The last working day ends the sign-in on that day.'],
      ['Joining from a group company', 'Someone transferred here from a group company shows under Joining from a group company. Tap Complete the joining: the form is filled from their record there. Pick the position and save; they keep the same sign-in. Once the other company posts its settlement, their leave, loans and gratuity arrive here (tonight, or tap Take over).']
    ],
    ifs: [
      ['The employee forgot their PIN', 'Open the employee and issue a new one-time PIN and password.'],
      ['No sign-in yet', 'Give sign-in access from the employee\'s record.', ['employeeForm:field.sign_in']],
      ['A button is missing on the employee form', 'Move and Record exit show to HR. Bank details checked shows to the person who checks bank details, never the one who entered them. Salary, Canteen and facilities, Recovery and Suspend show to the people who look after pay. New one-time PIN and password shows to people who give sign-in access, and only for someone whose every role is below their own level (the Super admin and an owner: anyone but the Super admin). An employee who has left shows none of them. The Leave card with Balances shows only to people who keep leave balances (HR).', ['*right', 'employeeForm:action.move', 'employeeForm:action.record_exit', 'employeeForm:action.verify_bank', 'employeeForm:action.new_secrets', 'employeeForm:action.nominees', 'employeeForm:action.issue_asset', 'employeeForm:x.salary', 'employeeForm:x.canteen', 'employeeForm:action.recovery_short', 'employeeForm:x.suspend', 'employeeForm:x.reinstate']],
      ['Anniversaries and probation coming up', 'People who keep the employees see Coming up for people this week on Home: work anniversaries (years with us, counted from service with the group when they moved from a group company), probation ending (confirm them or extend it in time) and fixed terms ending. Tap a name to open the person. Birthdays are not shown: the date of birth is kept sealed.', []],
      ['Awards on the service record', 'The employee page lists the person\'s awards and recognition, each with a certificate to print. HR can untick On the experience letter for any win that should not be listed when the person leaves.', ['employeeForm:x.on_letter']],
      ['Balances, Nominees, Encash and Returned', 'On the employee page, Balances shows the leave left by type; Nominees records who receives PF, gratuity and dues; HR can Encash leave (paid with the next salary). When a person hands back a company asset, tap Returned on it.'],
      ['Salary changes, End suspension and Take over', 'A salary change waits for someone allowed to approve salaries: they see Approve and Turn down on it. HR ends a suspension with End suspension. For a person joining from a group company, Take over leave, loans and gratuity brings what moved with them, once the company they left has settled.'],
      ['Someone already signs in: Link a sign-in that exists', 'When the person already has a DigiTrans sign-in (made on Users before their employee record), tap Link a sign-in that exists and pick it: they keep their login and PIN, and My profile, Attendance, Leave and My pay open for them. Give sign-in access does this by itself when a sign-in already uses the person\'s mobile or e-mail. Unlink the sign-in undoes a wrong link (a reason is asked; nobody unlinks their own).', ['employeeForm:lk.link', 'employeeForm:lk.unlink']],
      ['What each status means: Company asset with an employee', 'With the employee: with the person; listed in their exit clearance. Came back: handed back. Lost: lost; recovered at exit if decided. Damaged: came back damaged. Written off: written off; nothing recovered.'],
      ['What each status means: Employee move', 'Scheduled: takes effect on its date. Applied: has taken effect. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['What each status means: Employee', 'Active: working. Suspended: suspended; subsistence paid as set. On long leave: away on long leave. On notice: serving notice before leaving. Left: left; the record is read-only.']
    ],
    rel: ['org_chart', 'profile_changes', 'my_profile'] },

  { id: 'org_chart', g: 'hr', by: ['mdm.position.create', 'mdm.position.approve'], tiles: ['org_chart'], icon: 'account_tree', pages: ['orgChart', 'jdView', 'jdForm'], t: 'Org chart, designations and positions', flow: 'people',
    kw: 'org chart designation position reports to grade headcount vacant acting department head role',
    sum: 'Designations describe jobs; positions are the seats on the chart that people fill.',
    steps: [
      ['Designations', 'Under Designations, add each job title with its department, grade, authority level, usual reporting line and the role its holders get.'],
      ['Positions', 'On the chart, add a position for a designation, with headcount and work site.'],
      ['Approval', 'A new position added by HR waits for the Owner or GM to open it.'],
      ['Vacant and acting', 'A vacant position can be covered by someone with an acting charge.']
    ],
    ifs: [
      ['A button is missing', 'New position, edit and the switch for job-role designations show to HR who keep the chart. Salary bands show only to people allowed to see them.', ['*right', 'orgChart:field.hide_off_jobs', 'orgChart:action.edit', 'orgChart:action.new_position', 'orgChart:field.band_min']],
      ['Writing a job description and KRAs', 'On Designations, the page button opens the designation\'s job description. HR taps Edit: why the job exists, what it does (one on each line), qualification, experience, skills, and its key result areas (KRAs), each with a weight and the KPIs that measure it (a target, a unit and whether higher or lower is better). The weights must make 100%; the editor adds them up as you type. A KRA taken off is kept for past reviews. Leave the KRAs out to review the job by one overall rating. Edit shows for people who may change designations.', ['jdView:jd.edit']],
      ['Adding a Director or anyone above the top', 'Add the designation first (under Designations; its role may need the Super admin), then New position for it and tick Put it at the top of the chart: the position at the top now will report to it, and so does the usual line of its designation. Only the Owner or GM sees the tick box. A designation with no position is not on the chart, only under Structure.', ['orgChart:oc.put_on_top']],
      ['Hide job-role designations that are off', 'On Designations, the designations of job roles that are switched off are kept out of the way; Show and Hide job-role designations that are off brings them in or out.'],
      ['Approve a new position', 'A position HR adds or abolishes waits for the owner or GM, who see the approve button on it in the chart; until then it shows as waiting.'],
      ['What each status means: Position', 'Draft: waiting for the owner or GM. Open: can be filled. Frozen: kept, but not to be filled now. Abolished: no longer on the chart.'],
      ['A designation of that name is switched off', 'A new designation named like a switched-off one in the same department (often the designation of a job role that is off) does not make a second one: that one is switched on and becomes your own, with what you typed, and a message says so. While a designation of that name is on, a second one in the department is refused; another department may use the same name.']
    ],
    rel: ['employees', 'work_sites'] },

  { id: 'work_sites', g: 'hr', tiles: ['work_sites'], icon: 'location_on', pages: ['workSites'], t: 'Work sites', flow: 'people',
    kw: 'work site location geotag latitude longitude radius factory office',
    sum: 'The places people work, with their location for check-in.',
    steps: [
      ['Start', 'Tap Work sites, then New. Give the name, kind and address.'],
      ['Set the location', 'Stand at the site and tap Use where I am now, or type latitude and longitude.'],
      ['Set the radius', 'Check-in radius in metres.']
    ],
    ifs: [
      ['Nothing can be changed', 'Work sites and who works at each are changed only by HR. Others see them read-only.', ['*right', 'workSites:field.people', 'workSites:field.work_site']]
    ],
    rel: ['org_chart'] },

  { id: 'profile_changes', g: 'hr', tiles: ['profile_changes'], icon: 'rule', pages: ['profileChanges'], t: 'Profile changes', flow: 'people',
    kw: 'profile change request employee apply reject hr',
    sum: 'Changes employees ask for in their own profile wait here for HR.',
    steps: [
      ['Open the list', 'Tap Profile changes.'],
      ['Check the change', 'Compare it with the supporting document where needed.'],
      ['Decide', 'Apply or Reject, with a note. The employee is told.']
    ],
    ifs: [
      ['What each status means: Profile change request', 'Waiting: waiting for HR. Applied: HR made the change. Refused: HR did not make it, with the reason. Withdrawn: taken back by the person who raised it.']
    ],
    rel: ['my_profile', 'employees'] },

  /* ---------------- reports ---------------- */
  { id: 'registers', g: 'reports', tiles: ['registers'], icon: 'summarize', pages: ['registers', 'register'], t: 'Registers',
    kw: 'register report print csv excel purchase credit notes tds audit',
    sum: 'Ready-made lists of documents for checking, filing and audit.',
    steps: [
      ['Pick a register', 'Tap Registers and choose one.'],
      ['Filter', 'Set From and To dates and, where offered, the party, department or status, then Find.'],
      ['Print or download', 'Print it, or tap Download and choose Excel or PDF.']
    ],
    ifs: [
      ['Excel or PDF', 'Download opens a small menu. Excel saves the rows shown as a spreadsheet: amounts and quantities are numbers and dates are dates, so you can add them up. PDF makes the report on the company letterhead with the same filters and the totals, from the server, so it takes a moment. Both follow the dates and filters you last chose with Find.', []]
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
    rel: ['users', 'org_chart'] },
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
      ['A user who is also an employee', 'Open the person on Users: Employee record shows the record their sign-in is linked to (Open the employee record). Not linked? Pick an employee with no sign-in and tap Link to this employee, or tap Make an employee record: the employee form opens filled with their name and mobile or e-mail, and saving it links the sign-in. Without the link, My profile, Attendance, Leave and My pay do not open for them.', ['users:lk.pick_emp', 'users:lk.make']],
      ['No edit, PIN or Access button on a person', 'You look after only people whose every role is below your own level: the owner, the General Manager, the Super admin and anyone else at your level or above are changed by the Super admin (an owner looks after everyone but the Super admin). So you cannot give them a new one-time PIN, switch them off or change their access. The same rule decides the roles you can tick when you add or edit someone: a role at your level or above is not offered. Dashboards shows in place of Access to people who set dashboards but do not give access.', ['users:dash.card_title']]
    ],
    rel: ['signin', 'employees'] },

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
      ['Products and parts', 'The Product card at the top shows which product your company has (Purchase desk, Sales, Accounts or Full system) and the parts it holds; screens of a part that is off are not shown to anyone. Only DigiTrans changes it: tap a product, or switch single parts (then the product shows as Custom), write why, then Update. Your Super admin sees the card without buttons.', ['modules:pt.update']],
      ['What each product shows', 'Purchase desk: requests, quotes, orders, vendors and their registers, then goods received at the store (gate, receiving, inspection, return notes) and given out from store against requests, with the stock list. Sales: customers, orders, bills, collection and stock to sell from. Accounts: books, bills, payments and returns, with direct sales bills. Full system: everything your modules allow. A product only hides screens: your books, edit log and approvals carry on underneath, and a hidden part never stops people who still work in a part that is on.', []],
      ['Why you cannot change the parts', 'Your Super admin sees the Product card as text only. Only the DigiTrans account switches a product or a single part, after your workflow is studied, as with modules.', []],
      ['Records of a part that is switched off', 'Nothing is deleted. The screens and their records are hidden while the part is off and come back, as they were, when it is switched on again.', []],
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
      ['Keep a group company here', 'The Super admin taps Add as a company here on a group company (or Add a group company here). It is set up like the company you are in: chart of accounts, settings, number formats from 1, rules and HR set-up. Its books, stock, people and documents stay apart.'],
      ['Switch company', 'Someone with a role in more than one company sees the switch button at the top of Home. Tap it and pick the company: everything you see and save is then that company\'s. The next sign-in opens the company you last worked in.'],
      ['People in both', 'On Users, People in other group companies lists the others. Tap Give roles here: the same person, with the same sign-in, gets roles in this company too. Their roles in each company are separate.'],
      ['Trading between them', 'To buy and sell between two group companies kept here, link them on both sides: edit the group company, pick it as the Company in this DigiTrans and the party it trades as (a customer for what you sell it, a vendor for what you buy from it).']
    ],
    ifs: [
      ['Someone should not see the other company', 'Give them no role there. A person sees only the companies where they hold a role.'],
      ['The GST rates or kinds of business', 'These are kept for the whole group, so a change shows in every company.'],
      ['A button is missing', 'Add a group company here and the company link show to people who keep the group companies. Add as a company here shows to the two Super admins only. Work in this company shows only for companies where you have a role.', ['*right', 'groups:co.add_as', 'groups:co.add', 'groups:ic.company_here', 'groups:co.go', 'branches:field.name']]
    ] }
  ,{ id: 'group_balances', g: 'accounts', tiles: ['group_balances'], icon: 'sync_alt', pages: ['groupBalances'], t: 'Trading with group companies and group balances',
    kw: 'inter-company intercompany group company balance reconcile reconciliation due to due from settle settlement transfer gratuity bill from group company order from group company arms length',
    by: ['sales.sales_order.create', 'purchase.ic_bill.edit', 'fin.ic_settlement.create'],
    sum: 'Orders and bills between group companies kept in this DigiTrans cross into the books of the other, each side still approving and posting in its own. Group balances sets our books against theirs.',
    steps: [
      ['Their order', 'When the purchase order of a group company to us is approved, it shows on Orders under Orders from group companies. Tap Make the sales order: our items with the same name, code or barcode, the quantities in our stock unit and their rates. Confirm, deliver and bill as usual.'],
      ['Our bill reaches them', 'Posting our bill puts it in their books under Supplier bills › Bills from group companies, and their Accounts is told. Our bill shows whether it is waiting, posted or turned down.'],
      ['Their bill to us', 'Open it under Bills from group companies. Once our store has received the goods, tap Post this bill: it is matched with our order like any supplier bill and posts, or goes on hold for a rate or GST difference. Turn it down with a reason if it is wrong; they are told.'],
      ['Group balances', 'For each group company: what they owe us (or we owe them) in our books and in theirs, the difference, and what explains it (bills not yet posted on the other side, TDS). Payments are made and received on Pay vendors and Collect as usual.'],
      ['Staff transfers', 'What transfers left owed (gratuity, loans) shows here too. When it is paid, tap Record a settlement on each side: the payer records We paid them, the other They paid us.']
    ],
    ifs: [
      ['An item is not found', 'Each company keeps its own items. Give ours the same name, code or barcode as theirs, or ask them to correct the bill.'],
      ['It says Not linked', 'Link the company on Group companies on both sides: the company in this DigiTrans and the party it trades as.'],
      ['A difference with nothing listed', 'A receipt was entered here with no payment from them, or an entry was made by hand on one side only. Enter it on the other side.'],
      ['Credit and debit notes', 'A credit or debit note on a bill between group companies reaches the other company too: they take it in under Debit notes or Credit notes › From group companies and post it. Until then it explains the difference here.'],
      ['"Record a settlement" is missing', 'It shows to people in Accounts allowed to record settlements, and only while one side owes the other.', ['groupBalances:ic.settle']],
      ['A payment came back on one side', 'Until both companies have marked it returned, it is listed as returned and explains the difference. A payment that came back before it was recorded is left out.']
    ],
    tips: ['Prices between group companies are related-party transactions: keep them at arm\'s length, as for an outside buyer. They show in the related-party register (12.02).'] }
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
      ['Nobody gets the e-mail', 'The people need an e-mail address: their sign-in, or the work e-mail on their employee record. At most 80 e-mails go out a day.'],
      ['ABC and XYZ', 'A: the few items that make most of the usage value; C: the many that make little. X: used steadily every month; Z: used now and then. AX items need the closest watch.'],
      ['"Stock reports" is missing', 'The stock reports open only for people who may see the registers. Ask whoever looks after users (your Super admin).', ['storesDash:sd.reports']]
    ] }
  ,{ id: 'dashboards', g: 'mywork', tiles: ['dash_sales', 'dash_purchase', 'stores_dash', 'dash_accounts', 'dash_hr', 'dash_ops', 'dash_mgmt'], icon: 'dashboard', pages: ['group', 'dash', 'dashPeople', 'dashFor'], t: 'Dashboards', flow: 'mywork',
    kw: 'dashboard dashboards kpi cards widgets figures at a glance arrange hide show move up down padlock lock locked defaults sales purchase stores accounts hr production operations management people',
    by: ['mdm.user_widget.create'],
    sum: 'Your department at a glance: cards with the figures and short lists that matter to your work, each opening its own screen. Arrange them as you like.',
    steps: [
      ['Open your department', 'Tap your department on Home: Sales, Purchase, Stores, Accounts, People & HR, Production and operations, or Management. It opens on its dashboard; there are no separate dashboard tiles. The department\'s tasks are below the cards, under Work in, for example Work in Sales. Each card shows a figure, a short list or a chart, worked out by the same screens you already use, so the two always agree.'],
      ['Tap a card to open its screen', 'Tap a card\'s name (Open the screen): the screen behind it opens, already filtered, for example Late orders opens Orders at Late. On a list card, {n} more opens the rest.'],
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
    tips: ['Your arrangement is kept for each dashboard on its own: hiding a card on the Sales dashboard leaves the Management dashboard as it was.'],
    rel: ['stores_dash', 'users', 'switches'] }
  ,{ id: 'group_report', g: 'reports', tiles: ['group_report'], icon: 'monitoring', pages: ['groupReport'], t: 'Group report',
    kw: 'group report consolidated consolidation all companies total group total sales purchases stock receivables payables headcount payroll owner general manager',
    by: ['mdm.group.view'],
    sum: 'Every group company kept in this DigiTrans side by side, and the group total with trading between them taken out. For the owner and the General Manager.',
    steps: [
      ['The period', 'Pick From and To and tap Show. Sales, purchases and payroll cost are for that period (the financial year to date at first); stock, amounts to receive and pay, and people are as of today.'],
      ['Each company', 'Its own figures, each with how much of it is with group companies. Open this company switches to it, if you work there.'],
      ['Group total', 'The companies added up, less what they sold to and owe each other, and less what staff transfers left due between them.']
    ],
    ifs: [
      ['A red note says they do not match', 'One company has billed another and the other has not posted the bill yet. Their Accounts posts it under Supplier bills; Group balances lists it.'],
      ['Stock looks high', 'Stock bought from a group company is counted at what was paid for it, which includes the selling company margin.'],
      ['Profit and cash of each company', 'Each company shows the profit of its own profit and loss for the period, and its cash and bank as of today; the group total adds them. Profit within the group is not taken out: when goods sold by one group company to another are still in stock, the seller\'s margin on them is in the total. Consolidated accounts take it out.', []]
    ] }
  ,{ id: 'exits', g: 'hr', tiles: ['exits'], icon: 'logout', pages: ['exits', 'exitDetail'], t: 'Exits: separation, clearance and the full and final settlement', flow: 'exit',
    kw: 'exit leaving separation transfer group company resignation resign retirement end of contract termination dismissal retrenchment death absconding notice period last working day clearance assets return recover waive full and final settlement f&f gratuity leave encashment notice pay recovery bonus relieving letter experience letter exit interview rehire',
    by: ['hr.separation.create', 'hr.separation.approve', 'hr.separation.approve_top', 'hr.exit_clearance.clear', 'hr.payroll_run.create'],
    sum: 'For HR, line managers, the departments that clear and the top: take a separation from the resignation (or HR\'s notice) to the last working day, clear what the person holds, and pay the full and final settlement within two working days.',
    steps: [
      ['Raise', 'An employee resigns from Resign in My work. For any other kind (retirement, end of contract, termination, dismissal, retrenchment, death, absconding) HR taps Start a separation, picks the person and the kind, and gives the reason.'],
      ['Line manager accepts', 'A resignation goes first to the person\'s line manager, who accepts it (or talks to them). HR is told at the same time.'],
      ['Approve the last day', 'HR approves a resignation, retirement, end of contract, death or absconding; the Owner or GM approves a termination, dismissal or retrenchment. Nobody approves one they raised. Set the last working day; if less notice is served than due, choose to recover it, waive it or pay wages in lieu.'],
      ['Notice or at once', 'On the notice route the person is on notice until the last day and their sign-in ends that night. Termination, dismissal, death and absconding end access as soon as they are approved.'],
      ['Clearance', 'The clearance list is drawn up from every part of the app: assets with the person, loans still owed, open purchase requests, approvals and delegations, customers they look after, their sign-in. Each department marks its rows Cleared, or Recover with an amount. Only the Owner, GM or HR manager can waive.'],
      ['Work out the settlement', 'Tap Work out the settlement. It is a payroll run for the person alone: salary to the last day, leave balance encashed, gratuity, bonus (if the company is covered), notice pay or recovery, retrenchment compensation, less loans and items to recover, with income tax worked out again.'],
      ['Approve, release, post and pay', 'It goes the usual payroll way: approved by someone other than the preparer (only once every clearance row is decided), released, posted and paid. Pay it within two working days of the last day.'],
      ['Letters', 'Once paid, the separation is settled and the relieving and experience letters can be downloaded here or by the person.'],
      ['Transfer to a group company', 'Pick the kind Transfer, the group company and the last working day here. Tick what moves: service for gratuity, leave balances, loans and advances. There is no notice. Once approved, the other company completes the joining; the settlement here pays the salary to the last day and only what does not move. The transfer letter is under Letters.']
    ],
    ifs: [
      ['Leave taken during notice', 'HR taps Extend the notice with the days and the reason; the last working day moves on.'],
      ['The person changes their mind', 'Before approval they (or HR) withdraw it. After approval, before the last day, the approver can cancel it; leave given up on going on notice is not given back by itself.', ['exitDetail:x.withdraw']],
      ['Something is not returned', 'Mark the row Recover with its value: it is taken from the settlement. If the settlement is not enough, the rest stays owed and is shown.'],
      ['Gratuity is not due', 'Under five years of continuous service (one year for fixed-term staff) gratuity is not paid, except on death. A part-year over six months counts as a year.'],
      ['The regular payroll already has them', 'Working out the settlement takes the person out of that month\'s unposted payroll, which goes back for approval.'],
      ['A button is missing', 'Each step shows to its own person: Accept to the line manager; Approve and set the last day, Extend the notice and Cancel the separation to HR approvers (some kinds to the top approver only); Work out the settlement to the people who look after pay; Exit interview and the letters to HR once their time comes.', ['exitDetail:x.accept', 'exitDetail:x.approve', 'exitDetail:x.extend', 'exitDetail:x.revoke', 'exitDetail:x.calculate', 'exitDetail:x.interview', 'exitDetail:tr.letter', 'exitDetail:x.relieving', 'exitDetail:x.experience']],
      ['Awards on the experience letter', 'The experience letter lists the person\'s awards (During their service they received: …) through {{RECOGNITION}} in the letter\'s template. A company that wrote its own letter adds {{RECOGNITION}} where the line should go. HR leaves out a win from the employee page.', []],
      ['Withdraw the resignation', 'Until it is approved, the person (or HR for them) can take a resignation back with Withdraw the resignation.']
    ],
    tips: ['Have your CA check the first few settlements: gratuity wages, the bonus and the tax on payments on leaving.', 'Fill in the signatory under Settings › Recruitment so letters are signed.'],
    rel: ['my_exit', 'payroll', 'employees'] },

  { id: 'my_exit', g: 'mywork', emp: true, icon: 'door_open', pages: ['myExit'], t: 'Resign', flow: 'exit',
    kw: 'resign resignation leave the company quit notice period last day withdraw relieving letter experience letter settlement',
    sum: 'For every employee: hand in your resignation, follow it to your last day, and download your relieving and experience letters once your settlement is paid.',
    steps: [
      ['Resign', 'Open Resign. Your notice period starts today; the last day it gives is shown. You can ask for an earlier last day; pick the reason and add a note if you wish.'],
      ['Wait for the decision', 'Your line manager accepts it and HR confirms your last working day. You are told each step.'],
      ['Withdraw', 'Until HR approves it you can withdraw it here.'],
      ['Hand over', 'Return what the company gave you (phone, laptop, tools) before your last day; anything not returned is recovered from your settlement.'],
      ['Settlement and letters', 'Your full and final settlement is paid within two working days of your last day. Then download your relieving and experience letters here.']
    ],
    ifs: [
      ['You asked for an earlier last day', 'Notice not served may be recovered from your settlement unless the company waives it.'],
      ['"Withdraw" or the letters are missing', 'Withdraw the resignation shows until HR approves it. The relieving and experience letters show after your last day, once HR has issued them.', ['*right', 'myExit:x.withdraw', 'myExit:x.relieving', 'myExit:x.experience']]
    ],
    tips: ['Your sign-in ends on your last day: download your payslips from My pay before then.'],
    rel: ['my_pay'] },

  { id: 'statutory', g: 'hr', tiles: ['statutory'], icon: 'account_balance', pages: ['statutory'], t: 'Statutory returns and bonus', flow: 'payroll',
    kw: 'statutory returns pf ecr epfo esi contribution professional tax register tds salary form 138 24q form 130 form 16 annual tax statement filing acknowledgement trrn challan bonus code on wages',
    by: ['hr.statutory.export', 'hr.payroll_run.create'],
    sum: 'For Accounts and HR: make the PF, ESI, professional tax and salary TDS files from the posted payroll, record each filing with its acknowledgement, make employees\' annual tax statements, and work out the statutory bonus.',
    steps: [
      ['Pick the month', 'The month shows its dues (PF and ESI by the 15th, TDS by the 7th) and what is paid, from the payrolls posted for it.'],
      ['PF return', 'Download the ECR file and upload it on the EPFO portal. People without a UAN are listed and left out.'],
      ['ESI', 'Download the contribution file for the ESIC portal; people who left in the month carry their last day.'],
      ['Professional tax and TDS', 'Download the professional tax register; for TDS pick the quarter to download the deductions for the Form 138 statement.'],
      ['Record the filing', 'Tap Record a filing with the acknowledgement or TRRN number and the date.'],
      ['Annual statements', 'Pick an employee and the tax year to make their annual salary and tax statement: the working for Form 130, which itself comes from TRACES.'],
      ['Bonus', 'If the company is covered (Settings › Payroll), pick the accounting year and the rate (8.33 % to 20 %), check who gets how much, and work out the bonus. It is then approved, released, posted and paid like a payroll, within eight months of the year\'s end.']
    ],
    ifs: [['Someone has no UAN, ESI number or PAN', 'They are listed: add the number on the employee record; the next file includes them.'], ['Preview the bonus', 'Preview works out the year\'s bonus for everyone eligible without saving anything; when it is right, work it out to make the bonus run.']],
    tips: ['Files are made only from posted payrolls, so they always agree with the books.'],
    rel: ['payroll', 'exits'] },
];

/* ---------------- flowcharts ---------------- */
var HELP_FLOWS = [
  { id: 'overview', t: 'The whole business at a glance', icon: 'hub',
    sum: 'How the departments hand work to each other. Tap a box with an arrow to open its detailed flowchart.',
    nodes: [
      ['co', 'start', 2, 0, 'Company set up: users, settings, limits', 'company'],
      ['ms', 'step', 1, 1, 'Masters: parties, items, GST rates', 'party'],
      ['hr', 'link', 3, 1, 'People: org chart, employees, sign-in', 'flow:people'],
      ['pv', 'link', 0, 2, 'Parties: onboarding and verification', 'flow:party'],
      ['o2c', 'link', 1, 3, 'Sell: order to cash', 'flow:o2c'],
      ['st', 'link', 2, 3, 'Stores: stock, alerts, counts', 'flow:stock'],
      ['p2p', 'link', 3, 3, 'Buy: request to pay', 'flow:p2p'],
      ['grn', 'link', 2, 4, 'Receiving and quality', 'flow:grn'],
      ['ap', 'link', 0, 4, 'Approvals across all departments', 'flow:approvals'],
      ['ar', 'step', 1, 5, 'Accounts: receivables', 'collect'],
      ['pay', 'step', 3, 5, 'Accounts: payables', 'pay'],
      ['end', 'end', 2, 6, 'Books, GST and registers', 'registers'],
      ['set', 'link', 0, 0, 'Setting up the company', 'flow:setup'],
      ['mw', 'link', 4, 1, 'Everyday work', 'flow:mywork'],
      ['dev', 'link', 4, 2, 'People development', 'flow:develop'],
      ['l2o', 'link', 0, 3, 'From enquiry to order', 'flow:lead2order'],
      ['mk', 'link', 4, 3, 'Making: plan, produce, record', 'flow:make'],
      ['ctl', 'link', 4, 4, 'Stores control and checks', 'flow:control'],
      ['svc', 'link', 0, 5, 'After the sale: tickets and service', 'flow:service'],
      ['r2r', 'link', 2, 7, 'Accounts: from entries to statements', 'flow:r2r'],
      ['in1', 'link', 0, 7, 'Industry modules: services and bookings', 'flow:industry1'],
      ['in2', 'link', 4, 7, 'Industry modules: goods, trade and money', 'flow:industry2']
    ],
    edges: [['co', 'ms'], ['co', 'hr'], ['ms', 'pv'], ['ms', 'o2c'], ['ms', 'st'], ['ms', 'p2p'], ['o2c', 'st', 'deliver'], ['st', 'p2p', 'shortage'], ['p2p', 'grn', 'goods'],
      ['grn', 'st', 'stock in'], ['grn', 'pay', 'bill'], ['o2c', 'ar', 'bill'], ['ar', 'end'], ['pay', 'end'], ['set', 'co'], ['co', 'mw', '', 'dash'], ['hr', 'dev'], ['l2o', 'o2c', 'order'], ['mk', 'st', 'stock in'], ['st', 'ctl', '', 'dash'], ['o2c', 'svc', '', 'dash'], ['end', 'r2r'], ['in1', 'r2r', 'bill'], ['in2', 'r2r']] },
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
      ['f', 'step', 1, 5, 'Deliver from stock', 'deliver'],
      ['f2', 'step', 0, 5, 'Short: the store asks to buy', 'request'],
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
      ['e', 'f'], ['f', 'f2', 'short', 'dash'], ['f', 'g'], ['g', 'h'], ['h', 'h2', '', 'dash'], ['h', 'i'], ['i', 'i2', 'Yes'], ['i2', 'h', 'collect again', 'l'], ['i', 'j', 'No'], ['j', 'j2', 'Yes'], ['j2', 'j3'], ['j', 'k', 'No']] },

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
      ['q3', 'end', 4, 5, 'Bill, store record, repaid', '']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'Yes'], ['c', 'd', 'No'], ['c2', 'd', 'Approved'], ['c2', 'c3', 'Rejected'], ['d', 'd2', 'Yes'], ['d2', 'd3'], ['d', 'e', 'No'], ['d2', 'e', 'rest', 'dash'],
      ['e', 'f'], ['f', 'f1', 'contract'], ['f', 'f2', 'RFQ'], ['f', 'g', 'direct'], ['f1', 'g'], ['f2', 'g'],
      ['g', 'g1'], ['g1', 'h', 'Yes'], ['g1', 'g1b', 'No'], ['g1b', 'g', 'linked', 'r'], ['h', 'h2', 'Yes'], ['h', 'i', 'No'], ['h2', 'i', 'Approved'], ['h2', 'g', 'Sent back', 'r'], ['i', 'j'], ['j', 'k'], ['k', 'l'], ['l', 'm', 'Yes'], ['l', 'l2', 'No'], ['l2', 'l3'], ['l3', 'm', 'settled', 'r'],
      ['m', 'm2', '', 'dash'], ['m', 'm3'], ['m3', 'n', 'No'], ['m3', 'm4', 'Yes'], ['m4', 'm', 'pay again', 'r'],
      ['a', 'q', '', 'dash'], ['q', 'q1', 'spot'], ['q', 'q2', 'emergency'], ['q1', 'q3'], ['q2', 'q3']] },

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
      ['g3', 'step', 2, 7, 'Link the items it may supply', 'vendors'],
      ['g2', 'end', 2, 8, 'Ready to buy from', '']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'd', 'Yes'], ['c', 'c2', 'No'], ['c2', 'c3'], ['c3', 'd', 'Waived'], ['c3', 'c4', 'Refused'], ['c4', 'd', '', 'r'], ['d', 'e'], ['e', 'f', 'customer'], ['e', 'g', 'vendor'], ['f', 'f2'], ['g', 'g3'], ['g3', 'g2']] },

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

  { id: 'warehouse', t: 'Warehouse: places and moving stock', icon: 'shelves',
    sum: 'How goods find their place and move between places and branches.',
    nodes: [
      ['a', 'start', 1, 0, 'Set up warehouse, areas, racks and bins', 'locations'],
      ['b', 'step', 1, 1, 'Goods received into the store', 'receive'],
      ['c', 'decision', 1, 2, 'Bins inside the store?', 'locations'],
      ['c2', 'end', 0, 2, 'Goods stay in the store', ''],
      ['d', 'step', 1, 3, 'Put away into suggested bins', 'putaway'],
      ['e', 'auto', 1, 4, 'Issues and deliveries take from the store and its bins', 'stock'],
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
      ['p3', 'auto', 1, 7, 'Given or sent exactly as picked', 'picks']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'No'], ['c', 'd', 'Yes'], ['d', 'e'], ['e', 'p', 'or', 'dash'], ['p', 'p2'], ['p2', 'p3'], ['f', 'f2'], ['f2', 'f3', 'No'], ['f2', 'f4', 'Yes'], ['f4', 'f5'], ['f5', 'f6', 'short', 'dash'],
      ['g', 'g2'], ['g5', 'g2'], ['g2', 'g3', 'Yes'], ['g2', 'g4', 'No'], ['g3', 'g4']] },

  { id: 'batches', t: 'Batches: from receipt to recall', icon: 'batch_prediction',
    sum: 'How a batch is made, used earliest due first, watched for expiry and retest, and recalled.',
    nodes: [
      ['a', 'start', 1, 0, 'Item kept by batch', 'item'],
      ['b', 'step', 1, 1, 'Receive with batch and dates', 'receive'],
      ['c', 'decision', 1, 2, 'Quarantine new batches?', 'batches'],
      ['c2', 'step', 2, 2, 'Released after a test', 'batches'],
      ['d', 'auto', 1, 3, 'Earliest due goes out first', 'issue'],
      ['e', 'step', 2, 3, 'Another batch: say why', 'deliver'],
      ['f', 'auto', 1, 4, 'Nightly: expired, retest due, expiring soon', 'batches'],
      ['g', 'step', 1, 5, 'Write off or send back', 'adjustments'],
      ['h', 'step', 3, 0, 'Bad batch found', 'batches'],
      ['h2', 'step', 3, 1, 'Recall: stock stops', 'batches'],
      ['h3', 'step', 3, 2, 'Tell each customer', 'batches'],
      ['h4', 'end', 3, 3, 'Close the recall', 'batches']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'Yes'], ['c', 'd', 'No'], ['c2', 'd'], ['d', 'e', 'other', 'dash'], ['d', 'f'], ['f', 'g'], ['h', 'h2'], ['h2', 'h3'], ['h3', 'h4']] },

  { id: 'people', t: 'People: from position to exit', icon: 'badge',
    sum: 'How a person is set up, signs in, keeps their profile up to date and leaves.',
    nodes: [
      ['a', 'start', 1, 0, 'Designations and work sites', 'org_chart'],
      ['b', 'step', 1, 1, 'Add a position on the chart', 'org_chart'],
      ['b2', 'step', 2, 1, 'Owner or GM opens it', 'org_chart'],
      ['c', 'step', 1, 2, 'Add the employee', 'employees'],
      ['d', 'step', 1, 3, 'Give sign-in access: one-time PIN and password', 'employees'],
      ['e', 'step', 1, 4, 'First sign-in: set own PIN and password', 'signin'],
      ['f', 'step', 1, 5, 'Complete my profile', 'my_profile'],
      ['f2', 'step', 2, 5, 'Bank details checked by a second person', 'employees'],
      ['g', 'decision', 1, 6, 'Something to change later?', 'my_profile'],
      ['g2', 'step', 0, 6, 'Ask HR to change', 'my_profile'],
      ['g3', 'step', 0, 7, 'HR applies or rejects', 'profile_changes'],
      ['h', 'step', 2, 7, 'Moves: transfer, promotion', 'employees'],
      ['att', 'link', 2, 6, 'Every working day: attendance', 'flow:attendance'],
      ['i', 'step', 1, 8, 'Record exit', 'employees'],
      ['j', 'end', 1, 9, 'Sign-in ends on the last day', '']
    ],
    edges: [['a', 'b'], ['b', 'b2', 'by HR'], ['b2', 'c', 'Opened'], ['b', 'c'], ['c', 'd'], ['d', 'e'], ['e', 'f'], ['f', 'f2', '', 'dash'], ['f', 'g'], ['g', 'g2', 'Yes'], ['g2', 'g3'], ['g', 'h', 'move', 'dash'], ['g', 'i', 'leaving'], ['i', 'j'], ['f', 'att', '', 'dash']] },

  { id: 'attendance', t: 'Attendance: a working day', icon: 'fingerprint',
    sum: 'From the day\'s plan to the register, with the branches for late arrival, short permissions, corrections and days with no record.',
    nodes: [
      ['a', 'auto', 2, 0, 'Day\'s plan: roster, holiday, weekly off or usual shift', 'att_setup'],
      ['b', 'decision', 2, 1, 'A working day?', ''],
      ['b2', 'auto', 3, 1, 'Marked weekly off or holiday at night', ''],
      ['c', 'step', 2, 2, 'Check in: photograph and location', 'my_attendance'],
      ['d', 'decision', 2, 3, 'Inside the work site?', 'my_attendance'],
      ['d2', 'step', 1, 3, 'Refused: move closer, or ask for a correction', 'my_attendance'],
      ['e', 'auto', 2, 4, 'Present; late after start + grace', ''],
      ['f', 'decision', 3, 4, 'Short permission today?', 'my_attendance'],
      ['f2', 'step', 4, 4, 'Leaving now / Back now', 'my_attendance'],
      ['f3', 'auto', 4, 5, 'Not back in time: half day', ''],
      ['g', 'step', 2, 5, 'Check out: photograph and location', 'my_attendance'],
      ['h', 'auto', 2, 6, 'Worked hours, early exit, overtime, half day', ''],
      ['i', 'decision', 1, 6, 'Forgot or wrong?', 'my_attendance'],
      ['j', 'step', 0, 6, 'Ask for a correction', 'my_attendance'],
      ['k', 'step', 0, 7, 'Line manager, then HR decide', 'team_attendance'],
      ['l', 'auto', 1, 1, 'No record by night: absent', ''],
      ['m', 'end', 2, 7, 'Month\'s register for payroll', 'team_attendance'],
      ['lv', 'link', 3, 0, 'On leave: see the leave flow', 'flow:leave']
    ],
    edges: [['a', 'lv', 'leave', 'dash'], ['a', 'b'], ['b', 'c', 'Yes'], ['b', 'b2', 'No'], ['c', 'd'], ['d', 'e', 'Yes'], ['d', 'd2', 'No'], ['e', 'f', '', 'dash'], ['f', 'f2', 'Yes'], ['f2', 'f3', 'over time'], ['e', 'g'], ['g', 'h'], ['h', 'm'],
      ['h', 'i', '', 'dash'], ['i', 'j', 'Yes'], ['j', 'k'], ['k', 'm', 'approved'], ['b', 'l', 'no check-in', 'dash']] },
  { id: 'leave', t: 'Leave: from asking to the register', icon: 'event_busy',
    sum: 'How a leave request is counted, decided and shown in attendance, with the branches for a short balance, a refusal, the notice period and cancellation, and the nightly credits and year end.',
    nodes: [
      ['a', 'start', 1, 0, 'Ask for leave: kind, days, half day', 'my_leave'],
      ['b', 'auto', 1, 1, 'Days counted: working days, sandwich rule, ½ day', 'my_leave'],
      ['c', 'decision', 1, 2, 'Enough days? Rules met?', 'my_leave'],
      ['c2', 'step', 0, 2, 'Refused with the reason: change the days', 'my_leave'],
      ['d', 'auto', 1, 3, 'Days held; line manager told', ''],
      ['e', 'step', 1, 4, 'Line manager decides', 'team_attendance'],
      ['h', 'end', 0, 5, 'Turned down: days released', 'my_leave'],
      ['f', 'step', 1, 5, 'HR decides (HR staff: GM or owner)', 'team_attendance'],
      ['f2', 'decision', 2, 5, 'Notice-period leave?', 'team_attendance'],
      ['f3', 'step', 3, 5, 'HR: unpaid, or extend the notice', 'team_attendance'],
      ['g', 'auto', 2, 6, 'Approved: days leave the balance; attendance shows leave', ''],
      ['i', 'step', 3, 6, 'Cancel: before it starts, or by HR', 'my_leave'],
      ['m', 'end', 2, 7, 'Register and payroll', 'team_attendance'],
      ['j', 'auto', 3, 0, 'Each night: yearly or monthly credits, comp-off', 'att_setup'],
      ['k', 'auto', 3, 1, 'Year end: carry forward up to 30; lapse or encash', 'att_setup'],
      ['att', 'link', 3, 3, 'Attendance: a working day', 'flow:attendance']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'No'], ['c', 'd', 'Yes'], ['d', 'e'], ['e', 'h', 'Turn down'], ['e', 'f', 'Approve'], ['f', 'h', 'Turn down'], ['f', 'f2', 'Approve'],
      ['f2', 'f3', 'Yes'], ['f2', 'g', 'No'], ['f3', 'g'], ['g', 'm'], ['g', 'i', '', 'dash'], ['j', 'k', '', 'dash'], ['g', 'att', '', 'dash']] },
  { id: 'payroll', t: 'Payroll: from records to the bank', icon: 'payments',
    sum: 'How a month\'s pay is worked out from records, checked, approved by someone else, released to employees, posted to the accounts and paid, with the statutory dues.',
    nodes: [
      ['s', 'start', 0, 0, 'Salary entered and approved (two people)', 'payroll'],
      ['i1', 'auto', 1, 0, 'Attendance and leave: unpaid days, late marks', 'team_attendance'],
      ['i2', 'step', 2, 0, 'Overtime recorded (HR countersigns long days)', 'overtime'],
      ['i3', 'step', 3, 0, 'Loans, recoveries, canteen, suspension', 'payroll'],
      ['a', 'step', 1, 1, 'Calculate the month', 'payroll'],
      ['b', 'auto', 1, 2, 'Wages (50% rule), PF, ESI, professional tax, TDS; instalments within half of pay', 'pay_setup'],
      ['c', 'decision', 1, 3, 'Points to check?', 'payroll'],
      ['c2', 'step', 0, 3, 'Correct and calculate again', 'payroll'],
      ['d', 'step', 1, 4, 'Approved by someone else', 'payroll'],
      ['e', 'step', 1, 5, 'HR releases the payslips', 'payroll'],
      ['e2', 'end', 0, 5, 'Employees see them on My pay', 'my_pay'],
      ['f', 'step', 1, 6, 'Post to accounts: one journal', 'payroll'],
      ['g', 'step', 1, 7, 'Bank file; salary paid by the 7th', 'payroll'],
      ['h', 'step', 2, 7, 'PF, ESI, PT and TDS paid with challans', 'payroll'],
      ['j', 'end', 1, 8, 'Next month: arrears of revisions, rest of instalments', 'payroll']
    ],
    edges: [['s', 'a'], ['i1', 'a', '', 'dash'], ['i2', 'a', '', 'dash'], ['i3', 'a', '', 'dash'], ['a', 'b'], ['b', 'c'], ['c', 'c2', 'Yes'], ['c2', 'a', '', 'l'], ['c', 'd', 'No'], ['d', 'e'], ['e', 'e2'], ['e', 'f'], ['f', 'g'], ['f', 'h'], ['g', 'j']] },
  { id: 'recruitment', t: 'Recruitment: from a vacancy to the first day', icon: 'person_search',
    sum: 'How a vacancy becomes a person on the payroll: a requisition approved by someone else, candidates stage by stage, scorecards, an offer by the payroll rules, the candidate\'s answer, the joining and the onboarding checklist.',
    nodes: [
      ['s', 'start', 1, 0, 'HR or the line manager asks to hire', 'recruitment'],
      ['a', 'decision', 1, 1, 'Approved by someone else?', 'recruitment'],
      ['a2', 'end', 2, 1, 'Turned down: reason given', 'recruitment'],
      ['b', 'step', 1, 2, 'Candidates added (repeat applicants shown)', 'recruitment'],
      ['c', 'step', 1, 3, 'Screening, phone call, interviews, references', 'recruitment'],
      ['c2', 'step', 2, 3, 'Outside interviewer by link', 'recruitment_outside'],
      ['c3', 'end', 0, 3, 'Rejected with a reason (or the line manager says no)', 'recruitment'],
      ['d', 'step', 1, 4, 'Offer worked out: take-home, statutory, cost to company', 'recruitment'],
      ['e', 'decision', 1, 5, 'Above the range?', 'recruitment'],
      ['e2', 'step', 2, 5, 'Owner or GM approves', 'recruitment'],
      ['f', 'auto', 1, 6, 'Offer letter PDF; candidate\'s link', 'recruitment'],
      ['g', 'decision', 1, 7, 'Candidate\'s answer', 'recruitment'],
      ['g2', 'end', 2, 7, 'Declined or expired', 'recruitment'],
      ['h', 'auto', 1, 8, 'Accepted: onboarding checklist made', 'recruitment'],
      ['i', 'step', 1, 9, 'Joined: employee, sign-in, salary from the offer', 'recruitment'],
      ['j', 'link', 1, 10, 'Onboarding tasks done; payroll from the joining date', 'flow:payroll']
    ],
    edges: [['s', 'a'], ['a', 'a2', 'No'], ['a', 'b', 'Yes'], ['b', 'c'], ['c2', 'c', '', 'dash'], ['c', 'c3', 'No'], ['c', 'd', 'Yes'], ['d', 'e'], ['e', 'e2', 'Yes'], ['e2', 'f'], ['e', 'f', 'No'], ['f', 'g'], ['g', 'g2', 'No'], ['g', 'h', 'Yes'], ['h', 'i'], ['i', 'j']] },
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
  ,{ id: 'exit', t: 'Leaving: from notice to the final settlement', icon: 'logout',
    sum: 'How someone leaves: the resignation or HR\'s notice, the decision on the last day, the clearance from every department, and the full and final settlement paid within two working days.',
    nodes: [
      ['s', 'start', 1, 0, 'Employee resigns, or HR starts a separation', 'my_exit'],
      ['a', 'decision', 1, 1, 'A resignation?', 'exits'],
      ['a2', 'step', 2, 1, 'Line manager accepts', 'exits'],
      ['b', 'decision', 1, 2, 'Approved (HR; Owner or GM for termination, dismissal, retrenchment)?', 'exits'],
      ['b2', 'end', 0, 2, 'Turned down or withdrawn', 'exits'],
      ['c', 'decision', 1, 3, 'Route', 'exits'],
      ['c1', 'step', 0, 4, 'On notice; extend for leave taken', 'exits'],
      ['c2', 'auto', 2, 4, 'At once: access ends', 'exits'],
      ['d', 'auto', 1, 5, 'Clearance drawn up from every department', 'exits'],
      ['e', 'step', 1, 6, 'Each department clears or marks to recover', 'exits'],
      ['f', 'step', 1, 7, 'Settlement worked out: salary, leave, gratuity, bonus, notice, recoveries, tax', 'exits'],
      ['g', 'decision', 1, 8, 'Clearance all decided?', 'exits'],
      ['h', 'step', 1, 9, 'Approved, released, posted, paid within 2 working days', 'payroll'],
      ['i', 'end', 1, 10, 'Settled: relieving and experience letters', 'exits']
    ],
    edges: [['s', 'a'], ['a', 'a2', 'Yes'], ['a2', 'b'], ['a', 'b', 'No'], ['b', 'b2', 'No'], ['b', 'c', 'Yes'], ['c', 'c1', 'Notice'], ['c', 'c2', 'At once'], ['c1', 'd'], ['c2', 'd'], ['d', 'e'], ['e', 'f'], ['f', 'g'], ['g', 'e', 'No', 'l'], ['g', 'h', 'Yes'], ['h', 'i']] }
  ,{ id: 'setup', t: 'Setting up the company', icon: 'settings',
    sum: 'From switching modules on to the first day of work, then what keeps running in the background.',
    nodes: [
      ['a', 'start', 1, 0, 'DigiTrans switches on the modules bought', 'switches'],
      ['b', 'step', 1, 1, 'Company details, logo and colours', 'company'],
      ['c', 'step', 0, 2, 'Job roles you use switched on', 'job_roles'],
      ['d', 'step', 2, 2, 'Users, their roles and access', 'users'],
      ['e', 'step', 1, 3, 'Document number formats', 'numbers'],
      ['f', 'step', 0, 4, 'Chart of accounts and bank accounts', 'coa'],
      ['g', 'step', 2, 4, 'GST rates of the HSN/SAC codes', 'hsn'],
      ['h', 'step', 1, 5, 'Item categories', 'categories'],
      ['i', 'step', 1, 6, 'Parties, items, employees and opening dues from Excel', 'imports'],
      ['j', 'step', 0, 7, 'Opening balances on the cut-over date', 'opening'],
      ['k', 'decision', 2, 7, 'More than one company or branch?', 'group_entities'],
      ['k2', 'step', 3, 7, 'Group companies and branches', 'group_entities'],
      ['l', 'end', 1, 8, 'Ready to work', ''],
      ['m1', 'auto', 0, 9, 'Every change kept in the edit log', 'edit_log'],
      ['m2', 'auto', 1, 9, 'Finished records moved to the archive', 'archive'],
      ['m3', 'step', 2, 9, 'Copy this system (DigiTrans)', 'copy_system'],
      ['m4', 'step', 3, 9, 'Reset to blank (DigiTrans)', 'reset_system']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['b', 'd'], ['c', 'd', 'roles', 'r'], ['d', 'e'], ['e', 'f'], ['e', 'g'], ['f', 'h'], ['g', 'h'], ['h', 'i'], ['i', 'j'], ['i', 'k'], ['k', 'k2', 'Yes'], ['k', 'l', 'No'], ['k2', 'l'], ['j', 'l'], ['l', 'm1', '', 'dash'], ['l', 'm2', '', 'dash'], ['l', 'm3', '', 'dash'], ['l', 'm4', '', 'dash']] }
  ,{ id: 'r2r', t: 'Accounts: from entries to statements', icon: 'account_balance',
    sum: 'Bills, receipts, payments and payroll post themselves; Accounts adds the rest, reconciles, files the returns and closes the month and the year.',
    nodes: [
      ['a', 'start', 1, 0, 'Sales, purchase and payroll post by themselves', ''],
      ['b', 'step', 0, 1, 'Vouchers: journal, contra, payment, receipt', 'vouchers'],
      ['c', 'step', 1, 1, 'Expense bills: rent, repairs, services', 'expense_bills'],
      ['c2', 'step', 2, 1, 'Freight and charges on goods', 'landed'],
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
      ['h3', 'step', 2, 4, 'Foreign currency', 'forex'],
      ['i', 'step', 0, 4, 'Budgets against actuals', 'budgets'],
      ['j', 'decision', 1, 5, 'Month or year over?', 'period_end'],
      ['j2', 'step', 1, 6, 'Month and year end: checks, provisions, lock, close', 'period_end'],
      ['k', 'step', 1, 7, 'Final statements', 'finals'],
      ['k2', 'step', 0, 8, 'Audit: queries, confirmations, pack', 'audit_room'],
      ['k3', 'step', 2, 8, 'Balances with group companies', 'group_balances'],
      ['k4', 'step', 3, 8, 'Consolidated accounts', 'consol'],
      ['k5', 'step', 3, 9, 'Group report', 'group_report'],
      ['l', 'end', 1, 9, 'Management reports', 'mis']
    ],
    edges: [['a', 'b'], ['a', 'c'], ['a', 'c2'], ['a', 'd'], ['b', 'e'], ['c', 'e2'], ['e', 'f'], ['e2', 'f'], ['f', 'f2'], ['f', 'g'], ['f', 'g2'], ['f', 'g3'], ['f', 'h'], ['h', 'h2'], ['h2', 'h3'], ['g', 'i'], ['i', 'j'], ['g2', 'j'], ['g3', 'j'], ['h3', 'j'], ['j', 'j2', 'Yes'], ['j', 'b', 'No', 'l'], ['j2', 'k'], ['k', 'k2'], ['k', 'k3'], ['k3', 'k4'], ['k4', 'k5'], ['k', 'l']] }
  ,{ id: 'lead2order', t: 'From enquiry to order', icon: 'person_search',
    sum: 'An enquiry becomes a lead, a quotation and an order; counter sales, agreements and project hours are billed too, and sellers earn commission.',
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
      ['h2', 'step', 3, 6, 'Timesheets for project billing', 'timesheets'],
      ['i', 'auto', 1, 6, 'Documents sent as PDF', 'send_docs'],
      ['j', 'step', 1, 7, 'Commission: work out, approve, pay', 'commission'],
      ['k', 'end', 1, 8, 'Sold and rewarded', '']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'c2', 'No'], ['c', 'd', 'Yes'], ['d', 'e'], ['e', 'e2', 'No'], ['e2', 'd', 'again', 'r'], ['e', 'f', 'Yes'], ['g', 'i'], ['f', 'i'], ['h2', 'h'], ['h', 'i'], ['i', 'j'], ['j', 'k']] }
  ,{ id: 'service', t: 'After the sale: tickets and service', icon: 'support_agent',
    sum: 'A customer\'s problem from the ticket to the repair, under warranty or charged.',
    nodes: [
      ['a', 'start', 1, 0, 'A customer reports a problem', 'tickets'],
      ['b', 'step', 1, 1, 'Ticket: reply and solve times', 'tickets'],
      ['s', 'auto', 2, 1, 'Serial number tells the warranty', 'serials'],
      ['c', 'decision', 1, 2, 'Needs a visit or a repair?', 'tickets'],
      ['c2', 'end', 0, 2, 'Solved', 'tickets'],
      ['d', 'step', 1, 3, 'Service job: visit, parts, work done', 'service_jobs'],
      ['e', 'decision', 1, 4, 'Under warranty?', 'service_jobs'],
      ['e1', 'auto', 0, 5, 'Free parts leave stock', 'service_jobs'],
      ['e2', 'step', 2, 5, 'Charged parts and work: a draft order', 'service_jobs'],
      ['f', 'link', 2, 6, 'Sell: order to cash', 'flow:o2c'],
      ['g', 'end', 0, 6, 'Job done', 'service_jobs']
    ],
    edges: [['a', 'b'], ['s', 'b', '', 'dash'], ['b', 'c'], ['c', 'c2', 'No'], ['c', 'd', 'Yes'], ['d', 'e'], ['e', 'e1', 'Yes'], ['e', 'e2', 'No'], ['e1', 'g'], ['e2', 'f']] }
  ,{ id: 'make', t: 'Making: plan, produce, record', icon: 'precision_manufacturing',
    sum: 'From the bill of material to finished goods in stock, with what has to be bought on the way.',
    nodes: [
      ['a', 'start', 1, 0, 'Bill of material approved by someone else', 'production'],
      ['a2', 'step', 0, 0, 'Formula approved (batch industries)', 'formulas'],
      ['r', 'link', 2, 0, 'R&D lab: a new product worked out', 'flow:rnd'],
      ['b', 'step', 1, 1, 'Material planning: what to make and buy', 'mrp'],
      ['c', 'link', 2, 1, 'Buy: request to pay', 'flow:p2p'],
      ['d', 'step', 1, 2, 'Work order', 'production'],
      ['e', 'step', 1, 3, 'Material given from store', 'production'],
      ['e2', 'step', 0, 3, 'Batch record with readings', 'formulas'],
      ['f', 'step', 1, 4, 'Output into stock at its cost', 'production'],
      ['g', 'decision', 1, 5, 'All made?', 'production'],
      ['g2', 'step', 2, 5, 'Close early: the difference to variance', 'production'],
      ['h', 'step', 1, 6, 'Serial numbers registered', 'serials'],
      ['i', 'end', 1, 7, 'Ready to sell', '']
    ],
    edges: [['a2', 'a', '', 'dash'], ['r', 'a', '', 'dash'], ['a', 'b'], ['b', 'c', 'buy'], ['b', 'd', 'make'], ['d', 'e'], ['e', 'e2', '', 'dash'], ['e', 'f'], ['f', 'g'], ['g', 'g2', 'No'], ['g', 'h', 'Yes'], ['g2', 'h'], ['h', 'i']] }
  ,{ id: 'rnd', t: 'R&D lab: from an idea to an approved product', icon: 'science',
    sum: 'A project, its specification, trials in versions, tests graded against it, shelf life, and approval by someone else.',
    nodes: [
      ['a', 'start', 1, 0, 'Project and its specification', 'rnd'],
      ['b', 'step', 1, 1, 'Trial: ingredients and cost', 'rnd'],
      ['c', 'step', 1, 2, 'Made in the lab', 'rnd'],
      ['d', 'step', 1, 3, 'Tests entered, each graded', 'rnd'],
      ['e', 'decision', 1, 4, 'Passed?', 'rnd'],
      ['f', 'step', 2, 4, 'New version with the change', 'rnd'],
      ['g', 'step', 1, 5, 'Shelf-life study; checks reminded', 'rnd'],
      ['h', 'decision', 1, 6, 'Approved by someone else?', 'rnd'],
      ['i', 'end', 1, 7, 'Approved: the project takes it', 'rnd'],
      ['j', 'end', 2, 6, 'Rejected or dropped', 'rnd'],
      ['k', 'step', 0, 7, 'Formula for making it in batches', 'formulas']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e'], ['e', 'f', 'No'], ['f', 'b', 'again'], ['e', 'g', 'Yes'], ['g', 'h'], ['h', 'i', 'Yes'], ['h', 'j', 'No'], ['i', 'k', '', 'dash']] }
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
      ['b', 'step', 0, 1, 'Tasks and projects', 'tasks'],
      ['c', 'step', 1, 1, 'Messages on a record or in a group', 'messages'],
      ['d', 'step', 2, 1, 'Announcements to read', 'announcements'],
      ['e', 'step', 3, 1, 'Documents sent as PDF', 'send_docs'],
      ['f', 'step', 0, 2, 'Timesheets', 'timesheets'],
      ['f2', 'step', 0, 3, 'Approved by the manager', 'timesheets'],
      ['g', 'step', 1, 2, 'Expense claims with bills', 'exp_claims'],
      ['g2', 'decision', 1, 3, 'Line manager, then Accounts approve?', 'exp_claims'],
      ['g3', 'end', 1, 4, 'Repaid by bank or with salary', 'exp_claims'],
      ['g4', 'step', 2, 3, 'Sent back: change and send again', 'exp_claims'],
      ['h', 'step', 2, 2, 'Documents and licences, with renewal reminders', 'records'],
      ['i', 'step', 3, 2, 'Feedback and surveys', 'feedback'],
      ['j', 'step', 2, 0, 'Your dashboard: your department at a glance', 'dashboards']
    ],
    edges: [['a', 'j'], ['a', 'b'], ['a', 'c'], ['a', 'd'], ['a', 'e'], ['b', 'f'], ['f', 'f2'], ['c', 'g'], ['g', 'g2'], ['g2', 'g3', 'Yes'], ['g2', 'g4', 'No'], ['g4', 'g', 'again', 'r'], ['d', 'h'], ['e', 'i']] }
  ,{ id: 'develop', t: 'People development', icon: 'trending_up',
    sum: 'Job descriptions, reviews and rewards, training, the workforce plan and staff feedback, and the returns that follow pay.',
    nodes: [
      ['a', 'start', 1, 0, 'Job descriptions and KRAs on the designations', 'org_chart'],
      ['b', 'step', 1, 1, 'Review cycle opens', 'reviews'],
      ['c', 'step', 1, 2, 'Self, manager, second level, HR', 'reviews'],
      ['d', 'decision', 1, 3, 'Reward?', 'reviews'],
      ['d2', 'step', 2, 3, 'Increment, bonus or promotion to salary approvers', 'reviews'],
      ['d3', 'step', 3, 3, 'Awards and campaigns', 'reviews'],
      ['e', 'step', 0, 4, 'Training due; sessions; attendance', 'training'],
      ['f', 'step', 1, 5, 'Workforce plan for the year', 'workforce'],
      ['f2', 'link', 2, 5, 'Recruitment', 'flow:recruitment'],
      ['f3', 'step', 3, 5, 'Recruitment set-up and report', 'recruitment_setup'],
      ['g', 'step', 0, 6, 'Staff feedback and surveys', 'feedback'],
      ['h', 'step', 1, 6, 'Work sites for attendance', 'work_sites'],
      ['i', 'link', 1, 7, 'Payroll', 'flow:payroll'],
      ['j', 'end', 1, 8, 'Statutory returns and bonus', 'statutory']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'd2', 'Yes'], ['d2', 'd3', '', 'dash'], ['d', 'e', 'No'], ['d2', 'f'], ['e', 'f'], ['f', 'f2', 'hire'], ['f3', 'f2', '', 'dash'], ['f', 'h'], ['g', 'h', '', 'dash'], ['h', 'i'], ['i', 'j']] }
  ,{ id: 'industry1', t: 'Industry modules: services and bookings', icon: 'storefront',
    sum: 'Modules DigiTrans switches on for a kind of business. Each keeps its own records and bills through the usual sales, receipts and books.',
    nodes: [
      ['a', 'start', 2, 0, 'Modules switched on for your business', 'switches'],
      ['r1', 'step', 0, 1, 'Rentals: out, back, billed by the day', 'rentals'],
      ['r2', 'step', 1, 1, 'Staff at client sites, billed monthly', 'deployments'],
      ['r3', 'step', 2, 1, 'Rooms and halls: advance, check-out bill', 'bookings'],
      ['r4', 'step', 3, 1, 'Appointments: slots, reminders, bill when done', 'appointments'],
      ['r5', 'step', 4, 1, 'Patients: visits, notes kept private', 'patients'],
      ['r6', 'step', 0, 2, 'Courses: instalments billed as due', 'courses'],
      ['r7', 'step', 1, 2, 'Events: vendor costs, billing stages', 'events'],
      ['r8', 'step', 2, 2, 'Members and points', 'members'],
      ['r9', 'step', 3, 2, 'Leases: rent billed on its day', 'properties'],
      ['r10', 'step', 4, 2, 'Franchisees: royalty on reported sales', 'franchise'],
      ['b', 'link', 2, 3, 'Sell: order to cash', 'flow:o2c']
    ],
    edges: [['a', 'r1'], ['a', 'r2'], ['a', 'r3'], ['a', 'r4'], ['a', 'r5'], ['r1', 'r6', '', 'dash'], ['r2', 'r7', '', 'dash'], ['r3', 'r8', '', 'dash'], ['r4', 'r9', '', 'dash'], ['r5', 'r10', '', 'dash'], ['r6', 'b', 'bill'], ['r7', 'b', 'bill'], ['r8', 'b', 'bill'], ['r9', 'b', 'bill'], ['r10', 'b', 'bill']] }
  ,{ id: 'industry2', t: 'Industry modules: goods, trade and money', icon: 'local_shipping',
    sum: 'More modules DigiTrans switches on for a kind of business: each ends in the usual orders, stock, receipts or vouchers.',
    nodes: [
      ['a', 'start', 2, 0, 'Modules switched on for your business', 'switches'],
      ['g1', 'step', 0, 1, 'Kitchen orders: recipes, table bill', 'kitchen'],
      ['g2', 'step', 1, 1, 'Fleet: trips, papers, expenses', 'fleet'],
      ['g3', 'step', 2, 1, 'Client stock: storage billed by unit days', 'client_stock'],
      ['g4', 'step', 3, 1, 'Online orders: shipping, cash on delivery', 'online'],
      ['g5', 'step', 4, 1, 'Marketplace payouts matched', 'settlements'],
      ['g6', 'step', 0, 2, 'Beats: visits and schemes', 'beats'],
      ['g7', 'step', 1, 2, 'Loans given: collections and policies', 'collections'],
      ['g8', 'step', 2, 2, 'Donations and funds, 80G', 'funds'],
      ['g9', 'step', 3, 2, 'Crops and livestock: cost of the cycle', 'farm'],
      ['g10', 'step', 4, 2, 'Collection points and weighing', 'weighing'],
      ['b', 'link', 1, 3, 'Sell: order to cash', 'flow:o2c'],
      ['c', 'link', 3, 3, 'Buy: request to pay', 'flow:p2p'],
      ['d', 'link', 2, 4, 'Accounts: from entries to statements', 'flow:r2r']
    ],
    edges: [['a', 'g1'], ['a', 'g2'], ['a', 'g3'], ['a', 'g4'], ['a', 'g5'], ['g1', 'g6', '', 'dash'], ['g2', 'g7', '', 'dash'], ['g3', 'g8', '', 'dash'], ['g4', 'g9', '', 'dash'], ['g5', 'g10', '', 'dash'], ['g6', 'b', 'bill'], ['g4', 'b', 'bill'], ['g3', 'b', 'bill'], ['g1', 'b', 'bill'], ['g9', 'c', 'buy'], ['g10', 'c', 'buy'], ['g2', 'd', 'expenses'], ['g5', 'd'], ['g7', 'd'], ['g8', 'd']] }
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
  { id: 'h_complaint', topic: 'tickets', step: 'Open a ticket', q: 'A customer has a complaint', kw: 'complaint problem ticket customer' },
  { id: 'h_repair', topic: 'service_jobs', step: 'Receive it', q: 'A customer brought something to repair', kw: 'repair service fix warranty' },
  { id: 'h_collect', topic: 'collect', step: 'Open Collect', q: 'A customer paid us: how do I record it?', kw: 'collect receipt payment received customer' },
  { id: 'h_bounce', topic: 'bounces', step: 'Open Cheques returned', q: 'A customer\'s cheque bounced', kw: 'cheque bounce returned unpaid' },
  { id: 'h_pay_vendor', topic: 'pay', step: 'Pick the vendor', q: 'How do I record a payment to a vendor?', kw: 'pay vendor supplier payment' },
  { id: 'h_supp_bill', topic: 'supplier_bill', step: 'Pick the receipt', q: 'How do I enter a supplier\'s bill?', kw: 'supplier bill vendor invoice purchase bill' },
  { id: 'h_bill_hold', topic: 'supplier_bill', step: 'It shows On hold', q: 'Why is a supplier bill on hold?', kw: 'on hold mismatch rate quantity' },
  { id: 'h_expense', topic: 'expense_bills', step: 'Start', q: 'How do I enter a bill for rent, phone or other expenses?', kw: 'expense bill rent electricity phone' },
  { id: 'h_entry_wrong', topic: 'vouchers', step: 'A posted voucher was wrong', q: 'A posted entry was wrong', kw: 'wrong entry mistake reverse voucher' },
  { id: 'h_statement', topic: 'statements', step: 'Statement', q: 'How do I send a customer their statement?', kw: 'statement account ledger customer send' },
  { id: 'h_petty', topic: 'petty_cash', step: 'Pay from it', q: 'How do I pay a small expense in cash?', kw: 'petty cash small expense' },
  { id: 'h_bank_match', topic: 'bank_recon', step: 'Bring in a statement', q: 'How do I match the bank statement with our books?', kw: 'bank reconciliation statement match' },
  { id: 'h_pdc', topic: 'cheques', step: 'Keep a post-dated cheque', q: 'Someone gave us a cheque with a later date', kw: 'post dated cheque pdc later date' },
  { id: 'h_goods_back', topic: 'debit_notes', step: 'Start a note', q: 'We sent goods back to a vendor', kw: 'debit note return vendor goods back' },
  { id: 'h_gst_return', topic: 'gst_returns', step: 'Pick the month', q: 'How do I prepare the GST returns?', kw: 'gst return gstr-1 gstr-3b filing' },
  { id: 'h_pl_bs', topic: 'finals', step: 'Pick the period', q: 'How do I see the profit and loss and the balance sheet?', kw: 'profit loss balance sheet final accounts' },
  { id: 'h_check_in', topic: 'my_attendance', step: 'Check in', q: 'How do I mark my attendance?', kw: 'attendance check in punch present' },
  { id: 'h_forgot_punch', topic: 'my_attendance', step: 'I forgot to check in or check out', q: 'I forgot to check in or out', kw: 'forgot missed check out regularise' },
  { id: 'h_too_far', topic: 'my_attendance', step: 'It says I am too far from my work site', q: 'It says I am too far to check in', kw: 'location far site radius' },
  { id: 'h_leave', topic: 'my_leave', step: 'Ask for leave', q: 'How do I ask for leave?', kw: 'leave holiday off apply' },
  { id: 'h_leave_short', topic: 'my_leave', step: 'It says not enough days', q: 'It says I do not have enough leave', kw: 'balance not enough days' },
  { id: 'h_payslip', topic: 'my_pay', step: 'Read a payslip', q: 'Where is my payslip?', kw: 'payslip salary slip pay' },
  { id: 'h_advance', topic: 'my_pay', step: 'Ask for an advance or a loan', q: 'How do I ask for a salary advance?', kw: 'advance loan salary' },
  { id: 'h_quick', topic: 'quick_buy', step: 'Which one', q: 'I need to buy something small from a shop now', kw: 'spot emergency shop small quick buy' },
  { id: 'h_quick_bill', topic: 'quick_buy', step: 'The bill', q: 'How do I enter the bill of what I bought at a shop?', kw: 'bill photo shop quick purchase' },
  { id: 'h_quick_repay', topic: 'quick_buy', step: 'Accounts', q: 'When am I paid back for what I bought at a shop?', kw: 'repay paid back shop quick purchase' },
  { id: 'h_claim', topic: 'exp_claims', step: 'Start', q: 'I spent my own money on work: how do I claim it?', kw: 'claim expense reimbursement travel' },
  { id: 'h_resign', topic: 'my_exit', step: 'Resign', q: 'How do I resign?', kw: 'resign resignation leave job notice' },
  { id: 'h_pin', topic: 'my_profile', step: 'Change your PIN or password', q: 'How do I change my PIN?', kw: 'pin password change' },
  { id: 'h_new_emp', topic: 'employees', step: 'Add an employee', q: 'How do I add a new employee?', kw: 'new employee joining staff add' },
  { id: 'h_run_payroll', topic: 'payroll', step: 'Calculate', q: 'How do I run this month\'s payroll?', kw: 'payroll salary run month' },
  { id: 'h_team_requests', topic: 'team_attendance', step: 'Requests', q: 'Where do I approve my team\'s requests?', kw: 'approve team requests leave correction' },
  { id: 'h_hire', topic: 'recruitment', step: 'Ask to hire', q: 'I need a new person in my team', kw: 'hire recruit vacancy new person' },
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
  { id: 'h_send_pdf', topic: 'send_docs', step: 'Open the document', q: 'How do I send a bill or order as a PDF?', kw: 'pdf send email whatsapp document' },
  { id: 'h_task', topic: 'tasks', step: 'Give a task', q: 'How do I give someone a task?', kw: 'task assign work to do' },
  { id: 'h_announce', topic: 'announcements', step: 'Make one', q: 'How do I tell everyone something?', kw: 'announcement notice everyone tell' },
  { id: 'h_switch_co', topic: 'group_entities', step: 'Switch company', q: 'How do I work in another group company?', kw: 'switch company group other' },
  { id: 'h_receipt', topic: 'pos', step: 'A small receipt for the counter printer', q: 'How do I print a small receipt at the counter?', kw: 'receipt thermal printer slip counter' },
  { id: 'h_bank_file', topic: 'queue', step: 'Paying many vendors at once through the bank', q: 'How do I pay many vendors at once through the bank?', kw: 'bank file bulk payment neft upload vendors' },
  { id: 'h_leads_excel', topic: 'leads', step: 'A list of leads from an exhibition or a website', q: 'How do I bring in a list of leads from Excel?', kw: 'leads excel import list exhibition' },
  { id: 'h_quote_fx', topic: 'quotes', step: 'A quotation in another currency', q: 'How do I quote a buyer abroad in dollars?', kw: 'quotation dollar currency export foreign usd' },
  { id: 'h_quote_optional', topic: 'quotes', step: 'Offering an item as an option', q: 'How do I offer an item as an option in a quotation?', kw: 'optional item quotation extra add-on' },
  { id: 'h_counter_credit', topic: 'pos', step: 'A regular customer pays later', q: 'A regular customer will pay later: how do I sell at the counter?', kw: 'credit counter pay later udhaar regular customer' },
  { id: 'h_secondary', topic: 'rfq', step: 'What the secondary score means', q: 'What is the secondary score on quotes?', kw: 'secondary score quotes delivery payment terms vendor record compare' },
  { id: 'h_add_bank', topic: 'coa', step: 'Adding a bank account, and overdraft or cash credit limits', q: 'How do I add a new bank account?', kw: 'bank account add overdraft cash credit limit ifsc' },
  { id: 'h_task_after', topic: 'tasks', step: 'A task that waits for another', q: 'How do I make a task start only after another is done?', kw: 'task after depends wait before order sequence project' },
  { id: 'h_pos_park', topic: 'pos', step: 'A customer steps aside before paying', q: 'How do I keep a sale aside and serve the next customer?', kw: 'park hold pause aside next customer counter' },
  { id: 'h_bud_move', topic: 'budgets', step: 'Moving budget from one ledger to another', q: 'How do I move budget from one expense to another?', kw: 'budget move transfer reallocate ledger shift' },
  { id: 'h_pod', topic: 'deliver', step: 'Did the goods reach the customer?', q: 'How do I record that the customer received the goods?', kw: 'delivered received proof pod signed challan photo' },
  { id: 'h_targets', topic: 'order', step: 'Sales targets', q: 'How do I set monthly sales targets?', kw: 'target sales month salesperson goal achievement' },
  { id: 'h_reprice', topic: 'item', step: 'Changing many prices at once', q: 'How do I raise all prices by a few per cent?', kw: 'price increase decrease percent all items category bulk rate change' },
  { id: 'h_bill_upi', topic: 'bill', step: 'A QR code to pay by UPI', q: 'How do I put a UPI QR code on my bills?', kw: 'upi qr code pay scan bill gpay phonepe paytm' },
  { id: 'h_rfq_compare', topic: 'rfq', step: 'Comparing the quotes and choosing one', q: 'How do I compare the quotes for an RFQ and choose one?', kw: 'compare quotes rfq choose award weight weightage parameter score evaluation' },
  { id: 'h_order_again', topic: 'order', step: 'Ordering the same again', q: 'How do I repeat an earlier order?', kw: 'repeat order again copy same reorder previous' },
  { id: 'h_bill_remind', topic: 'bill', step: 'Reminding a customer to pay', q: 'How do I remind a customer to pay a bill?', kw: 'remind payment whatsapp due customer pay reminder' },
  { id: 'h_pay_back', topic: 'pay', step: 'A payment came back unpaid', q: 'Our payment to a vendor came back from the bank', kw: 'payment returned bounced cheque failed transfer vendor bank' },
  { id: 'h_vendor_refund', topic: 'pay', step: 'The vendor pays money back', q: 'A vendor paid us money back', kw: 'refund vendor money back advance return' },
  { id: 'h_dash_hide', topic: 'dashboards', step: 'Arrange', q: 'How do I hide something on my dashboard?', kw: 'dashboard hide card widget arrange remove show move order' },
  { id: 'h_user_employee', topic: 'users', step: 'A user who is also an employee', q: 'How do I make a user an employee?', kw: 'user employee link sign-in convert attach profile attendance leave pay' },
  { id: 'h_rnd_result', topic: 'rnd', step: 'Enter the tests', q: 'How do I record a test result in the R&D lab?', kw: 'r&d lab test result enter grade cfu ph trial' },
  { id: 'h_rnd_study', topic: 'rnd', step: 'Run a shelf-life study', q: 'How do I start a shelf-life study?', kw: 'shelf life stability study accelerated 54 check days reminder' }
];

/** Drop 18.1: topics whose every conditional control is explained (checked by tests/sim/helpaudit.js); a group per drop. */
var HELP_AUDIT_DONE = ['rnd', 'dashboards', 'quick_buy', 'add_stock', 'formulas', 'weighing', 'farm', 'funds', 'properties', 'collections', 'settlements', 'online', 'franchise', 'beats', 'members', 'events', 'courses', 'patients', 'appointments', 'bookings', 'kitchen', 'client_stock', 'fleet', 'deployments', 'rentals', 'feedback', 'workforce', 'training', 'reviews', 'request', 'issue', 'buy', 'rfq', 'contracts', 'vendors',
  'gate', 'receive', 'returns', 'inspect', 'lab', 'claims', 'checks', 'checklists', 'stock', 'stock_alerts', 'locations', 'putaway', 'transfers',
  'adjustments', 'batches', 'counts', 'count', 'picks', 'labels', 'dispose', 'freight', 'storage_check', 'env_log', 'stores_dash', 'serials', 'production', 'mrp',
  'pos', 'commission', 'leads', 'quotes', 'order', 'contracts2', 'tickets', 'service_jobs', 'bill', 'credit_notes', 'deliver',
  'collect', 'bounces', 'refunds', 'supplier_bill', 'pay', 'queue', 'coa', 'opening', 'vouchers', 'expense_bills', 'books', 'statements', 'petty_cash', 'finals',
  'bank_recon', 'cheques', 'gst_returns', 'tds_returns', 'fixed_assets', 'period_end', 'audit_room', 'budgets', 'borrowings', 'investments', 'forex', 'consol',
  'landed', 'verify_parties', 'group_balances', 'disputes', 'debit_notes', 'jobwork', 'scores',
  'payroll', 'overtime', 'recruitment', 'recruitment_outside', 'recruitment_setup', 'pay_setup', 'team_attendance', 'att_setup', 'employees', 'org_chart',
  'work_sites', 'profile_changes', 'exits', 'statutory', 'my_profile', 'my_attendance', 'my_leave', 'my_pay', 'my_exit', 'exp_claims', 'timesheets',
  'start', 'signin', 'screens', 'notices', 'help', 'approve', 'tasks', 'messages', 'announcements', 'send_docs', 'records', 'party', 'item', 'hsn',
  'categories', 'imports', 'mis', 'registers', 'group_report', 'copy_system', 'reset_system', 'company', 'job_roles', 'users', 'settings', 'departments',
  'numbers', 'archive', 'switches', 'edit_log', 'group_entities'];

