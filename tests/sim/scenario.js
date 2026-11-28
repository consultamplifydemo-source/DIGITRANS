// The scenario engine (src/Scenario.gs): runs steps through api() for the scenario runner, guarded so it never runs on the demo.
const { check, done } = require('./lib.js');
const run = b => JSON.parse(scenarioRun(b));
const steps = [
  { id: 'tax', as: 'dt', do: 'items.get', with: {}, keep: { g18: 'taxes[rate=18].id' } },
  { id: 'item', as: 'dt', do: 'items.save', with: { name: 'Scenario rod', base_uom: 'KGS', hsn_sac: '7214', rate: 60, tax_code_id: '$g18' }, keep: { itemId: 'item.id', itemName: 'item.name' } },
  { id: 'read', as: 'dt', do: '@row', with: { table: 'mdm.item', id: '$itemId' }, keep: { readName: 'name' } },
  { id: 'say', as: 'dt', do: '@row', with: { table: 'mdm.item', id: '$itemId', note: 'the ${itemName} item' }, keep: { said: 'id' } },
  { id: 'stock', as: 'dt', do: '@stock', with: { itemId: '$itemId' }, keep: { qty: 'qty' } },
  { id: 'int', as: 'dt', do: '@integrity', with: {}, keep: { problems: 'problems', booksDiff: 'booksDiff' } }
];
check('refused without ALLOW_SCENARIOS', !run({ steps }).ok);
PropertiesService.getScriptProperties().setProperty('ALLOW_SCENARIOS', 'yes');
check('refused on the demo outside the simulator', !run({ steps }).ok);
global.DT_SIM_ = true;
let r = run({ steps }), res = r.results || [];
check('every step ran', res.length === 6 && res.every(x => x.ok) && r.next === null, r);
check('a value kept and used', res[1].kept.itemId && res[2].kept.readName === 'Scenario rod', res.slice(1, 3));
check('one save, logged', res[1].txIds.length === 1 && res[1].audit.some(a => a.table === 'mdm.item' && a.record === res[1].kept.itemId && a.action === 'insert'), res[1]);
check('reads write nothing', res[2].txIds.length === 0 && res[4].kept.qty === 0, res[4]);
check('integrity clean', res[5].kept.problems.length === 0 && res[5].kept.booksDiff === 0, res[5].kept);
check('the DigiTrans account was signed in once, token returned', Object.keys(r.tokens).length === 1 && r.tokens.dt, r.tokens);
const bad = run({ steps: [{ id: 'x', as: 'dt', do: '@row', with: { table: 'mdm.item', id: '$nothing' } }] });
check('an unknown value is named', bad.results[0].ok === false && /\$nothing/.test(JSON.stringify(bad.results[0].errors)) && bad.next === 0, bad.results[0]);
const refused = run({ steps: [{ id: 'y', as: 'dt', do: 'items.save', with: { name: '' } }], tokens: r.tokens });
check('a refusal comes back with its errors, the token reused', refused.results[0].ok === false && refused.results[0].errors.length > 0 && refused.tokens.dt === r.tokens.dt, refused.results[0]);
const from = run({ steps, from: 4, vars: r.vars, tokens: r.tokens });
const sl = run({ steps: steps.slice(4), base: 4, from: 4, vars: r.vars, tokens: r.tokens });
check('a slice runs with its own numbers', sl.results.length === 2 && sl.results[0].i === 4 && sl.next === null, sl.results.map(x => x.i));
check('from skips earlier steps', from.results.length === 2 && from.results[0].i === 4, from.results.map(x => x.i));
const u = run({ steps: [{ id: 'mk', as: 'dt', do: 'users.save', with: { name: 'Scenario Storekeeper', login: 'sk@scenario.test', roles: ['STOREKEEPER'] } }, { id: 'me', as: 'sk@scenario.test', do: 'me', with: {}, keep: { myName: 'name' } }], tokens: r.tokens });
check('a new user signs in (PIN changed for them)', u.results[1].ok && u.results[1].kept.myName === 'Scenario Storekeeper', u.results[1]);
done();
