/**
 * Drop 8.0.1: the Help guide: code. The data (HELP_VERSION, HELP_GROUPS, HELP_TOPICS, HELP_FLOWS, HELP_HOWTO,
 * HELP_AUDIT_DONE) is in HelpData.gs, pure literals only (Drop 24.4): no function and no statement but `var NAME = literal;`.
 */

/** Drop 24.4: in the built tree the packed Help data is unpacked here, before any function reads it; in the source tree there is no dtHelpPack_ and nothing happens. */
function dtHelpLoad_() { if (typeof dtHelpPack_ === 'function') dtHelpPack_(); }


/* ---------------- the action ---------------- */
/** Who holds what, by the roles' own rights (not one person's overrides). `rolesWith(codes)` gives the role names. */
function dtHelpWho_(user) {
  var permById = {}; Store.all('mdm.permission').forEach(function (p) { permById[p.id] = p; });
  var byRole = {};
  Store.all('mdm.role_permission').forEach(function (rp) { var p = permById[rp.permission_id]; if (p && user.modules[p.module] !== false) (byRole[rp.role_id] = byRole[rp.role_id] || {})[p.code] = true; });
  var roles = Store.all('mdm.role').filter(function (r) { return ['DT_SUPER', 'CLIENT_SUPER'].indexOf(r.code) < 0 && (!r.status || r.status === 'active'); });
  var rolesWith = function (codes) { return roles.filter(function (r) { var have = byRole[r.id] || {}; return codes.some(function (c) { return have[c]; }); }).map(function (r) { return r.name; }); };
  var tiles = {};
  TILES.forEach(function (t) { tiles[t.a] = t.emp ? ['Every employee'] : t.test ? ['Line managers'].concat(rolesWith(['hr.attendance.view'])) : rolesWith(t.any || [t.p]); });
  return { tiles: tiles, rolesWith: rolesWith };
}

/**
 * Drop 8.0.2: Help in Hindi and Malayalam. HELP_TR_HI_ (HelpHi.gs) and HELP_TR_ML_ (HelpMl.gs) hold, per language, the groups,
 * topics ({t, sum, steps, ifs, tips, kw}), flowcharts ({t, sum, nodes: {id: label}}), edge labels and the fixed names of who does
 * a step. A topic is shown translated only when its steps, what-ifs and tips match the English one by count (so a topic changed in
 * English falls back to English until its translation is brought up to date); anything not translated stays in English.
 */
function dtHelpTr_(lang) {
  dtHelpLoad_();
  if (lang === 'hi' && typeof HELP_TR_HI_ !== 'undefined') return HELP_TR_HI_;
  if (lang === 'ml' && typeof HELP_TR_ML_ !== 'undefined') return HELP_TR_ML_;
  return null;
}
/** The translation of one topic when it still fits the English, else null. */
function dtHelpTopicTr_(t, tr) {
  var x = tr && tr.topics && tr.topics[t.id]; if (!x) return null;
  var same = function (a, b) { return (a || []).length === (b || []).length; };
  return same(x.steps, t.steps) && same(x.ifs, t.ifs) && same(x.tips, t.tips) ? x : null;
}
function dtHelpWhoTr_(names, tr) { return tr && tr.who ? names.map(function (n) { return tr.who[n] || n; }) : names; }
function dtHelpTopicOut_(t, who, mine, tr) {
  var names = t.all ? ['Everyone'] : t.emp ? ['Every employee'] : [];
  var from = t.by && who.rolesWith ? [who.rolesWith(t.by)] : (t.tiles || []).map(function (a) { return (who.tiles || {})[a] || []; });
  from.forEach(function (list) { list.forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); }); });
  var open = (t.tiles || []).map(function (a) { return mine[a]; }).filter(Boolean)[0] || (t.emp && mine.my_profile) || null;
  var x = dtHelpTopicTr_(t, tr);
  return { id: t.id, g: t.g, t: x ? x.t : t.t, icon: t.icon, pages: t.pages || [], kw: (t.kw || '') + (x ? ' ' + (x.kw || '') + ' ' + x.t : ''), sum: x ? x.sum : t.sum,
    steps: x ? x.steps : t.steps || [], ifs: (x ? x.ifs || [] : t.ifs || []).map(function (f) { return [f[0], f[1]]; }), tips: x ? x.tips || [] : t.tips || [],   // Drop 18.1: a what-if's third element (the controls it explains) stays here
    rel: t.rel || [], flow: t.flow || '', who: dtHelpWhoTr_(names, tr), open: open ? { page: open.page, a: open.a } : null, en: !!(tr && !x) };
}
function dtHelpGroups_(tr, only) {
  dtHelpLoad_();
  return HELP_GROUPS.filter(function (g) { return !only || only(g); }).map(function (g) { return { g: g.g, t: tr && tr.groups && tr.groups[g.g] || g.t, icon: g.icon }; });
}

