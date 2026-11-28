// Small builders shared by the parts of the pack.
const D = require('./data.js');
const as = k => k === 'dt' ? 'dt' : D.login(k);
const step = (id, who, action, payload, o) => Object.assign({ id, as: as(who), do: action, with: payload || {} }, o || {});
const chunks = (rows, n) => { const out = []; for (let i = 0; i < rows.length; i += n) out.push(rows.slice(i, i + n)); return out; };
/** An Excel import in chunks of 15 rows (each call to the test copy is one command line); every row must go in. */
const importRows = (id, who, kind, rows, label, o) => chunks(rows, 15).map((rs, i, all) => step(id + (all.length > 1 ? '-' + (i + 1) : ''), who, 'imports.run', { kind, rows: rs, firstRow: 3 + i * 15 },
  Object.assign({ label: label + (all.length > 1 ? ' (part ' + (i + 1) + ' of ' + all.length + ')' : ''), keep: { [id.replace(/\W/g, '_') + '_failed']: 'failed', [id.replace(/\W/g, '_') + '_errors']: 'errors' }, expect: { vars: { [id.replace(/\W/g, '_') + '_failed']: 0 } } }, o || {})));
module.exports = { D, as, step, importRows, chunks };
