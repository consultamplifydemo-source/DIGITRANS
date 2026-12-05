// Drop 23 on the hosted test copy: quick-buy.js without the clock. The test copy cannot move its clock, so emergency C's bill is entered
// on time (the late bill, the block and lifting it are proven on the simulator by quick-buy.js), every bill is dated today, and the
// ledgers are read before and after (the test copy already holds the manufacturing pack's books): compare the readings by hand.
const base = require('./quick-buy.js'), { day } = require('../lib/dates.js');
const drop = ['night', 'late', 'c-again', 'c-unb3', 'c-unb'];
const ledgers = { owed: 'ledger.employee_purchases', cgst: 'ledger.cgst_input', sgst: 'ledger.sgst_input' };
const before = Object.keys(ledgers).map(k => ({ id: k + '-0', as: 'omana.qb@scenario.test', do: '@ledger', with: { key: ledgers[k] }, keep: { [k + '0']: 'balance' }, label: 'Read ' + k + ' before the quick purchases' }));
const steps = [];
base.steps.forEach(s => {
  if (drop.indexOf(s.id) >= 0) return;
  s = JSON.parse(JSON.stringify(s));
  if (s.with && s.with.billDate) s.with.billDate = day(0);
  if (s.id === 'c-bill') { s.expect = { vars: { lateC: false, blkC: false } }; s.label = 'Mini enters the bill the same day'; s.working = 'within quick.bill_hours 24: not late'; }
  if (s.do === '@ledger') { s.working = (s.working ? s.working + '; ' : '') + 'compare with the reading before'; delete s.expect; }
  if (s.id === 'reg') s.with.to = day(0);
  if (s.id === 'c-review') s.label = 'Prakash, the Purchase head, reviews it';
  if (s.id === 'p-sup') {   // the test copy has a chart already, and only one position may report to nobody
    steps.push({ id: 'chart', as: 'omana.qb@scenario.test', do: 'orgchart.get', with: {}, keep: { topPos: 'nodes[reportsTo=].id' }, label: 'The owner opens the org chart: the position at the top' });
    s.with.reportsTo = '$topPos'; s.label += ', under the top of the chart';
  }
  steps.push(s);
  if (s.id === 'tax') steps.push(...before);   // after the people exist (the owner signs in for the readings)
});
module.exports = Object.assign({}, base, { title: base.title + ' (test copy, no clock)', target: 'test', why: undefined,
  story: base.story.replace(/At 10:30 pm the next day /, '').replace(/but enters the bill 25 hours later: it is taken, marked late, and she is blocked until a senior \(L2\) lifts it; /, 'and enters the bill the same day; '), steps });
