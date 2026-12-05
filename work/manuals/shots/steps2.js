// More screenshots; some steps first change the data through the app's own actions (node side), in this order.
const fs = require('fs'), path = require('path');
module.exports = d => {
  const { T, I, V, P, R, ok, soft, ymd } = d;
  const ver = (t, id) => Store.get(t, id).version;
  const poNo = k => P[k] && Store.get('purchase.purchase_order', P[k].id).po_no;
  return [
    { id: 'req-phone', who: 'prod', go: 'requests', anchor: 's-1-1', title: 'Ask to buy on a phone', phone: true,
      act: async h => { await h.eval(() => openRequest()); await h.wait(1200); await h.eval(n => { const it = S.rq.items.filter(i => i.name === n)[0]; addReqLine(it.id); }, 'Packing boxes'); await h.fill('#rq_reason', 'Boxes for dispatch'); await h.fill('#rl_q0', 400); },
      hl: [['', 'Pick the item.', '#rq_add'], ['Quantity', 'How many, in the unit shown.'], ['Send', 'Send.']] },
    { id: 'quote-form', who: 'pexec', anchor: 's-3-1', title: 'Add a quote to a request',
      act: async h => { await h.eval(id => openRequest(id), R.gloves.id); await h.wait(1400); await h.tap('Add a quote', 1400); },
      hl: [['Vendor', 'The vendor who quoted.'], ['Rate', 'The rate for each line, before GST.'], ['Freight', 'Freight, when the vendor charges it: it counts in the landed cost.'], ['Save', 'Save the quote.']] },
    { id: 'rfq-new', who: 'pexec', go: 'rfqs', anchor: 's-3-2', title: 'Starting a new RFQ',
      act: async h => { await h.tap('New', 1200); },
      hl: [['New', 'New opens the request picker.'], ['New RFQ for a request', 'Pick the request: the RFQ form opens with its items, then tick the vendors and the reply-by date.']] },
    { id: 'pay-pick', who: 'acct', go: 'pay', anchor: 's-11-2', title: 'Paying one vendor: tick the bills',
      act: async h => { await h.tap('Periyar Steels', 1500); },
      hl: [['PS/2026/441', 'Tick the bills this payment settles.'], ['Amount', 'The amount paid.'], ['Bank transfer', 'How it was paid, and the reference.'], ['Save', 'Save the payment.']] },
    { id: 'register-run', who: 'head', go: 'registers', anchor: 'ch-12', title: 'A register opened: 10.01 Purchase order register',
      act: async h => { await h.tap('10.01 Purchase order register', 1600); },
      hl: [['From', 'Pick the dates and the filters: party, department, status.'], ['Find', 'Find shows the register.'], ['print', 'Print it.', 'button'], ['download', 'Download it for Excel.', 'button'], ['Total', 'Money columns are totalled at the foot.']] },
    { id: 'settings-find', who: 'sup', go: 'settings', anchor: 'ch-14', title: 'Finding a setting', maxH: 1200,
      act: async h => { await h.fill('#setq', 'quotes'); await h.wait(600); },
      hl: [['', 'Type a word: only the settings that hold it stay on screen.', '#setq'], ['Save', 'Save the change.']] },
    { id: 'verify', who: 'accMgr', anchor: 's-5-2', title: 'Verify: a new vendor waiting for Accounts',
      act: async h => { soft('new vendor', () => ok(api('parties.save', require('../../../tests/sim/lib.js').party({ name: 'Aluva Fasteners', gstin: '32AAACA7777F1Z7', phone: '9847100007', customer: false, vendor: true }), T.pexec), 'nv')); await h.go('verifyParties', 1600); await h.tap('Aluva Fasteners', 1400); },
      hl: [['Parties', 'What is waiting for you, by kind: parties, item tax rates, bank details.'], ['Aluva Fasteners', 'The party waiting to be checked.'], ['Open', 'Open the party to look at its details and documents.'], ['Verify', 'Verify once the checks are done; or send it back with a reason.']] },
    { id: 'lab', who: 'store', anchor: 's-8-2', title: 'Lab samples: a sample picked from a delivery',
      act: async h => {
        soft('receive resin', () => { const pend = ok(api('grn.pending', {}, T.store), 'gp'); const o = pend.find(x => x.no === poNo('resin')); const l = o.lines[0];
          const checks = l.checklist ? l.checklist.params.map(p => ({ paramId: p.id, observed: p.kind === 'number' ? 0.2 : 'pass' })) : [];
          ok(api('grn.create', { poId: P.resin.id, gateEntryId: o.gates[0].id, vendor_challan_no: 'KP/771', lines: [{ poLineId: l.id || l.poLineId, qty: 100, batch_no: 'ER-2611', checks }] }, T.store), 'grn r'); });
        await h.go('lab', 1500); },
      hl: [['Open samples', 'Samples picked from deliveries, waiting to be drawn.'], ['S-', 'Each sample has a code: the lab never sees the vendor.'], ['Seal number', 'The seal on the sample bag, and a witness.'], ['Sample drawn and sent', 'Sample drawn and sent: it goes to the lab.']] },
    { id: 'inspect', who: 'head', anchor: 's-8-1', title: 'Inspect goods',
      act: async h => {
        soft('inspector mode', () => { const s = ok(api('settings.list', {}, T.sup), 's').settings.find(x => x.key === 'purchase.inspection_by'); ok(api('settings.save', { key: s.key, version: s.version, value: 'inspector' }, T.sup), 'set'); });
        soft('boxes order', () => { const o = ok(api('po.get', { id: P.draft.id }, T.pexec), 'g').order; ok(api('po.save', { id: o.id, version: o.version, submit: true, vendorPartyId: V.pack.id, lines: o.lines.map(l => ({ item_id: l.item_id, qty: l.qty, rate: l.rate })) }, T.pexec), 'sub');
          for (let i = 0; i < 2; i++) soft('ap', () => { const l = ok(api('approvals.list', {}, T.head), 'al'); const a = (l.items || l)[0]; if (a) ok(api('approvals.decide', { stepId: a.stepId, version: a.version, decision: 'approve' }, T.head), 'd'); });
          const g = ok(api('po.get', { id: P.draft.id }, T.pexec), 'g').order; const ge = ok(api('gate.log', { poId: g.id, vehicle_no: 'KL09GH1111', challan_no: 'TP-D88' }, T.store), 'gate');
          ok(api('grn.create', { poId: g.id, gateEntryId: ge.result.id, vendor_challan_no: 'TP-D88', lines: [{ poLineId: g.lines[0].id, qty: 1000 }] }, T.store), 'grn b'); });
        await h.go('inspect', 1500); },
      hl: [['Packing boxes', 'The delivery waiting for inspection.'], ['Accepted', 'How many are accepted…'], ['Rejected', '…and how many rejected, with the reason.'], ['Save', 'Save: accepted goods go into stock; a return note is made for the rest.']] },
    { id: 'returns', who: 'store', anchor: 's-7-4', title: 'A return note for rejected goods',
      act: async h => {
        soft('inspect save', () => { const x = ok(api('inspect.pending', {}, T.head), 'ip'); const it = (x.pending || [])[0]; ok(api('inspect.save', { id: it.id, version: it.version, accepted: 950, rejected: 50, reason: 'Boxes crushed in the lorry' }, T.head), 'is'); });
        await h.go('returns', 1500); await h.tap('RN/', 1400); },
      hl: [['RN/', 'The return note number: give the printed note with the goods.'], ['Boxes crushed', 'What went back and why.'], ['Print', 'Print it for the driver.']] },
    { id: 'claims', who: 'head', go: 'claims', anchor: 's-8-3', title: 'Quality claims', hl: [['Open', 'Open claims, still with the vendor.'], ['New', 'New claim.']] },
    { id: 'debit-form', who: 'acct', go: 'debitNotes', anchor: 's-10-1', title: 'A new debit note', act: async h => { await h.tap('New', 1500); },
      hl: [['Vendor', 'Pick the vendor; its bills and receipts are then listed.'], ['Why', 'Why: goods sent back, rate difference, short supply, or other.']] },
    { id: 'freight-form', who: 'store', go: 'freight', anchor: 's-10-2', title: 'Pay freight on arrival', act: async h => { await h.tap('Pay freight', 1500); },
      hl: [['Receive goods', 'The goods receipt the freight is for.'], ['Transporter', 'The transporter, from the list or typed.'], ['Freight (before GST)', 'The freight, before GST.'], ['TDS', 'TDS, or the declaration of 10 or fewer vehicles.'], ['Pay freight', 'Pay freight.', 'button']] },
    { id: 'landed-form', who: 'acct', go: 'landed', anchor: 's-10-3', title: 'A transporter’s bill shared over the goods', act: async h => { await h.tap('New', 1500); },
      hl: [['Charge', 'What the bill is for: freight, insurance, customs duty, clearing and forwarding.'], ['Share over the goods', 'Share by value or by quantity.'], ['For these receipts', 'Tick the receipts it covers.'], ['Work out', 'Work it out shows each receipt’s share before you save.']] },
    { id: 'portal-home', who: false, anchor: 's-6-2', title: 'The vendor portal: what the vendor sees on their phone', phone: true,
      act: async h => {
        const url = ok(api('vendors.portalLink', { partyId: V.polymers.id }, T.pexec), 'link').url; const tok = /[?&]v=([A-Za-z0-9_\-]+)/.exec(url)[1];
        const shim = `<script>\n  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
        const f = path.join(process.env.SHOTS, 'portalv.html'); fs.writeFileSync(f, fs.readFileSync(path.join(__dirname, '../../../src/Portal.html'), 'utf8').replace("'<?= kind ?>'", "'v'").replace("'<?= token ?>'", "'" + tok + "'").replace('<script>', shim));
        await h.p.goto('file://' + f); await h.wait(1200); },
      hl: [['Statement of account', 'The vendor’s statement of account with you.'], ['RFQ/', 'RFQs waiting for the vendor’s quote.'], ['Send the quote', 'Send the quote.'], ['Your purchase orders', 'Orders to acknowledge, promise a date for, and bill.']] }
  ];
};
