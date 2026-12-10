// Drop 24.4 task 4: tools/deploy.js. Never touches Google: --dry-run prints, and the full run uses DT_CLASP, a stand-in for clasp
// that records its arguments.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const DEPLOY = path.join(ROOT, 'tools', 'deploy.js');
let bad = 0;
const check = (n, ok, extra) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  ' + (extra || ''))); if (!ok) bad++; };
const node = (args, env) => spawnSync(process.execPath, [DEPLOY].concat(args), { cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, env || {}), maxBuffer: 1 << 26 });
const srcState = () => spawnSync('git', ['status', '--porcelain', 'src'], { cwd: ROOT, encoding: 'utf8' }).stdout;
const before = srcState();

let r = node(['bogus', 'x', '--dry-run']);
check('unknown system exits 1 and names the systems', r.status === 1 && /demo, test, abtec/.test(r.stderr), r.stderr);
r = node(['test']);
check('no description exits 1', r.status === 1, r.stderr);
r = node(['test', 'x', '--commit', 'nope-no-such']);
check('unknown commit exits 1', r.status === 1 && /Unknown commit/.test(r.stderr), r.stderr);

const EXPECT = {
  demo: { id: 'AKfycbwLktu7PmiPqc_5gdl0irSWmj60Zvsv0t7gHF_QTaXzi-L4o2p6G9IoTTrIb2iGZaHg', script: '1A4R7JzL', login: 'default', u: false },
  test: { id: 'AKfycbzzt-E3eWuNbEqTZ_ogOOB92WTlDrHOoqbKbODy7N-AKs7a5y9-YgJvUM80WRO211Hw', script: '1vwbU61e', login: 'test', u: '-u test' },
  abtec: { id: 'AKfycbwwrX4LVSzYmN26888DgA3FGpNvuZ2_fqQ2-9zl7RCwcpn5xBko0LiVLiFq8Y1Jjmd4', script: '1QF1M05L', login: 'abtec', u: '-u abtec' },
};
Object.keys(EXPECT).forEach(n => {
  const e = EXPECT[n];
  r = node([n, 'Drop 24.4: room to grow', '--dry-run', '--setup']);
  const o = r.stdout;
  check(n + ' dry run exits 0', r.status === 0, r.stderr + o);
  check(n + ' prints deployment id, login, script and rootDir build/src', o.includes(e.id) && o.includes('login       ' + e.login) && o.includes(e.script) && /rootDir\s+build\/src/.test(o), o);
  check(n + ' push line is clasp push -f on the temp project', /push\s+clasp .*-P \S*\.clasp\.deploy\.json -I \S*\.claspignore push -f/.test(o) && (e.u ? o.includes(e.u + ' -P') : !/push\s+clasp -u/.test(o)), o);
  check(n + ' deploy line redeploys its deployment', new RegExp('deploy -i ' + e.id + ' -d Drop 24.4: room to grow').test(o), o);
});
r = node(['abtec', 'TEST ONLY', '--dry-run', '--new']);
check('--new deploys without -i', r.status === 0 && /deploy\s+clasp .* deploy -d TEST ONLY/.test(r.stdout) && !/deploy -i/.test(r.stdout), r.stdout);
check('dry run on test prints the setupAll loop', /run setupAll/.test(node(['test', 'x', '--dry-run', '--setup']).stdout));
check('dry run on demo says setupAll goes in the editor', /editor/.test(node(['demo', 'x', '--dry-run', '--setup']).stdout));
check('src is unchanged by a dry run', srcState() === before);

// A full run with a stand-in clasp: records every command, builds without the 90 s checks.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-deploy-'));
const log = path.join(tmp, 'clasp.log'), fake = path.join(tmp, 'fakeclasp.js'), outBase = path.join(tmp, 'out');
fs.writeFileSync(fake, "const fs=require('fs'),path=require('path');const a=process.argv.slice(2);" +
  "const proj=a[a.indexOf('-P')+1];const p=JSON.parse(fs.readFileSync(proj,'utf8'));const root=path.join(path.dirname(proj),p.rootDir);" +
  "fs.appendFileSync(" + JSON.stringify(log) + ",JSON.stringify({args:a,scriptId:p.scriptId,rootDir:p.rootDir,exists:fs.existsSync(root),files:fs.existsSync(root)?fs.readdirSync(root).length:0})+'\\n');" +
  "if(a.includes('deploy'))console.log('- Deployed X @999');if(a.includes('run'))console.log('setupAll done');");
r = node(['test', 'stub run', '--skip-checks', '--setup'], { DT_CLASP: fake, DT_DEPLOY_OUT: outBase });
check('stubbed run exits 0', r.status === 0, r.stdout.slice(-800) + r.stderr.slice(-800));
const lines = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse) : [];
check('stub saw push, deploy and run, in that order', lines.length === 3 && lines[0].args.includes('push') && lines[1].args.includes('deploy') && lines[2].args.includes('run'), JSON.stringify(lines));
check('the project file points at the test script and build/src, which exists with files', lines[0] && lines[0].scriptId.startsWith('1vwbU61e') && lines[0].rootDir === 'build/src' && lines[0].exists && lines[0].files > 30, JSON.stringify(lines[0]));
check('deploy used -i with the test deployment', lines[1] && lines[1].args.join(' ').includes('-i ' + EXPECT.test.id), JSON.stringify(lines[1]));
check('a copy of the pushed tree is kept and has no marker', fs.existsSync(path.join(outBase, 'test', 'Api.gs')) && !fs.existsSync(path.join(outBase, 'test', '.dt-build')));
check('the worktree is gone', !fs.existsSync(path.resolve(ROOT, '..', 'dt-build-test')));
check('the real checkout is unchanged', srcState() === before);
r = node(['test', 'x', '--skip-checks']);
check('--skip-checks is refused without the stand-in', r.status === 1 && /DT_CLASP/.test(r.stderr), r.stderr);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? bad + ' FAILED' : 'All deploy checks passed');
process.exit(bad ? 1 : 0);
