/**
 * Drop 13.1 (design work/drop13/crm-design.md): leads and follow-ups (module C9, CRM) and customer quotations (module C3).
 * - A lead (sales.lead) is one record from the first enquiry to won or lost; it becomes a customer (a party) only when it buys.
 *   Own leads, unowned ones and those entered by oneself are seen; sales.lead.view_all sees and gives out all (dtCrmSees_).
 * - Follow-ups (sales.crm_activity): planned (kind, day, who) and done (what happened); recording one moves a new lead to contacted.
 * - Quotations (sales.quotation, quotation_line) are priced by the order's own engine (dtPriceOrder_), in rupees; a discount above the limit
 *   or a price below the lowest is approved (sales_discount) before sending. A revision keeps the number; the old one becomes revised.
 *   cq.order makes the draft order; an approved discount is not approved again while the order gives no lower price and no smaller
 *   quantity (dtQuoteCovers_, used by dtConfirmStep_).
 */
var CRM_ACTIONS = {
  'crm.home': { p: 'sales.lead.view', fn: function (p, u) { return apiCrmHome_(p, u); } },
  'crm.lead': { p: 'sales.lead.view', fn: function (p, u) { return apiCrmLead_(p, u); } },
  'crm.leadSave': { any: ['sales.lead.create', 'sales.lead.edit'], fn: function (p, u) { return apiCrmLeadSave_(p, u); } },
  'crm.stage': { p: 'sales.lead.edit', fn: function (p, u) { return apiCrmStage_(p, u); } },
  'crm.assign': { p: 'sales.lead.view_all', fn: function (p, u) { return apiCrmAssign_(p, u); } },
  'crm.link': { p: 'sales.lead.edit', fn: function (p, u) { return apiCrmLink_(p, u); } },
  'crm.activity': { any: ['sales.crm_activity.create', 'sales.crm_activity.edit'], fn: function (p, u) { return apiCrmActivity_(p, u); } },
  'crm.drop': { p: 'sales.crm_activity.edit', fn: function (p, u) { return apiCrmDrop_(p, u); } },
  'crm.customer': { any: ['sales.lead.view', 'sales.sales_order.view'], fn: function (p, u) { return apiCrmCustomer_(p, u); } },
  'crm.report': { p: 'sales.lead.view', fn: function (p, u) { return apiCrmReport_(p, u); } },
  'cq.list': { p: 'sales.quotation.view', fn: function (p, u) { return apiQuotes_(p, u); } },
  'cq.get': { p: 'sales.quotation.view', fn: function (p, u) { return apiQuoteGet_(p, u); } },
  'cq.save': { any: ['sales.quotation.create', 'sales.quotation.edit'], fn: function (p, u) { return apiCqSave_(p, u); } },
  'cq.send': { any: ['sales.quotation.create', 'sales.quotation.edit'], fn: function (p, u) { return apiQuoteSend_(p, u); } },
  'cq.pdf': { p: 'sales.quotation.view', fn: function (p, u) { return apiQuotePdf_(p, u); } },
  'cq.revise': { p: 'sales.quotation.create', fn: function (p, u) { return apiQuoteRevise_(p, u); } },
  'cq.close': { any: ['sales.quotation.create', 'sales.quotation.edit'], fn: function (p, u) { return apiQuoteClose_(p, u); } },
  'cq.order': { p: 'sales.sales_order.create', fn: function (p, u) { return apiQuoteOrder_(p, u); } }
};
var CRM_STAGES_ = ['new', 'contacted', 'qualified', 'quoted', 'won', 'lost'];
var CRM_OPEN_ = ['new', 'contacted', 'qualified', 'quoted'];
var CRM_SOURCES_ = ['walk_in', 'phone', 'whatsapp', 'email', 'website', 'referral', 'exhibition', 'social_media', 'advertisement', 'existing_customer', 'other'];
var CRM_LOST_ = ['price_high', 'competitor', 'no_budget', 'no_response', 'timing', 'not_a_fit', 'other'];
var CRM_KINDS_ = ['call', 'whatsapp', 'email', 'visit', 'meeting', 'demo', 'note'];
var CRM_PRIORITY_ = ['hot', 'warm', 'cold'];

function dtCrmSees_(user, l) { return l.company_id === user.companyId && (user.can('sales.lead.view_all') || !l.owner_user_id || l.owner_user_id === user.id || l.created_by === user.id); }
function dtCrmLeadOf_(id, user, open) {
  var l = Store.get('sales.lead', id); if (!l || l.deleted_at || !dtCrmSees_(user, l)) throw new DtError('not_found', 'Not found');
  if (open && CRM_OPEN_.indexOf(l.stage) < 0) throw new DtError('invalid', 'This lead is already closed. Open it again first');
  return l;
}
/** Follow-ups a person may see: their own, or of a lead they see; a customer's are seen by all who see leads. */
function dtCrmActs_(f) { return Store.find('sales.crm_activity', f); }
/** The next planned follow-up of each lead. */
function dtCrmNext_() { var m = {}; dtCrmActs_(function (a) { return a.status === 'planned' && a.lead_id; }).forEach(function (a) { var x = m[a.lead_id]; if (!x || dtDay_(a.due_on) < dtDay_(x.due_on)) m[a.lead_id] = a; }); return m; }
function dtCrmActOut_(a, names, leads, user) {
  var l = a.lead_id ? (leads ? leads[a.lead_id] : Store.get('sales.lead', a.lead_id)) : null, pt = !l && a.party_id ? dtParty_(a.party_id) : null;
  return { id: a.id, version: a.version, leadId: a.lead_id || '', partyId: a.party_id || '', name: l ? l.name : pt ? pt.name : '', kind: a.kind, due: a.due_on ? dtYmd_(a.due_on) : '', time: a.due_time || '', note: a.note || '', outcome: a.outcome || '', status: a.status,
    doneOn: a.done_on ? dtYmd_(a.done_on) : '', who: names[a.assigned_to] || '', whoId: a.assigned_to, phone: l ? l.phone_e164 || '' : pt ? pt.primary_phone || '' : '', mine: a.assigned_to === user.id };
}
function dtCrmLookups_(user) {
  return { sources: CRM_SOURCES_, lost: CRM_LOST_, kinds: CRM_KINDS_, stages: CRM_STAGES_, priorities: CRM_PRIORITY_, today: dtYmd_(dtDay_()), me: user.id, all: user.can('sales.lead.view_all'),
    states: Store.all('mdm.gst_state').filter(function (s) { return String(s.code) !== '96'; }).map(function (s) { return { code: s.code, name: s.name }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }),
    countries: Store.all('mdm.country').map(function (c) { return { code: c.code, name: c.name, dial: c.dial_code }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }),
    users: dtUsersWith_(user, 'sales.lead.view').map(function (u) { return { id: u.id, name: u.display_name || u.name }; }),
    can: { create: user.can('sales.lead.create'), edit: user.can('sales.lead.edit'), act: user.can('sales.crm_activity.create'), quote: user.can('sales.quotation.create'), party: user.can('mdm.party.create') && user.can('mdm.customer.create') } };
}
/** Everything the Leads screen shows: follow-ups due, the stages, the list (filtered by {q, stage, owner}). */
function apiCrmHome_(p, user) {
  var names = dtNames_(), today = dtDay_(), q = String(p.q || '').toLowerCase().trim(), leads = {}, idle = dtNum_(dtSetting_(user, 'crm.idle_days', '7')), next = dtCrmNext_(), last = {};
  var seen = Store.find('sales.lead', function (l) { return dtCrmSees_(user, l); }); seen.forEach(function (l) { leads[l.id] = l; });
  dtCrmActs_(function (a) { return a.status === 'done' && a.lead_id; }).forEach(function (a) { var d = dtDay_(a.done_on); if (!last[a.lead_id] || d > last[a.lead_id]) last[a.lead_id] = d; });
  var due = dtCrmActs_(function (a) { return a.company_id === user.companyId && a.status === 'planned' && (a.lead_id ? !!leads[a.lead_id] && CRM_OPEN_.indexOf(leads[a.lead_id].stage) >= 0 : true) && (a.assigned_to === user.id || (p.team && user.can('sales.lead.view_all'))); })
    .sort(function (a, b) { return new Date(a.due_on) - new Date(b.due_on); }).map(function (a) { var o = dtCrmActOut_(a, names, leads, user); o.late = dtDay_(a.due_on) < today; o.now = dtDay_(a.due_on).getTime() === today.getTime(); return o; });
  var stages = CRM_STAGES_.map(function (s) { var x = seen.filter(function (l) { return l.stage === s; }); return { stage: s, n: x.length, value: Ledger.r2(x.reduce(function (t, l) { return t + dtNum_(s === 'won' ? l.won_value : l.expected_value); }, 0)) }; });
  var rows = seen.filter(function (l) {
    if (p.stage === 'idle' ? !dtCrmIdle_(l, last, next, today, idle) : p.stage ? l.stage !== p.stage : CRM_OPEN_.indexOf(l.stage) < 0) return false;
    if (p.owner && (p.owner === 'none' ? l.owner_user_id : l.owner_user_id !== p.owner)) return false;
    return !q || [l.name, l.contact_person, l.phone_e164, l.email, l.lead_no, l.city, l.interest].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; });
  }).sort(function (a, b) { return String(b.lead_no).localeCompare(String(a.lead_no)); }).slice(0, 200).map(function (l) {
    var n = next[l.id];
    return { id: l.id, no: l.lead_no, name: l.name, contact: l.contact_person || '', phone: l.phone_e164 || '', email: l.email || '', interest: l.interest || '', stage: l.stage, priority: l.priority || '', city: l.city || '', value: dtNum_(l.expected_value), owner: names[l.owner_user_id] || '', date: dtYmd_(l.lead_date), next: n ? dtYmd_(n.due_on) : '', nextKind: n ? n.kind : '', late: !!n && dtDay_(n.due_on) < today };
  });
  return Object.assign(dtCrmLookups_(user), { due: due, pipeline: stages, rows: rows, idleDays: idle, idle: seen.filter(function (l) { return dtCrmIdle_(l, last, next, today, idle); }).length });
}
/** Open, nothing planned, and nothing recorded for the idle days. */
function dtCrmIdle_(l, last, next, today, days) { return CRM_OPEN_.indexOf(l.stage) >= 0 && !next[l.id] && Math.round((today - (last[l.id] || dtDay_(l.lead_date))) / 864e5) >= days; }

