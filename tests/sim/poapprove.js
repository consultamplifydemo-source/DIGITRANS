// Drop 24: nobody approves their own purchase order, so a test whose buyer's order used to be approved at once on sending
// approves it through Approvals here: each waiting step is decided "approve" by the person it was given to (the same call as the
// Approvals screen's Approve). Uses the simulator's globals, so it works for tests with or without lib.js.
/** Approve what waits on sourceId; code: only approvals of that type (po_cancel: a cancel asked). Returns how many decisions were made. */
function approvePending(sourceId, code) {
  let n = 0;
  for (;;) {
    const r = Store.find('wf.approval_request', x => x.source_id === sourceId && ['submitted', 'in_review'].indexOf(x.status) >= 0 && (!code || (Store.get('mdm.transaction_type', x.transaction_type_id) || {}).code === code))[0]; if (!r) break;
    const s = Store.find('wf.approval_step', x => x.approval_request_id === r.id && !x.decision)[0]; if (!s) break;
    const u = Store.get('mdm.user', s.assignee_user_id), co = Store.get('mdm.company', r.company_id) || Store.all('mdm.company')[0];
    Store.scope(co.id);
    try { apiApprovalDecide_({ stepId: s.id, version: s.version, decision: 'approve', comment: '' }, Auth.context(u, co, '')); } finally { Store.scope(null); }
    if (++n > 5) break;
  }
  return n;
}
/** An order a test sent and expects approved: approved through Approvals when it waits, then read again as `tok` sees it. */
function approvedPo(o, tok) { if (o.status === 'awaiting_approval') approvePending(o.id); const r = api('po.get', { id: o.id }, tok); if (!r.ok) throw new Error('po.get ' + JSON.stringify(r)); return r.data.order; }
module.exports = { approvePending, approvedPo };
