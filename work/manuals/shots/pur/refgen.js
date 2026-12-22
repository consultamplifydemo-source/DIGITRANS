// Turns gen.json (the app's own Help, settings and registers) and the dictionary into the manual's reference appendices (markdown).
const fs = require('fs');
const [, , genPath, dictPath, outPath] = process.argv;
const g = JSON.parse(fs.readFileSync(genPath, 'utf8'));
const d = JSON.parse(fs.readFileSync(dictPath, 'utf8'));
const tab = name => { const [h, ...rows] = d[name]; return rows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
const UI = {}; tab('ui_text').forEach(r => UI[r.key] = r.en);
const UA = {}; tab('ui_action').forEach(r => UA[r.action] = r.caption_en);
const cell = s => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const ACR = /\b(gst|gstin|pan|tds|tcs|po|rfq|grn|qc|coa|msme|hsn|sac|ifsc|upi|neft|rtgs|igst|cgst|sgst|itc|lut|sez|abc|fefo|fifo|kpi|id|mrp|pdf|csv|ecr)\b/gi;
const sentence = c => { const s = String(c || '').replace(/_/g, ' ').trim(); return (s.charAt(0).toUpperCase() + s.slice(1)).replace(ACR, m => m.toUpperCase()); };
const opt = c => c === 'none' ? 'None' : /^[A-Z_]+$/.test(c) && ROLEN[c] ? ROLEN[c] : UI['opt.' + c] || UI['status.' + c] || sentence(c);
const SUPER = 'System administrator';
const ROLEN = {}; tab('role').forEach(r => ROLEN[r.code] = r.code === 'CLIENT_SUPER' ? SUPER : r.name);
const out = [];
const P = s => out.push(s);

// ---- roles and who holds a right
const ROLES = tab('role');
const RP = tab('role_permission');
const PERM = {}; tab('permission').forEach(p => PERM[p.code] = p);
const SHOW_ROLES = ['CLIENT_SUPER', 'OWNER', 'GM', 'PURCHASE_EXEC', 'STORE_MGR', 'STOREKEEPER', 'PROD_SUP', 'LAB', 'ACC_MGR', 'ACCOUNTANT', 'CASHIER', 'SALES_MGR', 'HR_MGR', 'STAFF'];
const roleName = c => c === 'CLIENT_SUPER' ? SUPER : (ROLES.find(r => r.code === c) || {}).name || c;
const holders = code => { const r = RP.find(x => x.permission === code); if (!r) return []; return SHOW_ROLES.filter(c => r[c] === true || r[c] === 'Y' || r[c] === 'y' || r[c] === 1 || r[c] === 'yes'); };
const whoText = codes => { const s = new Set(); (codes || []).forEach(c => holders(c).forEach(h => s.add(h))); return [...s].map(roleName).join(', '); };

// ---- A. every screen, as the app's Help explains it
const TOPICS = ['request', 'approve', 'quick_buy', 'issue', 'buy', 'rfq', 'contracts', 'vendors', 'party', 'verify_parties', 'item', 'hsn', 'categories',
  'gate', 'receive', 'returns', 'inspect', 'lab', 'claims', 'checks', 'checklists', 'batches', 'freight', 'landed',
  'supplier_bill', 'disputes', 'debit_notes', 'expense_bills', 'jobwork', 'pay', 'queue', 'statements', 'scores',
  'stock', 'stock_alerts', 'add_stock', 'count', 'registers', 'send_docs', 'dashboards', 'notices', 'screens', 'settings', 'departments', 'numbers', 'switches', 'imports'];
const T = {}; g.topics.forEach(t => T[t.id] = t);
P('## Appendix A. Every purchase screen, step by step');
P('');
P('This appendix is the app\'s own Help for every screen used in purchase, as it stands today: what the screen is for, who may use it, the steps, and the answers to the questions people ask. The chapters before it explain the work in order; come here when you want every detail of one screen. The same text opens in the app when you tap the question mark on that screen, in English, Hindi or Malayalam.');
P('');
const topicTitles = [];
for (const id of TOPICS) {
  const t = T[id]; if (!t) { console.error('no topic', id); continue; }
  topicTitles.push([id, t.t]);
  P(`### ${t.t}`); P('');
  P(`**What it is for.** ${t.sum}`); P('');
  const who = whoText(t.by);
  if (who) { P(`**Who holds the rights for its main steps.** ${who}. Your company may have given them to other people too.`); P(''); }
  if (t.tiles && t.tiles.length) {
    const tl = t.tiles.map(k => UA[k] || sentence(k));
    P(`**Where to find it.** Home tile **${tl.join('**, **')}**.`); P('');
  }
  if (t.steps && t.steps.length) {
    P('**Steps**'); P('');
    t.steps.forEach((s, i) => P(`${i + 1}. **${s[0]}.** ${s[1]}`)); P('');
  }
  const ifs = (t.ifs || []).filter(x => !/^What each status means/.test(x[0]));
  if (ifs.length) {
    P('| What if… | What to do or know |'); P('|---|---|');
    ifs.forEach(x => P(`| ${cell(x[0])} | ${cell(x[1])} |`)); P('');
  }
  if (t.tips && t.tips.length) { P('**Tips**'); P(''); t.tips.forEach(x => P(`- ${x}`)); P(''); }
}

// ---- B. statuses
P('## Appendix B. What every status means');
P('');
P('Every purchase record shows its status as a coloured chip with words. This is what each one means, document by document, in the words the app\'s Help uses.');
P('');
const stat = [];
for (const id of TOPICS) {
  const t = T[id]; if (!t) continue;
  (t.ifs || []).filter(x => /^What each status means/.test(x[0])).forEach(x => stat.push([x[0].replace(/^What each status means:\s*/, ''), x[1]]));
}
for (const [doc, text] of stat) {
  P(`### ${doc}`); P('');
  P('| Status | What it means |'); P('|---|---|');
  const parts = String(text).split(/(?<=\.)\s+(?=[A-Z])/);
  const rows = [];
  parts.forEach(p => { const m = p.match(/^([^:]{1,60}):\s+(.*)$/); if (m && !/\s{2}/.test(m[1])) rows.push([m[1], m[2]]); else if (rows.length) rows[rows.length - 1][1] += ' ' + p; });
  rows.forEach(r => P(`| ${cell(r[0])} | ${cell(r[1]).replace(/^./, c => c.toUpperCase())} |`)); P('');
}

// ---- C. settings
const GROUPS = { purchase: 'Purchase', indenting: 'Asking to buy', matching: 'Matching supplier bills', receiving: 'Receiving', sampling: 'Lab sampling', scoring: 'Vendor scores', jobwork: 'Job work', tds: 'TDS', payments: 'Payments', stock: 'Stock', parties: 'Parties', documents: 'Documents', general: 'General' };
P('## Appendix C. Every setting that changes purchase');
P('');
P(`Settings are changed by the ${SUPER} (or anyone given the right) on **Settings**. A change can be made to start on a later date: the new value is shown beside the old with the day it starts. The value given here is the one a new company starts with; your company may have changed it. Settings about selling, people and accounts alone are not listed.`);
P('');
const S = g.settings.settings.filter(s => GROUPS[s.group] && s.label && s.label !== s.key);
const fmtVal = s => {
  const v = String(s.value == null ? '' : s.value);
  if (v === '') return '—';
  if (s.kind === 'choice') return opt((s.words || {})[v] || v);
  if (s.kind === 'list' || /kinds|roles/.test(s.key)) return v.split(',').filter(Boolean).map(opt).join(', ');
  if (s.kind === 'amount') return '₹' + Number(v).toLocaleString('en-IN');
  if (/^(yes|no)$/.test(v)) return opt(v);
  return v;
};
const fmtChoices = s => (s.choices || []).map(c => typeof c === 'object' ? (c.label || opt(c.value || c.code)) : opt((s.words || {})[c] || c)).join(' / ');
P('| Group | Setting | Starts as | Choices |'); P('|---|---|---|---|');
for (const gk of Object.keys(GROUPS)) S.filter(s => s.group === gk).forEach(s => P(`| ${GROUPS[gk]} | ${cell(s.label)} | ${cell(fmtVal(s))} | ${cell(fmtChoices(s))} |`));
P('');

// ---- D. registers
P('## Appendix D. Every register');
P('');
P('Registers are opened from **Registers**. Each one has filters (dates, vendor, department, status, and for stock reports the item, place or category), totals on money columns, and a **Download** menu: Excel, PDF (up to 2,000 rows, with the totals of all rows) and CSV. A register you do not have the right to see is not in your list.');
P('');
P('| No. | Register | What it lists |'); P('|---|---|---|');
(g.registers.registers || []).forEach(r => P(`| ${r.no} | ${cell(r.title)} | ${cell(r.about)} |`));
P('');

// ---- E. rights by role
P('## Appendix E. Rights by role');
P('');
P(`Who may do what, as the standard roles come. A tick means the role has the right. Your ${SUPER} can give or take away any right for one person (Users › Access), switch job roles on and off, and your company may use job roles (for example Store Assistant or Purchase Head) that hold a share of these rights. Nobody can change their own access.`);
P('');
const PREFIX = /^(purchase\.|mdm\.vendor|mdm\.party|mdm\.item|mdm\.hsn_sac|mdm\.location|fin\.payment|fin\.vendor_refund|wf\.approval)/;
const DTL = {}; tab('dd_table').forEach(t => DTL[t.schema + '.' + t.table] = t.label);
const rp = RP.filter(r => PREFIX.test(r.permission) && PERM[r.permission] && !/not used/i.test(PERM[r.permission].description || '') && !/not used/i.test(DTL[r.permission.split('.').slice(0, 2).join('.')] || ''));
const short = ['Sys adm', 'Owner', 'GM', 'Purch', 'St mgr', 'St kpr', 'Prod', 'Lab', 'Acc mgr', 'Acct', 'Cash', 'Sales mgr', 'HR mgr', 'Staff'];
P('Columns: ' + SHOW_ROLES.map((c, i) => `**${short[i]}** ${roleName(c)}`).join(' · ') + '.');
P('');
const groupsE = {};
rp.forEach(r => { const tbl = r.permission.split('.').slice(0, 2).join('.'); (groupsE[tbl] = groupsE[tbl] || []).push(r); });
const DT = {}; tab('dd_table').forEach(t => DT[t.schema + '.' + t.table] = t.label);
for (const tbl of Object.keys(groupsE)) {
  P(`### ${DT[tbl] || sentence(tbl.split('.')[1])}`); P('');
  P('| Right | ' + short.join(' | ') + ' |'); P('|---|' + short.map(() => ':-:').join('|') + '|');
  groupsE[tbl].forEach(r => {
    const p = PERM[r.permission]; const desc = p.description || sentence(p.action);
    P(`| ${cell(desc)} | ` + SHOW_ROLES.map(c => holders(r.permission).includes(c) ? '✓' : '').join(' | ') + ' |');
  });
  P('');
}

// ---- F. records and fields
P('## Appendix F. The records purchase keeps, field by field');
P('');
P('Every purchase document is one record with lines under it. This appendix lists each one with the fields it holds, in the words the screens use. *Required* means the record cannot be saved without it. Choices are the values the field may take. Every record also keeps who made it and when, who changed it last and when, and its version (each save adds one); nothing is ever deleted, only cancelled or archived, and every change is in the edit log.');
P('');
const REC = ['purchase.purchase_request', 'purchase.purchase_request_line', 'purchase.supplier_quote', 'purchase.supplier_quote_line', 'purchase.rfq',
  'purchase.vendor_contract', 'purchase.rate_contract_line', 'purchase.purchase_order', 'purchase.po_line', 'purchase.po_followup', 'purchase.po_amendment',
  'purchase.po_promise', 'purchase.dispatch_notice', 'purchase.quick_purchase', 'purchase.quick_purchase_line', 'purchase.gate_entry', 'purchase.goods_receipt', 'purchase.grn_line', 'purchase.grn_check',
  'purchase.return_note', 'purchase.return_note_line', 'purchase.lab_sample', 'purchase.lab_result', 'purchase.quality_claim', 'purchase.supplier_bill',
  'purchase.bill_line', 'purchase.vendor_invoice', 'purchase.bill_dispute', 'purchase.dispute_note', 'purchase.debit_note', 'purchase.debit_note_line',
  'purchase.freight_payment', 'purchase.landed_cost', 'purchase.landed_cost_allocation', 'purchase.job_work_challan', 'purchase.job_work_line',
  'purchase.bill_of_entry', 'purchase.vendor_score', 'purchase.vendor_review', 'fin.payment', 'fin.vendor_refund',
  'mdm.party', 'mdm.vendor', 'mdm.party_contact', 'mdm.party_bank_account', 'mdm.party_document', 'mdm.vendor_item', 'mdm.item', 'mdm.item_checklist', 'mdm.item_check_param'];
const COLS = tab('dd_column');
const TBL = {}; tab('dd_table').forEach(t => TBL[t.schema + '.' + t.table] = t);
const TYPE = t => { t = String(t); if (/^uuid/.test(t)) return 'link'; if (/numeric|int/.test(t)) return 'number'; if (/^date$/.test(t)) return 'date'; if (/timestamp/.test(t)) return 'date and time'; if (/bool/.test(t)) return 'yes or no'; if (/json/.test(t)) return 'list'; return 'text'; };
const SKIP = /^(id|company_id|branch_id|version|created_by|created_at|updated_by|updated_at|deleted_at|tx_id)$/;
const plainNote = n => { n = String(n || '').replace(/\s*\((final review|task \d+[^)]*)\)/gi, '').replace(/^(Final review|Task \d+):\s*/i, '').replace(/^Drop [\d.]+[a-z]?:?\s*/i, '').replace(/^:\s*/, '').replace(/^(Final review|Task \d+)[^:]*:\s*/i, '').trim(); if (!n || /[_=<>{}\[\]]|number_series|uuid|Utilities|json|\bDrop\b|setting|\.gs\b/i.test(n)) return ''; return n.charAt(0).toUpperCase() + n.slice(1); };
for (const full of REC) {
  const t = TBL[full]; if (!t) { console.error('no table', full); continue; }
  const [sc, tb] = full.split('.');
  const cols = COLS.filter(c => c.schema === sc && c.table === tb && !SKIP.test(c.column) && c.standard !== true && c.later_phase_ref !== true);
  if (!cols.length) continue;
  P(`### ${t.label}`); P('');
  const linkTo = c => { const r = TBL[c.ref]; return r ? 'Link to ' + r.label.toLowerCase() : ''; };
  P('| Field | Kind | Required | Choices or meaning |'); P('|---|---|:-:|---|');
  cols.forEach(c => {
    const cap = UI['field.' + c.column] || sentence(c.column.replace(/_id$/, ''));
    const ch = c.choices ? String(c.choices).split(',').map(x => opt(x.trim())).join(', ') : '';
    const mean = [ch, c.ref ? linkTo(c) : '', plainNote(c.note)].filter(Boolean).join('. ');
    P(`| ${cell(cap)} | ${TYPE(c.type)} | ${c.required === true ? '✓' : ''} | ${cell(mean)} |`);
  });
  P('');
}

