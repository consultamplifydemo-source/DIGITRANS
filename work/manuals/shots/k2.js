const path=require('path'); process.env.SHOTS=path.join(__dirname,'tmp');
const d=require('./data.js')(); const uikit=require('../../../tests/sim/uikit.js');
(async()=>{const k=await uikit('man',{width:1366,height:860}); await k.signIn(d.L.pexec,d.PIN); await k.go('buy');
console.log(await k.p.evaluate(()=>{const a=[...document.querySelectorAll('*')].find(e=>e.textContent.trim()==='Bill disputes'&&e.children.length===0); let s=[];let e=a;while(e&&e!==document.body){s.push(e.tagName+'#'+e.id+'.'+e.className);e=e.parentElement;}return s.join(' < ');})); await k.done();})();
