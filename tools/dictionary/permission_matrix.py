"""Writes work/DigiTrans-permission-matrix.html: every designation (job role) and system role against the rights it has
by default, from tests/sim/dictionary.json (written by export_gs.py). Run: python3 permission_matrix.py"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
d = json.load(open(os.path.join(ROOT, 'tests', 'sim', 'dictionary.json'), encoding='utf-8'))
util = open(os.path.join(ROOT, 'src', 'Util.gs'), encoding='utf-8').read()
ver = re.search(r"DD_VERSION:\s*'([^']+)'", util).group(1)

def rows(name):
    h, *r = d[name]
    return [dict(zip(h, x)) for x in r]

roles = rows('role')
perms = rows('permission')
mods = {m['code']: m['name'] for m in rows('module')}
rp_head, *rp = d['role_permission']
col = {c: i for i, c in enumerate(rp_head)}
grant = {r[0]: r for r in rp}

data = {
    'ver': ver,
    'depts': {'D1': 'Management', 'D2': 'Finance & Accounts', 'D3': 'Sales & Marketing', 'D4': 'Purchase & Stores',
              'D5': 'Operations', 'D6': 'HR & Administration', 'D7': 'Research & Development', '': 'Whole company'},
    'mods': mods,
    'roles': [{'c': r['code'], 'n': r['name'], 'd': r['department'] or '', 'l': r['authority_level'] or '', 'k': r['kind'],
               'm': r['module'] or '', 'to': r['reports_to'] or '', 'note': r['note'] or '', 'st': r['default_status'] or ''}
              for r in roles],
    # per right: code, module, action, description, then one character per role in the order above
    'perms': [[p['code'], p['module'], p['action'], p['description'],
               ''.join('1' if grant.get(p['code']) and grant[p['code']][col[r['code']]] == 'Y' else '0' for r in roles)]
              for p in perms],
}

page = open(os.path.join(HERE, 'permission_matrix.html'), encoding='utf-8').read()
out = page.replace('/*DATA*/null', json.dumps(data, ensure_ascii=False, separators=(',', ':')))
dest = os.path.join(ROOT, 'work', 'DigiTrans-permission-matrix.html')
open(dest, 'w', encoding='utf-8', newline='\n').write(out)
print('wrote', dest, len(roles), 'roles', len(perms), 'rights')
