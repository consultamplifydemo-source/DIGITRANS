const d=require('./data.js')(); console.log(Object.keys(Store.all('purchase.purchase_request')[0]).join(' ')); console.log(Object.keys(Store.all('purchase.goods_receipt')[0]).join(' '));
