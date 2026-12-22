// 21 Dec 2026: a company that keeps typed text in capitals (setting text.capitals = all, ABTEC). Off by default: nothing changes. On: every save
// in capitals, names, addresses, notes and typed numbers; e-mails, links, placeholders, bar codes and settings' codes as typed; the lists
// the app looks up by name still found; old records brought in step by the hourly job, in parts, once; setupAll adds nothing twice.
// Finance app (parity 26, main 824243b): no stores (Seconds), no purchase tracks, no letter templates here: the default category the
// item save looks up by name and a choice setting stand in for them.
const { check, signInAs, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id, get = k => Store.find('cfg.settings', s => s.key === k && s.company_id === co)[0];

// ---------- the rule
const cases = [['ravi kumar', 'RAVI KUMAR'], ['pH below 6', 'PH BELOW 6'], ['write to Ravi@demo.in today', 'WRITE TO Ravi@demo.in TODAY'], ['see https://x.in/aB now', 'SEE https://x.in/aB NOW'],
  ['Dear {{candidate_name}}, hello', 'DEAR {{candidate_name}}, HELLO'], ['राम store', 'राम STORE'], ['രാമൻ', 'രാമൻ'], ['{"a":"b"}', '{"a":"b"}'], ['{see note', '{SEE NOTE'], ['', '']];
check('the rule: capitals, but e-mails, links, placeholders and JSON as typed', cases.every(c => dtCapAll_(c[0]) === c[1]), cases.map(c => dtCapAll_(c[0])));
check('exit interview answers are put in capitals, the questions kept', dtCapsAllVal_('hr.separation', 'exit_interview', '{"why":"better pay","recommend":"yes"}') === '{"why":"BETTER PAY","recommend":"yes"}');

// ---------- off by default
check('the setting is there and off (first)', get('text.capitals').value === 'first' && ok(api('me', {}, dt), 'me').caps === 'first');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const save = (o, w) => ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18, hsn_sac: '7318', rate: 10 }, o), dt), w).item;
const i1 = save({ name: 'steel bolt m8', code: 'blt-8', barcode: 'aBc123' }, 'item');
check('off: first letter only, the code as typed', Store.get('mdm.item', i1.id).name === 'Steel bolt m8' && Store.get('mdm.item', i1.id).code === 'blt-8');
const p1 = ok(api('parties.save', party({ name: 'ravi traders', phone: '9846012345', vendor: true, city: 'aluva', points: [{ channel: 'mobile', country_code: 'IN', value: '9846012345', label: 'office', is_primary: true }, { channel: 'email', value: 'ravi@Demo.in', label: 'office', is_primary: true }] }), dt), 'party').party;
check('nothing to convert while no company is on all', dtCapsAllJob_(Jobs.sysUser()) === 0);

// ---------- on, by the Settings page
const s0 = ok(api('settings.list', {}, dt), 'sl').settings.find(x => x.key === 'text.capitals');
check('Settings shows it with its two choices', s0 && s0.choices.join() === 'first,all' && s0.group === 'general', s0);
ok(api('settings.save', { key: 'text.capitals', version: s0.version, value: 'all' }, dt), 'on');
check('the page is told (me.caps = all)', ok(api('me', {}, dt), 'me').caps === 'all');
const i2 = save({ name: 'hex nut m10', code: 'nut-10', barcode: 'xYz789' }, 'item2'), r2 = Store.get('mdm.item', i2.id);
check('a new item: name and code in capitals, the bar code as typed', r2.name === 'HEX NUT M10' && r2.code === 'NUT-10' && r2.barcode === 'xYz789', [r2.name, r2.code, r2.barcode]);
const p2 = ok(api('parties.save', party({ name: 'kochi steels', phone: '9846099999', city: 'kochi', points: [{ channel: 'mobile', country_code: 'IN', value: '9846099999', label: 'office', is_primary: true }, { channel: 'email', value: 'info@kochi.in', label: 'office', is_primary: true }] }), dt), 'p2').party;
const a2 = Store.find('mdm.party_address', a => a.party_id === p2.id)[0], m2 = Store.find('mdm.party_contact_point', a => a.party_id === p2.id && a.channel === 'email')[0];
check('a new party: names and address in capitals, the e-mail and the labels the code compares as they were', Store.get('mdm.party', p2.id).legal_name === 'KOCHI STEELS' && a2.city === 'KOCHI' && a2.address_line1 === 'MG ROAD 12' && m2.value === 'info@kochi.in' && m2.label === 'office', [a2.city, m2.value, m2.label]);
const it2 = ok(api('items.save', { id: i2.id, version: r2.version, name: 'hex nut m10', base_uom: 'NOS', tax_code_id: g18, hsn_sac: '7318', rate: 12 }, dt), 'again');
check('sent back in small letters: no change of name in the edit log', !Store.find('wf.audit_log', a => a.record_id === i2.id && a.action === 'update').some(a => /"name"/.test(String(a.after))));
const q = get('pdf.footer'), t0 = get('pdf.terms_sales');
ok(api('settings.save', { key: 'pdf.footer', version: q.version, value: 'subject to kochi jurisdiction' }, dt), 'ft');
const lv = get('pdf.show_bank'); ok(api('settings.save', { key: 'pdf.show_bank', version: lv.version, value: 'no' }, dt), 'sb');
check('wording settings follow; codes and none do not', get('pdf.footer').value === 'SUBJECT TO KOCHI JURISDICTION' && t0.value === 'none' && get('pdf.show_bank').value === 'no' && dtCapsSetting_('home.grouping', 'flat', 'all') === 'flat', [get('pdf.footer').value, get('pdf.show_bank').value]);
check('the standard price list is still found by its name', Store.find('mdm.price_list_item', x => x.item_id === i2.id).length > 0);

