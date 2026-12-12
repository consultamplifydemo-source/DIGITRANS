// Lang 9 (ported from the Purchase & Stores app's pass 9, Dec 2026): captions, languages and the phone layout.
// node tests/sim/lang9.js runs the parts, each in a process of its own (the part is passed as LANG9_PART: the simulator reads argv).
//  page    (static): the labels, messages and attributes the app's pass 9 moved to captions are no longer written into Index.html in
//          English (Company page, module groups and Needs, Access, Users and one-time PINs, checklist Min and Max, logo and picture
//          messages, item code auto, waiting for Accounts to verify, the job-work e-way bill, group companies' CIN / LLPIN);
//          rows holding Print wrap on a phone, a document number in the header breaks at / and -, the screen icon gives its room on a
//          phone, a button in a wrapping row keeps its longest word inside its border, the reports Find row wraps;
//          every app. caption the page names is in the dictionary with Hindi and Malayalam.
//  server  (static): no server message puts a status code in as it is stored (on_hold, part_received): it goes through dtWordOf_.
//  words   (simulator): dtWordOf_ gives the screens' words from the dictionary's captions, small first letter.
'use strict';
const fs = require('fs'), path = require('path');
const PARTS = ['page', 'server', 'words'];
const part = process.env.LANG9_PART;
if (!part) {
  const { spawnSync } = require('child_process'); let bad = 0;
  PARTS.forEach(k => {
    const r = spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { LANG9_PART: k }), encoding: 'utf8', maxBuffer: 1 << 28 });
    String(r.stdout || '').split('\n').filter(l => /^(PASS|FAIL) l9 /.test(l)).forEach(l => console.log(l));
    if (r.status !== 0) { bad++; console.log('FAIL part ' + k + ' (exit ' + r.status + ')' + (r.stderr ? '  ' + String(r.stderr).slice(-600) : '')); }
  });
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED');
  process.exit(bad ? 1 : 0);
}
const root = path.join(__dirname, '..', '..');
let fails = 0;
const check = (ok, name, extra) => { console.log((ok ? 'PASS' : 'FAIL') + ' l9 ' + part + ' ' + name + (ok || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 900))); if (!ok) fails++; };

