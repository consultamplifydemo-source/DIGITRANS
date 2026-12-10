# Drop 24.4: room to grow (design)

10 Dec 2026. Chosen by Amplify: steps 1 and 2 of the size options (Help packed, a slim build at every push). Step 3 (the page hosted outside Apps Script) is kept in reserve; splitting into two Apps Script apps is not done.

## Why

- Google refuses a project above about 10 MB (a push of 10.16 MB was refused in Drop 19.78). The project is 9.33 MB and grew 3.2 → 9.3 MB between 20 Nov and 9 Dec 2026: two or three more drops would stop development.
- On 10 Dec 2026 ABTEC failed about one call in six with Google's DEADLINE_EXCEEDED "reading from storage" under the Drop 24.3 versions (@13, @14), and not under @12; the demo, same code, did not. Not proven to be size, but a smaller project is loaded faster by Google everywhere, and a copy with the page file trimmed failed 1 in 140.
- Speed work is not the cause: Drop 24.3 added about 30 KB.

## Where the size is (commit 42ce812)

| Part | Bytes |
|---|---|
| Help, glossary and their Hindi and Malayalam text (`Help.gs`, `HelpHi.gs`, `HelpMl.gs`, `Glossary*.gs`) | 2,567,113 |
| The page (`Index.html`) | 2,107,652 |
| Data dictionary and countries (already packed) | 495,062 |
| Other pages (Portal, Booking) | 94,282 |
| Server code (the rest) | 4,064,502 |
| Total | 9,328,611 |

## Approaches considered

1. **Help moved to Drive files**, copied into each system by setupAll and read on demand. Frees 2.57 MB, but needs a place outside the code that every system can fetch from (the repository is private; a shared Drive file needs its own upload step) and a copy step per system. Not chosen.
2. **Help packed inside the project** (gzip + base64, as `Dictionary.gs` already is since Drop 19.78) and unpacked on the server only when Help is used. 2.57 MB → about 0.64 MB; ships with the code; no copy step. **Chosen.**
3. **Slim build at push**: comments and indentation taken out of what is pushed, the source kept as it is. **Chosen, with 2.**
4. Page hosted outside Apps Script: frees 2.1 MB more, faster opening; needs a web address per system and calls moved off `google.script.run`. Reserve.
5. Two Apps Script apps linked by APIs: 1–3 s added to every call between them, saves that touch both are no longer all-or-nothing (breaks rule 3), two sign-ins and deployments. Not done.

## The design

**Source stays readable; only what is pushed changes.** Developers, tests and the simulator keep working on `src/` as now. A build turns `src/` into `build/src/` and only that is pushed.

1. **Help data apart from Help code (one source change).** The data variables of `Help.gs` (`HELP_GROUPS`, `HELP_TOPICS`, `HELP_FLOWS`, `HELP_HOWTO`, `HELP_AUDIT_DONE` if only data, `HELP_VERSION`) move to a new `src/HelpData.gs`, which holds only `var NAME = <literal>;`. With `HelpHi.gs`, `HelpMl.gs`, `Glossary.gs`, `GlossaryHi.gs`, `GlossaryMl.gs` these are the six Help data files; each must be pure data (no functions, no references to other names). `src/HelpPack.gs` holds `function dtHelpPack_() {}`, which does nothing in the source; every Help entry point (the `help.*` actions and anything else that reads the Help variables) calls it first.
2. **The build** (`tools/build.js`): copies `src/` to `build/src/`; evaluates the six data files in Node, checks they are pure data, and replaces them and the stub with one generated `HelpPack.gs`: the data as gzip + base64 and a `dtHelpPack_()` that unpacks it once per call (`Utilities.ungzip`, `JSON.parse`) and sets the same global names. It then minifies every `.gs` and the scripts and styles inside `Index.html`, `Portal.html`, `Booking.html` with terser (a new dev dependency): comments and whitespace out, **names never shortened** (no mangling, function names kept), so Google's error messages still name our functions. It reports the size per part and the total; it warns above 8.5 MB and refuses above 9.5 MB.
3. **The built tree is tested as it is pushed.** The simulator can load `build/src/` (`DT_SRC=build/src`). The build runs `loadorder.js`, `help.js`, `help802.js` and one screen test (`ui4.js`) against it and refuses to finish if any fails.
4. **One deploy command** (`tools/deploy.js <demo|test|abtec> "<description>" [--commit <ref>]`): builds from a clean copy of a commit (default HEAD; uncommitted changes in this checkout are never pushed, since other sessions share it), pushes with that system's clasp login and file, redeploys its web app under its existing address, and prints the version and size. For the test copy it can run setupAll through `clasp run`; for the demo and ABTEC it says to run setupAll in the editor. CLAUDE.md's deploy lines point to it; plain `clasp push` from `src/` is no longer used.
5. **Error lines.** Line numbers in Google's error messages refer to the built file; function names stay, so the function is found by name. The build keeps `build/` (ignored by git) so a line can be looked up.

## Expected result

About 9.33 MB → **5.5 to 6 MB**: Help 2.57 → 0.64 MB, server code 4.06 → about 3.4 MB, the page 2.11 → about 1.5 MB (measured on the first build). No change for users: the same screens, Help in three languages, the same speed or better.

## Rollout

Built in its own worktree and branch (the dashboards session is working in this checkout), merged into main when it passes. Then: the test copy first (load-tested as ABTEC was), then ABTEC on a separate test address beside its live @12 with the same load test, then the demo and ABTEC's live address with your yes. The ABTEC recheck scheduled for 11 Dec 2026 10:00 still runs.

## Not in this drop

The page hosted outside Apps Script (step 3); splitting the app; any change to screens or behaviour.

## Left to the builder

Which Help variables are pure data (`HELP_AUDIT_DONE`, `HELP_ACTIONS` stay with the code if they are not); terser's exact options within "no mangling, keep names"; how the simulator is pointed at `build/src`; test file updates where a test reads `Help.gs` text (`helpaudit.js`, `helpfull.js`, `upgrade7.js`, `lib.js`, `run.js`).
