// Drop 19.58: lists for Excel. 205 parties (more than the 200 the list shows), items and stock: the lists send every row when asked
// for all; the screen's Download for Excel saves a CSV with a heading row and every row, Malayalam headings kept (byte-order mark),
// a name starting with = written as text.
const { check, signInAs, party, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Kumar', login: 'kumar1958@demo.in', roles: ['STORE_MGR'] }, dt), 'u'), st = signInAs('kumar1958@demo.in', u.tempPin, '815958');
  const co = Store.all('mdm.company')[0].id, rows = [];
  for (let i = 0; i < 205; i++) rows.push({ id: Utilities.getUuid(), company_id: co, name: 'Party ' + String(i).padStart(3, '0'), party_type: 'proprietorship', status: 'active', primary_phone: '98470' + String(10000 + i) });
  rows[0].name = '=Formula Traders';
  Tx._raw('mdm.party', rows); Store.forget('mdm.party');
  check('the party list shows 200, all 205 when asked', ok(api('parties.list', {}, dt), 'p').length === 200 && ok(api('parties.list', { all: true }, dt), 'pa').length === 205);
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
  ok(api('items.opening', { id: rope.id, qty: 40, unit_cost: 25 }, st), 'o');
  const k = await uikit('1958');
  ok(api('user.language', { lang: 'ml' }, st), 'ml');
  await k.signIn('kumar1958@demo.in', '815958');
  // Sales app: the page has no stockCsv, partiesCsv, itemsCsv (no screen calls them; the page cut left them out): the Download menu's
  // CSV entry, exportGo(<list>, 'csv'), is what a person taps, so it is used here.
  const grab = async (page, btn) => { await k.go(page, 1500); const [dl] = await Promise.all([k.p.waitForEvent('download'), k.p.evaluate(f => exportGo(f, 'csv'), btn)]); const pth = await dl.path(); return { name: dl.suggestedFilename(), text: require('fs').readFileSync(pth, 'utf8') }; };
  let f = await grab('stock', 'stock');
  const lines = f.text.replace(/^﻿/, '').split('\r\n');
  check('Stock for Excel: a CSV named stock-<date>, Malayalam headings after the byte-order mark, Rope 40 on hand (value left blank for whoever the list shows none)', /^stock-\d{4}-\d\d-\d\d\.csv$/.test(f.name) && f.text.charCodeAt(0) === 0xFEFF && lines[0].includes('കൈവശമുള്ളത്') && lines[1].includes('Rope') && lines[1].includes(',40,') && lines[1].endsWith(',NOS,'), [f.name, lines.slice(0, 2)]);
  f = await grab('parties', 'parties');
  const pl = f.text.replace(/^﻿/, '').split('\r\n');
  check('Parties for Excel: a heading and all 205 rows; =Formula Traders written as text', pl.length === 206 && pl.some(l => l.startsWith('"\'=Formula Traders"')), [pl.length, pl.find(l => l.includes('Formula'))]);
  f = await grab('items', 'items');
  check('Items for Excel: Rope with GST 18 and rate 100', f.text.split('\r\n').some(l => l.includes('Rope') && l.includes(',18,') && l.includes(',100,')), f.text.slice(0, 300));
  check('fits a phone', await k.fits()); await k.shot('1-items');
  done(); process.exit(process.exitCode || 0);
})();
