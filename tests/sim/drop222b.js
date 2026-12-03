// Drop 22.2: a document e-mailed by the DigiTrans account is signed with the company only, never the account's name.
// Runs drop171.js for a posted bill, then sends it as the DigiTrans account and as a client user.
const path = require('path');
process.on('beforeExit', () => {
  if (process.__d222b) return; process.__d222b = true;
  const { check, signInAs, addUser, done } = require('./lib.js');
  const sent = []; global.MailApp = { getRemainingDailyQuota: () => 90, sendEmail: m => sent.push(m) };
  const dtRow = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0];
  Store.apply('mdm.user', [], [{ id: dtRow.id, row: Object.assign({}, dtRow, { pin_hash: dtHashSecret_('111222', dtRow.pin_salt || 's'), pin_salt: dtRow.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false }) }]);
  Store._memo = {}; const dt = api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }).data.token;
  const inv = Store.all('sales.invoice').find(i => i.status !== 'cancelled' && i.status !== 'draft');
  const r = api('pdf.send', { kind: 'tax_invoice', id: inv.id, emails: ['buyer@example.in'] }, dt);
  const html = sent.length ? String(sent[sent.length - 1].htmlBody || '') : '';
  check('the DigiTrans account sends the bill', r.ok && sent.length === 1, r);
  check('its e-mail is signed with the company, not "' + dtRow.display_name + '"', html.includes('Regards,') && !html.includes(dtRow.display_name) && !html.includes(dtRow.login), html.slice(-300));
  const biller = addUser(dt, 'Asha Biller', 'asha222b@demo.in', ['SALES_MGR']);
  const r2 = api('pdf.send', { kind: 'tax_invoice', id: inv.id, emails: ['buyer@example.in'] }, biller);
  const html2 = sent.length > 1 ? String(sent[sent.length - 1].htmlBody || '') : '';
  check('a client user still signs with their own name', r2.ok && html2.includes('Asha Biller'), r2.ok ? html2.slice(-300) : r2);
  done();
});
require(path.join(__dirname, 'drop171.js'));
