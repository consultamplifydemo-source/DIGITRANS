// tools/deploy.js of the Sales app. Its table holds one system, dtsales; every other system name is
// refused and nothing is built, pushed or deployed. The full run (build, push, redeploy, copy kept, worktree removed) is tried against
// a stand-in clasp (DT_CLASP) with a stand-in system given by DT_SYSTEMS, which the tool honours only together with DT_CLASP.
// Never touches Google.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const DEPLOY = path.join(ROOT, 'tools', 'deploy.js');
let bad = 0;
const check = (n, ok, extra) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  ' + (extra || ''))); if (!ok) bad++; };
const node = (args, env) => spawnSync(process.execPath, [DEPLOY].concat(args), { cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, env || {}), maxBuffer: 1 << 26 });
const state = () => spawnSync('git', ['status', '--porcelain', '.'], { cwd: ROOT, encoding: 'utf8' }).stdout;
const before = state();

// the table is empty: every name is refused, the systems of the full DigiTrans too
['demo', 'test', 'abtec', 'pstores', 'sales', 'bogus'].forEach(n => {
  const r = node([n, 'x', '--dry-run']);
  check(n + ' is refused as an unknown system (exit 1, nothing built)', r.status === 1 && /Unknown system "/.test(r.stderr) && new RegExp('The systems are: dtsales\\.').test(r.stderr) && !/DRY RUN/.test(r.stdout), r.stderr + r.stdout);
});
let r = node([]);
check('no system exits 1', r.status === 1 && /Unknown system/.test(r.stderr), r.stderr);
check('the usage line names the system', /<dtsales>/.test(r.stderr), r.stderr);
r = node(['demo', 'x', '--setup', '--new']);
check('a real run is refused too', r.status === 1 && /Unknown system/.test(r.stderr), r.stderr);
const SYS = { one: { login: 'one', file: '.clasp.one.json', deployment: 'AKfycbSTUB', scriptId: '1STUBSCRIPT' } };
r = node(['one', 'x', '--dry-run'], { DT_SYSTEMS: JSON.stringify(SYS) });
check('DT_SYSTEMS alone (without DT_CLASP) adds no system', r.status === 1 && /Unknown system/.test(r.stderr), r.stderr);
check('the tool holds no deployment id of the full system', ["AKfycbwLktu7PmiPqc_5gdl0irSWmj60Zvsv0t7gHF_QTaXzi-L4o2p6G9IoTTrIb2iGZaHg", "AKfycbzzt-E3eWuNbEqTZ_ogOOB92WTlDrHOoqbKbODy7N-AKs7a5y9-YgJvUM80WRO211Hw", "AKfycbwwrX4LVSzYmN26888DgA3FGpNvuZ2_fqQ2-9zl7RCwcpn5xBko0LiVLiFq8Y1Jjmd4"].every(id => !fs.readFileSync(DEPLOY, 'utf8').includes(id)));

// A full run with a stand-in clasp that records every command, and a stand-in system.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-deploy-'));
const log = path.join(tmp, 'clasp.log'), fake = path.join(tmp, 'fakeclasp.js'), outBase = path.join(tmp, 'out');
fs.writeFileSync(fake, "const fs=require('fs'),path=require('path');const a=process.argv.slice(2);" +
  "const proj=a[a.indexOf('-P')+1];const p=JSON.parse(fs.readFileSync(proj,'utf8'));const root=path.join(path.dirname(proj),p.rootDir);" +
  "fs.appendFileSync(" + JSON.stringify(log) + ",JSON.stringify({args:a,proj:proj,scriptId:p.scriptId,rootDir:p.rootDir,exists:fs.existsSync(root),files:fs.existsSync(root)?fs.readdirSync(root).length:0})+'\\n');" +
  "if(a.includes('deploy'))console.log('- Deployed X @999');if(a.includes('run'))console.log('setupAll done');");
const env = { DT_CLASP: fake, DT_DEPLOY_OUT: outBase, DT_SYSTEMS: JSON.stringify(SYS) };
r = node(['one', 'Stub system', '--dry-run', '--setup'], env);
check('stand-in dry run prints the deployment, the push line and build/src', r.status === 0 && r.stdout.includes('AKfycbSTUB') && /push\s+clasp .*push -f/.test(r.stdout) && /rootDir\s+build\/src/.test(r.stdout), r.stdout + r.stderr);
r = node(['one', 'stub run', '--skip-checks'], env);
check('stubbed run exits 0', r.status === 0, r.stdout.slice(-800) + r.stderr.slice(-800));
const lines = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse) : [];
check('stub saw push then deploy', lines.length === 2 && lines[0].args.includes('push') && lines[1].args.includes('deploy'), JSON.stringify(lines));
check('the project file points at the stand-in script and build/src, which exists with files', lines[0] && lines[0].scriptId === '1STUBSCRIPT' && lines[0].rootDir === 'build/src' && lines[0].exists && lines[0].files > 30, JSON.stringify(lines[0]));
check('deploy used -i with the stand-in deployment', lines[1] && lines[1].args.join(' ').includes('-i AKfycbSTUB'), JSON.stringify(lines[1]));
check('a copy of the pushed tree is kept and has no marker', fs.existsSync(path.join(outBase, 'one', 'Api.gs')) && !fs.existsSync(path.join(outBase, 'one', '.dt-build')));
// only this app's build worktree: its name is read from the tool itself (the full system's deploys use dt-build-<system> and may be
// running from another checkout), and the stand-in clasp proves the run used that worktree, so the check cannot pass on a wrong name
const wtm = /path\.resolve\(repo, '\.\.', '(dt-build-[a-z]+-)' \+ name\)/.exec(fs.readFileSync(DEPLOY, 'utf8')), wtName = wtm ? wtm[1] + 'one' : null;
check('the tool names its build worktree, and the run used it', !!wtName && !!lines[0] && lines[0].proj.split(/[\\/]/).includes(wtName), (wtName || 'no worktree name found in tools/deploy.js') + ' / ' + (lines[0] && lines[0].proj));
check('no build worktree is left', !!wtName && !spawnSync('git', ['worktree', 'list'], { cwd: ROOT, encoding: 'utf8' }).stdout.includes(wtName));
check('the real checkout is unchanged', state() === before);
r = node(['one', 'x', '--skip-checks'], { DT_SYSTEMS: env.DT_SYSTEMS });
check('--skip-checks is refused without the stand-in clasp', r.status === 1, r.stderr);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? bad + ' FAILED' : 'All deploy checks passed');
process.exit(bad ? 1 : 0);
