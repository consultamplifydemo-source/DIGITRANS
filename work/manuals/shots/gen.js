// Pulls reference data for the manual out of the app running in the simulator.
const lib = require('../../../tests/sim/lib.js');
const fs = require('fs');
const out = process.env.OUT;
const dt = lib.signInAs('digitrans.admin', '246810', '730519');
const r = (a, p) => { const x = api(a, p || {}, dt); if (!x.ok) throw new Error(a + JSON.stringify(x)); return x.data; };
const S = r('settings.list');
const R = r('registers.list');
fs.writeFileSync(out, JSON.stringify({ settings: S, registers: R, topics: HELP_TOPICS, howto: typeof HELP_HOWTO !== 'undefined' ? HELP_HOWTO : [], flows: HELP_FLOWS, terms: typeof HELP_TERMS !== 'undefined' ? HELP_TERMS : [], tiles: TILES, spec: SETTING_SPEC, regs: REGISTERS_ }, null, 1));
console.log('written', Object.keys(S), R && Object.keys(R));