function apiCrmLead_(p, user) {
  var out = dtCrmLookups_(user); if (!p.id) { out.lead = null; return out; }
  var l = dtCrmLeadOf_(p.id, user), names = dtNames_(), pt = l.party_id ? dtParty_(l.party_id) : null;
  out.lead = { id: l.id, version: l.version, no: l.lead_no, date: dtYmd_(l.lead_date), name: l.name, contact: l.contact_person || '', country: l.country_code || 'IN', phone: l.phone || '', e164: l.phone_e164 || '', email: l.email || '', city: l.city || '', state: l.state_code || '', source: l.source, interest: l.interest || '',
    value: l.expected_value === '' || l.expected_value == null ? '' : dtNum_(l.expected_value), priority: l.priority || '', stage: l.stage, lost: l.lost_reason || '', lostNote: l.lost_note || '', wonValue: dtNum_(l.won_value), ownerId: l.owner_user_id || '', owner: names[l.owner_user_id] || '', by: names[l.created_by] || '',
    partyId: l.party_id || '', party: pt ? pt.name : '', isCustomer: !!(pt && dtCustomerByParty_(l.party_id)), open: CRM_OPEN_.indexOf(l.stage) >= 0, canEdit: user.can('sales.lead.edit') };
  out.acts = dtCrmActs_(function (a) { return a.lead_id === l.id && a.status !== 'cancelled'; }).sort(function (a, b) { return a.status === b.status ? (new Date(b.done_on || b.due_on) - new Date(a.done_on || a.due_on)) || (new Date(b.created_at) - new Date(a.created_at)) : a.status === 'planned' ? -1 : 1; }).map(function (a) { var o = dtCrmActOut_(a, names, null, user); o.late = a.status === 'planned' && dtDay_(a.due_on) < dtDay_(); return o; });
  out.quotes = user.can('sales.quotation.view') ? Store.find('sales.quotation', function (q) { return q.lead_id === l.id; }).sort(function (a, b) { return dtQuoteNo_(b).localeCompare(dtQuoteNo_(a)); }).map(dtQuoteRow_) : [];
  out.customers = out.can.edit && !l.party_id ? Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status === 'active'; }).map(function (c) { return { partyId: c.party_id, name: dtParty_(c.party_id).name }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }) : [];
  return out;
}
function dtCrmDup_(user, e164, email, notId) {
  var ph = String(e164 || ''), em = String(email || '').toLowerCase(), hit = [];
  if (!ph && !em) return hit;
  Store.find('sales.lead', function (l) { return l.company_id === user.companyId && l.id !== notId && CRM_OPEN_.indexOf(l.stage) >= 0 && ((ph && l.phone_e164 === ph) || (em && String(l.email || '').toLowerCase() === em)); }).forEach(function (l) { hit.push({ kind: 'lead', id: dtCrmSees_(user, l) ? l.id : '', name: l.name, no: l.lead_no, owner: dtNames_()[l.owner_user_id] || '' }); });
  apiPartyCheck_({ e164: ph ? [ph] : [], emails: em ? [em] : [] }, user).forEach(function (x) { hit.push({ kind: 'party', id: x.partyId, name: x.name, no: x.phone || '', owner: '' }); });
  return hit;
}
function apiCrmLeadSave_(p, user) {
  var l = p.id ? dtCrmLeadOf_(p.id, user) : null, errs = [], cc = String(p.country || 'IN');
  if (l ? !user.can('sales.lead.edit') : !user.can('sales.lead.create')) throw new DtError('no_access', 'msg.no_access');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (CRM_SOURCES_.indexOf(p.source) < 0) errs.push({ field: 'source', message: 'msg.required' });
  var ph = String(p.phone || '').trim() ? dtIntlPhone_(cc, p.phone, dtCountries_()) : { value: '', e164: '' }, em = String(p.email || '').trim().toLowerCase();
  if (ph.error) errs.push({ field: 'phone', message: ph.error });
  if (em && !EMAIL_RE.test(em)) errs.push({ field: 'email', message: 'Check the e-mail address' });
  if (!ph.value && !em && !ph.error) errs.push({ field: 'phone', message: 'Enter a phone number or an e-mail address' });
  if (p.state && cc === 'IN' && !Store.find('mdm.gst_state', function (s) { return String(s.code) === String(p.state); }).length) errs.push({ field: 'state', message: 'Pick the state' });
  var val = String(p.value === undefined || p.value === null ? '' : p.value).replace(/,/g, ''); if (val !== '' && !(Number(val) >= 0)) errs.push({ field: 'value', message: 'Enter an amount' });
  if (p.priority && CRM_PRIORITY_.indexOf(p.priority) < 0) errs.push({ field: 'priority', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (!p.ignoreDuplicates && !p.partyId && (!l || String(l.phone_e164 || '') !== ph.e164 || String(l.email || '') !== em)) {
    var dup = dtCrmDup_(user, ph.e164, em, l ? l.id : '').filter(function (x) { return !(l && x.kind === 'party' && x.id === l.party_id); }); if (dup.length) return { duplicates: dup };
  }
  var ch = { name: String(p.name).trim(), contact_person: String(p.contact || '').trim(), country_code: cc, phone: ph.value, phone_e164: ph.e164, email: em, city: String(p.city || '').trim(), state_code: cc === 'IN' ? String(p.state || '') : '96', source: p.source, interest: String(p.interest || '').trim(), expected_value: val === '' ? '' : Ledger.r2(val), priority: p.priority || '' }, id;
  Tx.run(l ? 'lead_edit' : 'lead_create', user, function (tx) {
    if (l) { tx.update('sales.lead', l.id, ch, p.version); id = l.id; return; }
    var owner = user.can('sales.lead.view_all') && p.ownerId !== undefined ? String(p.ownerId || '') : user.id;
    if (owner && owner !== user.id && !dtUsersWith_(user, 'sales.lead.view').some(function (u) { return u.id === owner; })) owner = user.id;
    var party = p.partyId ? Store.get('mdm.party', p.partyId) : null;
    id = tx.insert('sales.lead', Object.assign(ch, { lead_no: Numbers.next(tx, user, 'lead', dtDay_()), lead_date: dtDay_(), stage: 'new', owner_user_id: owner, party_id: party && party.company_id === user.companyId && dtCustomerByParty_(party.id) ? party.id : '' })).id;
    if (p.next && p.next.on) dtCrmPlan_(tx, user, { lead_id: id, party_id: '' }, p.next, owner || user.id);
    if (owner && owner !== user.id) dtNotify_(tx, owner, 'New lead for you: ' + ch.name, 'leads');
  });
  return apiCrmLead_({ id: id }, user);
}
function dtCrmPlan_(tx, user, ref, n, who) {
  var on = dtDateIn_(n.on), errs = [];
  if (!on || on === 'bad') errs.push({ field: 'nextOn', message: 'Pick a date' }); else if (on < dtDay_()) errs.push({ field: 'nextOn', message: 'This day has passed' });
  if (CRM_KINDS_.indexOf(n.kind) < 0 || n.kind === 'note') errs.push({ field: 'nextKind', message: 'msg.required' });
  if (n.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(n.time)) errs.push({ field: 'nextTime', message: 'Enter a time' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  return tx.insert('sales.crm_activity', { lead_id: ref.lead_id || '', party_id: ref.party_id || '', kind: n.kind, due_on: on, due_time: n.time || '', note: String(n.note || '').trim(), assigned_to: who, status: 'planned' });
}
/**
 * crm.activity {leadId | partyId, id (a planned one now done), kind, outcome, on, next: {kind, on, time, note}}: records what happened and
 * plans the next. Without an outcome and with next, only the next is planned.
 */
function apiCrmActivity_(p, user) {
  var a = p.id ? Store.get('sales.crm_activity', p.id) : null; if (p.id && (!a || a.company_id !== user.companyId || a.status !== 'planned')) throw new DtError('invalid', 'Already recorded');
  var leadId = a ? a.lead_id : p.leadId, partyId = a ? a.party_id : p.partyId, l = leadId ? dtCrmLeadOf_(leadId, user, true) : null, pt = !l && partyId ? Store.get('mdm.party', partyId) : null, out = String(p.outcome || '').trim(), errs = [], on = p.on ? dtDateIn_(p.on) : dtDay_(), has = p.next && p.next.on;
  if (!l && (!pt || pt.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (a && a.assigned_to !== user.id && !user.can('sales.lead.view_all') && !(l && l.owner_user_id === user.id)) throw new DtError('no_access', 'msg.no_access');
  if (!out && (a || !has)) errs.push({ field: 'outcome', message: 'Say what happened' });
  if (out && CRM_KINDS_.indexOf(p.kind || (a && a.kind)) < 0) errs.push({ field: 'kind', message: 'msg.required' });
  if (out && (on === 'bad' || on > dtDay_())) errs.push({ field: 'on', message: 'A day up to today' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var who = (l && l.owner_user_id) || user.id, kind = p.kind || (a && a.kind);
  Tx.run('crm_activity', user, function (tx) {
    if (out) {
      if (a) tx.update('sales.crm_activity', a.id, { status: 'done', kind: kind, outcome: out, done_on: on, done_by: user.id }, p.version);
      else tx.insert('sales.crm_activity', { lead_id: l ? l.id : '', party_id: l ? '' : pt.id, kind: kind, due_on: on, note: '', assigned_to: user.id, status: 'done', outcome: out, done_on: on, done_by: user.id });
      if (l) { var ch = {}; if (l.stage === 'new' && kind !== 'note') ch.stage = 'contacted'; if (!l.owner_user_id) ch.owner_user_id = user.id; if (Object.keys(ch).length) tx.update('sales.lead', l.id, ch); }
    }
    if (has) dtCrmPlan_(tx, user, { lead_id: l ? l.id : '', party_id: l ? '' : pt.id }, p.next, who);
  });
  return l ? apiCrmLead_({ id: l.id }, user) : apiCrmCustomer_({ partyId: pt.id }, user);
}
function apiCrmDrop_(p, user) {
  var a = Store.get('sales.crm_activity', p.id); if (!a || a.company_id !== user.companyId || a.status !== 'planned') throw new DtError('not_found', 'Not found');
  if (a.lead_id) dtCrmLeadOf_(a.lead_id, user); if (a.assigned_to !== user.id && !user.can('sales.lead.view_all')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('crm_drop', user, function (tx) { tx.update('sales.crm_activity', a.id, { status: 'cancelled' }, p.version); });
  return a.lead_id ? apiCrmLead_({ id: a.lead_id }, user) : apiCrmCustomer_({ partyId: a.party_id }, user);
}
/** crm.stage {id, stage, lost, note}: forward or back; lost needs a reason; won needs a customer (an order made from a quotation wins it by itself). */
function apiCrmStage_(p, user) {
  var l = dtCrmLeadOf_(p.id, user), errs = [];
  if (CRM_STAGES_.indexOf(p.stage) < 0 || p.stage === l.stage) errs.push({ field: 'stage', message: 'msg.required' });
  if (p.stage === 'won' && !l.party_id) errs.push({ field: 'stage', message: 'Make the lead a customer first' });
  if (p.stage === 'lost' && CRM_LOST_.indexOf(p.lost) < 0) errs.push({ field: 'lost', message: 'Say why' });
  if (p.stage === 'lost' && p.lost === 'other' && !String(p.note || '').trim()) errs.push({ field: 'note', message: 'Say why' });
  if (p.stage === 'lost' && Store.find('sales.quotation', function (q) { return q.lead_id === l.id && q.status === 'ordered'; }).length) errs.push({ field: 'stage', message: 'This lead has an order' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('lead_stage', user, function (tx) {
    dtCrmSetStage_(tx, user, l, p.stage, { lost_reason: p.stage === 'lost' ? p.lost : '', lost_note: p.stage === 'lost' ? String(p.note || '').trim() : '' }, p.version);
    // a lost lead takes its open quotations with it
    if (p.stage === 'lost') Store.find('sales.quotation', function (q) { return q.lead_id === l.id && ['approved', 'quote_sent', 'expired'].indexOf(q.status) >= 0; }).forEach(function (q) { tx.update('sales.quotation', q.id, { status: 'lost', lost_reason: p.lost, lost_note: String(p.note || '').trim() }); });
  });
  return apiCrmLead_({ id: l.id }, user);
}
function dtCrmSetStage_(tx, user, l, stage, more, version) {
  var closed = CRM_OPEN_.indexOf(stage) < 0;
  tx.update('sales.lead', l.id, Object.assign({ stage: stage, closed_on: closed ? dtDay_() : '', won_value: stage === 'won' ? dtNum_(l.won_value) : '' }, more || {}), version);
  tx.log('sales.lead', l.id, 'status', l.stage + ' → ' + stage + (more && more.lost_reason ? ' · ' + more.lost_reason + (more.lost_note ? ': ' + more.lost_note : '') : ''));
  if (closed) dtCrmActs_(function (a) { return a.lead_id === l.id && a.status === 'planned'; }).forEach(function (a) { tx.update('sales.crm_activity', a.id, { status: 'cancelled' }); });
}
function apiCrmAssign_(p, user) {
  var l = dtCrmLeadOf_(p.id, user), to = String(p.userId || '');
  if (!dtUsersWith_(user, 'sales.lead.view').some(function (u) { return u.id === to; })) throw new DtError('invalid', 'invalid', [{ field: 'userId', message: 'Pick a person' }]);
  Tx.run('lead_assign', user, function (tx) {
    tx.update('sales.lead', l.id, { owner_user_id: to }, p.version);
    dtCrmActs_(function (a) { return a.lead_id === l.id && a.status === 'planned'; }).forEach(function (a) { tx.update('sales.crm_activity', a.id, { assigned_to: to }); });
    tx.log('sales.lead', l.id, 'status', 'Given to ' + (dtNames_()[to] || '')); if (to !== user.id) dtNotify_(tx, to, 'Lead for you: ' + l.lead_no + ' ' + l.name, 'leads');
  });
  return apiCrmLead_({ id: l.id }, user);
}
/** The lead is this party (a customer just added, or one that was there). Its quotations follow. */
function apiCrmLink_(p, user) {
  var l = dtCrmLeadOf_(p.id, user), pt = Store.get('mdm.party', p.partyId);
  if (l.party_id) throw new DtError('invalid', 'This lead is already a customer');
  if (!pt || pt.company_id !== user.companyId || !dtCustomerByParty_(pt.id)) throw new DtError('invalid', 'invalid', [{ field: 'partyId', message: 'Pick a customer' }]);
  Tx.run('lead_link', user, function (tx) {
    tx.update('sales.lead', l.id, { party_id: pt.id }, p.version); tx.log('sales.lead', l.id, 'status', 'Customer: ' + pt.name);
    Store.find('sales.quotation', function (q) { return q.lead_id === l.id && !q.customer_party_id; }).forEach(function (q) {
      var w = q.status === 'awaiting_approval' && q.approval_id ? Store.get('wf.approval_request', q.approval_id) : null, n = Object.assign({}, q, { customer_party_id: pt.id });
      tx.update('sales.quotation', q.id, { customer_party_id: pt.id });
      if (w) tx.update('wf.approval_request', w.id, { document_hash: dtQuoteHash_(n, dtQuoteLines_(q.id)) });   // the same quotation, now with its customer
    });
  });
  return apiCrmLead_({ id: l.id }, user);
}
/** One customer in one place; each part only with its right. */
function apiCrmCustomer_(p, user) {
  var names = dtNames_();
  if (!p.partyId) return { parties: Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; }).map(function (c) { var x = dtParty_(c.party_id); return { partyId: c.party_id, name: x.name, phone: x.primary_phone || '' }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }) };
  var pt = Store.get('mdm.party', p.partyId); if (!pt || pt.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var crm = user.can('sales.lead.view'), c = dtPartyContacts_(pt.id), cu = dtCustomerByParty_(pt.id) || {}, leads = crm ? Store.find('sales.lead', function (l) { return l.party_id === pt.id && dtCrmSees_(user, l); }) : [], ids = leads.map(function (l) { return l.id; });
  var out = Object.assign(dtCrmLookups_(user), { party: { id: pt.id, name: pt.name, phone: pt.primary_phone || '', email: c.email, whatsapp: c.whatsapp, since: cu.since ? dtYmd_(cu.since) : '', credit: cu.credit_status || '', people: typeof dtPartyPeople_ === 'function' ? dtPartyPeople_(pt.id) : [] } });
  out.acts = crm ? dtCrmActs_(function (a) { return a.status !== 'cancelled' && (a.party_id === pt.id || ids.indexOf(a.lead_id) >= 0); }).sort(function (a, b) { return new Date(b.done_on || b.due_on) - new Date(a.done_on || a.due_on); }).slice(0, 50).map(function (a) { return dtCrmActOut_(a, names, null, user); }) : [];
  out.leads = leads.map(function (l) { return { id: l.id, no: l.lead_no, date: dtYmd_(l.lead_date), stage: l.stage, interest: l.interest || '' }; });
  if (user.can('sales.quotation.view')) out.quotes = Store.find('sales.quotation', function (q) { return q.customer_party_id === pt.id && q.status !== 'revised'; }).map(dtQuoteRow_).sort(function (a, b) { return b.no.localeCompare(a.no); }).slice(0, 20);
  if (user.can('sales.sales_order.view')) {
    var os = Store.find('sales.sales_order', function (o) { return o.customer_party_id === pt.id && o.status !== 'cancelled'; }), by = {}, top = {}; os.forEach(function (o) { by[o.id] = o; });
    out.orders = os.slice().sort(function (a, b) { return String(b.so_no).localeCompare(String(a.so_no)); }).slice(0, 20).map(function (o) { return { id: o.id, no: o.so_no, date: dtYmd_(o.order_date), total: dtNum_(o.total_value), status: o.status }; });
    Store.find('sales.so_line', function (l) { return !!by[l.sales_order_id]; }).forEach(function (l) { var t = top[l.item_id] = top[l.item_id] || { n: 0, last: '' }, d = dtYmd_(by[l.sales_order_id].order_date); t.n++; if (d > t.last) t.last = d; });
    out.items = Object.keys(top).sort(function (a, b) { return top[b].n - top[a].n; }).slice(0, 5).map(function (k) { return { item: (Store.get('mdm.item', k) || {}).name, n: top[k].n, last: top[k].last }; });
  }
  if (user.can('sales.invoice.view')) out.trend = dtCustTrend_(pt.id);   // Drop 19.56
  if (user.can('sales.invoice.view')) { var inv = Store.find('sales.invoice', function (i) { return i.customer_party_id === pt.id && i.status === 'issued'; }); out.billed = Ledger.r2(inv.reduce(function (s, i) { return s + dtNum_(i.grand_total); }, 0)); out.lastBill = inv.reduce(function (m, i) { var d = dtYmd_(i.invoice_date); return d > m ? d : m; }, ''); }
  if (user.can('fin.open_item.view')) { var oi = Store.find('fin.open_item', function (x) { return x.side === 'receivable' && x.party_id === pt.id && ['settled', 'written_off'].indexOf(x.status) < 0; }); out.due = Ledger.r2(oi.reduce(function (s, x) { return s + dtNum_(x.balance); }, 0)); out.late = Ledger.r2(oi.filter(function (x) { return dtNum_(x.balance) > 0 && x.due_date && dtDay_(x.due_date) < dtDay_(); }).reduce(function (s, x) { return s + dtNum_(x.balance); }, 0)); }
  return out;
}
/**
 * Drop 19.56: what a customer bought, before tax, less credit notes: the last 12 months one by one, this financial year so far and the
 * same months of last year.
 */
function dtCustTrend_(partyId) {
  var today = dtDay_(), ym = function (d) { return dtYmd_(d).slice(0, 7); }, m = {}, months = [];
  for (var k = 11; k >= 0; k--) { var x = new Date(today.getFullYear(), today.getMonth() - k, 1); months.push(ym(x)); }
  var fy = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1, from = dtYmd_(new Date(fy, 3, 1)), lastFrom = dtYmd_(new Date(fy - 1, 3, 1)), lastTo = dtYmd_(new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()));
  var now = 0, last = 0, add = function (d, v) { var day = dtYmd_(d), k = day.slice(0, 7); m[k] = (m[k] || 0) + v; if (day >= from) now += v; else if (day >= lastFrom && day <= lastTo) last += v; };
  Store.find('sales.invoice', function (i) { return i.customer_party_id === partyId && i.status !== 'cancelled' && i.status !== 'draft'; }).forEach(function (i) { add(i.invoice_date, dtNum_(i.taxable_value)); });
  if (Config.has('sales.credit_note')) Store.find('sales.credit_note', function (c) { return c.customer_party_id === partyId && c.status === 'posted'; }).forEach(function (c) { add(c.credit_date || c.created_at, -dtNum_(c.taxable_value)); });
  return { months: months.map(function (k) { return { m: k, v: Ledger.r2(m[k] || 0) }; }), thisYear: Ledger.r2(now), lastYear: Ledger.r2(last), fy: fy + '-' + String(fy + 1).slice(2) };
}
/** Leads that came in a period: by source and by person, won, lost and why. */
function apiCrmReport_(p, user) {
  var to = p.to ? dtDateIn_(p.to) : dtDay_(), from = p.from ? dtDateIn_(p.from) : to === 'bad' ? 'bad' : new Date(to.getFullYear(), to.getMonth() - 2, 1), names = dtNames_();
  if (from === 'bad' || to === 'bad' || from > to) throw new DtError('invalid', 'invalid', [{ field: 'from', message: 'Pick the dates' }]);
  var ls = Store.find('sales.lead', function (l) { var d = dtDay_(l.lead_date); return dtCrmSees_(user, l) && d >= from && d <= to; });
  var group = function (key, label) {
    var m = {}; ls.forEach(function (l) { var k = key(l), g = m[k] = m[k] || { key: k, name: label ? label(k) : k, n: 0, won: 0, lost: 0, value: 0 }; g.n++; if (l.stage === 'won') { g.won++; g.value = Ledger.r2(g.value + dtNum_(l.won_value)); } if (l.stage === 'lost') g.lost++; });
    return Object.keys(m).map(function (k) { var g = m[k]; g.pct = g.won + g.lost ? Math.round(g.won / (g.won + g.lost) * 1000) / 10 : null; return g; }).sort(function (a, b) { return b.n - a.n; });
  };
  var lost = {}; ls.forEach(function (l) { if (l.stage === 'lost') lost[l.lost_reason] = (lost[l.lost_reason] || 0) + 1; });
  var days = ls.filter(function (l) { return l.stage === 'won' && l.closed_on; }).map(function (l) { return Math.round((dtDay_(l.closed_on) - dtDay_(l.lead_date)) / 864e5); });
  return { from: dtYmd_(from), to: dtYmd_(to), total: group(function () { return 'all'; })[0] || { n: 0, won: 0, lost: 0, value: 0, pct: null }, bySource: group(function (l) { return l.source; }), byPerson: group(function (l) { return l.owner_user_id || ''; }, function (k) { return names[k] || ''; }),
    lost: Object.keys(lost).map(function (k) { return { reason: k, n: lost[k] }; }).sort(function (a, b) { return b.n - a.n; }), days: days.length ? Math.round(days.reduce(function (s, x) { return s + x; }, 0) / days.length) : null };
}

/* ---------------------------------------------------------------- quotations */
var QUOTE_LIVE_ = ['approved', 'quote_sent'];
function dtQuoteLines_(id) { return Store.find('sales.quotation_line', function (l) { return l.quotation_id === id; }).sort(function (a, b) { return a.line_no - b.line_no; }); }
function dtQuoteName_(q) { return q.customer_party_id ? dtParty_(q.customer_party_id).name : (Store.get('sales.lead', q.lead_id) || {}).name || ''; }
function dtQuoteNo_(q) { return q.quote_no + (dtNum_(q.revision) ? '-R' + dtNum_(q.revision) : ''); }
function dtQuoteRow_(q) { return { id: q.id, no: dtQuoteNo_(q), date: dtYmd_(q.quote_date), valid: dtYmd_(q.valid_until), name: dtQuoteName_(q), total: dtNum_(q.total_value), status: q.status }; }
function dtQuoteOf_(id, user) { var q = Store.get('sales.quotation', id); if (!q || q.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return q; }
function dtQuoteHash_(q, lines) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([q.customer_party_id || q.lead_id, dtNum_(q.total_value).toFixed(2), dtBool_(q.tax_inclusive), lines.map(function (l) { return [l.item_id, dtNum_(l.qty), l.uom_code, dtNum_(l.net_rate), dtNum_(l.line_amount)]; })]), Utilities.Charset.UTF_8)); }
function apiQuotes_(p, user) {
  var q = String(p.q || '').toLowerCase().trim(), st = p.status ? String(p.status).split(',') : null;
  var today = dtYmd_(dtDay_()), soon = dtYmd_(dtAddDays_(dtDay_(), 7));   // Drop 19.65: quotations whose validity ends within a week
  var rows = Store.find('sales.quotation', function (x) { return x.company_id === user.companyId && (st ? st.indexOf(x.status) >= 0 : x.status !== 'revised'); }).map(dtQuoteRow_).map(function (r) {
    if (r.valid && ['approved', 'quote_sent'].indexOf(r.status) >= 0 && r.valid >= today && r.valid <= soon) r.daysLeft = Math.round((dtDay_(r.valid) - dtDay_()) / 864e5); return r;
  }).filter(function (r) { return (!q || (r.no + ' ' + r.name).toLowerCase().indexOf(q) >= 0) && (!p.ending || r.daysLeft != null); });
  return { canCreate: user.can('sales.quotation.create'), rows: rows.sort(function (a, b) { return p.ending ? a.daysLeft - b.daysLeft : b.no.localeCompare(a.no); }).slice(0, 200) };
}
function apiQuoteGet_(p, user) {
  var out = p.noLookups ? {} : dtOrderLookups_(user), days = dtNum_(dtSetting_(user, 'quote.valid_days', '15')), terms = dtSetting_(user, 'quote.terms', 'none');
  out.defaults = { date: dtYmd_(dtDay_()), valid: dtYmd_(dtAddDays_(dtDay_(), days)), terms: terms === 'none' ? '' : terms };
  out.leads = !p.noLookups && user.can('sales.lead.view') ? Store.find('sales.lead', function (l) { return dtCrmSees_(user, l) && CRM_OPEN_.indexOf(l.stage) >= 0; }).map(function (l) { var cu = l.party_id ? dtCustomerByParty_(l.party_id) : null; return { id: l.id, name: l.name, no: l.lead_no, state: l.state_code || '', customerId: cu ? cu.id : '' }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }) : [];
  out.lostReasons = CRM_LOST_; out.order = null;
  if (!p.id) { out.quote = null; return out; }
  var q = dtQuoteOf_(p.id, user), items = {}, names = dtNames_(), l = q.lead_id ? Store.get('sales.lead', q.lead_id) : null, cu = q.customer_party_id ? dtCustomerByParty_(q.customer_party_id) : null, req = q.approval_id ? Store.get('wf.approval_request', q.approval_id) : null, o = q.sales_order_id ? Store.get('sales.sales_order', q.sales_order_id) : null;
  Store.all('mdm.item').forEach(function (i) { items[i.id] = i; });
  var ed = user.can('sales.quotation.edit') || user.can('sales.quotation.create'), live = QUOTE_LIVE_.indexOf(q.status) >= 0, past = dtDay_(q.valid_until) < dtDay_();
  out.quote = { id: q.id, version: q.version, no: dtQuoteNo_(q), date: dtYmd_(q.quote_date), valid: dtYmd_(q.valid_until), past: past, status: q.status, leadId: q.lead_id || '', lead: l ? l.lead_no : '', customerId: cu ? cu.id : '', name: dtQuoteName_(q), to: dtQuoteTo_(q), taxInclusive: dtBool_(q.tax_inclusive), taxable: dtNum_(q.taxable_value), tax: dtNum_(q.tax_total), total: dtNum_(q.total_value), words: dtRupeesInWords_(dtNum_(q.total_value)), intra: String(q.place_of_supply) === dtBranchState_(user),
    currency: q.currency_code && q.currency_code !== 'INR' ? q.currency_code : '', fxRate: dtNum_(q.fx_rate), fxTotal: dtNum_(q.fx_total),   // Drop 19.6
    terms: q.terms || '', note: q.note || '', by: names[q.created_by] || '', sentOn: q.sent_on ? dtYmd_(q.sent_on) : '', sentHow: q.sent_how || '', lost: q.lost_reason || '', lostNote: q.lost_note || '', orderId: o ? o.id : '', orderNo: o ? o.so_no : '', leadOpen: !!l && dtCrmSees_(user, l) && user.can('sales.lead.view'),
    waitingFor: q.status === 'awaiting_approval' && req ? Store.find('wf.approval_step', function (s) { return s.approval_request_id === req.id && !s.decision; }).map(function (s) { return names[s.assignee_user_id]; }) : [], approval: req ? req.status : '',
    seller: dtQuoteSeller_(q), canEdit: user.can('sales.quotation.edit') && (q.status === 'draft' || q.status === 'approved'), canSend: ed && live && !past, canOrder: live && !past && !!cu && user.can('sales.sales_order.create'), needsCustomer: live && !past && !cu, canRevise: user.can('sales.quotation.create') && ['quote_sent', 'expired', 'lost'].indexOf(q.status) >= 0,
    canLose: ed && ['approved', 'quote_sent', 'expired'].indexOf(q.status) >= 0, canCancel: ed && ['draft', 'approved'].indexOf(q.status) >= 0, canTakeBack: ed && q.status === 'awaiting_approval',
    lines: dtQuoteLines_(q.id).map(function (x) { var it = items[x.item_id] || {}; return { id: x.id, optional: dtBool_(x.optional), item_id: x.item_id, item: it.name, note: x.note || '', hsn: it.hsn_sac || '', qty: dtNum_(x.qty), uom: x.uom_code, list_rate: dtNum_(x.list_rate), manual_discount_pct: dtNum_(x.manual_discount_pct), net_rate: dtNum_(x.net_rate), entered_price: dtNum_(x.entered_price), line_amount: dtNum_(x.line_amount), fx_amount: x.fx_amount === '' || x.fx_amount == null ? null : dtNum_(x.fx_amount), taxable: dtNum_(x.taxable_value), tax: dtNum_(x.tax_amount), gst: dtNum_(dtTaxCode_(x.tax_code_id).gst_rate) }; }) };
  return out;
}
function dtQuoteTo_(q) {
  var st = function (c) { return (Store.find('mdm.gst_state', function (s) { return String(s.code) === String(c); })[0] || {}).name || ''; };
  if (q.customer_party_id) { var pt = dtParty_(q.customer_party_id), a = dtBillAddr_(pt.id) || {}, c = dtPartyContacts_(pt.id); return { name: dtPartyLegal_(pt), trade: dtPartyTrade_(pt), gstin: pt.gstin || '', address: [a.address_line1, a.address_line2, a.city, a.pin_code, st(a.state_code)].filter(Boolean).join(', '), email: c.email, phone: c.whatsapp || String(pt.primary_phone || '').replace(/\D/g, '') }; }
  var l = Store.get('sales.lead', q.lead_id) || {};
  return { name: l.name || '', contact: l.contact_person || '', gstin: '', address: [l.city, String(l.state_code) === '96' ? '' : st(l.state_code)].filter(Boolean).join(', '), email: l.email || '', phone: String(l.phone_e164 || '').replace(/\D/g, '') };
}
function dtQuoteSeller_(q) {
  var co = Store.get('mdm.company', q.company_id) || {}, br = Store.get('mdm.branch', q.branch_id) || Store.find('mdm.branch', function (b) { return b.company_id === q.company_id; })[0] || {};
  return { name: co.trade_name || co.legal_name || '', legal: co.legal_name || '', gstin: br.gstin || '', address: [br.address_line1 || co.address_line1, br.address_line2, br.city || co.city, br.pin_code || co.pin_code].filter(Boolean).join(', ') };
}
/** cq.save {id, version, customerId | leadId, quote_date, valid_until, terms, note, tax_inclusive, lines (as orders), ready}. ready: check the discount and make it ready to send. */
function apiCqSave_(p, user) {
  var q = p.id ? dtQuoteOf_(p.id, user) : null, errs = [], l = p.leadId ? dtCrmLeadOf_(p.leadId, user, true) : null;
  if (q ? !user.can('sales.quotation.edit') : !user.can('sales.quotation.create')) throw new DtError('no_access', 'msg.no_access');
  if (q && q.status !== 'draft' && q.status !== 'approved') throw new DtError('invalid', 'Only a quotation not yet sent can be changed. Make a revision');
  var cust = p.customerId ? Store.get('mdm.customer', p.customerId) : l && l.party_id ? dtCustomerByParty_(l.party_id) : null;
  if (cust && (cust.company_id !== user.companyId || cust.status === 'inactive')) cust = null;
  if (!cust && !l) errs.push({ field: 'customerId', message: 'Pick a customer or a lead' });
  if (!q && cust && typeof dtDocGate_ === 'function') dtDocGate_(user, cust.party_id, 'a new quotation');   // Drop 17.2
  if (!cust && l && !l.state_code) errs.push({ field: 'leadId', message: 'Enter the state of the lead first: GST depends on it' });
  if (cust && l && l.party_id && l.party_id !== cust.party_id) errs.push({ field: 'customerId', message: 'This lead is another customer' });
  if (cust && l && !l.party_id) errs.push({ field: 'customerId', message: 'Pick a customer or a lead' });
  var date = p.quote_date ? dtDateIn_(p.quote_date) : dtDay_(), valid = p.valid_until ? dtDateIn_(p.valid_until) : dtAddDays_(dtDay_(), dtNum_(dtSetting_(user, 'quote.valid_days', '15')));
  if (date === 'bad' || date > dtDay_()) errs.push({ field: 'quote_date', message: 'A day up to today' });
  if (valid === 'bad' || valid < dtDay_()) errs.push({ field: 'valid_until', message: 'This day has passed' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  // Drop 19.6: prices entered in a currency are worked in rupees at the quotation's rate, as on orders (Drop 11.4); the amounts agreed in it are kept
  var fx = typeof dtFxIn_ === 'function' ? dtFxIn_(user, p, date) : null, fxAmt = [];
  if (fx) {
    if (p.tax_inclusive) throw new DtError('invalid', 'invalid', [{ field: 'currency', message: 'Prices in a currency are before tax' }]);
    p = Object.assign({}, p, { lines: (p.lines || []).map(function (x, i) {
      var has = function (v) { return v !== undefined && v !== null && v !== ''; }, o = Object.assign({}, x);
      if (has(x.amount)) { fxAmt[i] = Ledger.r2(x.amount); o.amount = Ledger.r2(fxAmt[i] * fx.rate); }
      else if (has(x.price)) { fxAmt[i] = Ledger.r2(dtR4_(x.price) * dtNum_(x.qty)); o.amount = Ledger.r2(fxAmt[i] * fx.rate); }
      return o;
    }) });
  }
  var priced = dtPriceOrder_(user, cust || { party_id: '' }, cust ? null : String(l.state_code), p.lines, !!p.tax_inclusive, date), id = q ? q.id : '', out = {};
  if (fx) priced.lines.forEach(function (x, i) { if (fxAmt[i] === undefined) fxAmt[i] = Ledger.r2(x.amount / fx.rate); });
  // Drop 19.7: an optional line is priced and printed but not in the totals (the discount check still counts it)
  var opt = (p.lines || []).map(function (x) { return !!(x && x.optional); });
  if (opt.length && opt.every(Boolean)) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: 'At least one item must be firm: not every line can be optional' }]);
  if (opt.some(Boolean)) { priced.taxable = 0; priced.tax = 0; priced.lines.forEach(function (x, i) { if (opt[i]) return; priced.taxable += x.taxable; priced.tax += x.gst.total; }); priced.taxable = Ledger.r2(priced.taxable); priced.tax = Ledger.r2(priced.tax); priced.total = Ledger.r2(priced.taxable + priced.tax); }
  Tx.run(q ? 'quote_edit' : 'quote_create', user, function (tx) {
    var ch = { quote_date: date, valid_until: valid, lead_id: l ? l.id : '', customer_party_id: cust ? cust.party_id : '', tax_inclusive: !!p.tax_inclusive, place_of_supply: priced.pos, taxable_value: priced.taxable, tax_total: priced.tax, total_value: priced.total, terms: String(p.terms || '').trim(), note: String(p.note || '').trim(), status: 'draft', approval_id: '',
      currency_code: fx ? fx.cur : '', fx_rate: fx ? fx.rate : '', fx_total: fx ? Ledger.r2(fxAmt.reduce(function (t, x, i) { return opt[i] ? t : t + x; }, 0) + priced.tax / fx.rate) : '' }, row;   // Drop 19.6
    if (q) { row = tx.update('sales.quotation', q.id, ch, p.version); dtQuoteLines_(q.id).forEach(function (x) { tx.update('sales.quotation_line', x.id, { deleted_at: new Date() }); }); }
    else row = tx.insert('sales.quotation', Object.assign(ch, { quote_no: Numbers.next(tx, user, 'quotation', date), revision: 0 }));
    id = row.id;
    var lines = priced.lines.map(function (x, i) { return tx.insert('sales.quotation_line', { quotation_id: id, line_no: i + 1, item_id: x.item.id, qty: x.qty, uom_code: x.uom, factor: x.factor, list_rate: x.list_rate, manual_discount_pct: x.pct, entered_price: x.entered, line_amount: x.amount, net_rate: x.net, tax_code_id: x.tax_code_id, taxable_value: x.taxable, tax_amount: x.gst.total, note: String((p.lines[i] || {}).note || '').trim(), fx_amount: fx ? fxAmt[i] : '', optional: !!opt[i] }); });
    if (p.ready) out = dtQuoteReady_(tx, user, Object.assign({}, q || {}, row, ch, { id: id }), lines, priced);
  });
  var r = apiQuoteGet_({ id: id }, user); r.result = out; return r;
}
/** Ready to send, or waiting for the discount's approval (the same tiers as orders). */
function dtQuoteReady_(tx, user, q, lines, priced) {
  var rule = dtDiscountRule_(user), need = dtLevelFor_(rule.rules, priced.maxPct);
  if (priced.belowFloor && LEVELS_.indexOf(need) > LEVELS_.indexOf('L2')) need = 'L2';
  var self = rule.tt && dtBool_(rule.tt.self_authorise) && LEVELS_.indexOf(user.level) <= LEVELS_.indexOf(need);
  if ((priced.maxPct > 0 || priced.belowFloor) && !self) {
    var req = dtRaiseApprovalFor_(tx, user, rule.tt, { table: 'sales.quotation', id: q.id, no: dtQuoteNo_(q), total: q.total_value, hash: dtQuoteHash_(q, lines), link: 'quotes' }, priced.maxPct, need, 'D3');
    tx.update('sales.quotation', q.id, { status: 'awaiting_approval', approval_id: req.id });
    return { status: 'awaiting_approval', n: rule.limit === Infinity ? '' : rule.limit, approvers: req._names };
  }
  tx.update('sales.quotation', q.id, { status: 'approved' });
  return { status: 'approved' };
}
/** Approvals: how a quotation shows and what deciding it means. */
var QUOTE_SOURCE_ = {
  link: 'quotes',
  view: function (r, user) {
    var q = Store.get('sales.quotation', r.source_id) || {}, items = {}; Store.all('mdm.item').forEach(function (i) { items[i.id] = i; });
    return { icon: 'request_quote', order: { id: q.id, no: dtQuoteNo_(q), customer: dtQuoteName_(q), total: dtNum_(q.total_value), status: q.status }, reason: null,
      lines: dtQuoteLines_(q.id).map(function (l) { return { item: (items[l.item_id] || {}).name, qty: dtNum_(l.qty), list: dtNum_(l.list_rate), pct: dtNum_(l.manual_discount_pct), net: dtNum_(l.net_rate) }; }) };
  },
  decide: function (tx, user, r, decision, comment, now) {
    var q = Store.get('sales.quotation', r.source_id);
    if (!q || q.status !== 'awaiting_approval') { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: now }); return { status: q ? q.status : 'gone', no: q ? dtQuoteNo_(q) : '' }; }
    if (decision === 'approve' && dtQuoteHash_(q, dtQuoteLines_(q.id)) !== r.document_hash) { tx.update('wf.approval_request', r.id, { status: 'voided', closed_at: now }); tx.update('sales.quotation', q.id, { status: 'draft', approval_id: '' }); return { status: 'draft', no: dtQuoteNo_(q), message: 'The quotation changed after it was sent, so it went back to draft' }; }
    tx.update('wf.approval_request', r.id, { status: decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
    tx.update('sales.quotation', q.id, { status: decision === 'approve' ? 'approved' : 'draft' });
    tx.log('sales.quotation', q.id, decision === 'approve' ? 'approve' : 'reject', comment || '');
    return { status: decision === 'approve' ? 'approved' : 'draft', no: dtQuoteNo_(q) };
  }
};
/** Drop 17.1: the quotation's PDF comes from the document engine (Documents.gs). */
function dtQuoteBlob_(q, user) { return dtPdfBlob_(dtPdfModel_({ kind: 'quotation', id: q.id }, user)); }
function dtQuoteFile_(q) { return 'Quotation ' + dtQuoteNo_(q).replace(/[\/\\:*?"<>|]+/g, '-') + '.pdf'; }
function apiQuotePdf_(p, user) { var q = dtQuoteOf_(p.id, user); return { name: dtQuoteFile_(q), dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(dtQuoteBlob_(q, user).getBytes()) }; }
/** cq.send {id, version, how: email | whatsapp | print}. E-mail goes out here with the PDF; WhatsApp and print only record it. */
function apiQuoteSend_(p, user) {
  var q = dtQuoteOf_(p.id, user), l = q.lead_id ? Store.get('sales.lead', q.lead_id) : null, to = dtQuoteTo_(q), no = dtQuoteNo_(q);
  if (QUOTE_LIVE_.indexOf(q.status) < 0) throw new DtError('invalid', 'This quotation is not ready to send');
  if (dtDay_(q.valid_until) < dtDay_()) throw new DtError('invalid', 'It was valid until ' + dtYmd_(q.valid_until) + '. Make a revision');
  if (['email', 'whatsapp', 'print'].indexOf(p.how) < 0) throw new DtError('invalid', 'invalid', [{ field: 'how', message: 'msg.required' }]);
  if (p.how === 'email') {
    if (!to.email) throw new DtError('invalid', 'There is no e-mail address: add one first');
    if (typeof MailApp === 'undefined') throw new DtError('setup', 'E-mail is not available here');
    if (MailApp.getRemainingDailyQuota() <= 20) throw new DtError('invalid', 'Today\'s e-mails are nearly used up: send it tomorrow or by WhatsApp');
  }
  Tx.run('quote_send', user, function (tx) {
    tx.update('sales.quotation', q.id, { status: 'quote_sent', sent_on: dtDay_(), sent_how: p.how }, p.version); tx.log('sales.quotation', q.id, 'dispatch', no + ' · ' + p.how);
    if (Config.has('wf.outgoing_document')) tx.insert('wf.outgoing_document', { kind: 'quotation', source_table: 'sales.quotation', source_id: q.id, document_no: no, party_id: q.customer_party_id || '', how: p.how === 'print' ? 'printed' : p.how, sent_to: p.how === 'email' ? to.email : '', subject: p.how === 'email' ? 'Quotation ' + no : '', drive_file: '', file_name: '', source_version: dtNum_(q.version) + 1 });
    if (l && ['new', 'contacted', 'qualified'].indexOf(l.stage) >= 0) dtCrmSetStage_(tx, user, l, 'quoted');
    // the e-mail goes last, so a refused save sends nothing
    if (p.how === 'email') { var s = dtQuoteSeller_(q); MailApp.sendEmail({ to: to.email, subject: 'Quotation ' + no + ' · ' + s.name, htmlBody: '<p>Dear ' + dtHtmlEsc_(to.contact || to.name) + ',</p><p>Please find attached our quotation ' + dtHtmlEsc_(no) + ' for ₹' + dtMoney_(q.total_value).replace('₹', '') + ', valid until ' + dtYmd_(q.valid_until) + '.</p><p>' + dtHtmlEsc_(s.name) + '</p>', name: s.name || 'DigiTrans', attachments: [dtQuoteBlob_(q, user)] }); }
  });
  return apiQuoteGet_({ id: q.id, noLookups: true }, user);
}
/** A new revision of a sent, expired or lost quotation: a draft to change; the old one is kept as revised. */
function apiQuoteRevise_(p, user) {
  var q = dtQuoteOf_(p.id, user), id, l = q.lead_id ? Store.get('sales.lead', q.lead_id) : null;
  if (['quote_sent', 'expired', 'lost'].indexOf(q.status) < 0) throw new DtError('invalid', 'Only a quotation that was sent can be revised');
  if (l && CRM_OPEN_.indexOf(l.stage) < 0) throw new DtError('invalid', 'This lead is already closed. Open it again first');
  Tx.run('quote_revise', user, function (tx) {
    tx.update('sales.quotation', q.id, { status: 'revised' }, p.version);
    var n = { revision: dtNum_(q.revision) + 1, quote_date: dtDay_(), valid_until: dtAddDays_(dtDay_(), dtNum_(dtSetting_(user, 'quote.valid_days', '15'))), status: 'draft', revises_id: q.id };
    ['quote_no', 'lead_id', 'customer_party_id', 'tax_inclusive', 'place_of_supply', 'taxable_value', 'tax_total', 'total_value', 'terms', 'note'].forEach(function (k) { n[k] = q[k]; });
    id = tx.insert('sales.quotation', n).id;
    dtQuoteLines_(q.id).forEach(function (x) { var r = { quotation_id: id }; ['line_no', 'item_id', 'qty', 'uom_code', 'factor', 'list_rate', 'manual_discount_pct', 'entered_price', 'line_amount', 'net_rate', 'tax_code_id', 'taxable_value', 'tax_amount', 'note'].forEach(function (k) { r[k] = x[k]; }); tx.insert('sales.quotation_line', r); });
    tx.log('sales.quotation', id, 'amend', 'Revision ' + n.revision + ' of ' + q.quote_no);
  });
  return apiQuoteGet_({ id: id }, user);
}
/** cq.close {id, version, as: lost | cancelled | draft (takes back one waiting for approval), reason, note}. */
function apiQuoteClose_(p, user) {
  var q = dtQuoteOf_(p.id, user), errs = [], from = { lost: ['approved', 'quote_sent', 'expired'], cancelled: ['draft', 'approved'], draft: ['awaiting_approval'] }[p.as];
  if (!from) throw new DtError('invalid', 'invalid', [{ field: 'as', message: 'msg.required' }]);
  if (from.indexOf(q.status) < 0) throw new DtError('invalid', 'This quotation is already ' + q.status.replace('_', ' '));
  if (p.as === 'lost' && CRM_LOST_.indexOf(p.reason) < 0) errs.push({ field: 'reason', message: 'Say why' });
  if (p.as === 'lost' && p.reason === 'other' && !String(p.note || '').trim()) errs.push({ field: 'note', message: 'Say why' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('quote_close', user, function (tx) {
    if (p.as === 'draft') Store.find('wf.approval_request', function (r) { return r.source_id === q.id && ['submitted', 'in_review'].indexOf(r.status) >= 0; }).forEach(function (r) { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: new Date() }); });
    tx.update('sales.quotation', q.id, Object.assign({ status: p.as, lost_reason: p.as === 'lost' ? p.reason : '', lost_note: p.as === 'lost' ? String(p.note || '').trim() : '' }, p.as === 'draft' ? { approval_id: '' } : {}), p.version);
    tx.log('sales.quotation', q.id, p.as === 'cancelled' ? 'cancel' : 'status', p.as + (p.reason ? ' · ' + p.reason : '') + (p.note ? ': ' + p.note : ''));
  });
  return apiQuoteGet_({ id: q.id, noLookups: true }, user);
}
/** The draft order of a quotation: the same lines, units and amounts. */
function apiQuoteOrder_(p, user) {
  var q = dtQuoteOf_(p.id, user), cu = q.customer_party_id ? dtCustomerByParty_(q.customer_party_id) : null;
  if (!cu) throw new DtError('invalid', 'Make the lead a customer first');
  // Drop 19.6: a quotation in a currency makes an order in the same currency, at the same rate, with the same amounts in it
  var fxq = q.currency_code && q.currency_code !== 'INR';
  var r = apiOrderSave_({ customerId: cu.id, quotationId: q.id, tax_inclusive: dtBool_(q.tax_inclusive), currency: fxq ? q.currency_code : '', fx_rate: fxq ? dtNum_(q.fx_rate) : '',
    lines: dtQuoteLines_(q.id).filter(function (l) { return !dtBool_(l.optional) || (p.optional || []).indexOf(l.id) >= 0; }).map(function (l) { return { item_id: l.item_id, qty: dtNum_(l.qty), uom: l.uom_code, amount: fxq ? dtNum_(l.fx_amount) : dtNum_(l.line_amount) }; }) }, user);   // Drop 19.7: optional lines only when chosen
  return { orderId: r.order.id, orderNo: r.order.no };
}
/** Checked when an order made from a quotation is first saved (Sales.gs). */
function dtQuoteForOrder_(id, user, cust) {
  var q = dtQuoteOf_(id, user);
  if (QUOTE_LIVE_.indexOf(q.status) < 0) throw new DtError('invalid', q.status === 'ordered' ? 'This quotation already has an order' : 'This quotation is not open');
  if (dtDay_(q.valid_until) < dtDay_()) throw new DtError('invalid', 'It was valid until ' + dtYmd_(q.valid_until) + '. Make a revision');
  if (q.customer_party_id !== cust.party_id) throw new DtError('invalid', 'The quotation is for another customer');
  return q;
}
function dtQuoteOrdered_(tx, user, q, o, total) {
  tx.update('sales.quotation', q.id, { status: 'ordered', sales_order_id: o.id }, q.version); tx.log('sales.quotation', q.id, 'status', 'Order ' + o.so_no);
  var l = q.lead_id ? Store.get('sales.lead', q.lead_id) : null;
  if (l && l.stage !== 'won') dtCrmSetStage_(tx, user, l, 'won', { won_value: total, lost_reason: '', lost_note: '' });
  else if (l) tx.update('sales.lead', l.id, { won_value: Ledger.r2(dtNum_(l.won_value) + total) });
}
/** The order was cancelled: the quotation is open again (expired when its day has passed), and so is its lead. */
function dtQuoteReopen_(tx, user, o) {
  var q = o.quotation_id && Config.has('sales.quotation') ? Store.get('sales.quotation', o.quotation_id) : null; if (!q || q.status !== 'ordered' || q.sales_order_id !== o.id) return;
  tx.update('sales.quotation', q.id, { status: dtDay_(q.valid_until) < dtDay_() ? 'expired' : q.sent_on ? 'quote_sent' : 'approved', sales_order_id: '' });
  var l = q.lead_id ? Store.get('sales.lead', q.lead_id) : null; if (!l || l.stage !== 'won') return;
  if (Store.find('sales.quotation', function (x) { return x.lead_id === l.id && x.id !== q.id && x.status === 'ordered'; }).length) tx.update('sales.lead', l.id, { won_value: Math.max(0, Ledger.r2(dtNum_(l.won_value) - dtNum_(o.total_value))) });
  else dtCrmSetStage_(tx, user, l, 'quoted');
}
/** The discount was approved on the quotation and the order gives no lower price and no smaller quantity. */
function dtQuoteCovers_(o, lines) {
  var q = o.quotation_id && Config.has('sales.quotation') ? Store.get('sales.quotation', o.quotation_id) : null, r = q && q.approval_id ? Store.get('wf.approval_request', q.approval_id) : null;
  if (!r || r.status !== 'approved' || q.sales_order_id !== o.id || q.customer_party_id !== o.customer_party_id) return false;
  var ql = dtQuoteLines_(q.id), used = {};
  return lines.every(function (l) {
    var m = ql.filter(function (x) { return !used[x.id] && x.item_id === l.item_id && x.uom_code === l.uom_code && dtNum_(l.qty) >= dtNum_(x.qty) - 1e-9 && dtNum_(l.net_rate) >= dtNum_(x.net_rate) - 0.0001; })[0];
    if (m) { used[m.id] = true; return true; }
    var it = Store.get('mdm.item', l.item_id) || {};
    return !(dtNum_(l.manual_discount_pct) > 0) && !(it.floor_price !== '' && it.floor_price != null && dtNum_(l.net_rate) / dtLineF_(l) < dtNum_(it.floor_price) - 1e-9);
  });
}
/** Nightly: quotations past their day expire; each person is told of the follow-ups due, and once of a quotation ending within 3 days. */
function dtCrmNightly_(user) {
  if (!Config.has('sales.quotation')) return 0;
  var today = dtDay_(), n = 0, leads = {}, due = {}, ex = Store.find('sales.quotation', function (q) { return q.company_id === user.companyId && QUOTE_LIVE_.indexOf(q.status) >= 0 && dtDay_(q.valid_until) < today; });
  var soon = Store.find('sales.quotation', function (q) { return q.company_id === user.companyId && q.status === 'quote_sent' && dtDay_(q.valid_until) >= today && dtDay_(q.valid_until) <= dtAddDays_(today, 3) && !q.reminded_on; });
  Store.find('sales.lead', function (l) { return l.company_id === user.companyId && CRM_OPEN_.indexOf(l.stage) >= 0; }).forEach(function (l) { leads[l.id] = true; });
  if (user.modules.C9 !== false) dtCrmActs_(function (a) { return a.company_id === user.companyId && a.status === 'planned' && dtDay_(a.due_on) <= today && (!a.lead_id || leads[a.lead_id]); }).forEach(function (a) { if (a.assigned_to) due[a.assigned_to] = (due[a.assigned_to] || 0) + 1; });
  if (!ex.length && !soon.length && !Object.keys(due).length) return 0;
  Tx.run('crm_nightly', user, function (tx) {
    ex.forEach(function (q) { tx.update('sales.quotation', q.id, { status: 'expired' }); if (q.created_by) dtNotify_(tx, q.created_by, 'Quotation ' + dtQuoteNo_(q) + ' for ' + dtQuoteName_(q) + ' has expired', 'quotes'); n++; });
    soon.forEach(function (q) { tx.update('sales.quotation', q.id, { reminded_on: today }); if (q.created_by) dtNotify_(tx, q.created_by, 'Quotation ' + dtQuoteNo_(q) + ' for ' + dtQuoteName_(q) + ' ends on ' + dtYmd_(q.valid_until), 'quotes'); n++; });
    Object.keys(due).forEach(function (u) { dtNotify_(tx, u, 'Follow-ups due today or earlier: ' + due[u], 'leads'); n++; });
  });
  return n;
}
