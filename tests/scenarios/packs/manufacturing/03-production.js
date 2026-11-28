// 4. Production: bills of material prepared by production and approved by the GM; work orders for sub-assemblies and finished goods,
// material given by the store or taken by the bill at output (backflush), output in parts, a rejected piece, one order closed early.
const { D, step } = require('./steps.js');
const I = n => '$i_' + D.slug(n);
const bom = ([out, qty, conv, days, lines]) => {
  const k = D.slug(out);
  return [
    step('bom-' + k, 'prod', 'prod.bomSave', { itemId: I(out), out: qty, conv, days, lines: lines.map(([n, q, w]) => ({ item_id: I(n), qty: q, waste: w })) },
      { label: 'Production writes the bill of material for ' + out + ' (' + qty + ' at a time)', keep: { ['bom_' + k]: 'bom.id', ['bomv_' + k]: 'bom.version' } }),
    step('boma-' + k, 'gm', 'prod.bomApprove', { id: '$bom_' + k, version: '$bomv_' + k }, { label: 'The GM approves it' })
  ];
};
// a work order: keep its id and version after every step (each step changes the version)
const wo = (key, item, qty, label) => step('wo-' + key, 'prod', 'prod.woSave', { itemId: I(item), qty }, { label, keep: { ['wo_' + key]: 'id', ['wov_' + key]: 'version', ['won_' + key]: 'no' } });
const woStep = (key, action, who, extra, label, o) => step(action.replace('prod.', '') + '-' + key, who, action, Object.assign({ id: '$wo_' + key, version: '$wov_' + key }, extra || {}),
  Object.assign({ label }, o || {}, { keep: Object.assign({ ['wov_' + key]: 'version', ['wos_' + key]: 'status' }, (o && o.keep) || {}) }));

module.exports = [
  ...D.boms.flatMap(bom),
  // ---- shelf panels (sub-assembly), output in two parts, material taken by the bill
  wo('panel', 'Rack shelf panel 900 mm', 60, 'Production plans 60 shelf panels'),
  woStep('panel', 'prod.woRelease', 'prod', {}, 'Production releases the order; the store is told what to give'),
  woStep('panel', 'prod.output', 'prod', { good: 40, backflush: true }, 'First 40 panels made; material taken by the bill'),
  woStep('panel', 'prod.output', 'prod', { good: 20, backflush: true }, 'The last 20 panels', { expect: { vars: { wos_panel: 'completed' } } }),
  step('st-panel', 'storem', '@stock', { itemId: I('Rack shelf panel 900 mm') }, { label: 'Shelf panels in stock', keep: { panel_qty: 'qty' }, expect: { vars: { panel_qty: 60 } } }),
  step('st-cr08', 'storem', '@stock', { itemId: I('CR sheet 0.8 mm') }, { label: 'CR sheet 0.8 mm left', keep: { cr08_left: 'qty' },
    working: 'The bill takes 42 kg + 6 % waste = 44.52 kg for 10 panels; 60 panels take 267.12 kg; 2,500 − 267.12 = 2,232.88 kg.', expect: { vars: { cr08_left: 2232.88 } } }),
  // ---- racks: the store gives the material, one rack is rejected
  wo('rack5', 'Slotted angle rack 5-shelf', 10, 'Production plans 10 five-shelf racks'),
  woStep('rack5', 'prod.woRelease', 'prod', {}, 'Released', { keep: { rk_l0: 'lines.0.id', rk_p0: 'lines.0.plan', rk_l1: 'lines.1.id', rk_p1: 'lines.1.plan', rk_l2: 'lines.2.id', rk_p2: 'lines.2.plan', rk_l3: 'lines.3.id', rk_p3: 'lines.3.plan', rk_l4: 'lines.4.id', rk_p4: 'lines.4.plan' } }),
  woStep('rack5', 'prod.issue', 'store1', { lines: [0, 1, 2, 3, 4].map(i => ({ lineId: '$rk_l' + i, qty: '$rk_p' + i })) }, 'The store gives everything the bill asks for',
    { working: '50 panels, 16 × 1.03 × 10 = 164.8 kg angle, 408 bolts and 408 nuts (2 % spare), 10 cartons.' }),
  woStep('rack5', 'prod.output', 'prod', { good: 9, rejected: 1, reason: 'Weld crack on an upright' }, '9 racks made, 1 rejected (weld crack)', { expect: { vars: { wos_rack5: 'completed' } } }),
  step('st-rack5', 'storem', '@stock', { itemId: I('Slotted angle rack 5-shelf') }, { label: 'Five-shelf racks in stock', keep: { rack5_qty: 'qty' }, working: '6 opening + 9 made = 15.', expect: { vars: { rack5_qty: 15 } } }),
  step('st-panel2', 'storem', '@stock', { itemId: I('Rack shelf panel 900 mm') }, { label: 'Shelf panels left', keep: { panel_left: 'qty' }, working: '60 − 50 = 10.', expect: { vars: { panel_left: 10 } } }),
  // ---- almirahs: door panels first, then the almirahs
  wo('doors', 'Almirah door panel', 12, 'Production plans 12 almirah doors'),
  woStep('doors', 'prod.woRelease', 'prod', {}, 'Released'),
  woStep('doors', 'prod.output', 'prod', { good: 12, backflush: true }, '12 doors made', { expect: { vars: { wos_doors: 'completed' } } }),
  wo('alm2', 'Steel almirah 2-door', 5, 'Production plans 5 two-door almirahs'),
  woStep('alm2', 'prod.woRelease', 'prod', {}, 'Released'),
  woStep('alm2', 'prod.output', 'prod', { good: 5, backflush: true }, '5 almirahs made; ivory powder taken from its batch', { expect: { vars: { wos_alm2: 'completed' } } }),
  step('st-ivory', 'storem', '@stock', { itemId: I('Powder coat Ivory') }, { label: 'Ivory powder left', keep: { ivory_left: 'qty' }, working: '78 kg accepted − 5 × 1.5 kg = 70.5 kg.', expect: { vars: { ivory_left: 70.5 } } }),
  // ---- filing cabinets: drawers, then an order closed early
  wo('drawers', 'Drawer box 450 mm', 16, 'Production plans 16 drawer boxes'),
  woStep('drawers', 'prod.woRelease', 'prod', {}, 'Released'),
  woStep('drawers', 'prod.output', 'prod', { good: 16, backflush: true }, '16 drawer boxes made'),
  wo('cab', 'Filing cabinet 4-drawer', 6, 'Production plans 6 filing cabinets'),
  woStep('cab', 'prod.woRelease', 'prod', {}, 'Released'),
  woStep('cab', 'prod.output', 'prod', { good: 4, backflush: true }, '4 cabinets made'),
  woStep('cab', 'prod.close', 'prod', { reason: 'Customer cut the order to four' }, 'Production closes the order early with a reason', { expect: { vars: { wos_cab: 'closed' } } }),
  step('wip', 'accm', '@ledger', { key: 'ledger.wip' }, { label: 'Work in progress in the books', keep: { wip: 'balance' }, working: 'Every order is finished or closed, so nothing is left in work in progress: ₹0.', expect: { vars: { wip: 0 } } })
];
