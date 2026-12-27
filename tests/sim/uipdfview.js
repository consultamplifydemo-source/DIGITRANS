// A PDF in a pop-up is drawn by the page itself (pdf.js): Google shows the app in a sandboxed frame, where Chrome refuses its own PDF viewer
// ("This page has been blocked by Chrome"). viewDoc (party and employee documents) and pvDoc (Retrieve on Verify) share docBox / docDraw.
// Needs the internet for pdf.js, as the page itself does; without it only the fallback is checked.
const { signInAs } = require('./lib.js'), uikit = require('./uikit.js');
(async () => {
  signInAs('digitrans.admin', '246810', '730519');
  const k = await uikit('pdfview', { width: 1366, height: 768 }), p = k.p, expect = k.expect;
  const g = await p.context().browser().newPage();
  await g.setContent('<h1 style="font-size:60px">CANCELLED CHEQUE</h1><p style="page-break-before:always;font-size:60px">Page two</p>');
  const pdf = 'data:application/pdf;base64,' + (await g.pdf()).toString('base64'); await g.close();
  await k.signIn('digitrans.admin', '730519');
  const show = async (dataUrl, mime) => {
    await p.evaluate(([u, m]) => { closeModal(); window.__call = window.__call || call; call = (a, q, f) => a === 'parties.docGet' ? f({ mime: m, name: 'cheque.pdf', label: 'Cancelled cheque', kind: 'cancelled_cheque', dataUrl: u }) : window.__call(a, q, f); viewDoc('x'); }, [dataUrl, mime]);
  };
  const online = await p.evaluate(() => typeof PDFJS_URL === 'string' ? fetch(PDFJS_URL).then(r => r.ok, () => false) : true);
  await show(pdf, 'application/pdf');
  expect('no frame: Chrome blocks its PDF viewer there', !(await p.$('#modal iframe, #modal embed, #modal object')));
  if (online) {
    await p.waitForFunction(() => document.querySelectorAll('#modal .pdfv canvas').length === 2, null, { timeout: 20000 }).catch(() => {});
    const ink = await p.$$eval('#modal .pdfv canvas', a => a.map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 100 && d[i + 3] > 200) n++; return n; }));
    expect('both pages are drawn, with their text', ink.length === 2 && ink.every(n => n > 200), ink);
    expect('the wait line is gone', !(await p.$('#modal .pdfv .spin')));
    const w = await p.$eval('#modal .pdfv canvas', c => c.getBoundingClientRect().width); await p.click('#modal .pdfv canvas'); 
    expect('a tap enlarges the page', await p.$eval('#modal .pdfv canvas', c => c.getBoundingClientRect().width) > w * 1.8, w);
    await p.click('#modal .pdfv canvas'); await k.shot('1');
    await p.setViewportSize({ width: 390, height: 844 }); expect('fits the phone', await k.fits()); await p.setViewportSize({ width: 1366, height: 768 });
  } else console.log('SKIPPED the drawing: no internet for pdf.js');
  expect('the file can still be downloaded', await p.isVisible('#modal a[download="cheque.pdf"]'));
  const [w2] = await Promise.all([p.waitForEvent('popup', { timeout: 5000 }).catch(() => null), p.click('#modal button:has-text("Open")', { timeout: 3000 }).catch(() => {})]);
  expect('Open shows it in its own tab', !!w2); if (w2) await w2.close();
  await show('data:application/pdf;base64,' + Buffer.from('not a pdf').toString('base64'), 'application/pdf'); await k.wait(online ? 2500 : 4000);
  expect('a file that cannot be drawn says so, with Open', (await p.innerText('#modal .pdfv').catch(() => '')).includes('The file could not be read') && await p.isVisible('#modal button:has-text("Open")'));
  if (online) {
    await p.evaluate(() => { const g = pdfjsLib.getDocument; window.__get = g; Object.defineProperty(window, 'pdfjsLib', { configurable: true, writable: true, value: Object.assign({}, pdfjsLib, { GlobalWorkerOptions: pdfjsLib.GlobalWorkerOptions, getDocument: o => { const t = g(o); return { destroy: () => t.destroy(), promise: t.promise.then(d => ({ numPages: d.numPages, getPage: n => n === 2 ? Promise.reject(new Error('damaged')) : d.getPage(n) })) }; } }) }); });
    await show(pdf, 'application/pdf'); await k.wait(2000);
    expect('a damaged second page is said, not left out quietly', (await p.$$('#modal .pdfv canvas')).length === 1 && (await p.innerText('#modal .pdfv')).includes('The file could not be read'));
  }
  await p.evaluate(() => { closeModal(); });
  const img = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 40; return c.toDataURL('image/jpeg'); });
  await show(img, 'image/jpeg'); expect('an image shows as before', await p.isVisible('#modal img') && !(await p.$('#modal .pdfv')));
  await k.done();
})();
