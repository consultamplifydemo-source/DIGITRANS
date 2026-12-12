/**
 * Drop 13.2 (design work/drop13/work-design.md): tasks and projects (module X5), messages and announcements (module X8).
 * - Tasks (wf.task, wf.task_note, wf.project): given by anyone to anyone here, optionally about a record. dtTkSees_ says who sees one; a task
 *   given to oneself outside a project is private. "Check before it is closed" sends it back to the giver (to_check). A repeating task makes
 *   its next one when it is done (dtTkNext_).
 * - Messages (wf.conversation, _member, wf.message): direct, group, or about a record. A record's conversation is open to everyone who may see
 *   the record (dtWkRecord_); the others only to their members. Message text is not copied into the edit log (Tx._loggable). Nobody but the
 *   members reads a direct or group conversation here, whatever their rights.
 * - Announcements (wf.announcement, _read): to everyone, departments, roles or people; read, and confirmed when asked.
 */
var WORK_ACTIONS = {
  'tasks.home': { p: 'wf.task.view', fn: function (p, u) { return apiTkHome_(p, u); } },
  'tasks.get': { p: 'wf.task.view', fn: function (p, u) { return apiTkGet_(p, u); } },
  'tasks.save': { p: 'wf.task.create', fn: function (p, u) { return apiTkSave_(p, u); } },
  'tasks.move': { p: 'wf.task.view', fn: function (p, u) { return apiTkMove_(p, u); } },
  'tasks.tick': { p: 'wf.task.view', fn: function (p, u) { return apiTkTick_(p, u); } },
  'tasks.pass': { p: 'wf.task.view', fn: function (p, u) { return apiTkPass_(p, u); } },
  'tasks.note': { p: 'wf.task.view', fn: function (p, u) { return apiTkNote_(p, u); } },
  'tasks.file': { p: 'wf.task.view', fn: function (p, u) { return apiTkFile_(p, u); } },
  'tasks.about': { p: 'wf.task.view', fn: function (p, u) { return apiTkAbout_(p, u); } },
  'tasks.project': { p: 'wf.task.view', fn: function (p, u) { return apiPjGet_(p, u); } },
  'tasks.projectSave': { p: 'wf.task.create', fn: function (p, u) { return apiPjSave_(p, u); } },
  'talk.list': { p: 'wf.message.view', fn: function (p, u) { return apiTalkList_(p, u); } },
  'talk.get': { p: 'wf.message.view', fn: function (p, u) { return apiTalkGet_(p, u); } },
  'talk.send': { p: 'wf.message.create', fn: function (p, u) { return apiTalkSend_(p, u); } },
  'talk.group': { p: 'wf.message.create', fn: function (p, u) { return apiTalkGroup_(p, u); } },
  'talk.takeBack': { p: 'wf.message.create', fn: function (p, u) { return apiTalkTakeBack_(p, u); } },
  'talk.file': { p: 'wf.message.view', fn: function (p, u) { return apiTalkFile_(p, u); } },
  'talk.counts': { fn: function (p, u) { return dtWkCounts_(u); } },
  'ann.list': { p: 'wf.announcement.view', fn: function (p, u) { return apiAnnList_(p, u); } },
  'ann.get': { p: 'wf.announcement.view', fn: function (p, u) { return apiAnnGet_(p, u); } },
  'ann.save': { p: 'wf.announcement.create', fn: function (p, u) { return apiAnnSave_(p, u); } },
  'ann.confirm': { p: 'wf.announcement.view', fn: function (p, u) { return apiAnnConfirm_(p, u); } },
  'ann.withdraw': { p: 'wf.announcement.create', fn: function (p, u) { return apiAnnWithdraw_(p, u); } },
  'ann.file': { p: 'wf.announcement.view', fn: function (p, u) { return apiAnnFile_(p, u); } }
};
var TK_OPEN_ = ['open', 'in_progress', 'waiting', 'to_check'];
var TK_REPEAT_ = ['every_day', 'every_week', 'every_month', 'every_quarter', 'every_year'];
/** Records a task or a conversation can be about: table → the column that names it. */
var WK_RECORDS_ = { 'mdm.licence': 'name', 'sales.contract': 'contract_no', 'ops.ticket': 'ticket_no', 'ops.service_job': 'job_no', 'ops.work_order': 'wo_no', 'sales.sales_order': 'so_no', 'sales.quotation': 'quote_no', 'sales.lead': 'name', 'sales.invoice': 'invoice_no', 'purchase.purchase_order': 'po_no', 'purchase.purchase_request': 'pr_no', 'purchase.supplier_bill': 'bill_no', 'mdm.party': 'name', 'purchase.quick_purchase': 'qp_no' };

