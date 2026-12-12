// Pass 2 (button crawl): buttons the server would refuse stay grey until they can act. Runs drop53.js for its data, then opens the
// job work challan still out (Grinding, 1 kg) on the page as the storekeeper.
// 1. Take back › Save: grey until a quantity is typed in Back unused or Lost in process; a lost quantity also needs Why.
const path = require('path');
process.on('beforeExit', async () => {
  if (process.__p2) return; process.__p2 = true;
  const { check, done } = require('./lib.js');
  const uikit = require('./uikit.js');
  const u = Store.find('mdm.user', x => x.login === 'anil@demo.in')[0];
  Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('222333', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
  Store.forget('mdm.user'); Store._memo = {};
  const ch = Store.find('purchase.job_work_challan', c => ['sent', 'part_returned', 'overdue'].indexOf(c.status) >= 0)[0];
  const k = await uikit('p2');
  await k.signIn('anil@demo.in', '222333');
  await k.p.evaluate(id => openJob(id), ch.id); await k.wait(1200);
  const saveOff = () => k.p.evaluate(() => { const b = [...document.querySelectorAll('main button')].find(x => /takeBack\(\)/.test(x.getAttribute('onclick') || '')); return b ? b.disabled : 'none'; });
  check('job work take back: Save grey with nothing typed', await saveOff() === true, await saveOff());
  await k.p.fill('#jb0', '0.5'); await k.wait(200);
  check('job work take back: Save live once Back unused is typed', await saveOff() === false);
  await k.p.fill('#jb0', ''); await k.p.fill('#js0', '0.2'); await k.wait(200);
  check('job work take back: a lost quantity with no Why keeps Save grey', await saveOff() === true);
  await k.p.fill('#jb_why', 'Swarf'); await k.wait(200);
  check('job work take back: Save live with Lost in process and Why', await saveOff() === false);
  await k.p.fill('#js0', '0'); await k.wait(200);
  check('job work take back: 0 is nothing to take back', await saveOff() === true);
  done(); await k.p.context().browser().close(); process.exit(process.exitCode || 0);
});
require(path.join(__dirname, 'drop53.js'));
