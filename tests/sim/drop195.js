// Drop 19.5: leads from Excel through the lead screen's own save. Six rows from an exhibition list: two good, four refused (no phone or
// e-mail; a source not on the list; the same phone as row 3; a phone already on a lead). The good rows: one given to Asha with a call
// planned, one with an e-mail only.
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {};
const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); };
user('mgr', 'Ravi', 'ravi195@demo.in', ['SALES_MGR'], '693142'); user('exec', 'Asha', 'asha195@demo.in', ['SALES_EXEC'], '704152'); user('store', 'Kumar', 'kumar195@demo.in', ['STOREKEEPER'], '815263');
const asha = Store.find('mdm.user', u => u.display_name === 'Asha')[0].id;
ok(api('crm.leadSave', { name: 'Old Lead Traders', phone: '9847019599', source: 'phone' }, tok.mgr), 'old lead');
const later = new Date(dtDay_().getTime() + 7 * 864e5), dd = d => String(d.getDate()).padStart(2, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + d.getFullYear();
const rows = [
  { name: 'Sree Hardware', contact: 'Anil', phone: '9847019501', city: 'Thrissur', state: 'Kerala', source: 'Exhibition', interest: 'Steel racks', value: '1,50,000', priority: 'warm', follow_up: dd(later), looked_after_by: 'asha195@demo.in' },
  { name: 'Coastal Stores', email: 'buy@coastal.in', source: 'website' },
  { name: 'No Contact Ltd', source: 'exhibition' },
  { name: 'Odd Source Co', phone: '9847019503', source: 'magic' },
  { name: 'Sree Hardware again', phone: '98470 19501', source: 'exhibition' },
  { name: 'Known Again', phone: '9847019599', source: 'exhibition' }
];
const spec = ok(api('imports.spec', {}, tok.mgr), 'spec').kinds;
check('Leads is an import kind for the Sales manager, with How they came required', spec.leads && spec.leads.allowed && spec.leads.cols.find(c => c.key === 'source').required && spec.leads.cols.find(c => c.key === 'source').choices.indexOf('exhibition') >= 0);
check('…not for a storekeeper', !api('imports.spec', {}, tok.store).ok);
const ch = ok(api('imports.check', { kind: 'leads', rows, firstRow: 3 }, tok.mgr), 'check');
check('check: 2 good, rows 5–8 refused, nothing saved', ch.ok === 2 && ch.failed === 4 && ch.errors.map(e => e.row).join() === '5,6,7,8' && !Store.find('sales.lead', l => l.name === 'Sree Hardware').length, ch.errors);
const why = r => ch.errors.find(e => e.row === r).errors.map(e => e.message).join(' ');
check('…row 5: no phone or e-mail', /phone number or an e-mail/.test(why(5)), why(5));
check('…row 6: a source not on the list', /not one of the choices/.test(why(6)), why(6));
check('…row 7: the same phone as row 3', /row 3/.test(why(7)), why(7));
check('…row 8: already a lead (Old Lead Traders)', /Already here: Old Lead Traders/.test(why(8)), why(8));
const run = ok(api('imports.run', { kind: 'leads', rows, firstRow: 3, fileName: 'exhibition.xlsx' }, tok.mgr), 'run');
const L1 = Store.find('sales.lead', l => l.name === 'Sree Hardware')[0], L2 = Store.find('sales.lead', l => l.name === 'Coastal Stores')[0];
check('run: the two good rows are leads, stage new, the value read with commas', run.ok === 2 && L1 && L2 && L1.stage === 'new' && Number(L1.expected_value) === 150000 && L1.state_code === '32' && L1.source === 'exhibition' && L1.priority === 'warm', L1);
check('…Sree Hardware is Asha\'s, with a call planned for the follow-up day and Asha told', L1.owner_user_id === asha && Store.find('sales.crm_activity', a => a.lead_id === L1.id && a.kind === 'call' && a.status === 'planned' && a.assigned_to === asha && dtYmd_(a.due_on) === dtYmd_(later)).length === 1 && Store.find('wf.notification', n => n.recipient_id === asha && /New lead for you: Sree Hardware/.test(n.body)).length === 1);
check('…Coastal Stores (no one named) is the importer\'s', L2.owner_user_id === Store.find('mdm.user', u => u.display_name === 'Ravi')[0].id);
check('imported again: nothing doubled (both are now duplicates)', ok(api('imports.run', { kind: 'leads', rows: rows.slice(0, 2), firstRow: 3 }, tok.mgr), 'again').ok === 0 && Store.find('sales.lead', l => l.name === 'Sree Hardware').length === 1);
check('a sales executive does not import: leads come in through the Sales manager', !api('imports.check', { kind: 'leads', rows: [{ name: 'Mine Only', phone: '9847019511', source: 'phone' }], firstRow: 3 }, tok.exec).ok);
done();
