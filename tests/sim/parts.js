// Drop 22 task 1: the parts map. Every table a right names is in CORE or in a part; the split tables sit where the design says.
const { check, done } = require('./lib.js');
const dict = require('./dictionary.json');
const has = (full, p) => dtPartsOfTable_(full).indexOf(p) >= 0;
const eq = (full, want) => { const g = dtPartsOfTable_(full).slice().sort().join(','); return g === want.slice().sort().join(','); };
const coreOk = { 'mdm.group': 1, 'cfg.import': 1 };   // rights named after a feature, not a table, that belong to no part
const noPartMod = { RND: 1 };   // Drop 26: R&D belongs to no part on purpose (on once DigiTrans switches it on, whatever the product)
const names = new Set(dict.permission.slice(1).map(r => r[0].split('.').slice(0, 2).join('.')));
const lost = [...names].filter(f => !coreOk[f] && CORE_TABLES_.indexOf(f) < 0 && !dtPartsOfTable_(f).length && (Config.has(f) ? Config.table(f).module !== 'CORE' && Config.table(f).module !== 'C12' && !noPartMod[Config.table(f).module] : true));
check('every table a right names is CORE or in a part (' + lost.join(' ') + ')', lost.length === 0);
['purchase.purchase_order', 'purchase.purchase_request', 'purchase.rfq', 'purchase.vendor_contract', 'mdm.vendor'].forEach(t => check(t + ' in desk', has(t, 'desk')));
['purchase.goods_receipt', 'purchase.gate_entry', 'purchase.lab_sample'].forEach(t => check(t + ' in receiving', has(t, 'receiving')));
['purchase.supplier_bill', 'fin.payment', 'purchase.debit_note'].forEach(t => check(t + ' in bills', has(t, 'bills')));
check('sales.invoice in sales and accounts', eq('sales.invoice', ['sales', 'accounts']));
check('fin.receipt in sales and accounts', eq('fin.receipt', ['sales', 'accounts']));
check('purchase.stock_balance in onhand and stores', eq('purchase.stock_balance', ['onhand', 'stores']));
check('sales.delivery in sales and stores', eq('sales.delivery', ['sales', 'stores']));
check('fin.journal_entry, fin.voucher in accounts', has('fin.journal_entry', 'accounts') && has('fin.voucher', 'accounts'));
check('hr.payroll_run in people', has('hr.payroll_run', 'people'));
['mdm.party', 'mdm.item', 'wf.approval_request', 'cfg.settings'].forEach(t => check(t + ' is CORE', dtPartsOfTable_(t).length === 0));
const codes = PARTS_.map(p => p.code);
check('part codes in order', codes.join(',') === 'desk,receiving,bills,stores,onhand,sales,accounts,people,work,ops', codes);
check('every product part exists', Object.keys(PRODUCTS_).every(k => PRODUCTS_[k].every(c => codes.indexOf(c) >= 0)));
check('PRODUCTS_.full holds every part', PRODUCTS_.full.length === codes.length && codes.every(c => PRODUCTS_.full.indexOf(c) >= 0));
check('products desk/sales/accounts', PRODUCTS_.desk.join() === 'desk,receiving,onhand' && PRODUCTS_.sales.join() === 'sales,onhand' && PRODUCTS_.accounts.join() === 'accounts');
check('hidden when every part off', dtTableHidden_({ desk: false, sales: true, accounts: true }, 'sales.invoice') === true);
check('visible when accounts on', dtTableHidden_({ sales: true }, 'sales.invoice') === false);
check('CORE never hidden', dtTableHidden_({ desk: true, sales: true, accounts: true }, 'mdm.party') === false);
check('no parts off by default', Object.keys(dtPartsOff_(Store.all('mdm.company')[0].id)).length === 0);
const all = PRODUCTS_.full;
const offBut = keep => { const o = {}; all.forEach(c => { if (keep.indexOf(c) < 0) o[c] = true; }); return o; };
check('registers visible in Purchase desk', dtTableHidden_(offBut(['desk']), 'purchase.registers') === false);
check('registers hidden in Sales product', dtTableHidden_(offBut(['sales', 'onhand']), 'purchase.registers') === true);
['mdm.customer', 'mdm.credit_group', 'mdm.vendor'].forEach(t => check(t + ' visible with only accounts on', dtTableHidden_(offBut(['accounts']), t) === false));
check('mdm.customer and mdm.credit_group stay in sales', has('mdm.customer', 'sales') && has('mdm.credit_group', 'sales'));
check('mdm.vendor stays in desk', has('mdm.vendor', 'desk'));
check('mdm.vendor hidden with only sales and onhand on', dtTableHidden_(offBut(['sales', 'onhand']), 'mdm.vendor') === true);
done();
