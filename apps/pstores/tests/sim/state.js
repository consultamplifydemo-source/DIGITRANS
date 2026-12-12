// Pass 10: a simulator's Drive, sheets and script properties written to a file and read back, so a system built by one test (or by an
// older version of the code) can be picked up by another process: the upgrade test and the jobs test start from pass 6's and pass 7's data.
// DT_DUMP=<file> on any suite (lib.js) writes the state when the suite ends.
const fs = require('fs');

function dump(G, file) {
  const files = {};
  Object.keys(G.files).forEach(k => {
    const f = G.files[k], o = Object.assign({}, f);
    if (f.ss) o.ss = { id: f.ss.id, name: f.ss.name, sheets: f.ss.sheets.map(s => ({ name: s.name, data: s.data, maxC: s.maxC, maxR: s.maxR, fmt: s.fmt, dv: s.dv || null, prot: s.prot })) };
    files[k] = o;
  });
  fs.writeFileSync(file, JSON.stringify({ files, folders: G.folders, props: G.props, cache: G.cache, script: global.__SCRIPT || '' }));
}

// the simulator keeps dates in cells as Date objects (as Sheets gives them back); the file has them as ISO text, and empty cells as null
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
const revive = v => v === null ? '' : typeof v === 'string' && ISO.test(v) ? new Date(v) : v;

/** Replace the simulator's state with the one in the file (the code loaded stays as it is). */
function restore(G, file) {
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  [G.files, G.folders, G.props, G.cache].forEach(o => Object.keys(o).forEach(k => delete o[k]));
  let top = 0;
  const seen = id => { const m = /^id(\d+)$/.exec(id || ''); if (m) top = Math.max(top, Number(m[1])); };
  Object.keys(st.folders).forEach(k => { G.folders[k] = st.folders[k]; seen(k); });
  Object.keys(st.files).forEach(k => {
    const o = st.files[k]; seen(k);
    if (o.ss) {
      const ss = new G.SS(o.ss.name); ss.id = o.ss.id; seen(o.ss.id);
      ss.sheets = o.ss.sheets.map(x => { const s = new G.Sheet(x.name); Object.assign(s, { data: x.data.map(r => r && r.map(revive)), maxC: x.maxC, maxR: x.maxR, fmt: x.fmt || {}, prot: x.prot || 0 }); if (x.dv) s.dv = x.dv; return s; });
      o.ss = ss;
    }
    G.files[k] = o;
  });
  Object.assign(G.props, st.props);
  Object.assign(G.cache, st.cache || {});
  global.__SCRIPT = st.script || '';
  G.idAtLeast(top + 1000);
  return st;
}

/** Drop what the loaded code keeps in memory between calls, as a new execution of the script would. */
function fresh() {
  Object.assign(Config, { _ss: {}, _dd: null, _files: null });
  Store._memo = {}; Store._known = {}; if (Store._tails) Store._tails = {};
  if (typeof Store.scope === 'function') Store.scope(null);
  DT_CLIENT_ = null;
}

module.exports = { dump, restore, fresh };
