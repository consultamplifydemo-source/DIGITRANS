// Drop 17.1: runs an older test, then makes the PDF of every document it left behind and sends each one that may go out.
// node tests/sim/pdfall.js drop53.js
const path = require('path');
const T = process.argv.splice(2, 1)[0];
let fails = 0, passes = 0;
const check = (name, cond, detail) => { if (cond) passes++; else { fails++; console.log('FAIL pdf ' + name + '  ' + String(JSON.stringify(detail)).slice(0, 400)); } };
process.on('beforeExit', () => {
  if (process.__pdfDone) return; process.__pdfDone = true;
  global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };
  MailApp.quota = 100;
  const sentBefore = (MailApp.sent || []).length;
  const u = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
  Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
  Store._memo = {}; const si = api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }), tok = si.data && si.data.token;
  check('signed in', !!tok, si); if (!tok) return;
  const html = d => Buffer.from(d.dataUrl.split(',')[1], 'base64').toString('utf8');
  let kinds = 0;
  for (const kind of Object.keys(PDF_KINDS_)) {
    const k = PDF_KINDS_[kind]; if (kind === 'statement' || !Config.has(k.t)) continue;
    const rows = Store.all(k.t).filter(r => !r.deleted_at && (kind !== 'transfer_challan' || r.kind === 'to_branch' || true));
    if (!rows.length) continue; kinds++;
    for (const r of rows.slice(0, 3)) {
      const info = api('pdf.info', { kind, id: r.id }, tok);
      check(kind + ' info ' + r.id, info.ok, info); if (!info.ok) continue;
      const vendorId = info.data.vendorId;
      const g = api('pdf.get', { kind, id: r.id, vendorId }, tok);
      check(kind + ' pdf', g.ok && /\.pdf$/.test(g.data.name), g); if (!g.ok) continue;
      const h = html(g.data); if (process.env.PDF_OUT && !require('fs').existsSync(process.env.PDF_OUT + '/' + kind + '.html')) require('fs').writeFileSync(process.env.PDF_OUT + '/' + kind + '.html', h); const m = dtPdfModel_({ kind, id: r.id, vendorId }, Auth.user(tok));
      check(kind + ' shows its title and number', h.indexOf(m.title.toUpperCase()) >= 0 && (!m.no || h.indexOf(dtHtmlEsc_(m.no)) >= 0), [m.title, m.no]);
      check(kind + ' shows who it is for', !m.to.name || h.indexOf(dtHtmlEsc_(m.to.name)) >= 0, m.to.name);
      check(kind + ' not final only when it cannot go out', !!info.data.stop === /NOT FINAL/.test(h), [info.data.stop]);
      if (!info.data.stop) {
        const status = r.status, sentAt = r.sent_at;
        const s = api('pdf.send', { kind, id: r.id, vendorId, emails: ['buyer@example.in'], message: 'Hello' }, tok);
        check(kind + ' sent', s.ok && s.data.history.length >= 1 && MailApp.sent[MailApp.sent.length - 1].attachments[0].getName() === m.file, s);
        const row = Store.find('wf.outgoing_document', x => x.source_id === r.id && x.how === 'email').pop();
        check(kind + ' recorded with its copy in Drive', row && row.kind === kind && row.sent_to === 'buyer@example.in' && !!row.drive_file, row);
        const now = Store.get(k.t, r.id);
        if (kind === 'purchase_order') check('purchase order dispatched by the e-mail', sentAt ? String(now.sent_at) === String(sentAt) : !!now.sent_at && now.sent_method === 'email', [sentAt, now.sent_at, now.sent_method]);
        if (kind === 'quotation' && status === 'approved') check('quotation sent by the e-mail', now.status === 'quote_sent', now.status);
      } else {
        const s = api('pdf.send', { kind, id: r.id, vendorId, emails: ['buyer@example.in'] }, tok);
        check(kind + ' not final is not sent', !s.ok, s);
      }
    }
  }
  check('some documents were found', kinds > 0, kinds);
  console.log('pdf ' + T + ': ' + kinds + ' kinds, ' + passes + ' checks passed, ' + ((MailApp.sent || []).length - sentBefore) + ' e-mails' + (fails ? ', ' + fails + ' FAILED' : ''));
  if (fails) process.exitCode = 1;
});
require(path.join(__dirname, T));
