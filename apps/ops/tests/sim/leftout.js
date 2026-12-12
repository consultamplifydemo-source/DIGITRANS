// A table of the full system that the Operations app leaves out (DT_LEFT_OUT) has no rows here: reads give nothing, writes are refused.
const { check, done } = require('./lib.js');
const throws = (fn, rx) => { try { fn(); return false; } catch (e) { return rx.test(String(e && e.message || e)); } };
check('DT_LEFT_OUT lists purchase.purchase_order and hr.payslip', DT_LEFT_OUT.indexOf('purchase.purchase_order') >= 0 && DT_LEFT_OUT.indexOf('hr.payslip') >= 0);
check('Store.leftOut true for a left-out table, false for a kept one', Store.leftOut('purchase.purchase_order') === true && Store.leftOut('hr.payslip') === true && Store.leftOut('sales.invoice') === false);
check('Store.all of a left-out table is []', Store.all('purchase.purchase_order').length === 0 && Array.isArray(Store.all('purchase.purchase_order', true)) && Store.all('hr.payslip').length === 0);
check('Store.get of a left-out table is null', Store.get('purchase.supplier_bill', 'x') === null && Store.get('hr.payslip', 'x') === null);
check('Store.find and Store.tail of a left-out table are []', Store.find('purchase.supplier_bill', () => true).length === 0 && Store.tail('hr.payslip', 5).length === 0 && Store.find('hr.payslip', () => true).length === 0);
check('with Store.withArchive the same', Store.withArchive(() => Store.all('purchase.purchase_order').length === 0 && Store.all('hr.payslip').length === 0 && Store.get('purchase.supplier_bill', 'x') === null && Store.find('purchase.supplier_bill', () => true).length === 0 && Store.find('hr.payslip', () => true).length === 0));
check('Archive.find of a left-out table is []', Archive.find('purchase.supplier_bill', () => true).length === 0 && Archive.get('purchase.supplier_bill', 'x') === null && Archive.find('hr.payslip', () => true).length === 0);
check('with Store.withAside the same', typeof Store.withAside !== 'function' || Store.withAside(() => Store.all('purchase.purchase_order').length === 0 && Store.get('purchase.supplier_bill', 'x') === null && Store.all('hr.payslip').length === 0));
check('a kept table still reads, also with Store.withArchive', Array.isArray(Store.all('sales.invoice')) && Store.all('mdm.company').length >= 1 && Store.withArchive(() => Array.isArray(Store.all('sales.invoice')) && Store.all('mdm.company').length >= 1));
check('inserting into purchase.purchase_request throws left_out', throws(() => { Tx.run('t', Jobs.sysUser(), tx => { tx.insert('purchase.purchase_request', { id: 'a' }); }); }, /left_out: purchase\.purchase_request/));
check('updating a left-out table throws left_out', throws(() => { Tx.run('t', Jobs.sysUser(), tx => { tx.update('purchase.supplier_bill', { id: 'a' }, {}); }); }, /left_out: purchase\.supplier_bill/));
check('Store.apply of a left-out table throws left_out', throws(() => Store.apply('hr.payslip', [{ id: 'a' }], []), /left_out: hr\.payslip/));
check('Store.all of an unknown table still throws', throws(() => Store.all('nope.table'), /./));
done();
