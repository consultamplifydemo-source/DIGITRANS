/**
 * DigiTrans — archiving.
 * Finished records move, with everything that belongs to them, from the live tab to the same tab in the schema's
 * archive file (demo_<schema>_archive, listed in cfg.files with fiscal_year "archive"). Live tabs stay small, so every
 * screen and search stays fast. Archived records are still found by Store.get (read-only, marked _archived), so old
 * bills and orders open and print; lists show them when "Archived" is ticked. Anything archived can be brought back.
 *
 * Each module has a policy (cfg.archive_policy): auto (nightly) on or off, and after how many days a finished record goes.
 * "Archive now" runs a module's policy at once; a single finished record can also be archived from its own screen.
 * Journals, stock movements and the edit log are never archived: they live in year files already and keep the books whole.
 */
var ARCHIVE_MODULES = [
  { code: 'C3', label: 'Sales and billing', what: 'Finished orders with their lines, deliveries and bills (all bills paid)', auto: false, days: 365 },
  { code: 'C5', label: 'Receipts and dues', what: 'Receipts fully set against bills, and settled dues', auto: false, days: 365 },
  { code: 'CORE', label: 'Approvals and notices', what: 'Decided approvals with their steps, and notices', auto: true, days: 180 },
  { code: 'X5', label: 'Tasks', what: 'Finished and cancelled tasks with their notes', auto: false, days: 365 },
  { code: 'X8', label: 'Messages', what: 'Messages between people', auto: false, days: 365 },
  { code: 'C12', label: 'Sign-ins and save log', what: 'Ended sign-in sessions and completed saves (kept for checks)', auto: true, days: 30 }
];

