"""Operations app only: drop the columns app.json "drop_columns" names from extract.json and EXTRACT.md.

Run in apps/ops/tools/dictionary after tools/apps/draw_extract.py and before subset.py:
    python <repo>/tools/apps/draw_extract.py && python drop_columns.py && python subset.py ops-1.0

draw_extract.py drops a column only when it points to a table left out or belongs to a module left out. The
Operations app keeps purchase.stock_lot (the stock engine reads it; no batch is ever made, call 6), so the serial
links lot_id on ops.ticket, ops.service_job and ops.wo_output would stay; call 6 drops them. app.json
"drop_columns" is {table: {column: why}}: each column is taken out of the table's keep list, added to its drop list
and listed in EXTRACT.md's dropped columns with its reason; the counts follow. Nothing is renamed or added, and the
shared tools in tools/apps are not changed. Running it twice changes nothing.
"""
import json, os, sys, re

here = os.path.dirname(os.path.abspath(__file__))
app = json.load(open(os.path.join(here, 'source', 'app.json'), encoding='utf-8'))
want = app.get('drop_columns', {})
ex_path = os.path.join(here, 'source', 'extract.json')
md_path = os.path.join(here, '..', '..', 'EXTRACT.md')
ex = json.load(open(ex_path, encoding='utf-8'))
md = open(md_path, encoding='utf-8').read().split('\n')
full = json.load(open(os.path.join(here, 'source', ex['source'] + '.json'), encoding='utf-8'))
h, *r = full['dd_column']
req = {(x[h.index('schema')] + '.' + x[h.index('table')], x[h.index('column')]): bool(x[h.index('required')]) for x in r}

by = {t['table']: t for t in ex['tables']}
added = []
for table, cols in want.items():
    if table not in by:
        sys.exit('drop_columns: ' + table + ' is not a table of the app')
    t = by[table]
    for col, why in cols.items():
        if col in [d['column'] for d in t['drop']]:
            continue
        if col not in t['keep']:
            sys.exit('drop_columns: ' + table + '.' + col + ' is not a column of the table')
        t['keep'].remove(col)
        t['drop'].append({'column': col, 'why': why, 'required': req.get((table, col), False)})
        added.append((table, col, why))
json.dump(ex, open(ex_path, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

# EXTRACT.md: the rows of the dropped-columns table, the counts, the columns kept per table
row_rx = re.compile(r'^\| ([a-z]+\.[a-z0-9_]+) \| ([a-z0-9_]+)( \*)? \| ')
have = {(m.group(1), m.group(2)) for m in (row_rx.match(l) for l in md) if m}
end = max(i for i, l in enumerate(md) if row_rx.match(l))
for table, col, why in added:
    if (table, col) in have:
        continue
    end += 1
    md.insert(end, '| %s | %s%s | %s |' % (table, col, ' *' if req.get((table, col)) else '', why))
ncol = sum(len(t['keep']) for t in ex['tables'])
ndrop = sum(len(t['drop']) for t in ex['tables'])
for i, l in enumerate(md):
    if l.startswith('**In the extract:**'):
        md[i] = re.sub(r'and \d+ columns\. \*\*Columns dropped from kept tables:\*\* \d+\.', 'and %d columns. **Columns dropped from kept tables:** %d.' % (ncol, ndrop), l)
    m = re.match(r'^\| ([a-z]+\.[a-z0-9_]+) \| (.*) \| ([A-Z0-9]+) \| (\d+) \|$', l)
    if m and m.group(1) in by:
        md[i] = '| %s | %s | %s | %d |' % (m.group(1), m.group(2), m.group(3), len(by[m.group(1)]['keep']))
open(md_path, 'w', encoding='utf-8').write('\n'.join(md))
print('dropped by app.json drop_columns:', len(added), '; columns', ncol, 'dropped', ndrop)
