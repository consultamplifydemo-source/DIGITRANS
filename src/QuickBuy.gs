/**
 * Drop 23. Spot and emergency purchases (design work/drop23/spot-emergency-design.md).
 * One document, purchase.quick_purchase with purchase.quick_purchase_line, raised by any employee: a spot purchase is approved
 * before buying; an emergency purchase is raised during or after the event and confirmed later, its bill due within
 * `quick.bill_hours`. The store records every one and who holds the goods; Accounts repays the buyer or pays the shop.
 * Constants and functions only: Apps Script loads the files in name order (tests/sim/loadorder.js).
 * This file so far: the action map, quick.list (task 1 of the plan), raising and approving (task 2: quick.approvers, quick.save,
 * quick.withdraw, QUICK_SOURCE_ for Approvals), the bill, the 24-hour rule and the block (task 3: quick.bill, quick.unblock, quick.file,
 * dtQuickBlocked_, dtQuickNightly_); the store entry and holders (task 4: quick.toStore, quick.store, quick.takeBack); Accounts (task 5: quick.account,
 * quick.repay, dtQuickForPay_ and dtQuickPaid_ for payroll); the review and shops to register (task 6: quick.review, quick.shops,
 * dtQuickReviewers_, dtQuickShopKey_, dtQuickShops_; register 10.29 in Registers.gs); after the final review: quick.sendBack (a wrong
 * bill back to the buyer), quick.repay with way none (a turned-down emergency not repaid, dtQuickNoRepayLines_), the repeat keys dtQuickItemKeys_.
 */
var QUICK_ACTIONS = {
  'quick.list': { p: 'purchase.quick_purchase.view', fn: function (p, u) { return apiQuickList_(p, u); } },
  'quick.get': { p: 'purchase.quick_purchase.view', fn: function (p, u) { return apiQuickGet_(p, u); } },   // task 8: the screen of one purchase
  'quick.approvers': { parts: ['desk'], p: 'purchase.quick_purchase.create', fn: function (p, u) { return apiQuickApprovers_(p, u); } },
  'quick.save': { parts: ['desk'], any: ['purchase.quick_purchase.create', 'purchase.quick_purchase.edit'], fn: function (p, u) { return apiQuickSave_(p, u); } },
  'quick.withdraw': { parts: ['desk'], p: 'purchase.quick_purchase.edit', fn: function (p, u) { return apiQuickWithdraw_(p, u); } },
  'quick.bill': { parts: ['desk'], any: ['purchase.quick_purchase.create', 'purchase.quick_purchase.edit', 'purchase.quick_purchase.approve'], fn: function (p, u) { return apiQuickBill_(p, u); } },
  'quick.unblock': { parts: ['desk'], p: 'purchase.quick_purchase.unblock', fn: function (p, u) { return apiQuickUnblock_(p, u); } },
  'quick.file': { p: 'purchase.quick_purchase.view', fn: function (p, u) { return apiQuickFile_(p, u); } },
  'quick.toStore': { parts: ['desk'], p: 'purchase.quick_purchase.store', fn: function (p, u) { return apiQuickToStore_(p, u); } },
  'quick.store': { parts: ['desk'], p: 'purchase.quick_purchase.store', fn: function (p, u) { return apiQuickStore_(p, u); } },
  'quick.takeBack': { parts: ['desk'], p: 'purchase.quick_purchase.store', fn: function (p, u) { return apiQuickTakeBack_(p, u); } },
  'quick.account': { p: 'purchase.quick_purchase.account', fn: function (p, u) { return apiQuickAccount_(p, u); } },
  'quick.repay': { p: 'purchase.quick_purchase.account', fn: function (p, u) { return apiQuickRepay_(p, u); } },
  'quick.sendBack': { any: ['purchase.quick_purchase.store', 'purchase.quick_purchase.account'], fn: function (p, u) { return apiQuickSendBack_(p, u); } },   // final review: a wrong bill back to the buyer
  'quick.review': { parts: ['desk'], any: ['purchase.quick_purchase.create', 'purchase.quick_purchase.edit', 'purchase.quick_purchase.approve'], fn: function (p, u) { return apiQuickReview_(p, u); } },
  'quick.shops': { parts: ['desk'], any: ['mdm.vendor.review', 'purchase.quick_purchase.approve'], fn: function (p, u) { return apiQuickShops_(p, u); } }
};
/** One row of a list. */
/** Drop 23.1: a repair names its asset: one of the fixed asset register (module X2) or said in words. */
function dtQuickAssetsOn_(user) { return !!(user.modules && user.modules.X2); }
function dtQuickAssets_(user) {
  if (!dtQuickAssetsOn_(user)) return null;
  return Store.find('mdm.asset', function (a) { return a.company_id === user.companyId && a.status === 'in_use' && !a.deleted_at; })
    .map(function (a) { return { id: a.id, no: a.asset_no, name: a.name }; }).sort(function (a, b) { return String(a.no).localeCompare(String(b.no)); });
}
function dtQuickAssetLabel_(r) {
  if (r.asset_id) { var a = Store.get('mdm.asset', r.asset_id); if (a) return a.asset_no + ' ' + a.name; }
  return r.asset_note || '';
}
/** Other repairs of the same asset (the register's, or the same words) within 90 days either side of this one, for the approver and the reviewer. */
function dtQuickAssetRepeats_(q) {
  var key = function (r) { return r.asset_id ? 'a:' + r.asset_id : r.asset_note ? 't:' + String(r.asset_note).toUpperCase().replace(/[^A-Z0-9ऀ-ൿ]+/g, '') : ''; }, k = key(q);
  if (!k || k === 't:') return [];
  var at = dtDay_(q.bill_date || q.created_at), span = 90 * 86400000;
  return Store.find('purchase.quick_purchase', function (r) {
    return r.id !== q.id && r.company_id === q.company_id && !r.deleted_at && ['withdrawn', 'cancelled'].indexOf(r.status) < 0 && key(r) === k && Math.abs(dtDay_(r.bill_date || r.created_at) - at) <= span;
  }).sort(function (a, b) { return dtDay_(b.bill_date || b.created_at) - dtDay_(a.bill_date || a.created_at); })
    .map(function (r) { return { id: r.id, no: r.qp_no, date: dtYmd_(r.bill_date || r.created_at), kind: r.kind, amount: dtNum_(r.amount) || dtNum_(r.est_amount), reason: r.reason || '' }; });
}
function dtQuickOut_(r) {
  return { id: r.id, qp_no: r.qp_no, kind: r.kind, status: r.status, buyer_user_id: r.buyer_user_id, buyer: dtUserName_(r.buyer_user_id),
    entered_by: r.entered_by || '', entered: dtUserName_(r.entered_by), decision: r.decision || '', bill_date: r.bill_date ? dtYmd_(r.bill_date) : '', approver_user_id: r.approver_user_id, approver: dtUserName_(r.approver_user_id), purpose_kind: r.purpose_kind, reason: r.reason || '',
    asset_id: r.asset_id || '', asset: dtQuickAssetLabel_(r), est_amount: dtNum_(r.est_amount), amount: dtNum_(r.amount), paid_by: r.paid_by || '', late: dtBool_(r.late), blocked: dtBool_(r.blocked),
    bill_no: r.bill_no || '', shop_name: r.shop_name || '', review_due: r.review_due ? dtYmd_(r.review_due) : '', created_at: r.created_at,
    repay_way: r.repay_way || '', repaid: !!r.repaid_at, reviewed: !!r.reviewed_at, review_overdue: dtQuickReviewLate_(r, dtDay_()) };
}
/**
 * quick.list {mine?, status?, kind?, review?}: the rows the person may see. `review`: only the emergencies waiting for this person's review. Their own (as buyer, or entered by them), those they are the
 * approver of, for the store (`purchase.quick_purchase.store`) those waiting for the store entry (bought), for Accounts
 * (`purchase.quick_purchase.account`) those waiting for the bill to be dealt with (stored) or the buyer to be repaid (accounted, paid by the employee). Holders of `purchase.quick_purchase.approve`
 * (Purchase head, owner, General Manager) see all. `mine` keeps only the person's own. Newest first, at most 500.
 */
function apiQuickList_(p, user) {
  p = p || {};
  if (p.review) return { rows: dtQuickToReview_(user).map(dtQuickOut_), can: dtQuickCan_(user) };   // the counts come with the tile page's first call (mine)
  var desk = dtUserPartOn_(user, 'desk'), all = desk && !p.mine && user.can('purchase.quick_purchase.approve'), store = desk && !p.mine && user.can('purchase.quick_purchase.store'), acct = !p.mine && user.can('purchase.quick_purchase.account');
  var rows = Store.find('purchase.quick_purchase', function (r) {
    if (r.company_id !== user.companyId || r.deleted_at) return false;
    if (p.status && r.status !== p.status) return false;
    if (p.kind && r.kind !== p.kind) return false;
    if (all) return true;
    if (r.buyer_user_id === user.id || r.entered_by === user.id) return true;
    if (p.mine) return false;
    return r.approver_user_id === user.id || (store && r.status === 'bought') || (acct && (r.status === 'stored' || (r.status === 'accounted' && r.paid_by === 'employee' && !r.repay_way)));
  });
  rows.sort(function (a, b) { return String(b.qp_no).localeCompare(String(a.qp_no)); });
  return { rows: rows.slice(0, 500).map(dtQuickOut_), can: dtQuickCan_(user, !!p.mine) };
}