// ---- G. workflows
P('## Appendix G. The workflows, box by box');
P('');
P('The app draws these as flowcharts on the Workflow tab of Help, with your own part marked. Here each one is written out: every box in order, the questions it asks, and where each answer leads.');
P('');
const FL = Array.isArray(g.flows) ? g.flows : Object.values(g.flows);
for (const fid of ['p2p', 'grn', 'party', 'approvals', 'stock', 'batches']) {
  const f = FL.find(x => x.id === fid); if (!f) continue;
  P(`### ${f.t}`); P(''); P(f.sum); P('');
  const N = {}; f.nodes.forEach(n => N[n[0]] = n);
  const edges = f.edges || [];
  const ord = []; const seen = {}; const q = f.nodes.filter(n => n[1] === 'start').map(n => n[0]);
  while (q.length) { const k = q.shift(); if (seen[k] || !N[k]) continue; seen[k] = 1; ord.push(N[k]); edges.filter(e => e[0] === k).forEach(e => q.push(e[1])); }
  f.nodes.forEach(n => { if (!seen[n[0]]) ord.push(n); });
  const kindW = { start: 'Start', end: 'End', decision: 'Question', step: 'Step', auto: 'The app does it', link: 'Goes on to' };
  P('| Box | Kind | Then |'); P('|---|---|---|');
  ord.forEach(n => {
    const nexts = edges.filter(e => e[0] === n[0]).map(e => (e[2] ? e[2] + ' → ' : '') + (N[e[1]] ? N[e[1]][4] : e[1]));
    const link = String(n[5] || '').startsWith('flow:') ? ' (see ' + (FL.find(x => x.id === n[5].slice(5)) || {}).t + ')' : '';
    P(`| ${cell(n[4])}${link} | ${kindW[n[1]] || n[1]} | ${cell(nexts.join('; '))} |`);
  });
  P('');
}

// ---- H. How do I (every question Help answers for these screens)
P('## Appendix H. Every "How do I…" question');
P('');
P('The questions Help answers first when you search, for the purchase screens. Each answer opens the screen\'s Help at the right step.');
P('');
P('| How do I… | Screen | Where in Help |'); P('|---|---|---|');
g.howto.filter(h => TOPICS.includes(h.topic)).forEach(h => P(`| ${cell(h.q)} | ${cell((T[h.topic] || {}).t)} | ${cell(h.step)} |`));
P('');

fs.writeFileSync(outPath, out.join('\n').replace(/\| Final review: (\w)/g, (m, c) => '| ' + c.toUpperCase()));
console.log('ref', out.length, 'lines', stat.length, 'status docs', S.length, 'settings', rp.length, 'rights');
