# Adds flowcharts (and links from the overview) to HelpData.gs, HelpHi.gs, HelpMl.gs from a content file (see flows-19-72.py).
#   python work/help18/inject_flows.py work/help18/flows-19-72.py
import sys, runpy
def load(p):
    b = open(p, 'rb').read(); return b.decode('utf-8').replace('\r\n', '\n'), b'\r\n' in b
def save(p, s, crlf): open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8'))
def js(x): return "'" + str(x).replace('\\', '\\\\').replace("'", "\\'") + "'"
def edge(e): return '[' + ', '.join(js(x) for x in e) + ']'
C = runpy.run_path(sys.argv[1]); FLOWS, ON, OE, EDGES = C['FLOWS'], C['OVERVIEW_NODES'], C['OVERVIEW_EDGES'], C['EDGES']
s, c = load('src/HelpData.gs')
a = s.index('var HELP_FLOWS = ['); end = s.index('\n];', a)
for f in FLOWS: assert ("{ id: '" + f['id'] + "', t:") not in s[a:end], f['id']
out = []
for f in FLOWS:
    nodes = ',\n'.join("      [" + ', '.join([js(n[0]), js(n[1]), str(n[2]), str(n[3]), js(n[4]), js(n[5])]) + ']' for n in f['nodes'])
    edges = ', '.join(edge(e) for e in f['edges'])
    out.append("  ,{ id: " + js(f['id']) + ", t: " + js(f['t'][0]) + ", icon: " + js(f['icon']) + ",\n    sum: " + js(f['sum'][0]) + ",\n    nodes: [\n" + nodes + "\n    ],\n    edges: [" + edges + "] }")
s = s[:end] + '\n' + '\n'.join(out) + s[end:]
# the overview: new boxes and arrows
o = s.index("{ id: 'overview', t:"); ne = s.index('\n    ],\n    edges: [', o)
s = s[:ne] + ''.join(",\n      [" + ', '.join([js(n[0]), js('link'), str(n[1]), str(n[2]), js(n[3]), js(n[4])]) + ']' for n in ON) + s[ne:]
ee = s.index('] },', s.index('\n    edges: [', o))
s = s[:ee] + ', ' + ', '.join(edge(e) for e in OE) + s[ee:]
save('src/HelpData.gs', s, c)
for p, k in (('src/HelpHi.gs', 1), ('src/HelpMl.gs', 2)):
    s, c = load(p)
    # new flowcharts at the end of the flows section
    t0 = s.index('\n  topics: {'); fe = s.rindex('\n  },', 0, t0)
    ent = []
    for f in FLOWS:
        nk = 6 if k == 1 else 7
        ent.append('    ' + f['id'] + ': { t: ' + js(f['t'][k]) + ', sum: ' + js(f['sum'][k]) + ', nodes: {\n      ' + ', '.join(n[0] + ': ' + js(n[nk]) for n in f['nodes']) + ' } }')
    s = s[:fe] + ',\n' + ',\n'.join(ent) + s[fe:]
    # the overview's new boxes
    o = s.index('    overview: { t:'); ob = s.index(' } }', o)
    s = s[:ob] + ', ' + ', '.join(n[0] + ': ' + js(n[5 if k == 1 else 6]) for n in ON) + s[ob:]
    # arrow labels
    e0 = s.index('  edges: {\n') + len('  edges: {\n    ')
    s = s[:e0] + ''.join(js(x) + ': ' + js(EDGES[x][k - 1]) + ', ' for x in EDGES) + s[e0:]
    save(p, s, c)
print('flows added:', ', '.join(f['id'] for f in FLOWS))