function dtArchDue_(partyId, docNos) {
  return Store.find('fin.open_item', function (x) { return docNos.indexOf(x.document_no) >= 0 && Number(x.balance || 0) > 0.005; }).length > 0;
}
/** Families: the root table, the date that measures age, the tables that go with it, and when a record counts as finished. */
var ARCHIVE_UNITS = {
  'sales.sales_order': { module: 'C3', date: 'order_date', perm: 'sales.sales_order.edit', no: 'so_no',
    children: [['sales.so_line', 'sales_order_id'], ['sales.delivery', 'sales_order_id', [['sales.delivery_line', 'delivery_id']]], ['sales.invoice', 'sales_order_id', [['sales.invoice_line', 'invoice_id']]]],
    ready: function (o) {
      if (['invoiced', 'closed', 'cancelled'].indexOf(o.status) < 0) return 'This order is still open';
      var bills = Store.find('sales.invoice', function (i) { return i.sales_order_id === o.id; }).map(function (i) { return i.invoice_no; });
      return dtArchDue_(o.customer_party_id, bills) ? 'A bill of this order is not fully paid' : '';
    } },
  'fin.receipt': { module: 'C5', date: 'receipt_date', perm: 'fin.receipt.create', no: 'receipt_no', children: [],
    ready: function (r) { return r.status !== 'posted' ? '' : (Store.find('fin.open_item', function (x) { return x.kind === 'receipt' && x.document_no === r.receipt_no && Math.abs(Number(x.balance || 0)) > 0.005; }).length ? 'Part of this receipt is not yet set against bills' : ''); } },
  'fin.open_item': { module: 'C5', date: 'document_date', perm: 'fin.receipt.create', no: 'document_no', children: [['fin.allocation', 'from_open_item_id']],
    ready: function (x) { return x.status === 'settled' || x.status === 'written_off' ? '' : 'This due is not settled'; } },
  'wf.approval_request': { module: 'CORE', date: 'closed_at', perm: 'cfg.archive_policy.edit', children: [['wf.approval_step', 'approval_request_id']],
    ready: function (r) { return ['submitted', 'in_review', 'draft'].indexOf(r.status) >= 0 ? 'Still waiting for a decision' : ''; } },
  'wf.notification': { module: 'CORE', date: 'sent_at', perm: 'cfg.archive_policy.edit', children: [], ready: function () { return ''; } },
  'wf.task': { module: 'X5', date: 'closed_at', perm: 'cfg.archive_policy.edit', children: [['wf.task_note', 'task_id']], ready: function (t) { return t.status === 'done' || t.status === 'cancelled' ? '' : 'This task is open'; } },
  'wf.message': { module: 'X8', date: 'sent_at', perm: 'cfg.archive_policy.edit', children: [], ready: function () { return ''; } },
  'cfg.session': { module: 'C12', date: 'last_seen_at', perm: 'cfg.archive_policy.edit', children: [],
    ready: function (s) { return s.ended_at || (new Date() - new Date(s.last_seen_at)) > 2 * 86400000 ? '' : 'Still signed in'; } },
  'cfg.tx_log': { module: 'C12', date: 'finished_at', perm: 'cfg.archive_policy.edit', children: [], ready: function (t) { return t.status === 'pending' ? 'Not finished' : ''; } },
  // masters: only at will, from their own screens
  'mdm.party': { module: null, perm: 'mdm.party.edit',
    children: [['mdm.customer', 'party_id'], ['mdm.vendor', 'party_id'], ['mdm.party_address', 'party_id'], ['mdm.party_contact', 'party_id'], ['mdm.party_contact_point', 'party_id']],
    ready: function (p) {
      var c = Store.find('mdm.customer', function (x) { return x.party_id === p.id; })[0], v = Store.find('mdm.vendor', function (x) { return x.party_id === p.id; })[0];
      if ((c && c.status === 'active') || (v && v.status === 'active')) return 'Set the customer and vendor status to inactive first';
      if (Store.find('fin.open_item', function (x) { return x.party_id === p.id && x.status !== 'settled' && x.status !== 'written_off'; }).length) return 'This party still has dues';
      if (Store.find('sales.sales_order', function (o) { return o.customer_party_id === p.id && ['invoiced', 'closed', 'cancelled'].indexOf(o.status) < 0; }).length) return 'This party has open orders';
      return '';
    } },
  'mdm.item': { module: null, perm: 'mdm.item.edit', children: [['mdm.price_list_item', 'item_id']],
    ready: function (i) {
      if (i.status === 'active') return 'Set the item to inactive first';
      if (Store.find('purchase.stock_balance', function (b) { return b.item_id === i.id && Number(b.on_hand || 0) !== 0; }).length) return 'This item still has stock';
      if (Store.find('sales.so_line', function (l) { var o = Store.get('sales.sales_order', l.sales_order_id) || {}; return l.item_id === i.id && ['invoiced', 'closed', 'cancelled'].indexOf(o.status) < 0; }).length) return 'This item is on open orders';
      return '';
    } }
};

