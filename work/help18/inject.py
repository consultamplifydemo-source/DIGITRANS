# Adds what-ifs to HelpData.gs, HelpHi.gs, HelpMl.gs from a content file: IFS = {topic: [(t_en, d_en, t_hi, d_hi, t_ml, d_ml), ...]}
#   python work/help18/inject.py work/help18/content-19-72.py
import sys, runpy
def load(p):
    b = open(p, 'rb').read(); return b.decode('utf-8').replace('\r\n', '\n'), b'\r\n' in b
def save(p, s, crlf): open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8'))
def js(x): return "'" + x.replace('\\', '\\\\').replace("'", "\\'") + "'"
def add_ifs(blk, items, ind_ifs, ind_item):
    """Items added at the end of the topic's what-ifs; a list is made after the steps when it has none."""
    tag = '\n' + ind_ifs + 'ifs: ['
    if tag in blk:
        k = blk.index(tag); le = blk.find('\n', k + 1); le = len(blk) if le < 0 else le; line = blk[k + 1:le]
        if line.count('[') == line.count(']'):   # the whole list on one line: before its last ']'
            j = k + 1 + line.rindex(']'); return blk[:j] + ''.join(', ' + x for x in items) + blk[j:]
        e = blk.index('\n' + ind_ifs + ']', k)
        return blk[:e] + ''.join(',\n' + ind_item + x for x in items) + blk[e:]
    k = blk.index('\n' + ind_ifs + 'steps: ['); e = blk.index('\n' + ind_ifs + ']', k) + len('\n' + ind_ifs + ']')
    return blk[:e] + ',\n' + ind_ifs + 'ifs: [\n' + ',\n'.join(ind_item + x for x in items) + '\n' + ind_ifs + ']' + blk[e:]
IFS = runpy.run_path(sys.argv[1])['IFS']
s, c = load('src/HelpData.gs')
top = s.index('var HELP_TOPICS')
for tid, lst in IFS.items():
    end = s.index('var HELP_FLOWS'); st = s.index("{ id: '" + tid + "', ", top); assert st < end, tid
    nx = min(s.index("{ id: ", st + 10), end)
    s = s[:st] + add_ifs(s[st:nx], ['[' + js(x[0]) + ', ' + js(x[1]) + ']' for x in lst], '    ', '      ') + s[nx:]
save('src/HelpData.gs', s, c)
for p, a in (('src/HelpHi.gs', 2), ('src/HelpMl.gs', 4)):
    s, c = load(p)
    t0 = s.index('\n  topics: {')
    for tid, lst in IFS.items():
        key = '\n    ' + tid + ': { t:'
        st = s.index(key, t0); nx = s.find(': { t:', st + len(key)); nx = s.rindex('\n', 0, nx) if nx > 0 else s.index('\n  }', st)
        s = s[:st] + add_ifs(s[st:nx], ['[' + js(x[a]) + ', ' + js(x[a + 1]) + ']' for x in lst], '      ', '        ') + s[nx:]
    save(p, s, c)
print('injected', sum(len(v) for v in IFS.values()), 'what-ifs in', len(IFS), 'topics')
