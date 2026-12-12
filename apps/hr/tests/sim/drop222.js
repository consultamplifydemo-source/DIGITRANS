// Drop 22.2: what the DigiTrans account does is seen only by DigiTrans (CLAUDE.md rule 6, decided again 4 Dec 2026). Every client user,
// the client's Super admin included, sees "System" in its place: in the audit trail register (10.13, also its PDF), a batch's history and who
// held it, the Excel import log, notices that name who acted (and the Audit room trail that repeats them), and any other answer.
// The DigiTrans account still sees its own name.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const dtRow = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], NAME = dtRow.display_name, LOGIN = dtRow.login;
// HR app: the people are the system roles that work in HR, Accounts and management (the sales, purchase and stores roles open nothing here)
const roles = ['CLIENT_SUPER', 'SYS_ADMIN', 'OWNER', 'ACC_MGR', 'ACCOUNTANT', 'CASHIER', 'GM', 'HR_MGR', 'HR_EXEC'];
const people = roles.map((r, i) => ({ role: r, tok: addUser(dt, 'Person ' + r, 'p222_' + i + '@demo.in', [r]) }));
const shows = d => { const s = JSON.stringify(d); return s.includes(NAME) || s.includes(LOGIN); };

// ---- the DigiTrans account at work (HR app: an employee it hires with bank details, whose notice to the bank checkers names who
// changed them; a position; an Excel import. The batch, the item whose tax Accounts checks and the service item are Purchase's and
// Sales' records, call 9)
const site = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, dt), 'site').rows.find(x => x.name === 'Head office').id;
const des = ok(api('designations.save', { title: 'Office Assistant', dept: 'D1', level: 'L4' }, dt), 'des').rows.find(x => x.title === 'Office Assistant' && !/^JR-/.test(x.code)).id;
const pos = ok(api('positions.save', { designationId: des, headcount: 2, siteId: site }, dt), 'pos').saved.id;
const emp = ok(api('employees.save', { type: 'permanent', joined: '2026-04-01', giveAccess: false, att: { mode: 'not_tracked' }, first: 'Press', last: 'Operator', positionId: pos, phone: '9847022201', bank: '123456789012', ifsc: 'SBIN0001234' }, dt), 'emp').employee;
ok(api('imports.run', { kind: 'designations', rows: [{ title: 'Leak test designation', department: 'D3', level: 'L4' }] }, dt), 'import');
check('the DigiTrans account did the work (edit log rows by it)', Store.all('wf.audit_log', true).filter(a => a.user_id === dtRow.id).length > 5);

// ---- each place, as every client user who may open it
const probe = (label, a, p, needSome) => {
  const allowed = [], shown = [];
  people.forEach(pp => { const r = api(a, p, pp.tok); if (r.ok) { allowed.push(pp.role); if (shows(r.data) || shows(r.notes || []) ) shown.push(pp.role); } });
  check(label + ': hidden from every client user (' + allowed.length + ' may open it)', (!needSome || allowed.length > 0) && !shown.length, { allowed, shown });
};
probe('audit trail register 10.13', 'registers.run', { id: 'audit' }, true);
probe('the employee\'s history (HR app: in place of the batch page)', 'history.get', { table: 'mdm.employee', id: emp.id }, true);
probe('Excel import log', 'imports.log', {}, true);
// HR app: the Audit room is Finance's
probe('edit log', 'editlog.list', {}, true);
probe('edit log searched for the name', 'editlog.list', { q: 'digitrans' }, true);
const sup = people.find(p => p.role === 'CLIENT_SUPER').tok;
const r1 = api('registers.run', { id: 'audit' }, sup);
check('the register still lists the work, as System', r1.ok && JSON.stringify(r1.data).includes('System'), r1.ok ? '' : r1);
// HR app: the register's PDF (registers.pdf) is not here; its Excel is built in the page from registers.run, checked above

// notices: the one about the bank details names who changed them
const notes = Store.all('wf.notification', true).filter(n => /Check the bank details of Press/.test(n.body || ''));
check('the bank-check notice was sent', notes.length > 0);
check('its text says System, never the DigiTrans account', notes.every(n => !String(n.body).includes(NAME)), notes.map(n => n.body));
probe('notices list', 'notices.list', {}, true);

// ---- the DigiTrans account still sees itself
const own = api('registers.run', { id: 'audit' }, dt);
check('the DigiTrans account sees its own name in the register', own.ok && JSON.stringify(own.data).includes(NAME));
const ownHist = api('history.get', { table: 'mdm.employee', id: emp.id }, dt);
check('… and in the employee\'s history', ownHist.ok && JSON.stringify(ownHist.data).includes(NAME));
done();
