const { chromium } = require('playwright'); const path=require('path');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:844}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.join(__dirname,'..','purchase-manual.html')); await p.evaluate(async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager'); await new Promise(r=>setTimeout(r,2000));});
await (await p.$('#fig-req-phone')).screenshot({path:path.join(__dirname,'check-m1.png')});
await (await p.$('#fig-po-view')).screenshot({path:path.join(__dirname,'check-m2.png')});
console.log('sw', await p.evaluate(()=>document.documentElement.scrollWidth), 'lbtitle');
await p.click('#fig-po-view .shotimg'); await p.waitForTimeout(300); console.log(await p.textContent('#lbTitle')); console.log(errs); await b.close(); })();
