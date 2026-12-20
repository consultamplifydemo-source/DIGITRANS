# usage: build.sh <html> <out.pdf> <workdir>
set -e
export PW="C:/Users/Leejoe/.claude/digitrans-app/node_modules/playwright"
S="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$3"; cd "$3"; rm -f pages.json
COVER=1 node "$S/topdf.js" "$1" cover.pdf
node "$S/topdf.js" "$1" pass1.pdf
python "$S/pages.py" pass1.pdf pass1.pdf.ids.json pages.json
node "$S/topdf.js" "$1" body.pdf pages.json
python - "$2" <<'PY'
import sys
from pypdf import PdfReader, PdfWriter
w=PdfWriter(); w.append('cover.pdf', pages=[0]); w.append('body.pdf')
w.add_metadata({'/Title':__import__('os').environ.get('PDF_TITLE','DigiTrans user manual'),'/Author':'Amplify Consulting'})
w.write(sys.argv[1])
r=PdfReader(sys.argv[1]); print(len(r.pages),'pages; images', sum(len(p.images) for p in r.pages))
print('near-empty:', [i+1 for i,pg in enumerate(r.pages) if len((pg.extract_text() or '').strip())<60 and not pg.images])
txt=' '.join((p.extract_text() or '') for p in r.pages)
print('Super admin:', txt.lower().count('super admin'), '| ABTEC:', txt.count('ABTEC'), '| Vandana:', txt.count('Vandana'))
PY
