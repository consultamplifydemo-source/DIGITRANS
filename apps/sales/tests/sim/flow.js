require('./run.js'); // runs setup
const G = global.__G;
const fs = require('fs'), vm = require('vm');
['Core.gs','Api.gs','Common.gs','Sales.gs'].forEach(f => vm.runInThisContext(fs.readFileSync(__dirname + '/../../src/' + f, 'utf8')));   // Sales app: no Parts.gs (products and parts are the full system's)
const show = (n, r) => console.log(n, JSON.stringify(r).slice(0, 260));
let r = api('auth.signIn', { login: 'digitrans.admin', secret: '111111' }); show('wrong pin', r);
r = api('auth.signIn', { login: 'DigiTrans.Admin', secret: '246810' }); show('right pin', r);
let tok = r.data.token;
show('me before change', api('me', {}, tok));
show('weak pin', api('auth.changeSecret', { secret: '111111', confirm: '111111' }, tok));
show('change', api('auth.changeSecret', { secret: '730519', confirm: '730519' }, tok));
r = api('me', {}, tok); show('me', { tiles: r.data && r.data.tiles.map(t => t.a), waiting: r.data && r.data.waiting, lang: r.data && r.data.lang, isDT: r.data && r.data.isDigiTrans });
show('lang ml', (x => x.ok && x.data.icons.order)(api('user.language', { lang: 'ml' }, tok)));
r = api('modules.list', {}, tok); show('modules', { n: r.data.modules.length, on: r.data.modules.filter(m => m.on).map(m => m.code).join(',') });
show('switch off C1 (mandatory)', api('modules.switch', { code: 'C1', on: false }, tok));
// Sales app: EXP (expiry) is not in the app (batches are Purchase & Stores)
show('switch off C3 (needed by?)', api('modules.switch', { code: 'C3', on: false }, tok).errors);   // Sales app: nothing needs X1 here (EXP is not in the app), C3 is needed by C9, X4, X10, POS, DMS
show('switch off POS', (x => x.ok ? x.data.modules.find(m => m.code === 'POS').on : x)(api('modules.switch', { code: 'POS', on: false }, tok)));   // Sales app: every module starts on, so POS is switched off (the full system switches it on)
r = api('users.save', { name: 'Ravi Client Admin', login: 'Ravi@demo.in', lang: 'hi', roles: ['CLIENT_SUPER'] }, tok); show('add client super', r);
const pin = r.data.tempPin;
r = api('users.save', { name: 'Asha Sales', login: '9876543210', roles: ['SALES_EXEC'] }, tok); show('add sales', r);
show('users', api('users.list', {}, tok).data.users.map(u => u.login + ':' + u.roles.join('/')));
// client super signs in
r = api('auth.signIn', { login: 'ravi@demo.in', secret: pin }); let t2 = r.data.token;
api('auth.changeSecret', { secret: '482916', confirm: '482916' }, t2);
show('client super tiles', api('me', {}, t2).data.tiles.map(t => t.a));
show('client super switches POS (must be refused)', api('modules.switch', { code: 'POS', on: true }, t2));
show('client super module list: only modules on, cannot switch', (x => ({ n: x.modules.length, allOn: x.modules.every(m => m.on), canSwitch: x.canSwitch }))(api('modules.list', {}, t2).data));
show('client super sees role names', api('users.list', {}, t2).data.roles.map(r => r.name));
const dtId = api('users.list', {}, tok).data.users.find(u => u.protected).id;
show('client super sees DT user?', api('users.list', {}, t2).data.users.map(u => u.login));
show('client super edits DT user', api('users.save', { id: dtId, name: 'x', login: 'x', roles: [] }, t2));
show('client super resets DT pin', api('users.resetPin', { id: dtId }, t2));
show('client super grants DT_SUPER', api('users.save', { name: 'Evil', login: 'evil@x', roles: ['DT_SUPER'] }, t2));
show('company save no pan', api('company.save', { legal_name: 'Amplify Demo Traders Pvt Ltd', pan: '', version: 1 }, t2));
show('company save', (x => x.ok ? x.data.pan : x)(api('company.save', { legal_name: 'Amplify Demo Traders Pvt Ltd', pan: 'ABCDE1234F', pin_code: '682018', version: 1 }, t2)));
show('company stale version', api('company.save', { legal_name: 'Z', version: 1 }, t2));
// sales exec
r = api('auth.signIn', { login: '9876543210', secret: api('users.resetPin', { id: api('users.list', {}, tok).data.users.find(u => u.login === '9876543210').id }, tok).data.tempPin }); let t3 = r.data.token;
show('sales before change', api('me', {}, t3));
api('auth.changeSecret', { secret: '193746', confirm: '193746' }, t3);
show('sales tiles', api('me', {}, t3).data.tiles.map(t => t.a));
show('sales opens modules', api('modules.list', {}, t3));
for (let i = 0; i < 5; i++) r = api('auth.signIn', { login: '9876543210', secret: '000000' });
show('5 wrong', r); show('then right', api('auth.signIn', { login: '9876543210', secret: '193746' }));
r = api('editlog.list', {}, tok); show('edit log', { n: r.data.length, last: r.data.slice(0, 3).map(x => x.seq + ' ' + x.action + ' ' + x.table) });
// hash chain check
const log = G.files[Object.keys(G.files).find(k => G.files[k].name.startsWith('sales_wf_'))].ss.getSheetByName('audit_log');
const rows = log.data.slice(1), h = log.data[0];
let ok = true; for (let i = 1; i < rows.length; i++) if (rows[i][h.indexOf('prev_hash')] !== rows[i - 1][h.indexOf('row_hash')]) ok = false;
console.log('chain ok', ok, 'rows', rows.length, 'seq gapless', rows.every((r, i) => r[h.indexOf('seq')] === i + 1));
show('sign out', api('auth.signOut', { token: t3 }, t3)); show('after sign out', api('me', {}, t3));
const pan = G.files[Object.keys(G.files).find(k => G.files[k].name === 'sales_mdm')].ss.getSheetByName('company'); const ph = pan.data[0];
const sealed = pan.data[1][ph.indexOf('pan')]; console.log('pan stored', sealed.slice(0, 20), 'decrypts to', Crypto.dec(sealed));
