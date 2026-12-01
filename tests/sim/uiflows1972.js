// Drop 19.72: the flowcharts added for every area, drawn on a phone: every one drawn, no two boxes on each other, no page error.
const { signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const NEW = ['setup', 'r2r', 'lead2order', 'service', 'make', 'control', 'mywork', 'develop', 'industry1', 'industry2', 'overview'];
(async () => {
  signInAs('digitrans.admin', '246810', '730519');
  const k = await uikit('1972');
  await k.signIn('digitrans.admin', '730519'); await k.p.evaluate(() => helpOpen()); await k.wait(1500);
  for (const f of NEW) {
    await k.p.evaluate(x => helpGo('flow', { flow: x }), f); await k.wait(400);
    const r = await k.p.evaluate(() => {
      const svg = [...document.querySelectorAll('svg')].sort((a, b) => b.getBBox().width - a.getBBox().width)[0]; if (!svg) return { n: 0 };
      const g = [...svg.querySelectorAll('rect, polygon')].map(e => e.getBBox()).filter(b => b.width > 40 && b.height > 20);
      let over = 0; for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const a = g[i], b = g[j]; if (a.x < b.x + b.width - 2 && b.x < a.x + a.width - 2 && a.y < b.y + b.height - 2 && b.y < a.y + a.height - 2) over++; }
      return { n: g.length, over };
    });
    k.expect(f + ': drawn, no boxes on each other', r.n > 3 && r.over === 0, r);
  }
  await k.shot('r2r');
  done(); await k.done();
})();
