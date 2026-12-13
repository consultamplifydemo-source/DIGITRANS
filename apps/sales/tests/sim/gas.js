// Minimal in-memory mock of the Apps Script services DigiTrans uses.
const crypto = require('crypto');
let idn = 0; const nid = () => 'id' + (++idn);
const files = {};       // id -> {name, mime, parent, ss}
const folders = {};     // id -> {name, parent}
const props = {};
const calls = { setValues: 0, opens: 0 };

class Range {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() { const out = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) { const v = (this.sh.data[this.r - 1 + i] || [])[this.c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; }
  getValue() { return this.getValues()[0][0]; }
  setValues(v) { calls.setValues++; if (global.__ev) global.__ev.push('write'); if (v.length !== this.nr || v[0].length !== this.nc) throw new Error(`setValues size ${v.length}x${v[0].length} vs ${this.nr}x${this.nc}`); /* like Sheets: a value outside a column's drop-down list is refused */ if (this.sh.dv) for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) { const l = this.sh.dv[this.c + j], x = v[i][j]; if (l && this.r + i > 1 && x !== '' && x !== null && x !== undefined && l.indexOf(String(x)) < 0) throw new Error(`Exception: The data you entered in cell ${String.fromCharCode(64 + this.c + j)}${this.r + i} violates the data validation rules set on this cell. Please enter one of the following values: ${l.join(', ')}.`); } for (let i = 0; i < this.nr; i++) { this.sh.data[this.r - 1 + i] = this.sh.data[this.r - 1 + i] || []; for (let j = 0; j < this.nc; j++) { let x = v[i][j]; /* like Sheets: number-looking text becomes a number unless the column is plain text */ if (typeof x === 'string' && this.r + i > 1 && this.sh.fmt[this.c + j] !== '@' && /^-?\d+(\.\d+)?$/.test(x)) x = Number(x); this.sh.data[this.r - 1 + i][this.c - 1 + j] = x; } } if (this.c - 1 + this.nc > this.sh.maxC) throw new Error('write beyond columns ' + this.sh.name); return this; }
  clearContent() { for (let i = 0; i < this.nr; i++) { const row = this.sh.data[this.r - 1 + i]; if (row) for (let j = 0; j < this.nc; j++) row[this.c - 1 + j] = ""; } return this; }
  setFontWeight() { return this; } setBackground() { return this; } setFontColor() { return this; } setNumberFormat(f) { for (let j = 0; j < this.nc; j++) this.sh.fmt[this.c + j] = f; return this; } setDataValidation(dv) { this.sh.dv = this.sh.dv || {}; for (let j = 0; j < this.nc; j++) this.sh.dv[this.c + j] = dv && dv.list ? dv.list.slice() : null; return this; }
  clearDataValidations() { this.sh.dv = this.sh.dv || {}; for (let j = 0; j < this.nc; j++) delete this.sh.dv[this.c + j]; return this; }
  getDataValidations() { const out = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) { const l = (this.sh.dv || {})[this.c + j]; row.push(l ? { getCriteriaValues: () => [l.slice(), true] } : null); } out.push(row); } return out; }
  getDataValidation() { const l = (this.sh.dv || {})[this.c]; return l ? { getCriteriaValues: () => [l.slice(), true] } : null; }
}
class Sheet {
  constructor(name) { this.name = name; this.data = []; this.maxC = 26; this.maxR = 1000; this.fmt = {}; this.prot = 0; }
  getName() { return this.name; } setName(n) { this.name = n; }
  getRange(r, c, nr = 1, nc = 1) { if (typeof r === 'string') { const m = /^(\d+):(\d+)$/.exec(r); if (!m) throw new Error('A1 range not supported ' + r); return this.getRange(+m[1], 1, +m[2] - +m[1] + 1, this.maxC); } if (r + nr - 1 > this.maxR || c + nc - 1 > this.maxC) throw new Error('Range out of bounds ' + this.name + ' rows ' + (r+nr-1) + '/' + this.maxR); return new Range(this, r, c, nr, nc); }
  insertRowsAfter(a, n) { this.maxR += n; }
  getLastRow() { let l = 0; this.data.forEach((row, i) => { if (row && row.some(v => v !== '' && v !== undefined && v !== null)) l = i + 1; }); return l; }
  getLastColumn() { let l = 0; this.data.forEach(row => row && row.forEach((v, j) => { if (v !== '' && v !== undefined) l = Math.max(l, j + 1); })); return l; }
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
  getMaxColumns() { return this.maxC; } getMaxRows() { return this.maxR; }
  insertColumnsAfter(a, n) { this.maxC += n; } deleteColumns(a, n) { this.maxC -= n; }
  setFrozenRows() {} clear() { this.data = []; this.fmt = {}; }
  protect() { this.prot++; return { setDescription() { return this; }, setWarningOnly() { return this; } }; }
  getProtections() { return new Array(this.prot).fill({}); }
}
class SS {
  constructor(name) { this.id = nid(); this.name = name; this.sheets = [new Sheet('Sheet1')]; }
  getId() { return this.id; } getName() { return this.name; }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; }
  getSheets() { return this.sheets; } deleteSheet(s) { this.sheets = this.sheets.filter(x => x !== s); }
  setSpreadsheetTimeZone() {}
}
function iter(arr) { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; }
function folderObj(id) {
  return {
    getId: () => id,
    getFoldersByName: n => iter(Object.keys(folders).filter(k => folders[k].parent === id && folders[k].name === n && !folders[k].trashed).map(folderObj)),
    getFilesByName: n => iter(Object.keys(files).filter(k => files[k].parent === id && files[k].name === n).map(fileObj)),
    createFolder: n => { const k = nid(); folders[k] = { name: n, parent: id }; return folderObj(k); },
    createFile: blob => { const k = nid(); files[k] = { name: blob.getName(), mime: blob.getContentType(), parent: id, bytes: blob.getBytes() }; return fileObj(k); },
    getFiles: () => iter(Object.keys(files).filter(k => files[k].parent === id && !files[k].trashed).map(fileObj)),
    getFolders: () => iter(Object.keys(folders).filter(k => folders[k].parent === id && !folders[k].trashed).map(folderObj)),
    getParents: () => iter(folders[id].parent ? [folderObj(folders[id].parent)] : []), getName: () => folders[id].name, setTrashed: t => { folders[id].trashed = t; }, isTrashed: () => !!folders[id].trashed,
  };
}
function fileObj(id) { if (!files[id]) throw new Error('No item with the given ID could be found'); return { getId: () => id, getMimeType: () => files[id].mime, isTrashed: () => !!files[id].trashed, setTrashed: t => { files[id].trashed = t; }, setName: n => { files[id].name = n; }, setSharing: (a, m) => { files[id].sharing = a + '/' + m; }, get _sharing() { return files[id].sharing || null; }, setDescription: d => { files[id].desc = d; }, getDescription: () => files[id].desc || null, getParents: () => iter(files[id].parent ? [folderObj(files[id].parent)] : []), moveTo: f => { files[id].parent = f.getId(); },
  getBlob: () => ({ getBytes: () => files[id].bytes, getContentType: () => files[id].mime, getName: () => files[id].name }),
  getName: () => files[id].name, getDateCreated: () => files[id].created || new Date(0),
  makeCopy: (name, folder) => { const k = nid(), src = files[id]; let ss = null;
    if (src.ss) { ss = new SS(name); ss.id = k; ss.sheets = src.ss.sheets.map(sh => { const c = new Sheet(sh.name); c.data = sh.data.map(r => r.slice()); c.maxC = sh.maxC; c.maxR = sh.maxR; c.fmt = Object.assign({}, sh.fmt); c.dv = Object.assign({}, sh.dv); c.prot = sh.prot; return c; }); }
    files[k] = { name, mime: src.mime, parent: folder ? folder.getId() : src.parent, ss, bytes: src.bytes, created: new Date() }; return fileObj(k); } }; }
