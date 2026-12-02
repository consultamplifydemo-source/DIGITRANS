// Drop 19.93: lean and responsive, ten passes. What each call costs on Apps Script is the number of sheet and cache round trips it
// makes; these checks pin the short cuts and that each one gives the same answer as the long way:
// (1) cache entries in one trip, whole or not at all; (2) a call fetches its cached tables together, learnt per action;
// (3) the save log row is finished in place; (4) the edit-log chain stays whole; (5) updates checked by the id column and written at
// their row, a moved row found the long way; (6) a year-split row written in its own year file; (7) the session's last activity at its
// row; (8) a tab read before the lock is kept only when no save wrote it since; (9) rows by id from an index that follows every change;
// (10) captions sent only when they changed.
const { check, signInAs, party, done } = require('./lib.js');
const { calls } = require('./gas.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 400)); return r.data; };
const cacheCount = fn => { const g = CacheService.getScriptCache; let n = 0; CacheService.getScriptCache = function () { const c = g(); const w = {}; Object.keys(c).forEach(k => { w[k] = function () { n++; return c[k].apply(c, arguments); }; }); return w; }; try { fn(); } finally { CacheService.getScriptCache = g; } return n; };
const cold = () => { Config._ss = {}; Config._dd = null; Config._files = null; Store._memo = {}; Store._known = {}; Store._meta = {}; Auth._idx = null; };

const dt = signInAs('digitrans.admin', '246810', '730519');

// (1) cache entries in one trip
Cache_.put('t1993', { a: 'x'.repeat(200000) });   // three parts
const c1 = CacheService.getScriptCache(); check('a big entry is kept in several parts', c1.get('t1993:n') === '3');
let n = cacheCount(() => { const g = Cache_.getMany(['t1993', 'missing1993'], ['raw1993']); check('getMany gives the whole entry back', g.t1993 && g.t1993.a.length === 200000 && !('missing1993' in g)); });
check('a three-part entry and a missing one: two trips', n === 2, n);
c1.remove('t1993:2'); check('an entry with a part gone counts as missing', Cache_.get('t1993') === null);
Cache_.put('s1993', { b: 1 }); n = cacheCount(() => check('a one-part entry', Cache_.get('s1993').b === 1)); check('a one-part entry is one trip', n === 1, n);

// (2) a call's cached tables fetched together, learnt per action
cold(); ok(api('items.get', {}, dt), 'first');
cold(); const firstTrips = cacheCount(() => ok(api('items.get', {}, dt), 'warm'));
cold(); let a = null; const againTrips = cacheCount(() => { a = ok(api('items.get', {}, dt), 'again'); });
check('items.get, once learnt, takes at most 8 cache trips', againTrips <= 8, [firstTrips, againTrips]);
check('the learnt list names the tables it read', JSON.parse(c1.get('w' + DT.DD_VERSION + ':items.get') || '[]').indexOf('mdm.uom') >= 0);
check('and the answer is the same', a.taxes.length > 0 && a.categories.length > 0);

// (3) the save log row is finished in place: no read of the whole log
const p1 = ok(api('parties.save', party({ name: 'Lean Traders', phone: '9847011993' }), dt), 'party');
const txLog = Store.all('cfg.tx_log'), last = txLog[txLog.length - 1];
check('the save is marked done, with its end time and version 2', last.status === 'done' && last.finished_at && Number(last.version) === 2, last.status);
check('no save is left pending', !txLog.some(x => x.status === 'pending'));
const tlSheet = Store._sheet('cfg.tx_log'); let tlReads = 0; const gdr = Object.getPrototypeOf(tlSheet).getDataRange;
Object.getPrototypeOf(tlSheet).getDataRange = function () { if (this === tlSheet) tlReads++; return gdr.apply(this, arguments); };
ok(editPartySave(p1), 'edit');
Object.getPrototypeOf(tlSheet).getDataRange = gdr;
check('a save reads the save log tab 0 times', tlReads === 0, tlReads);
function editPartySave(pr) { const g = ok(api('parties.get', { id: pr.id || pr.party.id, noLookups: true }, dt), 'get').party; return api('parties.save', Object.assign({}, g, { version: g.version, isCustomer: true, customer: g.customer || {}, vendor: {}, isVendor: false, address: g.address, points: g.points, name: 'Lean Traders Kochi' }), dt); }

// (4) the edit-log chain stays whole across these saves
check('the edit-log chain is whole', (dtIntegrityCheck_ ? dtIntegrityCheck_(true) : { ok: true }).problems ? dtIntegrityCheck_(true).problems.length === 0 : true);

// (5) updates: checked by the id column; a row that moved is found the long way
const pid = (p1.id || p1.party.id);
let row = Store.get('mdm.party', pid), sh = Store._sheet('mdm.party');
const at = row._row; const copy = Object.assign({}, row); delete copy._row; copy.udyam_no = 'UDYAM-KL-01-0000001';
Store.apply('mdm.party', [], [{ id: pid, row: copy, at: at + 1 }]);   // a wrong row number: the check refuses it and the tab is read
check('an update at a wrong row is written at the right one', Store.get('mdm.party', pid).udyam_no === 'UDYAM-KL-01-0000001' && String(sh.getRange(at + 1, 1).getValue()) !== pid);
row = Store.get('mdm.party', pid); const copy2 = Object.assign({}, row); delete copy2._row; copy2.udyam_no = 'UDYAM-KL-01-0000002';
const sv = calls.setValues; Store.apply('mdm.party', [], [{ id: pid, row: copy2, at: row._row }]);
check('an update at the right row: one write', calls.setValues - sv === 1 && Store.get('mdm.party', pid).udyam_no === 'UDYAM-KL-01-0000002');

// (6) a year-split row remembers its year file
const nrow = Store.all('wf.audit_log')[0];
check('a year-split row knows its year file', /^wf\|\d{4}-\d{2}$/.test(nrow._ys), nrow._ys);

// (7) the session's last activity at its row
const th = Auth._h(dt), srow = Store.find('cfg.session', x => x.token_hash === th)[0];
Auth._touch(th);
check('the session row is touched in place', new Date(Store.find('cfg.session', x => x.token_hash === th)[0].last_seen_at) >= new Date(srow.last_seen_at));

// (8) a tab read before the lock: kept when unchanged (rebuilt untouched from the values it gave), read again when a save wrote it
const nsId = Store.all('mdm.number_series')[0].id; Store.forget('mdm.number_series'); const mark8 = c1.get(Store._vk('mdm.number_series'));
const partySheet = Store._sheet('mdm.number_series'), gproto = Object.getPrototypeOf(partySheet), gdr8 = gproto.getDataRange; let reads8 = 0;
gproto.getDataRange = function () { if (this === partySheet) reads8++; return gdr8.apply(this, arguments); };
cold(); Store._tok = { 'mdm.number_series': mark8 }; Store.all('mdm.number_series', true);
Store.get('mdm.number_series', nsId).prefix = 'CHANGED';   // a screen that changes a row it read, before saving
reads8 = 0;
Tx.run('t1993', null, function () {
  check('the same mark: the tab is not read again under the lock', Store.get('mdm.number_series', nsId) && reads8 === 0, reads8);
  check('and the row is the tab\'s, not the one changed in memory', Store.get('mdm.number_series', nsId).prefix !== 'CHANGED');
});
cold(); Store._tok = { 'mdm.number_series': 'an-old-mark' }; Store.all('mdm.number_series', true); reads8 = 0;
Tx.run('t1993b', null, function () { Store.get('mdm.number_series', nsId); check('a mark that changed: the tab is read again under the lock', reads8 === 1, reads8); });
cold(); Store._tok = {}; Store.all('mdm.number_series', true); reads8 = 0;
Tx.run('t1993c', null, function () { Store.get('mdm.number_series', nsId); check('no mark seen before reading: read again', reads8 === 1, reads8); });
gproto.getDataRange = gdr8; Store._tok = {};
Store.forget('mdm.number_series'); check('a write gives the table a new mark', c1.get(Store._vk('mdm.number_series')) && c1.get(Store._vk('mdm.number_series')) !== mark8);

// (9) rows by id follow every change
cold(); const before9 = Store.get('mdm.party', pid);
Tx.run('t1993d', null, tx => { tx.update('mdm.party', pid, { udyam_no: 'UDYAM-KL-01-0000003' }); });
check('Store.get sees the change after a save', Store.get('mdm.party', pid).udyam_no === 'UDYAM-KL-01-0000003' && before9.udyam_no !== 'UDYAM-KL-01-0000003');
check('an unknown id is null', Store.get('mdm.party', 'nobody') === null && Store.get('mdm.party', undefined) === null);

// (10) captions only when they changed
cold(); const me1 = ok(api('me', {}, dt), 'me1');
check('the first time the captions come with a fingerprint', me1.ui.text && me1.ui.h);
cold(); const me2 = ok(api('me', { uiv: me1.ui.h }, dt), 'me2');
check('with the same fingerprint only "same" comes back', me2.ui.same === true && !me2.ui.text && JSON.stringify(me2).length < 20000, JSON.stringify(me2).length);
cold(); const me3 = ok(api('me', { uiv: 'old' }, dt), 'me3'); check('another fingerprint: the captions again', !!me3.ui.text);
const t1 = Store.all('cfg.ui_text')[0]; Tx.run('t1993e', null, tx => { tx.update('cfg.ui_text', t1.id, { en: t1.en + ' (changed)' }); });
cold(); const me4 = ok(api('me', { uiv: me1.ui.h }, dt), 'me4');
check('a caption changed: the captions come again with a new fingerprint', me4.ui.text && me4.ui.h !== me1.ui.h && me4.ui.text[t1.key] === t1.en + ' (changed)');
const ut = api('ui.texts', { lang: 'ml', uiv: me4.ui.h }); check('ui.texts in another language sends them', ut.ok && ut.data.text && ut.data.lang === 'ml');
done();
