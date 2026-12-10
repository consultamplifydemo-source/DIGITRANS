// A table of the full system that the Purchase & Stores app leaves out (DT_LEFT_OUT) has no rows here: reads give nothing, writes are refused.
const { check, done } = require('./lib.js');
const throws = (fn, rx) => { try { fn(); return false; } catch (e) { return rx.test(String(e && e.message || e)); } };
check('DT_LEFT_OUT lists sales.sales_order and hr.payslip', DT_LEFT_OUT.indexOf('sales.sales_order') >= 0 && DT_LEFT_OUT.indexOf('hr.payslip') >= 0);
check('Store.leftOut true for a left-out table, false for a kept one', Store.leftOut('sales.sales_order') === true && Store.leftOut('purchase.purchase_order') === false);
check('Store.all of a left-out table is []', Store.all('sales.sales_order').length === 0 && Array.isArray(Store.all('sales.sales_order', true)));
check('Store.get of a left-out table is null', Store.get('sales.invoice', 'x') === null);
check('Store.find and Store.tail of a left-out table are []', Store.find('sales.invoice', () => true).length === 0 && Store.tail('hr.payslip', 5).length === 0);
check('with Store.withArchive the same', Store.withArchive(() => Store.all('sales.sales_order').length === 0 && Store.get('sales.invoice', 'x') === null && Store.find('sales.invoice', () => true).length === 0));
check('Archive.find of a left-out table is []', Archive.find('sales.invoice', () => true).length === 0 && Archive.get('sales.invoice', 'x') === null);
check('with Store.withAside the same', typeof Store.withAside !== 'function' || Store.withAside(() => Store.all('sales.sales_order').length === 0 && Store.get('sales.invoice', 'x') === null));
check('a kept table still reads', Array.isArray(Store.all('purchase.purchase_order')) && Store.all('mdm.company').length >= 1);
check('inserting into hr.payslip throws left_out', throws(() => { const tx = Tx.run('t', Jobs.sysUser(), tx => { tx.insert('hr.payslip', { id: 'a' }); }); }, /left_out: hr\.payslip/));
check('updating a left-out table throws left_out', throws(() => { Tx.run('t', Jobs.sysUser(), tx => { tx.update('sales.invoice', { id: 'a' }, {}); }); }, /left_out: sales\.invoice/));
check('Store.apply of a left-out table throws left_out', throws(() => Store.apply('hr.payslip', [{ id: 'a' }], []), /left_out: hr\.payslip/));
check('Store.all of an unknown table still throws', throws(() => Store.all('nope.table'), /./));
done();