var Archive = {
  _memo: {},
  key: function (full) { return Config.table(full).schema + '|archive'; },
  /** The archive spreadsheet of a table's schema; create=true makes it (and the tab) when missing. */
  sheet: function (full, create) {
    var t = Config.table(full), files = Config.files(), id = files[Archive.key(full)], ss;
    if (id) ss = Config.open(id);
    else {
      if (!create) return null;
      var name = dtClient_() + '_' + t.schema + '_archive', folder = dtFolder_(dtRootPath_().concat(['data']), true);
      var f = dtFindSheetFile_(folder, name);
      ss = f ? SpreadsheetApp.openById(f.getId()) : SpreadsheetApp.create(name);
      if (!f) DriveApp.getFileById(ss.getId()).moveTo(folder);
      ss.setSpreadsheetTimeZone('Asia/Kolkata');
      var cfgFiles = Config.configSS().getSheetByName('files'), fh = cfgFiles.getRange(1, 1, 1, cfgFiles.getLastColumn()).getValues()[0];
      var row = { id: dtUuid_(), schema: t.schema, fiscal_year: 'archive', spreadsheet_id: ss.getId(), created_at: new Date(), version: 1, created_by: '', updated_by: '', updated_at: new Date(), deleted_at: '', tx_id: 'archive' };
      cfgFiles.getRange(cfgFiles.getLastRow() + 1, 1, 1, fh.length).setValues([fh.map(function (h) { return row[h] === undefined ? '' : row[h]; })]);
      Cache_.drop('files'); Config._files = null; Store.forget('cfg.files');   // Drop 24.5: the files tab's change mark too
    }
    var sh = ss.getSheetByName(t.table);
    if (!sh && create) {
      dtEnsureTab_(ss, t.table, dtArchCols_(full));
      sh = ss.getSheetByName(t.table);
      var first = ss.getSheets()[0]; if (first.getName() === 'Sheet1' && ss.getSheets().length > 1) ss.deleteSheet(first);
    }
    return sh || null;
  },
  /** All archived rows of a table (read once per call). */
  rows: function (full) {
    Store._read(full);   // Drop 24.5: an archive read counts as a read of the table
    if (Store.leftOut(full)) return [];
    if (Archive._memo[full]) return Archive._memo[full];
    var sh = Archive.sheet(full, false);
    var rows = sh ? dtReadTab_(sh).rows : [];
    rows.forEach(function (r) { r._archived = true; });
    return (Archive._memo[full] = rows);
  },
  get: function (full, id) { if (!id) return null; var v = Store._vis(full); return Archive.rows(full).filter(function (r) { return r.id === id && (!v || v(r)); })[0] || null; },
  find: function (full, fn) { var v = Store._vis(full); return Archive.rows(full).filter(function (r) { return !r.deleted_at && (!v || v(r)) && fn(r); }); },
  /** The record and everything that belongs to it, as {table: [rows]}, from the live tabs (or the archive). */
  family: function (full, ids, fromArchive) {
    var out = {}, unit = ARCHIVE_UNITS[full];
    var src = function (t) { return fromArchive ? Archive.rows(t) : Store.all(t, true); };
    out[full] = src(full).filter(function (r) { return ids.indexOf(r.id) >= 0; });
    (function walk(children, parents) {
      (children || []).forEach(function (c) {
        var pids = parents.map(function (r) { return r.id; }), rows = src(c[0]).filter(function (r) { return pids.indexOf(r[c[1]]) >= 0; });
        out[c[0]] = (out[c[0]] || []).concat(rows);
        walk(c[2], rows);
      });
    })(unit.children, out[full]);
    return out;
  },
  /** Move a family from one side to the other. Appends first, then removes: a stop half-way is mended by the next run. */
  _move: function (fam, toArchive) {
    var n = 0;
    Object.keys(fam).forEach(function (t) {
      var rows = fam[t]; if (!rows.length) return;
      var dest = toArchive ? Archive.sheet(t, true) : Store._sheet(t), header = Archive._header(dest, t);   // by the tab's own header, never by position (hotfix 7.0.1)
      var have = {}; dtReadTab_(dest).rows.forEach(function (r) { have[r.id] = true; });
      var add = rows.filter(function (r) { return !have[r.id]; });
      if (add.length) {
        var start = dest.getLastRow() + 1, need = start + add.length - 1 - dest.getMaxRows();
        if (need > 0) dest.insertRowsAfter(dest.getMaxRows(), need + 100);
        dest.getRange(start, 1, add.length, header.length).setValues(add.map(function (o) { return header.map(function (h) { return Store._cell(o[h]); }); }));
      }
      var src = toArchive ? Store._sheet(t) : Archive.sheet(t, false);
      Archive._remove(src, rows.map(function (r) { return r.id; }), src ? Math.max(1, src.getLastColumn()) : 1);
      Store.forget(t); delete Archive._memo[t];
      if (t === Object.keys(fam)[0]) n = rows.length;
    });
    return n;
  },
  /** Drop 24: the tab's own header, with any column of the dictionary it lacks added at its end (an archive tab made before a column
   *  was added: setupAll does not rebuild archive tabs). Rows are then written by name, so no value lands under another column. */
  _header: function (sh, full) {
    var lc = Math.max(1, sh.getLastColumn()), own = sh.getRange(1, 1, 1, lc).getValues()[0].map(function (h) { return String(h).trim(); });
    while (own.length && own[own.length - 1] === '') own.pop();
    var dict = Config.table(full).cols.map(function (c) { return c.n; });
    if (!own.length) own = [];
    var missing = dict.filter(function (h) { return own.indexOf(h) < 0; });
    if (missing.length) {
      if (sh.getMaxColumns() < own.length + missing.length) sh.insertColumnsAfter(sh.getMaxColumns(), own.length + missing.length - sh.getMaxColumns());
      sh.getRange(1, own.length + 1, 1, missing.length).setValues([missing]);
      own = own.concat(missing);
    }
    return own;
  },
  /** Rewrite a tab without the given rows: one write for the rows kept, one clear for the tail. */
  _remove: function (sh, ids, width) {
    if (!sh || sh.getLastRow() < 2) return;
    var gone = {}; ids.forEach(function (i) { gone[i] = true; });
    var vals = sh.getRange(2, 1, sh.getLastRow() - 1, width).getValues();
    var keep = vals.filter(function (r) { return !gone[r[0]]; });
    if (keep.length === vals.length) return;
    if (keep.length) sh.getRange(2, 1, keep.length, width).setValues(keep);
    sh.getRange(2 + keep.length, 1, vals.length - keep.length, width).clearContent();
  },
  /** Archive finished records of one root table. ids: specific records (age ignored) or null for "older than days". */
  run: function (user, full, ids, days, why) {
    var unit = ARCHIVE_UNITS[full], cutoff = new Date(Date.now() - (days || 0) * 86400000);
    var roots = Store.all(full, true).filter(function (r) {
      if (ids) return ids.indexOf(r.id) >= 0;
      if (r.company_id && r.company_id !== user.companyId) return false;
      var d = r[unit.date] || r.updated_at; return d && new Date(d) < cutoff;
    });
    var refused = [], ok = [];
    roots.forEach(function (r) { var why2 = r.deleted_at ? '' : unit.ready(r); if (why2) refused.push({ id: r.id, reason: why2 }); else ok.push(r.id); });
    ok = ok.slice(0, 500);   // keep one run well inside the six-minute limit; the next run takes the rest
    var moved = 0;
    if (ok.length) Tx.run('archive', user, function (tx) {
      moved = Archive._move(Archive.family(full, ok, false), true);
      ok.forEach(function (id) { tx.log(full, id, 'archive', why || 'Archived'); });
    });
    return { moved: moved, refused: refused };
  },
  restore: function (user, full, id) {
    var fam = Archive.family(full, [id], true);
    if (!fam[full].length) throw new DtError('not_found', 'Not in the archive');
    Tx.run('archive_restore', user, function (tx) { Archive._move(fam, false); tx.log(full, id, 'restore', 'Brought back from the archive'); });
  },
  /** Every policy of a module, as one run. */
  module: function (user, code, days) {
    var out = { moved: 0, refused: 0 };
    Object.keys(ARCHIVE_UNITS).filter(function (k) { return ARCHIVE_UNITS[k].module === code; }).forEach(function (k) {
      var r = Archive.run(user, k, null, days, 'Archive policy: older than ' + days + ' days'); out.moved += r.moved; out.refused += r.refused.length;
    });
    return out;
  }
};
function dtArchCols_(full) { return Config.table(full).cols.map(function (c) { return { column: c.n, type: c.t, choices: c.ch }; }); }

