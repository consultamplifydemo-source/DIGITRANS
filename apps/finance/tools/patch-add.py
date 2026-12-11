"""Adds entries to help-patch.json: python tools/patch-add.py <entries.json> (a list of {why, file, find, replace}); an entry with the same file and find is replaced."""
import json, sys, os
p = os.path.join(os.path.dirname(__file__), 'help-patch.json')
cur = json.load(open(p, encoding='utf8')) if os.path.exists(p) else [{"about": "The Finance app's own Help edits, applied by tools/apps/helpcut.js after its cuts and the drop lists of help-keep.json (see helpcut's header). Each entry: the file, the text as the cuts leave it (find), the text here (replace), and why."}]
for e in json.load(open(sys.argv[1], encoding='utf8')):
    cur = [x for x in cur if not (x.get('file') == e['file'] and x.get('find') == e['find'])]
    cur.append(e)
open(p, 'w', encoding='utf8', newline='\n').write(json.dumps(cur, ensure_ascii=False, indent=1) + '\n')
print(len(cur) - 1, 'entries')
