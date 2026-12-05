const d = require('./data.js')();
const q = Store.all('purchase.quick_purchase'); console.log(q.map(r => [r.qp_no, r.kind, r.status, r.approver_user_id && Store.get('mdm.user', r.approver_user_id).display_name].join(' ')).join('\n'));