// ---------------------------------------------------------------- Task 2: raising and approving
var QUICK_STOCK_REASONS_ = ['not_where_needed', 'store_unreachable'];
/** A setting that is a comma-separated list of codes, in lower case. */
function dtQuickCodes_(user, key, dflt) { return String(Config.setting(user.companyId, key, dflt) || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(String); }
/** The most a spot or an emergency purchase may cost (with GST). */
function dtQuickCap_(user, kind) { return kind === 'spot' ? dtPSetting_(user, 'quick.spot_cap', 5000) : dtPSetting_(user, 'quick.emergency_cap', 50000); }
function dtQuickRupees_(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
/** A person as {id, level, dt}: from an Auth context, an mdm.user row or a user id. */
function dtQuickWho_(x) {
  if (!x) return null;
  if (typeof x.can === 'function') return { id: x.id, level: x.level || '', dt: !!x.isDigiTrans };
  var row = typeof x === 'string' ? Store.get('mdm.user', x) : (x.login !== undefined ? x : Store.get('mdm.user', x.id));
  if (!row) return null;
  var c = Auth.context(row, dtCompanyNow_(), '');
  return { id: row.id, level: c.level || '', dt: !!c.isDigiTrans };
}
/** The users who are the buyer's line managers (the nearest filled position up the chart). */
function dtQuickLineIds_(buyerId) {
  var e = typeof dtEmpOf_ === 'function' ? dtEmpOf_({ id: buyerId }) : null;
  if (!e || typeof dtLineManagers_ !== 'function') return [];
  return dtLineManagers_(e).map(function (m) { var u = dtUserOfEmp_(m); return u ? u.id : ''; }).filter(String);
}
/** Is `person` senior to `buyer`: a higher authority level (L1 highest), or the buyer's line manager. Never the buyer. */
function dtQuickSenior_(buyer, person, lineIds) {
  var b = dtQuickWho_(buyer), p = dtQuickWho_(person);
  if (!b || !p || b.id === p.id) return false;
  var lb = LEVELS_.indexOf(b.level), lp = LEVELS_.indexOf(p.level);
  if (lp >= 0 && (lb < 0 || lp < lb)) return true;
  return (lineIds || dtQuickLineIds_(b.id)).indexOf(p.id) >= 0;
}
/**
 * The people who may approve a purchase of this buyer: active, senior to the buyer, not the buyer and not the person asking.
 * The DigiTrans account only when nobody at the client qualifies. [{id, name, level, line}], line managers first, then by level.
 */
function dtQuickApproverList_(user, buyerId) {
  var lines = dtQuickLineIds_(buyerId), b = dtQuickWho_(buyerId), company = dtCompanyNow_();
  var out = Store.find('mdm.user', function (u) { return u.status === 'active' && u.id !== buyerId && u.id !== user.id; }).map(function (u) {
    var c = Auth.context(u, company, ''), who = { id: u.id, level: c.level || '', dt: !!c.isDigiTrans };
    return dtQuickSenior_(b, who, lines) ? { id: u.id, name: u.display_name, level: who.level, line: lines.indexOf(u.id) >= 0, dt: who.dt } : null;
  }).filter(Boolean);
  var client = out.filter(function (x) { return !x.dt; });
  return (client.length ? client : out).map(function (x) { return { id: x.id, name: x.name, level: x.level, line: x.line }; })
    .sort(function (a, b) { return (b.line - a.line) || (LEVELS_.indexOf(a.level) - LEVELS_.indexOf(b.level)) || String(a.name).localeCompare(String(b.name)); });
}
/** Drop 23.2: a buyer whose level is on `quick.no_approver_levels` (L1, L2 by default; `none` = everyone needs one) buys without an approver. */
function dtQuickSelfOk_(user, buyerId) {
  var levels = dtQuickCodes_(user, 'quick.no_approver_levels', 'L1,L2'), b = dtQuickWho_(buyerId);
  return !!(b && b.level && levels.indexOf(String(b.level).toLowerCase()) >= 0);
}
/** quick.approvers {buyerId}: who may approve (buyer: the person asking unless named); `none` when the buyer needs no approver. */
function apiQuickApprovers_(p, user) {
  var buyerId = p.buyerId || user.id, b = Store.get('mdm.user', buyerId);
  if (!b || b.status !== 'active') throw new DtError('not_found', 'Not found');
  var none = dtQuickSelfOk_(user, buyerId), out = { rows: none ? [] : dtQuickApproverList_(user, buyerId), none: none };
  if (p.form) Object.assign(out, dtQuickFormLookups_(user));   // task 8: what the form offers
  return out;
}
/** The key of an item for the repeat rule: its id, else its words in lower case with only letters and digits ("Tarpaulin 10 x 12" = "tarpaulin10x12"). */
function dtQuickItemKey_(line) {
  var id = line.itemId || line.item_id;
  if (id) return 'i:' + id;
  return dtQuickWordsKey_(line.description);
}
function dtQuickWordsKey_(words) { return 't:' + String(words || '').toLowerCase().replace(/(\d)\s*[x×]\s*(?=\d)/g, '$1x').replace(/[^a-z0-9ऀ-ॿഀ-ൿ]+/g, ''); }
/** Every key of a line for the repeat rule (final review): its item's id, and its words (the description, else the item's name), so a free-text
 * line the store later maps to an item still matches the same words typed again, and a pick of that item matches the words. */
function dtQuickItemKeys_(line) {
  var id = line.itemId || line.item_id, words = String(line.description || '').trim();
  if (!words && id) words = (Store.get('mdm.item', id) || {}).name || '';
  var out = [];
  if (id) out.push('i:' + id);
  var t = dtQuickWordsKey_(words); if (t !== 't:') out.push(t);
  return out;
}
/** How many spot and emergency purchases the buyer raised in the last `quick.period_days`, not withdrawn and not turned down before buying. */
function dtQuickCount_(buyerId, now, skipId) {
  var co = (Store.get('mdm.user', buyerId) || {}).company_id, days = dtNum_(Config.setting(Store._co || co, 'quick.period_days', '30')) || 30, since = new Date(now || new Date()).getTime() - days * 864e5;
  return Store.find('purchase.quick_purchase', function (r) {
    return r.buyer_user_id === buyerId && r.id !== skipId && !r.deleted_at && r.status !== 'withdrawn' && r.status !== 'turned_down' && new Date(r.created_at).getTime() >= since;
  }).length;
}
/** The spot purchase within the period that already bought one of these items (keys {key: true}: any key of a line shared), or null. */
function dtQuickRepeat_(user, keys, skipId, now) {
  var since = now.getTime() - dtPSetting_(user, 'quick.period_days', 30) * 864e5, spots = {}, n = 0;
  Store.find('purchase.quick_purchase', function (r) {
    return r.company_id === user.companyId && r.kind === 'spot' && r.id !== skipId && !r.deleted_at && r.status !== 'withdrawn' && r.status !== 'turned_down' && new Date(r.created_at).getTime() >= since;
  }).forEach(function (r) { spots[r.id] = r; n++; });
  if (!n) return null;
  var hit = Store.find('purchase.quick_purchase_line', function (l) { return spots[l.quick_purchase_id] && !l.deleted_at && dtQuickItemKeys_(l).some(function (k) { return keys[k]; }); })[0];
  return hit ? spots[hit.quick_purchase_id] : null;
}
/** May the person see this purchase: buyer, entered by, approver, holders of the approve, store or account rights, a person holding an
 * open approval step on it, or (an emergency) one of its reviewers (dtQuickReviewers_: the approver's line managers, else the Purchase head). */
function dtQuickSees_(user, r) {
  if (r.buyer_user_id === user.id || r.entered_by === user.id || r.approver_user_id === user.id || user.can('purchase.quick_purchase.approve') || user.can('purchase.quick_purchase.store') || user.can('purchase.quick_purchase.account')) return true;
  if (Store.find('wf.approval_step', function (s) { if (s.assignee_user_id !== user.id || s.decision) return false; var q = Store.get('wf.approval_request', s.approval_request_id); return !!q && q.source_table === 'purchase.quick_purchase' && q.source_id === r.id; }).length) return true;
  return r.kind === 'emergency' && dtQuickReviewers_(user, r).indexOf(user.id) >= 0;
}
function dtQuickLines_(id) { return Store.find('purchase.quick_purchase_line', function (l) { return l.quick_purchase_id === id && !l.deleted_at; }).sort(function (a, b) { return dtNum_(a.line_no) - dtNum_(b.line_no); }); }
/** A message in the record's own conversation (module X8), the buyer, the approver and the person entering it its members. */
function dtQuickTalk_(tx, user, q, body) {
  if (user.modules && user.modules.X8 === false) return;
  var now = new Date(), conv = Store.find('wf.conversation', function (k) { return k.kind === 'record' && k.source_table === 'purchase.quick_purchase' && k.source_id === q.id; })[0];
  if (conv) tx.update('wf.conversation', conv.id, { last_at: now, last_by: user.id, last_text: body.slice(0, 80) });
  else conv = tx.insert('wf.conversation', { kind: 'record', name: '', source_table: 'purchase.quick_purchase', source_id: q.id, source_label: q.qp_no, pair_key: '', last_at: now, last_by: user.id, last_text: body.slice(0, 80) });
  var have = {}; Store.find('wf.conversation_member', function (m) { return m.conversation_id === conv.id; }).forEach(function (m) { have[m.user_id] = true; });
  [user.id, q.buyer_user_id, q.approver_user_id].forEach(function (u) { if (!u || have[u]) return; have[u] = true; tx.insert('wf.conversation_member', { conversation_id: conv.id, user_id: u, last_read_at: u === user.id ? now : '', left_at: '' }); });
  tx.insert('wf.message', { conversation_id: conv.id, body: body, attachments: [], sent_at: now, taken_back_at: '' });
}
/**
 * quick.save {id?, kind, buyerId?, approverId, purposeKind, reason, assetId? | assetNote? (repair: one is needed), assetOther?, lines: [{itemId? | description, uom, qty, estRate, asset?}],
 * stockReason?, stockNote?} → {id, no}. Raises the purchase and its approval to the one senior named.
 * Spot: raised by the buyer; within `quick.spot_cap`; no capital item (an item of a capital category, or a free-text line marked
 * as an asset); the same item bought as spot by anyone in the company within `quick.period_days` is refused (Ask to buy instead).
 * Emergency: may be entered by someone else for the buyer (entered_by; the buyer told); within `quick.emergency_cap`; a stocked item
 * needs a stock reason and a note; the approver is told at once (a notice, and a message when X8 is on); the bill may follow.
 * Both: purposes on `quick.refused_kinds` go to expense claims; at most `quick.per_person_limit` in `quick.period_days` per buyer;
 * a blocked buyer may raise none. Edited (id) only while asked and undecided, by the one who raised it: asked again.
 */
function apiQuickSave_(p, user) {
  var kind = p.kind, old = p.id ? Store.get('purchase.quick_purchase', p.id) : null;
  if (p.id && (!old || old.company_id !== user.companyId || old.deleted_at)) throw new DtError('not_found', 'Not found');
  if (old) {
    if (old.created_by !== user.id) throw new DtError('no_access', 'msg.no_access');
    if (old.status !== 'asked' || old.decision || old.bill_entered_at) throw new DtError('invalid', 'It has been decided or bought already, so it can no longer be changed');
    kind = old.kind;
  }
  if (['spot', 'emergency'].indexOf(kind) < 0) throw new DtError('invalid', 'invalid', [{ field: 'kind', message: 'Pick spot or emergency' }]);
  var buyerId = old ? old.buyer_user_id : (p.buyerId || user.id), buyer = Store.get('mdm.user', buyerId);
  if (!buyer || buyer.status !== 'active' || dtBool_(buyer.is_protected)) throw new DtError('invalid', 'invalid', [{ field: 'buyerId', message: 'Pick the person who buys' }]);
  if (kind === 'spot' && buyerId !== user.id) throw new DtError('invalid', 'invalid', [{ field: 'buyerId', message: 'A spot purchase is raised by the person who buys it' }]);
  var errs = [], pk = String(p.purposeKind || '').trim().toLowerCase();
  if (!pk) errs.push({ field: 'purposeKind', message: 'msg.required' });
  else if (dtQuickCodes_(user, 'quick.refused_kinds', 'fuel,ev_charging').indexOf(pk) >= 0) throw new DtError('invalid', 'invalid', [{ field: 'purposeKind', message: 'Fuel, charging and travel are paid back through an expense claim: use an expense claim' }]);
  else if (dtQuickCodes_(user, 'quick.kinds', 'repair,gift,safety,other').indexOf(pk) < 0) errs.push({ field: 'purposeKind', message: 'Pick one of the purposes in the list' });
  var reason = String(p.reason || '').trim();
  if (!reason) errs.push({ field: 'reason', message: 'msg.required' });
  // Drop 23.1: a repair names its asset (picked from the register with module X2, or said in words); other purposes name none
  var assetId = '', assetNote = '', listed = dtQuickAssets_(user);
  if (pk === 'repair') {
    assetId = String(p.assetId || '').trim(); assetNote = String(p.assetNote != null ? p.assetNote : (p.vehicle || '')).trim();
    if (assetId) {
      var as = listed ? Store.get('mdm.asset', assetId) : null;
      if (!as || as.company_id !== user.companyId || as.status !== 'in_use' || as.deleted_at) errs.push({ field: 'assetId', message: 'Pick an asset in use, or Not in the register: say which' });
      assetNote = '';
    } else if (!assetNote) errs.push({ field: listed && listed.length && !p.assetOther ? 'assetId' : 'assetNote', message: 'Say which asset needs the repair' });
  }
  var selfOk = dtQuickSelfOk_(user, buyerId), appr = selfOk ? null : (p.approverId ? Store.get('mdm.user', p.approverId) : null);
  if (selfOk) { /* Drop 23.2: L1 and L2 need no approver */ }
  else if (!appr || appr.status !== 'active') errs.push({ field: 'approverId', message: 'Pick the senior who approves it' });
  else if (appr.id === buyerId || appr.id === user.id) errs.push({ field: 'approverId', message: 'Someone else approves it: pick a senior' });
  else if (!dtQuickApproverList_(user, buyerId).some(function (x) { return x.id === appr.id; })) errs.push({ field: 'approverId', message: 'Pick someone senior to the buyer: a higher level, or their line manager' });
  var stocked = false, keys = {}, total = 0;
  var lines = dtList_(p.lines, 'lines').map(function (l, i) {
    var f = 'lines[' + i + '].', item = l.itemId ? Store.get('mdm.item', l.itemId) : null, desc = String(l.description || '').trim();
    if (l.itemId && (!item || item.company_id !== user.companyId || item.deleted_at || item.status === 'inactive')) errs.push({ field: f + 'itemId', message: 'Not found' });
    if (!l.itemId && !desc) errs.push({ field: f + 'description', message: 'Say what it is' });
    var qty = dtNum_(l.qty), rate = dtNum_(l.estRate);
    if (!(qty > 0)) errs.push({ field: f + 'qty', message: 'A quantity above 0' });
    if (!(rate >= 0) || l.estRate === '' || l.estRate == null) errs.push({ field: f + 'estRate', message: 'What it is expected to cost' });
    if (kind === 'spot' && ((item && dtPurchaseClass_(item.item_category_id) === 'capital') || l.asset === true || l.asset === 'yes'))
      errs.push({ field: f + 'itemId', message: 'A capital item (an asset) is bought through a purchase order, not as a spot purchase' });
    if (item && dtBool_(item.is_stocked)) stocked = true;
    dtQuickItemKeys_({ itemId: item ? item.id : '', description: desc || (item ? item.name : '') }).forEach(function (k) { keys[k] = true; });
    total += qty * rate;
    return { item_id: item ? item.id : '', description: desc || (item ? item.name : ''), uom_code: item ? item.base_uom : (String(l.uom || '').trim().toUpperCase() || 'NOS'), qty: qty, est_rate: rate };
  });
  if (!lines.length) errs.push({ field: 'lines', message: 'Add what is bought' });
  total = Ledger.r2(total);
  var cap = dtQuickCap_(user, kind);
  if (total > cap) errs.push({ field: 'lines', message: 'Above ' + dtQuickRupees_(cap) + ', the most a' + (kind === 'spot' ? ' spot' : 'n emergency') + ' purchase may cost: ask to buy through a purchase order' });
  var sr = '', sn = '';
  if (kind === 'emergency' && stocked) {
    sr = String(p.stockReason || ''); sn = String(p.stockNote || '').trim();
    if (QUICK_STOCK_REASONS_.indexOf(sr) < 0) errs.push({ field: 'stock_reason', message: 'The store keeps this item: say why it was not taken from the store' });
    else if (!sn) errs.push({ field: 'stock_note', message: 'msg.required' });
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'quick_purchase'; })[0];
  if (!tt) throw new DtError('setup', 'Approval type missing: run setupAll');
  var res = {}, buyerName = buyer.display_name;
  Tx.run('quick_save', user, function (tx) {
    var now = new Date();
    if (old) {   // final review: looked at again inside the lock (an approval or a bill may have come meanwhile)
      var fresh = Store.get('purchase.quick_purchase', old.id);
      if (!fresh || fresh.status !== 'asked' || fresh.decision || fresh.bill_entered_at) throw new DtError('invalid', 'It has been decided or bought already, so it can no longer be changed');
    }
    // the limits, looked at again inside the lock
    if (dtQuickBlocked_(buyerId))
      throw new DtError('invalid', buyerName + ' may not raise another spot or emergency purchase until the late bill is reviewed');
    var most = dtPSetting_(user, 'quick.per_person_limit', 2), days = dtPSetting_(user, 'quick.period_days', 30);
    if (dtQuickCount_(buyerId, now, old ? old.id : '') >= most)
      throw new DtError('invalid', buyerName + ' already has ' + most + ' spot or emergency purchases in the last ' + days + ' days, the most allowed: ask to buy instead');
    if (kind === 'spot') {
      var rep = dtQuickRepeat_(user, keys, old ? old.id : '', now);
      if (rep) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: 'This was bought as a spot purchase (' + rep.qp_no + ') in the last ' + days + ' days: Ask to buy instead' }]);
    }
    var head = { kind: kind, buyer_user_id: buyerId, entered_by: buyerId === user.id ? '' : user.id, approver_user_id: appr ? appr.id : '', purpose_kind: pk, reason: reason, asset_id: assetId, asset_note: assetNote,
      stock_reason: sr, stock_note: sn, est_amount: total, status: 'asked' }, q;
    if (selfOk) {   // Drop 23.2: approved as it is saved; an emergency is confirmed, and still reviewed after the bill (dtQuickReviewers_)
      head.decision = 'approved'; head.decision_note = ''; head.approved_at = now;
      if (kind === 'spot') head.status = 'approved';
    }
    if (old) {
      tx.update('purchase.quick_purchase', old.id, head, p.version); q = Object.assign({}, old, head);
      dtQuickLines_(old.id).forEach(function (l) { tx.update('purchase.quick_purchase_line', l.id, { deleted_at: now }); });
      Store.find('wf.approval_request', function (r) { return r.source_table === 'purchase.quick_purchase' && r.source_id === old.id && ['submitted', 'in_review'].indexOf(r.status) >= 0; })
        .forEach(function (r) { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: now }); });
    } else {
      head.qp_no = Numbers.next(tx, user, 'quick_purchase', now); q = tx.insert('purchase.quick_purchase', head);
    }
    lines.forEach(function (l, i) { tx.insert('purchase.quick_purchase_line', Object.assign({ quick_purchase_id: q.id, line_no: i + 1 }, l)); });
    var what = (kind === 'spot' ? 'Spot' : 'Emergency') + ' purchase', why = lines.map(function (l) { return l.description; }).join(', ') + ' · ' + reason;
    if (selfOk) tx.log('purchase.quick_purchase', q.id, 'approve', 'No approver needed: ' + buyerName + ' is at level ' + dtQuickWho_(buyerId).level);
    else dtRaiseApprovalFor_(tx, user, tt, { table: 'purchase.quick_purchase', id: q.id, no: q.qp_no, total: total, hash: 'qp:' + total + ':' + lines.length, link: 'quick', to: [appr.id] }, total, '', 'D4', why);
    if (kind === 'emergency' && !selfOk) {
      var body = what + ' ' + q.qp_no + ' by ' + buyerName + (dtQuickAssetLabel_(head) ? ' (' + dtQuickAssetLabel_(head) + ')' : '') + ': ' + why + '. Bought without waiting: confirm or turn it down in Approvals.';
      dtNotify_(tx, appr.id, body, 'approvals');
      dtQuickTalk_(tx, user, q, body);
    }
    if (buyerId !== user.id) dtNotify_(tx, buyerId, user.name + ' entered ' + what.toLowerCase() + ' ' + q.qp_no + ' for you: ' + why, 'quick');
    res = { id: q.id, no: q.qp_no, status: head.status, selfApproved: selfOk };
  });
  return res;
}
/** quick.withdraw {id, reason}: the one who raised it (or the buyer) takes it back while asked, or approved and not yet bought (never once a bill was entered, even sent back). */
function apiQuickWithdraw_(p, user) {
  var q = Store.get('purchase.quick_purchase', p.id);
  if (!q || q.company_id !== user.companyId || q.deleted_at || (q.buyer_user_id !== user.id && q.entered_by !== user.id)) throw new DtError('not_found', 'Not found');
  if (['asked', 'approved'].indexOf(q.status) < 0 || q.bill_entered_at) throw new DtError('invalid', 'It was bought or decided already, so it can no longer be withdrawn');
  var reason = String(p.reason || '').trim();
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  Tx.run('quick_withdraw', user, function (tx) {
    var now = new Date(), cur = Store.get('purchase.quick_purchase', q.id);   // final review: looked at again inside the lock
    if (!cur || ['asked', 'approved'].indexOf(cur.status) < 0 || cur.bill_entered_at) throw new DtError('invalid', 'It was bought or decided already, so it can no longer be withdrawn');
    tx.update('purchase.quick_purchase', q.id, { status: 'withdrawn' }, p.version);
    Store.find('wf.approval_request', function (r) { return r.source_table === 'purchase.quick_purchase' && r.source_id === q.id && ['submitted', 'in_review'].indexOf(r.status) >= 0; })
      .forEach(function (r) { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: now }); });
    tx.log('purchase.quick_purchase', q.id, 'withdraw', reason);
    if (q.approver_user_id && q.approver_user_id !== user.id) dtNotify_(tx, q.approver_user_id, q.qp_no + ' was withdrawn by ' + user.name + ': ' + reason, 'approvals');
  });
  return { id: q.id, status: 'withdrawn' };
}
/**
 * Approvals of spot and emergency purchases (plugged into dtApprovalSource_). Approving a spot lets the buyer buy (approved);
 * turning it down ends it (turned_down). An emergency was bought already: confirming sets approved_at, turning it down keeps the
 * purchase as it stands (its status unchanged, decision turned_down); Accounts decides later about repaying.
 */