/** help.guide: the topics this person may see, and every flowchart with their part marked. */
function apiHelp_(p, user) {
  dtHelpLoad_();
  var emp = typeof dtEmpOf_ === 'function' ? dtEmpOf_(user) : null;
  var mine = {}; dtMyTiles_(user, emp).forEach(function (t) { mine[t.a] = t; });
  var who = dtHelpWho_(user), all = !!user.isDigiTrans, tr = dtHelpTr_(user.lang);
  var seen = {}, topics = HELP_TOPICS.filter(function (t) {
    var ok = dtHelpMayOpen_(t, all, emp, mine, user.partsOff);
    if (ok) seen[t.id] = true; return ok;
  }).map(function (t) { return dtHelpSlim_(dtHelpTopicOut_(t, who, mine, tr)); });
  topics.forEach(function (t) { t.rel = t.rel.filter(function (r) { return seen[r]; }); });
  if (user.partsOff && Object.keys(user.partsOff).length) { var fk = dtHelpFlowsFor_(user.partsOff, null).flows; topics.forEach(function (t) { if (t.flow && !fk[t.flow]) t.flow = ''; }); }
  var byId = {}; HELP_TOPICS.forEach(function (t) { byId[t.id] = t; });
  var keep = dtHelpFlowsFor_(user.partsOff, byId);   // Drop 22: flowcharts and boxes of parts that are off are left out
  var flows = HELP_FLOWS.filter(function (f) { return keep.flows[f.id]; }).map(function (f) {
    f = { id: f.id, t: f.t, icon: f.icon, sum: f.sum, nodes: f.nodes.filter(function (n) { return !keep.drop[f.id + ':' + n[0]]; }), edges: f.edges.filter(function (e) { return !keep.drop[f.id + ':' + e[0]] && !keep.drop[f.id + ':' + e[1]]; }) };
    var ft = tr && tr.flows && tr.flows[f.id] || null, ed = tr && tr.edges || {};
    return { id: f.id, t: ft && ft.t || f.t, icon: f.icon, sum: ft && ft.sum || f.sum, edges: f.edges.map(function (e) { return e[2] && ed[e[2]] ? [e[0], e[1], ed[e[2]]].concat(e.slice(3)) : e; }),
      nodes: f.nodes.map(function (n) {
        var ref = n[5] || '', t = byId[ref], link = ref.indexOf('flow:') === 0 ? ref.slice(5) : '';
        var whoN = t ? dtHelpTopicOut_(t, who, mine, tr).who : link ? [] : dtHelpWhoTr_(['The system'], tr);
        if (!t && !link && n[1] !== 'auto') whoN = [];
        return { id: n[0], k: n[1], c: n[2], r: n[3], l: ft && ft.nodes && ft.nodes[n[0]] || n[4], topic: t && seen[t.id] ? t.id : '', link: link, who: whoN,
          mine: !!(t && seen[t.id] && !t.all) || (n[1] === 'auto' ? false : !!(t && t.all)) };
      }) };
  });
  return { version: HELP_VERSION, lang: user.lang || 'en', groups: dtHelpGroups_(tr), topics: topics, flows: flows, terms: dtHelpTerms_(user.lang, seen), howto: dtHelpHowto_(user.lang, seen) };
}
/**
 * Drop 22 (pass 1 of task 10): the parts a topic belongs to, from its tiles (TILE_PARTS_, else the tables of the rights the tile
 * asks); [] = CORE. An employee's own topic follows its tile's part.
 */
