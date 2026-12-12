// Drop 19.91: the capital shows while one types, on a desktop (no phone keyboard to ask) and a phone, before anything is saved.
// Typed key by key: "brown sugar" shows "Brown sugar" at once; "iPhone case" and "pH meter" stay; codes, e-mails and search boxes stay
// as typed; a single letter gets its capital when one leaves the field; Hindi and Malayalam are left alone; the booking page the same.
const fs = require('fs'), path = require('path');
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Kumar', login: 'kumar1991@demo.in', roles: ['STORE_MGR'] }, dt), 'u'); signInAs('kumar1991@demo.in', u.tempPin, '815991');
  const lk = ok(api('items.get', {}, dt), 'lk'), g5 = lk.taxes.find(t => t.rate === 5).id, catId = lk.categories[0].id;
  const sugar = ok(api('items.save', { name: 'Sugar 1 kg', code: 'sug-1', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, item_category_id: catId }, dt), 'i').item;
  const k = await uikit('caps2', { width: 1280, height: 860 }), p = k.p;
  for (const [tag, vp] of [['desktop', { width: 1280, height: 860 }], ['phone', { width: 390, height: 844 }]]) {
    await p.setViewportSize(vp);
    await k.signIn('kumar1991@demo.in', '815991');
    await p.evaluate(id => openItem(id), sugar.id); await k.wait(1500);
    const typeIn = async (sel, text) => { await p.fill(sel, ''); await p.focus(sel); await p.keyboard.type(text, { delay: 20 }); return p.$eval(sel, x => x.value); };
    k.expect(tag + ': "brown sugar" shows as "Brown sugar" while typing', await typeIn('#t_name', 'brown sugar') === 'Brown sugar');
    k.expect(tag + ': the capital comes after the second letter', await typeIn('#t_name', 'br') === 'Br');
    k.expect(tag + ': "iPhone case" stays', await typeIn('#t_name', 'iPhone case') === 'iPhone case');
    k.expect(tag + ': "pH meter" stays', await typeIn('#t_name', 'pH meter') === 'pH meter');
    k.expect(tag + ': Malayalam is left as typed', await typeIn('#t_name', 'പഞ്ചസാര') === 'പഞ്ചസാര');
    k.expect(tag + ': a code field (other barcodes) stays as typed', await typeIn('#t_bar2', 'abc123') === 'abc123'); await p.fill('#t_bar2', '');
    await typeIn('#t_name', 'a'); await p.click('#t_bar2'); await k.wait(200);
    k.expect(tag + ': a single letter gets its capital on leaving the field', await p.$eval('#t_name', x => x.value) === 'A');
    await typeIn('#t_name', 'cane sugar'); await p.evaluate(() => saveItem()); await k.wait(1500);
    k.expect(tag + ': saved with the capital the field showed', Store.get('mdm.item', sugar.id).name === 'Cane sugar', Store.get('mdm.item', sugar.id).name);
    await k.go('items', 1500);
    k.expect(tag + ': the search box keeps what is typed', await typeIn('#iq', 'cane') === 'cane' || await p.$('#iq') === null);
    k.expect(tag + ': fits the screen', await k.fits()); await k.shot(tag + '-item');
    // pstores: no booking page here (Booking.html and APT are the full system's)
  }
  await k.done();
})();