// ---------- old records, in parts
const audit0 = JSON.stringify(Store.all('wf.audit_log').slice(0, 5)), roles0 = JSON.stringify(Store.all('mdm.role').map(r => r.name));
let runs = 0, n = 0; const props = PropertiesService.getScriptProperties();
do { dtCapsAllJob_(Jobs.sysUser(), runs ? 15 : 0.0001); runs++; } while (!props.getProperty('CAPS_ALL_DONE') && runs < 3000);
check('done in several short runs (' + runs + ')', runs > 1 && !!props.getProperty('CAPS_ALL_DONE'));
Store._memo = {}; const o1 = Store.get('mdm.item', i1.id), b1 = Store.get('mdm.party', p1.id), a1 = Store.find('mdm.party_address', a => a.party_id === p1.id)[0];
check('old item and party in capitals, the bar code and e-mail as they were', o1.name === 'STEEL BOLT M8' && o1.code === 'BLT-8' && o1.barcode === 'aBc123' && b1.name === 'RAVI TRADERS' && a1.city === 'ALUVA' && /ravi@demo.in/i.test(b1.primary_email) && b1.primary_email !== b1.primary_email.toUpperCase(), [o1.name, b1.name, a1.city, b1.primary_email]);
check('its version went up, so a form opened before is told to look again', Number(o1.version) > 1);
const low = []; Object.keys(Config.dd().tables).forEach(f => { const c = Object.keys(dtCapsAllCols_(f)); if (!c.length) return; let rows = []; try { rows = Store.all(f, true); } catch (e) {} rows.forEach(r => c.forEach(k => { if (typeof r[k] === 'string' && dtCapsAllVal_(f, k, r[k]) !== r[k]) low.push(f + '.' + k + ': ' + r[k]); })); });
check('no typed text is left in small letters', !low.length, low.slice(0, 5));
check('the edit log and role names are untouched', JSON.stringify(Store.all('wf.audit_log').slice(0, 5)) === audit0 && JSON.stringify(Store.all('mdm.role').map(r => r.name)) === roles0);
const gg = Store.find('mdm.item_category', c => c.company_id === co && /^general goods$/i.test(c.name))[0];
const i3 = save({ name: 'washer m8', item_category_id: '' }, 'item3');
check('the category the app looks up by name (General goods) is found in capitals', gg && gg.name === 'GENERAL GOODS' && Store.get('mdm.item', i3.id).item_category_id === gg.id, [gg && gg.name, Store.get('mdm.item', i3.id).item_category_id]);
check('the edit log says the old records were changed, once', Store.find('wf.audit_log', a => /^Old records put in capitals/.test(String(a.reason))).length === 1);
check('a verified party does not go back for verification for its capitals', dtCapsSame_('Ravi traders', b1.name, co));
check('run again: nothing to do', dtCapsAllJob_(Jobs.sysUser()) === 0);
check('the edit-log chain is whole', dtAuditChain_(Store.all('wf.audit_log', true)) !== null);

// ---------- setupAll after it: the lists it looks up by name are found, nothing is added twice
const cnt = () => ['mdm.ledger', 'mdm.ledger_group', 'mdm.tax_code', 'mdm.item_category', 'mdm.designation', 'mdm.business_category', 'mdm.role', 'cfg.settings', 'mdm.price_list', 'mdm.department'].map(t => t + ' ' + Store.all(t, true).length).join();
const c0 = cnt(), lg = setupAll(); Store._memo = {}; Store._known = {};
check('setupAll adds nothing twice', cnt() === c0, [c0, cnt(), lg]);
check('setupAll changes nothing', Array.isArray(lg) && !lg.length, lg);
done();