var QUICK_SOURCE_ = {
  link: 'quick',
  view: function (r, user) {
    var q = Store.get('purchase.quick_purchase', r.source_id) || {}, items = dtItemsById_();
    return { icon: 'bolt', quick: q.kind, order: { id: q.id, no: q.qp_no, customer: dtUserName_(q.buyer_user_id), total: dtNum_(q.est_amount), status: q.status },
      reason: null,   // task 8: the page says it in the person's language from `qinfo`
      qinfo: { kind: q.kind, purpose: q.purpose_kind || '', reason: q.reason || '', asset: dtQuickAssetLabel_(q), repairs: dtQuickAssetRepeats_(q), entered: q.entered_by ? dtUserName_(q.entered_by) : '', stockReason: q.stock_reason || '', stockNote: q.stock_note || '' },
      lines: dtQuickLines_(q.id).map(function (l) { return { item: (items[l.item_id] || {}).name || l.description, qty: dtNum_(l.qty), list: dtNum_(l.est_rate), pct: 0, net: Ledger.r2(dtNum_(l.qty) * dtNum_(l.est_rate)) }; }) };
  },
  decide: function (tx, user, r, decision, comment, now) {
    var q = Store.get('purchase.quick_purchase', r.source_id);
    var live = q && !q.deleted_at && !q.decision && (q.kind === 'spot' ? q.status === 'asked' : ['withdrawn', 'cancelled', 'turned_down'].indexOf(q.status) < 0);
    if (!live) { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: now }); return { status: q ? q.status : 'gone', no: q ? q.qp_no : '', message: 'It was withdrawn meanwhile' }; }
    var ok = decision === 'approve', ch = { decision: ok ? 'approved' : 'turned_down', decision_note: comment || '', approved_at: ok ? now : '' };
    if (q.kind === 'spot') ch.status = ok ? 'approved' : 'turned_down';
    tx.update('wf.approval_request', r.id, { status: ok ? 'approved' : (decision === 'reject' ? 'rejected' : 'returned'), closed_at: now });
    tx.update('purchase.quick_purchase', q.id, ch);
    tx.log('purchase.quick_purchase', q.id, ok ? 'approve' : 'reject', comment || '');
    var msg = (q.kind === 'spot' ? 'Spot purchase ' : 'Emergency purchase ') + q.qp_no + (ok ? (q.kind === 'spot' ? ' approved by ' + user.name + ': you may buy it now' : ' confirmed by ' + user.name)
      : ' turned down by ' + user.name + (q.kind === 'emergency' ? ': the record stands; Accounts decide about repaying' : '')) + (comment ? ' · ' + comment : '');
    if (q.buyer_user_id !== r.raised_by) dtNotify_(tx, q.buyer_user_id, msg, 'quick');   // the one who raised it hears from Approvals itself
    return { status: ch.status || q.status, no: q.qp_no };
  }
};

// ---------------------------------------------------------------- Task 3: the bill, lateness and the block
/** The purchase of this buyer that blocks them (a late emergency bill not yet reviewed or unblocked), or null. */
function dtQuickBlocked_(buyerId) {
  return Store.find('purchase.quick_purchase', function (r) { return r.buyer_user_id === buyerId && dtBool_(r.blocked) && !r.deleted_at; })[0] || null;
}
/** Drive folder documents › quick purchases › YYYY-MM for the bill's date. */
function dtQuickFolder_(date) {
  var root = dtDocsRoot_(), it = root.getFoldersByName('quick purchases'), qf = it.hasNext() ? it.next() : root.createFolder('quick purchases');
  var ym = Utilities.formatDate(dtDay_(date), 'Asia/Kolkata', 'yyyy-MM'), m = qf.getFoldersByName(ym);
  return m.hasNext() ? m.next() : qf.createFolder(ym);
}
/** The people told of a late bill besides the buyer: the approver and the approver's line managers. */
function dtQuickBossIds_(q) {
  var ids = [q.approver_user_id].concat(dtQuickLineIds_(q.approver_user_id)), seen = {};
  return ids.filter(function (x) { if (!x || seen[x]) return false; seen[x] = true; return true; });
}
/**
 * quick.bill {id, billNo, billDate (YYYY-MM-DD), shopName, shopPhone?, shopGstin?, taxInvoice? (asked with a GSTIN), amount, gstAmount?, paidBy,
 * lines: [{id, rate, gst_rate? (free text, with GST on the bill), serials?}],
 * files: [{dataUrl, name}]} → {id, status, late, blocked}. Entered by the buyer, the approver or the person who entered the purchase for the buyer.
 * A spot purchase takes it once approved (bill date not before the approval day); an emergency while asked, confirmed or not (the date may be
 * earlier than the record). Rates are before GST: the lines and the GST must add up to the amount (within ₹1). Each line keeps its GST
 * rate: an item's from Tax.forItem on the bill date (a rate sent is ignored), free text the rate given (a GST rate in force). Above `quick.company_pays_above`
 * the company pays. The files are filed in Drive before the save and binned when it fails. An emergency bill entered more than
 * `quick.bill_hours` after raising is taken, marked late and blocks the buyer; the approver and their line managers are told.
 * After the bill the holders of `purchase.quick_purchase.store` are told. A bill sent back (quick.sendBack) is entered again the same way: the
 * first bill's time counts for lateness, so a correction never makes it late; its photos are kept and new ones added (at most 5 in all).
 */
