#!/usr/bin/env node
/**
 * capscut.js: trims an app's Caps.gs lists to the free-text columns its dictionary holds.
 *
 *   node tools/apps/capscut.js <app dir> [--dry]
 *
 * CAPS_NAMES_ (capitalised) and the lists of CAPS_KEEP_ (kept as typed, by reason) lose the column names no free-text column of
 * <app>/tests/sim/dictionary.json carries; CAPS_TABLE_ loses the 'schema.table.column' entries the dictionary does not have.
 * A free-text column is text or varchar with no choices, no reference and not sealed (as tests/sim/caps.js reads it). Each name
 * is cut with the comma after it, so what stays keeps its layout and comments.
 */
'use strict';
const fs = require('fs'), path = require('path');
let acorn; try { acorn = require('acorn'); } catch (e) { acorn = require(path.join(__dirname, '..', '..', 'node_modules', 'acorn')); }
const dir = path.resolve(process.argv[2] || '.'), dry = process.argv.includes('--dry'), file = path.join(dir, 'src', 'Caps.gs');
const d = JSON.parse(fs.readFileSync(path.join(dir, 'tests', 'sim', 'dictionary.json'), 'utf8')), H = d.dd_column[0], ix = k => H.indexOf(k);
const rows = d.dd_column.slice(1);
const free = new Set(rows.filter(r => /^(text|varchar)/.test(r[ix('type')]) && !r[ix('choices')] && !r[ix('ref')] && !r[ix('sensitive')]).map(r => r[ix('column')]));
const cols = new Set(rows.map(r => r[0] + '.' + r[1] + '.' + r[ix('column')]));
const text = fs.readFileSync(file, 'utf8'), ast = acorn.parse(text, { ecmaVersion: 'latest' }), cuts = [];
const top = n => { for (const s of ast.body) if (s.type === 'VariableDeclaration') for (const x of s.declarations) if (x.id.name === n) return x.init; };
// cut element i of a list with the comma and spaces after it (the last one: with the comma before it); comments stay
function cutList(list, gone) {
  list.forEach((el, i) => { if (!gone(el)) return;
    if (i + 1 < list.length) { let e = text.indexOf(',', el.end) + 1; while (text[e] === ' ') e++; cuts.push([el.start, e]); }
    else cuts.push([i ? list[i - 1].end : el.start, el.end]); });
}
const counts = {};
const names = top('CAPS_NAMES_').elements; cutList(names, e => !free.has(e.value)); counts.CAPS_NAMES_ = [names.length, names.filter(e => free.has(e.value)).length];
top('CAPS_KEEP_').properties.forEach(p => { const el = p.value.elements; cutList(el, e => !free.has(e.value)); counts['CAPS_KEEP_.' + (p.key.name || p.key.value)] = [el.length, el.filter(e => free.has(e.value)).length]; });
const tp = top('CAPS_TABLE_').properties; cutList(tp, p => !cols.has(p.key.value || p.key.name)); counts.CAPS_TABLE_ = [tp.length, tp.filter(p => cols.has(p.key.value || p.key.name)).length];
cuts.sort((a, b) => a[0] - b[0]); const merged = [];
cuts.forEach(c => { const m = merged[merged.length - 1]; if (m && c[0] <= m[1]) m[1] = Math.max(m[1], c[1]); else merged.push(c.slice()); });
let out = '', at = 0; merged.forEach(c => { out += text.slice(at, c[0]); at = c[1]; }); out += text.slice(at);
out = out.replace(/[ \t]+(?=\r?\n)/g, '').replace(/(\r?\n)(?:\r?\n)+(?=[ \t]*(\/\/|\]|'))/g, '$1');   // lines left empty by the cuts
if (!dry) fs.writeFileSync(file, out);
console.log(Object.keys(counts).map(k => k + ' ' + counts[k][0] + ' -> ' + counts[k][1]).join('; ') + '; ' + text.length + ' -> ' + out.length + ' chars' + (dry ? ' (dry run)' : ''));
