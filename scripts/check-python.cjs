'use strict';
/**
 * Runs every ```python block in the site's .qmd pages: `node scripts/check-python.cjs [file.qmd ...]`.
 *
 * Each block must be self-contained (its own imports, its own assertions): it is written to a temporary file and
 * run in a fresh interpreter, and fails the check if it raises or exceeds the timeout. With no arguments every
 * .qmd under the repository (except templates/, docs/, node_modules/, _site/ and hidden folders) is checked.
 * The interpreter is $PYTHON, else python3, else python.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const TIMEOUT_MS = 60000;
const SKIP_DIRS = new Set(['templates', 'docs', 'node_modules', '_site', '_freeze', 'references', 'tests', 'scripts']);

/** [{code, line}] for each ```python fenced block; `line` is the 1-based line of the opening fence. */
function extractBlocks(text) {
  const blocks = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const open = /^(\s*)```python\s*$/.exec(lines[i]);
    if (!open) continue;
    const indent = open[1].length;
    const body = [];
    let j = i + 1;
    while (j < lines.length && !/^\s*```\s*$/.test(lines[j])) {
      body.push(lines[j].slice(Math.min(indent, lines[j].length - lines[j].trimStart().length)));
      j += 1;
    }
    blocks.push({code: body.join('\n') + '\n', line: i + 1});
    i = j;
  }
  return blocks;
}

function findQmds(dir, out) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (entry.name.startsWith('.') || entry.name.startsWith('_')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) findQmds(full, out);
    } else if (entry.name.endsWith('.qmd')) {
      out.push(full);
    }
  }
  return out;
}

function findPython() {
  const candidates = [process.env.PYTHON, 'python3', 'python'].filter(Boolean);
  for (const exe of candidates) {
    const r = spawnSync(exe, ['-c', 'import sys; print(sys.version_info[0])'], {encoding: 'utf8'});
    if (r.status === 0 && r.stdout.trim() === '3') return exe;
  }
  return null;
}

function runBlock(python, code, timeoutMs) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-py-'));
  const file = path.join(dir, 'block.py');
  fs.writeFileSync(file, code, 'utf8');
  try {
    const r = spawnSync(python, ['-X', 'utf8', file], {encoding: 'utf8', timeout: timeoutMs || TIMEOUT_MS, cwd: dir, env: Object.assign({}, process.env, {PYTHONIOENCODING: 'utf-8'})});
    if (r.error && r.error.code === 'ETIMEDOUT') return {ok: false, message: `timed out after ${(timeoutMs || TIMEOUT_MS) / 1000}s`};
    if (r.status === 0) return {ok: true, message: ''};
    return {ok: false, message: (r.stderr || r.error && r.error.message || 'non-zero exit').trim().split('\n').slice(-6).join('\n')};
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

function main(argv) {
  const python = findPython();
  if (!python) {
    console.error('check-python: no Python 3 interpreter found (set $PYTHON).');
    return 2;
  }
  const files = argv.length ? argv.map((f) => path.resolve(f)) : findQmds(ROOT, []);
  let blocks = 0;
  const failures = [];
  for (const file of files) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    for (const b of extractBlocks(fs.readFileSync(file, 'utf8'))) {
      blocks += 1;
      const r = runBlock(python, b.code);
      if (!r.ok) {
        failures.push(`${rel}:${b.line}\n${r.message.split('\n').map((l) => '    ' + l).join('\n')}`);
        // On GitHub Actions an ::error annotation is shown on the run page and is readable without access to the raw log.
        if (process.env.GITHUB_ACTIONS) {
          const text = r.message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
          console.log(`::error file=${rel},line=${b.line},title=Python block failed::${text}`);
        }
      }
    }
  }
  const version = spawnSync(python, ['--version'], {encoding: 'utf8'});
  const versionText = ((version.stdout || '') + (version.stderr || '')).trim();
  if (failures.length) {
    console.error(`check-python: ${failures.length} of ${blocks} block(s) failed (${python}, ${versionText})`);
    for (const f of failures) console.error('  - ' + f);
    return 1;
  }
  console.log(`check-python: ${blocks} block(s) in ${files.length} page(s) ran without error (${python}).`);
  return 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));

module.exports = {extractBlocks, findQmds, findPython, runBlock};
