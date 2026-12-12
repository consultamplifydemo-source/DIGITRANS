// Drop 17.9.2: the Excel checklist template catches up with the screens. Applies from (the version's start), target and sample size
// pstores: no deliveries here, so the any-event checklists use document_in (the app's events: document_in, job_work_out, job_work_in).
// per parameter (checked on every save), one checklist's settings must agree across its rows (later rows may leave them blank), and
// lab checklists can be imported for an item or a category. The Checklists page keeps target and sample size and takes a start date.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const errs = r => JSON.stringify(r.errors || []);
const dt = signInAs('digitrans.admin', '246810', '730519');
ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
const sup = addUser(dt, 'Ravi Admin', 'ravi1792@demo.in', ['CLIENT_SUPER']);
const ist = n => new Date(Date.now() + 19800000 + (n || 0) * 864e5).toISOString().slice(0, 10), dmy = ymd => ymd.split('-').reverse().join('-');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const rod = ok(api('items.save', { name: 'Steel rod 12 mm', base_uom: 'KGS', hsn_sac: '7214', rate: 60, tax_code_id: g18 }, dt), 'rod').item;
const cat = ok(api('categories.save', { name: 'Coated steel', purchase_class: 'production' }, dt), 'cat');
const catId = Store.find('mdm.item_category', c => c.name === 'Coated steel')[0].id; void cat;
const imp = rows => ok(api('imports.run', { kind: 'checklists', firstRow: 3, fileName: 'cl.xlsx', rows }, sup), 'imp');
const R = (name, pm, x) => Object.assign({ checklist: name, parameter: pm, value_kind: 'number', mandatory: 'yes', min: '11.8', max: '12.2' }, x || {});
const latest = (kind, f) => Store.find('mdm.item_checklist', c => c.kind === kind && f(c) && c.status === 'active').sort((a, b) => b.version_no - a.version_no)[0];
const params = cl => Store.find('mdm.item_check_param', p => p.item_checklist_id === cl.id);

// ---- the template's columns
const spec = ok(api('imports.spec', {}, sup), 'spec').kinds.checklists;
const keys = spec.cols.map(c => c.key), ev = spec.cols.find(c => c.key === 'event');
check('the template has Applies from, Target and Sample size', ['effective_from', 'target', 'sample_size'].every(k => keys.includes(k)), keys);
check('lab is one of the events', JSON.stringify(ev).includes('lab'), ev);

// ---- settings from the first row; later rows may leave them blank; applies from, target and sample saved
let run = imp([R('Rod receiving', 'Diameter', { event: 'receiving', applies_to: 'item', applies_to_name: 'Steel rod 12 mm', required: 'yes', effective_from: dmy(ist(3)), target: '12', sample_size: '5', good_min: '11.9', good_max: '12.1' }),
  R('Rod receiving', 'Straightness', { value_kind: 'grade', min: '', max: '' }), R('Rod receiving', 'Tag', { value_kind: 'yes_no', mandatory: 'no', min: '', max: '', event: 'receiving', required: 'yes' })]);
let cl = latest('receiving', c => c.item_id === rod.id), ps = cl ? params(cl) : [];
check('three rows, one checklist; blank settings on later rows are the first row\'s', run.ok === 3 && run.failed === 0 && ps.length === 3 && dtBool_(cl.required), run.errors);
check('Applies from is the version\'s start', cl && dtYmd_(cl.effective_from) === ist(3), cl && cl.effective_from);
const dia = ps.find(p => p.parameter === 'Diameter');
check('target and sample size saved on the parameter', dia && Number(dia.target) === 12 && Number(dia.sample_size) === 5, dia);
check('the checklist in force today is not the one starting in three days', !dtChecklistFor_(rod.id, 'receiving', new Date()) && dtChecklistFor_(rod.id, 'receiving', new Date(Date.now() + 4 * 864e5)).cl.id === cl.id);

// ---- one checklist, one set of settings
run = imp([R('Pipe receiving', 'Wall', { event: 'receiving', applies_to: 'all' }), R('Pipe receiving', 'Length', { event: 'document_in' })]);
check('a different event on a later row is refused, naming the first row', run.ok === 0 && /When it is used: differs from row 3 of Pipe receiving/.test(errs(run)), run.errors);
run = imp([R('Pipe receiving', 'Wall', { event: 'receiving', applies_to: 'all', effective_from: dmy(ist(0)) }), R('Pipe receiving', 'Length', { effective_from: dmy(ist(5)) })]);
check('a different start date on a later row is refused', run.ok === 0 && /Applies from: differs from row 3/.test(errs(run)), run.errors);
run = imp([R('Pipe receiving', 'Wall', { event: 'receiving', applies_to: 'all', required: 'yes' }), R('Pipe receiving', 'Length', { required: 'no' })]);
check('a different Must be filled on a later row is refused', run.ok === 0 && /Must be filled: differs/.test(errs(run)), run.errors);
run = imp([R('Pipe receiving', 'Wall', { event: 'receiving', applies_to: 'all', effective_from: '31-02-2026x' })]);
check('a date that is not dd-mm-yyyy is refused', run.ok === 0 && /Applies from: use dd-mm-yyyy/.test(errs(run)), run.errors);