folders.root = { name: 'My Drive', parent: null };
global.DriveApp = { getRootFolder: () => folderObj('root'), getFileById: fileObj, getFolderById: folderObj, Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK', PRIVATE: 'PRIVATE' }, Permission: { VIEW: 'VIEW', EDIT: 'EDIT' } };
// Drop 17.3: Drive's conversion to a Google Doc (OCR). The simulator's "text" of a file is its bytes read as UTF-8; global.__OCR_FAIL makes it throw.
global.Drive = { Files: { create: (res, blob, opt) => { if (global.__OCR_FAIL) throw new Error('Conversion failed'); const k = nid(); global.__OCR_CALLS = (global.__OCR_CALLS || 0) + 1;
  files[k] = { name: res.name, mime: res.mimeType, parent: 'root', bytes: blob.getBytes(), text: Buffer.from((blob.getBytes() || []).map(b => b & 255)).toString('utf8') }; return { id: k }; } } };
global.DocumentApp = { openById: id => { if (!files[id] || files[id].text == null) throw new Error('Not a document'); return { getBody: () => ({ getText: () => files[id].text }) }; } };
global.MimeType = { GOOGLE_SHEETS: 'sheet' };
global.SpreadsheetApp = {
  create: n => { const s = new SS(n); files[s.id] = { name: n, mime: 'sheet', parent: 'root', ss: s }; return s; },
  openById: id => { calls.opens++; return files[id].ss; },
  ProtectionType: { SHEET: 'SHEET' },
  flush: () => { if (global.__ev) global.__ev.push('flush'); },   // Apps Script holds writes until a flush or the run ends
  newDataValidation: () => { let list = null; const b = { requireValueInList: l => { list = l; return b; }, setAllowInvalid: () => b, build: () => ({ list }) }; return b; }
};
global.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] || null, getProperties: () => Object.assign({}, props), setProperty: (k, v) => { props[k] = v; } }) };
global.Utilities = {
  getUuid: () => crypto.randomUUID(),
  DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
  computeDigest: (alg, v) => [...crypto.createHash('sha256').update(Array.isArray(v) ? Buffer.from(v.map(b => b & 255)) : Buffer.from(v, 'utf8')).digest()].map(b => b > 127 ? b - 256 : b),
  newBlob: (s, type, name) => ({ getBytes: () => Array.isArray(s) ? s : [...Buffer.from(s)].map(b => b > 127 ? b - 256 : b), getContentType: () => type, getName: () => name }),
  base64Encode: b => Buffer.from(b.map(x => x & 255)).toString('base64')
};
const trig = [];
global.ScriptApp = { getScriptId: () => global.__SCRIPT || '', getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/TEST/exec' }), getProjectTriggers: () => trig, newTrigger: h => { const t = { getHandlerFunction: () => h }; const b = { timeBased: () => b, everyMinutes: () => b, everyHours: () => b, atHour: () => b, everyDays: () => b, inTimezone: () => b, create: () => { trig.push(t); return t; } }; return b; } };
global.Logger = { log: m => console.log(m) };
module.exports = { files, folders, props, calls, SS, Sheet, folderObj };
const cache = {};
global.CacheService = { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { if (String(v).length > 100000) throw new Error('cache value too big'); cache[k] = v; }, putAll: m => { for (const k in m) { if (String(m[k]).length > 100000) throw new Error('cache value too big ' + k); cache[k] = m[k]; } }, getAll: ks => { const o = {}; ks.forEach(k => { if (k in cache) o[k] = cache[k]; }); return o; }, remove: k => { delete cache[k]; }, removeAll: ks => { ks.forEach(k => { delete cache[k]; }); } }) };
global.LockService = { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => { if (global.__ev) global.__ev.push('release'); } }) };
const sb = b => b.map(x => x > 127 ? x - 256 : x);
Object.assign(global.Utilities, {
  base64EncodeWebSafe: b => Buffer.from(b.map(x => x & 255)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
  base64Decode: s => sb([...Buffer.from(s, 'base64')]),
  ungzip: blob => global.Utilities.newBlob(sb([...require('zlib').gunzipSync(Buffer.from(blob.getBytes().map(x => x & 255)))]), 'application/octet-stream'),
  sleep: () => {}, MacAlgorithm: { HMAC_SHA_1: 'sha1' },
  computeHmacSignature: (alg, msg, key) => sb([...crypto.createHmac('sha1', Buffer.from(key.map(x => x & 255))).update(Buffer.from(msg.map(x => x & 255))).digest()]),
  computeHmacSha256Signature: (v, k) => sb([...crypto.createHmac('sha256', k).update(v).digest()]),
});
const _nb = global.Utilities.newBlob;
// blobs can be renamed and converted (HTML → PDF keeps the bytes, as a stand-in: the tests check the file is made and served)
const _wrapBlob = b => { let nm = b.getName(); b.getName = () => nm; b.setName = n => { nm = n; return b; }; b.getAs = t => _wrapBlob({ getBytes: b.getBytes, getContentType: () => t, getName: () => nm, getDataAsString: b.getDataAsString }); b.copyBlob = () => b; return b; };
global.Utilities.newBlob = (s, type, name) => _wrapBlob(Array.isArray(s) ? { getDataAsString: () => Buffer.from(s.map(x => x & 255)).toString('utf8'), getBytes: () => s, getContentType: () => type, getName: () => name } : Object.assign(_nb(s, type, name), { getDataAsString: () => String(s) }));
global.HtmlService = {};
module.exports.cache = cache;
// Utilities.formatDate (IST only; yyyy MM dd HH mm ss tokens)
global.Utilities.formatDate = (d, tz, f) => {
  const t = new Date(new Date(d).getTime() + 330 * 60000), p = n => String(n).padStart(2, '0');
  return f.replace('yyyy', t.getUTCFullYear()).replace('MM', p(t.getUTCMonth() + 1)).replace('dd', p(t.getUTCDate())).replace('HH', p(t.getUTCHours())).replace('mm', p(t.getUTCMinutes())).replace('ss', p(t.getUTCSeconds()));
};
