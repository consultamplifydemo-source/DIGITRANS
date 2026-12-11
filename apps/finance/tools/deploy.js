// Drop 24.4: one command to push and deploy a system from a commit.
//   node tools/deploy.js <system> "<description>" [--commit <ref>] [--setup] [--dry-run] [--new]
// Builds the commit (tools/build.js, with its checks) in a detached worktree, pushes the built tree (build/src) with a
// temporary clasp project file, redeploys, keeps a copy of what was pushed in build/<system>/ and removes the worktree.
// Nothing uncommitted in the shared checkout is ever pushed. DT_CLASP (a node script) stands in for clasp in tests.
'use strict';
const fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');   // apps/finance; the repository is above it

// The systems of this app: name: { login: <clasp login profile or null>, file: <its .clasp.<name>.json in this folder, holding the scriptId>, deployment: <live deployment id> }.
// dtfinance: the independent installation in consult.amplify.demo@gmail.com's Drive, DigiTrans › dtfinance (12 Dec 2026, on Amplify's word).
// DT_SYSTEMS (a JSON object of the same shape, scriptId allowed in place of file) is a test hook, honoured only together with DT_CLASP.
const SYSTEMS = { dtfinance: { login: null, file: '.clasp.dtfinance.json', deployment: '' } };
if (process.env.DT_CLASP && process.env.DT_SYSTEMS) Object.assign(SYSTEMS, JSON.parse(process.env.DT_SYSTEMS));
const USAGE = 'Use: node tools/deploy.js <' + (Object.keys(SYSTEMS).join('|') || 'system: none added yet') + '> "<description>" [--commit <ref>] [--setup] [--dry-run] [--new]';
const WT_PREFIX = 'dt-build-finance-';   // the build worktree beside the repository: <prefix><system>
const TMP_PROJECT = '.clasp.deploy.json';

function fail(msg) { console.error(msg); process.exit(1); }
function run(cmd, args, opts) { return spawnSync(cmd, args, Object.assign({ encoding: 'utf8', maxBuffer: 1 << 28 }, opts || {})); }
function git(args, cwd) { const r = run('git', args, { cwd: cwd || ROOT }); if (r.status !== 0) throw new Error('git ' + args.join(' ') + ': ' + (r.stderr || r.stdout).trim()); return r.stdout.trim(); }