function dtHelpTopicParts_(t) {
  if (!t || t.all) return [];
  if (t.emp) return dtTilePart_(t.id);
  var tl = {}; TILES.forEach(function (x) { tl[x.a] = x; });
  var out = {}, core = false;
  (t.tiles || []).forEach(function (a) {
    var x = tl[a]; if (!x) return;
    var ps = TILE_PARTS_[a] ? TILE_PARTS_[a].slice() : [];
    if (!ps.length) (x.p ? [x.p] : x.any || []).forEach(function (c) { dtPartsOfTable_(String(c).split('.').slice(0, 2).join('.')).forEach(function (q) { if (ps.indexOf(q) < 0) ps.push(q); }); });
    if (!ps.length) core = true; ps.forEach(function (q) { out[q] = true; });
  });
  return core ? [] : Object.keys(out);
}
/**
 * Drop 22: the flowcharts a person with these parts off is shown. A flowchart whose start box is about a part that is off, or whose
 * boxes are all about parts that are off, is left out; in the others the boxes of parts that are off (and links to flowcharts left
 * out) go, with their arrows. Nothing off: every flowchart, as before. {flows: {id: true}, drop: {'flow:node': true}}
 */
function dtHelpFlowsFor_(off, byId) {
  dtHelpLoad_();
  var all = {}, drop = {};
  if (!off || !Object.keys(off).length) { HELP_FLOWS.forEach(function (f) { all[f.id] = true; }); return { flows: all, drop: drop }; }
  if (!byId) { byId = {}; HELP_TOPICS.forEach(function (t) { byId[t.id] = t; }); }
  var hid = {}, isHid = function (id) { if (!(id in hid)) hid[id] = dtPartsAllOff_(off, dtHelpTopicParts_(byId[id])); return hid[id]; };
  var on = function (id) { var ps = dtHelpTopicParts_(byId[id]); return ps.length && !dtPartsAllOff_(off, ps); };
  HELP_FLOWS.forEach(function (f) {
    var tops = f.nodes.map(function (n) { return n[5]; }).filter(function (r) { return r && byId[r]; });
    var start = f.nodes.filter(function (n) { return n[1] === 'start'; })[0];
    var gone = (start && start[5] && byId[start[5]] && isHid(start[5])) || (tops.some(isHid) && !tops.some(on));
    if (!gone) all[f.id] = true;
  });
  HELP_FLOWS.forEach(function (f) {
    if (!all[f.id]) return;
    f.nodes.forEach(function (n) { var r = n[5] || ''; if ((r.indexOf('flow:') === 0 && !all[r.slice(5)]) || (byId[r] && isHid(r))) drop[f.id + ':' + n[0]] = true; });
  });
  return { flows: all, drop: drop };
}
/** Drop 18.1: may this person open a topic (the guide's own rule). */
// Drop 22: an employee's own topic follows its tile's part (off = the person's parts that are off); the lookup works because such a topic's id equals its tile's code (my_attendance, my_leave, my_pay, my_exit)
function dtHelpMayOpen_(t, all, emp, mine, off) { return all || t.all || (t.emp && !!emp && !dtPartsAllOff_(off, dtTilePart_(t.id))) || (t.tiles || []).some(function (a) { return !!mine[a]; }); }
/** Drop 18.1: a topic without its text, for the guide: the titles of its steps and what-ifs and the words in its text, so search still finds them. */
function dtHelpSlim_(o) {
  var text = o.steps.map(function (s) { return s[1]; }).concat(o.ifs.map(function (s) { return s[1]; }), o.tips).join(' ').toLowerCase(), seen = {}, words = [];
  text.split(/[^0-9a-z\u0900-\u0d7f]+/).forEach(function (w) { if (w.length > 3 && !seen[w]) { seen[w] = true; words.push(w); } });
  var out = {}; Object.keys(o).forEach(function (k) { if (k !== 'steps' && k !== 'ifs' && k !== 'tips') out[k] = o[k]; });
  out.heads = { steps: o.steps.map(function (s) { return s[0]; }), ifs: o.ifs.map(function (s) { return s[0]; }) }; out.words = words.join(' ');
  return out;
}
/** Drop 18.1: help.topic {id}: one topic's text in the person's language; before sign-in only the sign-in topics. */
function apiHelpTopic_(p, user) {
  dtHelpLoad_();
  var t = HELP_TOPICS.filter(function (x) { return x.id === (p && p.id); })[0]; if (!t) throw new DtError('not_found', 'Not found');
  var tr, who = {}, mine = {};
  if (!user) { if (!t.pub) throw new DtError('no_access', 'msg.no_access'); tr = dtHelpTr_(['hi', 'ml'].indexOf(p.lang) >= 0 ? p.lang : 'en'); }
  else {
    var emp = typeof dtEmpOf_ === 'function' ? dtEmpOf_(user) : null; dtMyTiles_(user, emp).forEach(function (x) { mine[x.a] = x; });
    if (!dtHelpMayOpen_(t, !!user.isDigiTrans, emp, mine, user.partsOff)) throw new DtError('no_access', 'msg.no_access');
    tr = dtHelpTr_(user.lang);
  }
  var o = dtHelpTopicOut_(t, who, mine, tr); return { id: o.id, steps: o.steps, ifs: o.ifs, tips: o.tips, en: o.en };
}

