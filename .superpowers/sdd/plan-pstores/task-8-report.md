# Task 8 report: build, deploy tool and hand-off (pstores)
Status: DONE_WITH_CONCERNS. Commits (not pushed): the build/deploy commit and the CLAUDE.md commit (see git log).

## RED and GREEN
- RED 1: tests/build/deploy.js run against the copied (unadapted) deploy.js was stopped by the permission classifier before it ran, since the copy still held the full system's real deployment ids and the test's "demo ... --setup --new" call could have run a real clasp. The tool was adapted (empty SYSTEMS) first. No real clasp was run at any point.
- RED 2: the build tests against the copied build.js with the full system's thresholds: `FAIL top-level functions kept (server): only 1061 server functions found` (thresholds then lowered to the app's size: server > 800, Index.html > 600).
- RED 3: first deploy stub run failed `build.js not found` in the build worktree because the tools were not committed yet; passed after the commit (deploy builds a commit).
- GREEN: tests/build/build.js 18 passed, 0 failed; same.js ALL PASSED (en, hi, ml, src vs built); deploy.js 15/15 checks (every name refused; DT_SYSTEMS ignored without DT_CLASP; stand-in full run pushes and deploys, keeps a copy, removes the worktree).

## Built size (node tools/build.js)
src 3,955,614 -> built 2,567,828 bytes (Help 280,377; Index.html 713,135; server 1,206,893; dictionary 321,782). Under 8,500,000. All 6 checks OK: load order, help, same answers as src, uipstores, ui5, uipicks. Exit 0.

## Dry-run refusal
`node tools/deploy.js demo "x" --dry-run` -> exit 1:
`Unknown system "demo". No system has been added to this app yet (SYSTEMS in tools/deploy.js is empty), so nothing can be pushed. Use: node tools/deploy.js <> "<description>" ...`

## Final npm test
`XLSX_LIB=<digitrans-purchase/node_modules/xlsx> npm test` in apps/pstores: EXIT 0 (build tests, same, deploy, then all server suites, imports, xlsxfile, pdfall drop5/51/52/53/7/91 pass).

## What changed
- apps/pstores/tools/build.js, tools/deploy.js (copies; CHECKS list uses the app's own suites; deploy works on the whole-repo worktree at ../dt-build-pstores-<name>, app folder inside; SYSTEMS empty; DT_SYSTEMS test hook only with DT_CLASP; terser found by walking up for node_modules), tests/build/{build,same,deploy}.js + fixtures, .gitignore (/build/), .claspignore, package.json (build tests first in npm test), CLAUDE.md.
- Dictionary version stays pstores-1.0 (no system ever installed; the app. captions are part of 1.0); stated in CLAUDE.md. Util.gs and Dictionary.gs agree.
- Root src/, tests/, tools/ unchanged.

## Concerns
1. No system exists, so the real deploy path (clasp push, deploy, setupAll) is proven only with the stand-in clasp.
2. deploy.js needs the tools committed to build a commit; it builds HEAD, not the working tree (as in the full system).
3. CLAUDE.md is hand-written from the task reports; the client-stock billing and QuickBuy review routing decisions still await Amplify.
4. (Withdrawn in fix round 1: the ui suites do exit 1 on a failed expectation.)

## Fix round 1
- CLAUDE.md: Checks are 12.01 and 12.02 (purchase side); only 11.xx is absent. Deleted the wrong sentence that the classic ui suites exit 0 on a failure. Dropped the "58 server suites" number (`npm test` runs 64 commands in all; the text now says "the server suites").
- uireports.js already exits 1 through uikit.js `done()`. Proved with a forced `expect('FORCED', false)`: `FAIL FORCED`, `UI FAILED`, exit 1; the file was then restored (git status clean).
- Concern 4 above corrected (withdrawn).
