// Drop 22 task 10, passes 1 and 2 (design work/drop22/editions-design.md, results work/drop22/passes.md).
// node tests/sim/partscrawl.js <test> <product> [--no-ui] [--no-calls]
// Runs an older test for its data, sets the company's product (desk, sales, accounts, full), signs in as every client user and:
//   pass 1, reachability: the tiles, Help topics, How do I…, glossary links, flowcharts, notices (and their document links) and
//     registers each person is given hold nothing of a part that is off; then, in the page (Playwright), every tile, the first records
//     of each list and every button on them (saves in check mode, nothing written): a call the page makes that is refused because of
//     the parts is something of a hidden part the screen offered;
//   pass 2, direct calls: every action of every *_ACTIONS map, called with an empty payload (check mode) as each client user and as
//     the DigiTrans account: an action of a hidden part is refused (no_access) for every client user, never for the DigiTrans
//     account; every part that is on still has an action that answers.
// Fails (exit 1) on any finding. --no-ui skips the page crawl, --no-calls skips pass 2.
const path = require('path'), fs = require('fs');
const T = process.argv.splice(2, 1)[0] || 'drop5.js', PRODUCT = process.argv.splice(2, 1)[0] || 'desk';
const flag = f => { const i = process.argv.indexOf(f); if (i < 0) return false; process.argv.splice(i, 1); return true; };   // run.js reads the rest of argv
const NO_UI = flag('--no-ui'), NO_CALLS = flag('--no-calls');
const MAX_BTN = +(process.env.CRAWL_MAX_BTN || 30), MAX_REC = +(process.env.CRAWL_MAX_REC || 2);
// actions that check their rights inside (no p or any): the parts they belong to ([] = CORE, every product)
const NOP_PARTS = [
  [/^(att|leave|pay|loan|ot|rec|exit|rv|tr|wf|fb|sv|aw|jd)\./, ['people']],   // My profile (its documents and nominees) is CORE
  [/^(petty|expclaims|bud)\./, ['accounts']], [/^comm\./, ['sales']], [/^talk\./, ['work']],
  [/^grn\./, ['receiving']], [/^vendors\.status$/, ['desk']]
];
const SKIP = /^(auth\.|me$|company\.switch$|user\.language$|copy\.|reset\.|aside\.|imports\.run$)/;   // sign-in, the session's company, whole-system tools
const nopParts = a => { for (const [rx, ps] of NOP_PARTS) if (rx.test(a)) return ps; return []; };

