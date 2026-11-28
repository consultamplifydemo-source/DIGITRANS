// Writes the step-by-step report of a scenario run (Markdown).
const short = (v, n) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s.length > n ? s.slice(0, n) + ' …' : s; };
const errText = es => (es || []).map(e => (e.field ? e.field + ': ' : '') + (e.message || e.code || '')).join('; ');

/** Did a step's answer meet its expectation? Returns '' or what was wrong. */
function judge(step, res) {
  const x = step.expect || {};
  if (!res) return 'did not run';
  const mine = (res.errors || []).some(e => e.code === 'scenario');   // the engine's own error is never the refusal expected of the app
  if (x.okOrDuplicate) return res.ok || (!mine && /duplicate|already|nothing to change/i.test(errText(res.errors))) ? '' : 'refused: ' + errText(res.errors);
  if (x.ok === false) {
    if (res.ok) return 'expected a refusal, it was saved';
    if (mine) return 'expected the app to refuse, but the step itself failed: ' + errText(res.errors);
    if (x.field && !(res.errors || []).some(e => e.field === x.field)) return 'refused, but not on ' + x.field + ': ' + errText(res.errors);
    if (x.message && !new RegExp(x.message, 'i').test(errText(res.errors))) return 'refused, but not saying "' + x.message + '": ' + errText(res.errors);
    return '';
  }
  if (!res.ok) return 'refused: ' + errText(res.errors);
  const bad = Object.entries(x.vars || {}).filter(([k, v]) => {
    const got = res.kept[k];
    return typeof v === 'number' ? !(typeof got === 'number' && Math.abs(got - v) < 0.005) : JSON.stringify(got) !== JSON.stringify(v);
  });
  return bad.map(([k, v]) => k + ' should be ' + JSON.stringify(v) + ', the system says ' + JSON.stringify(res.kept[k])).join('; ');
}

/** run = { name, file, target, where, steps, results (by index), started, ended, command, stoppedAt } */
function write(run) {
  const L = [], problems = [];
  const steps = run.steps, R = run.results;
  L.push('# ' + run.name, '', run.story ? run.story.trim() + '\n' : '');
  L.push('## 1. Preparation', '');
  L.push('- Target: **' + run.target + '**' + (run.where ? ' — ' + Object.entries(run.where).map(([k, v]) => k + ' ' + v).join(', ') : ''));
  L.push('- Run: ' + run.started + ' to ' + run.ended + ' (India time)');
  L.push('- People who acted: ' + [...new Set(steps.map(s => s.as || 'dt'))].map(a => a === 'dt' ? 'the DigiTrans account' : a).join(', '));
  L.push('- Each person was signed in by the scenario runner (logged in the edit log as "Signed in by the scenario runner"); every save went through the same actions as the screens. Sign-ins are left out of the steps below.', '');
  L.push('## 2. Walkthrough', '');
  let firstBad = -1;
  steps.forEach((s, i) => {
    const r = R[i];
    if (!r) return;
    if (r.lost) { L.push('### ' + (i + 1) + '. ' + (s.label || s.id) + ' — done', '', '- Finished by the engine in a call whose answer was lost; it was not run again, so its details are not in this report.', ''); return; }
    const wrong = judge(s, r);
    if (wrong && firstBad < 0) firstBad = i;
    if (wrong) problems.push({ i, s, wrong });
    L.push('### ' + (i + 1) + '. ' + (s.label || s.id) + (wrong ? ' — ✗' : ' — ✓'));
    if (s.note) L.push('', s.note);
    L.push('', '- **Who:** ' + (s.as === 'dt' || !s.as ? 'the DigiTrans account' : s.as));
    L.push('- **Did:** `' + s.do + '` with `' + short(s.with || {}, 300) + '`');
    L.push('- **Answer:** ' + (r.ok ? (String(s.do).charAt(0) === '@' ? 'read' : 'done') : 'refused — ' + errText(r.errors)) + ' (' + r.ms + ' ms)');
    const kept = Object.entries(r.kept || {});
    if (kept.length) L.push('- **Kept:** ' + kept.slice(0, 8).map(([k, v]) => k + ' = `' + short(v, 160) + '`').join(', ') + (kept.length > 8 ? ' and ' + (kept.length - 8) + ' more' : ''));
    if (r.audit && r.audit.length) { const ent = r.audit.map(a => a.table + ' ' + a.action + ' (' + String(a.record || '').slice(0, 8) + ')'); L.push('- **Edit log:** ' + ent.slice(0, 12).join('; ') + (ent.length > 12 ? '; and ' + (ent.length - 12) + ' more entries' : '')); }
    else if (r.txIds && r.txIds.length) L.push('- **Edit log:** none found for ' + r.txIds.length + ' save(s) ✗');
    if (s.working) L.push('- **Worked by hand:** ' + s.working);
    if (s.expect) L.push('- **Expected:** ' + short(s.expect, 300) + (wrong ? ' — **not met: ' + wrong + '**' : ' — met'));
    if (firstBad >= 0 && i > firstBad) L.push('- _Ran after the first problem above; read with care._');
    L.push('');
  });
  L.push('## 3. Verification', '');
  const saves = R.filter(Boolean).reduce((n, r) => n + (r.txIds || []).length, 0);
  const unlogged = R.filter(Boolean).filter(r => (r.txIds || []).length && !(r.audit || []).length);
  L.push('- Saves made: ' + saves + '; every one found in the edit log: ' + (unlogged.length ? '**no** (steps ' + unlogged.map(r => r.i + 1).join(', ') + ')' : 'yes'));
  if (unlogged.length) problems.push({ i: unlogged[0].i, s: steps[unlogged[0].i], wrong: 'a save not found in the edit log' });
  const fin = R[steps.findIndex(s => s.id === 'final-check')];
  if (fin && fin.ok) {
    const k = fin.kept;
    L.push('- Books balance (debits − credits): ₹' + k.booksDiff + (k.booksDiff === 0 ? ' ✓' : ' ✗'));
    L.push('- Stock account − stock value: ₹' + k.stockDiff + (k.stockDiff === 0 ? ' ✓' : ' ✗'));
    L.push('- Nightly integrity check: ' + (k.problems.length ? k.problems.join('; ') + ' ✗' : 'no problems ✓'));
    if (k.booksDiff !== 0 || k.stockDiff !== 0 || k.problems.length) problems.push({ i: fin.i, s: steps[fin.i], wrong: 'the closing checks found differences' });
  } else L.push('- The closing checks did not run' + (run.stoppedAt != null ? ' (the run stopped at step ' + (run.stoppedAt + 1) + ')' : '') + '.');
  L.push('', '## 4. Findings', '');
  if (!problems.length) L.push('None: every step did what was expected.');
  problems.forEach(p => L.push('- Step ' + (p.i + 1) + ' (' + (p.s.label || p.s.id) + '): ' + p.wrong));
  const slow = R.filter(r => r && r.ms > 5000);
  if (slow.length) L.push('- Slow steps (over 5 s): ' + slow.map(r => (r.i + 1) + ' (' + Math.round(r.ms / 100) / 10 + ' s)').join(', '));
  if (run.stoppedAt != null && !problems.length) L.push('- The run stopped at step ' + (run.stoppedAt + 1) + ' before the end.');
  L.push('', '## 5. Run it again', '', '```powershell', run.command, '```', '');
  return { text: L.join('\n'), problems: problems.length + (run.stoppedAt != null && !problems.length ? 1 : 0) };
}
module.exports = { write, judge };
