"""Draw up an app's extract.json and EXTRACT.md from its table list.

Run in apps/<code>/tools/dictionary:   python <repo>/tools/apps/draw_extract.py [source/dd-3.04.json]

Reads source/app.json (code, name, modules, and optionally exclude: tables never taken, even when the purchase schema
would add them, and keep_columns {table: [columns]}: columns kept though their module is not), source/tables.txt (one schema.table a line; a line `schema.*` takes the
whole schema) and the full dictionary. A table's columns are kept except where a column points to a table that is not
kept, or belongs to a module that is not kept. Standard columns are always kept. Writes source/extract.json and
../../EXTRACT.md. Names are never changed.
"""
import json, os, sys, glob

here = os.getcwd()
src = sys.argv[1] if len(sys.argv) > 1 else sorted(glob.glob(os.path.join(here, 'source', 'dd-*.json')))[-1]
full = json.load(open(src, encoding='utf-8'))
app = json.load(open(os.path.join(here, 'source', 'app.json'), encoding='utf-8'))
MODS = set(app['modules'])
STD = ['id', 'company_id', 'branch_id', 'version', 'created_by', 'created_at', 'updated_by', 'updated_at', 'deleted_at', 'tx_id']


def rows(tab):
    h, *r = full[tab]
    return [dict(zip(h, x)) for x in r]


tabs = {r['schema'] + '.' + r['table']: r for r in rows('dd_table')}
cols = {}
for c in rows('dd_column'):
    cols.setdefault(c['schema'] + '.' + c['table'], []).append(c)

want = []
for line in open(os.path.join(here, 'source', 'tables.txt'), encoding='utf-8'):
    line = line.split('#')[0].strip()
    if line:
        want.append(line)
keep = []
for w in want:
    if w.endswith('.*'):
        keep += [t for t in tabs if t.startswith(w[:-1])]
    else:
        keep.append(w)
# the whole purchase schema, but not the tables of modules left out
for t, r in tabs.items():
    if t.startswith('purchase.') and r['module'] in MODS:
        keep.append(t)
keep = [t for i, t in enumerate(keep) if t not in keep[:i]]
EXCLUDE = app.get('exclude', [])
FORCE = app.get('keep_columns', {})   # {table: [columns]} kept though their module is not (the Sales app keeps vendors as commission agents)
bad = [t for t in EXCLUDE if t not in tabs]
if bad:
    sys.exit('Excluded but not in the dictionary: ' + ', '.join(bad))
keep = [t for t in keep if t not in EXCLUDE]
bad = [t for t in keep if t not in tabs]
if bad:
    sys.exit('Not in the dictionary: ' + ', '.join(bad))
kept = set(keep)

out, dropped = [], []
for t in sorted(keep, key=lambda x: list(tabs).index(x)):
    k, d = [], []
    for c in cols[t]:
        ref = str(c['ref'] or '')
        p = ref.split('.')
        why = ''
        if c['column'] not in STD and c['column'] not in FORCE.get(t, ()):
            if len(p) == 2 and ref[0] != '@' and ref not in kept and ref in tabs:
                why = 'points to ' + ref + ' (not in the app)'
            elif c['module'] and c['module'] not in MODS:
                why = 'module ' + c['module']
        if why:
            d.append({'column': c['column'], 'why': why, 'required': bool(c['required'])})
        else:
            k.append(c['column'])
    out.append({'table': t, 'label': tabs[t]['label'], 'module': tabs[t]['module'], 'keep': k, 'drop': d})
    dropped += [(t, x) for x in d]

