const path=require('path'); process.env.SHOTS=path.join(__dirname,'tmp'); require('fs').mkdirSync(process.env.SHOTS,{recursive:true});
const d = require('./data.js')();
const uikit = require('../../../tests/sim/uikit.js');
(async () => {
  const k = await uikit('man', { width: 1366, height: 900 });
  k.p.on('dialog', x => x.dismiss());
  const list = [['pexec','home'],['prod','requests'],['store','issue'],['pexec','buy'],['pexec','rfqs'],['pexec','contracts'],['head','vendors'],['store','gate'],['store','receive'],['head','inspect'],['store','lab'],['head','claims'],['store','returns'],['acct','pbills'],['acct','pay'],['acct','queue'],['acct','debitNotes'],['acct','landed'],['store','freight'],['head','disputes'],['head','scores'],['head','registers'],['head','approvals'],['sup','settings']];
  let cur='';
  for (const [who,page] of list) {
    if (cur!==who) { await k.signIn(d.L[who], d.PIN); cur=who; }
    if (page!=='home') await k.go(page, 1200);
    const info = await k.p.evaluate(() => { const vis=e=>e.offsetParent!==null; const h=[...document.querySelectorAll('#app h1, #app h2, #app h3')].filter(vis).map(e=>e.textContent.trim()).slice(0,8);
      const b=[...document.querySelectorAll('#app button, #app .tile')].filter(vis).map(e=>e.textContent.replace(/\s+/g,' ').trim()).filter(Boolean); return {h, b:[...new Set(b)].slice(0,40)}; });
    console.log('=== '+who+' '+page+'\n H: '+info.h.join(' | ')+'\n B: '+info.b.join(' | '));
  }
  await k.done();
})();
