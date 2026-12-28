// Modules asks for the module list and the dashboard defaults together (they went one after the other): the list never waits for the
// defaults, and the defaults card is there whichever of the two answers comes last.
const { signInAs } = require('./lib.js'), uikit = require('./uikit.js');
(async () => {
  signInAs('digitrans.admin', '246810', '730519');
  const k = await uikit('modules', { width: 1366, height: 768 }), p = k.p;
  await k.signIn('digitrans.admin', '730519');
  const state = () => p.evaluate(() => ({ list: document.querySelectorAll('[data-mod]').length, card: !!document.querySelector('#dashDefCard details') }));
  const open = async slow => { await p.evaluate(() => go('home')); await k.wait(700); const asked = []; k.delay = a => { asked.push(a); return a === slow ? 2000 : 0; }; await k.go('modules', 1000); const early = Object.assign(await state(), { asked: asked.slice() }); await k.wait(1800); const end = await state(); k.delay = 0; return { early, end }; };
  let r = await open('dash.defaults');
  k.expect('slow defaults: the list is there at once, the card follows', r.early.list > 0 && !r.early.card && r.end.list > 0 && r.end.card, r);
  r = await open('modules.list');
  k.expect('slow list: nothing old is drawn meanwhile, then list and card together', r.early.list === 0 && r.end.list > 0 && r.end.card, r);
  k.expect('both are asked for at once: the defaults do not wait for the list', ['modules.list', 'dash.defaults'].every(a => r.early.asked.indexOf(a) >= 0), r.early);
  await k.done();
})();
