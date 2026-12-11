"""Write a department app's dictionary: a strict subset of the full DigiTrans dictionary.

Run in apps/<code>/tools/dictionary:   python subset.py <version> [source/dd-3.04.json]

Reads source/dd-<ver>.json (the full dictionary, as tests/sim/dictionary.json), source/app.json
({code, name, modules, text_drop, text_keep, extra_perms, keep_perms, depends_ok, grant}), source/extract.json ({tables: [{table, keep: [columns]}]}) and,
when there, source/captions.json (the app's own captions [{key, en, hi, ml}], keys of the group app. only, added to ui_text).
Writes src/Dictionary.gs (packed as the full system's export_gs.py writes it, plus DT_LEFT_OUT, the full dictionary's
tables that are not kept) and tests/sim/dictionary.json. Names are never changed: every table, column, permission,
role and caption kept is exactly as in the full dictionary. This file is the same in every app's folder.
"""
import json, os, sys, glob, gzip, base64

here = os.path.dirname(os.path.abspath(__file__))
version = sys.argv[1] if len(sys.argv) > 1 else 'app-dev'
src_path = sys.argv[2] if len(sys.argv) > 2 else sorted(glob.glob(os.path.join(here, 'source', 'dd-*.json')))[-1]
full = json.load(open(src_path, encoding='utf-8'))
app = json.load(open(os.path.join(here, 'source', 'app.json'), encoding='utf-8'))
extract = json.load(open(os.path.join(here, 'source', 'extract.json'), encoding='utf-8'))
MODULES = app['modules']
TEXT_DROP = set(app.get('text_drop', []))
TEXT_KEEP = set(app.get('text_keep', []))   # captions kept though their group is dropped (a kept screen names them)
EXTRA_PERMS = set(app.get('extra_perms', []))
DEPENDS_OK = {k: set(v) for k, v in app.get('depends_ok', {}).items()}   # {module: [modules]} a kept module may name in depends_on though they are left out (Finance: X10 names C3, whose bill tables it reads)
KEEP_PERMS = set(app.get('keep_perms', []))   # exact permission codes kept as they are though their table or module is left out (Sales: an agent is a vendor)
GRANT = app.get('grant', {})   # {right: [role codes]} rights an app gives to roles that lack them in the full dictionary (Finance: Accounts make customers and vendors); absent = no change
keep_cols = {t['table']: set(t['keep']) for t in extract['tables']}


def rows(tab):
    h, *r = full[tab]
    return h, [dict(zip(h, x)) for x in r]


def back(h, rs):
    return [h] + [[r.get(c, '') for c in h] for r in rs]


out = dict(full)

h, t = rows('dd_table')
t = [r for r in t if r['schema'] + '.' + r['table'] in keep_cols]
missing = set(keep_cols) - {r['schema'] + '.' + r['table'] for r in t}
if missing:
    sys.exit('Tables in extract.json that are not in the source dictionary: ' + ', '.join(sorted(missing)))
h, c = rows('dd_column')
c = [r for r in c if r['column'] in keep_cols.get(r['schema'] + '.' + r['table'], ())]
for r in t:  # the column count follows the columns kept
    r['columns'] = sum(1 for x in c if x['schema'] == r['schema'] and x['table'] == r['table'])
out['dd_table'] = back(full['dd_table'][0], t)
out['dd_column'] = back(h, c)

h, m = rows('module')
m = [r for r in m if r['code'] in MODULES]
if {r['code'] for r in m} != set(MODULES):
    sys.exit('Modules not in the source dictionary: ' + ', '.join(sorted(set(MODULES) - {r['code'] for r in m})))
for r in m:
    bad = [d for d in str(r.get('depends_on') or '').split(',') if d and d not in MODULES and d not in DEPENDS_OK.get(r['code'], ())]
    if bad:
        sys.exit('Module ' + r['code'] + ' depends on modules left out: ' + ','.join(bad))
out['module'] = back(h, m)

h, pm = rows('profile_module')
for r in pm:
    r['default_modules'] = ','.join(x for x in str(r['default_modules']).split(',') if x in MODULES)
out['profile_module'] = back(h, pm)

h, p = rows('permission')
p = [r for r in p if ('.'.join(str(r['code']).split('.')[:2]) in keep_cols or '.'.join(str(r['code']).split('.')[:2]) in EXTRA_PERMS)
     and (not r['module'] or r['module'] in MODULES) or r['code'] in KEEP_PERMS]
missing = KEEP_PERMS - {r['code'] for r in rows('permission')[1]}
if missing:
    sys.exit('keep_perms not in the source dictionary: ' + ','.join(sorted(missing)))
perm_codes = {r['code'] for r in p}
out['permission'] = back(h, p)

h, ro = rows('role')
ro = [r for r in ro if r['kind'] != 'job' or r['module'] in MODULES]
# a role that a kept role reports to is kept too, followed until the chain ends (its row stays as it is)
by_code = {r['code']: r for r in rows('role')[1]}
kept_codes = {r['code'] for r in ro}
for r in list(ro):
    up = r.get('reports_to')
    while up and up not in kept_codes:
        if up not in by_code:
            sys.exit('Role ' + r['code'] + ' reports to ' + up + ', which is not in the source dictionary')
        kept_codes.add(up)
        up = by_code[up].get('reports_to')
