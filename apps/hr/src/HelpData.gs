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
var HELP_VERSION = '2026-12-10';

var HELP_GROUPS = [
  { g: 'start', t: 'Getting started', icon: 'school' },
  { g: 'mywork', t: 'My work', icon: 'person' },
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
    sum: 'DigiTrans keeps your company\'s people on one shared set of records: employees, attendance, leave, pay and documents. Your Home screen shows only the tiles for the work you are allowed to do.',
    steps: [
      ['Sign in', 'Enter your mobile number, employee ID or email, then your 6-digit PIN or your password.'],
      ['Read the banners', 'Banners at the top of Home tell you what needs you: Notices and Complete your profile. Tap a banner to go straight there.'],
      ['Open a department', 'Home shows your departments. Tap one: a department with a dashboard opens on its cards, with its tasks below them under Work in, for example Work in People & HR; a department with a single task opens that task straight away. Each task tile opens one piece of work. On a wide screen the departments and their tasks are in the menu on the left: tap a department\'s name to open its page.'],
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
      ['Print', 'Payslips, letters, registers and award certificates have a Print button that gives a clean page to print or save as PDF.']
    ],
    ifs: [
      ['The button stays grey', 'Change a value in that form first. If nothing needs to change, the action is not needed.'],
      ['It says someone else must do this', 'Some steps need a second person. For example, whoever entered a salary cannot approve it, and whoever entered an employee\'s bank details cannot mark them checked. This keeps the records honest.'],
      ['Two people changed the same record', 'The second save is refused with a message, so no change is lost without notice. Open the record again and repeat your change.'],
      ['The same message shows ×2', 'A message that comes again while it is still on screen is not shown twice: it moves to the top with how many times it came. Tap it to close it.', []],
      ['Taking a list to Excel', 'Lists and reports have a Download for Excel (CSV) or Excel button: the rows shown go into a file Excel opens, in Hindi and Malayalam too. Nothing is changed by downloading.'],
      ['A save that was cut off', 'If the connection drops in the middle of a save, DigiTrans finishes it by itself from its own record within about a quarter of an hour. When it cannot, it takes back what the save had added and tells the Accounts manager what to enter again, so nothing half-made is used.'],
      ['Why my text starts with a capital', 'Names, addresses, notes, reasons and other text you type are saved with the first letter in capital: ravi kumar becomes Ravi kumar; the rest stays as you typed it. Codes, document numbers, GST numbers, e-mails, mobiles and links are kept exactly. A word like pH or iPhone, and Hindi or Malayalam, are left as they are. If your company keeps text in capitals (Settings › general, Typed text is saved with: all), everything you type is saved and shown in capitals, RAVI KUMAR, codes and reference numbers too; e-mails, links, sign-in names and passwords stay as typed.'],
      ['Finding something quickly', 'The Find box at the top of a list answers as you type. The list is loaded once when the screen opens, and each letter narrows it at once: type any words in any order (a name and a city, an employee ID, part of a mobile number with or without spaces). The closest matches appear under the box: tap one to fill it in. On a very long list, a name not among those loaded is still found after a moment. A filter chip loads the list again.'],
      ['A message is covered by a pop-up', 'Messages always show on top of pop-ups and Help, so a warning or an error is never hidden behind a window. Tap it to close it.'],
      ['The button goes grey when I tap it', 'From the moment you tap Save, Send, OK or any button that sends something, it stays grey until DigiTrans answers. A second tap does nothing, so a double tap cannot make two entries. When the answer is a refusal the button comes back, so you can fix what the message says and tap again.'],
      ['I refreshed the page', 'Refreshing the browser, with F5 or the refresh button, opens the same screen and the same record again, with its latest figures, instead of sending you to Home. This holds for this browser tab only, while you are signed in. A form you had not saved starts empty again. If the record was archived or is no longer there, you land on Home. Signing out and in again also starts at Home.'],
      ['Who changed this record, and when', 'On a record screen (an employee, an expense claim), the clock button in the header opens its History: one line for each thing done to it and to its lines, newest first, with who did it and when. For example: Asha Nair added the employee, Ravi Kumar changed the designation, Ravi Kumar marked the bank details checked. Anyone who can open the record sees its history; values kept hidden (bank account, PAN and other private details) stay hidden. Changes made by the system show as System. A record with a long past may end with Earlier history is in the edit log: whoever keeps the Edit log can find the rest there.'],
      ['Find: best matches first, and a typo forgiven', 'Find boxes answer as you type. Type any words in any order; dots, commas and hyphens do not matter (a.k. nair finds A K Nair), and one letter wrong, missing or swapped in a longer word is forgiven (sureh finds Suresh). The best matches come first and the part that matched is marked.'],
      ['Help shows at once, then may change a little', 'To save you waiting, Help first shows the copy kept on this computer or phone from your last visit, and checks with DigiTrans straight away; if Help has changed since, the new one takes its place. Nothing you save is ever built from the kept copy. Saving anything clears the kept copies, and so does signing out or changing company. On a shared computer, always sign out.']
    ],
    tips: ['Every change is recorded in the Edit log with who made it and when.'],
    rel: ['start', 'archive', 'edit_log'] },

  { id: 'notices', g: 'start', all: true, icon: 'notifications', pages: ['notices'], t: 'Notices',
    kw: 'notification alert unread mark read',
    sum: 'Notices tell you about things that need your attention: a leave or attendance request to decide, a claim approved, a profile change applied, a review waiting for you.',
    steps: [
      ['Open Notices', 'Tap the Notices banner on Home, or the Notices button at the bottom of Home.'],
      ['Read a notice', 'Tap a notice to see its detail and, where there is one, the document it is about.'],
      ['Act on it', 'Some notices open the screen where you act, for example the leave request to decide or the review waiting for you.'],
      ['Clear the list', 'Tap Mark all as read once you have dealt with them.']
    ],
    ifs: [

    ],
    rel: [] },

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
      ['What each status means: Payroll run', 'Calculated: worked out; can be worked out again. Approved: approved; it can go ahead. Payslips released: payslips released to employees. Posted: in the books; attendance locked. Paid: paid to the bank accounts. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
        ['Staff provisions: gratuity and leave encashment', 'The Staff provisions tab shows, as on the date picked, what is owed to everyone still working for gratuity and for earned leave not yet taken, beside the provision in the books. Bring the provision up to date makes an entry of only the change; someone else in Accounts then taps Post, or Cancel drops it. Do it at least at the year end, so the year carries its cost.', ['payroll:fa.post', 'payroll:field.date', 'payroll:x.grat_save']], ['Settings that change this', 'Settings › payroll: "Flag a person whose net pay moves more than this percent from last month" puts them among the points to check before the run is approved.']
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
      ['A candidate or outside interviewer without the link', 'HR can do for them what the link does. A candidate who agreed on a signed form, in person or by e-mail: tap They agreed: record it beside Agreed to the use of their details and say how. An outside interviewer who sent their scorecard by e-mail or on paper: tap Enter an outside scorecard, pick the interviewer (only those given this candidate), say how it came and enter the scores. The scorecard counts as theirs, and the edit log says HR entered it.', ['recCand:rec.score_for', 'recCand:app.outside_interviewer']],
        ['Settings that change this', 'Settings › recruitment: "A candidate turned down may apply again after this many months (a warning, not a block)" warns when someone turned down applies again too soon.']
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
      ['Settings that change how pay is worked out', 'Settings › payroll: "ESI is worked out on: wages as the Labour Codes define them (after the 50% rule, without overtime); or gross pay with overtime (the old practice). Check with your CA"; "Deductions other than tax and statutory contributions may not take more than this percent of wages; loan instalments are trimmed to fit"; "New regime: no tax up to this taxable income (rebate), with marginal relief just above it" and "New regime: largest rebate"; "Old regime: rebate up to this taxable income" and "Old regime: largest rebate"; "Health and education cess on income tax (percent)"; "Largest loan (₹; 0 = no limit)"; "Gratuity after this many years of continuous service (5 under the Code on Social Security)". A change can be dated for later.'],
        ['Bank and cash accounts', 'The Bank and cash accounts card lists the accounts wages and dues are paid from, with each balance. Accounts taps Add a bank account, or an account, to set its name, bank, branch, account number (typed twice), IFSC and, for an overdraft or cash credit account, its limit. The balance shown is only what this app has paid out: money coming in (receipts, transfers, opening balances) is recorded in Finance or the full system, not here, so an account here usually shows below nil and nothing warns about it.', ['paySetup:x.add_bank']]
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
      ['How a cash award is paid', 'A cash award is paid with the salary: it goes on the next payslip as Awards and incentives, income tax is worked out on it, and it stays outside PF and ESI wages. A gift, a certificate or recognition is only recorded.', ['reviews:x.pay_how']],
      ['Close the cycle, Put someone forward and Turn down', 'HR closes a review cycle with Close the cycle once its reviews are done. On an award campaign, managers tap Put someone forward for this to nominate a person; whoever decides a spot or special award can Turn down a nomination with a reason.'],
      ['What each status means: Award', 'Put in: put forward; waiting for the decision. Approved: won; to be paid. Not chosen: another person won. Turned down: turned down, with the reason. Paid: paid with salary or by bank. Cancelled: stopped before it was finished; whatever it had posted is taken back.'],
      ['Settings that change this', 'Settings › reviews: "Reviews: bands, lowest score for each (e.g. 4.5:outstanding,3.5:exceeds,2.5:meets,1.5:below,0:improve)" turns a score into a band; "Reviews: increment % suggested for each band (e.g. outstanding:12,exceeds:9,meets:6,below:3,improve:0)" is the increment suggested to the salary approvers. "Reviews: people rate themselves first" adds the self-rating step.'],
        ['What each status means: Review cycle and award campaign', 'Draft: being set up; nobody is asked yet. Open: the reviews are under way, or nominations are open. Decided: the winners are chosen. Closed: finished.']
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
    rel: ['workforce', 'reviews'] },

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
    rel: ['my_pay'] },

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

  { id: 'verify_parties', g: 'accounts', tiles: ['verify_parties'], icon: 'how_to_reg', pages: ['verifyParties'], t: 'Verify', flow: 'people',
    kw: 'verify check employee bank details account ifsc tax declaration proofs',
    sum: 'Everything waiting for you to check, under a heading for each kind: employee bank details and tax declarations. You see only the headings you may check; every check is recorded against you.',
    steps: [
      ['Open the list', 'Tap Verify. Under Employee bank details and Tax declarations, what waits for you is listed with the person and their employee ID, each with Open.'],
      ['Check against the papers', 'Open the employee and compare the bank account and IFSC with the cancelled cheque or passbook; open a declaration and compare it with its proofs.'],
      ['Verify', 'On the employee, tap Bank details checked; on the Tax declaration tab of Payroll, tap Verify. The check is kept with your name and the time.']
    ],
    ifs: [
      ['I entered these details', 'Someone else must check details you entered.']
    ],
    rel: [] },

  /* ---------------- masters ---------------- */
  { id: 'imports', g: 'masters', tiles: ['imports'], icon: 'upload_file', pages: ['imports'], t: 'Import from Excel', flow: 'setup',
    kw: 'import excel upload template employees designations positions work sites branches',
    sum: 'Bring in many employees, designations, positions, work sites and branches at once from an Excel file.',
    steps: [
      ['Download the format', 'Choose what to import and tap Download the Excel format.'],
      ['Fill it in', 'One row per record. Keep row 2 (the column keys) as it is.'],
      ['Attach and check', 'Attach the filled file. Every row is checked exactly as a normal save would check it.'],
      ['Correct or import', 'Rows with errors show what to correct. Tap Import the correct rows.']
    ],
    ifs: [
      ['What each format carries', 'Each format has a column for every field of its screen: employees with middle and other names, probation days, notice period, blood group, home address, emergency contact and attendance (mode, work rule, shift, weekly off); designations with their usual role and salary band; positions with who covers them; work sites and branches with code and address. The Choices sheet lists what each column accepts, and the note under each caption says how to fill it.'],
      ['Dates, phone numbers and codes in the file', 'The How to fill sheet gives each column\'s type: number, whole number, date, yes or no, or text with the most characters it takes. The rows to fill are text cells, so a PIN code, phone or account number keeps its leading zero; type dates as dd-mm-yyyy. A date Excel has turned into a date is read correctly whatever it shows. A value that does not fit its column is reported on its row and nothing of that row is saved.']
    ],
    rel: ['employees'] },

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
  { id: 'registers', g: 'reports', tiles: ['registers'], icon: 'summarize', pages: ['registers', 'register'], t: 'Reports',
    kw: 'register registers report reports print csv excel pdf employee list staff list joiners leavers attrition headcount vacancies attendance summary attendance register muster leave balance leave taken overtime payroll register salary register pf esi pt tds statutory loans advances recruitment funnel candidates audit trail',
    sum: 'Ready-made reports on people, time, pay, hiring and checks: the employee list, joiners and leavers, headcount, attendance, leave, overtime, the payroll register, statutory dues, loans and advances, the recruitment funnel and the audit trail.',
    steps: [
      ['Pick a report', 'Tap Reports and choose one under its group: People, Time, Pay, Hiring or Checks. You see only the reports your work allows: the pay reports only with the right to see payroll, statutory returns or loans.'],
      ['Filter', 'Set the dates, the month or the leave year and, where offered, the department, designation, branch, status, kind of leave, kind of run or requisition, then Find.'],
      ['Print or download', 'Print it, or tap Download and choose Excel, PDF or CSV.']
    ],
    ifs: [
      ['Excel, PDF or CSV', 'Download opens a small menu. Excel saves the rows shown as a spreadsheet: figures are numbers, dates are dates and choices are in words, and the totals come as the last rows. PDF makes the report from the server with the same filters and totals, so it takes a moment (up to 2,000 rows; Excel has them all). CSV is a plain text file of the same rows and totals, for other programs. All three follow the filters you last chose with Find.', []],
      ['People: 16.01 to 16.03', '16.01 Employee list shows everyone on the books as on a date with department, designation, position, branch, work site, joining date, line manager today, probation end and status, counted by status; pick Current or Exited to narrow it. 16.02 Joiners and leavers lists people who joined in the period by their joining date and people who left by their last day with how they left, with the numbers joined and left and the net. 16.03 Headcount shows per designation the people on the books as on the date, the places in its open positions and the places still vacant today, added up per department. No report shows PAN, Aadhaar, bank details or date of birth; pay is only in the Pay reports and 16.08, each for the people allowed to see it.', []],
      ['Time: 16.04, the attendance register, 16.05 and 16.08', '16.04 Attendance summary adds up each person\'s month exactly as Team attendance\'s register does: present (a half day counts a half), half days, late, leave, absent, weekly off, holidays, hours worked and overtime. The attendance register is that register itself, day by day with each day\'s letter; a line manager sees it for the people under them. Both list the people whose attendance is kept and who are with us today: people who have left since are not listed, as on Team attendance. 16.05 Leave taken and balances shows per person and kind of leave in a leave year what was carried in, credited, taken, lapsed or encashed and held by waiting requests, and the balance left, the same balance the Leave screen shows. 16.08 Overtime lists overtime recorded in the period with the hours, the rate an hour, the amount, its status and the payroll that paid it, added up per status: approved and waiting overtime are never added together. The rate and the amount show only to those who see payroll or salaries: a paid record shows its share of what its payslip paid, the others what payroll would pay on that day\'s salary.', []],
      ['Pay: 16.06, 16.07 and 16.09', '16.06 Payroll register lists every payslip of a month\'s posted or paid payroll: days paid, gross, PF, ESI, professional tax, TDS, other deductions such as loan instalments, expense claims repaid and net pay; a cancelled payroll is never in it. 16.07 PF, ESI, PT and TDS by month shows per month the dues Statutory returns shows, PF and ESI split into the employees\' and the employer\'s parts, and the day each was paid once every payroll of the month has paid it. 16.09 Loans and advances shows each loan, advance and recovery as on a date: asked or sanctioned, paid out, recovered, waived, the balance and the next instalment, as the loan screens show them.', []],
      ['Hiring: 16.10', '16.10 Recruitment funnel counts the candidates who reached each stage, worked out from the stage log as the recruitment report does, with the average days spent in each stage, then how the others closed: turned down by reason, withdrew or declined the offer, or the offer expired. Pick a requisition to see one opening.', []]
    ] },

  /* ---------------- admin ---------------- */
  { id: 'company', g: 'admin', tiles: ['company'], icon: 'domain', pages: ['company'], t: 'Company',
    kw: 'company pan gst address logo colours',
    sum: 'The company\'s legal details, logo and colours.',
    steps: [
      ['Details', 'Enter the legal form, PAN and address.'],
      ['Logo and colours', 'Upload the logo; colours are suggested from it. The screens follow these colours.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['Remove logo, Use the logo\'s colours and Standard colours', 'Remove logo takes the logo off every screen and document. Use the logo\'s colours picks the corporate colours from the logo; Standard colours goes back to DigiTrans\'s own.'],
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

  { id: 'settings', g: 'admin', tiles: ['settings'], icon: 'tune', pages: ['settings'], t: 'Settings', flow: 'approvals',
    kw: 'settings options future date attendance leave payroll recruitment reviews',
    sum: 'How the company works: the options that switch steps on or off and set the rules of attendance, leave, payroll, recruitment and reviews.',
    steps: [
      ['Open Settings', 'Settings are grouped by area: documents, reviews, attendance, leave, payroll, recruitment, payments, general.'],
      ['Change a setting', 'Change the value. Give a future date to make it start later.'],
      ['Save', 'Tap Save.']
    ],
    ifs: [
      ['Finding a setting', 'Type a word in the search box at the top of Settings: only the settings whose wording has it stay on screen, and typing a group\'s name (attendance, leave, payroll) shows that whole group. Values you have already changed stay as they are while you search.', []],
      ['Who changed a setting', 'A setting someone here has changed shows who changed it last and when. Tick Only the ones changed here to see just those: the rest still have the values DigiTrans set up. The edit log has every change with the value before and after.', ['settings:settings.only_changed']]
    ],
    rel: ['departments'] },

  { id: 'departments', g: 'admin', tiles: ['departments'], icon: 'corporate_fare', pages: ['departments'], t: 'Departments',
    kw: 'department head',
    sum: 'For each department: its head, who leads it and decides for it where a step asks for the department head.',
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
    kw: 'archive old records backup',
    sum: 'Move old finished records (approval requests, notices, sign-in sessions and the save log) out of the way to keep the system fast. Nothing is deleted: they are kept in the archive file.',
    steps: [
      ['Set a policy', 'Per area, how many days after finishing a record moves, and whether it happens every night.'],
      ['Archive now', 'Tap Archive now to move them at once.']
    ],
    ifs: [
      ['Backups', 'Each night a dated backup copy of every file is made in the backup folder DigiTrans set up, and kept for the number of days set (14 to start with). A backup is for DigiTrans to restore from; it is not opened from the screens. Settings › general: "Copy every spreadsheet to the backup folder each night" switches it on or off, and "Keep nightly backups for (days)" sets how long they are kept.'],
        ['A new financial year', 'A month before 1 April the next financial year is opened by itself, and on 1 April a new year\'s files are made for the records kept by year (the edit log, notices and journal entries). Nothing needs doing.']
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
    kw: 'group company subsidiary holding related party branch switch company add company another company sister concern staff transfer',
    sum: 'Related companies and the share held in each, the company\'s own branches, and group companies kept in this DigiTrans.',
    steps: [
      ['Group companies', 'Add each related company with its relation and share held.'],
      ['Branches', 'Add each branch with its address and GST number.'],
      ['Keep a group company here', 'The Super admin taps Add as a company here on a group company (or Add a group company here). It is set up like the company you are in: settings, number formats from 1, rules and HR set-up. Its people, pay and documents stay apart.'],
      ['Switch company', 'Someone with a role in more than one company sees the switch button at the top of Home. Tap it and pick the company: everything you see and save is then that company\'s. The next sign-in opens the company you last worked in.'],
      ['People in both', 'On Users, People in other group companies lists the others. Tap Give roles here: the same person, with the same sign-in, gets roles in this company too. Their roles in each company are separate.']
    ],
    ifs: [
      ['Someone should not see the other company', 'Give them no role there. A person sees only the companies where they hold a role.'],
      ['A button is missing', 'Add a group company here and the company link show to people who keep the group companies. Add as a company here shows to the two Super admins only. Work in this company shows only for companies where you have a role.', ['*right', 'groups:co.add_as', 'groups:co.add', 'groups:ic.company_here', 'groups:co.go', 'branches:field.name']]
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
      ['Clearance', 'The clearance list is drawn up from this app\'s records: assets with the person, loans still owed, approvals and delegations, their sign-in; HR can add any other item to clear by hand. Each row is Open until its department marks it Cleared, or Recover with an amount. Only the Owner, GM or HR manager can waive.'],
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
      ['Withdraw the resignation', 'Until it is approved, the person (or HR for them) can take a resignation back with Withdraw the resignation.'],
        ['Settings that change this', 'Settings › payroll: "Gratuity free of income tax up to (₹)", "Leave encashed on leaving, free of income tax up to (₹)" and "Retrenchment compensation free of income tax up to (₹)" decide how much of the settlement is taxed.']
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
    ifs: [['Someone has no UAN, ESI number or PAN', 'They are listed: add the number on the employee record; the next file includes them.'], ['Preview the bonus', 'Preview works out the year\'s bonus for everyone eligible without saving anything; when it is right, work it out to make the bonus run.'],
        ['Settings that change this', 'Settings › payroll: "Bonus: the minimum wage a month, when higher than the ceiling above (0 = not set)" makes the bonus worked out on the minimum wage when it is higher than the ceiling.']],
    tips: ['Files are made only from posted payrolls, so they always agree with the books.'],
    rel: ['payroll', 'exits'] }
  ,{ id: 'dashboards', g: 'mywork', tiles: ['dash_hr'], icon: 'dashboard', pages: ['group', 'dash', 'dashPeople', 'dashFor'], t: 'Dashboards', flow: 'mywork',
    kw: 'dashboard dashboards kpi cards widgets figures at a glance arrange hide show move up down padlock lock locked defaults hr people attendance leave payroll hiring notice',
    by: ['mdm.user_widget.create'],
    sum: 'People & HR at a glance: cards with the figures and short lists that matter to your work, each opening its own screen. Arrange them as you like.',
    steps: [
      ['Open People & HR', 'Tap People & HR on Home. It opens on its dashboard; there is no separate dashboard tile. Its tasks are below the cards, under Work in People & HR. Each card shows a figure or a short list (people working, present today, leave waiting for a decision, coming up this week, payroll, hiring, serving notice), worked out by the same screens you already use, so the two always agree.'],
      ['Tap a card to open its screen', 'Tap a card\'s name (Open the screen): the screen behind it opens, already filtered, for example Leave waiting for a decision opens Team attendance at Leave. On a list card, {n} more opens the rest.'],
      ['Arrange', 'Tap Arrange. Switch a card off to hide it, and move cards with Move up and Move down. Then tap Save. Your choice is kept for you alone; tap Cancel to leave without saving.'],
      ['Back to my defaults', 'In Arrange, tap Back to my defaults: your own choices on this dashboard are cleared, and the cards your role starts with come back in their usual order. Cards locked for you stay as they were set.']
    ],
    ifs: [
      ['A card is missing', 'A card shows only when you may open the screen behind it and its module is on. A department where no card is yours opens on its tasks alone. Ask whoever looks after users (your Super admin) if you need it.'],
      ['A padlock on a card', 'The Super admin or the General Manager set this card for you and locked it. They had to say why, the change is in the edit log and you were told by a notice. You cannot show or hide a locked card, but you can still move it.'],
      ['A card says Could not be worked out', 'Its screen could not answer just now, or what it needs is not set up yet. The other cards still show. Open the screen to see why, or look again later. Not worked out in time means the dashboard had too much to work out at once: open it again later.'],
      ['How the starting cards are chosen', 'Each card starts on for the roles whose work it belongs to (HR, and the owner and General Manager), so a new person sees what their job needs. DigiTrans can change which roles a card starts on for in this company, under Modules › Dashboard defaults.'],
      ['Setting someone else\'s cards', 'The Super admin sets a person\'s cards on Users › Access › Dashboards; the General Manager taps People\'s dashboards on the dashboard and picks a person below his level. For each card pick From role, Show or Hide, tick Lock to stop them changing it, write why and tap Update. The person is told. Nobody sets their own cards, and the DigiTrans account is not listed. A card a Super admin locked can be changed only by a Super admin.', ['group:dash.people', 'dashFor:action.update']],
      ['"Open the screen" or "more" is missing', 'A card whose screen you cannot open shows only its figures. A list card shows {n} more only when there is more than it lists.', ['group:dash.open', 'group:dash.more']]
    ],
    tips: ['Your arrangement is kept for you alone: hiding a card leaves your colleagues\' dashboards as they were.'],
    rel: ['team_attendance', 'users', 'switches'] }
];

/* ---------------- flowcharts ---------------- */
var HELP_FLOWS = [
  { id: 'overview', t: 'The whole of HR at a glance', icon: 'hub',
    sum: 'How people\'s work moves from hiring to pay and leaving. Tap a box with an arrow to open its detailed flowchart.',
    nodes: [
      ['set', 'link', 0, 0, 'Setting up the company', 'flow:setup'],
      ['co', 'start', 1, 0, 'Company set up: users, settings, job roles', 'company'],
      ['rec', 'link', 0, 1, 'Hiring: requisitions, candidates, offers', 'flow:recruitment'],
      ['hr', 'link', 1, 1, 'People: org chart, employees, sign-in', 'flow:people'],
      ['mw', 'link', 2, 1, 'Everyday work', 'flow:mywork'],
      ['att', 'link', 0, 2, 'Attendance every working day', 'flow:attendance'],
      ['lv', 'link', 1, 2, 'Leave', 'flow:leave'],
      ['dev', 'link', 2, 2, 'People development', 'flow:develop'],
      ['ap', 'link', 0, 3, 'Requests decided by stages', 'flow:approvals'],
      ['pay', 'link', 1, 3, 'Payroll every month', 'flow:payroll'],
      ['ex', 'link', 2, 3, 'Leaving: separation and settlement', 'flow:exit'],
      ['end', 'end', 1, 4, 'Statutory returns', 'statutory'],
      ['rg', 'step', 2, 4, 'Registers and the edit log', 'registers']
    ],
    edges: [['set', 'co'], ['co', 'hr'], ['rec', 'hr', 'hire'], ['co', 'mw', '', 'dash'], ['hr', 'dev'], ['hr', 'att'], ['hr', 'lv'], ['att', 'ap', '', 'dash'], ['att', 'pay'], ['lv', 'pay'], ['hr', 'ex', 'leaving'], ['ex', 'pay'], ['pay', 'end'], ['pay', 'rg', '', 'dash']] },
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
      ['f2', 'step', 2, 5, 'Bank details checked by a second person', 'verify_parties'],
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
    sum: 'How a request is decided in this app: each kind waits on its own screen for the people of its stage. Nobody decides their own.',
    nodes: [
      ['a', 'start', 1, 0, 'An employee asks: leave, a correction, overtime, a loan, a claim', 'my_leave'],
      ['r', 'step', 2, 0, 'Hiring, separations, salaries and new positions follow their own routes', 'recruitment'],
      ['b', 'auto', 1, 1, 'Sent to its first stage: line manager, HR or the top, as the settings say', 'settings'],
      ['c', 'step', 1, 2, 'Decided on its screen: Team attendance, Overtime, Payroll, Expense claims', 'team_attendance'],
      ['d', 'decision', 1, 3, 'Decision', 'team_attendance'],
      ['e', 'decision', 1, 4, 'Another stage?', 'settings'],
      ['f', 'end', 1, 5, 'Goes ahead: leave balance, attendance or the payslip', 'payroll'],
      ['g', 'step', 0, 3, 'Sent back: change and send again', 'exp_claims'],
      ['h', 'end', 2, 3, 'Turned down, with the reason', '']
    ],
    edges: [['a', 'b'], ['r', 'b', '', 'dash'], ['b', 'c'], ['c', 'd'], ['d', 'e', 'Approve'], ['d', 'g', 'Send back'], ['d', 'h', 'Reject'], ['g', 'b', '', 'l'], ['e', 'c', 'Yes', 'r'], ['e', 'f', 'No']] }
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
      ['dp', 'step', 2, 3, 'Departments and their heads', 'departments'],
      ['i', 'step', 1, 6, 'Employees, designations, positions and work sites from Excel', 'imports'],
      ['k', 'decision', 2, 7, 'More than one company or branch?', 'group_entities'],
      ['k2', 'step', 3, 7, 'Group companies and branches', 'group_entities'],
      ['l', 'end', 1, 8, 'Ready to work', ''],
      ['m1', 'auto', 0, 9, 'Every change kept in the edit log', 'edit_log'],
      ['m2', 'auto', 1, 9, 'Finished records moved to the archive', 'archive'],
      ['m3', 'step', 2, 9, 'Copy this system (DigiTrans)', 'copy_system'],
      ['m4', 'step', 3, 9, 'Reset to blank (DigiTrans)', 'reset_system']
    ],
    edges: [['a', 'b'], ['b', 'c'], ['b', 'd'], ['c', 'd', 'roles', 'r'], ['d', 'e'], ['d', 'dp', '', 'dash'], ['e', 'i'], ['i', 'k'], ['k', 'k2', 'Yes'], ['k', 'l', 'No'], ['k2', 'l'], ['l', 'm1', '', 'dash'], ['l', 'm2', '', 'dash'], ['l', 'm3', '', 'dash'], ['l', 'm4', '', 'dash']] }
  ,{ id: 'mywork', t: 'Everyday work', icon: 'work',
    sum: 'What everyone does besides their department\'s screens: attendance, leave, pay, claims and feedback.',
    nodes: [
      ['a', 'start', 1, 0, 'Your day', ''],
      ['j', 'step', 2, 0, 'Your dashboard: your department at a glance', 'dashboards'],
      ['b', 'link', 0, 1, 'Attendance: check in and out', 'flow:attendance'],
      ['c', 'link', 1, 1, 'Leave', 'flow:leave'],
      ['d', 'step', 2, 1, 'My pay: payslips, loans, tax declaration', 'my_pay'],
      ['g', 'step', 1, 2, 'Expense claims with bills', 'exp_claims'],
      ['g2', 'decision', 1, 3, 'Line manager, then Accounts approve?', 'exp_claims'],
      ['g3', 'end', 1, 4, 'Repaid by bank or with salary', 'exp_claims'],
      ['g4', 'step', 2, 3, 'Sent back: change and send again', 'exp_claims'],
      ['i', 'step', 3, 2, 'Feedback and surveys', 'feedback']
    ],
    edges: [['a', 'j'], ['a', 'b'], ['a', 'c'], ['a', 'd'], ['c', 'g'], ['d', 'i', '', 'dash'], ['g', 'g2'], ['g2', 'g3', 'Yes'], ['g2', 'g4', 'No'], ['g4', 'g', 'again', 'r']] }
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
];

