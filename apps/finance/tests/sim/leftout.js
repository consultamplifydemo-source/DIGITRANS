// A table of the full system that the Finance app leaves out (DT_LEFT_OUT) has no rows here: reads give nothing, writes are refused.
const { check, done } = require('./lib.js');
const throws = (fn, rx) => { try { fn(); return false; } catch (e) { return rx.test(String(e && e.message || e)); } };
check('DT_LEFT_OUT lists purchase.purchase_order and hr.payslip', DT_LEFT_OUT.indexOf('purchase.purchase_order') >= 0 && DT_LEFT_OUT.indexOf('hr.payslip') >= 0);
check('Store.leftOut true for a left-out table, false for a kept one', Store.leftOut('purchase.purchase_order') === true && Store.leftOut('fin.journal_entry') === false);
check('Store.all of a left-out table is []', Store.all('purchase.purchase_order').length === 0 && Array.isArray(Store.all('purchase.purchase_order', true)));
check('Store.get of a left-out table is null', Store.get('purchase.supplier_bill', 'x') === null);
check('Store.find and Store.tail of a left-out table are []', Store.find('purchase.supplier_bill', () => true).length === 0 && Store.tail('hr.payslip', 5).length === 0);
check('with Store.withArchive the same', Store.withArchive(() => Store.all('purchase.purchase_order').length === 0 && Store.get('purchase.supplier_bill', 'x') === null && Store.find('purchase.supplier_bill', () => true).length === 0));
check('Archive.find of a left-out table is []', Archive.find('purchase.supplier_bill', () => true).length === 0 && Archive.get('purchase.supplier_bill', 'x') === null);
check('with Store.withAside the same', typeof Store.withAside !== 'function' || Store.withAside(() => Store.all('purchase.purchase_order').length === 0 && Store.get('purchase.supplier_bill', 'x') === null));
check('a kept table still reads', Array.isArray(Store.all('fin.journal_entry')) && Store.all('mdm.company').length >= 1);
check('inserting into hr.payslip throws left_out', throws(() => { const tx = Tx.run('t', Jobs.sysUser(), tx => { tx.insert('hr.payslip', { id: 'a' }); }); }, /left_out: hr\.payslip/));
check('updating a left-out table throws left_out', throws(() => { Tx.run('t', Jobs.sysUser(), tx => { tx.update('purchase.supplier_bill', { id: 'a' }, {}); }); }, /left_out: purchase\.supplier_bill/));
check('Store.apply of a left-out table throws left_out', throws(() => Store.apply('hr.payslip', [{ id: 'a' }], []), /left_out: hr\.payslip/));
check('Store.all of an unknown table still throws', throws(() => Store.all('nope.table'), /./));
done();