function apiQuickBill_(p, user) {
  var q = Store.get('purchase.quick_purchase', p.id);
  if (!q || q.company_id !== user.companyId || q.deleted_at || (q.buyer_user_id !== user.id && q.entered_by !== user.id && q.approver_user_id !== user.id)) throw new DtError('not_found', 'Not found');
  var spot = q.kind === 'spot';
  if (spot ? q.status !== 'approved' : q.status !== 'asked') throw new DtError('invalid', spot && q.status === 'asked' ? 'Wait for the approval before the bill is entered' : 'The bill is entered already, or this purchase was withdrawn or turned down');
  var errs = [], today = dtIstYmd_(new Date()), bd = String(p.billDate || '').trim(), billDate = null;
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bd);
  if (m) billDate = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (!m || isNaN(billDate.getTime()) || dtIstYmd_(billDate) !== bd) errs.push({ field: 'billDate', message: 'The date on the bill' });
  else if (bd > today) errs.push({ field: 'billDate', message: 'The bill cannot be dated in the future' });
  else if (spot && q.approved_at && bd < dtIstYmd_(new Date(q.approved_at))) errs.push({ field: 'billDate', message: 'A spot purchase must be approved before the bill: the bill is dated before the approval' });
  var billNo = String(p.billNo || '').trim(), shop = String(p.shopName || '').trim(), phone = String(p.shopPhone || '').trim(), gstin = String(p.shopGstin || '').trim().toUpperCase();
  if (!billNo) errs.push({ field: 'billNo', message: 'msg.required' });
  if (!shop) errs.push({ field: 'shopName', message: 'The name of the shop' });
  if (phone && !/^[+\d][\d\s-]{6,16}$/.test(phone)) errs.push({ field: 'shopPhone', message: 'The shop\'s phone number' });
  if (gstin && (!GSTIN_RE.test(gstin) || dtGstinCheck_(gstin) !== gstin.charAt(14))) errs.push({ field: 'shopGstin', message: 'This GST number is not valid: check each digit against the bill' });
  var amount = Ledger.r2(dtNum_(p.amount)), gst = Ledger.r2(dtNum_(p.gstAmount));
  if (!(amount > 0)) errs.push({ field: 'amount', message: 'The bill total, with GST' });
  if (gst < 0 || (amount > 0 && gst >= amount)) errs.push({ field: 'gstAmount', message: 'GST on the bill, less than the total' });
  var ti = p.taxInvoice, taxInvoice = ti === true || ti === 'yes' || ti === 'true';
  if (gstin && ti !== true && ti !== false && ['yes', 'no', 'true', 'false'].indexOf(String(ti)) < 0) errs.push({ field: 'taxInvoice', message: 'Say whether the bill is a tax invoice' });
  if (!gstin) taxInvoice = false;
  var paidBy = String(p.paidBy || '');
  if (['employee', 'company'].indexOf(paidBy) < 0) errs.push({ field: 'paidBy', message: 'Say who paid: the employee or the company' });
  else if (paidBy === 'employee' && amount > dtPSetting_(user, 'quick.company_pays_above', 10000)) errs.push({ field: 'paidBy', message: 'Above ' + dtQuickRupees_(dtPSetting_(user, 'quick.company_pays_above', 10000)) + ' the company pays the shop: Accounts pays it' });
  var lines = dtQuickLines_(q.id), given = {}, sum = 0;
  dtList_(p.lines, 'lines').forEach(function (l) { given[l.id] = l; });
  var plan = lines.map(function (l, i) {
    var g = given[l.id], rate = g ? dtNum_(g.rate) : NaN;
    if (!g || g.rate === '' || g.rate == null || !(rate >= 0)) { errs.push({ field: 'lines[' + i + '].rate', message: 'What the shop charged for one' }); return null; }
    sum += dtNum_(l.qty) * rate;
    var gr = '';
    if (l.item_id) { var it = Store.get('mdm.item', l.item_id), ft = it && billDate ? Tax.forItem(it, billDate) : {}; if (ft.tc) gr = dtNum_(ft.tc.gst_rate); }
    if (gr === '' && g.gst_rate !== '' && g.gst_rate != null) {
      gr = dtNum_(g.gst_rate);
      if (!billDate || !dtQuickGstCode_(gr, billDate)) { errs.push({ field: 'lines[' + i + '].gst_rate', message: 'Pick a GST rate in force on the bill date' }); gr = ''; }
    } else if (gr === '' && !l.item_id && gst > 0) errs.push({ field: 'lines[' + i + '].gst_rate', message: 'The GST rate of this line' });
    return { id: l.id, rate: rate, gst_rate: gr, serials: String(g.serials || '').trim() };
  });
  if (errs.length === 0 && Math.abs(Ledger.r2(sum) + gst - amount) > 1) errs.push({ field: 'amount', message: 'The lines (' + dtQuickRupees_(Ledger.r2(sum)) + ' before GST) and the GST do not add up to the total' });
  var files = dtVoucherFilesIn_(p.files, errs), had = []; try { had = JSON.parse(q.bill_files || '[]'); } catch (e) { had = []; }   // a bill sent back keeps its photos
  if (files.length + had.length > 5) errs.push({ field: 'files', message: 'At most 5 files' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var made = [], res = {};
  try {
    if (files.length) {   // final review: inside the try, so a failure on a later photo bins the ones filed before it
      var folder = dtQuickFolder_(billDate);
      files.forEach(function (f) { var file = folder.createFile(Utilities.newBlob(f.bytes, f.mime, f.name.replace(/\.[a-z0-9]+$/i, '') + '.' + f.ext)); made.push({ fileId: file.getId(), name: file.getName(), mime: f.mime, kb: f.kb }); });
    }
    Tx.run('quick_bill', user, function (tx) {
      var now = new Date(), cur = Store.get('purchase.quick_purchase', q.id);
      if (spot ? cur.status !== 'approved' : cur.status !== 'asked') throw new DtError('invalid', 'The bill is entered already');
      // a bill sent back (final review) is corrected: the first bill's time, lateness, block and review day stay as they were
      var resent = !!cur.bill_entered_at, old = []; try { old = JSON.parse(cur.bill_files || '[]'); } catch (e) { old = []; }
      var hours = dtPSetting_(user, 'quick.bill_hours', 24), late = resent ? dtBool_(cur.late) : !spot && now.getTime() - new Date(cur.created_at).getTime() > hours * 3600e3;
      var ch = { status: 'bought', bill_no: billNo, bill_date: billDate, bill_entered_at: resent ? cur.bill_entered_at : now, shop_name: shop, shop_phone: phone, shop_gstin: gstin, tax_invoice: taxInvoice, bill_files: JSON.stringify(old.concat(made)),
        amount: amount, gst_amount: gst, paid_by: paidBy, late: late, blocked: resent ? dtBool_(cur.blocked) : late && !!cur.approver_user_id };   // Drop 23.2: no approver, no block
      if (!spot && !resent) ch.review_due = dtAddDays_(dtDay_(now), dtPSetting_(user, 'quick.review_days', 7));   // task 6: the review is due this many days after the bill
      tx.update('purchase.quick_purchase', cur.id, ch, p.version);
      plan.forEach(function (l) { tx.update('purchase.quick_purchase_line', l.id, { rate: l.rate, gst_rate: l.gst_rate, serials: l.serials }); });
      tx.log('purchase.quick_purchase', cur.id, 'update', 'Bill ' + billNo + (resent ? ' (corrected)' : '') + (late ? ' (late)' : ''));
      var buyerName = dtUserName_(cur.buyer_user_id);
      if (late && !resent) {
        var secs = Math.round((now.getTime() - new Date(cur.created_at).getTime()) / 36e5);
        var body = 'Late bill: ' + cur.qp_no + ' by ' + buyerName + ' was entered ' + secs + ' hours after it was raised (allowed ' + hours + ').' + (cur.approver_user_id ? ' ' + buyerName + ' may not raise another spot or emergency purchase until it is reviewed.' : ' It is reviewed as usual.');
        (cur.approver_user_id ? dtQuickBossIds_(cur) : dtQuickReviewers_(user, cur)).concat([cur.buyer_user_id]).forEach(function (id) { if (id !== user.id) dtNotify_(tx, id, body, 'quick'); });
        dtQuickTalk_(tx, user, cur, body);
      }
      dtUsersWith_(user, 'purchase.quick_purchase.store').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'The ' + (resent ? 'corrected ' : '') + 'bill for ' + cur.qp_no + ' is in (' + dtQuickRupees_(amount) + ' at ' + shop + '): record what came into the store.', 'quick'); });
      res = { id: cur.id, status: 'bought', late: late, blocked: ch.blocked };
    });
  } catch (e) { dtDocsTrash_(made); throw e; }
  return res;
}
/** quick.unblock {id, reason}: an L1 or L2 person holding the right lifts the block of a late bill, with a reason; logged. Never the buyer or the one who entered it. */
function apiQuickUnblock_(p, user) {
  if (['L1', 'L2'].indexOf(user.level) < 0 && !user.isDigiTrans) throw new DtError('no_access', 'msg.no_access');
  var q = Store.get('purchase.quick_purchase', p.id);
  if (!q || q.company_id !== user.companyId || q.deleted_at) throw new DtError('not_found', 'Not found');
  if (!dtBool_(q.blocked)) throw new DtError('invalid', 'This purchase does not block anyone');
  if (q.buyer_user_id === user.id || q.entered_by === user.id) throw new DtError('no_access', 'Someone else lifts the block on your own purchase');   // final review: never one's own
  var reason = String(p.reason || '').trim();
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  Tx.run('quick_unblock', user, function (tx) {
    tx.update('purchase.quick_purchase', q.id, { blocked: false, unblocked_by: user.id, unblock_reason: reason }, p.version);
    tx.log('purchase.quick_purchase', q.id, 'release', 'Block lifted: ' + reason);
    dtNotify_(tx, q.buyer_user_id, 'The block on spot and emergency purchases after ' + q.qp_no + ' was lifted by ' + user.name + ': ' + reason, 'quick');
  });
  return { id: q.id, blocked: false };
}
/** quick.file {id, fileId}: a bill photo, for the people who see the purchase; logged as an export. */
function apiQuickFile_(p, user) {
  var q = Store.get('purchase.quick_purchase', p.id);
  if (!q || q.company_id !== user.companyId || q.deleted_at || !dtQuickSees_(user, q)) throw new DtError('not_found', 'Not found');
  var list = []; try { list = JSON.parse(q.bill_files || '[]'); } catch (e) { list = []; }
  var a = list.filter(function (f) { return f.fileId === p.fileId; })[0]; if (!a) throw new DtError('not_found', 'Not found');
  var f; try { f = DriveApp.getFileById(a.fileId); } catch (e) { throw new DtError('not_found', 'The file is no longer in Drive'); }
  Tx.run('quick_file_open', user, function (tx) { tx.log('purchase.quick_purchase', q.id, 'export', 'Bill opened: ' + a.name); });
  return { name: a.name, mime: a.mime, dataUrl: 'data:' + a.mime + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes()) };
}
/**
 * Nightly and every 15 minutes (through Jobs.run): an emergency with no bill 20 hours after raising (`quick.bill_hours` less 4) tells the
 * buyer and the approver once (`bill_reminded_at`); an emergency whose review is overdue tells its reviewers once (`review_told_at`,
 * task 6); a shop used more than `quick.vendor_after` times in `quick.vendor_days` is put on Shops to register and the holders of
 * `mdm.vendor.review` are told once (its bills marked `vendor_flagged`). The review and shop steps run only from the nightly job
 * (`nightly` true); the dispatcher's call every 15 minutes does the bill reminder alone. Does nothing while the Purchase desk is off.
 */
function dtQuickNightly_(user, nightly) {
  if (!Config.has('purchase.quick_purchase')) return 'no table';
  if (!dtPartOn_(user.companyId, 'desk')) return 'parts off';
  var hours = Math.max(1, dtPSetting_(user, 'quick.bill_hours', 24) - 4), cut = Date.now() - hours * 3600e3;
  var due = Store.find('purchase.quick_purchase', function (r) {
    return r.company_id === user.companyId && r.kind === 'emergency' && r.status === 'asked' && !r.deleted_at && !r.bill_reminded_at && !r.bill_entered_at && new Date(r.created_at).getTime() <= cut;
  });
  if (due.length) Tx.run('quick_remind', user, function (tx) {
    var now = new Date();
    due.forEach(function (r) {
      var left = Math.max(0, Math.round((new Date(r.created_at).getTime() + dtPSetting_(user, 'quick.bill_hours', 24) * 3600e3 - now.getTime()) / 36e5));
      var body = 'No bill yet for ' + r.qp_no + ' (' + dtUserName_(r.buyer_user_id) + '): enter it ' + (left > 0 ? 'within ' + left + ' hours' : 'now') + ', or it is late and the buyer cannot raise another until it is reviewed.';
      [r.buyer_user_id, r.approver_user_id].forEach(function (id) { if (id) dtNotify_(tx, id, body, 'quick'); });
      tx.update('purchase.quick_purchase', r.id, { bill_reminded_at: now });
    });
  });
  if (!nightly) return { reminded: due.length };
  return { reminded: due.length, overdue: dtQuickOverdueNightly_(user), shops: dtQuickShopsNightly_(user) };
}

// ---------------------------------------------------------------- Task 4: the store entry and who holds what
/** quick.toStore: the purchases whose bill is in and that wait for the store's entry, with their lines. */
function apiQuickToStore_(p, user) {
  var rows = Store.find('purchase.quick_purchase', function (r) { return r.company_id === user.companyId && !r.deleted_at && r.status === 'bought'; });
  rows.sort(function (a, b) { return String(a.qp_no).localeCompare(String(b.qp_no)); });
  return { rows: rows.map(function (r) {
    var o = dtQuickOut_(r);
    o.lines = dtQuickLines_(r.id).map(function (l) { return { id: l.id, line_no: l.line_no, item_id: l.item_id || '', description: l.description || (Store.get('mdm.item', l.item_id) || {}).name || '', uom_code: l.uom_code, qty: dtNum_(l.qty), rate: dtNum_(l.rate), serials: l.serials || '' }; });
    return o;
  }) };
}
/**
 * quick.store {id, gateRef?, lines: [{id, itemId?, outcome (issued | asset | used), holderId?, serials?}]} → {id, status: 'stored'}.
 * The store's own entry, once the bill is in: every line says what became of the goods. Nothing goes into stock. The holder is the
 * buyer unless another is named. An asset is put on the holder's employee record (it shows in their exit clearance); an issued line
 * is a custody record the store can take back; a used line is recorded only. Whoever bought or entered the purchase cannot store it.
 */
function apiQuickStore_(p, user) {
  var q = Store.get('purchase.quick_purchase', p.id);
  if (!q || q.company_id !== user.companyId || q.deleted_at) throw new DtError('not_found', 'Not found');
  if (q.status !== 'bought') throw new DtError('invalid', q.status === 'stored' || q.status === 'accounted' || q.status === 'closed' ? 'The store has recorded this already' : 'The bill must be entered first');
  if (q.buyer_user_id === user.id || q.entered_by === user.id) throw new DtError('no_access', 'Someone else in the store records what you bought');
  var lines = dtQuickLines_(q.id), given = {}, errs = [];
  dtList_(p.lines, 'lines').forEach(function (g) { given[g.id] = g; });
  var plan = lines.map(function (l, i) {
    var g = given[l.id], f = 'lines[' + i + '].';
    if (!g) { errs.push({ field: f + 'outcome', message: 'Say what became of it' }); return null; }
    var out = String(g.outcome || '');
    if (QUICK_OUTCOMES_.indexOf(out) < 0) { errs.push({ field: f + 'outcome', message: 'Issued to a person, an employee asset, or used up' }); return null; }
    var itemId = g.itemId || l.item_id || '';
    if (g.itemId) { var it = Store.get('mdm.item', g.itemId); if (!it || it.company_id !== user.companyId || it.deleted_at) { errs.push({ field: f + 'itemId', message: 'Pick an item from the list' }); return null; } }
    var holder = g.holderId || q.buyer_user_id, hu = Store.get('mdm.user', holder), emp = null;
    if (out !== 'used') {
      if (!hu || hu.deleted_at || dtBool_(hu.is_protected) || !Auth.companies(hu).some(function (c) { return c.id === user.companyId; })) { errs.push({ field: f + 'holderId', message: 'Pick who holds it: a person of this company' }); return null; }   // final review: never the DigiTrans account or someone of another company
      if (out === 'asset') {
        emp = hu.employee_id ? Store.get('mdm.employee', hu.employee_id) : null;
        if (!emp || emp.status === 'exited' || emp.company_id !== user.companyId) { errs.push({ field: f + 'holderId', message: 'An employee asset needs a holder with an employee record' }); return null; }
      }
    }
    return { l: l, out: out, itemId: itemId, holder: out === 'used' ? '' : holder, emp: emp, serials: g.serials === undefined ? (l.serials || '') : String(g.serials || '').trim() };
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var gate = String(p.gateRef || '').trim(), res = {};
  Tx.run('quick_store', user, function (tx) {
    var cur = Store.get('purchase.quick_purchase', q.id), now = new Date();
    if (cur.status !== 'bought') throw new DtError('invalid', 'The store has recorded this already');
    plan.forEach(function (z) {
      var ch = { outcome: z.out, holder_user_id: z.holder, serials: z.serials };
      if (z.itemId && z.itemId !== z.l.item_id) ch.item_id = z.itemId;
      if (z.out === 'asset') {
        var a = tx.insert('hr.asset_issue', { employee_id: z.emp.id, asset_kind: 'other', description: String(z.l.description || (Store.get('mdm.item', z.itemId) || {}).name || 'Quick purchase').trim() + ' (' + q.qp_no + ')',
          identifier: z.serials, qty: dtNum_(z.l.qty), issued_on: dtDay_(), condition_on_issue: 'good', charge_kind: 'company_cost', unit_cost: dtNum_(z.l.rate), issued_by: user.id, status: 'with_employee' });
        ch.asset_issue_id = a.id;
        tx.log('mdm.employee', z.emp.id, 'update', 'Asset issued: ' + z.l.description + ' from ' + q.qp_no);
      }
      tx.update('purchase.quick_purchase_line', z.l.id, ch);
    });
    tx.update('purchase.quick_purchase', cur.id, { status: 'stored', stored_by: user.id, stored_at: now, gate_ref: gate });
    tx.log('purchase.quick_purchase', cur.id, 'receive', 'Recorded by the store' + (gate ? ' (gate ' + gate + ')' : ''));
    var seen = {};
    plan.forEach(function (z) { if (z.holder && z.holder !== user.id && !seen[z.holder]) { seen[z.holder] = true; dtNotify_(tx, z.holder, 'The store recorded ' + q.qp_no + ': ' + (z.out === 'asset' ? 'an employee asset is now in your name' : 'goods are held by you') + '.', 'quick'); } });
    dtUsersWith_(user, 'purchase.quick_purchase.account').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, q.qp_no + ' is recorded by the store: record and pay or repay the bill.', 'quick'); });
    res = { id: cur.id, status: 'stored' };
  });
  return res;
}
var QUICK_OUTCOMES_ = ['issued', 'asset', 'used'];
/**
 * quick.takeBack {lineId, locId}: goods issued to a person come back into the store. Only after Accounts have recorded the purchase
 * (accounted or closed): the quantity goes into the place at the bill's rate and the cost leaves the expense ledger it was booked to
 * (Dr stock / Cr that ledger). The line must be mapped to a stocked item.
 */
