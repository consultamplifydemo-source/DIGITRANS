// Drop 23.10: the browser tab's name and icon per installation. doGet names the tab from setting brand.tab_title (else the company's
// trade name) and, when an icon was uploaded (setting brand.tab_icon = a Drive file shared by link), points the tab's icon at it.
// company.tab {title} / {dataUrl} / {removeIcon} saves them (right mdm.company.edit, as the logo); the answer is kept in the cache
// and dropped on every save, so the next page opened shows the change.
const { check, signInAs, done } = require('./lib.js');
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0];
const name = co.trade_name || co.legal_name;

// a stand-in for HtmlService that records what doGet set
let page = null, badIcon = false;
HtmlService.XFrameOptionsMode = { DEFAULT: 'DEFAULT' };
HtmlService.createHtmlOutputFromFile = f => {
  page = { file: f, title: null, icon: null };
  const o = { setTitle: t => { page.title = t; return o; }, setFaviconUrl: u => { if (badIcon || !/\.(png|ico|jpe?g|gif)$/i.test(u)) throw new Error('The favicon icon image type is not supported.'); page.icon = u; return o; }, addMetaTag: () => o, setXFrameOptionsMode: () => o };
  return o;
};
const open = () => { doGet({ parameter: {} }); return page; };

let p = open();
check('with nothing set, the tab is named after the company', p.file === 'Index' && p.title === name, p);
check('… and the icon is left to Google', p.icon === null, p.icon);

const got = api('company.get', {}, dt);
check('the Company page gets the tab name as set (blank) and the name it falls back to', got.ok && got.data.tab && got.data.tab.title === '' && got.data.tab.fallback === name && !got.data.tab.icon, got.data && got.data.tab);

let r = api('company.tab', { title: '  ABTEC   Purchase ' }, dt);
check('the tab name is saved', r.ok && r.data.tab.title === 'ABTEC Purchase', r);
check('… the next page opened shows it at once', open().title === 'ABTEC Purchase');
check('… kept in the setting brand.tab_title', dtTabSetting_(co.id, 'brand.tab_title') === 'ABTEC Purchase');

r = api('company.tab', { title: 'x'.repeat(41) }, dt);
check('a name over 40 characters is refused on its field', !r.ok && JSON.stringify(r).includes('tab_title'), r);

r = api('company.tab', { title: '' }, dt);
check('a blank name goes back to the company name', r.ok && open().title === name, r);

// the icon: a small PNG made in the browser
const png = 'data:image/png;base64,' + Utilities.base64Encode([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
r = api('company.tab', { dataUrl: png }, dt);
const id1 = dtTabSetting_(co.id, 'brand.tab_icon');
check('the icon is saved as a file', r.ok && id1 && DriveApp.getFileById(id1).getMimeType() === 'image/png', r);
check('… shared so anyone with the link can see it (the browser fetches it without a sign-in)', DriveApp.getFileById(id1)._sharing === 'ANYONE_WITH_LINK/VIEW', DriveApp.getFileById(id1)._sharing);
p = open();
check('… and the tab points at it', p.icon && p.icon.indexOf(id1) > 0 && /^https:\/\//.test(p.icon), p.icon);
badIcon = true; p = open();
check('when Google refuses the icon the page still opens, with its name', !!p.title && !p.icon, p);
badIcon = false;
check('… the Company page shows it', api('company.get', {}, dt).data.tab.icon.indexOf(id1) > 0);

r = api('company.tab', { dataUrl: 'data:image/gif;base64,R0lGOD' }, dt);
check('a picture that is not PNG or JPG is refused', !r.ok && JSON.stringify(r).includes('tab_icon'), r);
r = api('company.tab', { dataUrl: 'data:image/png;base64,' + Utilities.base64Encode(new Array(60 * 1024).fill(7)) }, dt);
check('an icon over 50 KB is refused', !r.ok && JSON.stringify(r).includes('tab_icon'), r);

r = api('company.tab', { dataUrl: png }, dt);
const id2 = dtTabSetting_(co.id, 'brand.tab_icon');
check('a new icon replaces the old, which goes to the bin', r.ok && id2 !== id1 && DriveApp.getFileById(id1).isTrashed() && open().icon.indexOf(id2) > 0);

r = api('company.tab', { removeIcon: true }, dt);
check('removing the icon gives the tab back to Google', r.ok && open().icon === null && DriveApp.getFileById(id2).isTrashed() && !dtTabSetting_(co.id, 'brand.tab_icon'), r);

// a page opened when the sheets cannot be read still opens
const all = Store.all; Store.all = () => { throw new Error('quota'); };
Cache_.drop('tab:b2');
p = open();
Store.all = all;
check('when the company cannot be read the page still opens, named DigiTrans Sales', p.file === 'Index' && p.title === 'DigiTrans Sales', p);   // Sales app: the fallback is the product's name, DT.PRODUCT_NAME (the full system: DigiTrans)

const tabRows = Store.find('cfg.settings', x => x.company_id === co.id && /^brand\.tab_/.test(x.key)).map(x => x.id);
check('the edit log has every change', Store.all('wf.audit_log').filter(a => tabRows.indexOf(a.record_id) >= 0).length === 5, tabRows.length);
done();