json.dump({'source': os.path.basename(src)[:-5], 'app': app['code'], 'tables': out},
          open(os.path.join(here, 'source', 'extract.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

ver = os.path.basename(src)[3:-5]
ncol = sum(len(t['keep']) for t in out)
left = sorted(set(tabs) - kept)
md = ['# ' + app['name'] + ' app (' + app['code'] + '): extract from dd-' + ver, '',
      'For review. Source: the DigiTrans dictionary dd-' + ver + ' (' + str(len(tabs)) + ' tables). Every table and column name is exactly as in dd-' + ver + '. Nothing is renamed and nothing new is added. Written by `tools/apps/draw_extract.py` from `source/tables.txt` and `source/app.json`.', '',
      '**In the extract:** ' + str(len(out)) + ' tables and ' + str(ncol) + ' columns. **Columns dropped from kept tables:** ' + str(len(dropped)) + '. **Tables left out:** ' + str(len(left)) + '.', '',
      'Modules: ' + ', '.join(app['modules']) + '.', '',
      '## How the tables were chosen',
      '1. **Purchase:** the whole `purchase` schema except tables of modules left out (`purchase.bill_of_entry`, module EXIM, which depends on C3).',
      '2. **Stores:** the stock, batch, serial, expiry, quality and client-stock tables of X1, SER, EXP, QC, JOB and WMS, and `sales.package` with its line (packing after picking).',
      '3. **Platform:** CORE and C12 (company, branch, users, roles, rights, settings, approvals, edit log, parties, items, places, tax).',
      '4. **Books:** what the kept code posts to: journals with tax lines, open items, allocations, payments, vendor refunds, vouchers, period locks, ITC reversal, GST 2B lines, TDS challans, deposits, returns and certificates.',
      '5. **Named by the kept code:** tables the files that obviously stay (Purchase, Sourcing, Receiving, Payables, Stores, Batches and the rest) read or write. Task 3 settles which code files stay and may add tables to `source/tables.txt`; run the script again.', '',
      '## How columns were dropped from kept tables',
      'A column is dropped when it points to a table that is not in the app, or when it belongs to a module the app does not have. Columns marked * are required in dd-' + ver + ' and become optional by being absent.', '',
      '| Table | Column dropped | Why |', '| --- | --- | --- |']
if app.get('how'):   # an app that says in its own words how its tables were chosen (app.json "how", a list of lines)
    i = md.index('## How the tables were chosen') + 1
    j = md.index('## How columns were dropped from kept tables')
    md[i:j] = list(app['how']) + ['']
for t, x in dropped:
    md.append('| %s | %s%s | %s |' % (t, x['column'], ' *' if x['required'] else '', x['why']))
md += ['', '## Tables in the extract', '', '| Table | What it holds | Module | Columns kept |', '| --- | --- | --- | --- |']
for t in out:
    md.append('| %s | %s | %s | %d |' % (t['table'], t['label'], t['module'], len(t['keep'])))
cap_path = os.path.join(here, 'source', 'captions.json')
if os.path.exists(cap_path):   # the one exception to "nothing new is added"
    caps = json.load(open(cap_path, encoding='utf-8'))
    md += ['', '## Added: app captions, key group `app.`',
           'The one exception to "nothing new is added": app captions, key group `app.` (' + str(len(caps)) + ' rows in `source/captions.json`, English, Hindi and Malayalam), which `subset.py` adds to `ui_text`. It refuses any other key and any key the full dictionary already has.', '',
           '| Key | English |', '| --- | --- |']
    for c in caps:
        md.append('| %s | %s |' % (c['key'], c['en']))
md += ['', '## Tables left out (' + str(len(left)) + ')',
       'These stay in the full DigiTrans system. Reading one gives no rows; writing one fails (`left_out`).', '']
sc = {}
for t in left:
    sc.setdefault(t.split('.')[0], []).append(t.split('.')[1])
for s, v in sc.items():
    md.append('- **' + s + ':** ' + ', '.join(v))
open(os.path.join(here, '..', '..', 'EXTRACT.md'), 'w', encoding='utf-8').write('\n'.join(md) + '\n')
print(len(out), 'tables,', ncol, 'columns,', len(dropped), 'dropped,', len(left), 'left out')
