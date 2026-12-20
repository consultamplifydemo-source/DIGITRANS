import sys, json, re
from pypdf import PdfReader
pdf, ids, out = sys.argv[1:4]
ids = json.load(open(ids)); r = PdfReader(pdf); res = {}
for n, p in enumerate(r.pages, 1):
    for m in re.findall(r'@@M(\d+)@@', (p.extract_text() or '').replace(' ', '')):
        i = int(m)
        if ids[i]['id'] not in res: res[ids[i]['id']] = n
print(len(r.pages), 'pages;', len(res), 'of', len(ids), 'found')
json.dump(res, open(out, 'w'))
