// 1. Set-up: the modules a steel furniture maker uses, the people who sign in, item categories.
const { D, step, importRows } = require('./steps.js');
module.exports = [
  step('fresh', 'dt', '@none', { table: 'mdm.party', field: 'name', value: 'Lulu Office Systems' },
    { label: 'Check the pack has not run on this system before', note: 'The pack makes orders, bills and stock movements: run twice, it would make them again and every figure would be off. It stops here when its first customer is already there.' }),
  step('modules', 'dt', 'modules.apply', { changes: ['PRD', 'MRP', 'BAT', 'EXP', 'JOB', 'QC'].map(code => ({ code, on: true })) },
    { label: 'DigiTrans switches on production, material planning, batches, expiry, job work and quality checks', expect: { okOrDuplicate: true } }),
  step('settings', 'dt', 'settings.list', {}, { label: 'Read the settings', keep: { docsVer: 'settings[key=parties.require_documents].version' } }),
  step('docs-off', 'dt', 'settings.save', { key: 'parties.require_documents', version: '$docsVer', value: 'no' },
    { label: 'Party documents are not required in this test company', note: 'The pack does not upload GST certificates or PAN cards; with this setting on, every party would wait for them.', expect: { okOrDuplicate: true } }),
  ...Object.entries(D.people).map(([k, [name, roles]]) => step('user-' + k, 'dt', 'users.save', { name, login: D.login(k), roles },
    { label: 'Add ' + name + ' (' + roles.join(', ') + ')', expect: { okOrDuplicate: true } })),
  ...importRows('cats', 'dt', 'item_categories', D.categories, 'Import the item categories')
];
