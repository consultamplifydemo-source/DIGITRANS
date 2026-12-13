const fs = require('fs'), vm = require('vm');
const G = require('./gas.js');
const APP = (process.env.DT_SRC ? require('path').resolve(process.env.DT_SRC) : __dirname + '/../../src') + '/';   // Drop 24.4: DT_SRC=<dir> loads another tree (the built one)
// Drive: DigiTrans/demo/{config,data,documents,backup}; config holds demo_config
const root = G.folderObj('root');
const dt = root.createFolder('DigiTrans'), demo = dt.createFolder('sales');
const cfgF = demo.createFolder('config'); demo.createFolder('data'); demo.createFolder('documents'); demo.createFolder('backup');
const cfg = new G.SS('sales_config'); cfg.sheets = [];
G.files[cfg.id] = { name: 'sales_config', mime: 'sheet', parent: cfgF.getId(), ss: cfg };
// DT_UPGRADE_FROM=<an older src tree> installs that code first, as startFresh does (an empty config, setupAll; every .gs of the tree
// loaded, so a test can put data in through its api in global.__UPGRADE_HOOK), then loads this code and runs setupAll again (upgrade11.js).
const FROM = process.env.DT_UPGRADE_FROM ? require('path').resolve(process.env.DT_UPGRADE_FROM) + '/' : '';
if (!FROM) {
  const src = JSON.parse(fs.readFileSync(__dirname + '/dictionary.json', 'utf8'));
  for (const [name, rows] of Object.entries(src)) { const sh = cfg.insertSheet(name); sh.maxC = Math.max(26, rows[0].length); sh.maxR = Math.max(1000, rows.length + 10); sh.data = rows.map(r => r.slice()); }
}
const code = ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Archive.gs', 'Common.gs', 'Admin.gs', 'Registers.gs', 'CreditNotes.gs', 'Receivables.gs', 'Jobs.gs', 'Org.gs', 'Checks.gs', 'Returns.gs', 'Refunds.gs', 'Import.gs', 'Docs.gs', 'StockAlerts.gs', 'Help.gs', 'HelpData.gs', 'Roles.gs', 'Group.gs', 'Books.gs', 'YearEnd.gs', 'Crm.gs', 'Billing.gs', 'Pos.gs', 'Industry.gs', 'Loyalty.gs', 'Distributors.gs', 'Franchise.gs', 'Online.gs', 'Property.gs', 'Documents.gs', 'DocExpiry.gs', 'Verify.gs', 'Copy.gs', 'Reset.gs', 'YearsAside.gs', 'HelpHi.gs', 'HelpMl.gs', 'Glossary.gs', 'GlossaryHi.gs', 'GlossaryMl.gs', 'CreditGroups.gs', 'Dashboards.gs', 'Caps.gs', 'Scenario.gs', ...(process.argv.slice(2))].map(f => fs.readFileSync(APP + f, 'utf8')).join('\n');
if (FROM) {
  const first = ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs'], rest = fs.readdirSync(FROM).filter(x => /\.gs$/.test(x) && first.indexOf(x) < 0).sort();
  vm.runInThisContext(first.concat(rest).filter(x => fs.existsSync(FROM + x)).map(x => fs.readFileSync(FROM + x, 'utf8')).join('\n'));
  const old = setupAll();
  console.log('--- installed the older code (' + FROM + '):', old.length, 'steps; dictionary', PropertiesService.getScriptProperties().getProperty('DD_VERSION'));
  if (typeof global.__UPGRADE_HOOK === 'function') global.__UPGRADE_HOOK();
}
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