process.on('unhandledRejection', e => { console.log('PARTSCRAWL unhandled: ' + (e && (e.stack || e.message) || e)); process.exitCode = 1; });
process.on('beforeExit', async () => {
  if (process.__pc) return; process.__pc = true;
  const t0 = Date.now(), findings = [], notes = [];
  const find = (pass, who, what, detail) => findings.push({ pass, who, what, detail: String(detail || '').slice(0, 200) });
  const reset = u => { Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false, mfa_enabled: false }) }]); };
  const dtRow = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0]; reset(dtRow);
  Store._memo = {}; const dt = api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }).data.token;
  if (PRODUCT !== 'full' || Object.keys(dtPartsOff_(Auth.user(dt).companyId)).length) {
    const ap = api('parts.apply', { product: PRODUCT, reason: 'partscrawl ' + PRODUCT }, dt);
    if (!ap.ok && !/Nothing to change/.test(JSON.stringify(ap))) throw new Error('parts.apply ' + JSON.stringify(ap));
  }
  const co = Auth.user(dt).companyId, off = dtPartsOff_(co), hidT = t => dtTableHidden_(off, t);
  const rightHidden = code => !!code && hidT(String(code).split('.').slice(0, 2).join('.'));
  // the client users: active, not the DigiTrans account, with a role in this company
  const users = Store.all('mdm.user').filter(u => !u.deleted_at && u.status === 'active' && !dtBool_(u.is_protected));
  const people = [];
  users.forEach(u => { reset(Store.get('mdm.user', u.id)); Store._memo = {}; const r = api('auth.signIn', { login: u.login, secret: '111222' }); if (r.ok && !r.data.mustChange) people.push({ u, tok: r.data.token, ctx: Auth.user(r.data.token) }); });
  people.forEach(p => { p.ctx = Auth.user(p.tok); });
  const name = p => p.u.login;
  // ---- the oracle: is a tile of a hidden part (for the company, whoever holds it)
  const tileHidden = t => (TILE_PARTS_[t.a] && dtPartsAllOff_(off, TILE_PARTS_[t.a])) || (t.p && !t.test && rightHidden(t.p)) || (t.any && !t.test && t.any.every(rightHidden));
  const TILE = {}; TILES.forEach(t => { TILE[t.a] = t; });
  const topicHidden = t => !t.all && !t.emp && (t.tiles || []).length > 0 && t.tiles.every(a => TILE[a] && tileHidden(TILE[a]));
  const empTopicHidden = t => t.emp && dtPartsAllOff_(off, dtTilePart_(t.id));
  const TOPIC = {}; HELP_TOPICS.forEach(t => { TOPIC[t.id] = t; });
  // ---------------------------------------------------------------- pass 1, on the server
  let nTiles = 0, nTopics = 0, nNotices = 0, nRegs = 0, nHow = 0, nTerms = 0, flowsAll = 0;
  people.forEach(p => {
    const me = api('me', {}, p.tok); if (!me.ok) { find(1, name(p), 'me refused', JSON.stringify(me)); return; }
    me.data.tiles.forEach(x => { nTiles++; if (TILE[x.a] && tileHidden(TILE[x.a])) find(1, name(p), 'tile of a hidden part', x.a); });
    const g = api('help.guide', {}, p.tok); if (!g.ok) { find(1, name(p), 'help.guide refused', ''); return; }
    const seen = {}; g.data.topics.forEach(t => { seen[t.id] = 1; });
    g.data.topics.forEach(t => {
      nTopics++; const d = TOPIC[t.id] || {};
      if (topicHidden(d) || empTopicHidden(d)) find(1, name(p), 'Help topic of a hidden part', t.id);
      if (!api('help.topic', { id: t.id }, p.tok).ok) find(1, name(p), 'Help topic listed but refused', t.id);
      (t.rel || []).forEach(r => { if (!seen[r]) find(1, name(p), 'related topic not open to the person', t.id + ' → ' + r); });
      if (t.open && TILE[t.open.a] && tileHidden(TILE[t.open.a])) find(1, name(p), 'Help opens a hidden screen', t.id + ' → ' + t.open.a);
    });
    (g.data.howto || []).forEach(h => { nHow++; if (!seen[h.topic]) find(1, name(p), 'How do I… of a hidden topic', h.id); });
    (g.data.terms || []).forEach(x => { nTerms++; (x.lead || []).concat(x.rel || []).forEach(id => { if (!seen[id]) find(1, name(p), 'glossary links a hidden topic', x.id + ' → ' + id); }); });
    (g.data.flows || []).forEach(f => {
      flowsAll++;
      f.nodes.forEach(n => { if (n.topic && !seen[n.topic]) find(1, name(p), 'flowchart box opens a hidden topic', f.id + ':' + n.id); });
      const def = HELP_FLOWS.find(x => x.id === f.id), src = id => (def.nodes.find(m => m[0] === id) || [])[5];
      f.nodes.forEach(n => { const id = src(n.id); if (id && TOPIC[id] && (topicHidden(TOPIC[id]) || empTopicHidden(TOPIC[id]))) find(1, name(p), 'flowchart box about a hidden part', f.id + ':' + n.id + ' (' + id + ')'); });
    });
    const ns = api('notices.list', {}, p.tok);
    if (ns.ok) (Array.isArray(ns.data) ? ns.data : ns.data.notices || []).forEach(n => {
      nNotices++; const bits = String(n.link || '').split('|');
      if (bits.length === 3 && hidT(bits[1])) find(1, name(p), 'notice of a hidden part', n.link);
      if (n.refNo) { const r = api('notices.ref', { no: n.refNo }, p.tok); if (r.ok && r.data.ref && hidT(r.data.ref.table)) find(1, name(p), 'notice opens a document of a hidden part', n.refNo); }
    });
    const rl = api('registers.list', {}, p.tok);
    if (rl.ok) rl.data.registers.forEach(r => {
      nRegs++; if (dtPartsAllOff_(off, REGISTER_PARTS_[r.no])) find(1, name(p), 'register of a hidden part', r.no);
      const run = api('registers.run', { id: r.id }, p.tok); if (!run.ok) find(1, name(p), 'register listed but refused', r.no + ' ' + JSON.stringify(run.errors));
    });
  });
  // the edit log is CORE (design): rows about tables of hidden parts are listed, as in the audit trail (10.13); counted, not a finding
  const logHidden = Store.all('wf.audit_log').filter(x => hidT(x.schema_table)).length;
  notes.push('edit-log rows about tables of hidden parts (shown in the edit log and 10.13, CORE by design): ' + logHidden);
  // ---------------------------------------------------------------- pass 2, direct calls
  let nCalls = 0, nHiddenCalls = 0; const answering = {}, dtRefused = [];
  if (!NO_CALLS) {
    const maps = Object.keys(global).filter(k => /_ACTIONS$/.test(k) && global[k] && typeof global[k] === 'object').concat(['ACTIONS']);
    const specs = {}; maps.forEach(m => Object.keys(global[m]).forEach(a => { if (!specs[a] && global[m][a] && typeof global[m][a].fn === 'function') specs[a] = global[m][a]; }));
    const actionHidden = (a, s) => s.p ? rightHidden(s.p) : s.any ? s.any.every(rightHidden) : dtPartsAllOff_(off, nopParts(a));
    const actionParts = (a, s) => { const codes = s.p ? [s.p] : s.any || []; const ps = {}; codes.forEach(c => dtPartsOfTable_(String(c).split('.').slice(0, 2).join('.')).forEach(x => { ps[x] = 1; })); nopParts(a).forEach(x => { ps[x] = 1; }); return Object.keys(ps); };
    const call = (a, tok) => { Tx._dry = true; try { return api(a, {}, tok); } catch (e) { return { ok: false, errors: [{ code: 'thrown', message: e.message }] }; } finally { Tx._dry = false; } };
    Object.keys(specs).sort().forEach(a => {
      if (SKIP.test(a)) return; const s = specs[a], hid = actionHidden(a, s);
      if (hid) nHiddenCalls++;
      people.forEach(p => {
        nCalls++; const r = call(a, p.tok), code = r.ok ? 'ok' : (r.errors && r.errors[0] && r.errors[0].code) || (r.mustChange ? 'must_change' : '?');
        if (hid && code !== 'no_access') find(2, name(p), 'action of a hidden part answered', a + ' → ' + code + ' ' + (r.ok ? '' : (r.errors[0].message || '')));
        if (!hid && code !== 'no_access') actionParts(a, s).forEach(x => { if (!off[x]) (answering[x] = answering[x] || []).push(a); });
      });
      // the DigiTrans account is never limited by the parts: a right its roles give stays held (its screens may still refuse for their own reasons)
      if (hid && (s.p || s.any)) { const ctx = Auth.user(dt), codes = s.p ? [s.p] : s.any; if (codes.some(c => ctx.canRole(c)) && !codes.some(c => ctx.can(c))) dtRefused.push(a); }
    });
    dtRefused.forEach(a => find(2, 'digitrans.admin', 'the DigiTrans account refused by the parts', a));
    PRODUCTS_.full.filter(x => !off[x]).forEach(x => { if (!(answering[x] || []).length) find(2, '-', 'a part that is on has no action that answers', x); });
  }
  // ---------------------------------------------------------------- pass 1, in the page
  let uiTiles = 0, uiButtons = 0, uiCalls = 0, uiErr = [];
  if (!NO_UI) {
    const { chromium } = require('playwright');
    const b = await chromium.launch();
    const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
    const file = path.join(__dirname, 'pagepartscrawl-' + process.pid + '.html'); fs.writeFileSync(file, html);
    const NAV_SKIP = /signOut|setLang|auth\.|window\.open|location|coSwitch|ptApply|ptPick/;
    for (const pp of people) {
      const ctx = Auth.user(pp.tok);
      const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => uiErr.push(name(pp) + ': ' + e.message)); p.on('dialog', d => d.accept().catch(() => {}));
      let where = 'home';
      await p.exposeFunction('__api', (a, pl, t) => {
        Tx._dry = true; uiCalls++;
        try {
          let r; try { r = JSON.parse(JSON.stringify(api(a, pl, t))); } catch (e) { uiErr.push(name(pp) + ': ' + where + ' → ' + a + ' threw ' + (e && e.message)); return { ok: false, errors: [{ code: 'thrown', message: String(e && e.message) }] }; }
          if (!r.ok && r.errors && r.errors[0] && r.errors[0].code === 'no_access') {
            const s = (Object.keys(global).filter(k => /_ACTIONS$/.test(k)).concat(['ACTIONS']).map(k => global[k] && global[k][a]).filter(Boolean))[0] || {};
            const byParts = s.p ? ctx.canRole(s.p) && rightHidden(s.p) : s.any ? s.any.some(c => ctx.canRole(c)) && s.any.every(rightHidden) : dtPartsAllOff_(off, nopParts(a));
            if (byParts) find(1, name(pp), 'the page offered something of a hidden part', where + ' → ' + a);
          }
          return r;
        } finally { Tx._dry = false; }
      });
      await p.goto('file://' + file); await p.evaluate(t => { sessionStorage.setItem('dt_token', t); }, pp.tok); await p.goto('file://' + file); await p.waitForTimeout(700);
      const tiles = await p.evaluate(() => ((window.S && S.me && S.me.tiles) || []).map(t => ({ a: t.a, page: t.page })).filter(t => t.page)).catch(() => []);
      // Home's own links (banners) first
      const clickAll = async (label, restore) => {
        const ons = await p.evaluate(skip => [...document.querySelectorAll('main [onclick]')].filter(b => !b.disabled && b.offsetParent !== null)
          .map(b => b.getAttribute('onclick')).filter(on => on && !new RegExp(skip).test(on)).filter((x, i, a) => a.indexOf(x) === i), NAV_SKIP.source).catch(() => []);
        for (const on of ons.slice(0, MAX_BTN)) {
          await restore(); where = label + ' › ' + on.slice(0, 50); uiButtons++;
          await p.locator('main [onclick="' + on.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"]').first().click({ timeout: 1200 }).catch(() => {});
          await p.waitForTimeout(250);
          await p.evaluate(() => { if (document.querySelector('.sheet')) { try { closeModal(); } catch (e) {} } document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); }).catch(() => {});
        }
      };
      const goHome = async () => { await p.evaluate(() => { if (document.querySelector('.sheet')) closeModal(); go('home', true); }).catch(() => {}); await p.waitForTimeout(300); };
      where = 'home'; await clickAll('home', goHome);
      for (const t of tiles) {
        uiTiles++;
        const goTile = async () => { where = t.a; await p.evaluate(pg => { if (document.querySelector('.sheet')) closeModal(); go(pg, true); }, t.page).catch(() => {}); await p.waitForTimeout(350); };
        await goTile(); await clickAll(t.a, goTile);
        await goTile();
        const openers = await p.evaluate(() => [...document.querySelectorAll('main [onclick]')].map(b => b.getAttribute('onclick')).filter(on => /^\s*open\w*\(\s*'[0-9a-f-]{36}'/.test(on)).filter((x, i, a) => a.indexOf(x) === i)).catch(() => []);
        for (const on of openers.slice(0, MAX_REC)) {
          const goRec = async () => { await goTile(); where = t.a + ' › ' + on.slice(0, 40); await p.locator('main [onclick="' + on.replace(/"/g, '\\"') + '"]').first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(450); };
          await goRec(); await clickAll(t.a + ' › record', goRec);
        }
      }
      await p.close();
    }
    await b.close();
    try { fs.unlinkSync(file); } catch (e) {}
  }
  const out = { test: T, product: PRODUCT, partsOff: Object.keys(off), people: people.length, tiles: nTiles, topics: nTopics, howto: nHow, terms: nTerms, flows: flowsAll, notices: nNotices,
    registers: nRegs, calls: nCalls, hiddenActions: nHiddenCalls, partsAnswering: Object.keys(answering).map(k => k + ':' + answering[k].length).join(' '), uiTiles, uiButtons, uiCalls, pageErrors: uiErr.length,
    seconds: Math.round((Date.now() - t0) / 1000), findings, notes };
  console.log('PARTSCRAWL ' + T + ' ' + PRODUCT + ': ' + people.length + ' people, ' + nTiles + ' tiles, ' + nTopics + ' topics, ' + nHow + ' How do I…, ' + nNotices + ' notices, ' + nRegs + ' registers, ' +
    nCalls + ' direct calls (' + nHiddenCalls + ' actions of hidden parts), page: ' + uiTiles + ' tiles, ' + uiButtons + ' buttons, ' + uiCalls + ' calls, ' + uiErr.length + ' page errors · ' + out.seconds + ' s');
  notes.forEach(n => console.log('  note: ' + n));
  uiErr.slice(0, 5).forEach(e => console.log('  page error: ' + e.slice(0, 200)));
  const groupKey = f => f.pass + '|' + f.what + '|' + f.detail;
  const grouped = {}; findings.forEach(f => { const k = groupKey(f); (grouped[k] = grouped[k] || []).push(f.who); });
  console.log('FINDINGS: ' + findings.length + (findings.length ? ' (' + Object.keys(grouped).length + ' distinct)' : ''));
  Object.keys(grouped).slice(0, 80).forEach(k => console.log('  pass ' + k.replace(/\|/g, ' | ') + '  [' + grouped[k].length + ': ' + grouped[k].slice(0, 3).join(', ') + ']'));
  if (process.env.CRAWL_OUT) fs.appendFileSync(process.env.CRAWL_OUT, JSON.stringify(out) + '\n');
  process.exitCode = findings.length ? 1 : 0;
  process.exit(process.exitCode);
});
require(path.join(__dirname, T));