// ---- target and sample size are checked
run = imp([R('Rod 2', 'Diameter', { event: 'receiving', applies_to: 'item', applies_to_name: 'Steel rod 12 mm', target: '13' })]);
check('a target outside the limits is refused', run.ok === 0 && /target must be a number between/.test(errs(run)), run.errors);
run = imp([R('Rod 2', 'Diameter', { event: 'receiving', applies_to: 'item', applies_to_name: 'Steel rod 12 mm', sample_size: '3 points per bundle' })]);
check('a sample size is kept as written', run.ok === 1 && params(latest('receiving', c => c.item_id === rod.id && c.name === 'Rod 2'))[0].sample_size === '3 points per bundle', run.errors);
run = imp([R('Rod 2', 'Tag', { event: 'receiving', applies_to: 'item', applies_to_name: 'Steel rod 12 mm', value_kind: 'yes_no', min: '', max: '', target: '1' })]);
check('a target on a yes / no point is dropped, not refused', run.ok === 1, run.errors);

// ---- lab checklists
run = imp([R('Rod lab', 'Tensile strength', { event: 'lab', applies_to: 'item', applies_to_name: 'Steel rod 12 mm', min: '500', max: '650', target: '560', sample_size: '2' }), R('Rod lab', 'Bend test', { value_kind: 'pass_fail', min: '', max: '' })]);
const lab = latest('lab', c => c.item_id === rod.id);
check('a lab checklist for an item is imported', run.ok === 2 && lab && params(lab).length === 2, run.errors);
check('the lab finds it the way it always has', dtChecklistFor_(rod.id, 'lab', new Date()).cl.id === lab.id);
run = imp([R('Coated lab', 'Coating thickness', { event: 'lab', applies_to: 'category', applies_to_name: 'Coated steel', min: '60', max: '90' })]);
check('a lab checklist for a category is imported', run.ok === 1 && latest('lab', c => c.item_category_id === catId), run.errors);
run = imp([R('All lab', 'Anything', { event: 'lab', applies_to: 'all' })]);
check('a lab checklist for everything is refused', run.ok === 0 && /A lab checklist applies to an item or a category/.test(errs(run)), run.errors);
run = imp([R('Rod lab 2', 'Note', { event: 'lab', applies_to: 'item', applies_to_name: 'Steel rod 12 mm', value_kind: 'text', min: '', max: '' })]);
check('a lab point that the lab cannot read is refused', run.ok === 0 && /the lab reads number, pass_fail or grade/.test(errs(run)), run.errors);

// ---- the screens
const any = x => api('checklists.saveAny', Object.assign({ name: 'Documents check', kind: 'document_in', scope: 'all', params: [{ parameter: 'Weight', kind: 'number', min: 10, max: 20, target: 15, sample: 3, mandatory: true }] }, x || {}), sup);
let r = any({ effective_from: ist(2) });
const dc = latest('document_in', c => c.scope === 'all'), dw = dc && params(dc)[0];
check('the Checklists page saves target, sample size and the start date', r.ok && dw && Number(dw.target) === 15 && Number(dw.sample_size) === 3 && dtYmd_(dc.effective_from) === ist(2), [r.errors, dw, dc && dc.effective_from]);
check('…and sends them back to the screen', r.ok && r.data.params[0].target === 15 && String(r.data.params[0].sample) === '3', r.data && r.data.params);
r = any({ params: [{ parameter: 'Weight', kind: 'number', min: 10, max: 20, target: 25, mandatory: true }] });
check('the Checklists page refuses a target outside the limits', !r.ok && /target must be a number between/.test(errs(r)), r);
r = api('checklists.save', { itemId: rod.id, kind: 'receiving', params: [{ parameter: 'Diameter', kind: 'number', min: 11.8, max: 12.2, target: 11, mandatory: true }] }, sup);
check('the item\'s own checklist page refuses a target outside the limits', !r.ok && /target must be a number between/.test(errs(r)), r);
done();