/** Policies with defaults filled in. */
function dtArchivePolicies_(user) {
  var rows = Store.find('cfg.archive_policy', function (x) { return x.company_id === user.companyId; }), by = {};
  rows.forEach(function (r) { by[r.module_code] = r; });
  return ARCHIVE_MODULES.map(function (m) {
    var r = by[m.code];
    return { code: m.code, label: m.label, what: m.what, id: r ? r.id : null, version: r ? r.version : null, auto: r ? dtBool_(r.auto) : m.auto,
      days: r ? Number(r.after_days) : m.days, lastRun: r ? r.last_run_at : '', lastMoved: r ? r.last_moved : '' };
  });
}
function apiArchiveList_(p, user) {
  return { modules: dtArchivePolicies_(user).map(function (m) {
    var tables = Object.keys(ARCHIVE_UNITS).filter(function (k) { return ARCHIVE_UNITS[k].module === m.code; });
    m.live = tables.reduce(function (s, t) { return s + Store.all(t, true).length; }, 0);
    m.archived = tables.reduce(function (s, t) { return s + Archive.rows(t).length; }, 0);
    m.on = m.code === 'CORE' || m.code === 'C12' || user.modules[m.code] !== false;
    return m;
  }).filter(function (m) { return m.on; }), canEdit: user.can('cfg.archive_policy.edit') };
}
function apiArchivePolicy_(p, user) {
  var m = ARCHIVE_MODULES.filter(function (x) { return x.code === p.code; })[0];
  if (!m) throw new DtError('not_found', 'Not found');
  var days = Number(p.days);
  if (!(days >= 7 && days <= 3650)) throw new DtError('invalid', 'invalid', [{ field: 'days', message: 'Between 7 days and 10 years' }]);
  var row = Store.find('cfg.archive_policy', function (x) { return x.company_id === user.companyId && x.module_code === m.code; })[0];
  Tx.run('archive_policy', user, function (tx) {
    if (row) tx.update('cfg.archive_policy', row.id, { auto: !!p.auto, after_days: days });
    else tx.insert('cfg.archive_policy', { module_code: m.code, auto: !!p.auto, after_days: days });
  });
  return apiArchiveList_({}, user);
}
function apiArchiveNow_(p, user) {
  var pol = dtArchivePolicies_(user).filter(function (x) { return x.code === p.code; })[0];
  if (!pol) throw new DtError('not_found', 'Not found');
  var r = Archive.module(user, pol.code, pol.days);
  dtArchiveStamp_(user, pol, r.moved);
  var out = apiArchiveList_({}, user); out.result = r;
  return out;
}
function dtArchiveStamp_(user, pol, moved) {
  Tx.run('archive_stamp', user, function (tx) {
    if (pol.id) tx.update('cfg.archive_policy', pol.id, { last_run_at: new Date(), last_moved: moved });
    else tx.insert('cfg.archive_policy', { module_code: pol.code, auto: pol.auto, after_days: pol.days, last_run_at: new Date(), last_moved: moved });
  });
}
/** One finished record, now, from its own screen. */
function apiArchiveRecord_(p, user) {
  var unit = ARCHIVE_UNITS[p.table]; if (!unit) throw new DtError('not_found', 'Not found');
  if (!user.can(unit.perm) && !user.can('cfg.archive_policy.edit')) throw new DtError('no_access', 'msg.no_access');
  var r = Archive.run(user, p.table, [p.id], 0, p.reason || 'Archived by hand');
  if (r.refused.length) throw new DtError('invalid', r.refused[0].reason);
  return { moved: r.moved };
}
function apiArchiveRestore_(p, user) {
  var unit = ARCHIVE_UNITS[p.table]; if (!unit) throw new DtError('not_found', 'Not found');
  if (!user.can(unit.perm) && !user.can('cfg.archive_policy.edit')) throw new DtError('no_access', 'msg.no_access');
  Archive.restore(user, p.table, p.id);
  return { restored: true };
}
/** Nightly: every module whose policy is on. Stops early to stay inside the time limit. */
function dtArchiveNightly_(user, startedAt) {
  var out = [];
  dtArchivePolicies_(user).filter(function (m) { return m.auto; }).forEach(function (m) {
    if (Date.now() - startedAt > 4 * 60000) return;
    var r = Archive.module(user, m.code, m.days); dtArchiveStamp_(user, m, r.moved); out.push(m.code + ':' + r.moved);
  });
  return out;
}

var ARCHIVE_ACTIONS = {
  'archive.list': { p: 'cfg.archive_policy.view', fn: apiArchiveList_ },
  'archive.policy': { p: 'cfg.archive_policy.edit', fn: apiArchivePolicy_ },
  'archive.now': { p: 'cfg.archive_policy.edit', fn: apiArchiveNow_ },
  'archive.record': { p: 'mdm.party.view', fn: apiArchiveRecord_ },     // finer check inside (the record's own edit right)
  'archive.restore': { p: 'mdm.party.view', fn: apiArchiveRestore_ }
};