function apiQuickTakeBack_(p, user) {
  var l = Store.get('purchase.quick_purchase_line', p.lineId);
  var q = l && Store.get('purchase.quick_purchase', l.quick_purchase_id);
  if (!l || !q || q.company_id !== user.companyId || q.deleted_at || l.deleted_at) throw new DtError('not_found', 'Not found');
  if (l.outcome !== 'issued') throw new DtError('invalid', 'Only goods issued to a person can be taken back');
  if (l.taken_back_at) throw new DtError('invalid', 'These goods were taken back already');
  if (['accounted', 'closed'].indexOf(q.status) < 0) throw new DtError('invalid', 'Accounts must record the purchase before the goods can be taken back');
  // re-review: once not repaid, the expense was credited back already and the company never paid for the goods
  if (q.repay_way === 'none') throw new DtError('invalid', 'Not repaid: the company did not pay for these goods, so they are not taken back into stock');
  var item = l.item_id ? Store.get('mdm.item', l.item_id) : null;
  if (!item || !dtBool_(item.is_stocked)) throw new DtError('invalid', 'invalid', [{ field: 'itemId', message: 'Map the line to a stocked item first' }]);
  var loc = Store.get('mdm.location', p.locId);
  if (!loc || loc.company_id !== user.companyId || !dtBool_(loc.holds_stock) || loc.status === 'inactive') throw new DtError('invalid', 'invalid', [{ field: 'locId', message: 'Pick the store it goes into' }]);
  if (!l.ledger_id) throw new DtError('invalid', 'Accounts have not booked this line to a ledger yet');
  var f = dtUomFactor_(item, l.uom_code);
  if (!f) throw new DtError('invalid', 'invalid', [{ field: 'uom', message: item.name + ' has no unit ' + l.uom_code + ': add the unit to the item (Items › Units) first' }]);
  // the quantity in the item's stock unit; the value is what Accounts booked for the line (its cost), so the expense nets to nil
  var qty = Ledger.r2(dtNum_(l.qty) * f * 10000) / 10000, cost = l.cost !== '' && l.cost != null ? dtNum_(l.cost) : Ledger.r2(dtNum_(l.qty) * dtNum_(l.rate)), rate = qty ? cost / qty : 0;
  Tx.run('quick_takeback', user, function (tx) {
    var cur = Store.get('purchase.quick_purchase_line', l.id), date = dtDay_();
    if (cur.taken_back_at) throw new DtError('invalid', 'These goods were taken back already');
    if (Store.get('purchase.quick_purchase', q.id).repay_way === 'none') throw new DtError('invalid', 'Not repaid: the company did not pay for these goods, so they are not taken back into stock');
    var mv = Stock.move(tx, user, [{ movement_type: 'receipt', date: date, item_id: item.id, location_id: loc.id, qty_in: qty, qty_out: 0, unit_cost: rate, source_table: 'purchase.quick_purchase_line', source_id: l.id }])[0];
    var value = Ledger.r2(Math.abs(dtNum_(mv.value)) || cost);
    if (value > 0) Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.quick_purchase_line', sourceId: l.id, module: 'X1', narration: 'Taken back into the store from ' + q.qp_no,
      lines: [{ ledger_id: dtStockLedger_(user, item), debit: value, line_narration: 'Goods back in stock' }, { ledger_id: cur.ledger_id, credit: value }] });
    tx.update('purchase.quick_purchase_line', l.id, { taken_back_at: new Date(), taken_back_loc_id: loc.id });
    tx.log('purchase.quick_purchase', q.id, 'return_goods', 'Taken back into ' + loc.name + ': ' + qty + ' ' + (cur.description || item.name));
  });
  return { id: l.id, taken_back: true };
}

/**
 * quick.sendBack {id, reason} → {id, status} (final review): a wrong bill goes back to the buyer to correct. The store may send back a purchase
 * waiting for its entry (bought); Accounts one waiting for the store or for them (bought or stored), never once recorded. Never the buyer or
 * the person who entered it. Back to approved (spot) or asked (emergency) with the bill kept for editing; the buyer enters it again with
 * quick.bill. A stored one loses its store entry (each line's outcome and holder, the gate details) and the employee asset rows it made
 * (deleted); refused when such an asset row has moved on (returned, lost, written off). Logged with the reason; the buyer, the person who
 * entered it and the approver are told.
 */
function apiQuickSendBack_(p, user) {
  var q = Store.get('purchase.quick_purchase', p.id);
  if (!q || q.company_id !== user.companyId || q.deleted_at) throw new DtError('not_found', 'Not found');
  if (q.buyer_user_id === user.id || q.entered_by === user.id) throw new DtError('no_access', 'Someone else sends back the bill of your own purchase');
  var st = dtUserPartOn_(user, 'desk') && user.can('purchase.quick_purchase.store'), ac = user.can('purchase.quick_purchase.account');
  if (!((q.status === 'bought' && (st || ac)) || (q.status === 'stored' && ac)))
    throw new DtError('invalid', q.status === 'stored' ? 'The store has recorded it: Accounts may send it back' : ['accounted', 'closed'].indexOf(q.status) >= 0 ? 'Accounts have recorded it, so the bill can no longer be sent back' : 'Only a bill waiting for the store or for Accounts can be sent back');
  var reason = String(p.reason || '').trim();
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say what is wrong with the bill' }]);
  var lines = dtQuickLines_(q.id);
  if (q.status === 'stored') lines.forEach(function (l) {
    var a = l.asset_issue_id ? Store.get('hr.asset_issue', l.asset_issue_id) : null;
    if (a && a.status !== 'with_employee') throw new DtError('invalid', 'The employee asset the store recorded (' + a.description + ') was returned or written off since: it can no longer be sent back');
  });
  var res = {};
  Tx.run('quick_send_back', user, function (tx) {
    var cur = Store.get('purchase.quick_purchase', q.id), now = new Date();
    if (cur.status !== q.status) throw new DtError('invalid', 'It changed meanwhile: open it again');
    var ch = { status: cur.kind === 'spot' ? 'approved' : 'asked', sent_back_at: now, sent_back_by: user.id, sent_back_reason: reason };
    if (cur.status === 'stored') {
      Object.assign(ch, { stored_by: '', stored_at: '', gate_ref: '' });
      lines.forEach(function (l) {
        if (l.asset_issue_id) {
          var a = Store.get('hr.asset_issue', l.asset_issue_id);
          if (a) {
            tx.update('hr.asset_issue', a.id, { deleted_at: now }); tx.log('mdm.employee', a.employee_id, 'update', 'Asset taken off: ' + a.description + ': the bill of ' + cur.qp_no + ' was sent back');
            // re-review: an exit clearance still waiting for this asset has nothing left to wait for
            Store.find('hr.exit_clearance', function (c) { return c.source === 'asset' && c.source_id === a.id && (c.status === 'open' || c.status === 'recover'); }).forEach(function (c) {
              tx.update('hr.exit_clearance', c.id, { status: 'cleared', cleared_by: user.id, cleared_at: now, amount_recoverable: '', note: 'Sent back: the bill of ' + cur.qp_no + ' was sent back to correct' });
            });
          }
        }
        tx.update('purchase.quick_purchase_line', l.id, { outcome: '', holder_user_id: '', asset_issue_id: '' });
      });
    }
    tx.update('purchase.quick_purchase', cur.id, ch, p.version);
    tx.log('purchase.quick_purchase', cur.id, 'status', 'Bill sent back to the buyer: ' + reason);
    var body = cur.qp_no + ': the bill was sent back by ' + user.name + ' to correct: ' + reason, seen = {};
    [cur.buyer_user_id, cur.entered_by, cur.approver_user_id].forEach(function (u) { if (u && u !== user.id && !seen[u]) { seen[u] = true; dtNotify_(tx, u, body, 'quick'); } });
    res = { id: cur.id, status: ch.status };
  });
  return res;
}

// ---------------------------------------------------------------- Task 5: Accounts record, pay and repay
/** Is the purchase settled: paid by the company (on recording), or the buyer repaid. */
function dtQuickSettled_(q) { return (q.paid_by === 'company' && !!q.journal_entry_id) || !!q.repaid_at; }
/** The status after a payment or repayment (or, task 6, a review): closed once stored, recorded, settled and, for an emergency, reviewed. */
function dtQuickNextStatus_(q) {
  if (['accounted', 'closed'].indexOf(q.status) < 0) return q.status;
  return dtQuickSettled_(q) && (q.kind === 'spot' || !!q.reviewed_at) ? 'closed' : 'accounted';
}
/** The GST tax code of a rate in % in force on a date (0 = nil rated), or null: 12 % and 28 % ended on 21 Sep 2025. */
function dtQuickGstCode_(pct, date) {
  var d = dtDay_(date), r = dtNum_(pct);
  return Store.find('mdm.tax_code', function (t) {
    return (r > 0 ? t.kind === 'gst' : (t.kind === 'gst_nil' || t.kind === 'gst')) && dtNum_(t.gst_rate) === r && !t.deleted_at
      && (!t.valid_from || dtDay_(t.valid_from) <= d) && (!t.valid_to || dtDay_(t.valid_to) >= d);
  })[0] || null;
}
/** The employee record of a user (for payroll and the journal's employee), or null. */
function dtQuickEmp_(userId) { var u = Store.get('mdm.user', userId); return u && u.employee_id ? Store.get('mdm.employee', u.employee_id) : null; }
/**
 * The journal of a stored purchase. Per line: Dr its ledger (asked for in ledgerByLine; else an employee asset of a capital-class
 * category goes to ledger.capital_goods, an item to its expense ledger (item, then category), free text to ledger.purchase_expense)
 * at its value. Each line's GST = value × its rate (the last taxed line takes the rounding). Input credit only when the shop gave a
 * GSTIN, the bill is a tax invoice and the line taxes add up to the bill's GST within ₹1 (why not is returned for the edit log); a
 * line whose category has its credit blocked takes none. With credit: CGST and SGST at half the line's rate each when the shop is in
 * our state (the state of the purchase's branch, else of Accounts' branch), else IGST, with the shop's GSTIN on the tax line (so the bill is in the input-GST list and is matched with GSTR-2B).
 * Without: the line's GST (its share by value when the rates do not give the bill's GST) goes into its cost. A difference of up
 * to ₹1 to the bill total goes to round off; more is refused. Cr owed to employees for purchases (paid by the employee) or the bank
 * or cash account (by the company).
 */
function dtQuickAccountPlan_(user, q, lines, ledgerByLine, bank, errs) {
  var T = 0, G = Ledger.r2(dtNum_(q.gst_amount)), A = Ledger.r2(dtNum_(q.amount)), gstin = String(q.shop_gstin || '');
  var vals = lines.map(function (l) { var v = Ledger.r2(dtNum_(l.qty) * dtNum_(l.rate)); T = Ledger.r2(T + v); return v; });
  var diff = Ledger.r2(A - T - G);
  if (Math.abs(diff) > 1) errs.push({ field: 'amount', message: 'The bill total ' + dtQuickRupees_(A) + ' and its lines with GST (' + dtQuickRupees_(Ledger.r2(T + G)) + ') do not add up: more than ₹1 to round off' });
  var known = lines.every(function (l) { return l.gst_rate !== '' && l.gst_rate != null; }), S = 0, lastTaxed = -1;
  var taxes = vals.map(function (v, i) { var t = known ? Ledger.r2(v * dtNum_(lines[i].gst_rate) / 100) : 0; S = Ledger.r2(S + t); if (t > 0) lastTaxed = i; return t; });
  var match = known && Math.abs(Ledger.r2(S - G)) <= 1 && (G <= 0 || lastTaxed >= 0);   // GST of ₹1 or less with no taxed line is shared by value, never lost
  if (match && lastTaxed >= 0) taxes[lastTaxed] = Ledger.r2(taxes[lastTaxed] + G - S);
  var billDate = q.bill_date || new Date(), taxInv = dtBool_(q.tax_invoice), creditOk = !!gstin && taxInv && match;
  var why = G <= 0 ? '' : !gstin ? 'no input GST: the shop gave no GST number' : !taxInv ? 'no input GST: the bill is not a tax invoice'
    : !match ? 'no input GST: the line rates give ' + (known ? dtQuickRupees_(S) : 'no GST') + ', the bill ' + dtQuickRupees_(G) : '';
  var ours = dtBranchState_(q.branch_id && Store.get('mdm.branch', q.branch_id) ? { branchId: q.branch_id, companyId: user.companyId } : user), intra = gstin.slice(0, 2) === ours, left = G;   // final review: the purchase's own branch
  var jl = [], lineCh = [], given = ledgerByLine || {};
  lines.forEach(function (l, i) {
    var item = l.item_id ? Store.get('mdm.item', l.item_id) : null, share = i === lines.length - 1 ? Ledger.r2(left) : (T > 0 ? Ledger.r2(G * vals[i] / T) : 0);
    left = Ledger.r2(left - share);
    if (match) share = taxes[i];
    var rate = dtNum_(l.gst_rate), tc = creditOk && share > 0 ? dtQuickGstCode_(rate, billDate) : null;
    var led = '';
    if (given[l.id]) {
      var g = Store.get('mdm.ledger', given[l.id]);
      var okType = g && (g.ledger_type === 'general' || g.id === Config.setting(user.companyId, 'ledger.capital_goods', ''));
      if (!g || g.company_id !== user.companyId || g.deleted_at || g.status === 'inactive' || !okType)
        errs.push({ field: 'lines[' + i + '].ledgerId', message: 'Pick an expense or asset ledger' });
      else led = g.id;
    } else if (item && l.outcome === 'asset' && dtPurchaseClass_(item.item_category_id) === 'capital') led = Ledger.setting(user, 'ledger.capital_goods');
    else if (item) led = dtExpenseLedger_(user, item);
    else led = Ledger.setting(user, 'ledger.purchase_expense');
    var blocked = item && dtBool_(dtCategoryField_(item.item_category_id, 'itc_blocked')), credit = creditOk && share > 0 && !blocked && !!tc;
    var cost = Ledger.r2(vals[i] + (credit ? 0 : share)), text = String(l.description || (item ? item.name : '')) + ' · ' + q.qp_no;
    jl.push({ ledger_id: led, debit: cost, line_narration: text });
    if (credit) {
      var t = { tax_code_id: tc.id, taxable_value: vals[i], place_of_supply: ours, party_gstin: gstin, hsn_sac: item ? String(item.hsn_sac || '') : '', reverse_charge: false, direction: 'input' };
      if (intra) {
        var c = Ledger.r2(share / 2);
        jl.push({ ledger_id: Ledger.setting(user, 'ledger.cgst_input'), debit: c, tax: Object.assign({ component: 'cgst', rate: rate / 2 }, t) });
        jl.push({ ledger_id: Ledger.setting(user, 'ledger.sgst_input'), debit: Ledger.r2(share - c), tax: Object.assign({ component: 'sgst', rate: rate / 2 }, t) });
      } else jl.push({ ledger_id: Ledger.setting(user, 'ledger.igst_input'), debit: share, tax: Object.assign({ component: 'igst', rate: rate }, t) });
    }
    lineCh.push({ id: l.id, ch: { ledger_id: led, cost: cost, tax_code_id: credit ? tc.id : (l.tax_code_id || '') } });
  });
  if (diff) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), debit: diff > 0 ? diff : 0, credit: diff < 0 ? -diff : 0, line_narration: 'Round off' });
  var emp = dtQuickEmp_(q.buyer_user_id);
  if (q.paid_by === 'company') jl.push({ ledger_id: bank ? bank.ledger_id : '', credit: A, line_narration: 'Paid to ' + q.shop_name + ', bill ' + q.bill_no });
  else jl.push({ ledger_id: Ledger.setting(user, 'ledger.employee_purchases'), credit: A, employee_id: emp ? emp.id : '', line_narration: 'Owed to ' + dtUserName_(q.buyer_user_id) + ' for ' + q.qp_no });
  return { lines: jl, lineCh: lineCh, why: why };
}
/** A bank or cash account of the company, or null. */
function dtQuickBank_(user, id) { var b = id ? Store.get('mdm.bank_account', id) : null; return b && b.company_id === user.companyId && !b.deleted_at && b.ledger_id ? b : null; }
/** Refuse cash above the day's limit to one payee (Income Tax s.40A(3)). */
function dtQuickCashOk_(user, bank, amount, errs) {
  if (bank && bank.account_kind === 'cash') {
    var limit = dtPSetting_(user, 'cash.payment_limit', 10000);
    if (amount > limit) errs.push({ field: 'bankAccountId', message: 'Cash above ₹' + limit.toLocaleString('en-IN') + ' to one person in a day is not allowed as an expense (Income Tax s.40A(3)): pay by bank' });
  }
}
/**
 * quick.account {id, ledgerByLine?: {lineId: ledgerId}, bankAccountId? (needed when the company paid), note?} → {id, status}.
 * Accounts record the bill of a purchase the store has entered (status stored): one journal (dtQuickAccountPlan_), dated today with
 * the bill's date as its document date; each line keeps the ledger and the cost booked (a take-back credits them). Paid by the
 * company: the shop is paid from the account picked, so a spot is closed at once and an emergency waits for its review. Never by the
 * buyer or the person who entered the purchase. An emergency the approver turned down and the company paid needs a reason.
 */
