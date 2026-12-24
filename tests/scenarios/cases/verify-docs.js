// Parties waiting on Verify, each with small PDF documents, to try Retrieve on the screen (the document beside the details entered).
// Everything is made up and every document says SAMPLE. The parties are left unverified on purpose.
const { pan, gstin, mobile } = require('../lib/ids.js');
const BUYER = 'buyer.ex@scenario.test';

/** A one-page PDF with the given lines (the first is the title), as a data URL. */
function pdf(lines) {
  const esc = s => String(s).replace(/([\\()])/g, '\\$1');
  const text = 'BT /F1 16 Tf 50 780 Td 26 TL (' + esc(lines[0]) + ') Tj /F1 12 Tf ' + lines.slice(1).concat(['', 'SAMPLE FOR TESTING - NOT A REAL DOCUMENT']).map(l => 'T* (' + esc(l) + ') Tj').join(' ') + ' ET';
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    '<</Length ' + text.length + '>>\nstream\n' + text + '\nendstream', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let out = '%PDF-1.4\n'; const at = [];
  objs.forEach((o, i) => { at.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const x = out.length;
  out += 'xref\n0 6\n0000000000 65535 f \n' + at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer<</Size 6/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF';
  return 'data:application/pdf;base64,' + Buffer.from(out, 'latin1').toString('base64');
}

const PARTIES = [
  { key: 'nila', name: 'Nila Packaging', legal: 'Nila Packaging Private Limited', type: 'company', gst: true, line: '14/220 Industrial Estate', city: 'Shoranur', pin: '679122', acc: '50100077001234', ifsc: 'HDFC0009901', bank: 'HDFC Bank', what: 'everything agrees with its documents' },
  { key: 'kollam', name: 'Kollam Fasteners', legal: 'Kollam Fasteners', type: 'partnership', gst: true, line: '8/41 Beach Road', city: 'Kollam', pin: '691001', acc: '38200455667', ifsc: 'SBIN0009902', bank: 'State Bank of India', certAddress: '27/305 Chinnakada, Kollam 691001', what: 'the address on the GST certificate is not the one entered' },
  { key: 'meenachil', name: 'Meenachil Paper Mart', legal: 'Thomas Kuriakose', type: 'proprietorship', gst: true, line: '3/18 Market Junction', city: 'Pala', pin: '686575', acc: '11220100098765', ifsc: 'FDRL0009903', bank: 'Federal Bank', panName: 'T K Varghese', what: 'the name on the PAN card is not the one entered' },
  { key: 'suma', name: 'Suma Tailoring Works', legal: 'Suma Raveendran', type: 'individual', gst: false, line: '5/77 Temple Road', city: 'Thrissur', pin: '680001', acc: '40550100011223', ifsc: 'CNRB0009904', bank: 'Canara Bank', what: 'no GST number: a declaration instead' },
];

const add = x => {
  const P = pan(x.legal + ' verify', x.type), G = x.gst ? gstin(32, P) : '', address = x.line + ', ' + x.city + ' ' + x.pin;
  const docs = [
    x.gst ? { kind: 'gst_certificate', fileName: x.key + '-gst.pdf', dataUrl: pdf(['GST Registration Certificate', 'GSTIN: ' + G, 'Legal name: ' + x.legal, 'Trade name: ' + x.name, 'Address: ' + (x.certAddress || address), 'State: Kerala']) }
      : { kind: 'no_gst_declaration', fileName: x.key + '-declaration.pdf', dataUrl: pdf(['Declaration: not registered under GST', 'I, ' + x.legal + ', trading as ' + x.name + ',', 'of ' + address + ',', 'declare that I am not registered under GST.']) },
    { kind: 'pan_card', fileName: x.key + '-pan.pdf', dataUrl: pdf(['Permanent Account Number Card', 'Name: ' + (x.panName || x.legal), 'PAN: ' + P]) },
    { kind: 'cancelled_cheque', fileName: x.key + '-cheque.pdf', dataUrl: pdf(['CANCELLED CHEQUE', x.bank + ', ' + x.city + ' branch', 'Account holder: ' + x.legal, 'Account number: ' + x.acc, 'IFSC: ' + x.ifsc]) }];
  return { id: 'party-' + x.key, as: BUYER, do: 'parties.save', label: 'Purchase adds ' + x.name + ' with its documents', note: 'To look for on Verify: ' + x.what + '.', keep: { [x.key]: 'party.id' },
    with: { name: x.name, legal_name: x.legal, party_type: x.type, business_category_id: '$biz', gstin: G, pan: P, isCustomer: false, isVendor: true,
      address: { country_code: 'IN', address_line1: x.line, city: x.city, state_code: '32', pin_code: x.pin },
      points: [{ channel: 'mobile', country_code: 'IN', value: mobile(x.legal + ' verify'), label: 'office', is_primary: true }], vendor: { vendor_category: 'goods_supplier' },
      banks: [{ holder_name: x.legal, account_no: x.acc, account_no_confirm: x.acc, ifsc: x.ifsc, bank_name: x.bank, branch_name: x.city, is_primary: true }], documents: docs } };
};

module.exports = {
  title: 'Parties with documents waiting on Verify',
  story: 'A buyer adds four vendors, each with a GST certificate (or a declaration of no GST), a PAN card and a cancelled cheque as PDFs. They stay unverified, so someone can open Verify and tap Retrieve on each document. Two carry a difference to find.',
  steps: [
    { id: 'none', as: 'dt', do: '@none', with: { table: 'mdm.party', field: 'name', value: PARTIES[0].name }, label: 'Stop when these parties are there already' },
    { id: 'me', as: 'dt', do: 'me', with: {}, keep: { dtCompany: 'companyId' }, label: 'The company the DigiTrans account works in' },
    { id: 'buyer', as: 'dt', do: 'users.save', with: { name: 'Anil Buyer', login: BUYER, roles: ['PURCHASE_EXEC'] }, label: 'Add Anil Buyer (PURCHASE_EXEC)', expect: { okOrDuplicate: true } },
    { id: 'kinds', as: BUYER, do: 'parties.get', with: {}, keep: { biz: 'categories.0.id' }, label: 'Look up the kinds of business' },
    ...PARTIES.map(add),
    { id: 'list', as: 'dt', do: 'parties.unverified', with: {}, label: 'All four wait on Verify, in the company the DigiTrans account opens',
      keep: PARTIES.reduce((k, x) => Object.assign(k, { ['w_' + x.key]: 'parties[name=' + x.name + '].documents.2.kind' }), {}), expect: { vars: PARTIES.reduce((k, x) => Object.assign(k, { ['w_' + x.key]: 'cancelled_cheque' }), {}) } },
    { id: 'open', as: 'dt', do: 'parties.unverified', with: {}, keep: { docId: 'parties[name=' + PARTIES[0].name + '].documents.0.id' }, label: 'Pick a document of ' + PARTIES[0].name },
    { id: 'get', as: 'dt', do: 'parties.docGet', with: { id: '$docId' }, keep: { mime: 'mime' }, label: 'Retrieve gives the file back', expect: { vars: { mime: 'application/pdf' } } },
  ],
};
