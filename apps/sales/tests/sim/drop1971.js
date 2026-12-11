// Drop 19.71: commission for outside agents and by item. In November: Asha sells rope ₹1,000 and cable ₹2,000 to Sharma (brought by the
// agent Kerala Agencies) and rope ₹2,000 to Verma (no agent). Plan: 5 % on the rest, cable at its own 10 %. By hand:
// Asha: rest 3,000 × 5 % = 150 + cable 2,000 × 10 % = 200 → ₹350 on ₹5,000; the agent: rest 1,000 × 5 % = 50 + 200 → ₹250 on ₹3,000.
// Approved: ₹350 to commission payable for the staff; the agent's ₹250 is a draft expense bill COM/2026-11 for Accounts.
// Sales app: the agent's commission is listed and downloaded for Accounts, who book and pay it (no expense bill: vouchers are Accounts),
// so the expense-bill checks are removed (marked below) and the page downloads the agents' CSV of the real month.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = ymd => { shift = new Real(ymd + 'T10:00:00+05:30').getTime() - Real.now(); };
at('2026-11-20');
const { check, signInAs, party, editParty, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const s = sales19('1971'), { ok, tok, rope } = s;
let dt = s.dt;
ok(api('modules.apply', { changes: [{ code: 'COM', on: true }] }, dt), 'COM on');
const err = (r, f) => !r.ok && (f ? (r.errors || []).some(e => e.field === f) : true);
const gmU = ok(api('users.save', { name: 'Gita', login: 'gm1971@demo.in', roles: ['GM'] }, dt), 'gm'); tok.gm = signInAs('gm1971@demo.in', gmU.tempPin, '693971'); s.pin.gm = '693971';
ok(api('users.save', { name: 'Bina', login: 'bina1971@demo.in', roles: ['SALES_EXEC'] }, dt), 'bina');
const asha = Store.find('mdm.user', u => u.display_name === 'Asha')[0].id;
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const cable = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Cable', hsn_sac: '8544', rate: 500 }, dt), 'cable').item;
ok(api('items.verifyTax', { id: cable.id, version: cable.version }, tok.acct), 'v'); ok(api('items.opening', { id: cable.id, qty: 100, unit_cost: 200 }, tok.store), 'o');
check('dictionary: agents on customers, orders and plans; rates by item', Config.table('mdm.customer').cols.some(c => c.n === 'agent_party_id') && Config.table('sales.sales_order').cols.some(c => c.n === 'agent_party_id') && Config.table('sales.commission_plan').cols.some(c => c.n === 'item_rates'));   // Sales app: the dictionary is sales-1.0 (no dd number to compare) and commission_line.voucher_id (the agent's expense bill) is not kept

// ---- the agent, on the customer
const agent = ok(api('parties.save', party({ name: 'Kerala Agencies', phone: '9847071101', customer: false, vendor: true }), dt), 'agent').party;
const other = ok(api('parties.save', party({ name: 'Plain Buyer', phone: '9847071102' }), tok.exec), 'not a vendor').party;
let r = editParty(tok.exec, s.cust.partyId, x => { x.customer.agent_party_id = other.id; });
check('an agent must be a vendor', err(r, 'agent_party_id'), r.errors);
r = editParty(tok.exec, s.cust.partyId, x => { x.customer.agent_party_id = s.cust.partyId; });
check('a customer is not its own agent', err(r, 'agent_party_id'));
ok(editParty(tok.exec, s.cust.partyId, x => { x.customer.agent_party_id = agent.id; }), 'agent set');
check('Sharma is brought by Kerala Agencies; the party form lists agents', ok(api('parties.get', { id: s.cust.partyId }, tok.exec), 'g').party.customer.agent_party_id === agent.id && ok(api('parties.get', {}, tok.exec), 'lk').agents.some(a => a.id === agent.id));
ok(editParty(tok.exec, s.cust.partyId, x => { x.customer.credit_limit = 900000; }), 'saving again keeps the agent');
check('saving the customer without the agent keeps it', Store.find('mdm.customer', c => c.party_id === s.cust.partyId)[0].agent_party_id === agent.id);
const verma = s.customer('Verma', '9847071103');

// ---- November's sales
const sellIt = (item, qty, c) => { const so = ok(api('orders.save', { customerId: c.id, lines: [{ item_id: item.id, qty }], confirm: true }, tok.exec), 'so').order; ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty }] }, tok.store), 'd'); ok(api('invoices.create', { orderId: so.id }, dt), 'inv'); return so; };
const so1 = sellIt(rope, 10, s.cust); sellIt(cable, 4, s.cust); sellIt(rope, 20, verma);
check('a new order of Sharma takes the agent; Verma\'s has none', Store.get('sales.sales_order', so1.id).agent_party_id === agent.id && Store.find('sales.sales_order', o => o.customer_party_id === verma.partyId)[0].agent_party_id === '');

