// Apps Script runs the project's files as one script, in name order, before any call: functions are hoisted across files, but a
// var is only given its value when its file's turn comes. A file whose top-level code uses something a later file
// defines (Drop 21: ClientStock.gs adding to INDUSTRY_ACTIONS before Industry.gs; here People.gs adding to PEOPLE_ACTIONS) breaks every call on the live system while the
// simulator, which loads in its own order, passes. This loads every src/*.gs in name order, in an empty context, and fails on any error.
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '..', '..', 'src');   // Drop 24.4: DT_SRC=<dir> checks another tree (the built one)
const files = fs.readdirSync(SRC).filter(f => /\.gs$/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
const ctx = vm.createContext({ console });
let bad = 0;
try { vm.runInContext(files.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n;\n'), ctx, { filename: 'project.gs' }); } catch (e) { bad++; console.log('FAIL loading the files in name order: ' + String(e && e.message || e).slice(0, 200)); }
// HR app: People.gs adds the awards, reviews, training, workforce and feedback actions to PEOPLE_ACTIONS at load time
const reg = vm.runInContext('typeof PEOPLE_ACTIONS === "object" ? Object.keys(PEOPLE_ACTIONS).length : -1', ctx);
const aw = vm.runInContext('typeof PEOPLE_ACTIONS === "object" && !!PEOPLE_ACTIONS["aw.home"]', ctx);
if (reg < 1 || !aw) { bad++; console.log('FAIL PEOPLE_ACTIONS lacks the actions added at load (' + reg + ', aw.home ' + aw + ')'); }
console.log(bad ? bad + ' FAILED' : 'ALL PASSED (' + files.length + ' files, ' + reg + ' people actions)');
process.exit(bad ? 1 : 0);
