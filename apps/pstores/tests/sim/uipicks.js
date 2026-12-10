// Task 5 fix round 1: Pick lists on screen with drop51's data. A request for stock waits at the store; the store makes a pick list
// (kind issue) from Pick lists › Make a pick list and it opens with no page error (the page read k.packages, which this app's
// picks.get no longer sends). Labels offer places, batches and items only. node tests/sim/uipicks.js
const path = require('path');
process.on('beforeExit', async () => {
  if (process.__ui) return; process.__ui = true;
  const uikit = require('./uikit.js');
  const t = api('auth.signIn', { login: 'digitrans.admin', secret: '730519' }).data.token;
  const bal = Store.find('purchase.stock_balance', b => Number(b.available) > 5)[0];
  const rq = api('requests.save', { reason: 'Pick test', lines: [{ item_id: bal.item_id, qty: 2 }], submit: true, confirmDuplicate: true }, t);
  const k = await uikit('picks', { width: 1366, height: 900 });
  k.expect('(set-up) a request for stock waits at the store', rq.ok && api('picks.list', {}, t).data.issues.length > 0, rq);
  await k.signIn('digitrans.admin', '730519');
  await k.go('picks');
  await k.p.evaluate(() => { S.pkTab = 'start'; drawPicks(); }); await k.wait(500);
  k.expect('Make a pick list shows the request and no delivery', await k.p.evaluate(() => S.pk.issues.length > 0 && !('deliveries' in S.pk)));
  await k.p.evaluate(() => startPick('issue', 0)); await k.wait(1500);
  k.expect('the pick list opens', await k.p.evaluate(() => S.page === 'pickView' && !!S.pkv && S.pkv.kind === 'issue'), await k.p.evaluate(() => S.page));
  k.expect('no packing or delivery on it', !/Labels for the packages|Deliver/.test(await k.text()));
  await k.go('picks');
  k.expect('the list shows it', await k.p.evaluate(() => S.pk.lists.length === 1));
  await k.p.evaluate(() => openPick(S.pk.lists[0].id)); await k.wait(1200);
  k.expect('it opens again from the list', await k.p.evaluate(() => S.page === 'pickView'));
  await k.go('labels');
  const kinds = await k.p.evaluate(() => LB_KINDS.map(x => x[0]));
  k.expect('Labels offer places, batches and items only', kinds.join() === 'place,batch,item', kinds);
  await k.done();
});
require(path.join(__dirname, 'drop51.js'));
