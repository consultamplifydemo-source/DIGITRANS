// A table of the full system that the HR app leaves out (DT_LEFT_OUT) has no rows here: reads give nothing, writes are refused.
const { check, done } = require('./lib.js');
const throws = (fn, rx) => { try { fn(); return false; } catch (e) { return rx.test(String(e && e.message || e)); } };
check('DT_LEFT_OUT lists purchase.purchase_order and sales.invoice', DT_LEFT_OUT.indexOf('purchase.purchase_order') >= 0 && DT_LEFT_OUT.indexOf('sales.invoice') >= 0);
check('Store.leftOut true for a left-out table, false for a kept one', Store.leftOut('purchase.purchase_order') === true && Store.leftOut('mdm.employee') === false);
check('Store.all of a left-out table is []', Store.all('purchase.purchase_order').length === 0 && Array.isArray(Store.all('purchase.purchase_order', true)));
check('Store.get of a left-out table is null', Store.get('purchase.supplier_bill', 'x') === null);
check('Store.find and Store.tail of a left-out table are []', Store.find('purchase.supplier_bill', () => true).length === 0 && Store.tail('sales.invoice', 5).length === 0);
check('with Store.withArchive the same', Store.withArchive(() => Store.all('purchase.purchase_order').length === 0 && Store.get('purchase.supplier_bill', 'x') === null && Store.find('purchase.supplier_bill', () => true).length === 0));
check('Archive.find of a left-out table is []', Archive.find('purchase.supplier_bill', () => true).length === 0 && Archive.get('purchase.supplier_bill', 'x') === null);
check('with Store.withAside the same', typeof Store.withAside !== 'function' || Store.withAside(() => Store.all('purchase.purchase_order').length === 0 && Store.get('purchase.supplier_bill', 'x') === null));
check('a stock table and sales.invoice read empty, also with Store.withArchive', Store.all('purchase.stock_ledger').length === 0 && Store.all('sales.invoice').length === 0 && Store.withArchive(() => Store.all('purchase.stock_ledger').length === 0 && Store.all('sales.invoice').length === 0 && Store.find('sales.invoice', () => true).length === 0));
check('a kept table still reads', Array.isArray(Store.all('mdm.employee')) && Store.all('mdm.company').length >= 1);
check('inserting into sales.invoice (left out) throws left_out', throws(() => { const tx = Tx.run('t', Jobs.sysUser(), tx => { tx.insert('sales.invoice', { id: 'a' }); }); }, /left_out: sales\.invoice/));
check('updating a left-out table throws left_out', throws(() => { Tx.run('t', Jobs.sysUser(), tx => { tx.update('purchase.supplier_bill', { id: 'a' }, {}); }); }, /left_out: purchase\.supplier_bill/));
check('Store.apply of a left-out table throws left_out', throws(() => Store.apply('sales.invoice', [{ id: 'a' }], []), /left_out: sales\.invoice/));
check('Store.all of an unknown table still throws', throws(() => Store.all('nope.table'), /./));
done();
