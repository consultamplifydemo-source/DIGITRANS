// Drop 25.1: Home always shows departments. Before a test taps a task's tile by its caption, this opens the department that holds
// it when that tile is not on the screen (Home shows the department's tile instead). A tile or side-menu entry already shown is left
// alone, so a test that taps a department tile itself (Stores, Masters) works as before.
//   await toTile(p, 'Freight paid'); await p.click('.tile:has(span:text-is("Freight paid"))');
// Messages stay until tapped (Drop 17.8) and the department page puts its tiles at the top, under them: they are tapped away first.
// `exact` true matches the caption whole (text-is), false as Playwright's has-text (contains, any case).
module.exports = async function toTile(p, name, exact) {
  const moved = await p.evaluate(([n, ex]) => {
    const tz = document.getElementById('toasts'); if (tz) tz.innerHTML = '';
    const same = s => ex ? s.trim() === n : s.toLowerCase().indexOf(n.toLowerCase()) >= 0;
    const shown = [...document.querySelectorAll('#app .tile, #side .sl')].some(b => b.offsetParent && (ex ? [...b.querySelectorAll('span')].some(s => same(s.textContent)) : same(b.textContent)));
    if (shown || !window.S || !S.me) return false;
    const t = (S.me.tiles || []).filter(x => same(I(x.a).caption))[0];
    if (!t || !t.g || t.g === 'top') return false;
    go('group', false, t.g); return true;
  }, [name, exact !== false]);
  if (moved) await p.waitForTimeout(500);
  return moved;
};
