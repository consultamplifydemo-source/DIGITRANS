const fs = require('fs'), vm = require('vm');
const G = require('./gas.js');
const APP = (process.env.DT_SRC ? require('path').resolve(process.env.DT_SRC) : __dirname + '/../../src') + '/';   // Drop 24.4: DT_SRC=<dir> loads another tree (the built one)
// Drive: DigiTrans/demo/{config,data,documents,backup}; config holds demo_config
const root = G.folderObj('root');
const dt = root.createFolder('DigiTrans'), demo = dt.createFolder('hr');
const cfgF = demo.createFolder('config'); demo.createFolder('data'); demo.createFolder('documents'); demo.createFolder('backup');
const cfg = new G.SS('hr_config'); cfg.sheets = [];
G.files[cfg.id] = { name: 'hr_config', mime: 'sheet', parent: cfgF.getId(), ss: cfg };
const src = JSON.parse(fs.readFileSync(__dirname + '/dictionary.json', 'utf8'));
for (const [name, rows] of Object.entries(src)) { const sh = cfg.insertSheet(name); sh.maxC = Math.max(26, rows[0].length); sh.maxR = Math.max(1000, rows.length + 10); sh.data = rows.map(r => r.slice()); }
const code = ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Archive.gs', 'Common.gs', 'Admin.gs', 'Registers.gs', 'Jobs.gs', 'Org.gs', 'Import.gs', 'Hr.gs', 'Help.gs', 'HelpData.gs', 'Attendance.gs', 'Leave.gs', 'Roles.gs', 'Payroll.gs', 'PayInputs.gs', 'Recruit.gs', 'PortalApi.gs', 'Exit.gs', 'Statutory.gs', 'Group.gs', 'Transfer.gs', 'Claims.gs', 'People.gs', 'Verify.gs', 'Copy.gs', 'Reset.gs', 'YearsAside.gs', 'HelpHi.gs', 'HelpMl.gs', 'Glossary.gs', 'GlossaryHi.gs', 'GlossaryMl.gs', 'Provisions.gs', 'Caps.gs', 'Scenario.gs', 'Dashboards.gs'].map(f => fs.readFileSync(APP + f, 'utf8')).join('\n');
vm.runInThisContext(code);
let log = setupAll();
console.log('--- run 1:', log.length, 'steps; setValues', G.calls.setValues);
// rerun must be a no-op
const before = JSON.stringify(Object.values(G.files).map(f => f.ss.sheets.map(s => [s.name, s.getLastRow()])));
log = setupAll();
const after = JSON.stringify(Object.values(G.files).map(f => f.ss.sheets.map(s => [s.name, s.getLastRow()])));
console.log('--- run 2 changes:', log, 'identical:', before === after);
for (const f of Object.values(G.files)) console.log(f.name, f.ss.sheets.map(s => s.name + ':' + (s.getLastRow() - 1)).join(' '));
global.__G = G;
module.exports = G;