// ---- the plan
const PL = o => api('comm.plan', Object.assign({ name: 'Sales 2026', people: [asha], agents: [agent.id], basis: 'billed', way: 'parts', from: '2026-11-01', slabs: [{ from: 0, pct: 5 }], itemRates: [{ kind: 'item', id: cable.id, pct: 10 }] }, o), tok.exec);
check('a person or an agent is needed', err(PL({ people: [], agents: [] }), 'people'));
check('an item rate above 50 % is refused', err(PL({ itemRates: [{ kind: 'item', id: cable.id, pct: 60 }] }), 'rate0'));
check('an item twice is refused', err(PL({ itemRates: [{ kind: 'item', id: cable.id, pct: 10 }, { kind: 'item', id: cable.id, pct: 8 }] }), 'rate1'));
check('a vendor that is not there is left out: then nobody, refused', err(PL({ people: [], agents: ['nope'] }), 'people'));
const home = ok(PL({}), 'plan');
const pl = home.plans[0];
check('the plan keeps the agent and the cable at 10 %', pl.agents[0].name === 'Kerala Agencies' && pl.itemRates[0].name === 'Cable' && pl.itemRates[0].pct === 10 && home.agents.some(a => a.id === agent.id) && home.items.some(i => i.id === cable.id));
check('an agent in one plan at a time', err(PL({ name: 'Other', people: [], from: '2026-11-15' }), 'agents'));
check('a plan of item rates alone needs no slabs', ok(api('comm.plan', { name: 'Cable only', agents: [], people: [Store.find('mdm.user', u => u.display_name === 'Bina')[0].id], basis: 'billed', way: 'parts', from: '2026-11-01', slabs: [], itemRates: [{ kind: 'item', id: cable.id, pct: 3 }] }, tok.exec), 'p2').plans.length === 2);
// a category rate counts for every item in it and below; the item's own rate wins
const ropeCat = Store.get('mdm.item', rope.id).item_category_id, rateOf = dtComRateOf_([{ kind: 'category', id: ropeCat, pct: 3 }, { kind: 'item', id: cable.id, pct: 10 }]);
check('category rate for rope (3 %); the cable\'s own 10 %', rateOf(rope.id) === 3 && rateOf(cable.id) === 10);

