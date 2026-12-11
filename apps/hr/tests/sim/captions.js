// Drop 19.75. Every caption the page names must be in the dictionary with Hindi and Malayalam text,
// and a key must mean one thing: the same key with two different English fallbacks is refused
// (give the second meaning a key of its own). Run: node tests/sim/captions.js [--report]
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dictionary.json'), 'utf8'));
const page = fs.readFileSync(path.join(root, 'src', 'Index.html'), 'utf8');

const rows = dict.ui_text.slice(1);
const byKey = {};
const dup = [];
rows.forEach(r => { if (byKey[r[0]]) dup.push(r[0]); byKey[r[0]] = r; });

const fb = {};
const re = /\bT\(\s*'([a-zA-Z0-9_.]+)'\s*(?:,\s*'((?:[^'\\]|\\.)*)')?/g;
let m;
while ((m = re.exec(page))) {
  const k = m[1];
  if (k.indexOf('.') < 0 || /[._]$/.test(k)) continue; // a prefix joined with a code at run time
  (fb[k] = fb[k] || new Set());
  if (m[2] != null) fb[k].add(m[2].replace(/\\'/g, "'"));
}
const reOpt = /\bopt\(\s*'([a-z0-9_]+)'\s*\)/g;
while ((m = reOpt.exec(page))) fb['opt.' + m[1]] = fb['opt.' + m[1]] || new Set();
// Sales app: helpers that put a group in front of a key (bgT('end') is T('bg.end')); a group the app dropped left the agreement
// screens in English in Hindi and Malayalam, found by porting ui153
const helpers = {};
const reH = /function ([a-zA-Z0-9_]+)\(k, \w+\) \{ return T\('([a-z0-9]+)\.' \+ k/g;
while ((m = reH.exec(page))) helpers[m[1]] = m[2];
Object.keys(helpers).forEach(h => {
  const rh = new RegExp('\\b' + h + "\\(\\s*'([a-z0-9_]+)'\\s*(?:,\\s*'((?:[^'\\\\]|\\\\.)*)')?", 'g');
  while ((m = rh.exec(page))) { if (/_$/.test(m[1])) continue; const k = helpers[h] + '.' + m[1]; (fb[k] = fb[k] || new Set()); if (m[2] != null) fb[k].add(m[2].replace(/\\'/g, "'")); }
});

// The dictionary's text wins over a page's fallback, so a fallback that says something else
// never shows. Variants reviewed as saying the same thing are listed here.
const SAME = {
  'action.count_in': [], 'field.advance': ['Advance'], 'field.bank_account': ['Bank account'],
  'field.batch': ['Batch number'], 'field.challan': ['Challan'], 'field.documents': ['Document'],
  'field.evidence': ['Proof'], 'field.expected': ['Expected on'], 'field.from_store': ['Store'],
  'field.gstin': ['GST number (blank if not registered)'], 'field.joining': ['Joining'],
  'field.method': [], 'field.mode': [], 'field.net_payable': ['Payable'], 'field.outcome': ['Outcome'],
  'field.parameter': ['Check'], 'field.payment_term': ['Payment term'], 'field.pf_member': ['Member of the provident fund'],
  'field.phone': ['Mobile'], 'field.qty': ['Qty'], 'field.raised_by': ['Asked by'], 'field.reason': ['Reason'],
  'field.recent': [], 'field.reference': ['Reference'], 'field.reorder_level': ['Reorder when stock falls to'],
  'field.reports_to': ['Usually reports to'], 'field.tax': ['GST'], 'field.taxable': ['Taxable'],
  'field.vehicle': ['Vehicle'], 'msg.link_hint': ['Send this to the candidate yourself. It works until'],
  'msg.required': ['Required'], 'opt.required': ['Must be filled before the step finishes', 'Must be filled'],
  'page.checks': ['Check'], 'action.work_out': ['Work it out'], 'field.paid_back': ['Paid back'], 'field.recent_decisions': ['Decided recently'], 'tr.same_sign_in': [''], 'tr.taken_over': ['Taken over'],
  // Finance app: the short fallback says the same as the dictionary's fuller text (the provision is the fall in value; TDS interest is for late deposit; the toast asks to tick the parts)
  'fa.cap_note': ['Tick what this asset is made of'], 'inv.provision': ['Provision'], 'tdr.interest': ['Interest']
};
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const missing = [], untranslated = [], twoMeanings = [];
Object.keys(fb).sort().forEach(k => {
  const r = byKey[k];
  if (!r) missing.push(k + (fb[k].size ? ' | ' + [...fb[k]][0] : ''));
  else if (!String(r[2] || '').trim() || !String(r[3] || '').trim()) untranslated.push(k);
  const vs = [...fb[k]].filter(v => v !== '');
  if (r && vs.length > 1) vs.forEach(v => {
    if (norm(v) !== norm(r[1]) && !(SAME[k] || []).includes(v)) twoMeanings.push(k + ': shows "' + r[1] + '" where the page means "' + v + '"');
  });
});

let fails = 0;
function check(ok, label, list) {
  console.log((ok ? 'ok   ' : 'FAIL ') + label + (ok ? '' : ' (' + list.length + ')'));
  if (!ok) { fails++; list.slice(0, process.argv.includes('--report') ? 1e9 : 25).forEach(x => console.log('       ' + x)); }
}
check(!dup.length, 'no caption key twice in the dictionary', dup);
check(!missing.length, 'every caption the page names is in the dictionary', missing);
check(!untranslated.length, 'every caption has Hindi and Malayalam text', untranslated);
check(!twoMeanings.length, 'every caption shows what the page means', twoMeanings);
console.log(Object.keys(fb).length + ' caption keys on the page');
process.exit(fails ? 1 : 0);