if (part === 'page') {
  const page = fs.readFileSync(path.join(root, 'src', 'Index.html'), 'utf8');
  // 1. English the app's pass 9 moved to captions: none of it is written into the page any more
  const GONE = [
    "<span class=\"muted\">This screen arrives in the next code drop.</span>",
    "<span class=\"muted\">Needs ' + esc",
    "confirm('These stay read-only until",
    'aria-label="Reset PIN"',
    "'<b>Roles</b>",
    "alert('One-time PIN for '",
    "confirm('Give this user a new one-time PIN?')",
    "alert('New one-time PIN: '",
    "fld('bk_ifsc', 'IFSC'", "fld('bk_upi', 'UPI'",
    "inp('legal_name', 'Legal name')", "inp('trade_name', 'Name on bills')",
    "inp('registration_no', 'CIN", "inp('district', 'District')",
    "inp('default_session_timeout_minutes', 'Sign out",
    "' text on the main colour, contrast '", "(hard to read; pick a darker or lighter colour)",
    "toast('No strong colours found in the logo'", "toast('Use a PNG or JPG picture'",
    "confirm('Create a separate new party anyway?')",
    'aria-label="Kind"', 'placeholder="auto"', "' features</summary>",
    'title="You can only give what you can do yourself"',
    '<span>Waiting for Accounts to verify (GST, PAN)</span>',
    "inp('min', 'Min'", "inp('max', 'Max'", '<label>Min<input', '<label>Max<input',
    '<label>e-way bill<input', "fld('ge_cin', 'CIN / LLPIN'"
  ];
  const left = GONE.filter(s => page.indexOf(s) >= 0);
  check(!left.length, 'no English the app moved to captions is written into the page (' + GONE.length + ' places)', left);
  check(/\['platform', T\('app\.mod_platform'/.test(page) && /T\('app\.mod_system'/.test(page) && /T\('app\.mod_profile'/.test(page), 'the module groups on Modules are captions');

  // 2. phone width
  const tight = page.split('\n').map((l, i) => { const j = l.indexOf('window.print()'), k = l.lastIndexOf('<div class="row', j); return j > 0 && k >= 0 && j - k < 400 && !/^<div class="row[^"]*\bwrap\b/.test(l.slice(k)) ? i + 1 : 0; }).filter(Boolean);
  check(!tight.length, 'every row with Print wraps on a phone', tight);
  check(/'<h1>' \+ esc\(title\)\.replace\(\/\(\[\\\/-\]\)/.test(page) && /@media \(max-width:480px\)\{header\.bar>\.ms\{display:none\}\}/.test(page), 'a title breaks at / and -, and on a phone the screen icon gives its room to the title');
  check(/\.row\.wrap>\.btn\.grow\{[^}]*min-width:min-content/.test(page), 'a button in a wrapping row keeps its longest word inside its border');
  check(/<div class="row wrap"><button class="btn grow" onclick="regApply\(\)">/.test(page), 'the reports Find row wraps');

  // 3. app. captions the page names are in the dictionary in three languages
  const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dictionary.json'), 'utf8'));
  const byKey = {}; dict.ui_text.slice(1).forEach(r => { byKey[r[0]] = r; });
  const used = [...new Set([...page.matchAll(/\bT\(\s*'(app\.[a-z0-9_]+)'/g)].map(m => m[1]))];
  const missing = used.filter(k => !byKey[k] || !byKey[k][2] || !byKey[k][3]);
  check(used.length >= 28 && !missing.length, 'every app. caption the page names (' + used.length + ') is in the dictionary with Hindi and Malayalam', missing);
}

if (part === 'server') {
  const raw = [];
  fs.readdirSync(path.join(root, 'src')).filter(f => f.endsWith('.gs')).forEach(f => {
    fs.readFileSync(path.join(root, 'src', f), 'utf8').split('\n').forEach((l, i) => {
      if (/DtError/.test(l) && /' \+ [a-zA-Z]+\.(status|to)(?:\.replace\((?:'_'|\/_\/g), ' '\))?(?![\w(])/.test(l)) raw.push(f + ':' + (i + 1));
    });
  });
  check(!raw.length, 'no server message puts a status code in as it is stored', raw);
  const saved = global.Store;
  global.Store = { all: () => [{ key: 'status.on_hold', en: 'On hold' }, { key: 'opt.part_received', en: 'Part received' }, { key: 'opt.draft', en: 'Draft' }, { key: 'status.gst_ok', en: 'GST checked' }] };
  const src = fs.readFileSync(path.join(root, 'src', 'Util.gs'), 'utf8').match(/function dtWordOf_[\s\S]*?\n\}\r?\n/);
  const word = src ? eval('(' + src[0] + ')') : () => null;
  check(word('on_hold') === 'on hold' && word('part_received') === 'part received' && word('in_review') === 'in review' && word('draft') === 'draft' && word('gst_ok') === 'GST checked' && word('') === '',
    'dtWordOf_ gives the screen\'s words with a small first letter (an acronym kept)', [word('on_hold'), word('part_received'), word('in_review'), word('gst_ok')]);
  global.Store = saved;
}

if (part === 'words') {
  require('./lib.js');
  const w = c => dtWordOf_(c);
  check(w('part_received') === 'part received' && w('on_hold') === 'on hold' && w('awaiting_approval').indexOf('_') < 0 && w('no_such_code') === 'no such code',
    'dtWordOf_ reads the dictionary\'s captions', [w('part_received'), w('on_hold'), w('awaiting_approval'), w('no_such_code')]);
  const t = (k) => (Store.all('cfg.ui_text').find(x => x.key === k) || {}).en;
  check(/^[A-Z]/.test(t('status.part_received') || t('opt.part_received') || 'X'), 'the caption it lowers starts with a capital in the dictionary');
}

console.log(fails ? 'FAILED' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
