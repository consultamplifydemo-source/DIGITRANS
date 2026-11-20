const fs = require('fs'), vm = require('vm');
const G = require('./gas.js');
const APP = __dirname + '/../../src/';
// Purchase Management System: a fresh install. Drive starts empty; setupAll makes DigiTrans/purchase/{config,data,documents,backup}
// and pms_config, and writes the dictionary shipped in Dictionary.gs into it.
const root = G.folderObj('root');
const code = ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Archive.gs', 'Common.gs', 'Purchase.gs', 'Sourcing.gs', 'Admin.gs', 'Receiving.gs', 'StockCount.gs', 'Payables.gs', 'Scoring.gs', 'Registers.gs', 'Tds.gs', 'DebitNotes.gs', 'LandedCost.gs', 'JobWork.gs', 'Jobs.gs', 'Org.gs', 'Checks.gs', 'Freight.gs', 'Import.gs', 'Docs.gs', 'StockAlerts.gs', 'Help.gs', 'Roles.gs', ...(process.argv.slice(2))].filter(f => fs.existsSync(APP + f)).map(f => fs.readFileSync(APP + f, 'utf8')).join('\n');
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
