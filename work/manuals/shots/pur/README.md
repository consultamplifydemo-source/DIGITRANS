Rebuilding the purchase manual (run from work/manuals):

1. Screenshots: in `shots`, `IMGDIR=<dir> STEPS=./steps.js node shots.js` (also steps2.js, steps3.js, steps4.js; `ONLY="id id"` for some), then copy the pictures to `img`.
2. Reference data: in `shots`, `DT_DOCS=1 DT_PV=1 OUT=<gen.json> node gen.js`, then `node pur/refgen.js <gen.json> ../../../tests/sim/dictionary.json <ref.md>`: appendices A to H. Put them in `purchase-manual.md` by hand edits kept (Super admin becomes System administrator).
3. Page: `node shots/acc/build.js purchase-manual.md shots/pur/template.html purchase-manual.html shots/manifest.json`.
4. PDF: `shots/acc/build.sh <html> <out.pdf> <workdir>` with TITLE_HTML, FOOT, DATE and PDF_TITLE set.
