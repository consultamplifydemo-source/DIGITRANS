// 18 Dec 2026 (main 238eb41, a846f05, 7664ef0): setupAll keeps where it has got to in script property SETUP_STEP (and its last marks in
// SETUP_TRAIL), so a run Google stops at six minutes still says where it was, and saves the tabs it has checked every 25 tabs
// (SETUP_TABS), so the next run does not check them again. healthCheck shows them. The upgrade reads a tab once until it writes to it,
// and part 5 (capital first letters of old rows) runs until one pass has gone through every tab (CAPS_EXISTING = done).
// Parity 26: a module switch row missing from an install comes back on (dtUpgrade_ part 2), never off; a second run changes nothing.
const { check, done, G } = require('./lib.js');
const props = PropertiesService.getScriptProperties();

setupAll();
check('a finished setupAll marks finished', /^finished at \d+ s$/.test(props.getProperty('SETUP_STEP') || ''), props.getProperty('SETUP_STEP'));
check('a finished setupAll marks every tab checked', /\|all$/.test(props.getProperty('SETUP_TABS') || ''), props.getProperty('SETUP_TABS'));
check('the trail keeps the marks, the last one finished', /\nfinished at \d+ s$/.test(props.getProperty('SETUP_TRAIL') || ''), props.getProperty('SETUP_TRAIL'));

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

// Part 5 (capital first letters of old rows) runs until one pass has gone through every tab, then never again; the upgrade reads each tab
// once until it writes to it.
check('part 5 marked done after a whole pass', props.getProperty('CAPS_EXISTING') === 'done');
let reads = 0, scans = 0; const realRead = dtReadTab_, realCols = dtCapsCols_;
const upgrades = () => { let n = 0; const real = global.dtUpgrade_; global.dtUpgrade_ = function () { const r0 = reads; const out = real.apply(this, arguments); n = reads - r0; return out; }; return { n: () => n, back: () => { global.dtUpgrade_ = real; } }; };
global.dtReadTab_ = function () { reads++; return realRead.apply(this, arguments); };
global.dtCapsCols_ = function () { scans++; return realCols.apply(this, arguments); };
const up = upgrades();
const log2 = setupAll();
global.dtReadTab_ = realRead; global.dtCapsCols_ = realCols; up.back();
check('a setupAll after it does not scan the tabs again', scans === 0, scans);
check('the upgrade reads each tab once until it writes to it (' + up.n() + ' reads)', up.n() > 0 && up.n() <= 30, up.n());
check('and changes nothing', Array.isArray(log2) && log2.length === 0, log2);

// Parity 26 (ruling on main's step 68): a catalogue module whose switch row is missing comes back on, by dtUpgrade_ part 2; never off.
const cfgFile = Object.values(G.files).find(f => f.name === 'finance_config').ss, swSheet = cfgFile.sheets.find(s => s.name === 'module_switch');
const h = swSheet.data[0], mi = h.indexOf('module_code'), oi = h.indexOf('is_on');
const gone = ['LIC', 'X7'];
swSheet.data = [h].concat(swSheet.data.slice(1).filter(r => gone.indexOf(r[mi]) < 0));
Object.keys(G.cache).forEach(k => delete G.cache[k]); Store._memo = {}; Store._known = {};
check('the install lacks the switch rows of LIC and X7', !swSheet.data.slice(1).some(r => gone.indexOf(r[mi]) >= 0));
const log3 = setupAll(); Store._memo = {}; Store._known = {};
const back = swSheet.data.slice(1).filter(r => gone.indexOf(r[mi]) >= 0);
check('setupAll adds them back, on', back.length === 2 && back.every(r => r[oi] === true || r[oi] === 'TRUE' || r[oi] === 'true'), [back.map(r => r[oi]), log3]);
const on3 = Modules.on(Store.all('mdm.company')[0].id);
check('a module whose row came back is on for the company', on3.LIC === true && on3.X7 === true, on3);
const n4 = swSheet.data.length, log4 = setupAll();
check('a second run changes nothing', Array.isArray(log4) && log4.length === 0 && swSheet.data.length === n4, log4);

// healthCheck shows it
const owner = { getEmail: () => 'owner@demo.in' };
global.Session = { getEffectiveUser: () => owner, getActiveUser: () => owner };
const hc = JSON.parse(healthCheck());
check('healthCheck shows how far setupAll got', hc.setup && /\|all$/.test(hc.setup.tabs) && /^finished /.test(hc.setup.step) && /finished/.test(hc.setup.trail) && !!hc.setup.doneAt, hc.setup);
done();
