const d = require('./data.js')();
console.log('requests', Store.all('purchase.purchase_request').map(r=>r.request_no+':'+r.status).join(', '));
console.log('pos', Store.all('purchase.purchase_order').map(r=>r.po_no+':'+r.status).join(', '));
console.log('grn', Store.all('purchase.goods_receipt').map(r=>r.grn_no+':'+r.status).join(', '));
console.log('bills', Store.all('purchase.supplier_bill').map(r=>r.bill_no+':'+r.status).join(', '));
console.log('gate', Store.all('purchase.gate_entry').map(r=>(r.gate_no||'')+':'+r.status).join(', '));
console.log('lab', Store.all('purchase.lab_sample').map(r=>r.status).join(', '));