function apiQuickAccount_(p, user) {
  var q = Store.get('purchase.quick_purchase', p.id);
  if (!q || q.company_id !== user.companyId || q.deleted_at) throw new DtError('not_found', 'Not found');
  if (q.status !== 'stored') throw new DtError('invalid', ['asked', 'approved', 'bought'].indexOf(q.status) >= 0 ? 'The store must record it first: Accounts act after the store entry' : 'Accounts have recorded this already');
  if (q.buyer_user_id === user.id || q.entered_by === user.id) throw new DtError('no_access', 'Someone else in Accounts records your own purchase');
  var errs = [], bank = null, note = String(p.note || '').trim(), reason = String(p.reason || '').trim();
  if (q.paid_by === 'company') {
    bank = dtQuickBank_(user, p.bankAccountId);
    if (!bank) errs.push({ field: 'bankAccountId', message: 'Pick the bank or cash account the shop was paid from' });
    dtQuickCashOk_(user, bank, dtNum_(q.amount), errs);
    if (q.decision === 'turned_down' && !reason) errs.push({ field: 'reason', message: 'The approver turned this down: say why the company pays it all the same' });
  }
  var lines = dtQuickLines_(q.id), plan = dtQuickAccountPlan_(user, q, lines, p.ledgerByLine, bank, errs);
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var res = {};
  Tx.run('quick_account', user, function (tx) {
    var cur = Store.get('purchase.quick_purchase', q.id), now = new Date();
    if (cur.status !== 'stored') throw new DtError('invalid', 'Accounts have recorded this already');
    var je = Ledger.post(tx, user, { voucherType: 'purchase', date: dtDay_(), documentDate: dtDay_(cur.bill_date), sourceTable: 'purchase.quick_purchase', sourceId: cur.id, module: 'C4',
      narration: cur.qp_no + ' · ' + cur.shop_name + ' · bill ' + cur.bill_no, lines: plan.lines });
    plan.lineCh.forEach(function (x) { tx.update('purchase.quick_purchase_line', x.id, x.ch); });
    var ch = { status: 'accounted', accounted_by: user.id, accounted_at: now, account_note: note, journal_entry_id: je.id };
    if (bank) { ch.bank_account_id = bank.id; if (reason) ch.repay_reason = reason; }
    ch.status = dtQuickNextStatus_(Object.assign({}, cur, ch));
    tx.update('purchase.quick_purchase', cur.id, ch, p.version);
    tx.log('purchase.quick_purchase', cur.id, 'post', 'Recorded by Accounts: ₹' + dtNum_(cur.amount) + (bank ? ', paid to the shop from ' + ((Store.get('mdm.ledger', bank.ledger_id) || {}).name || 'the bank') : ', owed to ' + dtUserName_(cur.buyer_user_id)) + (reason ? ' · ' + reason : '') + (note ? ' · ' + note : '') + (plan.why ? ' · ' + plan.why : ''));
    if (cur.paid_by !== 'company') dtNotify_(tx, cur.buyer_user_id, cur.qp_no + ' is recorded by Accounts: ₹' + dtNum_(cur.amount) + (cur.decision === 'turned_down' ? ' you paid. The approver turned it down, so Accounts will decide whether it is repaid.' : ' is owed to you and will be repaid.'), 'quick');
    res = { id: cur.id, status: ch.status, journalId: je.id };
  });
  return res;
}
/**
 * quick.repay {ids, way: 'bank'|'salary'|'none', bankAccountId? (bank), date? (YYYY-MM-DD, bank), ref?, reason?} → {ids, way}.
 * Repays the buyer of purchases Accounts recorded as paid by the employee. By bank (or cash): Dr owed to employees / Cr the account,
 * one journal per purchase; with the salary: the next payroll adds it to net pay outside the pay (dtQuickForPay_) and its posting
 * clears it (dtQuickPaid_). An emergency the approver turned down is not repaid unless a reason is given (kept and logged). Never by
 * the buyer or the person who entered it. Not repaid (`none`, final review): only an emergency the approver turned down, with a reason;
 * the bill's posting is taken back but for what is owed (dtQuickNoRepayLines_: Dr owed to employees / Cr each line's ledger at its booked
 * cost, the input GST taken and the round off), so nothing stays owed; it is then settled and closes as a repayment does. Refused when
 * goods of it were taken back into the store.
 */
function apiQuickRepay_(p, user) {
  var way = p.way, errs = [], reason = String(p.reason || '').trim(), ref = String(p.ref || '').trim();
  var qs = dtList_(p.ids, 'ids').map(function (i) { return typeof i === 'string' ? Store.get('purchase.quick_purchase', i) : null; });
  if (!qs.length || qs.some(function (q) { return !q || q.company_id !== user.companyId || q.deleted_at; })) throw new DtError('not_found', 'Not found');
  qs.forEach(function (q) {
    if (q.buyer_user_id === user.id || q.entered_by === user.id) throw new DtError('no_access', 'Someone else in Accounts repays your own purchase');
    if (q.paid_by !== 'employee') throw new DtError('invalid', q.qp_no + ' was paid by the company: there is nothing to repay');
    if (['accounted', 'closed'].indexOf(q.status) < 0) throw new DtError('invalid', q.qp_no + ' must be recorded by Accounts first');
    if (q.repay_way || q.repaid_at) throw new DtError('invalid', q.qp_no + ' is repaid already, or set to be repaid with the salary');
    if (way === 'none') {
      if (q.kind !== 'emergency' || q.decision !== 'turned_down') throw new DtError('invalid', q.qp_no + ' was not turned down: only an emergency the approver turned down may be left unrepaid');
      if (!q.journal_entry_id) throw new DtError('invalid', q.qp_no + ' must be recorded by Accounts first');
      if (dtQuickLines_(q.id).some(function (l) { return !!l.taken_back_at; })) throw new DtError('invalid', q.qp_no + ': goods of it were taken back into the store, so it is repaid');
      if (!reason) errs.push({ field: 'reason', message: 'Say why it is not repaid' });
    } else if (q.decision === 'turned_down' && !reason) errs.push({ field: 'reason', message: q.qp_no + ' was turned down by the approver: it is not repaid unless you say why' });
  });
  if (way !== 'bank' && way !== 'salary' && way !== 'none') errs.push({ field: 'way', message: 'By bank or with the salary' });
  var bank = null, date = dtDay_();
  if (way === 'bank') {
    bank = dtQuickBank_(user, p.bankAccountId);
    if (!bank) errs.push({ field: 'bankAccountId', message: 'Pick the bank or cash account it is paid from' });
    if (p.date) { var d = dtDateIn_(p.date); if (!d || d === 'bad') errs.push({ field: 'date', message: 'Pick the date paid' }); else date = d; }
    qs.forEach(function (q) { dtQuickCashOk_(user, bank, dtNum_(q.amount), errs); });
  } else if (way === 'salary') qs.forEach(function (q) {
    var e = dtQuickEmp_(q.buyer_user_id);
    if (!e || e.status === 'exited' || e.company_id !== user.companyId) errs.push({ field: 'way', message: dtUserName_(q.buyer_user_id) + ' has no employee record here: repay by bank' });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var L = Ledger.setting(user, 'ledger.employee_purchases');
  Tx.run('quick_repay', user, function (tx) {
    qs.forEach(function (q0) {
      var q = Store.get('purchase.quick_purchase', q0.id), amt = dtNum_(q.amount), emp = dtQuickEmp_(q.buyer_user_id);
      if (q.repay_way || q.repaid_at) throw new DtError('invalid', q.qp_no + ' is repaid already');
      var ch = { repay_way: way, repay_reason: reason };
      if (way === 'none') {
        var jn = Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(), sourceTable: 'purchase.quick_purchase.repaid', sourceId: q.id, module: 'C4', narration: q.qp_no + ' turned down, not repaid to ' + dtUserName_(q.buyer_user_id) + ': ' + reason,
          lines: dtQuickNoRepayLines_(q, L, emp) });
        Object.assign(ch, { repaid_at: new Date(), repay_journal_id: jn.id });
        ch.status = dtQuickNextStatus_(Object.assign({}, q, ch));
        // re-review: an employee asset it made costs the company nothing now
        Store.find('purchase.quick_purchase_line', function (l) { return l.quick_purchase_id === q.id && !l.deleted_at && l.asset_issue_id; }).forEach(function (l) {
          var a = Store.get('hr.asset_issue', l.asset_issue_id);
          if (a && !a.deleted_at && dtNum_(a.unit_cost) !== 0) { tx.update('hr.asset_issue', a.id, { unit_cost: 0 }); tx.log('mdm.employee', a.employee_id, 'update', 'Asset ' + a.description + ': not repaid, so no cost to the company'); }
        });
        dtNotify_(tx, q.buyer_user_id, q.qp_no + ': the approver turned it down and Accounts decided it will not be repaid: ' + reason, 'quick');
        tx.update('purchase.quick_purchase', q.id, ch);
        tx.log('purchase.quick_purchase', q.id, 'post', 'Not repaid ₹' + amt + ': ' + reason);
        return;
      }
      if (way === 'bank') {
        var je = Ledger.post(tx, user, { voucherType: 'payment', date: date, sourceTable: 'purchase.quick_purchase.repaid', sourceId: q.id, module: 'C4', narration: q.qp_no + ' repaid to ' + dtUserName_(q.buyer_user_id) + (ref ? ' ' + ref : ''),
          lines: [{ ledger_id: L, debit: amt, employee_id: emp ? emp.id : '', line_narration: q.qp_no }, { ledger_id: bank.ledger_id, credit: amt, line_narration: ref || q.qp_no }] });
        Object.assign(ch, { repaid_at: new Date(), bank_account_id: bank.id, repay_journal_id: je.id });
        ch.status = dtQuickNextStatus_(Object.assign({}, q, ch));
        dtNotify_(tx, q.buyer_user_id, q.qp_no + ': ₹' + amt + ' was repaid to you' + (ref ? ' (' + ref + ')' : '') + '.', 'quick');
      } else dtNotify_(tx, q.buyer_user_id, q.qp_no + ': ₹' + amt + ' will be repaid with your next salary.', 'quick');
      tx.update('purchase.quick_purchase', q.id, ch);
      tx.log('purchase.quick_purchase', q.id, 'post', (way === 'bank' ? 'Repaid by bank ₹' + amt : 'To be repaid with the salary ₹' + amt) + (reason ? ' · turned down, repaid because: ' + reason : ''));
    });
  });
  return { ids: qs.map(function (q) { return q.id; }), way: way };
}
/** The journal of a purchase not repaid: the bill's posting turned round but for the line owed to the employee (Dr owed, the amount of
 * the bill; Cr each line's ledger at its booked cost, Cr the input GST taken with its tax line, the round off back). */
