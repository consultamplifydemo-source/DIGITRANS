"""helpfiles.py: trims an app's copy of work/help18 (the Help guards' lists) to the app's own pages, topics, tables and jobs.

    python tools/apps/helpfiles.py <app dir>

allow.json, full-allow.json: entries of pages the app no longer has go ('noflow:<topic>' with the topic).
flow-allow.json: rights of tables and actions the app does not have go. docs.json: tables of topics that are gone, or not in the
app's dictionary, go. jobs.json: jobs the app's code never runs go. Each file keeps its own indent and line endings.
"""
import json, os, re, sys, subprocess
app = os.path.abspath(sys.argv[1]); W = os.path.join(app, 'work', 'help18')
html = open(os.path.join(app, 'src', 'Index.html'), encoding='utf8').read()
pages = set(re.findall(r'^PAGES\.(\w+) =', html, re.M))
node = subprocess.run(['node', '-e', """const fs=require('fs'),vm=require('vm');const c={};vm.createContext(c);vm.runInContext(fs.readFileSync(process.argv[1],'utf8'),c);
process.stdout.write(JSON.stringify(vm.runInContext('HELP_TOPICS',c).map(t=>t.id)))""", os.path.join(app, 'src', 'HelpData.gs')], capture_output=True, text=True, check=True)
topics = set(json.loads(node.stdout))
dd = json.load(open(os.path.join(app, 'tests', 'sim', 'dictionary.json'), encoding='utf8'))
hdr = dd['dd_table'][0]; tables = set(r[hdr.index('schema')] + '.' + r[hdr.index('table')] for r in dd['dd_table'][1:])
code = '\n'.join(open(os.path.join(app, 'src', f), encoding='utf8').read() for f in os.listdir(os.path.join(app, 'src')) if f.endswith('.gs'))
jobs = set(a or b for a, b in re.findall(r"Jobs\.run\('([a-z_0-9]+)'|\brun\('([a-z_0-9]+)', function", code))
def load(f):
    raw = open(os.path.join(W, f), 'rb').read().decode('utf8'); m = re.search(r'\n( +)"', raw)
    return json.loads(raw), ('\r\n' if raw.split('\n')[0].endswith('\r') else '\n'), (len(m.group(1)) if m else 2)
def save(f, d, eol, ind):
    s = json.dumps(d, ensure_ascii=False, indent=ind) + '\n'
    open(os.path.join(W, f), 'wb').write(s.replace('\n', eol).encode('utf8'))
def keep_key(k):
    if k.startswith('noflow:'): return k[7:] in topics
    m = re.match(r'^([A-Za-z0-9_]+):', k)
    return not m or m.group(1) in pages or m.group(1) in ('verb', 'offscreen', 'setting', 'noflow')
out = []
for f in ['allow.json', 'full-allow.json']:
    d, eol, ind = load(f); n = {k: v for k, v in d.items() if keep_key(k)}; save(f, n, eol, ind); out.append('%s %d -> %d' % (f, len(d), len(n)))
d, eol, ind = load('flow-allow.json')
def fa(k):
    if k.startswith('verb:'): return k.split(':')[1] in tables
    if k.startswith('offscreen:'): return ("'" + k[10:] + "'") in code
    return True
n = {k: v for k, v in d.items() if fa(k)}; save('flow-allow.json', n, eol, ind); out.append('flow-allow.json %d -> %d' % (len(d), len(n)))
d, eol, ind = load('docs.json'); n = {k: v for k, v in d.items() if v in topics and k in tables}; save('docs.json', n, eol, ind); out.append('docs.json %d -> %d' % (len(d), len(n)))
d, eol, ind = load('jobs.json'); n = {k: v for k, v in d.items() if k in jobs}; save('jobs.json', n, eol, ind); out.append('jobs.json %d -> %d' % (len(d), len(n)))
print('; '.join(out))