/* ---------------------------------------------------------------- shared */
function dtWkJson_(v) { var x = v; if (typeof v === 'string') { try { x = JSON.parse(v || '[]'); } catch (e) { x = []; } } return Array.isArray(x) ? x : []; }
/** A person's designation, by the position on their employee record. */
function dtWkDesig_(u) { var e = u && u.employee_id ? Store.get('mdm.employee', u.employee_id) : null, p = e && e.position_id ? Store.get('mdm.position', e.position_id) : null; return p ? Store.get('mdm.designation', p.designation_id) : null; }
function dtWkPeople_(user, perm) {
  return dtUsersWith_(user, perm).map(function (u) { var d = dtWkDesig_(u); return { id: u.id, name: u.display_name, title: d ? d.title : '' }; })
    .sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
}
/** The record, when the person may see it: {table, id, label}. Throws otherwise. */
function dtWkRecord_(table, id, user) {
  var col = WK_RECORDS_[table], r = col && user.can(table + '.view') && Config.has(table) ? Store.get(table, id) : null;
  if (!r || r.company_id !== user.companyId || (table === 'sales.lead' && !dtCrmSees_(user, r)) || (table === 'purchase.quick_purchase' && !dtQuickSees_(user, r))) throw new DtError('not_found', 'Not found');
  return { table: table, id: id, label: table === 'sales.quotation' ? dtQuoteNo_(r) : String(r[col] || '') };
}
function dtWkMaySee_(table, id, user) { try { return dtWkRecord_(table, id, user); } catch (e) { return null; } }
/** Files to Drive (documents › work) before the save; call dtDocsTrash_ when the save fails. */
function dtWkFiles_(list) {
  var errs = [], files = dtVoucherFilesIn_(list, errs), made = [];
  if (files.length > 5) errs.push({ field: 'files', message: 'At most 5 files' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (files.length) {
    var root = dtDocsRoot_(), it = root.getFoldersByName('work'), f0 = it.hasNext() ? it.next() : root.createFolder('work');
    files.forEach(function (f) { var file = f0.createFile(Utilities.newBlob(f.bytes, f.mime, f.name.replace(/\.[a-z0-9]+$/i, '') + '.' + f.ext)); made.push({ fileId: file.getId(), name: file.getName(), mime: f.mime, kb: f.kb }); });
  }
  return made;
}
function dtWkSave_(made, fn) { try { return fn(); } catch (e) { dtDocsTrash_(made); throw e; } }
function dtWkFileOut_(list, fileId) {
  var a = list.filter(function (x) { return x.fileId === fileId; })[0]; if (!a) throw new DtError('not_found', 'Not found');
  var f; try { f = DriveApp.getFileById(a.fileId); } catch (e) { throw new DtError('not_found', 'The file is no longer in Drive'); }
  var blob = f.getBlob(); return { name: a.name, dataUrl: 'data:' + (a.mime || blob.getContentType()) + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}
function dtWkFilesShow_(v) { return dtWkJson_(v).map(function (a) { return { fileId: a.fileId, name: a.name }; }); }
/** The ids sent, kept only when they work here. */
function dtWkIds_(list, people) { var ok = {}; people.forEach(function (x) { ok[x.id] = true; }); var seen = {}; return (list || []).map(String).filter(function (x) { if (!ok[x] || seen[x]) return false; seen[x] = true; return true; }); }

/* ---------------------------------------------------------------- tasks */
/** {userId: true} of the people whose line manager this person is. */
function dtTkTeam_(user) {
  var me = dtEmpOf_(user), out = {}; if (!me) return out;
  Store.find('mdm.employee', function (e) { return dtActiveEmp_(e) && e.id !== me.id; }).forEach(function (e) { if (dtLineManagers_(e).some(function (m) { return m.id === me.id; })) { var u = dtUserOfEmp_(e); if (u) out[u.id] = true; } });
  return out;
}
function dtTkScope_(user) {
  var pj = {}; Store.find('wf.project', function (x) { return x.company_id === user.companyId; }).forEach(function (x) { pj[x.id] = x; });
  return { all: user.can('wf.task.view_all'), team: dtTkTeam_(user), projects: pj };
}
function dtPjIn_(pr, user) { return !!pr && (pr.lead_user_id === user.id || pr.created_by === user.id || dtWkJson_(pr.member_ids).indexOf(user.id) >= 0); }
function dtTkSees_(user, t, sc) {
  if (t.company_id !== user.companyId) return false;
  if (t.assignee_user_id === user.id || t.given_by === user.id || dtWkJson_(t.watcher_ids).indexOf(user.id) >= 0) return true;
  if (!t.project_id && t.given_by === t.assignee_user_id) return false;   // a note to oneself
  return sc.all || !!sc.team[t.assignee_user_id] || (t.project_id && dtPjIn_(sc.projects[t.project_id], user));
}
function dtTkOf_(id, user, sc) { var t = Store.get('wf.task', id); if (!t || t.deleted_at || !dtTkSees_(user, t, sc || dtTkScope_(user))) throw new DtError('not_found', 'Not found'); return t; }
/** Who may change or cancel it: the giver, the project's lead, the owner and GM. */
function dtTkOwns_(user, t, sc) { return t.given_by === user.id || (t.project_id && sc.projects[t.project_id] && sc.projects[t.project_id].lead_user_id === user.id) || (sc.all && t.given_by !== t.assignee_user_id); }
function dtTkRow_(t, names, sc) {
  var ticks = dtWkJson_(t.checklist), today = dtDay_(), due = t.due_on ? dtDay_(t.due_on) : null, open = TK_OPEN_.indexOf(t.status) >= 0;
  return { id: t.id, version: t.version, title: t.title, status: t.status, urgent: dtBool_(t.urgent), due: due ? dtYmd_(due) : '', late: open && !!due && due < today, today: open && !!due && due.getTime() === today.getTime(), who: names[t.assignee_user_id] || '', whoId: t.assignee_user_id, by: names[t.given_by] || '', byId: t.given_by,
    project: t.project_id && sc.projects[t.project_id] ? sc.projects[t.project_id].name : '', projectId: t.project_id || '', about: t.source_label || '', table: t.source_table || '', sourceId: t.source_id || '', ticks: ticks.length, ticked: ticks.filter(function (x) { return x.done; }).length, repeat: t.repeat_every || '', blocked: open ? dtTkBlockers_(t).length : 0, archived: !!t._archived };
}
/** Drop 19.15: the tasks this one starts after that are not yet done (a cancelled one no longer holds it). */
function dtTkBlockers_(t) { return dtWkJson_(t.after_ids).map(function (id) { return Store.get('wf.task', id); }).filter(function (x) { return x && !x.deleted_at && TK_OPEN_.indexOf(x.status) >= 0; }); }
/** Would `id` starting after `after` make a loop? */
function dtTkLoop_(id, after) { var seen = {}, stack = after.slice(); while (stack.length) { var x = stack.pop(); if (x === id) return true; if (seen[x]) continue; seen[x] = true; var r = Store.get('wf.task', x); if (r) stack = stack.concat(dtWkJson_(r.after_ids)); } return false; }
function dtTkOrder_(a, b) { if (a.urgent !== b.urgent) return a.urgent ? -1 : 1; if (a.due !== b.due) return !a.due ? 1 : !b.due ? -1 : a.due < b.due ? -1 : 1; return a.title < b.title ? -1 : 1; }
function dtTkCan_(user) { return { create: user.can('wf.task.create'), all: user.can('wf.task.view_all') }; }
/** tasks.home {tab: mine | given | team | projects, done, q, who}. */
function apiTkHome_(p, user) {
  var sc = dtTkScope_(user), names = dtNames_(), q = String(p.q || '').toLowerCase().trim(), since = dtAddDays_(dtDay_(), -30), mine = [], given = [], team = [];
  Store.find('wf.task', function (t) { return dtTkSees_(user, t, sc); }).forEach(function (t) {
    var open = TK_OPEN_.indexOf(t.status) >= 0; if (open ? p.done : !(t._archived || (p.done && t.closed_at && new Date(t.closed_at) >= since))) return;   // Drop 24.3: archived ones with Include archived
    if (p.who && t.assignee_user_id !== p.who) return;
    if (q && (t.title + ' ' + (t.source_label || '') + ' ' + (names[t.assignee_user_id] || '')).toLowerCase().indexOf(q) < 0) return;
    var r = dtTkRow_(t, names, sc);
    if (t.assignee_user_id === user.id) mine.push(r); else if (t.given_by === user.id) given.push(r); else team.push(r);
  });
  [mine, given, team].forEach(function (a) { a.sort(dtTkOrder_); });
  given.sort(function (a, b) { return (a.status === 'to_check' ? 0 : 1) - (b.status === 'to_check' ? 0 : 1) || dtTkOrder_(a, b); });
  var pjs = Object.keys(sc.projects).map(function (k) { return sc.projects[k]; }).filter(function (x) { return sc.all || dtPjIn_(x, user); }).map(function (x) { return dtPjRow_(x, names); }).sort(function (a, b) { return a.status === b.status ? (a.name < b.name ? -1 : 1) : a.status === 'active' ? -1 : 1; });
  var tab = p.tab || 'mine', rows = { mine: mine, given: given, team: team }[tab] || [];
  return { rows: rows.slice(0, 200), counts: { mine: mine.length, given: given.length, team: team.length, check: given.filter(function (r) { return r.status === 'to_check'; }).length }, hasTeam: sc.all || Object.keys(sc.team).length > 0 || pjs.length > 0 || team.length > 0,
    projects: pjs, people: dtWkPeople_(user, 'wf.task.view'), can: dtTkCan_(user), today: dtYmd_(dtDay_()), me: user.id };
}
function dtPjRow_(x, names) {
  var ts = Store.find('wf.task', function (t) { return t.project_id === x.id && t.status !== 'cancelled'; }), done = ts.filter(function (t) { return t.status === 'done'; }).length, today = dtDay_();
  return { id: x.id, name: x.name, lead: names[x.lead_user_id] || '', status: x.status, due: x.due_on ? dtYmd_(x.due_on) : '', tasks: ts.length, done: done, pct: ts.length ? Math.round(done * 100 / ts.length) : 0, late: ts.filter(function (t) { return TK_OPEN_.indexOf(t.status) >= 0 && t.due_on && dtDay_(t.due_on) < today; }).length };
}
function apiTkGet_(p, user) {
  var sc = dtTkScope_(user), names = dtNames_(), out = { people: dtWkPeople_(user, 'wf.task.view'), can: dtTkCan_(user), today: dtYmd_(dtDay_()), me: user.id, repeats: TK_REPEAT_,
    projects: Object.keys(sc.projects).map(function (k) { return sc.projects[k]; }).filter(function (x) { return x.status === 'active' && (sc.all || dtPjIn_(x, user)); }).map(function (x) { return { id: x.id, name: x.name }; }), task: null };
  out.projectTasks = {};   // Drop 19.15: what a task can start after
  out.projects.forEach(function (x) { out.projectTasks[x.id] = Store.find('wf.task', function (t) { return t.project_id === x.id && t.status !== 'cancelled' && !t.deleted_at; }).slice(0, 150).map(function (t) { return { id: t.id, name: t.title }; }); });
  if (!p.id) { if (p.table) out.about = dtWkRecord_(p.table, p.sourceId, user); return out; }
  var t = dtTkOf_(p.id, user, sc), open = TK_OPEN_.indexOf(t.status) >= 0, mine = t.assignee_user_id === user.id, owns = dtTkOwns_(user, t, sc), rec = t.source_table ? dtWkMaySee_(t.source_table, t.source_id, user) : null;
  out.task = Object.assign(dtTkRow_(t, names, sc), { details: t.details || '', needsCheck: dtBool_(t.needs_check), checklist: dtWkJson_(t.checklist), watchers: dtWkJson_(t.watcher_ids).map(function (x) { return { id: x, name: names[x] || '' }; }), waitNote: t.wait_note || '', closedAt: t.closed_at ? dtYmd_(t.closed_at) : '', closedBy: names[t.closed_by] || '',
    after: dtWkJson_(t.after_ids).map(function (id) { var x = Store.get('wf.task', id); return x ? { id: id, title: x.title, status: x.status, who: names[x.assignee_user_id] || '' } : null; }).filter(Boolean), waitsFor: open ? dtTkBlockers_(t).map(function (x) { return x.title; }) : [],
    record: rec, files: dtWkFilesShow_(t.attachments), canEdit: owns && open, canWork: mine && open && t.status !== 'to_check', canCheck: owns && t.status === 'to_check' && !mine, canCancel: owns && open, canReopen: owns && !open, canTick: open && (mine || owns),
    notes: Store.find('wf.task_note', function (n) { return n.task_id === t.id; }).sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); }).map(function (n) { return { kind: n.kind, body: n.body, by: names[n.created_by] || '', at: n.created_at, files: dtWkFilesShow_(n.attachments) }; }) });
  return out;
}
function dtTkClean_(list) { return (list || []).map(function (x) { return { t: String((x && x.t) || '').trim().slice(0, 200), done: !!(x && x.done) }; }).filter(function (x) { return x.t; }).slice(0, 30); }
/** tasks.save {id, version, title, details, assigneeId, due, urgent, projectId, watchers, checklist, needsCheck, repeat, table, sourceId, files}. */
function apiTkSave_(p, user) {
  var sc = dtTkScope_(user), t = p.id ? dtTkOf_(p.id, user, sc) : null, errs = [], people = dtWkPeople_(user, 'wf.task.view'), due = p.due ? dtDateIn_(p.due) : '', who = String(p.assigneeId || user.id);
  if (t && (!dtTkOwns_(user, t, sc) || TK_OPEN_.indexOf(t.status) < 0)) throw new DtError('no_access', 'msg.no_access');
  if (!String(p.title || '').trim()) errs.push({ field: 'title', message: 'msg.required' });
  if (!dtWkIds_([who], people).length && !(t && who === t.assignee_user_id)) errs.push({ field: 'assigneeId', message: 'Pick a person' });
  if (due === 'bad' || (due && due < dtDay_() && (!t || !t.due_on || dtYmd_(t.due_on) !== dtYmd_(due)))) errs.push({ field: 'due', message: 'This day has passed' });
  if (p.repeat && TK_REPEAT_.indexOf(p.repeat) < 0) errs.push({ field: 'repeat', message: 'msg.required' }); else if (p.repeat && !due) errs.push({ field: 'due', message: 'A repeating task needs a date' });
  if (p.projectId && !(t && t.project_id === p.projectId) && (!sc.projects[p.projectId] || sc.projects[p.projectId].status !== 'active' || !(sc.all || dtPjIn_(sc.projects[p.projectId], user)))) errs.push({ field: 'projectId', message: 'Pick a project' });
  var after = p.after === undefined ? (t ? dtWkJson_(t.after_ids) : []) : (p.after || []).map(String).filter(function (x, i, a) { return x && a.indexOf(x) === i; });   // Drop 19.15
  if (!p.projectId) after = [];
  after.forEach(function (x) { var r = Store.get('wf.task', x); if (!r || r.deleted_at || r.project_id !== p.projectId || r.status === 'cancelled' || (t && x === t.id)) errs.push({ field: 'after', message: 'Pick tasks of the same project' }); });
  if (t && after.length && dtTkLoop_(t.id, after)) errs.push({ field: 'after', message: 'That would make a loop: one of these waits for this task' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var rec = t ? null : p.table ? dtWkRecord_(p.table, p.sourceId, user) : null, watch = dtWkIds_(p.watchers, people).filter(function (x) { return x !== who; }), made = dtWkFiles_(p.files), id;
  dtWkSave_(made, function () {
    Tx.run(t ? 'task_edit' : 'task_create', user, function (tx) {
      var ch = { title: String(p.title).trim().slice(0, 200), details: String(p.details || '').trim(), assignee_user_id: who, due_on: due || '', urgent: !!p.urgent, project_id: p.projectId || '', watcher_ids: watch, checklist: dtTkClean_(p.checklist), needs_check: !!p.needsCheck && who !== (t ? t.given_by : user.id), repeat_every: p.repeat || '', after_ids: after, attachments: (t ? dtWkJson_(t.attachments) : []).concat(made) };
      if (t) { if (who !== t.assignee_user_id) { ch.status = 'open'; ch.wait_note = ''; } tx.update('wf.task', t.id, ch, p.version); id = t.id; }
      else id = tx.insert('wf.task', Object.assign(ch, { given_by: user.id, status: 'open', source_table: rec ? rec.table : '', source_id: rec ? rec.id : '', source_label: rec ? rec.label : '' })).id;
      if (who !== user.id && (!t || t.assignee_user_id !== who)) dtNotify_(tx, who, 'Task for you: ' + ch.title + (due ? ' (by ' + dtYmd_(due) + ')' : ''), 'tasks|wf.task|' + id);
      if (!t) watch.forEach(function (w) { if (w !== user.id) dtNotify_(tx, w, 'Task to know of: ' + ch.title, 'tasks|wf.task|' + id); });
    });
  });
  return apiTkGet_({ id: id }, user);
}
function dtTkSay_(tx, t, kind, body, made) { tx.insert('wf.task_note', { task_id: t.id, kind: kind, body: body, attachments: made || [] }); }
/** Everyone in a task but the one acting. */
function dtTkTell_(tx, user, t, body) { var seen = {}; [t.assignee_user_id, t.given_by].concat(dtWkJson_(t.watcher_ids)).forEach(function (x) { if (!x || x === user.id || seen[x]) return; seen[x] = true; dtNotify_(tx, x, body, 'tasks|wf.task|' + t.id); }); }
/** tasks.move {id, version, to: in_progress | waiting | open | done | cancelled, note}. Done waits for the giver when they asked to check it. */
function apiTkMove_(p, user) {
  var sc = dtTkScope_(user), t = dtTkOf_(p.id, user, sc), mine = t.assignee_user_id === user.id, owns = dtTkOwns_(user, t, sc), note = String(p.note || '').trim(), to = p.to, open = TK_OPEN_.indexOf(t.status) >= 0, ok = false, errs = [];
  if (to === 'in_progress' || to === 'waiting') ok = mine && open && t.status !== 'to_check' && to !== t.status;
  if (to === 'done') ok = open && (t.status === 'to_check' ? owns && !mine : mine || (owns && !dtBool_(t.needs_check)));
  if (to === 'cancelled') ok = open && owns;
  if (to === 'open') ok = (t.status === 'to_check' && owns && !mine) || (!open && owns) || (mine && (t.status === 'waiting' || t.status === 'in_progress'));
  if (!ok) throw new DtError('no_access', 'msg.no_access');
  if (!note && (to === 'waiting' || to === 'cancelled' || (to === 'open' && t.status === 'to_check'))) errs.push({ field: 'note', message: 'Say why' });
  if (to === 'done' && dtWkJson_(t.checklist).some(function (x) { return !x.done; })) errs.push({ field: 'checklist', message: 'Tick every point of the checklist first' });
  var holds = (to === 'in_progress' || to === 'done') && t.status !== 'to_check' ? dtTkBlockers_(t) : [];   // Drop 19.15
  if (holds.length) errs.push({ field: 'after', message: 'This starts after: ' + holds.map(function (x) { return x.title; }).join(', ') });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var st = to === 'done' && t.status !== 'to_check' && mine && dtBool_(t.needs_check) && t.given_by !== user.id ? 'to_check' : to, closed = st === 'done' || st === 'cancelled', nextId = '';
  Tx.run('task_move', user, function (tx) {
    tx.update('wf.task', t.id, { status: st, wait_note: st === 'waiting' ? note : '', closed_at: closed ? new Date() : '', closed_by: closed ? user.id : '' }, p.version);
    dtTkSay_(tx, t, 'change', st + (note ? ': ' + note : ''));
    if (st !== 'in_progress') dtTkTell_(tx, user, t, { waiting: 'Task waiting: ', to_check: 'Task to check: ', done: 'Task done: ', cancelled: 'Task cancelled: ', open: 'Task open again: ' }[st] + t.title + (note ? ' · ' + note : ''));
    if (st === 'done' && t.repeat_every) nextId = dtTkNext_(tx, user, t);
    if (closed && t.project_id) Store.find('wf.task', function (x) { return x.project_id === t.project_id && TK_OPEN_.indexOf(x.status) >= 0 && dtWkJson_(x.after_ids).indexOf(t.id) >= 0; }).forEach(function (x) {   // Drop 19.15
      if (!dtTkBlockers_(x).filter(function (b) { return b.id !== t.id; }).length) dtNotify_(tx, x.assignee_user_id, 'You can start now: ' + x.title, 'tasks|wf.task|' + x.id);
    });
  });
  var out = apiTkGet_({ id: t.id }, user); out.nextId = nextId; return out;
}
/** The next of a repeating task: the first day of its rhythm after today (and after its own day). Made once. */
function dtTkNext_(tx, user, t) {
  if (Store.find('wf.task', function (x) { return x.repeat_from_id === t.id; }).length) return '';
  var base = dtDay_(t.due_on), today = dtDay_(), d = base, n = 0;
  var step = function (k) {
    if (t.repeat_every === 'every_day') return dtAddDays_(base, k); if (t.repeat_every === 'every_week') return dtAddDays_(base, 7 * k);
    var m = base.getMonth() + k * { every_month: 1, every_quarter: 3, every_year: 12 }[t.repeat_every], x = new Date(base.getFullYear(), m, 1), last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    return new Date(x.getFullYear(), x.getMonth(), Math.min(Number(t.repeat_day || base.getDate()), last));
  };
  do { d = step(++n); } while (d <= today && n < 4000);
  var row = { given_by: t.given_by, status: 'open', due_on: d, repeat_from_id: t.id, repeat_day: t.repeat_day || base.getDate(), checklist: dtWkJson_(t.checklist).map(function (x) { return { t: x.t, done: false }; }), watcher_ids: dtWkJson_(t.watcher_ids), attachments: dtWkJson_(t.attachments) };
  ['title', 'details', 'assignee_user_id', 'urgent', 'project_id', 'needs_check', 'repeat_every', 'source_table', 'source_id', 'source_label'].forEach(function (k) { row[k] = t[k]; });
  return tx.insert('wf.task', row).id;
}
function apiTkTick_(p, user) {
  var sc = dtTkScope_(user), t = dtTkOf_(p.id, user, sc), list = dtWkJson_(t.checklist).map(function (x) { return { t: x.t, done: x.done }; });
  if (TK_OPEN_.indexOf(t.status) < 0 || (t.assignee_user_id !== user.id && !dtTkOwns_(user, t, sc)) || !list[p.i]) throw new DtError('no_access', 'msg.no_access');
  list[p.i].done = !!p.done;
  Tx.run('task_tick', user, function (tx) { var ch = { checklist: list }; if (t.status === 'open' && p.done && t.assignee_user_id === user.id) ch.status = 'in_progress'; tx.update('wf.task', t.id, ch, p.version); });
  return apiTkGet_({ id: t.id }, user);
}
/** The person hands it to someone else, with a reason; the giver is told. */
function apiTkPass_(p, user) {
  var t = dtTkOf_(p.id, user), note = String(p.note || '').trim(), errs = [], names = dtNames_();
  if (t.assignee_user_id !== user.id || ['open', 'in_progress', 'waiting'].indexOf(t.status) < 0) throw new DtError('no_access', 'msg.no_access');
  if (!dtWkIds_([p.userId], dtWkPeople_(user, 'wf.task.view')).length || p.userId === user.id) errs.push({ field: 'userId', message: 'Pick a person' });
  if (!note) errs.push({ field: 'note', message: 'Say why' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('task_pass', user, function (tx) {
    // one's own note to oneself becomes a task given by oneself; it stays seen
    tx.update('wf.task', t.id, { assignee_user_id: p.userId, status: 'open', wait_note: '', needs_check: dtBool_(t.needs_check) && t.given_by !== p.userId }, p.version);
    dtTkSay_(tx, t, 'change', 'passed to ' + (names[p.userId] || '') + ': ' + note);
    dtNotify_(tx, p.userId, 'Task for you: ' + t.title + ' · ' + note, 'tasks|wf.task|' + t.id);
    if (t.given_by !== user.id && t.given_by !== p.userId) dtNotify_(tx, t.given_by, 'Task passed to ' + (names[p.userId] || '') + ': ' + t.title, 'tasks|wf.task|' + t.id);
  });
  return Store.get('wf.task', t.id) && dtTkSees_(user, Store.get('wf.task', t.id), dtTkScope_(user)) ? apiTkGet_({ id: t.id }, user) : { gone: true };
}
function apiTkNote_(p, user) {
  var t = dtTkOf_(p.id, user), body = String(p.body || '').trim(); if (!body && !(p.files || []).length) throw new DtError('invalid', 'invalid', [{ field: 'body', message: 'msg.required' }]);
  var made = dtWkFiles_(p.files);
  dtWkSave_(made, function () { Tx.run('task_note', user, function (tx) { dtTkSay_(tx, t, 'note', body, made); dtTkTell_(tx, user, t, t.title + ': ' + (body || (made[0] || {}).name).slice(0, 120)); }); });
  return apiTkGet_({ id: t.id }, user);
}
function apiTkFile_(p, user) { var t = dtTkOf_(p.id, user), list = dtWkJson_(t.attachments); Store.find('wf.task_note', function (n) { return n.task_id === t.id; }).forEach(function (n) { list = list.concat(dtWkJson_(n.attachments)); }); return dtWkFileOut_(list, p.fileId); }
/** Open tasks about a record. */
function apiTkAbout_(p, user) { var rec = dtWkRecord_(p.table, p.sourceId, user), sc = dtTkScope_(user), names = dtNames_(); return { about: rec, can: dtTkCan_(user), rows: Store.find('wf.task', function (t) { return t.source_table === rec.table && t.source_id === rec.id && dtTkSees_(user, t, sc); }).map(function (t) { return dtTkRow_(t, names, sc); }).sort(dtTkOrder_) }; }
function apiPjGet_(p, user) {
  var sc = dtTkScope_(user), names = dtNames_(), out = { people: dtWkPeople_(user, 'wf.task.view'), can: dtTkCan_(user), today: dtYmd_(dtDay_()), me: user.id, project: null };
  if (!p.id) return out;
  var x = sc.projects[p.id]; if (!x || !(sc.all || dtPjIn_(x, user))) throw new DtError('not_found', 'Not found');
  out.project = Object.assign(dtPjRow_(x, names), { version: x.version, leadId: x.lead_user_id, start: x.start_on ? dtYmd_(x.start_on) : '', note: x.note || '', members: dtWkJson_(x.member_ids).map(function (m) { return { id: m, name: names[m] || '' }; }), canEdit: x.lead_user_id === user.id || x.created_by === user.id || sc.all, canBill: user.can('ops.project_deal.view') });
  out.rows = Store.find('wf.task', function (t) { return t.project_id === x.id && t.status !== 'cancelled'; }).map(function (t) { return dtTkRow_(t, names, sc); }).sort(function (a, b) { return (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || dtTkOrder_(a, b); });
  return out;
}
/** tasks.projectSave {id, version, name, leadId, members, start, due, note, status: active | done | cancelled}. */
function apiPjSave_(p, user) {
  var x = p.id ? Store.get('wf.project', p.id) : null, errs = [], people = dtWkPeople_(user, 'wf.task.view'), a = p.start ? dtDateIn_(p.start) : '', b = p.due ? dtDateIn_(p.due) : '', st = p.status || 'active', lead = String(p.leadId || user.id), id;
  if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (x && !(x.lead_user_id === user.id || x.created_by === user.id || user.can('wf.task.view_all'))) throw new DtError('no_access', 'msg.no_access');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (!dtWkIds_([lead], people).length) errs.push({ field: 'leadId', message: 'Pick a person' });
  if (a === 'bad') errs.push({ field: 'start', message: 'Pick a date' }); if (b === 'bad' || (a && b && a !== 'bad' && b < a)) errs.push({ field: 'due', message: 'Pick a date' });
  if (['active', 'done', 'cancelled'].indexOf(st) < 0) errs.push({ field: 'status', message: 'msg.required' });
  if (x && st === 'done' && Store.find('wf.task', function (t) { return t.project_id === x.id && TK_OPEN_.indexOf(t.status) >= 0; }).length) errs.push({ field: 'status', message: 'Finish or cancel its tasks first' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run(x ? 'project_edit' : 'project_create', user, function (tx) {
    var ch = { name: String(p.name).trim().slice(0, 120), lead_user_id: lead, member_ids: dtWkIds_(p.members, people).filter(function (m) { return m !== lead; }), start_on: a || '', due_on: b || '', note: String(p.note || '').trim(), status: st }, old = x ? dtWkJson_(x.member_ids).concat([x.lead_user_id]) : [];
    if (x) { tx.update('wf.project', x.id, ch, p.version); id = x.id; } else id = tx.insert('wf.project', ch).id;
    ch.member_ids.concat([lead]).forEach(function (m) { if (m !== user.id && old.indexOf(m) < 0) dtNotify_(tx, m, 'You are on the project ' + ch.name, 'tasks'); });
  });
  return apiPjGet_({ id: id }, user);
}

/* ---------------------------------------------------------------- messages */
function dtTalkMember_(convId, user) { return Store.find('wf.conversation_member', function (m) { return m.conversation_id === convId && m.user_id === user.id && !m.left_at; })[0] || null; }
/** The conversation, when this person may read it: a member, or (about a record) anyone who may see the record. */
function dtTalkOf_(id, user) {
  var c = Store.get('wf.conversation', id), m = c ? dtTalkMember_(id, user) : null;
  if (!c || c.company_id !== user.companyId || !(c.kind === 'record' ? dtWkMaySee_(c.source_table, c.source_id, user) : m)) throw new DtError('not_found', 'Not found');
  return { c: c, m: m };
}
function dtTalkUnread_(c, m, user) { return !!c.last_at && c.last_by !== user.id && (!m.last_read_at || new Date(c.last_at) > new Date(m.last_read_at)); }
function dtTalkName_(c, user, names, members) { if (c.kind === 'direct') { var o = members.filter(function (m) { return m.user_id !== user.id; })[0]; return o ? names[o.user_id] || '' : ''; } return c.name || c.source_label || ''; }
function dtTalkMine_(user) { var mine = {}; Store.find('wf.conversation_member', function (m) { return m.user_id === user.id && !m.left_at; }).forEach(function (m) { mine[m.conversation_id] = m; }); return mine; }
function apiTalkList_(p, user) {
  var names = dtNames_(), mine = dtTalkMine_(user), by = {}; Store.find('wf.conversation_member', function (m) { return !!mine[m.conversation_id] && !m.left_at; }).forEach(function (m) { (by[m.conversation_id] = by[m.conversation_id] || []).push(m); });
  var rows = Store.find('wf.conversation', function (c) { return !!mine[c.id] && c.company_id === user.companyId && (c.kind !== 'record' || !!dtWkMaySee_(c.source_table, c.source_id, user)); }).map(function (c) {
    return { id: c.id, kind: c.kind, name: dtTalkName_(c, user, names, by[c.id] || []), last: c.last_text || '', lastBy: c.last_by === user.id ? '' : names[c.last_by] || '', at: c.last_at ? new Date(c.last_at).toISOString() : '', unread: dtTalkUnread_(c, mine[c.id], user), n: (by[c.id] || []).length };
  }).sort(function (a, b) { return a.at < b.at ? 1 : -1; });
  return { rows: rows, people: dtWkPeople_(user, 'wf.message.view').filter(function (x) { return x.id !== user.id; }), canSend: user.can('wf.message.create') };
}
/** talk.get {id | toUserId | table + sourceId, all, since}. Opening it marks it read. */
function apiTalkGet_(p, user) {
  var names = dtNames_(), c = null, m = null, rec = null, out;
  if (p.id) { var x = dtTalkOf_(p.id, user); c = x.c; m = x.m; }
  else if (p.table) { rec = dtWkRecord_(p.table, p.sourceId, user); c = Store.find('wf.conversation', function (k) { return k.kind === 'record' && k.source_table === rec.table && k.source_id === rec.id; })[0] || null; }
  else { if (p.toUserId === user.id || !dtWkIds_([p.toUserId], dtWkPeople_(user, 'wf.message.view')).length) throw new DtError('not_found', 'Not found'); var key = [user.id, p.toUserId].sort().join('|'); c = Store.find('wf.conversation', function (k) { return k.kind === 'direct' && k.pair_key === key; })[0] || null; }
  if (!c) return { id: '', kind: rec ? 'record' : 'direct', name: rec ? rec.label : names[p.toUserId] || '', toUserId: p.toUserId || '', record: rec, messages: [], members: [], more: false, me: user.id, canSend: user.can('wf.message.create') };
  if (c.kind === 'record' && !rec) rec = dtWkMaySee_(c.source_table, c.source_id, user); m = m || dtTalkMember_(c.id, user);
  var members = Store.find('wf.conversation_member', function (k) { return k.conversation_id === c.id && !k.left_at; });
  var rows = (p.all ? Store.withArchive(function () { return Store.find('wf.message', function (k) { return k.conversation_id === c.id; }); }) : Store.tail('wf.message', 1500).filter(function (k) { return k.conversation_id === c.id; })).sort(function (a, b) { return new Date(a.sent_at) - new Date(b.sent_at); }), more = !p.all && rows.length > 100;
  if (!p.all) rows = rows.slice(-100);
  out = { id: c.id, version: c.version, kind: c.kind, name: dtTalkName_(c, user, names, members), record: rec, members: members.map(function (k) { return { id: k.user_id, name: names[k.user_id] || '' }; }), more: more || (!p.all && rows.length < 100 && Store.find('wf.message', function (k) { return k.conversation_id === c.id; }).length > rows.length), me: user.id, canSend: user.can('wf.message.create'), canManage: c.kind === 'group',
    messages: rows.map(function (k) { return { id: k.id, mine: k.created_by === user.id, by: names[k.created_by] || '', text: k.taken_back_at ? '' : k.body, gone: !!k.taken_back_at, at: new Date(k.sent_at).toISOString(), files: k.taken_back_at ? [] : dtWkFilesShow_(k.attachments), canTakeBack: k.created_by === user.id && !k.taken_back_at && Date.now() - new Date(k.sent_at).getTime() < 15 * 60000 }; }) };
  if (m && dtTalkUnread_(c, m, user)) Tx.run('talk_read', user, function (tx) { tx.update('wf.conversation_member', m.id, { last_read_at: new Date() }); });
  return out;
}
/** talk.send {id | toUserId | table + sourceId, body, files}. The first message makes the conversation. */
function apiTalkSend_(p, user) {
  var body = String(p.body || '').trim(), x = p.id ? dtTalkOf_(p.id, user) : null, rec = null, c = x ? x.c : null, people = dtWkPeople_(user, 'wf.message.view');
  if (!body && !(p.files || []).length) throw new DtError('invalid', 'invalid', [{ field: 'body', message: 'msg.required' }]);
  if (body.length > 4000) throw new DtError('invalid', 'invalid', [{ field: 'body', message: 'At most 4,000 letters' }]);
  if (!c && p.table) rec = dtWkRecord_(p.table, p.sourceId, user);
  if (!c && !rec && (p.toUserId === user.id || !dtWkIds_([p.toUserId], people).length)) throw new DtError('not_found', 'Not found');
  if (c && c.kind === 'direct') { var other = Store.find('wf.conversation_member', function (k) { return k.conversation_id === c.id && k.user_id !== user.id; })[0]; if (!other || !dtWkIds_([other.user_id], people).length) throw new DtError('invalid', 'This person no longer works here'); }
  var made = dtWkFiles_(p.files), id = c ? c.id : '', key = [user.id, p.toUserId].sort().join('|');
  dtWkSave_(made, function () {
    Tx.run('talk_send', user, function (tx) {
      var now = new Date(), last = (body || (made[0] || {}).name || '').slice(0, 80), conv = c;
      // someone else may have started it meanwhile: looked up again inside the lock
      if (!conv) conv = Store.find('wf.conversation', function (k) { return rec ? k.kind === 'record' && k.source_table === rec.table && k.source_id === rec.id : k.kind === 'direct' && k.pair_key === key; })[0] || null;
      if (conv) { id = conv.id; tx.update('wf.conversation', id, { last_at: now, last_by: user.id, last_text: last }); }
      else { conv = tx.insert('wf.conversation', { kind: rec ? 'record' : 'direct', name: '', source_table: rec ? rec.table : '', source_id: rec ? rec.id : '', source_label: rec ? rec.label : '', pair_key: rec ? '' : key, last_at: now, last_by: user.id, last_text: last }); id = conv.id; if (!rec) tx.insert('wf.conversation_member', { conversation_id: id, user_id: p.toUserId, last_read_at: '', left_at: '' }); }
      var mem = Store.find('wf.conversation_member', function (k) { return k.conversation_id === id && k.user_id === user.id; })[0];
      if (mem) tx.update('wf.conversation_member', mem.id, { last_read_at: now, left_at: '' }); else tx.insert('wf.conversation_member', { conversation_id: id, user_id: user.id, last_read_at: now, left_at: '' });
      tx.insert('wf.message', { conversation_id: id, body: body, attachments: made, sent_at: now, taken_back_at: '' });
      // bringing someone into a record's conversation: they must be able to see the record
      if (rec || (conv && conv.kind === 'record')) dtWkIds_(p.tell, people).forEach(function (t) {
        var tu = Auth.context(Store.get('mdm.user', t), Store.get('mdm.company', user.companyId), ''); tu.companyId = user.companyId;
        if (t === user.id || !dtWkMaySee_(conv.source_table, conv.source_id, tu) || Store.find('wf.conversation_member', function (k) { return k.conversation_id === id && k.user_id === t && !k.left_at; }).length) return;
        tx.insert('wf.conversation_member', { conversation_id: id, user_id: t, last_read_at: '', left_at: '' });
      });
    });
  });
  return apiTalkGet_({ id: id }, user);
}
/** talk.group {id, name, users (added), leave}: a new group, a new name, more people, or leaving it. */
function apiTalkGroup_(p, user) {
  var x = p.id ? dtTalkOf_(p.id, user) : null, ids = dtWkIds_(p.users, dtWkPeople_(user, 'wf.message.view')).filter(function (u) { return u !== user.id; }), name = String(p.name || '').trim().slice(0, 80), id, errs = [];
  if (x && (x.c.kind !== 'group' || !x.m)) throw new DtError('no_access', 'msg.no_access');
  if (x && p.leave) { Tx.run('talk_leave', user, function (tx) { tx.update('wf.conversation_member', x.m.id, { left_at: new Date() }); }); return apiTalkList_({}, user); }
  if (!name) errs.push({ field: 'name', message: 'msg.required' }); if (!x && !ids.length) errs.push({ field: 'users', message: 'Pick a person' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('talk_group', user, function (tx) {
    var now = new Date();
    if (x) { id = x.c.id; tx.update('wf.conversation', id, { name: name }, p.version); }
    else { id = tx.insert('wf.conversation', { kind: 'group', name: name, source_table: '', source_id: '', source_label: '', pair_key: '', last_at: now, last_by: user.id, last_text: '' }).id; tx.insert('wf.conversation_member', { conversation_id: id, user_id: user.id, last_read_at: now, left_at: '' }); }
    ids.forEach(function (u) { var m = x ? Store.find('wf.conversation_member', function (k) { return k.conversation_id === id && k.user_id === u; })[0] : null; if (m) { if (m.left_at) tx.update('wf.conversation_member', m.id, { left_at: '' }); } else tx.insert('wf.conversation_member', { conversation_id: id, user_id: u, last_read_at: '', left_at: '' }); });
  });
  return apiTalkGet_({ id: id }, user);
}
function apiTalkTakeBack_(p, user) {
  var k = Store.get('wf.message', p.messageId), c = k ? dtTalkOf_(k.conversation_id, user).c : null;
  if (!k || k.created_by !== user.id || k.taken_back_at) throw new DtError('not_found', 'Not found');
  if (Date.now() - new Date(k.sent_at).getTime() >= 15 * 60000) throw new DtError('invalid', 'A message can be taken back for 15 minutes');
  Tx.run('talk_back', user, function (tx) { tx.update('wf.message', k.id, { body: '', taken_back_at: new Date() }); if (c.last_by === user.id && c.last_at && Math.abs(new Date(c.last_at) - new Date(k.sent_at)) < 1000) tx.update('wf.conversation', c.id, { last_text: '' }); });
  return apiTalkGet_({ id: c.id }, user);
}
function apiTalkFile_(p, user) { var k = Store.get('wf.message', p.messageId); if (!k || k.taken_back_at) throw new DtError('not_found', 'Not found'); dtTalkOf_(k.conversation_id, user); return dtWkFileOut_(dtWkJson_(k.attachments), p.fileId); }

/* ---------------------------------------------------------------- announcements */
/** Who this person is, for an audience: their departments (by role, and by employee record) and roles. */
function dtAnnWho_(uRow, ctx) {
  var deps = {}; Store.all('mdm.role').forEach(function (r) { if (ctx.roles.indexOf(r.code) >= 0 && r.department_code) deps[r.department_code] = true; });
  var d = dtWkDesig_(uRow); if (d && d.department_code) deps[d.department_code] = true;
  return { id: ctx.id || (uRow && uRow.id), deps: deps, roles: ctx.roles };
}
function dtAnnFor_(a, who) {
  var ids = dtWkJson_(a.audience_ids);
  return a.audience === 'everyone' ? true : a.audience === 'departments' ? ids.some(function (x) { return who.deps[x]; }) : a.audience === 'roles' ? ids.some(function (x) { return who.roles.indexOf(x) >= 0; }) : ids.indexOf(who.id) >= 0;
}
function dtAnnPeople_(a, user) { var co = Store.get('mdm.company', user.companyId); return dtUsersWith_(user, 'wf.announcement.view').filter(function (u) { return dtAnnFor_(a, dtAnnWho_(u, Auth.context(u, co, ''))); }); }
function dtAnnLive_(a) { return a.status === 'published' && (!a.valid_until || dtDay_(a.valid_until) >= dtDay_()); }
function dtAnnMine_(user) {
  var who = dtAnnWho_(Store.get('mdm.user', user.id), user), read = {}; Store.find('wf.announcement_read', function (r) { return r.user_id === user.id; }).forEach(function (r) { read[r.announcement_id] = r; });
  return Store.find('wf.announcement', function (a) { return a.company_id === user.companyId && dtAnnLive_(a) && dtAnnFor_(a, who); }).map(function (a) { var r = read[a.id]; return { a: a, r: r, todo: !r || (dtBool_(a.must_confirm) && !r.confirmed_at) }; });
}
function apiAnnList_(p, user) {
  var names = dtNames_(), make = user.can('wf.announcement.create'), out = { can: make, rows: dtAnnMine_(user).map(function (x) { return { id: x.a.id, title: x.a.title, at: x.a.published_at, by: names[x.a.created_by] || '', unread: !x.r, confirm: dtBool_(x.a.must_confirm) && !(x.r && x.r.confirmed_at), status: x.a.status }; }).sort(function (a, b) { return new Date(b.at) - new Date(a.at); }) };
  if (make) {
    out.all = Store.find('wf.announcement', function (a) { return a.company_id === user.companyId; }).sort(function (a, b) { return new Date(b.published_at) - new Date(a.published_at); }).slice(0, 100).map(function (a) { return { id: a.id, title: a.title, at: a.published_at, by: names[a.created_by] || '', status: a.status === 'published' && !dtAnnLive_(a) ? 'ended' : a.status }; });
    out.departments = Store.all('mdm.department').map(function (d) { return { id: d.code, name: d.name }; }); out.roles = Store.find('mdm.role', function (r) { return dtRoleOn_(r) && r.code !== 'DT_SUPER'; }).map(function (r) { return { id: r.code, name: r.name }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }); out.people = dtWkPeople_(user, 'wf.announcement.view');
  }
  return out;
}
/** Opening it counts as read. Who made it (and others who make them) also sees who has read it. */
function apiAnnGet_(p, user) {
  var a = Store.get('wf.announcement', p.id), make = user.can('wf.announcement.create'), mine = a && a.company_id === user.companyId ? dtAnnMine_(user).filter(function (x) { return x.a.id === a.id; })[0] : null;
  if (!a || a.company_id !== user.companyId || (!mine && !make)) throw new DtError('not_found', 'Not found');
  if (mine && !mine.r) Tx.run('ann_read', user, function (tx) { if (!Store.find('wf.announcement_read', function (r) { return r.announcement_id === a.id && r.user_id === user.id; }).length) tx.insert('wf.announcement_read', { announcement_id: a.id, user_id: user.id, read_at: new Date(), confirmed_at: '' }); });
  var names = dtNames_(), out = { id: a.id, version: a.version, title: a.title, body: a.body, at: a.published_at, by: names[a.created_by] || '', until: a.valid_until ? dtYmd_(a.valid_until) : '', mustConfirm: dtBool_(a.must_confirm), status: a.status === 'published' && !dtAnnLive_(a) ? 'ended' : a.status, files: dtWkFilesShow_(a.attachments), canConfirm: !!mine && dtBool_(a.must_confirm) && !(mine.r && mine.r.confirmed_at), confirmed: !!(mine && mine.r && mine.r.confirmed_at), canWithdraw: make && a.status === 'published', readers: null };
  if (make) { var rd = {}; Store.find('wf.announcement_read', function (r) { return r.announcement_id === a.id; }).forEach(function (r) { rd[r.user_id] = r; }); out.readers = dtAnnPeople_(a, user).map(function (u) { var r = rd[u.id]; return { name: u.display_name, read: r ? r.read_at : '', confirmed: r && r.confirmed_at ? r.confirmed_at : '' }; }).sort(function (x, y) { return (x.read ? 1 : 0) - (y.read ? 1 : 0) || String(x.name).localeCompare(String(y.name)); }); }
  return out;
}
/** ann.save {title, body, audience: everyone | departments | roles | people, ids, mustConfirm, until, files}: published at once; not changed afterwards. */
function apiAnnSave_(p, user) {
  var errs = [], until = p.until ? dtDateIn_(p.until) : '', ids = (p.ids || []).map(String);
  if (!String(p.title || '').trim()) errs.push({ field: 'title', message: 'msg.required' }); if (!String(p.body || '').trim()) errs.push({ field: 'body', message: 'msg.required' });
  if (['everyone', 'departments', 'roles', 'people'].indexOf(p.audience) < 0) errs.push({ field: 'audience', message: 'msg.required' });
  if (until === 'bad' || (until && until < dtDay_())) errs.push({ field: 'until', message: 'This day has passed' });
  var ok = { departments: function () { return Store.all('mdm.department').map(function (d) { return d.code; }); }, roles: function () { return Store.all('mdm.role').map(function (r) { return r.code; }); }, people: function () { return dtWkPeople_(user, 'wf.announcement.view').map(function (x) { return x.id; }); } }[p.audience], list = ok ? ok() : [];
  ids = ok ? ids.filter(function (x) { return list.indexOf(x) >= 0; }) : []; if (ok && !ids.length) errs.push({ field: 'ids', message: 'Pick at least one' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var made = dtWkFiles_(p.files), a = { title: String(p.title).trim().slice(0, 150), body: String(p.body).trim().slice(0, 8000), audience: p.audience, audience_ids: ids, must_confirm: !!p.mustConfirm, valid_until: until || '', attachments: made, published_at: new Date(), status: 'published' }, to = dtAnnPeople_(a, user), id;
  if (!to.length) { dtDocsTrash_(made); throw new DtError('invalid', 'invalid', [{ field: 'ids', message: 'Nobody here is in this audience' }]); }
  dtWkSave_(made, function () { Tx.run('ann_publish', user, function (tx) { id = tx.insert('wf.announcement', a).id; to.forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Announcement: ' + a.title, 'announcements|wf.announcement|' + id); }); }); });
  return apiAnnGet_({ id: id }, user);
}
function apiAnnConfirm_(p, user) {
  var x = dtAnnMine_(user).filter(function (z) { return z.a.id === p.id; })[0]; if (!x || !dtBool_(x.a.must_confirm)) throw new DtError('not_found', 'Not found');
  if (!(x.r && x.r.confirmed_at)) Tx.run('ann_confirm', user, function (tx) { var now = new Date(); if (x.r) tx.update('wf.announcement_read', x.r.id, { confirmed_at: now }); else tx.insert('wf.announcement_read', { announcement_id: x.a.id, user_id: user.id, read_at: now, confirmed_at: now }); });
  return apiAnnGet_({ id: p.id }, user);
}
function apiAnnWithdraw_(p, user) { var a = Store.get('wf.announcement', p.id); if (!a || a.company_id !== user.companyId || a.status !== 'published') throw new DtError('not_found', 'Not found'); Tx.run('ann_withdraw', user, function (tx) { tx.update('wf.announcement', a.id, { status: 'withdrawn' }, p.version); }); return apiAnnGet_({ id: a.id }, user); }
function apiAnnFile_(p, user) { var a = Store.get('wf.announcement', p.id); if (!a || a.company_id !== user.companyId || !(user.can('wf.announcement.create') || dtAnnMine_(user).some(function (x) { return x.a.id === a.id; }))) throw new DtError('not_found', 'Not found'); return dtWkFileOut_(dtWkJson_(a.attachments), p.fileId); }

/* ---------------------------------------------------------------- Home and nightly */
/** What Home shows: tasks due, late and to check; conversations with something new; announcements to read. */
function dtWkCounts_(user) {
  var out = { due: 0, late: 0, check: 0, messages: 0, anns: [] }, today = dtDay_();
  if (user.can('wf.task.view') && Config.has('wf.project')) Store.find('wf.task', function (t) { return t.company_id === user.companyId && TK_OPEN_.indexOf(t.status) >= 0; }).forEach(function (t) {
    if (t.status === 'to_check') { if (t.given_by === user.id) out.check++; return; }
    if (t.assignee_user_id !== user.id || !t.due_on) return; var d = dtDay_(t.due_on); if (d < today) out.late++; else if (d.getTime() === today.getTime()) out.due++;
  });
  if (user.can('wf.message.view') && Config.has('wf.conversation')) { var mine = dtTalkMine_(user); out.messages = Store.find('wf.conversation', function (c) { return !!mine[c.id] && c.company_id === user.companyId && dtTalkUnread_(c, mine[c.id], user) && (c.kind !== 'record' || !!dtWkMaySee_(c.source_table, c.source_id, user)); }).length; }
  if (user.can('wf.announcement.view') && Config.has('wf.announcement')) out.anns = dtAnnMine_(user).filter(function (x) { return x.todo; }).map(function (x) { return { id: x.a.id, title: x.a.title, confirm: dtBool_(x.a.must_confirm) }; }).slice(0, 3);
  return out;
}
/** Nightly: one notice a person with tasks due today, late or waiting for their check. */
function dtWorkNightly_(user) {
  if (!Config.has('wf.project') || (user.modules && user.modules.X5 === false)) return 0;
  if (dtSentToday_('task_reminders', user.companyId)) return 'sent today already';   // Jobs 10: a nightly run started again tells once
  var today = dtDay_(), by = {}, add = function (u, k) { if (!u) return; by[u] = by[u] || { due: 0, late: 0, check: 0 }; by[u][k]++; }, active = {};
  Store.find('mdm.user', function (u) { return u.status === 'active'; }).forEach(function (u) { active[u.id] = true; });
  Store.find('wf.task', function (t) { return t.company_id === user.companyId && TK_OPEN_.indexOf(t.status) >= 0; }).forEach(function (t) { if (t.status === 'to_check') add(t.given_by, 'check'); else if (t.due_on) { var d = dtDay_(t.due_on); if (d < today) add(t.assignee_user_id, 'late'); else if (d.getTime() === today.getTime()) add(t.assignee_user_id, 'due'); } });
  var ids = Object.keys(by).filter(function (u) { return active[u]; }); if (!ids.length) return 0;
  Tx.run('task_reminders', user, function (tx) { ids.forEach(function (u) { var x = by[u]; dtNotify_(tx, u, 'Tasks: ' + [x.late ? x.late + ' late' : '', x.due ? x.due + ' due today' : '', x.check ? x.check + ' to check' : ''].filter(String).join(', '), 'tasks'); }); });
  dtMarkSent_('task_reminders', user.companyId, today);
  return ids.length;
}
