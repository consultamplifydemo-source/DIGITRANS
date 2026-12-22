// pstores parity of main df14e71 + aa81d0a (19 and 21 Dec 2026): a column of a module switched off keeps its old value on a save
// (Rules.check), and the edit log now leaves such columns out too, so nothing that was not written is logged. Found in the full system on
// ABTEC (HR off, an employee's gender); here on the item master: a lab column of QC and a shelf life of EXP.
// A computed column (purchase.stock_lot.expiry_warned_on, module EXP) is still written by the system, module on or off: left out, the
// nightly run forgot which batches it had warned about and sent the same expiry notice every night.
// Also (main step 68 ruling for the department apps): a module whose switch row is missing comes back on with setupAll (dtUpgrade_ step 2),
// and a second run changes nothing.
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 800)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Test powder', hsn_sac: '7318', rate: 10, lab_sample_qty: '50 g', shelf_life_days: 365 }, dt), 'item').item;
check('with QC and EXP on, the lab sample and shelf life are kept', Store.get('mdm.item', it.id).lab_sample_qty === '50 g' && Number(Store.get('mdm.item', it.id).shelf_life_days) === 365);

const sys = Jobs.sysUser();
const off = (mods) => Object.assign({}, sys, { modules: Object.assign({}, sys.modules, mods) });
const logOf = (id, n0) => Store.all('wf.audit_log').slice(n0).filter(r => r.record_id === id);
// QC off: a typed column of QC is neither written nor logged; a column of a module that is on is
let n0 = Store.all('wf.audit_log').length;
Tx.run('test', off({ QC: false, EXP: false }), tx => tx.update('mdm.item', it.id, { lab_sample_qty: '100 g', shelf_life_days: 30, reorder_level: 7 }));
let row = Store.get('mdm.item', it.id), logs = logOf(it.id, n0);
check('QC and EXP off: the lab sample and shelf life stay as they were', row.lab_sample_qty === '50 g' && Number(row.shelf_life_days) === 365, [row.lab_sample_qty, row.shelf_life_days]);
check('QC and EXP off: a column of a module that is on is written', Number(row.reorder_level) === 7);
check('QC and EXP off: the edit log names only what was written', logs.length === 1 && !/lab_sample_qty|shelf_life_days/.test(logs[0].after || '') && /reorder_level/.test(logs[0].after || ''), logs.map(r => r.after));
// a save that changes only switched-off columns is no change at all
n0 = Store.all('wf.audit_log').length; const v0 = Store.get('mdm.item', it.id).version;
Tx.run('test', off({ QC: false }), tx => tx.update('mdm.item', it.id, { lab_sample_qty: '200 g' }));
check('QC off: changing only the lab sample writes and logs nothing', Store.get('mdm.item', it.id).version === v0 && logOf(it.id, n0).length === 0);
// a computed column of EXP is written by the system with EXP off
const lot = Tx.run('lot', sys, tx => tx.insert('purchase.stock_lot', { item_id: it.id, lot_no: 'B1', status: 'available', expiry_date: '2027-01-31', received_on: '2026-12-01' })).id
  || Store.find('purchase.stock_lot', l => l.item_id === it.id)[0].id;
Tx.run('warn', off({ EXP: false }), tx => tx.update('purchase.stock_lot', lot, { expiry_warned_on: '2026-12-20', expiry_date: '2027-06-30' }));
const l2 = Store.get('purchase.stock_lot', lot);
check('EXP off: the expiry warning day (computed) is written, the typed expiry is not', !!l2.expiry_warned_on && String(l2.expiry_date).slice(0, 10) !== '2027-06-30', [l2.expiry_warned_on, l2.expiry_date]);

// a module switch row that is missing comes back on with setupAll, and a second run changes nothing
const sw = Store.find('cfg.module_switch', r => r.module_code === 'SER')[0];
const sh = Config.configSS().getSheetByName('module_switch'); sh.data.splice(sw._row - 1, 1);   // the simulator keeps a tab as rows
Store.forget('cfg.module_switch');
check('test set-up: the SER switch row is gone', !Store.find('cfg.module_switch', r => r.module_code === 'SER').length);
setupAll(); Store.forget('cfg.module_switch');
const back = Store.find('cfg.module_switch', r => r.module_code === 'SER');
check('setupAll puts a missing module switch back, on', back.length === 1 && back[0].is_on === true, back);
const n1 = Store.all('cfg.module_switch').length;
setupAll(); Store.forget('cfg.module_switch');
check('a second setupAll changes nothing', Store.all('cfg.module_switch').length === n1 && Store.find('cfg.module_switch', r => r.module_code === 'SER').length === 1);
done();