/**
 * Drop 18.1: How do I… — questions as staff would ask them, each opening a topic at a step or what-if (`step`: its English title).
 * Translations by id in HELPHOWTO_TR_HI_ / _ML_ ({q, kw}); an untranslated question shows in English (en).
 */
var HELP_HOWTO = [
  { id: 'h_check_in', topic: 'my_attendance', step: 'Check in', q: 'How do I mark my attendance?', kw: 'attendance check in punch present' },
  { id: 'h_forgot_punch', topic: 'my_attendance', step: 'I forgot to check in or check out', q: 'I forgot to check in or out', kw: 'forgot missed check out regularise' },
  { id: 'h_too_far', topic: 'my_attendance', step: 'It says I am too far from my work site', q: 'It says I am too far to check in', kw: 'location far site radius' },
  { id: 'h_leave', topic: 'my_leave', step: 'Ask for leave', q: 'How do I ask for leave?', kw: 'leave holiday off apply' },
  { id: 'h_leave_short', topic: 'my_leave', step: 'It says not enough days', q: 'It says I do not have enough leave', kw: 'balance not enough days' },
  { id: 'h_payslip', topic: 'my_pay', step: 'Read a payslip', q: 'Where is my payslip?', kw: 'payslip salary slip pay' },
  { id: 'h_advance', topic: 'my_pay', step: 'Ask for an advance or a loan', q: 'How do I ask for a salary advance?', kw: 'advance loan salary' },
  { id: 'h_claim', topic: 'exp_claims', step: 'Start', q: 'I spent my own money on work: how do I claim it?', kw: 'claim expense reimbursement travel' },
  { id: 'h_resign', topic: 'my_exit', step: 'Resign', q: 'How do I resign?', kw: 'resign resignation leave job notice' },
  { id: 'h_pin', topic: 'my_profile', step: 'Change your PIN or password', q: 'How do I change my PIN?', kw: 'pin password change' },
  { id: 'h_new_emp', topic: 'employees', step: 'Add an employee', q: 'How do I add a new employee?', kw: 'new employee joining staff add' },
  { id: 'h_run_payroll', topic: 'payroll', step: 'Calculate', q: 'How do I run this month\'s payroll?', kw: 'payroll salary run month' },
  { id: 'h_team_requests', topic: 'team_attendance', step: 'Requests', q: 'Where do I approve my team\'s requests?', kw: 'approve team requests leave correction' },
  { id: 'h_hire', topic: 'recruitment', step: 'Ask to hire', q: 'I need a new person in my team', kw: 'hire recruit vacancy new person' },
  { id: 'h_forgot_pin', topic: 'signin', step: 'I forgot my PIN and password', q: 'I forgot my PIN', kw: 'forgot pin password sign in' },
  { id: 'h_pin_refused', topic: 'signin', step: 'I typed the wrong PIN', q: 'My PIN is not accepted', kw: 'wrong pin locked sign in' },
  { id: 'h_import', topic: 'imports', step: 'Download the format', q: 'How do I bring masters in from Excel?', kw: 'import excel upload masters' },
  { id: 'h_new_user', topic: 'users', step: 'Add a user', q: 'How do I give someone a sign-in?', kw: 'user sign in access new login' },
  { id: 'h_reset_user', topic: 'users', step: 'Reset', q: 'Someone forgot their PIN: how do I reset it?', kw: 'reset pin forgot user' },
  { id: 'h_logo', topic: 'company', step: 'Logo and colours', q: 'How do I put our logo on documents?', kw: 'logo colours brand company' },
  { id: 'h_numbers', topic: 'numbers', step: 'Pick a document', q: 'How do I change how document numbers look?', kw: 'number format series document number' },
  { id: 'h_switch_co', topic: 'group_entities', step: 'Switch company', q: 'How do I work in another group company?', kw: 'switch company group other' },
  { id: 'h_dash_hide', topic: 'dashboards', step: 'Arrange', q: 'How do I hide something on my dashboard?', kw: 'dashboard hide card widget arrange remove show move order' },
  { id: 'h_user_employee', topic: 'users', step: 'A user who is also an employee', q: 'How do I make a user an employee?', kw: 'user employee link sign-in convert attach profile attendance leave pay' }
];

/** Drop 18.1: topics whose every conditional control is explained (checked by tests/sim/helpaudit.js); a group per drop. */
var HELP_AUDIT_DONE = ['dashboards', 'feedback', 'workforce', 'training', 'reviews', 'verify_parties',   'payroll', 'overtime', 'recruitment', 'recruitment_outside', 'recruitment_setup', 'pay_setup', 'team_attendance', 'att_setup', 'employees', 'org_chart',
  'work_sites', 'profile_changes', 'exits', 'statutory', 'my_profile', 'my_attendance', 'my_leave', 'my_pay', 'my_exit', 'exp_claims',   'start', 'signin', 'screens', 'notices', 'help', 'imports', 'registers', 'copy_system', 'reset_system', 'company', 'job_roles', 'users', 'settings', 'departments',
  'numbers', 'archive', 'switches', 'edit_log', 'group_entities'];

