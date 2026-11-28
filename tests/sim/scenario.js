// The scenario engine (src/Scenario.gs): runs steps through api() for the scenario runner, guarded so it never runs on the demo,
// only for the script's owner, with the run's state kept inside the script so a resumed run repeats no save.
const { check, signInAs, done } = require('./lib.js');
const run = b => JSON.parse(scenarioRun(b));
let n = 0; const rid = () => 'test-run-' + (++n);
const steps = [
  { id: 'tax', as: 'dt', do: 'items.get', with: {}, keep: { g18: 'taxes[rate=18].id' } },
  { id: 'item', as: 'dt', do: 'items.save', with: { name: 'Scenario rod', base_uom: 'KGS', hsn_sac: '7214', rate: 60, tax_code_id: '$g18' }, keep: { itemId: 'item.id', itemName: 'item.name' } },
  { id: 'read', as: 'dt', do: '@row', with: { table: 'mdm.item', id: '$itemId' }, keep: { readName: 'name' } },
  { id: 'say', as: 'dt', do: '@row', with: { table: 'mdm.item', id: '$itemId', note: 'the ${itemName} item' }, keep: { said: 'id' } },
  { id: 'stock', as: 'dt', do: '@stock', with: { itemId: '$itemId' }, keep: { qty: 'qty' } },
  { id: 'int', as: 'dt', do: '@integrity', with: {}, keep: { problems: 'problems', booksDiff: 'booksDiff' } }
];
check('refused without ALLOW_SCENARIOS', !run({ runId: rid(), steps }).ok);
PropertiesService.getScriptProperties().setProperty('ALLOW_SCENARIOS', 'yes');
check('refused on the demo outside the simulator (no owner calling)', !run({ runId: rid(), steps }).ok);
global.DT_SIM_ = true;
const dtUser = () => Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], hashBefore = dtUser().pin_hash;
const fresh = run({ runId: rid(), steps: [{ id: 'm', as: 'dt', do: 'me', with: {} }] });
check('the DigiTrans account on its one-time PIN is refused, its PIN left alone', fresh.results[0].ok === false && /one-time PIN/.test(fresh.results[0].errors[0].message) && dtUser().pin_hash === hashBefore && dtBool_(dtUser().must_change_secret), fresh.results[0]);
signInAs('digitrans.admin', '246810', '730519');   // as a person does on the screen
check('a run needs an id', /runId/.test(run({ steps }).error));
const R1 = rid(); let r = run({ runId: R1, steps }), res = r.results || [];
check('every step ran', res.length === 6 && res.every(x => x.ok) && r.next === null && r.done === 5, r);
check('a value kept and used', res[1].kept.itemId && res[2].kept.readName === 'Scenario rod', res.slice(1, 3));
check('one save, logged', res[1].txIds.length === 1 && res[1].audit.some(a => a.table === 'mdm.item' && a.record === res[1].kept.itemId && a.action === 'insert'), res[1]);
check('reads write nothing', res[2].txIds.length === 0 && res[4].kept.qty === 0, res[4]);
check('integrity clean', res[5].kept.problems.length === 0 && res[5].kept.booksDiff === 0, res[5].kept);
check('sessions never leave the script', !('tokens' in r) && !/token/i.test(JSON.stringify(r)), Object.keys(r));
const again = run({ runId: R1, steps, from: 0 });
check('the same run again repeats nothing: it carries on after its last finished step', again.results.length === 0 && again.next === null, again.results.map(x => x.i));
const bad = run({ runId: rid(), steps: [{ id: 'x', as: 'dt', do: '@row', with: { table: 'mdm.item', id: '$nothing' } }] });
check('an unknown value is named, as the engine\'s own error', bad.results[0].ok === false && /\$nothing/.test(JSON.stringify(bad.results[0].errors)) && bad.results[0].errors[0].code === 'scenario' && bad.next === 0, bad.results[0]);
const empty = run({ runId: rid(), steps: [{ id: 'k', as: 'dt', do: 'items.get', with: {}, keep: { none: 'taxes[rate=99].id' } }, { id: 'u', as: 'dt', do: '@row', with: { table: 'mdm.item', id: '$none' } }] });
check('a value kept empty is not sent to the app', empty.results[1].ok === false && /\$none .*empty/.test(empty.results[1].errors[0].message), empty.results[1]);
const refused = run({ runId: rid(), steps: [{ id: 'y', as: 'dt', do: 'items.save', with: { name: '' } }] });
check('a refusal by the app comes back with its errors', refused.results[0].ok === false && refused.results[0].errors.length > 0 && refused.results[0].errors[0].code !== 'scenario', refused.results[0]);
const R2 = rid(), sl = run({ runId: R2, steps: steps.slice(4), base: 4, from: 4, vars: r.vars });
check('a slice runs with its own numbers', sl.results.length === 2 && sl.results[0].i === 4 && sl.next === null, sl.results.map(x => x.i));
const none = run({ runId: rid(), steps: [{ id: 'n', as: 'dt', do: '@none', with: { table: 'mdm.item', field: 'name', value: 'Scenario rod' } }] });
check('@none stops the run when the row is there already', none.results[0].ok === false && /Already there/.test(none.results[0].errors[0].message) && none.next === 0, none.results[0]);
const u = run({ runId: rid(), steps: [{ id: 'mk', as: 'dt', do: 'users.save', with: { name: 'Scenario Storekeeper', login: 'sk@scenario.test', roles: ['STOREKEEPER'] } }, { id: 'me', as: 'sk@scenario.test', do: 'me', with: {}, keep: { myName: 'name' } }] });
check('a new user signs in (PIN changed for them)', u.results[1].ok && u.results[1].kept.myName === 'Scenario Storekeeper', u.results[1]);
const R3 = rid(), two = [{ id: 'a', as: 'sk@scenario.test', do: 'me', with: {} }, { id: 'b', as: 'sk@scenario.test', do: 'me', with: {}, keep: { again: 'name' } }];
run({ runId: R3, steps: two.slice(0, 1), base: 0, from: 0 });
Auth.endSessions(Auth.find('sk@scenario.test').user.id, 'timeout');
const later = run({ runId: R3, steps: two.slice(1), base: 1, from: 1 });
check('a session that ended mid-run (idle, as for a person) is opened again', later.results[0].ok && later.results[0].kept.again === 'Scenario Storekeeper', later.results[0]);
const nouser = run({ runId: rid(), steps: [{ id: 'z', as: 'nobody@scenario.test', do: 'me', with: {} }] });
check('an unknown login is named', /No active user nobody@scenario.test/.test(nouser.results[0].errors[0].message), nouser.results[0]);
done();
