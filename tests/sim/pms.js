// Purchase Management System: the dictionary is a strict subset of the full DigiTrans dictionary (dd-1.20), every name
// unchanged, so the full system can later be added back by adding tables and columns only. Tables left out read as empty
// and can never be written. A fresh install builds only the purchase tabs.
const { check, signInAs, done } = require('./lib.js');
const fs = require('fs'), path = require('path');
const full = JSON.parse(fs.readFileSync(path.join(__dirname, '../../tools/dictionary/source/dd-1.20.json'), 'utf8'));
const mine = DT_DICTIONARY.tabs;
const rows = (tabs, k) => { const [h, ...r] = tabs[k]; return r.map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
const key = (r, ...f) => f.map(x => r[x]).join('|');

// ---- strict subset, names unchanged
const fullT = new Set(rows(full, 'dd_table').map(r => key(r, 'schema', 'table')));
const myT = rows(mine, 'dd_table');
check('104 tables, every one a table of dd-1.20 under the same name', myT.length === 104 && myT.every(r => fullT.has(key(r, 'schema', 'table'))));
const fullTableRow = {}; rows(full, 'dd_table').forEach(r => { fullTableRow[key(r, 'schema', 'table')] = JSON.stringify(r); });
check('each table row is exactly as in dd-1.20 (file, owner, module, numbering, split)', myT.every(r => fullTableRow[key(r, 'schema', 'table')] === JSON.stringify(r)));
const fullC = {}; rows(full, 'dd_column').forEach(r => { fullC[key(r, 'schema', 'table', 'column')] = r; });
const myC = rows(mine, 'dd_column');
check('every column is a column of dd-1.20, with the same type, reference and choices', myC.every(c => { const f = fullC[key(c, 'schema', 'table', 'column')]; return f && f.type === c.type && f.ref === c.ref && f.choices === c.choices && f.required === c.required; }), myC.length);
check('the standard columns are on every table', myT.every(t => ['id', 'version', 'created_by', 'created_at', 'updated_by', 'updated_at', 'deleted_at', 'tx_id'].every(s => myC.some(c => c.schema === t.schema && c.table === t.table && c.column === s))));
check('every reference points to a table that is here', myC.every(c => { const p = String(c.ref || '').split('.'); return !c.ref || c.ref.charAt(0) === '@' || p.length < 2 || myT.some(t => t.schema === p[0] && t.table === p[1]); }));
const fullP = new Set(rows(full, 'permission').map(r => r.code));
check('every right is a right of dd-1.20, and none belongs to sales or HR', rows(mine, 'permission').every(p => fullP.has(p.code) && !/^(sales|hr)\./.test(p.code)));
const fullR = new Set(rows(full, 'role').map(r => r.code));
check('every role is a role of dd-1.20 (the 18 system roles kept)', rows(mine, 'role').every(r => fullR.has(r.code)) && rows(mine, 'role').filter(r => r.kind === 'system').length === 18);
check('no sales, HR or payroll table', !myT.some(t => t.schema === 'sales' || t.schema === 'hr'));
check('the left-out list is exactly the rest of dd-1.20', DT_DICTIONARY.leftOut.length === fullT.size - myT.length && DT_DICTIONARY.leftOut.every(t => fullT.has(t.replace('.', '|'))));

// ---- tables left out
check('reading a table left out gives no rows', Store.all('mdm.customer').length === 0 && Store.find('sales.sales_order', () => true).length === 0);
check('…also with archived rows included, and by id', Store.withArchive(() => Store.find('mdm.customer', () => true)).length === 0 && Store.findAny('sales.invoice', () => true, true).length === 0 && Store.get('mdm.customer', 'x') === null);
let threw = false; try { Store.all('mdm.no_such_table'); } catch (e) { threw = /Unknown table/.test(e.message); }
check('a table that is not in the full dictionary either is still an error (no silent typos)', threw);
const dt = signInAs('digitrans.admin', '246810', '730519');
threw = false; try { Tx.run('t', Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], ''), tx => tx.insert('mdm.customer', { party_id: 'x' })); } catch (e) { threw = true; }
check('writing to a table left out is refused', threw);
check('a sales or HR action is unknown', ['orders.list', 'invoices.list', 'receipts.list', 'employees.list', 'att.me', 'pay.mine', 'rec.home', 'exit.home'].every(a => (api(a, {}, dt).errors || [{}])[0].code === 'unknown'));

// ---- the fresh install
const files = Object.values(__G.files).map(f => f.name).sort();
check('setup made its own folders and files under DigiTrans › purchase, named pms_…', __G.folders && Object.values(__G.folders).some(f => f.name === 'purchase') && files.filter(n => /^pms_/.test(n)).length >= 8 && !files.some(n => /^demo_/.test(n)), files);
check('no sales, HR or payroll file or tab was made', !files.some(n => /_(sales|hr)(_|$)/.test(n)));
check('all ten purchase modules are on', Store.all('cfg.module_switch').length === 10 && Store.all('cfg.module_switch').every(s => dtBool_(s.is_on)));
check('no sales or HR settings were seeded', !Store.all('cfg.settings').some(s => /^(sales|receipts|cheque|returns|att|leave|pay|rec|exit|hr)\./.test(s.key)));
check('no sales number series', !Store.all('mdm.number_series').some(n => ['sales_order', 'delivery', 'sales_invoice', 'receipt', 'credit_note', 'refund_voucher'].includes(n.document_type)));
const t = api('me', {}, dt).data.tiles.map(x => x.a);
check('the DigiTrans account sees only purchase, stores, accounts, quality, masters and admin tiles', t.includes('buy') && !t.some(a => ['order', 'deliver', 'bill', 'collect', 'employees', 'payroll', 'my_pay', 'recruitment'].includes(a)), t);
done();
