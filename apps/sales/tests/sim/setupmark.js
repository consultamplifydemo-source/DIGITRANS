// Parity 26 (full system 238eb41, a846f05, 7664ef0; the switch-row check is the sales app's own).
// 18 Dec 2026: setupAll keeps where it has got to in script property SETUP_STEP, so a run Google stops at six minutes still says where it
// was, and saves the tabs it has checked every 25 tabs (SETUP_TABS), so the next run does not check them again. healthCheck shows both.
const { check, done } = require('./lib.js');
const props = PropertiesService.getScriptProperties();
const total = Config.dd ? Object.keys(Config.dd().tables).length : 0;

setupAll();
check('a finished setupAll marks finished', /^finished at \d+ s$/.test(props.getProperty('SETUP_STEP') || ''), props.getProperty('SETUP_STEP'));
check('a finished setupAll marks every tab checked', /\|all$/.test(props.getProperty('SETUP_TABS') || ''), props.getProperty('SETUP_TABS'));

// A run stopped in the tabs: the clock passes the limit after the 60th tab is checked, as if Google were slow that day.
const ver = props.getProperty('DD_VERSION');
props.setProperty('SETUP_TABS', ver + '|0');
const realNow = Date.now; let checked = 0;
const realEnsure = dtEnsureTab_;
global.dtEnsureTab_ = function () { checked++; if (checked === 60) { const t = realNow(); Date.now = () => t + 280000; } return realEnsure.apply(this, arguments); };
let msg = ''; try { setupAll(); } catch (e) { msg = e.message; } finally { Date.now = realNow; global.dtEnsureTab_ = realEnsure; }
check('a run near the limit stops in the tabs, as before', /Time limit near/.test(msg), msg);
check('the mark names the tab it reached', /^tab 60 \S+ at \d+ s$/.test(props.getProperty('SETUP_STEP') || ''), props.getProperty('SETUP_STEP'));
check('the tabs checked are kept', props.getProperty('SETUP_TABS') === ver + '|60', props.getProperty('SETUP_TABS'));

// A run Google stops without our error: the progress saved every 25 tabs is kept.
props.setProperty('SETUP_TABS', ver + '|0'); checked = 0;
global.dtEnsureTab_ = function () { checked++; if (checked === 40) throw new Error('Exceeded maximum execution time'); return realEnsure.apply(this, arguments); };
msg = ''; try { setupAll(); } catch (e) { msg = e.message; } finally { global.dtEnsureTab_ = realEnsure; }
check('stopped by Google at the 40th tab', /Exceeded/.test(msg), msg);
check('the first 25 tabs stay checked', props.getProperty('SETUP_TABS') === ver + '|25', props.getProperty('SETUP_TABS'));
check('the mark names the tab it died on', /^tab (2[5-9]|3\d) /.test(props.getProperty('SETUP_STEP') || ''), props.getProperty('SETUP_STEP'));

// The next run carries on and finishes.
setupAll();
check('the next run finishes', /^finished /.test(props.getProperty('SETUP_STEP') || '') && /\|all$/.test(props.getProperty('SETUP_TABS')), [props.getProperty('SETUP_STEP'), props.getProperty('SETUP_TABS')]);

// Step 61 (capital first letters of old rows) runs until one pass has gone through every tab, then never again; the upgrade reads each tab
// once until it writes to it.
check('step 61 marked done after a whole pass', props.getProperty('CAPS_EXISTING') === 'done');
let reads = 0, scans = 0; const realRead = dtReadTab_, realCols = dtCapsCols_;
global.dtReadTab_ = function () { reads++; return realRead.apply(this, arguments); };
global.dtCapsCols_ = function () { scans++; return realCols.apply(this, arguments); };
const log2 = setupAll();
global.dtReadTab_ = realRead; global.dtCapsCols_ = realCols;
check('a setupAll after it does not scan the tabs again', scans === 0, scans);
check('the upgrade reads a tab once until it writes to it (fewer than 200 reads)', reads < 200, reads);
check('and changes nothing', Array.isArray(log2) && log2.length === 0, log2);

// Parity 26: the full system's seed step 68 (a switch row for every catalogue module) is not ported: this app's upgrade step 2 adds a
// missing switch row, on. An install whose switch tab lacks a catalogue module's row gets it back on, and a second run changes nothing.
const swSheet = Config.configSS().getSheetByName('module_switch');
const swCol = swSheet.data[0].indexOf('module_code');
const swAt = swSheet.data.findIndex((r, i) => i > 0 && r[swCol] === 'POS');
check('the install has a POS switch row to take away', swAt > 0, swAt);
swSheet.data.splice(swAt, 1); Store.forget('cfg.module_switch'); Store._memo = {}; Store._known = {};
const posRows = () => Store.all('cfg.module_switch').filter(r => r.module_code === 'POS' && !r.deleted_at);
check('POS has no switch row now', posRows().length === 0);
setupAll(); Store.forget('cfg.module_switch'); Store._memo = {}; Store._known = {};
check('setupAll gives POS its switch row back, on', posRows().length === 1 && dtBool_(posRows()[0].is_on), posRows());
const coId = Store.all('mdm.company')[0].id;
check('Modules.on says POS is on', Modules.on(coId).POS !== false);
const catMods = Store.all('cfg.module').filter(m => !m.deleted_at).map(m => m.code);
check('every catalogue module has one switch row', catMods.every(m => Store.all('cfg.module_switch').filter(r => r.module_code === m && !r.deleted_at).length === 1), catMods.filter(m => Store.all('cfg.module_switch').filter(r => r.module_code === m && !r.deleted_at).length !== 1));
const swBefore = JSON.stringify(swSheet.data);
const log3 = setupAll();
check('a second run changes nothing', JSON.stringify(swSheet.data) === swBefore && Array.isArray(log3) && log3.length === 0, log3);

// healthCheck shows it
const owner = { getEmail: () => 'owner@demo.in' };
global.Session = { getEffectiveUser: () => owner, getActiveUser: () => owner };
const hc = JSON.parse(healthCheck());
check('healthCheck shows how far setupAll got', hc.setup && /\|all$/.test(hc.setup.tabs) && /^finished /.test(hc.setup.step) && !!hc.setup.doneAt, hc.setup);
done();
