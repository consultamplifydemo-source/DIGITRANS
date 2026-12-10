const fs = require('fs'), vm = require('vm');
const G = require('./gas.js');
const APP = (process.env.DT_SRC ? require('path').resolve(process.env.DT_SRC) : __dirname + '/../../src') + '/';   // Drop 24.4: DT_SRC=<dir> loads another tree (the built one)
// Drive: DigiTrans/demo/{config,data,documents,backup}; config holds demo_config
const root = G.folderObj('root');
const dt = root.createFolder('DigiTrans'), demo = dt.createFolder('pstores');
const cfgF = demo.createFolder('config'); demo.createFolder('data'); demo.createFolder('documents'); demo.createFolder('backup');
const cfg = new G.SS('pstores_config'); cfg.sheets = [];
G.files[cfg.id] = { name: 'pstores_config', mime: 'sheet', parent: cfgF.getId(), ss: cfg };
const src = JSON.parse(fs.readFileSync(__dirname + '/dictionary.json', 'utf8'));
for (const [name, rows] of Object.entries(src)) { const sh = cfg.insertSheet(name); sh.maxC = Math.max(26, rows[0].length); sh.maxR = Math.max(1000, rows.length + 10); sh.data = rows.map(r => r.slice()); }
const code = ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Archive.gs', 'Common.gs', 'Purchase.gs', 'Sourcing.gs', 'Admin.gs', 'Receiving.gs', 'StockCount.gs', 'Payables.gs', 'Scoring.gs', 'Registers.gs', 'Tds.gs', 'DebitNotes.gs', 'LandedCost.gs', 'JobWork.gs', 'Jobs.gs', 'Org.gs', 'Checks.gs', 'Freight.gs', 'Import.gs', 'Docs.gs', 'StockAlerts.gs', 'Help.gs', 'HelpData.gs', 'Roles.gs', 'PortalApi.gs', 'Stores.gs', 'Batches.gs', 'Storage.gs', 'Counts.gs', 'Picking.gs', 'Group.gs', 'Books.gs', 'YearEnd.gs', 'Serials.gs', 'Industry.gs', 'ClientStock.gs', 'Documents.gs', 'DocExpiry.gs', 'Verify.gs', 'Copy.gs', 'Reset.gs', 'YearsAside.gs', 'StockReports.gs', 'HelpHi.gs', 'HelpMl.gs', 'Glossary.gs', 'GlossaryHi.gs', 'GlossaryMl.gs', 'ItcReversal.gs', 'VendorMoney.gs', 'VendorPortal.gs', 'Msme.gs', 'QuickBuy.gs', 'Caps.gs', 'Scenario.gs'].map(f => fs.readFileSync(APP + f, 'utf8')).join('\n');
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