/**
 * Drop 17.6: the glossary (Glossary.gs) in the person's language: every term, with the topics it leads and comes up in that this
 * person may open. A term not translated stays in English (en). aka: the other words linked in the text (in English, the short
 * forms in capitals are kept for the other languages too).
 */
function dtHelpTerms_(lang, seen) {
  dtHelpLoad_();
  if (typeof HELP_TERMS === 'undefined') return [];
  var tr = lang === 'hi' && typeof GLOSSARY_TR_HI_ !== 'undefined' ? GLOSSARY_TR_HI_ : lang === 'ml' && typeof GLOSSARY_TR_ML_ !== 'undefined' ? GLOSSARY_TR_ML_ : null;
  var mine = function (ids) { return (ids || []).filter(function (x) { return seen[x]; }); };
  return HELP_TERMS.map(function (t) {
    var x = tr && tr[t.id], caps = (t.aka || []).filter(function (w) { return /^[A-Z0-9&-]{2,}$/.test(w); });
    return { id: t.id, g: t.g, t: x ? x.t : t.t, aka: x ? (x.aka || []).concat(caps.filter(function (w) { return (x.aka || []).indexOf(w) < 0; })) : t.aka || [],
      def: x ? x.def : t.def, why: x ? x.why : t.why, lead: mine(t.lead), rel: mine(t.rel), en: !!(tr && !x) };
  });
}

/** help.public: what the sign-in screen may show before anyone signs in. */
function apiHelpPublic_(p) {
  dtHelpLoad_();
  var lang = ['hi', 'ml'].indexOf(p && p.lang) >= 0 ? p.lang : 'en', tr = dtHelpTr_(lang);
  return { version: HELP_VERSION, lang: lang, groups: dtHelpGroups_(tr, function (g) { return g.g === 'start'; }),
    topics: HELP_TOPICS.filter(function (t) { return t.pub; }).map(function (t) { return dtHelpSlim_(dtHelpTopicOut_(t, {}, {}, tr)); }), flows: [], terms: [], howto: [] };
}

function dtHelpHowto_(lang, seen) {
  dtHelpLoad_();
  var tr = lang === 'hi' && typeof HELPHOWTO_TR_HI_ !== 'undefined' ? HELPHOWTO_TR_HI_ : lang === 'ml' && typeof HELPHOWTO_TR_ML_ !== 'undefined' ? HELPHOWTO_TR_ML_ : null;
  var byId = {}; HELP_TOPICS.forEach(function (t) { byId[t.id] = t; });
  return HELP_HOWTO.filter(function (h) { return seen[h.topic]; }).map(function (h) {
    var t = byId[h.topic], x = tr && tr[h.id], si = (t.steps || []).map(function (q) { return q[0]; }).indexOf(h.step), ii = (t.ifs || []).map(function (q) { return q[0]; }).indexOf(h.step);
    return { id: h.id, q: x ? x.q : h.q, kw: (h.kw || '') + (x ? ' ' + (x.kw || '') : ''), topic: h.topic, at: si >= 0 ? 's' + si : ii >= 0 ? 'i' + ii : '', en: !!(tr && !x) };
  });
}
var HELP_ACTIONS = { 'help.guide': { fn: apiHelp_, allowMustChange: true }, 'help.topic': { fn: apiHelpTopic_, allowMustChange: true } };