// The clasp command line for a system: [command, args]. In tests DT_CLASP is a node script that records its arguments.
function claspCmd(sys, project, rest, ignore) {
  const a = [];
  if (sys.login) a.push('-u', sys.login);
  a.push('-P', project, '-I', ignore);
  const args = a.concat(rest);
  if (process.env.DT_CLASP) return [process.execPath, [process.env.DT_CLASP].concat(args), false];
  return ['clasp', args, true];   // through the shell: clasp is clasp.cmd on Windows
}
const show = (c) => (c[0] === process.execPath ? 'clasp' : c[0]) + ' ' + c[1].slice(c[2] ? 0 : 1).join(' ');
function exec(c, cwd) {
  const r = c[2] ? run([c[0]].concat(c[1].map(x => /[\s"]/.test(x) ? '"' + x.replace(/"/g, '\\"') + '"' : x)).join(' '), [], { cwd, shell: true }) : run(c[0], c[1], { cwd });
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  return r;
}

function main(argv) {
  const pos = [], opt = { commit: 'HEAD' };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === '--commit') opt.commit = argv[++i];
    else if (x === '--setup' || x === '--dry-run' || x === '--new' || x === '--skip-checks') opt[x.slice(2)] = true;
    else if (x.startsWith('--')) fail('Unknown argument ' + x + '. ' + USAGE);
    else pos.push(x);
  }
  const name = pos[0], desc = pos[1];
  if (!name || !SYSTEMS[name]) fail('Unknown system "' + (name || '') + '". ' + (Object.keys(SYSTEMS).length ? 'The systems are: ' + Object.keys(SYSTEMS).join(', ') + '. ' : 'No system has been added to this app yet (SYSTEMS in tools/deploy.js is empty), so nothing can be pushed. ') + USAGE);
  if (!desc) fail('A description is needed. ' + USAGE);
  if (opt['skip-checks'] && !process.env.DT_CLASP) fail('--skip-checks is for tests with DT_CLASP only; a real push is always checked');
  const sys = SYSTEMS[name];
  let sha;
  try { sha = git(['rev-parse', '--verify', opt.commit + '^{commit}']); } catch (e) { fail('Unknown commit ' + opt.commit + ': ' + e.message); }
  const repo = git(['rev-parse', '--show-toplevel']), rel = path.relative(repo, ROOT).split(path.sep).join('/');
  const wt = path.resolve(repo, '..', WT_PREFIX + name), app = path.join(wt, rel);   // the worktree holds the whole repository; the app is inside it
  const project = path.join(app, TMP_PROJECT), ignore = path.join(app, '.claspignore');
  const scriptId = sys.scriptId || JSON.parse(git(['show', sha + ':' + rel + '/' + sys.file])).scriptId;
  const commands = {
    push: claspCmd(sys, project, ['push', '-f'], ignore),
    deploy: claspCmd(sys, project, opt.new ? ['deploy', '-d', desc] : ['deploy', '-i', sys.deployment, '-d', desc], ignore),
    setup: claspCmd(sys, project, ['run', 'setupAll'], ignore),
  };

  if (opt['dry-run']) {
    console.log('DRY RUN: nothing is built, pushed or deployed');
    console.log('system      ' + name);
    console.log('login       ' + (sys.login || 'default'));
    console.log('scriptId    ' + scriptId);
    console.log('deployment  ' + (opt.new ? '(new deployment)' : sys.deployment));
    console.log('commit      ' + sha);
    console.log('worktree    ' + wt);
    console.log('rootDir     build/src (' + TMP_PROJECT + ' in the worktree; .claspignore from the worktree)');
    let size = 'not measured';
    const built = path.join(ROOT, 'build', 'src');   // the last build in this checkout, if any
    if (fs.existsSync(path.join(built, '.dt-build'))) size = fs.readdirSync(built).filter(f => f !== '.dt-build').reduce((n, f) => n + fs.statSync(path.join(built, f)).size, 0) + ' bytes (last build in ' + built + ')';
    console.log('built size  ' + size);
    console.log('push        ' + show(commands.push));
    console.log('deploy      ' + show(commands.deploy));
    if (opt.setup) console.log(name === 'test' ? 'setup       ' + show(commands.setup) + ' (repeated while it says "Time limit near", at most 6 runs)' : 'setup       run setupAll() in the Apps Script editor of ' + name);
    return 0;
  }

  if (fs.existsSync(wt)) fail('The folder ' + wt + ' exists (an earlier deploy stopped?). Remove it with: git worktree remove --force "' + wt + '"');
  let made = false, code = 0;
  try {
    git(['worktree', 'add', '--detach', wt, sha]); made = true;
    // node_modules (terser) is found as node finds it from this folder, and linked at the worktree's root
    let nm = null; for (let d = ROOT; !nm; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'node_modules', 'terser'))) nm = path.join(d, 'node_modules'); else if (path.dirname(d) === d) throw new Error('node_modules with terser not found above ' + ROOT); }
    fs.symlinkSync(nm, path.join(wt, 'node_modules'), 'junction');
    for (const f of fs.readdirSync(ROOT).filter(f => /^\.clasp.*\.json$/.test(f))) if (!fs.existsSync(path.join(app, f))) fs.copyFileSync(path.join(ROOT, f), path.join(app, f));
    // 1. build with checks
    const b = run(process.execPath, ['tools/build.js'].concat(opt['skip-checks'] ? ['--no-check'] : []), { cwd: app });
    process.stdout.write(b.stdout || ''); process.stderr.write(b.stderr || '');
    if (b.status !== 0) throw new Error('the build was refused or failed its checks; nothing was pushed');
    const out = path.join(app, 'build', 'src');
    const files = fs.readdirSync(out).filter(f => f !== '.dt-build');
    const total = files.reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0);
    // 2. temporary project file: the system's script, the built tree
    fs.writeFileSync(project, JSON.stringify({ scriptId, rootDir: 'build/src' }, null, 2) + '\n');
    // 3. push, redeploy
    console.log('Pushing ' + files.length + ' files, ' + total + ' bytes, commit ' + sha.slice(0, 7) + ' to ' + name);
    let r = exec(commands.push, app);
    if (r.status !== 0) throw new Error('clasp push failed');
    r = exec(commands.deploy, app);
    if (r.status !== 0) throw new Error('clasp deploy failed (the code is pushed; deploy again)');
    const v = /Deployed\s+\S+\s+@(\d+)/i.exec((r.stdout || '') + (r.stderr || '')) || /@(\d+)/.exec((r.stdout || '') + (r.stderr || ''));
    console.log('Version ' + (v ? '@' + v[1] : '(see clasp output)') + ', ' + total + ' bytes in ' + files.length + ' files');
    // 4. keep what was pushed so a line in Google's error messages can be looked up
    const keep = path.join(process.env.DT_DEPLOY_OUT || path.join(ROOT, 'build'), name);
    fs.rmSync(keep, { recursive: true, force: true }); fs.mkdirSync(keep, { recursive: true });
    files.forEach(f => fs.copyFileSync(path.join(out, f), path.join(keep, f)));
    console.log('Copy of what was pushed: ' + keep);
    // 5. setupAll
    if (opt.setup) {
      if (name !== 'test') console.log('Now run setupAll() in the Apps Script editor of ' + name + ' until its log is empty.');
      else for (let i = 1; i <= 6; i++) {
        console.log('setupAll run ' + i);
        r = exec(commands.setup, app);
        if (r.status !== 0) throw new Error('clasp run setupAll failed');
        if (!/Time limit near/.test((r.stdout || '') + (r.stderr || ''))) { console.log('setupAll finished'); break; }
        if (i === 6) console.log('setupAll still says Time limit near after 6 runs; run it again by hand');
      }
    }
  } catch (e) { console.error('DEPLOY STOPPED: ' + e.message); code = 1; }
  finally {
    if (made) { try { fs.rmSync(path.join(wt, 'node_modules'), { force: true, recursive: false }); } catch (e) { /* junction */ } try { git(['worktree', 'remove', '--force', wt]); } catch (e) { console.error('Could not remove ' + wt + ': ' + e.message); } }
  }
  return code;
}

process.exit(main(process.argv.slice(2)));