function dtQuickNoRepayLines_(q, owedLedger, emp) {
  var tax = {}, out = [];
  var jl = Store.find('fin.journal_line', function (l) { return l.journal_entry_id === q.journal_entry_id; }).sort(function (a, b) { return dtNum_(a.line_no) - dtNum_(b.line_no); });
  Store.find('fin.journal_tax_line', function (t) { return jl.some(function (l) { return l.id === t.journal_line_id; }); }).forEach(function (t) { tax[t.journal_line_id] = t; });
  jl.forEach(function (l) {
    if (l.ledger_id === owedLedger && dtNum_(l.credit) > 0) { out.unshift({ ledger_id: owedLedger, debit: dtNum_(l.credit), employee_id: emp ? emp.id : (l.employee_id || ''), line_narration: 'Not repaid: ' + q.qp_no }); return; }
    var x = { ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit), line_narration: 'Not repaid: ' + (l.line_narration || q.qp_no) }, t = tax[l.id];
    if (t) x.tax = { tax_code_id: t.tax_code_id, component: t.component, direction: t.direction, taxable_value: dtNum_(t.taxable_value), rate: dtNum_(t.rate), place_of_supply: t.place_of_supply || '', party_gstin: t.party_gstin || '', hsn_sac: t.hsn_sac || '', reverse_charge: dtBool_(t.reverse_charge) };
    out.push(x);
  });
  return out;
}
/** Payroll: the purchases to repay with this employee's salary, outside the pay (no tax, PF or ESI). {ids, nos, amount}. */
function dtQuickForPay_(emp) {
  var out = { ids: [], nos: [], amount: 0 };
  if (!emp || !Config.has('purchase.quick_purchase')) return out;
  var users = {}; Store.find('mdm.user', function (u) { return u.employee_id === emp.id; }).forEach(function (u) { users[u.id] = true; });
  Store.find('purchase.quick_purchase', function (q) { return users[q.buyer_user_id] && q.repay_way === 'salary' && !q.repaid_at && !q.payslip_id && !q.deleted_at && ['accounted', 'closed'].indexOf(q.status) >= 0; })
    .sort(function (a, b) { return String(a.qp_no).localeCompare(String(b.qp_no)); })
    .forEach(function (q) { out.ids.push(q.id); out.nos.push(q.qp_no); out.amount = Ledger.r2(out.amount + dtNum_(q.amount)); });
  return out;
}
/** Payroll posted: the purchases it repaid are repaid with that payslip (and closed when nothing else waits). */
function dtQuickPaid_(tx, d, slipId, date, jeId) {
  ((d.purchases || {}).ids || []).forEach(function (id) {
    var q = Store.get('purchase.quick_purchase', id); if (!q || q.repaid_at || q.payslip_id) return;
    var ch = { payslip_id: slipId, repaid_at: new Date(date || new Date()), repay_journal_id: jeId };
    ch.status = dtQuickNextStatus_(Object.assign({}, q, ch));
    tx.update('purchase.quick_purchase', id, ch);
  });
}

// ---------------------------------------------------------------- Task 6: the review, and shops to register
var QUICK_REVIEWABLE_ = ['bought', 'stored', 'accounted'];
/** Is the review of this emergency overdue on `today`: billed, not reviewed, past its review day. */
function dtQuickReviewLate_(r, today) {
  return r.kind === 'emergency' && !r.reviewed_at && !!r.review_due && QUICK_REVIEWABLE_.indexOf(r.status) >= 0 && dtDay_(r.review_due) < (today || dtDay_());
}
/**
 * The people who review an emergency (user ids): the approver's line managers; else the holders of the Purchase head job role
 * (PURCHASE_MGR, while switched on); else the holders of `purchase.quick_purchase.approve`, so a purchase is never left with nobody.
 * Never the buyer; the approver only when nobody else is left. `memo` keeps the answers within one call.
 */
function dtQuickReviewers_(user, q, memo) {
  memo = memo || {};
  var key = q.approver_user_id + '|' + q.buyer_user_id;
  if (memo[key]) return memo[key];
  var keep = function (ids) { var seen = {}; return ids.filter(function (x) { if (!x || x === q.buyer_user_id || seen[x]) return false; seen[x] = true; return true; }); };
  if (!q.approver_user_id) {   // Drop 23.2: bought with no approver (L1, L2): the Purchase head looks at it, else Accounts; a check on the books, never the buyer
    var ph = keep(dtUsersInRole_('PURCHASE_MGR').map(function (u) { return u.id; }));
    if (!ph.length) ph = keep((memo._acct = memo._acct || dtUsersWith_(user, 'purchase.quick_purchase.account')).filter(function (u) { return !dtBool_((Store.get('mdm.user', u.id) || {}).is_protected); }).map(function (u) { return u.id; }));
    memo[key] = ph;
    return ph;
  }
  var out = keep(dtQuickLineIds_(q.approver_user_id));
  if (!out.length) {
    var pool = keep(dtUsersInRole_('PURCHASE_MGR').map(function (u) { return u.id; }));
    if (!pool.length) pool = keep((memo._all = memo._all || dtUsersWith_(user, 'purchase.quick_purchase.approve')).map(function (u) { return u.id; }));
    var others = pool.filter(function (x) { return x !== q.approver_user_id; });
    out = others.length ? others : pool;
  }
  memo[key] = out;
  return out;
}
/** The emergencies waiting for this person's review, the earliest due first. */
function dtQuickToReview_(user) {
  var memo = {};
  return Store.find('purchase.quick_purchase', function (r) {
    return r.company_id === user.companyId && !r.deleted_at && r.kind === 'emergency' && !r.reviewed_at && !!r.bill_entered_at && QUICK_REVIEWABLE_.indexOf(r.status) >= 0 && r.buyer_user_id !== user.id;
  }).filter(function (r) { return dtQuickReviewers_(user, r, memo).indexOf(user.id) >= 0; })
    .sort(function (a, b) { return String(dtYmd_(a.review_due) || '').localeCompare(String(dtYmd_(b.review_due) || '')) || String(a.qp_no).localeCompare(String(b.qp_no)); });
}
/**
 * quick.review {id, note, action?: text | {title, assigneeId?, due? (YYYY-MM-DD)}} → {id, status, taskId}. The review of an emergency,
 * any time after its bill (due `quick.review_days` after it): what happened and what would prevent a repeat. By the approver's line
 * manager, else the Purchase head (dtQuickReviewers_); never the buyer. It lifts the block of a late bill and closes the purchase
 * when it is settled (dtQuickNextStatus_). An action becomes a task (module X5; given to the person named, else the reviewer); with
 * X5 off it is kept in the review note. The buyer and the approver are told.
 */