ro = [r for r in by_code.values() if r['code'] in kept_codes]
for r in ro:
    if r.get('reports_to') and r['reports_to'] not in kept_codes:
        sys.exit('Role ' + r['code'] + ' reports to ' + r['reports_to'] + ', which is not kept')
role_codes = [r['code'] for r in ro]
out['role'] = back(h, ro)

h, rp = rows('role_permission')
rp = [r for r in rp if r['permission'] in perm_codes]
for code, roles in GRANT.items():
    if code not in perm_codes:
        sys.exit('grant: ' + code + ' is not a right the app keeps')
    bad = [x for x in roles if x not in role_codes]
    if bad:
        sys.exit('grant: ' + code + ': roles not in the app: ' + ','.join(bad))
    row = [r for r in rp if r['permission'] == code][0]
    for x in roles:
        row[x] = 'Y'
out['role_permission'] = back(['permission'] + [x for x in h[1:] if x in role_codes], rp)

h, ua = rows('ui_action')
out['ui_action'] = back(h, [r for r in ua if not r['module'] or r['module'] in MODULES])

h, ut = rows('ui_text')
kept_ut = [r for r in ut if str(r['key']).split('.')[0] not in TEXT_DROP or r['key'] in TEXT_KEEP]
# The app's own captions (source/captions.json, [{key, en, hi, ml}]): the one exception to "nothing is added". Only keys of
# the group app. are taken, none twice and none the full dictionary already has, each in all three languages.
cap_path = os.path.join(here, 'source', 'captions.json')
if os.path.exists(cap_path):
    full_keys, seen = {str(r['key']) for r in ut}, set()
    for r in json.load(open(cap_path, encoding='utf-8')):
        k = str(r.get('key') or '')
        if not k.startswith('app.') or len(k) < 5:
            sys.exit('captions.json: ' + k + ' is not in the key group app.; an app adds only captions of that group')
        if k in full_keys:
            sys.exit('captions.json: ' + k + ' is already in the full dictionary')
        if k in seen:
            sys.exit('captions.json: ' + k + ' is there twice')
        if not all(str(r.get(x) or '').strip() for x in ('en', 'hi', 'ml')):
            sys.exit('captions.json: ' + k + ' needs English, Hindi and Malayalam')
        seen.add(k)
        kept_ut.append({c: r.get(c, '') for c in h})
out['ui_text'] = back(h, kept_ut)

h, rd = rows('README')
rd.insert(1, {'topic': app['name'] + ' app',
              'detail': version + ': the ' + app['name'] + ' subset of the full DigiTrans dictionary (' + os.path.basename(src_path)
              + '), made by tools/dictionary/subset.py. Every name is as in the full dictionary; tables and columns left out '
              'are not here and read as empty.'})
out['README'] = back(h, rd)

# references to tables that are not kept
bad = []
for r in c:
    ref = str(r.get('ref') or '')
    pr = ref.split('.')
    if ref and ref[0] != '@' and len(pr) == 2 and ref not in keep_cols and ref in {x['schema'] + '.' + x['table'] for x in rows('dd_table')[1]}:
        bad.append(r['schema'] + '.' + r['table'] + '.' + r['column'] + ' -> ' + ref)
if bad:
    print('References to tables left out (kept as plain ids):', *bad, sep='\n  ')
for r in t:  # a unique key naming a column that was dropped
    gone = [x for x in str(r['unique_with']).split(',') if x and x not in keep_cols[r['schema'] + '.' + r['table']]]
    if gone:
        print('unique_with names dropped columns:', r['schema'] + '.' + r['table'], gone)

root = os.path.join(here, '..', '..')
json.dump(out, open(os.path.join(root, 'tests', 'sim', 'dictionary.json'), 'w', encoding='utf-8'), ensure_ascii=False, default=str)
left = sorted(set(r['schema'] + '.' + r['table'] for r in rows('dd_table')[1]) - set(keep_cols))
z = base64.b64encode(gzip.compress(json.dumps(out, ensure_ascii=False, default=str, separators=(',', ':')).encode('utf-8'), 9)).decode('ascii')
gs = os.path.join(root, 'src', 'Dictionary.gs')
os.makedirs(os.path.dirname(gs), exist_ok=True)
with open(gs, 'w', encoding='utf-8') as f:
    f.write('/**\n * ' + app['name'] + ' data dictionary ' + version + ' (a subset of the DigiTrans dictionary), generated by tools/dictionary/subset.py.\n'
            ' * Do not edit by hand. setupAll() copies it into the config file (dd_table, dd_column and the dd_<catalogue> tabs) when the version changes.\n */\n')
    f.write('var DT_DICTIONARY_VERSION = ' + json.dumps(version) + ';\n')
    f.write('/** The dictionary\'s tabs, unpacked once a run: {version, tabs}. */\n')
    f.write('function dtDictionary_() { if (!dtDictionary_.c) dtDictionary_.c = { version: DT_DICTIONARY_VERSION, tabs: JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(DT_DICTIONARY_Z), \'application/x-gzip\')).getDataAsString(\'UTF-8\')) }; return dtDictionary_.c; }\n')
    f.write('var DT_DICTIONARY_Z = ' + json.dumps(z) + ';\n')
    f.write('/** Tables of the full dictionary that this app does not have: reading one gives no rows, writing one fails. */\n')
    f.write('var DT_LEFT_OUT = ' + json.dumps(left) + ';\n')
print(version, {k: len(v) - 1 for k, v in out.items()}, 'left out', len(left), os.path.getsize(gs), 'bytes')
