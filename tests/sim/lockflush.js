// Drop 23.10: a save sends its sheet writes before it lets go of the lock. Apps Script holds writes back until a flush or the end of the
// run, and releasing a lock does not send them: the next save could read the sheet without them and write over them (found on the test
// copy, 7 Dec 2026: the edit log's row 3739 followed a row 3738 that was later overwritten by the first save's late write).
const { check, signInAs, done } = require('./lib.js');
const dt = signInAs('digitrans.admin', '246810', '730519');
const unflushed = ev => { let w = false, bad = 0; ev.forEach(e => { if (e === 'write') w = true; else if (e === 'flush') w = false; else if (e === 'release' && w) bad++; }); return bad; };

global.__ev = [];
const r = api('company.tab', { title: 'Flush check' }, dt);
check('a save goes through', r.ok, r);
check('it wrote to the sheets under the lock', __ev.includes('write') && __ev.includes('release'), __ev.join(','));
check('every write is sent before the lock is let go', unflushed(__ev) === 0, __ev.join(','));
global.__ev = null;
done();
