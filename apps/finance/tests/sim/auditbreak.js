// 9 Dec 2026: a break in the edit-log chain left by a lost write (the test copy's row 3739 of 7 Dec 2026) is accepted by the script's owner,
// without rewriting the log; checks then pass it, but nothing else. Also: every discount box and line says "Discount".
const fs = require('fs'), path = require('path');
const { check, signInAs, addUser, done } = require('./lib.js');
const dt = signInAs('digitrans.admin', '246810', '730519');
for (let i = 0; i < 4; i++) addUser(dt, 'Person ' + i, 'p' + i + 'ab@demo.in', ['STAFF']);
const owner = { getEmail: () => 'owner@demo.in' };
global.Session = { getEffectiveUser: () => owner, getActiveUser: () => owner };
const log = () => { Store.forget('wf.audit_log'); Store._memo = {}; return Store.all('wf.audit_log', true).slice().sort((a, b) => dtNum_(a.seq) - dtNum_(b.seq)); };
const put = (o, ch) => { const row = Object.assign({}, o, ch); delete row._ys; Store.apply('wf.audit_log', [], [{ id: o.id, row: Object.assign({}, o, ch) }]); Store.forget('wf.audit_log'); };
check('the chain is whole to begin with', dtAuditChain_(true).valid, dtAuditChain_(true));
// a save whose rows were lost: the next row points at a hash no row has, and is itself consistent
let rows = log(); const victim = rows[rows.length - 6];
const lost = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'lost', Utilities.Charset.UTF_8));
const v2 = Object.assign({}, victim, { prev_hash: lost }); v2.row_hash = dtRowHash_(v2);
put(victim, { prev_hash: lost, row_hash: v2.row_hash });
// the rows written after it follow it, as they did on the test copy
rows = log();
for (let i = 1; i < rows.length; i++) if (dtNum_(rows[i].seq) > dtNum_(victim.seq)) { const r = Object.assign({}, rows[i], { prev_hash: rows[i - 1].row_hash }); r.row_hash = dtRowHash_(r); put(rows[i], { prev_hash: r.prev_hash, row_hash: r.row_hash }); rows = log(); }
const bad = dtAuditChain_(true);
check('the check finds the break', !bad.valid && /does not follow/.test(bad.problem), bad);
const rep = JSON.parse(auditChainBreaks());
check('the report lists exactly that break, pointing at no row', rep.breaks.length === 1 && rep.breaks[0].kind === 'follow' && rep.breaks[0].seq === dtNum_(victim.seq) && rep.breaks[0].prevIsSomeRow === false && !rep.breaks[0].accepted, rep);
// only the owner, with a reason, for a real lost-row break
global.Session.getActiveUser = () => ({ getEmail: () => 'visitor@demo.in' });
let msg = ''; try { acceptAuditBreak(dtNum_(victim.seq), 'Lost write before the lock fix'); } catch (e) { msg = e.message; }
check('a web visitor cannot accept a break', /owner/.test(msg), msg);
global.Session.getActiveUser = () => owner;
msg = ''; try { acceptAuditBreak(dtNum_(victim.seq), 'short'); } catch (e) { msg = e.message; }
check('a reason is needed', /why/.test(msg), msg);
msg = ''; try { acceptAuditBreak(dtNum_(victim.seq) - 2, 'Lost write before the lock fix'); } catch (e) { msg = e.message; }
check('a row without a break cannot be accepted', /no break/.test(msg), msg);
check('the owner accepts it', /Accepted/.test(acceptAuditBreak(dtNum_(victim.seq), 'Lost write before the lock fix (7 Dec 2026)')));
const good = dtAuditChain_(true);
check('the whole log now checks, naming the accepted break', good.valid && good.accepted.length === 1 && good.accepted[0].seq === dtNum_(victim.seq) && /lock fix/.test(good.accepted[0].why), good);
check('the nightly check passes too', dtAuditChain_(false).valid);
check('the log itself was not rewritten by accepting', log().filter(r => r.id === victim.id)[0].prev_hash === lost);
check('the report still lists it, marked accepted', JSON.parse(auditChainBreaks()).breaks[0].accepted === true);
const au = api('au.chain', {}, dt);
check('the Audit room says so', au.ok && au.data.valid && au.data.accepted.length === 1, au);
// accepting one break covers nothing else
rows = log(); const other = rows[rows.length - 2]; put(other, { after: '{"name":"Changed"}' });
const tamper = dtAuditChain_(true);
check('a row changed later still fails', !tamper.valid && /changed after/.test(tamper.problem), tamper);
put(other, { after: other.after });
const v3 = log().filter(r => r.id === victim.id)[0]; put(v3, { before: '{"x":1}' });
check('the accepted row itself is still checked', !dtAuditChain_(true).valid);
put(v3, { before: v3.before });
msg = ''; try { acceptAuditBreak(dtNum_(other.seq), 'Trying to hide an edit here'); } catch (e) { msg = e.message; }
check('a row with no break cannot be accepted either', /no break|only a row/.test(msg), msg);

// discount labels: no bare % box, no bare minus on a discount
const page = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
check('no box is labelled only %', !/<label[^>]*>%<input/.test(page) && !/gap:6px">%<input/.test(page));
// Finance app: the full system's five boxes are on purchase order lines, quotes on a request and an RFQ, the counter sale and the
// sales order line, none here; the one discount box is the bill without an order's line
check('every discount box says Discount %', (page.match(/T\('field\.discount_pct', 'Discount %'\)\) \+ '<input/g) || []).length === 1);
check('no discount shows as a bare minus', !/' −' \+ (l|ql)\.(discount_pct|disc) \+ '%'/.test(page) && !/' \(−' \+ l\.manual_discount_pct/.test(page));
const docs = fs.readFileSync(path.join(__dirname, '../../src/Documents.gs'), 'utf8');
// Finance app: the three PDFs with a Discount % column (quotation, sales order, purchase order) are not here; the bills' column is the amount
check('the PDFs say Discount', !/Disc\. %/.test(docs) && !/\['Discount %', 'r'\]/.test(docs) && /\['Discount', 'r'\]/.test(docs));
const cap = Store.find('cfg.ui_text', x => x.key === 'field.discount_pct')[0];
check('the caption is there in three languages', !!cap && cap.en === 'Discount %' && /%/.test(cap.hi) && /%/.test(cap.ml), cap);
done();
