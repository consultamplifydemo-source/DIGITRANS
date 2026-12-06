# ABTEC: DigiTrans as a Purchase desk on its own Google account (short design)

## Intent
A stand-alone purchase management system for ABTEC, on its own Google account (systems.abtec@gmail.com), that can
grow into the full DigiTrans when needed without moving data. Decided 6 Dec 2026.

## Approaches
- **Today's DigiTrans set to the Purchase desk product (chosen).** One code base. Drop 22's products and parts hide
  everything but purchase; the books run underneath. Growing = DigiTrans switching parts and modules on (Modules page).
  Every later drop reaches ABTEC by pushing the same code.
- The old purchase-only extraction (branch `pms`, dd-1.20): 410 commits behind, misses Drops 9–23 of purchase work, and
  growing back means porting modules by hand. Not taken.
- A fork of today's code with the other modules cut out: smaller, but every fix and drop would be ported twice, and
  growing back is a migration. Not taken.

## Goals
- Its own Drive, data files, script project and web app under systems.abtec@gmail.com; nothing shared with the demo.
- Shows only the Purchase desk: purchase, stores, quality and the purchase registers.
- The same `main` code as the demo and the test copy; no ABTEC-only code.

## Non-goals and anti-goals
- No copy of the demo's data or users (a blank install, as a client gets).
- No separate repository or branch: isolation is by account, files and deployment, not by code.
- Never push the demo's `.clasp.json` script id from this setup, and never write to the demo's files.

## The how
1. **Fresh-install start (code, small).** New owner-only function `startFresh()` in `Copy.gs`, next to `startCopy()`:
   the script must sit in a Drive folder `DigiTrans › <code>` (code ≠ demo); it sets script property `CLIENT_CODE`
   to the folder's name, makes `config`, `data`, `documents`, `backup` and an empty `<code>_config` sheet when missing,
   then runs `setupAll()`. Refuses if this script was started already. Test in the simulator (fresh Drive, run twice).
2. **Script project.** In the new account: folder `DigiTrans › abtec`, script project "DigiTrans ABTEC" made inside it.
   Its id goes in `.clasp.abtec.json` (like `.clasp.test.json`); clasp login profile `abtec`.
3. **Install.** Push `main`, run `startFresh()` from the Apps Script editor (then `setupAll()` again until nothing
   changes), deploy the web app (execute as me, anyone).
4. **Product.** Sign in as the seeded DigiTrans account (`digitrans.admin`, PIN to be changed at first sign-in) and set
   the product to Purchase desk on Modules with a reason. The client's Super admin and company details come next, from
   the app's own screens.
5. Record the deployment (script id, web app id, folder) in `CLAUDE.md`, beside the demo and test copy.

## Calls made (correct any)
- Client code `abtec`, so the folder is `DigiTrans › abtec`, config `abtec_config`, data files `abtec_mdm` etc.
- The DigiTrans account stays (rule 6): DigiTrans switches modules for ABTEC as for any client.
- Scenario runs and the reset stay off on ABTEC (script properties not set).

## Left to the builder
How `startFresh()` names the data files (follow `setupAll()`), and the order of steps inside it.