function apiQuickReview_(p, user) {
  var q = Store.get('purchase.quick_purchase', p.id);
  if (!q || q.company_id !== user.companyId || q.deleted_at) throw new DtError('not_found', 'Not found');
  if (q.kind !== 'emergency') throw new DtError('invalid', 'Only an emergency purchase is reviewed');
  if (q.reviewed_at) throw new DtError('invalid', 'This purchase is reviewed already');
  if (!q.bill_entered_at || QUICK_REVIEWABLE_.indexOf(q.status) < 0) throw new DtError('invalid', 'The review follows the bill: enter the bill first');
  if (q.buyer_user_id === user.id) throw new DtError('no_access', 'Someone else reviews your own purchase');
  if (dtQuickReviewers_(user, q).indexOf(user.id) < 0) throw new DtError('no_access', q.approver_user_id ? 'The approver\'s line manager reviews this purchase (else the Purchase head)' : 'The Purchase head reviews this purchase (else Accounts)');
  var errs = [], note = String(p.note || '').trim(), a = p.action, task = null;
  if (!note) errs.push({ field: 'note', message: 'What happened, and what would prevent a repeat' });
  if (a && typeof a !== 'object') a = { title: a };
  var title = a ? String(a.title || '').trim() : '';
  if (title) {
    task = { title: title, assignee: a.assigneeId || user.id, due: '' };
    var who = Store.get('mdm.user', task.assignee);
    if (!who || who.status !== 'active' || dtBool_(who.is_protected)) errs.push({ field: 'action.assigneeId', message: 'Pick who does it' });
    if (a.due) { var d = dtDateIn_(a.due); if (!d || d === 'bad') errs.push({ field: 'action.due', message: 'The day it is due' }); else task.due = d; }
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var x5 = !(user.modules && user.modules.X5 === false), res = {};
  Tx.run('quick_review', user, function (tx) {
    var cur = Store.get('purchase.quick_purchase', q.id), now = new Date();
    if (cur.reviewed_at) throw new DtError('invalid', 'This purchase is reviewed already');
    var ch = { reviewed_by: user.id, reviewed_at: now, review_note: note + (task && !x5 ? ' · Action: ' + task.title : '') }, lifted = dtBool_(cur.blocked);
    if (lifted) ch.blocked = false;
    ch.status = dtQuickNextStatus_(Object.assign({}, cur, ch));
    tx.update('purchase.quick_purchase', cur.id, ch, p.version);
    var taskId = '';
    if (task && x5) {
      taskId = tx.insert('wf.task', { title: task.title, details: 'From the review of ' + cur.qp_no + ': ' + note, assignee_user_id: task.assignee, given_by: user.id, due_on: task.due,
        urgent: false, needs_check: false, status: 'open', source_table: 'purchase.quick_purchase', source_id: cur.id, source_label: cur.qp_no, checklist: [], watcher_ids: [], attachments: [] }).id;
      if (task.assignee !== user.id) dtNotify_(tx, task.assignee, 'A task from the review of ' + cur.qp_no + ': ' + task.title, 'tasks|wf.task|' + taskId);
    }
    tx.log('purchase.quick_purchase', cur.id, 'update', 'Reviewed: ' + note + (lifted ? ' · block lifted' : '') + (task ? ' · action: ' + task.title : ''));
    var body = cur.qp_no + ' was reviewed by ' + user.name + (lifted ? ': the block on spot and emergency purchases is lifted.' : '.');
    [cur.buyer_user_id, cur.approver_user_id].forEach(function (id) { if (id && id !== user.id) dtNotify_(tx, id, body, 'quick'); });
    res = { id: cur.id, status: ch.status, taskId: taskId };
  });
  return res;
}
/** Nightly: an emergency whose review is overdue tells its reviewers once (`review_told_at`). */
function dtQuickOverdueNightly_(user) {
  var today = dtDay_(), late = Store.find('purchase.quick_purchase', function (r) { return r.company_id === user.companyId && !r.deleted_at && !r.review_told_at && dtQuickReviewLate_(r, today); });
  if (!late.length) return 0;
  var memo = {};
  Tx.run('quick_review_late', user, function (tx) {
    var now = new Date();
    late.forEach(function (r) {
      var body = 'Review overdue: ' + r.qp_no + ' (' + dtUserName_(r.buyer_user_id) + ', ' + dtQuickRupees_(dtNum_(r.amount)) + ') was due for review on ' + dtYmd_(r.review_due) + ': say what happened and what would prevent a repeat.';
      dtQuickReviewers_(user, r, memo).forEach(function (id) { dtNotify_(tx, id, body, 'quick'); });
      tx.update('purchase.quick_purchase', r.id, { review_told_at: now });
    });
  });
  return late.length;
}
/** A shop's name for matching: lower case, letters and digits only ("Mani  Motors." = "manimotors"). */
function dtQuickShopName_(n) { return String(n || '').toLowerCase().replace(/[^a-z0-9ऀ-ॿഀ-ൿ]+/g, ''); }
/** A shop's phone for matching: its last 10 digits ("+91 98950-44444" = "9895044444"), or '' for fewer than 6 digits. */
function dtQuickShopPhone_(ph) { var d = String(ph || '').replace(/\D/g, ''); return d.length >= 6 ? d.slice(-10) : ''; }
/** The key of the shop on a bill: its GSTIN, else its phone, else its name ('g:…', 'p:…', 'n:…'), or ''. */
function dtQuickShopKey_(r) { return dtQuickShopKeys_(r)[0] || ''; }
/** Every key a bill links: its GSTIN and its phone (a bill with both joins the two); the name only when it has neither. */
function dtQuickShopKeys_(r) {
  var g = String(r.shop_gstin || '').trim().toUpperCase(), ph = dtQuickShopPhone_(r.shop_phone), out = [];
  if (g) out.push('g:' + g);
  if (ph) out.push('p:' + ph);
  if (!out.length) { var n = dtQuickShopName_(r.shop_name); if (n) out.push('n:' + n); }
  return out;
}
/**
 * The shops of the company's quick purchase bills, one entry a shop: bills are joined when they share a key, and through each other
 * (a bill with the GSTIN and the phone joins those with only one of them), over every bill kept, so a shop flagged once stays flagged.
 * Listed (`listed`) when more than `quick.vendor_after` of its bills are dated within `quick.vendor_days`. `registered` names the vendor
 * party that has the shop's GSTIN or phone. Each with a `prefill` for the party form. `withArchive` (the nightly job) also reads archived
 * bills, so a shop whose flagged bills were archived is still known as told; they join groups and `flagged`, never the counts in the window.
 */
function dtQuickShops_(user, withArchive) {
  var pick = function () { return Store.find('purchase.quick_purchase', function (r) { return r.company_id === user.companyId && !r.deleted_at && !!r.bill_entered_at && !!r.shop_name; }); };
  var bills = withArchive ? Store.withArchive(pick) : pick();
  var up = {}, keys = {};
  var root = function (k) { if (!up[k]) up[k] = k; while (up[k] !== k) { up[k] = up[up[k]]; k = up[k]; } return k; };
  bills.forEach(function (r) { var ks = keys[r.id] = dtQuickShopKeys_(r); ks.forEach(function (k) { var a = root(ks[0]), b = root(k); if (a !== b) up[b] = a; }); });
  var days = dtPSetting_(user, 'quick.vendor_days', 90), after = dtPSetting_(user, 'quick.vendor_after', 3), since = dtDay_(dtAddDays_(dtDay_(), -days)), groups = {}, order = [];
  bills.forEach(function (r) {
    if (!keys[r.id].length) return;
    var g = root(keys[r.id][0]), x = groups[g];
    if (!x) { x = groups[g] = { all: [], recent: [], keys: {} }; order.push(g); }
    x.all.push(r); keys[r.id].forEach(function (k) { x.keys[k] = true; });
    if (!r._archived && dtDay_(r.bill_date || r.bill_entered_at) >= since) x.recent.push(r);
  });
  var vg = null, vp = null, out = [];
  order.forEach(function (g) {
    var x = groups[g], listed = x.recent.length > after;   // recent: live bills only
    if (!listed) return;
    if (!vg) {
      vg = {}; vp = {};
      Store.find('mdm.party', function (pt) { return pt.company_id === user.companyId && !pt.deleted_at && dtBool_(pt.is_vendor) && pt.status !== 'merged'; }).forEach(function (pt) {
        if (pt.gstin) vg['g:' + String(pt.gstin).toUpperCase()] = pt.id;
        var ph = dtQuickShopPhone_(pt.primary_phone); if (ph) vp['p:' + ph] = pt.id;
      });
    }
    var recent = x.recent.slice().sort(function (a, b) { return dtDay_(b.bill_date || b.bill_entered_at) - dtDay_(a.bill_date || a.bill_entered_at) || String(b.qp_no).localeCompare(String(a.qp_no)); });
    var pick = function (f) { var r = recent.filter(function (b) { return String(b[f] || '').trim(); })[0] || x.all.filter(function (b) { return String(b[f] || '').trim(); })[0]; return r ? String(r[f]).trim() : ''; };
    var gstin = pick('shop_gstin').toUpperCase(), phone = pick('shop_phone'), named = recent.filter(function (b) { return b.shop_gstin; })[0] || recent[0];
    var reg = ''; Object.keys(x.keys).forEach(function (k) { reg = reg || vg[k] || vp[k] || ''; });
    var name = String(named.shop_name).trim(), ph10 = dtQuickShopPhone_(phone);
    out.push({ key: dtQuickShopKey_(named), name: name, phone: phone, gstin: gstin, count: recent.length, total: Ledger.r2(recent.reduce(function (s, b) { return s + dtNum_(b.amount); }, 0)),
      last: dtYmd_(recent[0].bill_date || recent[0].bill_entered_at), nos: recent.map(function (b) { return b.qp_no; }), bills: recent.map(function (b) { return b.id; }),
      all: x.all.map(function (b) { return b.id; }), flagged: x.all.some(function (b) { return dtBool_(b.vendor_flagged); }), registered: reg,
      prefill: { name: name, isVendor: true, isCustomer: false, gstin: gstin, gst_registration: gstin ? 'regular' : 'unregistered',
        points: ph10 ? [{ channel: 'mobile', country_code: 'IN', value: ph10, label: 'office', is_primary: true }] : [] } });
  });
  return out;
}
/** quick.shops → {rows, days, after}: Shops to register, the most used first; shops already a vendor are left out. */
function apiQuickShops_(p, user) {
  var rows = dtQuickShops_(user).filter(function (s) { return !s.registered; }).map(function (s) { var o = Object.assign({}, s); delete o.all; delete o.registered; return o; });
  rows.sort(function (a, b) { return (b.count - a.count) || String(a.name).localeCompare(String(b.name)); });
  return { rows: rows, days: dtPSetting_(user, 'quick.vendor_days', 90), after: dtPSetting_(user, 'quick.vendor_after', 3) };
}
/** Nightly: a shop newly on Shops to register tells the holders of `mdm.vendor.review` once; its bills are marked vendor_flagged. */
function dtQuickShopsNightly_(user) {
  var todo = dtQuickShops_(user, true).filter(function (s) { return !s.flagged && !s.registered; });   // archived bills keep their flag (told once)
  if (!todo.length) return 0;
  var to = dtUsersWith_(user, 'mdm.vendor.review'), days = dtPSetting_(user, 'quick.vendor_days', 90);
  Tx.run('quick_shops', user, function (tx) {
    todo.forEach(function (s) {
      var body = 'Shop to register: ' + s.name + (s.gstin ? ' (' + s.gstin + ')' : s.phone ? ' (' + s.phone + ')' : '') + ' was used for ' + s.count + ' spot and emergency purchases in ' + days + ' days, ' + dtQuickRupees_(s.total) + '. Make it a vendor from Shops to register.';
      to.forEach(function (u) { dtNotify_(tx, u.id, body, 'quick'); });
      s.all.forEach(function (id) { var r = Store.get('purchase.quick_purchase', id); if (r && !r._archived && !dtBool_(r.vendor_flagged)) tx.update('purchase.quick_purchase', id, { vendor_flagged: true }); });
    });
  });
  return todo.length;
}

// ---------------------------------------------------------------- Task 8: what the screens need
/** What the person may do on the Spot or emergency buy screen: raise, see all (Purchase), the store entry, Accounts, shops to register, lift a block. */
function dtQuickCan_(user, counts) {   // counts: the Approvals and review counts (full scans), only for the tile page
  var desk = dtUserPartOn_(user, 'desk');   // task 9: without the Purchase desk (the Accounts product) only Accounts' step is left
  return { raise: desk && user.can('purchase.quick_purchase.create'), all: desk && user.can('purchase.quick_purchase.approve'), store: desk && user.can('purchase.quick_purchase.store'),
    account: user.can('purchase.quick_purchase.account'), shops: desk && (user.can('mdm.vendor.review') || user.can('purchase.quick_purchase.approve')),
    unblock: desk && user.can('purchase.quick_purchase.unblock') && (['L1', 'L2'].indexOf(user.level) >= 0 || !!user.isDigiTrans),
    blocked: (function () { var b = dtQuickBlocked_(user.id); return b ? b.qp_no : ''; })(), approve: counts ? dtQuickWaiting_(user) : 0,
    review: counts ? dtQuickToReview_(user).length : 0 };
}
/** How many spot or emergency purchases wait for this person's decision in Approvals (the Approvals tile shows for them). */
function dtQuickWaiting_(user) {
  if (!Config.has('purchase.quick_purchase')) return 0;
  return Store.find('wf.approval_step', function (s) {
    if (s.assignee_user_id !== user.id || s.decision) return false;
    var r = Store.get('wf.approval_request', s.approval_request_id);
    return !!r && r.source_table === 'purchase.quick_purchase' && ['submitted', 'in_review'].indexOf(r.status) >= 0;
  }).length;
}
/** The GST rates in force on a day (for a free-text line of a bill): [{rate, name}], 0 % (nil rated) first. */
function dtQuickGstRates_(date) {
  var d = dtDay_(date), seen = {}, out = [];
  Store.find('mdm.tax_code', function (t) { return (t.kind === 'gst' || t.kind === 'gst_nil') && !t.deleted_at && (!t.valid_from || dtDay_(t.valid_from) <= d) && (!t.valid_to || dtDay_(t.valid_to) >= d); })
    .forEach(function (t) { var r = dtNum_(t.gst_rate); if (!seen[r]) { seen[r] = true; out.push({ rate: r, name: r + ' %' }); } });
  return out.sort(function (a, b) { return a.rate - b.rate; });
}
/** The people of the company who may raise one (an emergency entered for someone else; the store's holder). [{id, name}] */
function dtQuickPeople_(user) {
  return dtUsersWith_(user, 'purchase.quick_purchase.create').map(function (u) { return { id: u.id, name: u.display_name }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
}
/** The items of the company to pick from: [{id, name, uom, stocked}]. */
function dtQuickItems_(user) {
  return Store.find('mdm.item', function (i) { return i.company_id === user.companyId && !i.deleted_at && i.status !== 'inactive'; })
    .map(function (i) { return { id: i.id, name: i.name, uom: i.base_uom || 'NOS', stocked: dtBool_(i.is_stocked) }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
}
/** quick.approvers {form: true}: what the new purchase form offers: purposes (refused ones apart), the caps, the people and the items. */
function dtQuickFormLookups_(user) {
  var refused = dtQuickCodes_(user, 'quick.refused_kinds', 'fuel,ev_charging');
  return { kinds: dtQuickCodes_(user, 'quick.kinds', 'repair,gift,safety,other').filter(function (k) { return refused.indexOf(k) < 0; }), refused: refused,
    caps: { spot: dtQuickCap_(user, 'spot'), emergency: dtQuickCap_(user, 'emergency') }, companyPaysAbove: dtPSetting_(user, 'quick.company_pays_above', 10000),
    billHours: dtPSetting_(user, 'quick.bill_hours', 24), assets: dtQuickAssets_(user), stockReasons: QUICK_STOCK_REASONS_, people: dtQuickPeople_(user), items: dtQuickItems_(user), me: user.id,
    blocked: (function () { var b = dtQuickBlocked_(user.id); return b ? b.qp_no : ''; })() };
}
/**
 * quick.get {id} → the purchase with its lines, its bill photos, what this person may do on it (`can`) and the lookups those need:
 * decide (their own approval step), bill (with the GST rates in force), withdraw, unblock, review, store (people and items), account
 * and repay (bank and cash accounts), take back (the stores).
 */
function apiQuickGet_(p, user) {
  var q = Store.get('purchase.quick_purchase', p.id);
  if (!q || q.company_id !== user.companyId || q.deleted_at || !dtQuickSees_(user, q)) throw new DtError('not_found', 'Not found');
  var o = dtQuickOut_(q), mine = q.buyer_user_id === user.id || q.entered_by === user.id, items = dtItemsById_();
  var files = []; try { files = JSON.parse(q.bill_files || '[]'); } catch (e) { files = []; }
  Object.assign(o, { version: q.version, shop_phone: q.shop_phone || '', shop_gstin: q.shop_gstin || '', tax_invoice: dtBool_(q.tax_invoice), gst_amount: dtNum_(q.gst_amount),
    stock_reason: q.stock_reason || '', stock_note: q.stock_note || '', decision_note: q.decision_note || '', approved_at: q.approved_at || '', review_note: q.review_note || '',
    reviewer: dtUserName_(q.reviewed_by), reviewed_at: q.reviewed_at || '', unblocker: dtUserName_(q.unblocked_by), unblock_reason: q.unblock_reason || '', gate_ref: q.gate_ref || '',
    account_note: q.account_note || '', repay_reason: q.repay_reason || '', repaid_at: q.repaid_at || '', bill_entered_at: q.bill_entered_at || '',
    sent_back_reason: q.sent_back_reason || '', sent_back_at: q.sent_back_at || '', sent_back_by: dtUserName_(q.sent_back_by),
    files: files.map(function (f) { return { fileId: f.fileId, name: f.name }; }), repairs: dtQuickAssetRepeats_(q) });
  var lines = dtQuickLines_(q.id).map(function (l) {
    var it = items[l.item_id] || null;
    return { id: l.id, item_id: l.item_id || '', item: it ? it.name : '', description: l.description || (it ? it.name : ''), uom_code: l.uom_code, qty: dtNum_(l.qty), est_rate: dtNum_(l.est_rate),
      rate: l.rate === '' || l.rate == null ? '' : dtNum_(l.rate), gst_rate: l.gst_rate === '' || l.gst_rate == null ? '' : dtNum_(l.gst_rate), serials: l.serials || '', outcome: l.outcome || '',
      holder: dtUserName_(l.holder_user_id), stocked: !!(it && dtBool_(it.is_stocked)), taken_back: !!l.taken_back_at, cost: l.cost === '' || l.cost == null ? '' : dtNum_(l.cost) };
  });
  var step = Store.find('wf.approval_step', function (s) {
    if (s.assignee_user_id !== user.id || s.decision) return false;
    var r = Store.get('wf.approval_request', s.approval_request_id);
    return !!r && r.source_table === 'purchase.quick_purchase' && r.source_id === q.id && ['submitted', 'in_review'].indexOf(r.status) >= 0;
  })[0];
  var spot = q.kind === 'spot', st = q.status, other = !mine, desk = dtUserPartOn_(user, 'desk');   // task 9: the Accounts product keeps Accounts' step only
  var can = {
    decide: desk && step ? { stepId: step.id, version: step.version } : null,
    bill: desk && (mine || q.approver_user_id === user.id) && (spot ? st === 'approved' : st === 'asked'),
    withdraw: desk && mine && ['asked', 'approved'].indexOf(st) >= 0,
    unblock: desk && other && dtBool_(q.blocked) && user.can('purchase.quick_purchase.unblock') && (['L1', 'L2'].indexOf(user.level) >= 0 || !!user.isDigiTrans),
    review: desk && q.kind === 'emergency' && !q.reviewed_at && !!q.bill_entered_at && QUICK_REVIEWABLE_.indexOf(st) >= 0 && q.buyer_user_id !== user.id && dtQuickReviewers_(user, q).indexOf(user.id) >= 0,
    store: desk && user.can('purchase.quick_purchase.store') && st === 'bought' && other,
    account: user.can('purchase.quick_purchase.account') && st === 'stored' && other,
    repay: user.can('purchase.quick_purchase.account') && other && q.paid_by === 'employee' && ['accounted', 'closed'].indexOf(st) >= 0 && !q.repay_way && !q.repaid_at,
    takeBack: desk && user.can('purchase.quick_purchase.store') && ['accounted', 'closed'].indexOf(st) >= 0 && q.repay_way !== 'none' && lines.some(function (l) { return l.outcome === 'issued' && !l.taken_back && l.item_id && l.stocked; })
  };
  can.repaySalary = can.repay && !!dtQuickEmp_(q.buyer_user_id);   // task 9: with the salary only for someone on the payroll
  can.sendBack = other && ((st === 'bought' && ((desk && user.can('purchase.quick_purchase.store')) || user.can('purchase.quick_purchase.account'))) || (st === 'stored' && user.can('purchase.quick_purchase.account')));   // final review
  can.noRepay = can.repay && q.kind === 'emergency' && q.decision === 'turned_down' && !lines.some(function (l) { return l.taken_back; });   // final review: Do not repay
  var out = { q: o, lines: lines, can: can };
  if (can.bill) { out.gstRates = dtQuickGstRates_(new Date()); out.companyPaysAbove = dtPSetting_(user, 'quick.company_pays_above', 10000); }
  if (can.store) { out.people = dtQuickPeople_(user); out.items = dtQuickItems_(user); }
  if (can.account || can.repay) out.banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && !b.deleted_at && b.ledger_id; })
    .map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, name: l.name || b.bank_name, cash: b.account_kind === 'cash' }; });
  if (can.takeBack) out.locs = Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtBool_(l.holds_stock) && l.status !== 'inactive' && Stock.usable(l); }).map(function (l) { return { id: l.id, name: l.name }; });
  if (can.review) out.people = out.people || dtQuickPeople_(user);
  return out;
}
