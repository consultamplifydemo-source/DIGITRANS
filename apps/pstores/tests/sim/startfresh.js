// startFresh: a new system in its own Google account. The owner makes a folder DigiTrans › <code>, puts a new script project
// in it, pushes the code and runs startFresh once from the editor: the folders, an empty <code>_config and the data files are
// made, and the system is built from the seeds. Refused in the demo's own folder, outside DigiTrans › <code>, a second time,
// and in a folder made by Copy this system (startCopy is for those). The demo's own files are never touched.
const { check, signInAs, done, G } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const fid = (name, parent) => Object.keys(G.folders).find(k => G.folders[k].name === name && (!parent || G.folders[k].parent === parent));
const dtRoot = fid('DigiTrans'), demoId = fid(DT.CLIENT, dtRoot);   // pstores: the app's own folder (pstores) stands for the demo's
let n = 0; const folder = (name, parent) => { const k = 'ff' + (++n); G.folders[k] = { name, parent }; return k; };
const script = parent => { const k = 'sf' + (++n); G.files[k] = { name: 'DigiTrans ABTEC', mime: 'script', parent }; return k; };
const ours = () => JSON.stringify([Config.configSS().getId()].concat(Object.values(Config.files())).map(id => G.files[id].ss.sheets.filter(s => !/^(audit_log|session|tx_log)$/.test(s.name)).map(s => [s.name, s.data])));
const before = ours(), live = Object.assign({}, G.props), filesBefore = Object.keys(G.files).length, foldersBefore = Object.keys(G.folders).length;
const reset = () => { Object.keys(G.cache).forEach(k => delete G.cache[k]); Object.assign(Config, { _ss: {}, _dd: null, _files: null }); Store._memo = {}; Store._known = {}; if (Store._tails) Store._tails = {}; DT_CLIENT_ = null; Store.scope(null); };
const enter = s => { Object.keys(G.props).forEach(k => delete G.props[k]); global.__SCRIPT = s; reset(); };
const leave = () => { Object.keys(G.props).forEach(k => delete G.props[k]); Object.assign(G.props, live); global.__SCRIPT = ''; reset(); };
const refused = (s, re) => { enter(s); let m = ''; try { startFresh(); } catch (e) { m = e.message; } const props = Object.keys(G.props).length; leave(); return re.test(m) && props === 0 ? true : m + ' / props ' + props; };

// ---- refused
const inDemo = script(demoId), inMyDrive = script('root'), other = folder('Other', 'root'), inOther = script(folder('abtec', other));
const nFiles = Object.keys(G.files).length, nFolders = Object.keys(G.folders).length;
let r = refused(inDemo, /for a new system only/); check('refused in the demo\'s own folder', r === true, r);
r = refused(inMyDrive, /DigiTrans › <code>/); check('refused for a script straight in My Drive', r === true, r);
r = refused(inOther, /DigiTrans › <code>/); check('refused under another folder than DigiTrans', r === true, r);
check('nothing was made by the refusals', Object.keys(G.files).length === nFiles && Object.keys(G.folders).length === nFolders);
const acme2 = folder('acme2', dtRoot), cf = folder('config', acme2); DriveApp.getFileById(SpreadsheetApp.create('acme2_config').getId()).moveTo(DriveApp.getFolderById(cf));
r = refused(script(acme2), /startCopy/); check('refused in a folder made by Copy this system', r === true, r);

// ---- a new system
const abtec = folder('abtec', dtRoot), me = script(abtec);
enter(me);
let log; try { log = startFresh(); } catch (e) { console.log(e.stack); throw e; }
check('it returns setupAll\'s log', Array.isArray(log), log);
reset();
check('the client code is the folder\'s name', G.props.CLIENT_CODE === 'abtec');
check('its four folders are made', ['config', 'data', 'documents', 'backup'].every(x => !!fid(x, abtec)));
check('its own config sheet', G.files[G.props.CONFIG_ID].name === 'abtec_config' && G.files[G.props.CONFIG_ID].parent === fid('config', abtec));
check('its own data files', Object.values(Config.files()).length > 3 && Object.values(Config.files()).every(id => /^abtec_/.test(G.files[id].name)), Object.values(Config.files()).map(id => G.files[id].name));
check('built from the seeds: only the DigiTrans account, a chart of accounts (the app seeds 31 ledgers)', Store.all('mdm.user').length === 1 && Store.all('mdm.ledger').length >= 25 && !Store.all('mdm.party').length);
check('scenarios and the reset stay off', !G.props.ALLOW_SCENARIOS && !G.props.ALLOW_RESET);
const t = signInAs('digitrans.admin', '246810', '519730');
check('the DigiTrans account signs in and changes its PIN', ok(api('me', {}, t), 'me').tiles.length > 5);
r = ''; try { startFresh(); } catch (e) { r = e.message; } check('a second start is refused', /started already/.test(r), r);
reset(); log = setupAll(); check('setupAll again changes nothing', Array.isArray(log) && log.length === 0, log);
leave();
check('the demo is as it was', ours() === before && Config.configSS().getId() === live.CONFIG_ID);
done();
