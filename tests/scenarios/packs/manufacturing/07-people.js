// 7. People: the factory's designations and positions, 12 workers on shifts A and B, today's attendance marked by HR.
const { D, step, importRows } = require('./steps.js');
const { day } = require('../../lib/dates.js');
const { mobile } = require('../../lib/ids.js');
const dmy = ymd => ymd.split('-').reverse().join('-');
const workers = [['Suresh', 'Babu', 'Welder'], ['Manoj', 'Kumar', 'Welder'], ['Anil', 'Thomas', 'Welder'], ['Rajesh', 'Nair', 'Fitter'], ['Vijayan', 'P', 'Fitter'],
  ['Shibu', 'George', 'Powder coating operator'], ['Prakash', 'M', 'Powder coating operator'], ['Sajan', 'Mathew', 'Press operator'], ['Dileep', 'K', 'Press operator'],
  ['Rahul', 'Raj', 'Helper'], ['Arun', 'Das', 'Helper'], ['Sini', 'Varghese', 'Packer']];
const titles = [...new Set(workers.map(w => w[2]))];
module.exports = [
  ...importRows('desig', 'hr', 'designations', [{ title: 'Shop supervisor', department: 'D5', level: 'L3' }].concat(titles.map(t => ({ title: t, department: 'D5', level: 'L4' }))), 'HR imports the factory designations'),
  ...importRows('pos', 'hr', 'positions', [{ designation: 'Shop supervisor', title: 'Shop supervisor', headcount: '1' }]
    .concat(titles.map(t => ({ designation: t, title: t, reports_to: 'Shop supervisor', headcount: String(workers.filter(w => w[2] === t).length + 1) }))), 'HR imports the positions on the org chart'),
  step('chart', 'gm', 'orgchart.get', {}, { label: 'The GM opens the org chart: the new positions wait for opening',
    keep: Object.assign({ pos_sup: 'nodes[title=Shop supervisor&status=draft].id' }, ...titles.map(t => ({ ['pos_' + D.slug(t)]: 'nodes[title=' + t + '&status=draft].id' }))) }),
  ...['Shop supervisor'].concat(titles).map(t => step('open-' + D.slug(t), 'gm', 'positions.approve', { id: t === 'Shop supervisor' ? '$pos_sup' : '$pos_' + D.slug(t) }, { label: 'The GM opens the position ' + t })),
  ...importRows('emp', 'hr', 'employees', workers.map(([f, l, t], i) => ({ first_name: f, last_name: l, position: t, employment_type: 'permanent', join_date: dmy(day(-400 + i * 20)),
    mobile: mobile(f + l), gender: f === 'Sini' ? 'female' : 'male', attendance_mode: 'fixed_site', shift: i % 2 ? 'B' : 'A', probation_days: '180' })), 'HR imports the 12 factory workers'),
  step('emps', 'hr', 'employees.list', {}, { label: 'HR opens the employee list', keep: { e_suresh: 'rows[name=Suresh Babu].id', e_manoj: 'rows[name=Manoj Kumar].id', e_sini: 'rows[name=Sini Varghese].id', staff: 'counts.current' } }),
  step('att-suresh', 'hr', 'att.mark', { employeeId: '$e_suresh', date: day(0), in: '06:00', out: '14:10', status: 'present', reason: 'The punching phone is not set up yet' }, { label: 'HR marks Suresh present on shift A, 06:00 to 14:10' }),
  step('att-manoj', 'hr', 'att.mark', { employeeId: '$e_manoj', date: day(0), in: '14:00', status: 'present', reason: 'The punching phone is not set up yet' }, { label: 'HR marks Manoj in at 14:00 on shift B' }),
  step('att-sini', 'hr', 'att.mark', { employeeId: '$e_sini', date: day(0), status: 'absent', reason: 'Informed sick by phone' }, { label: 'HR marks Sini absent' })
];
