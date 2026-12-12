// Pass 9 (Purchase & Stores app): captions, languages and Help. Static checks on the page and the server, and the server's words for a status.
//  - no label, message, placeholder or title written into Index.html in English outside T(…) (acronyms such as GSTIN aside);
//  - no server message shows a status code (on_hold, part_received): it goes through dtWordOf_;
//  - Help says only what this app has (no department it left out, no banner it does not show);
//  - the captions the page asks for in the app. group are in the dictionary in three languages.
// The screens at phone width in Hindi and Malayalam are crawled by tests/sim/phonecrawl.js (slow; not in npm test).
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const page = fs.readFileSync(path.join(root, 'src', 'Index.html'), 'utf8');
let fails = 0;
const check = (ok, name, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 800))); if (!ok) fails++; };

// 1. English written into the page
const ACR = /^(PAN|GSTIN|GST|GST %|HSN|HSN\/SAC|SAC|MSME|GRN|TDS|IRN|IFSC|UPI|CIN|PDF|CSV|A1, A2|English)\s*$/;
const hard = [];
page.split('\n').forEach((l, i) => {
  const at = (kind, t) => { if (!ACR.test(t.trim())) hard.push((i + 1) + ' ' + kind + ': ' + t.slice(0, 70)); };
  for (const m of l.matchAll(/\b(?:inp|fld|sel|chk|pick|area)\(\s*'[^']*'\s*,\s*'([^']*[A-Za-z][^']*)'/g)) at('label', m[1]);
  for (const m of l.matchAll(/\b(?:toast|confirm|alert|ask)\(\s*'([^']*[A-Za-z]{3}[^']*)'/g)) at('message', m[1]);
  for (const m of l.matchAll(/(?:placeholder|title|aria-label)="([A-Za-z][^"']{2,})"/g)) if (!/^(Menu|Working|Delete|Label)$/.test(m[1])) at('attribute', m[1]);   // screen-reader names of the shell
  for (const m of l.matchAll(/<(?:label|b|span|th|td|h\d|button|option|summary|p|li)[^>]*>([A-Za-z][A-Za-z ,.\/()%?:-]{2,})(?=<|')/g)) at('text', m[1]);
});
check(!hard.length, 'no English label, message or text written into the page outside T(…)', hard);

// 1b. phone width: a row holding Print (and the PDF and send button put beside it) wraps, so long words in Hindi or Malayalam
// do not push the page wider than the phone (the debit note was 386 px wide in 375 in Malayalam); a document number in the
// header breaks at / and -, not letter by letter
const tight = page.split('\n').map((l, i) => { const j = l.indexOf('window.print()'), k = l.lastIndexOf('<div class="row', j); return j > 0 && k >= 0 && j - k < 400 && !/^<div class="row[^"]*\bwrap\b/.test(l.slice(k)) ? i + 1 : 0; }).filter(Boolean);
check(!tight.length, 'every row with Print wraps on a phone', tight);
check(/'<h1>' \+ esc\(title\)\.replace\(\/\(\[\\\/-\]\)/.test(page) && /@media \(max-width:480px\)\{header\.bar>\.ms\{display:none\}\}/.test(page), 'a title breaks at / and -, and on a phone the screen icon gives its room to the title');

check(/\.row\.wrap>\.btn\.grow\{[^}]*min-width:min-content/.test(page), 'a button in a wrapping row keeps its longest word inside its border (Link for new vendors to register spilled 5 px in Malayalam)');

check(/<div class="row wrap"><button class="btn grow" onclick="regApply\(\)">/.test(page), 'the reports Find row wraps (Find was squeezed to 36 px beside Print and Download in Malayalam)');

// 2. status codes in server messages
const raw = [];
fs.readdirSync(path.join(root, 'src')).filter(f => f.endsWith('.gs')).forEach(f => {
  fs.readFileSync(path.join(root, 'src', f), 'utf8').split('\n').forEach((l, i) => {
    if (/DtError/.test(l) && /' \+ [a-zA-Z]+\.(status|to)(?:\.replace\('_', ' '\))?(?![\w(])/.test(l)) raw.push(f + ':' + (i + 1));
  });
});
check(!raw.length, 'no server message puts a status code in as it is stored', raw);
global.Store = { all: () => [{ key: 'status.on_hold', en: 'On hold' }, { key: 'opt.part_received', en: 'Part received' }, { key: 'opt.draft', en: 'Draft' }] };
const word = eval('(' + fs.readFileSync(path.join(root, 'src', 'Util.gs'), 'utf8').match(/function dtWordOf_[\s\S]*?\n\}\r?\n/)[0] + ')');
check(word('on_hold') === 'on hold' && word('part_received') === 'part received' && word('in_review') === 'in review' && word('draft') === 'draft',
  'dtWordOf_ gives the screen\'s words with a small first letter: on hold, part received, in review', [word('on_hold'), word('part_received'), word('in_review')]);

// 3. Help says only what the app has
const help = fs.readFileSync(path.join(root, 'src', 'HelpData.gs'), 'utf8');
check(!/every department on one shared/.test(help) && /DigiTrans Purchase & Stores keeps the buying and the store/.test(help), 'Getting started names this app, not every department');
check(!/Complete your profile/.test(help), 'Getting started lists only the banners Home shows (no Complete your profile)');
check(!/Material planning/.test(help), 'no Help text names material planning, which the app does not have');
const hi = fs.readFileSync(path.join(root, 'src', 'HelpHi.gs'), 'utf8'), ml = fs.readFileSync(path.join(root, 'src', 'HelpMl.gs'), 'utf8');
check(!/प्रोफ़ाइल पूरी करें/.test(hi) && !/പ്രൊഫൈൽ പൂർത്തിയാക്കുക/.test(ml) && !/सामग्री योजना/.test(hi) && !/മെറ്റീരിയൽ ആസൂത്രണ/.test(ml), '…and the Hindi and Malayalam say the same');

// 3b. Settings say only what this app does
const admin = fs.readFileSync(path.join(root, 'src', 'Admin.gs'), 'utf8');
const hidden = new RegExp(admin.match(/var SETTING_HIDDEN_ = \/(.*)\/;/)[1]);
check(hidden.test('pdf.show_bank'), 'Settings leave out pdf.show_bank: the bank is printed only on sales documents, which this app does not make');
check(!/overdue customers/.test(admin.match(/'reminders\.enabled':[^\n]*/)[0]), 'the morning reminders setting names only bills to pay (no customers here)');

// 4. app. captions the page names are in the dictionary in three languages
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dictionary.json'), 'utf8'));
const byKey = {}; dict.ui_text.slice(1).forEach(r => { byKey[r[0]] = r; });
const used = [...new Set([...page.matchAll(/\bT\(\s*'(app\.[a-z0-9_]+)'/g)].map(m => m[1]))];
const missing = used.filter(k => !byKey[k] || !byKey[k][2] || !byKey[k][3]);
check(used.length >= 30 && !missing.length, 'every app. caption the page names (' + used.length + ') is in the dictionary with Hindi and Malayalam', missing);

console.log(fails ? 'FAILED' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
