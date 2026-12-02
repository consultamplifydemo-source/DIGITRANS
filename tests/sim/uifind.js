// Drop 19.92: Find answers as one types. 230 parties (the server sends 200): opening Parties asks the server once; typing filters what
// was loaded with no further call, any word in any order (city and name), digits of a phone however typed; the best matches are offered
// under the box and a tap fills one in; a party beyond the 200 loaded is still found (the server is asked only then); a filter chip reloads.
// Items and Orders the same.
const { signInAs, party } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Ravi Admin', login: 'ravi1992@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'u'); const sup = signInAs('ravi1992@demo.in', u.tempPin, '815992');
  const city = ['Kochi', 'Thrissur', 'Kollam', 'Kannur', 'Kozhikode'];
  const pad = n => String(n).padStart(3, '0');
  for (let i = 0; i < 230; i++) {
    const nm = (i === 229 ? 'Zephyr Marine Traders' : 'Trader ' + pad(i));
    const pt = party({ name: nm, phone: '98470' + pad(i) + '11', customer: true, vendor: false });
    pt.address = Object.assign({}, pt.address, { city: city[i % 5] });
    ok(api('parties.save', Object.assign(pt, { ignoreDuplicates: true }), sup), 'p' + i);
  }
  const lk = ok(api('items.get', {}, dt), 'lk'), g18 = lk.taxes.find(t => t.rate === 18).id;
  ['Steel rack', 'Steel shelf', 'Wooden rack', 'Copper wire'].forEach(n => ok(api('items.save', { name: n, base_uom: 'NOS', hsn_sac: '7326', tax_code_id: g18, rate: 100, item_category_id: lk.categories[0].id }, dt), n));

  const calls = []; const realApi = global.api; global.api = function (a, p, t) { calls.push(a + (p && p.q ? ':' + p.q : '')); return realApi(a, p, t); };
  const k = await uikit('find'), p = k.p;
  await k.signIn('ravi1992@demo.in', '815992');
  calls.length = 0; await k.go('parties', 2000);
  k.expect('opening Parties asks the server once', calls.filter(c => c.startsWith('parties.list')).length === 1, calls);
  const n0 = calls.length;
  await p.focus('#pq'); await p.keyboard.type('kollam 01', { delay: 30 }); await k.wait(300);
  k.expect('typing asks the server nothing more', calls.length === n0, calls.slice(n0));
  let names = await p.$$eval('#plist .item b', xs => xs.map(x => x.textContent));
  k.expect('city and number in any order: only Kollam parties, with 01 in the name or phone', names.length > 0 && names.every(n => Number(n.slice(-3)) % 5 === 2), names);
  await p.fill('#pq', ''); await p.focus('#pq'); await p.keyboard.type('98470 012', { delay: 30 }); await k.wait(300);
  names = await p.$$eval('#plist .item b', xs => xs.map(x => x.textContent));
  k.expect('a phone typed with a space still finds the party', names.includes('Trader 012'), names);
  await p.fill('#pq', ''); await p.focus('#pq'); await p.keyboard.type('trader 00', { delay: 30 }); await k.wait(300);
  const sg = await p.$$eval('#pq_sg button', xs => xs.map(x => x.getAttribute('data-v')));
  k.expect('the best matches are offered under the box', sg.length >= 3 && sg.every(s => /Trader 00/.test(s)), sg);
  await p.click('#pq_sg button'); await k.wait(300);
  k.expect('a tap fills it in and the list follows', (await p.$eval('#pq', x => x.value)) === sg[0] && (await p.$$eval('#plist .item b', xs => xs.map(x => x.textContent))).includes(sg[0]));
  k.expect('fits a phone', await k.fits()); await k.shot('1-parties');
  await p.fill('#pq', ''); await p.focus('#pq'); const n1 = calls.length; await p.keyboard.type('zephyr', { delay: 30 }); await k.wait(1200);
  names = await p.$$eval('#plist .item b', xs => xs.map(x => x.textContent));
  k.expect('a party beyond the 200 loaded is found: only then the server is asked', names.includes('Zephyr Marine Traders') && calls.slice(n1).some(c => c.startsWith('parties.list:')), [names, calls.slice(n1)]);

  calls.length = 0; await k.go('items', 2500);
  const n2 = calls.length; await p.focus('#iq'); await p.keyboard.type('rack', { delay: 30 }); await k.wait(300);
  names = await p.$$eval('#ilist .item b', xs => xs.map(x => x.textContent).filter(t => !/^₹/.test(t)));
  k.expect('Items: "rack" at once, no server call', calls.length === n2 && names.length === 2 && names.every(n => /rack/i.test(n)), [names, calls]);
  await p.fill('#iq', ''); await p.focus('#iq'); await p.keyboard.type('rack steel', { delay: 30 }); await k.wait(300);
  names = await p.$$eval('#ilist .item b', xs => xs.map(x => x.textContent).filter(t => !/^₹/.test(t)));
  k.expect('Items: words in any order', names.length === 1 && names[0] === 'Steel rack', names);
  global.api = realApi;
  await k.done();
})();