// ---- December: November worked out
at('2026-12-02'); Store._memo = {};
const relog = k => { tok[k] = ok(api('auth.signIn', { login: k === 'gm' ? 'gm1971@demo.in' : s.login(k), secret: s.pin[k] }), k).token; };
dt = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '730519' }), 'dt').token; ['exec', 'acc', 'acct', 'store', 'gm'].forEach(relog);
let run = ok(api('comm.calc', { period: '2026-11' }, tok.exec), 'calc');
const la = run.lines.find(l => l.who === 'Asha'), lg = run.lines.find(l => l.agent);
check('Asha: ₹350 on ₹5,000 (cable ₹2,000 at its own rate = ₹200)', la && la.total === 350 && la.base === 5000 && la.itemBase === 2000 && la.itemAmount === 200, la);
check('Kerala Agencies: ₹250 on Sharma\'s ₹3,000, listed as an agent', lg && lg.who === 'Kerala Agencies' && lg.total === 250 && lg.base === 3000 && lg.itemAmount === 200, lg);
check('the month: ₹600 + Meera\'s cable-only ₹60 = ₹660, of which ₹250 for the agent', run.total === 600 && run.agentTotal === 250 && run.staffTotal === 350, [run.total, run.agentTotal]);
r = ok(api('comm.adjust', { lineId: lg.id, version: run.version, adjust: 50, note: 'Extra for a new account' }, tok.exec), 'adj');
check('an agent\'s line can be adjusted: ₹300', r.lines.find(l => l.agent).total === 300 && r.agentTotal === 300 && r.total === 650);
run = ok(api('comm.calc', { period: '2026-11' }, tok.exec), 'again');
check('worked out again, the adjustment stays', run.lines.find(l => l.agent).total === 300);
const payable0 = Store.find('fin.journal_line', l => l.ledger_id === Ledger.setting(Auth.user(tok.acc), 'ledger.commission_payable')).reduce((t, l) => t + Number(l.credit || 0) - Number(l.debit || 0), 0);
run = ok(api('comm.approve', { id: run.id, version: run.version }, tok.gm), 'approve');
const payable1 = Store.find('fin.journal_line', l => l.ledger_id === Ledger.setting(Auth.user(tok.acc), 'ledger.commission_payable')).reduce((t, l) => t + Number(l.credit || 0) - Number(l.debit || 0), 0);
check('approved: ₹350 for the staff to commission payable (not the agent\'s ₹300)', Math.round((payable1 - payable0) * 100) / 100 === 350, payable1 - payable0);
// Sales app: removed, Accounts: the GM cannot raise vouchers so Accounts is offered Make the agents' bills; the agent's ₹300 is a draft expense
// bill COM/2026-11 on Sales commission; made once; posted, the agent is owed ₹300 under Pay vendors. Here the run lists the agent for Accounts:
check('the run lists the agent\'s ₹300 apart from the staff (₹350), for Accounts to book', run.agentTotal === 300 && run.lines.filter(l => l.agent).length === 1 && run.lines.find(l => l.agent).total === 300 && !('voucher' in run.lines.find(l => l.agent) && run.lines.find(l => l.agent).voucher), run.lines.find(l => l.agent));
run = ok(api('comm.run', { id: run.id }, tok.acc), 'r');
r = ok(api('comm.pay', { id: run.id, version: run.version, bankId: run.banks[0].id, ref: 'NEFT-COM' }, tok.acc), 'pay');
const paidJ = Store.get('fin.journal_entry', Store.get('sales.commission_run', run.id).pay_journal_id);
check('paying the month pays the staff\'s ₹350 only', Store.find('fin.journal_line', l => l.journal_entry_id === paidJ.id && Number(l.debit) === 350).length === 1);
check('Asha is told; the agent gets no staff notice', Store.find('wf.notification', n => n.recipient_id === asha && /commission for 2026-11 is approved: ₹350/.test(n.body)).length === 1);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, stock and edit log agree', ic.issues === 0, ic); }

// ---- the screens, on a phone in Malayalam
const uikit = require('./uikit.js');
(async () => {
  ok(api('user.language', { lang: 'ml' }, tok.exec), 'ml');
  const k = await uikit('1971');
  await k.signIn(s.login('exec'), s.pin.exec); await k.go('commission', 2000);
  await k.p.evaluate(() => cmPlan(0)); await k.wait(400);
  let t = await k.p.textContent('#modal');
  k.expect('the plan shows Agents and Rates by item or category (Malayalam)', t.includes('ഏജന്റുമാർ') && t.includes('ഇനം അല്ലെങ്കിൽ വിഭാഗം അനുസരിച്ചുള്ള നിരക്ക്') && await k.p.inputValue('#cr_p0') === '10');
  k.expect('the plan form fits a phone', await k.fits()); await (await k.p.$('#modal')).screenshot({ path: require('path').join(__dirname, 'a1971-1-plan.png') });
  await k.p.evaluate(() => closeModal());
  await k.p.evaluate(id => cmOpen(id), run.id); await k.wait(1500);
  t = await k.text();
  k.expect('the month lists the agent and the download of the agents\' commission (no expense bill: Sales app)', t.includes('Kerala Agencies') && t.includes('ഏജന്റ്') && !!(await k.p.$('#cm_agcsv')));
  // the real month's agents' CSV, as the button downloads it
  const [dl] = await Promise.all([k.p.waitForEvent('download'), k.p.click('#cm_agcsv')]);
  const csvT = require('fs').readFileSync(await dl.path(), 'utf8').replace(/^\uFEFF/, '').split('\r\n');
  k.expect('the agents\' CSV: agents-commission-2026-11-<date>, one row, Kerala Agencies on ₹3,000: ₹250 (₹200 at own rates) + ₹50 = ₹300', /^agents-commission-2026-11-\d{4}-\d\d-\d\d\.csv$/.test(dl.suggestedFilename()) && csvT.filter(Boolean).length === 2 && csvT[1] === 'Kerala Agencies,3000,250,200,50,300', [dl.suggestedFilename(), csvT.slice(1)]);
  k.expect('the month fits a phone', await k.fits()); await k.shot('2-run');
  await k.p.evaluate(id => openParty(id), s.cust.partyId).catch(() => {}); await k.wait(1500);
  k.expect('the customer shows its agent', (await k.p.$('#cu_agent_party_id')) && await k.p.inputValue('#cu_agent_party_id') === agent.id);
  done(); await k.done();
})();
