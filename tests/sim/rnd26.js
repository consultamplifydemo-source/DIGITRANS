// Shared set-up of the Drop 26 tests from task 4 on (require lib.js first). setup(tag): RND and the R&D job roles on; Hari (R&D Head),
// Sona (R&D Scientist, the maker), Lalu (Lab technician), Sam (Sales manager), Gita (GM); three items as drop26c: Neem cake (KGS, a BAG =
// 50 KGS, last bought at ₹20), Talc (KGS, purchase rate ₹8, in stock 100 KGS worth ₹700 → ₹7), Trichoderma culture (GMS, ₹0.50); the
// project "Neem bio-pesticide" (target ₹120 a KGS) with drop26b's specification: Cell count ≥ 1e8, pH 6.5–7.5, Contamination (pass or
// fail), all mandatory; Moisture ≤ 8 optional. trial(ctx, {made}) saves trial 1 (a batch of 10 KGS: 0.1 BAG neem cake ₹100, 4.5 KGS talc
// ₹31.50, 500 GMS culture ₹250 = ₹381.50, ₹38.15 a KGS) and, with made, makes it today as Sona.
const { signInAs } = require('./lib.js');
const sales19 = require('./sales19.js');

const LINES = it => [{ itemId: it.neem.id, qty: 0.1, uom: 'BAG', role: 'active' }, { itemId: it.talc.id, qty: 4.5, uom: 'KGS', role: 'carrier' }, { itemId: it.trich.id, qty: 500, uom: 'GMS', role: 'active' }];

function setup(tag) {
  const s = sales19(tag), { ok, dt } = s, t3 = String(tag).slice(-3);
  ok(api('modules.apply', { changes: [{ code: 'RND', on: true }], reason: 'R&D lab starts' }, dt), 'mods');
  ok(api('jobroles.apply', { changes: ['RND_HEAD', 'RND_SCIENTIST', 'RND_LAB_TECH'].map(c => ({ code: c, on: true })), reason: 'R&D team joins' }, dt), 'jr');
  const ids = {}, mk = (k, name, role, pin) => { const login = k + tag + '@demo.in', tok = signInAs(login, ok(api('users.save', { name, login, roles: [role] }, dt), 'u ' + name).tempPin, pin); ids[k] = Store.find('mdm.user', u => u.login === login)[0].id; return tok; };
  const users = { hari: mk('hari', 'Hari', 'RND_HEAD', '614' + t3), sona: mk('sona', 'Sona', 'RND_SCIENTIST', '625' + t3), lalu: mk('lalu', 'Lalu', 'RND_LAB_TECH', '636' + t3),
    sam: mk('sam', 'Sam', 'SALES_MGR', '647' + t3), gm: mk('gm', 'Gita', 'GM', '658' + t3) };

  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const item = (name, base, extra) => { const i = ok(api('items.save', Object.assign({ name, base_uom: base, tax_code_id: g18, hsn_sac: '3808', rate: 10 }, extra || {}), dt), name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, s.tok.acct), 'v ' + name); return i; };
  const items = { neem: item('Neem cake', 'KGS', { conversions: [{ uom: 'BAG', factor: 50 }] }), talc: item('Talc', 'KGS', { purchase_rate: 8 }), trich: item('Trichoderma culture', 'GMS', { purchase_rate: 0.5 }) };
  Tx.run('t', Auth.user(dt), tx => tx.update('mdm.item', items.neem.id, { last_purchase_rate: 20 }));
  ok(api('items.opening', { id: items.talc.id, qty: 100, unit_cost: 7 }, s.tok.store), 'talc stock');

  const project = ok(api('rnd.projectSave', { name: 'Neem bio-pesticide', productType: 'biopesticide', form: 'wettable_powder', targetCost: 120, targetUom: 'KGS' }, users.sona), 'project').project;
  const P = ok(api('rnd.params', {}, users.sona), 'params').params, par = n => P.find(p => p.name === n && p.status === 'active').id;
  ok(api('rnd.specSave', { projectId: project.id, parameterId: par('Cell count'), min: 1e8, mandatory: true }, users.sona), 'cell');
  ok(api('rnd.specSave', { projectId: project.id, parameterId: par('pH'), min: 6.5, max: 7.5, mandatory: true }, users.sona), 'ph');
  ok(api('rnd.specSave', { projectId: project.id, parameterId: par('Contamination'), mandatory: true }, users.sona), 'cont');
  const specRows = ok(api('rnd.specSave', { projectId: project.id, parameterId: par('Moisture'), max: 8, mandatory: false }, users.sona), 'moist').spec;
  const spec = {}; specRows.forEach(l => { spec[l.parameter] = l; });
  return { s, ok, dt, users, ids, items, project, spec, par, lines: LINES(items) };
}

/** Trial 1 as drop26c (₹381.50, ₹38.15 a KGS), saved by Sona; made today by Sona when o.made. -> the rnd.trialGet answer (as Sona). */
function trial(ctx, o) {
  o = o || {};
  const by = o.by || ctx.users.sona;
  let t = ctx.ok(api('rnd.trialSave', { projectId: ctx.project.id, batchSize: 10, batchUom: 'KGS', method: 'Mix dry, sieve 100 mesh', lines: o.lines || ctx.lines }, by), 'trial');
  if (o.made) t = ctx.ok(api('rnd.trialMade', { id: t.trial.id, madeOn: dtIstYmd_(new Date()) }, o.maker || ctx.users.sona), 'made');
  return t;
}

module.exports = { setup, trial };
